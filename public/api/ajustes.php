<?php
/** Ajustes públicos del portal (sin secretos). GET ?key= */
declare(strict_types=1);
require_once __DIR__ . '/../../config/security.php';
require_method('GET');
rate_limit('ajustes', (int) (env('RATE_PUBLICO', '60') ?: 60));

$key = qparam('key', 60);
if ($key !== '') {
    if (!preg_match('/^[a-z0-9_]{1,60}$/', $key)) json_error('Clave no válida.', 422);
    if (!in_array($key, public_setting_keys(), true)) json_error('Ajuste no encontrado.', 404);
    $st = pdo()->prepare("SELECT setting_key, setting_value FROM ajustes_sitio WHERE setting_key = ?");
    $st->execute([$key]);
    $row = $st->fetch();
    if (!$row) json_error('Ajuste no encontrado.', 404);
    json_out(['ok' => true, 'data' => $row]);
}
$keys = public_setting_keys();
$marks = implode(',', array_fill(0, count($keys), '?'));
$st = pdo()->prepare("SELECT setting_key, setting_value FROM ajustes_sitio WHERE setting_key IN ($marks) ORDER BY setting_key");
$st->execute($keys);
$rows = $st->fetchAll();
json_out(['ok' => true, 'data' => $rows]);
