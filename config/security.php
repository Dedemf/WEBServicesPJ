<?php
/**
 * Sesiones seguras + CSRF + rate-limit de login.
 */
declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/ratelimit.php';
bootstrap_errors();

function start_session(): void {
    if (session_status() === PHP_SESSION_ACTIVE) return;
    // Endurecimiento base (funciona sin hosting: no depende del dominio).
    @ini_set('session.use_strict_mode', '1');
    @ini_set('session.use_only_cookies', '1');
    @ini_set('session.use_trans_sid', '0');
    @ini_set('session.cookie_httponly', '1');
    @ini_set('session.sid_bits_per_character', '6');
    @ini_set('session.sid_length', '48');
    @ini_set('session.gc_maxlifetime', '1800');
    $secure = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'httponly' => true,
        'secure' => $secure,
        'samesite' => 'Lax',
    ]);
    session_start();
    $timeout = (int) env('SESSION_TIMEOUT', '1800');
    if ($timeout < 300) $timeout = 300;
    if ($timeout > 7200) $timeout = 7200;
    // Expiración por inactividad + tiempo absoluto máximo (12h) + fijación de agente.
    $now = time();
    if (isset($_SESSION['last_activity']) && $now - $_SESSION['last_activity'] > $timeout) {
        session_unset();
        session_destroy();
        session_start();
    } elseif (isset($_SESSION['created_at']) && $now - $_SESSION['created_at'] > 43200) {
        session_regenerate_id(true);
        $_SESSION['created_at'] = $now;
    }
    $ua = substr($_SERVER['HTTP_USER_AGENT'] ?? '', 0, 255);
    $uaHash = hash('sha256', $ua);
    if (isset($_SESSION['ua_hash']) && !hash_equals($_SESSION['ua_hash'], $uaHash)) {
        // Posible robo de sesión: cerrar.
        session_unset();
        session_destroy();
        session_start();
    }
    if (!isset($_SESSION['created_at'])) $_SESSION['created_at'] = $now;
    $_SESSION['ua_hash'] = $uaHash;
    $_SESSION['last_activity'] = $now;
    // Regeneración periódica cada 15 min para sesiones autenticadas.
    if (!empty($_SESSION['uid']) && (!isset($_SESSION['regenerated_at']) || $now - $_SESSION['regenerated_at'] > 900)) {
        session_regenerate_id(true);
        $_SESSION['regenerated_at'] = $now;
    }
}

function current_user(): ?array {
    start_session();
    if (empty($_SESSION['uid'])) return null;
    $st = pdo()->prepare("SELECT id, username, display_name, role, status FROM usuarios WHERE id = ?");
    $st->execute([$_SESSION['uid']]);
    $u = $st->fetch();
    if (!$u || $u['status'] !== 'activo') {
        session_unset();
        return null;
    }
    return $u;
}

function require_role(string ...$roles): array {
    $u = current_user();
    if (!$u) json_error('No autenticado.', 401);
    if (!in_array($u['role'], $roles, true)) json_error('Sin permiso.', 403);
    return $u;
}

function csrf_token(): string {
    start_session();
    if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(32));
    return $_SESSION['csrf'];
}

function check_csrf(): void {
    start_session();
    $sent = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? input('csrf_token');
    if (empty($_SESSION['csrf']) || !hash_equals($_SESSION['csrf'], (string) $sent)) {
        json_error('Token de seguridad inválido. Recarga la página.', 403);
    }
}

function client_ip(): string {
    $remote = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
    // Solo se confía en cabeceras de proxy si la IP remota es un proxy conocido.
    // Configura TRUSTED_PROXIES="1.2.3.4,10.0.0.0/8" en .env cuando tengas hosting/CDN.
    $trusted = array_filter(array_map('trim', explode(',', env('TRUSTED_PROXIES', ''))));
    $isTrusted = false;
    foreach ($trusted as $t) {
        if ($t !== '' && $remote === $t) { $isTrusted = true; break; }
        // Soporte CIDR simple (IPv4).
        if (str_contains($t, '/') && filter_var($remote, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)) {
            [$net, $bits] = array_pad(explode('/', $t, 2), 2, '32');
            $bits = max(0, min(32, (int) $bits));
            if ($bits > 0 && (ip2long($remote) >> (32 - $bits)) === (ip2long($net) >> (32 - $bits))) { $isTrusted = true; break; }
        }
    }
    if ($isTrusted) {
        $candidate = $_SERVER['HTTP_CF_CONNECTING_IP'] ?? '';
        if ($candidate === '') {
            $xff = $_SERVER['HTTP_X_FORWARDED_FOR'] ?? '';
            $candidate = trim(explode(',', $xff)[0] ?? '');
        }
        if (filter_var($candidate, FILTER_VALIDATE_IP)) return $candidate;
    }
    return preg_replace('/[^0-9a-fA-F:., ]/', '', $remote);
}

/** Bloquea tras N intentos fallidos recientes. Devuelve true si está bloqueado. */
function login_blocked(string $ip, string $username = ''): bool {
    $max = (int) env('LOGIN_MAX_ATTEMPTS', '5');
    $window = (int) env('LOGIN_BLOCK_SECONDS', '600');

    // Bloqueo por IP
    $st = pdo()->prepare(
        "SELECT COUNT(*) FROM intentos_acceso WHERE ip = ? AND success = 0 AND created_at > (NOW() - INTERVAL {$window} SECOND)"
    );
    $st->execute([$ip]);
    if (((int) $st->fetchColumn()) >= $max) return true;

    // Bloqueo por usuario (protege también a quien comparte IP con el atacante)
    if ($username !== '') {
        $st = pdo()->prepare(
            "SELECT COUNT(*) FROM intentos_acceso WHERE username = ? AND success = 0 AND created_at > (NOW() - INTERVAL {$window} SECOND)"
        );
        $st->execute([mb_substr($username, 0, 40)]);
        if (((int) $st->fetchColumn()) >= $max) return true;
    }
    return false;
}

/** Purga de intentos de acceso antiguos (retención configurable). */
function login_purgar_intentos(int $dias = 7): void {
    pdo()->prepare("DELETE FROM intentos_acceso WHERE created_at < (NOW() - INTERVAL ? DAY)")->execute([$dias]);
}

/** Extracts an HTTP origin; APP_URL may contain the application's base path. */
function http_origin(string $url, bool $originHeader = false): ?string {
    $parts = parse_url(trim($url));
    if ($parts === false || isset($parts['user']) || isset($parts['pass'])) return null;
    $scheme = strtolower($parts['scheme'] ?? '');
    $host = strtolower($parts['host'] ?? '');
    if (!in_array($scheme, ['http', 'https'], true) || $host === '') return null;
    if (!filter_var($host, FILTER_VALIDATE_DOMAIN, FILTER_FLAG_HOSTNAME)
        && !filter_var(trim($host, '[]'), FILTER_VALIDATE_IP)) return null;
    if ($originHeader && (!in_array($parts['path'] ?? '', ['', '/'], true)
        || isset($parts['query']) || isset($parts['fragment']))) return null;
    $port = $parts['port'] ?? ($scheme === 'https' ? 443 : 80);
    if ($port < 1 || $port > 65535) return null;
    return $scheme . '://' . $host . (($scheme === 'https' && $port === 443)
        || ($scheme === 'http' && $port === 80) ? '' : ':' . $port);
}

function origin_is_allowed(string $origin, string $appUrl, string $additional = ''): bool {
    $candidate = http_origin($origin, true);
    if ($candidate === null) return false;
    foreach (array_merge([$appUrl], explode(',', $additional)) as $url) {
        $allowed = http_origin($url);
        if ($allowed !== null && $candidate === $allowed) return true;
    }
    return false;
}

/** Exact configured origins only; authentication and CSRF remain required. */
function require_same_origin(): void {
    $app = env('APP_URL', '');
    $additional = env('APP_ALLOWED_ORIGINS', '');
    if ($app === '' && $additional === '') return;
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($origin === '') return; // peticiones same-origin no envían Origin
    if (!origin_is_allowed($origin, $app, $additional)) {
        error_log('origen no autorizado: ' . $origin);
        json_error('Origen no autorizado.', 403);
    }
}

function log_attempt(string $ip, string $username, bool $success): void {
    $st = pdo()->prepare("INSERT INTO intentos_acceso (ip, username, success) VALUES (?, ?, ?)");
    $st->execute([$ip, mb_substr($username, 0, 40), $success ? 1 : 0]);
}

function audit(int $userId, string $action, string $entity, ?int $entityId, array $details = []): void {
    $st = pdo()->prepare(
        "INSERT INTO auditoria (user_id, action, entity, entity_id, details, ip) VALUES (?, ?, ?, ?, ?, ?)"
    );
    $st->execute([$userId, $action, $entity, $entityId, json_encode($details, JSON_UNESCAPED_UNICODE), client_ip()]);
}
