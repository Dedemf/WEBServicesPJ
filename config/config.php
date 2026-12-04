<?php
/**
 * Configuración central: carga .env, expone env() y pdo().
 * Las credenciales NUNCA se versionan (.env local, .env.example como plantilla).
 */
declare(strict_types=1);

function env(string $key, string $default = ''): string {
    $server = getenv($key);
    if ($server !== false) return $server;
    static $vars = null;
    if ($vars === null) {
        $vars = [];
        $file = dirname(__DIR__) . '/.env';
        if (is_readable($file)) {
            foreach (file($file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [] as $line) {
                if (!preg_match('/^\s*([A-Z_][A-Z0-9_]*)\s*=(.*)$/', $line, $parts)) continue;
                $value = trim($parts[2]);
                if (strlen($value) >= 2 && in_array($value[0], ['"', "'"], true) && str_ends_with($value, $value[0])) {
                    $value = substr($value, 1, -1);
                }
                $vars[$parts[1]] = $value;
            }
        }
    }
    return $vars[$key] ?? $default;
}

function production_mode(): bool {
    return env('APP_ENV', 'production') !== 'development';
}

function db_dsn(bool $withDatabase = true): string {
    $host = env('DB_HOST', '127.0.0.1');
    $port = filter_var(env('DB_PORT', '3306'), FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => 65535]]);
    $name = env('DB_NAME', 'portal_csjsm');
    if ((!filter_var($host, FILTER_VALIDATE_IP) && !filter_var($host, FILTER_VALIDATE_DOMAIN, FILTER_FLAG_HOSTNAME))
        || $port === false || !preg_match('/^[A-Za-z0-9_]{1,64}$/D', $name)) {
        throw new RuntimeException('Configuración MySQL inválida.');
    }
    return 'mysql:host=' . $host . ';port=' . $port . ($withDatabase ? ';dbname=' . $name : '') . ';charset=utf8mb4';
}

function pdo(): PDO {
    static $pdo = null;
    if ($pdo === null) {
        $user = env('DB_USER', production_mode() ? '' : 'root');
        $password = env('DB_PASS');
        if (production_mode() && ($user === '' || strtolower($user) === 'root' || trim($password) === '')) {
            throw new RuntimeException('Producción requiere credenciales MySQL propias y sin privilegios globales.');
        }
        $pdo = new PDO(
            db_dsn(), $user, $password,
            [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_EMULATE_PREPARES => false, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]
        );
    }
    return $pdo;
}

function json_out(mixed $data, int $code = 200): void {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: no-store');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function json_error(string $message, int $code = 400): void {
    json_out(['ok' => false, 'error' => $message], $code);
}

/** La API devuelve errores genéricos y registra solo metadatos del fallo. */
function bootstrap_errors(): void {
    $logDir = dirname(__DIR__) . '/storage/logs';
    if (!is_dir($logDir)) @mkdir($logDir, 0750, true);
    ini_set('log_errors', '1');
    ini_set('error_log', $logDir . '/php-error.log');
    ini_set('display_errors', '0');
    ini_set('display_startup_errors', '0');
    ini_set('zend.exception_ignore_args', '1');

    set_exception_handler(static function (Throwable $error): void {
        error_log(sprintf('Fallo API: %s en %s:%d', get_class($error), basename($error->getFile()), $error->getLine()));
        json_error('Error interno del servidor.', 500);
    });

    register_shutdown_function(static function (): void {
        $error = error_get_last();
        if (!$error || !in_array($error['type'], [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR], true)) return;
        if (headers_sent()) return;
        if (ob_get_level() > 0) ob_clean();
        json_error('Error interno del servidor.', 500);
    });
}

/**
 * Parámetro de consulta validado: solo texto, con tope de longitud.
 * Rechaza arrays/objetos (400) y valores demasiado largos (413).
 */
function qparam(string $key, int $max = 80): string {
    if (!isset($_GET[$key])) return '';
    $v = $_GET[$key];
    if (!is_string($v) || !mb_check_encoding($v, 'UTF-8')) json_error('Parámetro no válido.', 400);
    if (mb_strlen($v) > $max) json_error('Parámetro demasiado largo.', 413);
    return trim($v);
}

/** Exige que el método HTTP sea uno de los indicados; si no, 405. */
function require_method(string ...$methods): void {
    $m = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    if (!in_array($m, $methods, true)) json_error('Método no permitido.', 405);
}

/** Lee JSON del cuerpo o parámetros POST saneados. */
function input(string $key, string $default = ''): string {
    static $body = null;
    if ($body === null) {
        if (str_starts_with($_SERVER['CONTENT_TYPE'] ?? '', 'application/json')) {
            $raw = file_get_contents('php://input', false, null, 0, 131073);
            if ($raw === false || strlen($raw) > 131072) json_error('El cuerpo de la solicitud es demasiado grande.', 413);
            $body = json_decode($raw, true, 16);
            if (json_last_error() !== JSON_ERROR_NONE || !is_array($body) || !str_starts_with(ltrim($raw), '{')) {
                json_error('El cuerpo JSON no es válido.', 400);
            }
        } else {
            $body = $_POST;
        }
    }
    $v = $body[$key] ?? $default;
    if (!is_string($v) || !mb_check_encoding($v, 'UTF-8')) json_error('Campo de formulario inválido.', 400);
    return trim($v);
}

/** Estas claves contienen exclusivamente datos destinados al portal público. */
function public_setting_keys(): array {
    return [
        'site_name', 'sede_address', 'contact_phone', 'url_gob', 'url_tramites',
        'url_sedes', 'url_contacto', 'sede_hours', 'total_sedes', 'fuente_sedes',
    ];
}

function is_https_url(string $value): bool {
    $url = filter_var($value, FILTER_VALIDATE_URL);
    if ($url === false) return false;
    $parts = parse_url($url);
    return $parts !== false && strtolower($parts['scheme'] ?? '') === 'https'
        && !isset($parts['user']) && !isset($parts['pass']);
}
