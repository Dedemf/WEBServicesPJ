<?php
/**
 * Sesiones seguras + CSRF + rate-limit de login.
 */
declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/ratelimit.php';
bootstrap_errors();

/** Confía en TLS directo o en la indicación de un proxy de red autorizado. */
function request_is_https(): bool {
    return in_array(strtolower((string) ($_SERVER['HTTPS'] ?? '')), ['on', '1'], true)
        || (trusted_proxy((string) ($_SERVER['REMOTE_ADDR'] ?? '')) && ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
}

function security_event(string $event): void {
    error_log('seguridad ' . json_encode(['evento' => $event, 'ruta' => basename($_SERVER['SCRIPT_NAME'] ?? '')]));
}

function start_session(): void {
    if (session_status() === PHP_SESSION_ACTIVE) return;
    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    ini_set('session.use_trans_sid', '0');
    ini_set('session.gc_maxlifetime', '7200');
    $secure = production_mode() || request_is_https();
    session_name($secure ? 'CorteSecureSession' : 'CorteSession');
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'domain' => '',
        'httponly' => true,
        'secure' => $secure,
        'samesite' => 'Lax',
    ]);
    if (!@session_start()) throw new RuntimeException('No se pudo iniciar la sesión.');

    $now = time();
    $timeout = max(300, min(7200, (int) env('SESSION_TIMEOUT', '1800')));
    $uaHash = hash('sha256', substr($_SERVER['HTTP_USER_AGENT'] ?? '', 0, 255));
    $agentChanged = isset($_SESSION['ua_hash']) && !hash_equals($_SESSION['ua_hash'], $uaHash);
    $expired = $now - (int) ($_SESSION['last_activity'] ?? $now) >= $timeout
        || $now - (int) ($_SESSION['created_at'] ?? $now) >= 43200;
    if ($agentChanged || $expired) {
        if (!empty($_SESSION['uid'])) security_event($agentChanged ? 'sesion_agente_distinto' : 'sesion_expirada');
        $_SESSION = [];
        session_regenerate_id(true);
    }
    $_SESSION['created_at'] ??= $now;
    $_SESSION['ua_hash'] = $uaHash;
    $_SESSION['last_activity'] = $now;
    if (!empty($_SESSION['uid']) && $now - (int) ($_SESSION['regenerated_at'] ?? 0) >= 900) {
        session_regenerate_id(true);
        $_SESSION['regenerated_at'] = $now;
    }
}

function session_for_user(int $userId, string $passwordHash): void {
    session_regenerate_id(true);
    $now = time();
    $_SESSION['uid'] = $userId;
    $_SESSION['credential_version'] = hash('sha256', $passwordHash);
    $_SESSION['created_at'] = $now;
    $_SESSION['last_activity'] = $now;
    $_SESSION['regenerated_at'] = $now;
    unset($_SESSION['csrf']);
}

function close_user_session(): void {
    $_SESSION = [];
    $options = session_get_cookie_params();
    unset($options['lifetime']);
    setcookie(session_name(), '', $options + ['expires' => time() - 3600]);
    session_destroy();
}

function current_user(): ?array {
    start_session();
    if (empty($_SESSION['uid'])) return null;
    $st = pdo()->prepare("SELECT id, username, display_name, role, status, password_hash, must_change_password FROM usuarios WHERE id = ?");
    $st->execute([$_SESSION['uid']]);
    $u = $st->fetch();
    if (!$u || $u['status'] !== 'activo'
        || !hash_equals(hash('sha256', $u['password_hash']), (string) ($_SESSION['credential_version'] ?? ''))) {
        security_event('sesion_revocada');
        $_SESSION = [];
        session_regenerate_id(true);
        return null;
    }
    unset($u['password_hash']);
    return $u;
}

function require_role(string ...$roles): array {
    require_same_origin();
    $u = current_user();
    if (!$u) {
        security_event('admin_sin_sesion');
        json_error('No autenticado.', 401);
    }
    if (!in_array($u['role'], $roles, true)) {
        security_event('admin_rol_denegado');
        json_error('Sin permiso.', 403);
    }
    if (!empty($u['must_change_password'])) {
        security_event('clave_temporal_pendiente');
        json_error('Cambia tu contraseña temporal en Mi cuenta antes de continuar.', 403);
    }
    return $u;
}

function valid_login_password(string $password): bool {
    return $password !== '' && strlen($password) <= 72 && !str_contains($password, "\0");
}

function checked_password_hash(string $password): string {
    if (!valid_login_password($password) || mb_strlen($password) < 10) {
        json_error('La contraseña debe tener al menos 10 caracteres y un máximo de 72 bytes.', 400);
    }
    return password_hash($password, defined('PASSWORD_ARGON2ID') ? PASSWORD_ARGON2ID : PASSWORD_DEFAULT);
}

function csrf_token(): string {
    start_session();
    if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(32));
    return $_SESSION['csrf'];
}

function check_csrf(): void {
    start_session();
    $sent = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    if (strlen($sent) !== 64 || empty($_SESSION['csrf']) || !hash_equals($_SESSION['csrf'], $sent)) {
        security_event('csrf_denegado');
        json_error('Token de seguridad inválido. Recarga la página.', 403);
    }
}

function trusted_proxy(string $remote): bool {
    if (!filter_var($remote, FILTER_VALIDATE_IP)) return false;
    foreach (explode(',', env('TRUSTED_PROXIES')) as $entry) {
        $entry = trim($entry);
        if ($entry === $remote) return true;
        if (!preg_match('#^([0-9.]+)/([0-9]{1,2})$#D', $entry, $parts)
            || !filter_var($remote, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)
            || !filter_var($parts[1], FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)) continue;
        $bits = (int) $parts[2];
        if ($bits >= 1 && $bits <= 32 && (ip2long($remote) >> (32 - $bits)) === (ip2long($parts[1]) >> (32 - $bits))) return true;
    }
    return false;
}

function client_ip(): string {
    $remote = (string) ($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0');
    if (trusted_proxy($remote)) {
        // Leer la cadena desde el proxy conocido hacia el primer salto no confiable.
        foreach (array_reverse(explode(',', (string) ($_SERVER['HTTP_X_FORWARDED_FOR'] ?? ''))) as $hop) {
            $candidate = trim($hop);
            if (!filter_var($candidate, FILTER_VALIDATE_IP)) break;
            if (!trusted_proxy($candidate)) return $candidate;
        }
    }
    return filter_var($remote, FILTER_VALIDATE_IP) ? $remote : '0.0.0.0';
}

/** Bloquea tras N intentos fallidos recientes. Devuelve true si está bloqueado. */
function login_blocked(string $ip, string $username = ''): bool {
    $max = max(1, min(50, (int) env('LOGIN_MAX_ATTEMPTS', '5')));
    $window = max(60, min(3600, (int) env('LOGIN_BLOCK_SECONDS', '600')));

    // Bloqueo por IP
    $st = pdo()->prepare(
        "SELECT COUNT(*) FROM intentos_acceso WHERE ip = ? AND success = 0 AND created_at > (NOW() - INTERVAL ? SECOND)"
    );
    $st->execute([$ip, $window]);
    if (((int) $st->fetchColumn()) >= $max) return true;

    // Bloqueo por usuario (protege también a quien comparte IP con el atacante)
    if ($username !== '') {
        $st = pdo()->prepare(
            "SELECT COUNT(*) FROM intentos_acceso WHERE username = ? AND success = 0 AND created_at > (NOW() - INTERVAL ? SECOND)"
        );
        $st->execute([mb_substr($username, 0, 40), $window]);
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
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($origin === '' && ($_SERVER['HTTP_SEC_FETCH_SITE'] ?? '') !== 'cross-site') return;
    if ($origin === '' || !origin_is_allowed($origin, $app, $additional)) {
        security_event('origen_denegado');
        json_error('Origen no autorizado.', 403);
    }
}

function log_attempt(string $ip, string $username, bool $success): void {
    $st = pdo()->prepare("INSERT INTO intentos_acceso (ip, username, success) VALUES (?, ?, ?)");
    $st->execute([$ip, mb_substr($username, 0, 40), $success ? 1 : 0]);
    if (random_int(1, 200) === 1) login_purgar_intentos();
}

function audit(int $userId, string $action, string $entity, ?int $entityId, array $details = []): void {
    $st = pdo()->prepare(
        "INSERT INTO auditoria (user_id, action, entity, entity_id, details, ip) VALUES (?, ?, ?, ?, ?, ?)"
    );
    $st->execute([$userId, $action, $entity, $entityId, json_encode($details, JSON_UNESCAPED_UNICODE), client_ip()]);
}

if (PHP_SAPI !== 'cli' && production_mode()) {
    $origin = http_origin(env('APP_URL'));
    if ($origin === null || !str_starts_with($origin, 'https://')) {
        throw new RuntimeException('APP_URL debe ser una URL HTTPS en producción.');
    }
    if (!request_is_https()) {
        security_event('transporte_inseguro');
        json_error('Usa HTTPS para acceder al portal.', 403);
    }
    header('Strict-Transport-Security: max-age=31536000');
}
