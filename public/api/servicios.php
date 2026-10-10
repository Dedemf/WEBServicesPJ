<?php
/** Ficha de servicio: solo activos. GET ?q=&categoria=&destacados=1&slug= */
declare(strict_types=1);
require_once __DIR__ . '/../../config/security.php';
require_method('GET');
rate_limit('servicios', (int) (env('RATE_PUBLICO', '60') ?: 60));

$cols = 's.slug, s.name, s.summary, s.description, c.slug AS category,
         c.name AS label, s.url, s.link_type, s.icon, s.sort_order, s.featured';
// Columnas de ficha (007) si existen
try {
    $has = pdo()->query("SHOW COLUMNS FROM servicios LIKE 'requisitos'")->fetch();
    if ($has) $cols .= ', s.requisitos, s.pasos, s.horario, s.contacto';
} catch (Throwable $e) {}

$slug = qparam('slug', 60);
if ($slug !== '') {
    $st = pdo()->prepare(
        "SELECT $cols FROM servicios s JOIN categorias c ON c.id = s.category_id
         WHERE s.slug = ? AND s.status = 'activo' LIMIT 1"
    );
    $st->execute([$slug]);
    $row = $st->fetch();
    if (!$row) json_error('Servicio no disponible.', 404);
    json_out(['ok' => true, 'data' => $row]);
}

$q = qparam('q', 80);
$cat = qparam('categoria', 40) ?: 'todos';
$allowed = ['todos', 'digital', 'atencion', 'institucional'];
if (!in_array($cat, $allowed, true)) $cat = 'todos';
$featured = null;
if (isset($_GET['destacados'])) {
    $value = qparam('destacados', 1);
    if (!in_array($value, ['0', '1'], true)) json_error('Filtro de destacados no válido.', 422);
    $featured = (int) $value;
}

$sql = "SELECT $cols FROM servicios s JOIN categorias c ON c.id = s.category_id
        WHERE s.status = 'activo'";
$params = [];
if ($cat !== 'todos') { $sql .= " AND c.slug = ?"; $params[] = $cat; }
if ($featured !== null) { $sql .= " AND s.featured = ?"; $params[] = $featured; }
if ($q !== '') { $sql .= " AND (s.name LIKE ? OR s.summary LIKE ? OR s.description LIKE ?)"; array_push($params, "%$q%", "%$q%", "%$q%"); }
$sql .= " ORDER BY s.sort_order, s.name";

$st = pdo()->prepare($sql);
$st->execute($params);
json_out(['ok' => true, 'data' => $st->fetchAll()]);
