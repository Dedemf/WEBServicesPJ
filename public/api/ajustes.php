<?php
/** Ajustes públicos del portal (sin secretos). GET ?key= */
declare(strict_types=1);
require_once __DIR__ . '/../../config/security.php';
require_method('GET');
rate_limit('ajustes', (int) (env('RATE_PUBLICO', '60') ?: 60));

$key = qparam('key', 60);
if ($key !== '') {
    if (!preg_match('/^[a-z0-9_]{1,60}$/', $key)) json_error('Clave no válida.', 422);
    $st = pdo()->prepare("SELECT setting_key, setting_value FROM ajustes_sitio WHERE setting_key = ?");
    $st->execute([$key]);
    $row = $st->fetch();
    if (!$row) json_error('Ajuste no encontrado.', 404);
    json_out(['ok' => true, 'data' => $row]);
}
$rows = pdo()->query("SELECT setting_key, setting_value FROM ajustes_sitio ORDER BY setting_key")->fetchAll();
json_out(['ok' => true, 'data' => $rows]);
