<?php
/**
 * Crea (o actualiza) el usuario MySQL de la aplicación con privilegios SOLO sobre su base.
 * Uso en el despliegue: se ejecuta si existen DB_ROOT_USER/DB_ROOT_PASS; después esas
 * variables deben borrarse del servicio. Solo CLI.
 */
declare(strict_types=1);

if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require_once __DIR__ . '/../config/config.php';

$host = getenv('DB_HOST') ?: '';
$port = (int) (getenv('DB_PORT') ?: 3306);
$root = getenv('DB_ROOT_USER') ?: 'root';
$rootPass = getenv('DB_ROOT_PASS') ?: '';
$db = getenv('DB_NAME') ?: '';
$user = getenv('DB_USER') ?: '';
$pass = getenv('DB_PASS') ?: '';

if ($host === '' || $rootPass === '' || $user === '' || $pass === '' || !preg_match('/^[A-Za-z0-9_]{1,64}$/', $db)
    || !preg_match('/^[A-Za-z0-9_]{1,32}$/', $user) || strtolower($user) === 'root') {
    fwrite(STDERR, "provision-db-user: variables incompletas o usuario no permitido.\n");
    exit(1);
}

try {
    $pdo = new PDO(db_dsn(false), $root, $rootPass, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
    $pdo->exec("CREATE DATABASE IF NOT EXISTS `$db` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
    $q = $pdo->quote($pass);
    $pdo->exec("CREATE USER IF NOT EXISTS '$user'@'%' IDENTIFIED BY $q");
    $pdo->exec("ALTER USER '$user'@'%' IDENTIFIED BY $q");
    $pdo->exec("GRANT SELECT, INSERT, UPDATE, DELETE ON `$db`.* TO '$user'@'%'");
    echo "Usuario '$user' listo con privilegios solo sobre `$db`.\n";
} catch (Throwable $e) {
    fwrite(STDERR, "No se pudo provisionar el usuario MySQL.\n");
    exit(1);
}
