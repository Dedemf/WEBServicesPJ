<?php
/** Preguntas frecuentes activas. GET ?q= */
declare(strict_types=1);
require_once __DIR__ . '/../../config/security.php';
require_method('GET');
rate_limit('faqs', (int) (env('RATE_PUBLICO', '60') ?: 60));

$q = qparam('q', 80);
$sql = "SELECT id, question, answer FROM preguntas_frecuentes WHERE status = 'activo'";
$params = [];
if ($q !== '') { $sql .= " AND (question LIKE ? OR answer LIKE ?)"; array_push($params, "%$q%", "%$q%"); }
$sql .= " ORDER BY sort_order, id";
$st = pdo()->prepare($sql);
$st->execute($params);
json_out(['ok' => true, 'data' => $st->fetchAll()]);
