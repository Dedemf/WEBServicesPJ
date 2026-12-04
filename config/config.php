<?php
/**
 * Configuración central: carga .env, expone env() y pdo().
 * Las credenciales NUNCA se versionan (.env local, .env.example como plantilla).
 */
declare(strict_types=1);

function env(string $key, string $default = ''): string {
    $server = getenv($key);
    if ($server !== false && $server !== '') return $server;
    static $vars = null;
    if ($vars === null) {
        $vars = [];
        foreach (['../.env', __DIR__ . '/../.env', __DIR__ . '/../../.env'] as $path) {
            $file = realpath($path) ?: $path;
            if (is_readable($file)) {
                foreach (file($file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $line) {
                    $line = trim($line);
                    if ($line === '' || str_starts_with($line, '#')) continue;
                    [$k, $v] = array_pad(explode('=', $line, 2), 2, '');
                    $vars[trim($k)] = trim($v);
                }
                break;
            }
        }
    }
    return $vars[$key] ?? $default;
}

function pdo(): PDO {
    static $pdo = null;
    if ($pdo === null) {
        $pdo = new PDO(
            'mysql:host=' . env('DB_HOST', '127.0.0.1') . ';dbname=' . env('DB_NAME', 'portal_csjsm') . ';charset=utf8mb4',
            env('DB_USER', 'root'),
            env('DB_PASS', ''),
            [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_EMULATE_PREPARES => false, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::MYSQL_ATTR_INIT_COMMAND => "SET time_zone = '-05:00'"] // hora de Lima en cualquier servidor
        );
    }
    return $pdo;
}

function json_out(mixed $data, int $code = 200): void {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function json_error(string $message, int $code = 400): void {
    json_out(['ok' => false, 'error' => $message], $code);
}

/**
 * Errores: nunca se muestran detalles al cliente (Fase 2, hallazgo S1).
 * En desarrollo se muestran para depurar; en producción van al log.
 */
function bootstrap_errors(): void {
    $dev = env('APP_ENV', 'production') === 'development';
    $logDir = dirname(__DIR__) . '/storage/logs';
    if (!is_dir($logDir)) @mkdir($logDir, 0750, true);

    ini_set('log_errors', '1');
    ini_set('error_log', $logDir . '/php-error.log');
    ini_set('display_errors', $dev ? '1' : '0');
    ini_set('display_startup_errors', $dev ? '1' : '0');

    if (!$dev) {
        set_exception_handler(static function (Throwable $e): void {
            error_log(sprintf(
                '[%s] %s: %s en %s:%d',
                date('c'), get_class($e), $e->getMessage(), $e->getFile(), $e->getLine()
            ));
            if (!headers_sent()) {
                http_response_code(500);
                header('Content-Type: application/json; charset=utf-8');
                header('X-Content-Type-Options: nosniff');
            }
            echo json_encode(['ok' => false, 'error' => 'Error interno del servidor.'], JSON_UNESCAPED_UNICODE);
            exit;
        });

        register_shutdown_function(static function (): void {
            $e = error_get_last();
            if ($e && in_array($e['type'], [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR], true)) {
                error_log(sprintf('[%s] fatal: %s en %s:%d', date('c'), $e['message'], $e['file'], $e['line']));
                if (!headers_sent()) {
                    http_response_code(500);
                    header('Content-Type: application/json; charset=utf-8');
                    header('X-Content-Type-Options: nosniff');
                }
                if (ob_get_level() > 0) @ob_clean();
                echo json_encode(['ok' => false, 'error' => 'Error interno del servidor.'], JSON_UNESCAPED_UNICODE);
            }
        });
    }
}

/**
 * Parámetro de consulta validado: solo texto, con tope de longitud.
 * Rechaza arrays/objetos (400) y valores demasiado largos (413).
 */
function qparam(string $key, int $max = 80): string {
    if (!isset($_GET[$key])) return '';
    $v = $_GET[$key];
    if (!is_string($v)) json_error('Parámetro no válido.', 400);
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
        $raw = file_get_contents('php://input') ?: '';
        if (str_starts_with($_SERVER['CONTENT_TYPE'] ?? '', 'application/json')) {
            $body = json_decode($raw, true);
            if (json_last_error() !== JSON_ERROR_NONE || !is_array($body)) {
                json_error('El cuerpo JSON no es válido.', 400);
            }
        } else {
            $body = $_POST;
        }
    }
    $v = $body[$key] ?? $default;
    return is_string($v) ? trim($v) : $default;
}
