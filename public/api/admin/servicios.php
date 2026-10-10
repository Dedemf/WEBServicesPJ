<?php
/**
 * Gestión del catálogo. Roles admin y editor.
 * GET action=listar · POST action=guardar|estado|archivar (con X-CSRF-Token)
 */
declare(strict_types=1);
require_once __DIR__ . '/../../../config/security.php';

$me = require_role('admin', 'editor');
$method = $_SERVER['REQUEST_METHOD'];
$action = qparam('action', 40) ?: input('action');
$db = pdo();
rate_limit('admin-servicios', (int) (env('RATE_ADMIN', '30') ?: 30));
require_same_origin();
rate_limit_purga_probabilistica();

if ($method === 'GET' && $action === 'listar') {
    $st = $db->query(
        "SELECT s.*, c.slug AS category_slug, c.name AS category_name
         FROM servicios s JOIN categorias c ON c.id = s.category_id
         ORDER BY s.sort_order, s.name"
    );
    $cats = $db->query("SELECT id, slug, name FROM categorias WHERE status = 'activo' ORDER BY sort_order")->fetchAll();
    json_out(['ok' => true, 'data' => $st->fetchAll(), 'categorias' => $cats]);
}
if ($method !== 'POST') json_error('Método no permitido.', 405);
check_csrf();

function slugify(string $t): string {
    $t = iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', mb_strtolower($t)) ?: '';
    return trim(preg_replace('/[^a-z0-9]+/', '-', $t), '-') ?: 'servicio';
}

if ($action === 'guardar') {
    $id = (int) input('id');
    $name = mb_substr(input('name'), 0, 120);
    $summary = mb_substr(input('summary'), 0, 255);
    $description = mb_substr(input('description'), 0, 5000);
    $requisitos = mb_substr(input('requisitos'), 0, 5000);
    $pasos = mb_substr(input('pasos'), 0, 5000);
    $horario = mb_substr(input('horario'), 0, 255);
    $contacto = mb_substr(input('contacto'), 0, 255);
    $categoryId = (int) input('category_id');
    $url = input('url');
    $linkType = input('link_type') === 'interno' ? 'interno' : 'externo';
    $icon = preg_replace('/[^a-z-]/', '', mb_substr(input('icon'), 0, 50)) ?: 'grid';
    $order = max(0, (int) input('sort_order'));
    $featured = input('featured') === '1' ? 1 : 0;
    $status = in_array(input('status'), ['activo', 'inactivo', 'archivado'], true) ? input('status') : 'inactivo';
    if (mb_strlen($name) < 3) json_error('El nombre es muy corto.', 400);
    if (mb_strlen($summary) < 10) json_error('Agrega un resumen descriptivo.', 400);
    if ($url !== '' && !preg_match('#^https://#i', $url)) json_error('La URL debe empezar con https://', 400);
    if ($url === '') { $url = null; $status = 'inactivo'; } // Sin URL validada no se publica
    $existing = null;
    if ($id > 0) {
        $lookup = $db->prepare('SELECT slug, link_type FROM servicios WHERE id = ?');
        $lookup->execute([$id]);
        $existing = $lookup->fetch();
        if (!$existing) json_error('Servicio no encontrado.', 404);
    }
    // Editing the display name must not invalidate existing links to the ficha.
    $slug = input('slug') !== ''
        ? slugify(mb_substr(input('slug'), 0, 60))
        : ($existing['slug'] ?? slugify($name));
    if ($existing && input('link_type') === '') $linkType = $existing['link_type'];
    if ($id > 0) {
        try {
            $db->prepare(
            "UPDATE servicios SET slug=?, name=?, summary=?, description=?, requisitos=?, pasos=?, horario=?, contacto=?, category_id=?, url=?, link_type=?, icon=?, sort_order=?, featured=?, status=?, updated_by=? WHERE id=?"
            )->execute([$slug, $name, $summary, $description ?: null, $requisitos ?: null, $pasos ?: null, $horario ?: null, $contacto ?: null, $categoryId, $url, $linkType, $icon, $order, $featured, $status, $me['id'], $id]);
        } catch (PDOException $e) {
            if (($e->errorInfo[1] ?? 0) === 1062) json_error('Ya existe un servicio con ese identificador.', 409);
            throw $e;
        }
        audit((int) $me['id'], 'actualizar', 'servicios', $id, ['name' => $name, 'status' => $status]);
        json_out(['ok' => true, 'id' => $id]);
    }
    try {
        $db->prepare(
            "INSERT INTO servicios (slug, name, summary, description, requisitos, pasos, horario, contacto, category_id, url, link_type, icon, sort_order, featured, status, created_by)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
        )->execute([$slug, $name, $summary, $description ?: null, $requisitos ?: null, $pasos ?: null, $horario ?: null, $contacto ?: null, $categoryId, $url, $linkType, $icon, $order, $featured, $status, $me['id']]);
    } catch (PDOException $e) {
        if (($e->errorInfo[1] ?? 0) === 1062) json_error('Ya existe un servicio con ese nombre.', 409);
        throw $e;
    }
    $id = (int) $db->lastInsertId();
    audit((int) $me['id'], 'crear', 'servicios', $id, ['name' => $name]);
    json_out(['ok' => true, 'id' => $id]);
}

$id = (int) input('id');
if ($id <= 0) json_error('ID inválido.', 400);

if ($action === 'estado') {
    $status = in_array(input('status'), ['activo', 'inactivo'], true) ? input('status') : 'inactivo';
    if ($status === 'activo') {
        $chk = $db->prepare("SELECT url FROM servicios WHERE id = ?");
        $chk->execute([$id]);
        $url = $chk->fetchColumn();
        if (!$url) json_error('Valida la URL oficial antes de publicar.', 400);
    }
    $db->prepare("UPDATE servicios SET status = ?, updated_by = ? WHERE id = ?")->execute([$status, $me['id'], $id]);
    audit((int) $me['id'], 'estado', 'servicios', $id, ['status' => $status]);
    json_out(['ok' => true]);
}

if ($action === 'archivar') {
    $db->prepare("UPDATE servicios SET status = 'archivado', updated_by = ? WHERE id = ?")->execute([$me['id'], $id]);
    audit((int) $me['id'], 'archivar', 'servicios', $id);
    json_out(['ok' => true]);
}

json_error('Acción no válida.', 400);
