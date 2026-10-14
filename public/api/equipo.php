<?php
/** Equipo activo para la página Nosotros, agrupado por área. GET (público). */
declare(strict_types=1);
require_once __DIR__ . '/../../config/security.php';
require_method('GET');
rate_limit('equipo', (int) (env('RATE_PUBLICO', '60') ?: 60));

$rows = pdo()->query(
    "SELECT id, name, role, area, photo, sort_order FROM equipo
     WHERE status = 'activo' ORDER BY area, sort_order, name"
)->fetchAll();

$areas = [];
foreach ($rows as $r) {
    $a = trim((string) ($r['area'] ?? ''));
    if ($a === '') $a = 'Equipo';
    if (!in_array($a, $areas, true)) $areas[] = $a;
}
sort($areas, SORT_NATURAL | SORT_FLAG_CASE);

json_out(['ok' => true, 'total' => count($rows), 'areas' => $areas, 'data' => $rows]);
