<?php
/** Sedes activas del distrito judicial. GET ?q= */
declare(strict_types=1);
require_once __DIR__ . '/../../config/security.php';
require_method('GET');
rate_limit('sedes', (int) (env('RATE_PUBLICO', '60') ?: 60));

$q = qparam('q', 80);

$sql = "SELECT id, name, address, province_district, hours, mesa_hours, phone, phone_extension, phone_office, email, map_url, image_url, image_caption, sort_order
        FROM sedes WHERE status = 'activo'";
$params = [];
if ($q !== '') {
    $sql .= " AND (name LIKE ? OR address LIKE ? OR province_district LIKE ?)";
    array_push($params, "%$q%", "%$q%", "%$q%");
}
$sql .= " ORDER BY sort_order, name";

$st = pdo()->prepare($sql);
$st->execute($params);
$sedes = $st->fetchAll();

// Datos contrastados con el directorio enlazado por el Portal de Transparencia.
$official = json_decode((string)file_get_contents(__DIR__ . '/../../config/sedes-oficiales.json'), true);

// province_district tiene la forma "Distrito · Provincia · Departamento".
// Se expone por separado para poder agrupar por provincia en la interfaz.
$provincias = [];
$departamentos = [];
foreach ($sedes as &$s) {
    $partes = array_values(array_filter(array_map('trim', explode('·', (string)$s['province_district']))));
    $n = count($partes);
    $s['district'] = $n > 0 ? $partes[0] : '';
    $s['province'] = $n > 1 ? $partes[1] : ($partes[0] ?? '');
    $s['department'] = $n > 0 ? $partes[$n - 1] : '';
    $s['is_central'] = mb_stripos($s['name'], 'Sede Central') === 0;
    $extra = $official['sedes'][$s['name']] ?? [];
    // Los datos editados en el panel (base de datos) tienen prioridad sobre el JSON de respaldo.
    foreach (['phone_extension', 'phone_office', 'image_url', 'image_caption'] as $c) {
        if (($s[$c] ?? '') === '' || $s[$c] === null) unset($s[$c]);
    }
    $s = array_merge($extra, $s);
    $s['phone_kind'] = preg_replace('/\D/', '', (string)$s['phone']) === '042582080' ? 'central' : 'direct';
    $s['verified_at'] = $official['verified_at'] ?? '';
    if ($s['province'] !== '' && !in_array($s['province'], $provincias, true)) $provincias[] = $s['province'];
    if ($s['department'] !== '' && !in_array($s['department'], $departamentos, true)) $departamentos[] = $s['department'];
}
unset($s);

json_out([
    'ok' => true,
    'total' => count($sedes),
    'provincias' => $provincias,
    'departamentos' => $departamentos,
    'data' => $sedes,
]);
