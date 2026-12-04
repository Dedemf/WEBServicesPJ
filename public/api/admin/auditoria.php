<?php
/**
 * Registro de actividad (solo lectura). SOLO rol admin.
 * GET action=listar&pagina=1&q=texto&entidad=noticias&accion=login
 */
declare(strict_types=1);
require_once __DIR__ . '/../../../config/security.php';

require_role('admin');
if ($_SERVER['REQUEST_METHOD'] !== 'GET') json_error('Método no permitido.', 405);
rate_limit('admin-auditoria', (int) (env('RATE_ADMIN', '30') ?: 30));

$porPagina = 20;
$pagina = max(1, (int) qparam('pagina', 6));
$q = qparam('q', 60);
$entidad = qparam('entidad', 40);
$accion = qparam('accion', 40);

$where = [];
$args = [];
if ($entidad !== '') { $where[] = 'a.entity = ?'; $args[] = $entidad; }
if ($accion !== '')  { $where[] = 'a.action = ?'; $args[] = $accion; }
if ($q !== '') {
    $like = '%' . str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $q) . '%';
    $where[] = '(u.username LIKE ? OR u.display_name LIKE ? OR a.action LIKE ? OR a.entity LIKE ? OR a.ip LIKE ?)';
    array_push($args, $like, $like, $like, $like, $like);
}
$w = $where ? 'WHERE ' . implode(' AND ', $where) : '';
$db = pdo();

$st = $db->prepare("SELECT COUNT(*) FROM auditoria a LEFT JOIN usuarios u ON u.id = a.user_id $w");
$st->execute($args);
$total = (int) $st->fetchColumn();

$offset = ($pagina - 1) * $porPagina;
$st = $db->prepare(
    "SELECT a.id, a.action, a.entity, a.entity_id, a.details, a.ip, a.created_at,
            u.username, u.display_name
       FROM auditoria a LEFT JOIN usuarios u ON u.id = a.user_id
       $w ORDER BY a.id DESC LIMIT $porPagina OFFSET $offset"
);
$st->execute($args);

$threshold = max(1, min(50, (int) env('LOGIN_MAX_ATTEMPTS', '5')));
$attemptQuery = $db->prepare(
    'SELECT COALESCE(SUM(fallos), 0) AS fallos, COALESCE(SUM(fallos >= ?), 0) AS origenes
       FROM (SELECT COUNT(*) AS fallos FROM intentos_acceso
              WHERE success = 0 AND created_at >= CURRENT_TIMESTAMP - INTERVAL 15 MINUTE
              GROUP BY ip) recientes'
);
$attemptQuery->execute([$threshold]);
$attempts = $attemptQuery->fetch();
json_out([
    'ok' => true,
    'data' => $st->fetchAll(),
    'total' => $total,
    'seguridad' => ['fallos' => (int) $attempts['fallos'], 'origenes' => (int) $attempts['origenes'], 'umbral' => $threshold],
    'pagina' => $pagina,
    'paginas' => max(1, (int) ceil($total / $porPagina)),
    'entidades' => $db->query('SELECT DISTINCT entity FROM auditoria ORDER BY entity')->fetchAll(PDO::FETCH_COLUMN),
    'acciones' => $db->query('SELECT DISTINCT action FROM auditoria ORDER BY action')->fetchAll(PDO::FETCH_COLUMN),
]);
