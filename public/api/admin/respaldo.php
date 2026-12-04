<?php
/**
 * Respaldo de la base de datos en un archivo .sql. SOLO rol admin.
 * POST action=descargar (con X-CSRF-Token). No depende de mysqldump.
 * Incluye contraseñas hasheadas: el archivo es confidencial.
 */
declare(strict_types=1);
require_once __DIR__ . '/../../../config/security.php';

$me = require_role('admin');
if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_error('Método no permitido.', 405);
rate_limit('admin-respaldo', 5);
require_same_origin();
check_csrf();
if (input('action') !== 'descargar') json_error('Acción no válida.', 400);

$db = pdo();
// Tablas temporales: se respalda solo la estructura.
$sinDatos = ['rate_limit', 'intentos_acceso'];
$tablas = $db->query('SHOW FULL TABLES WHERE Table_type = "BASE TABLE"')->fetchAll(PDO::FETCH_COLUMN);
sort($tablas);

audit((int) $me['id'], 'respaldo', 'sistema', null, ['tablas' => count($tablas)]);

$ahora = new DateTime('now', new DateTimeZone('America/Lima'));
$nombre = 'respaldo-csjsm-' . $ahora->format('Ymd-His') . '.sql';
while (ob_get_level()) ob_end_clean();
header('Content-Type: application/sql; charset=utf-8');
header('Content-Disposition: attachment; filename="' . $nombre . '"');
header('Cache-Control: no-store, no-cache, must-revalidate');
header('X-Content-Type-Options: nosniff');

echo "-- Respaldo Portal de Servicios Judiciales · CSJ San Martín\n";
echo '-- Generado: ' . $ahora->format('Y-m-d H:i:s') . " (America/Lima)\n-- Archivo confidencial (incluye hashes de contraseñas).\n\n";
echo "SET NAMES utf8mb4;\nSET FOREIGN_KEY_CHECKS=0;\nSET SQL_MODE='NO_AUTO_VALUE_ON_ZERO';\n\n";

foreach ($tablas as $t) {
    $ident = '`' . str_replace('`', '``', (string) $t) . '`';
    $create = $db->query("SHOW CREATE TABLE $ident")->fetch(PDO::FETCH_NUM)[1];
    echo "DROP TABLE IF EXISTS $ident;\n$create;\n\n";
    if (in_array($t, $sinDatos, true)) continue;

    $st = $db->query("SELECT * FROM $ident");
    $lote = [];
    $cols = null;
    while ($row = $st->fetch(PDO::FETCH_ASSOC)) {
        if ($cols === null) $cols = '`' . implode('`,`', array_keys($row)) . '`';
        $vals = [];
        foreach ($row as $v) $vals[] = $v === null ? 'NULL' : $db->quote((string) $v);
        $lote[] = '(' . implode(',', $vals) . ')';
        if (count($lote) >= 200) {
            echo "INSERT INTO $ident ($cols) VALUES\n" . implode(",\n", $lote) . ";\n";
            $lote = [];
        }
    }
    if ($lote) echo "INSERT INTO $ident ($cols) VALUES\n" . implode(",\n", $lote) . ";\n";
    echo "\n";
}
echo "SET FOREIGN_KEY_CHECKS=1;\n-- Fin del respaldo\n";
exit;
