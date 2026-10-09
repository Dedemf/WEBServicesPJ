<?php
/** Ajustes públicos del portal (sin secretos). GET ?key= */
declare(strict_types=1);
require_once __DIR__ . '/../../config/security.php';
$key = mb_substr($_GET['key'] ?? '', 0, 60);
if ($key !== '') {
    $st = pdo()->prepare("SELECT setting_key, setting_value FROM ajustes_sitio WHERE setting_key = ?");
    $st->execute([$key]);
    $row = $st->fetch();
    if (!$row) json_error('Ajuste no encontrado.', 404);
    json_out(['ok' => true, 'data' => $row]);
}
$rows = pdo()->query("SELECT setting_key, setting_value FROM ajustes_sitio ORDER BY setting_key")->fetchAll();
json_out(['ok' => true, 'data' => $rows]);
