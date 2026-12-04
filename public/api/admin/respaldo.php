<?php
/**
 * Respaldo de la base de datos en un archivo .sql. SOLO rol admin.
 * POST action=descargar (con X-CSRF-Token). No depende de mysqldump.
 * Exporta contenido público. Las cuentas y registros quedan fuera del navegador.
 */
declare(strict_types=1);
require_once __DIR__ . '/../../../config/security.php';

$me = require_role('admin');
if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_error('Método no permitido.', 405);
rate_limit('admin-respaldo', 5);
check_csrf();
if (input('action') !== 'descargar') json_error('Acción no válida.', 400);

$db = pdo();
// Orden de dependencias para importar en una base migrada y sin contenido previo.
$permitidas = ['categorias', 'servicios', 'servicio_palabras_clave', 'sedes',
    'preguntas_frecuentes', 'ajustes_sitio', 'noticias', 'equipo'];
$existentes = $db->query('SHOW FULL TABLES WHERE Table_type = "BASE TABLE"')->fetchAll(PDO::FETCH_COLUMN);
$tablas = array_intersect($permitidas, $existentes);

audit((int) $me['id'], 'respaldo', 'sistema', null, ['tablas' => count($tablas)]);

$ahora = new DateTime('now', new DateTimeZone('America/Lima'));
$nombre = 'contenido-csjsm-' . $ahora->format('Ymd-His') . '.sql';
while (ob_get_level()) ob_end_clean();
header('Content-Type: application/sql; charset=utf-8');
header('Content-Disposition: attachment; filename="' . $nombre . '"');
header('Cache-Control: no-store, no-cache, must-revalidate');
header('X-Content-Type-Options: nosniff');

echo "-- Respaldo Portal de Servicios Judiciales · CSJ San Martín\n";
echo '-- Generado: ' . $ahora->format('Y-m-d H:i:s') . " (America/Lima)\n-- Importar en una base migrada y sin contenido previo. Solo datos de contenido.\n\n";
echo "SET NAMES utf8mb4;\nSTART TRANSACTION;\n\n";

foreach ($tablas as $t) {
    $ident = '`' . str_replace('`', '``', (string) $t) . '`';
    if ($t === 'ajustes_sitio') {
        $keys = public_setting_keys();
        $marks = implode(',', array_fill(0, count($keys), '?'));
        $st = $db->prepare("SELECT setting_key, setting_value FROM $ident WHERE setting_key IN ($marks)");
        $st->execute($keys);
    } else {
        $st = $db->query("SELECT * FROM $ident");
    }
    $lote = [];
    $cols = null;
    while ($row = $st->fetch(PDO::FETCH_ASSOC)) {
        foreach (['created_by', 'updated_by'] as $actor) if (array_key_exists($actor, $row)) $row[$actor] = null;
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
echo "COMMIT;\n-- Fin del respaldo\n";
exit;
