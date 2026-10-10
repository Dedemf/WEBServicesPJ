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
    if (isset($_SESSION['last_activity']) && time() - $_SESSION['last_activity'] > $timeout) {
        session_unset();
        session_destroy();
        session_start();
    }
    $_SESSION['last_activity'] = time();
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
    return preg_replace('/[^0-9a-fA-F:., ]/', '', $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0');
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
