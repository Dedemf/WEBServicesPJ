<?php
/**
 * Gestión del equipo (página Nosotros). Roles admin y editor.
 * GET action=listar · POST action=guardar|archivar (con X-CSRF-Token)
 * Foto: JPG/PNG/WebP ≤5 MB, se re-encodea para limpiar metadatos.
 */
declare(strict_types=1);
require_once __DIR__ . '/../../../config/security.php';

$me = require_role('admin', 'editor');
$method = $_SERVER['REQUEST_METHOD'];
$action = qparam('action', 40) ?: input('action');
$db = pdo();
rate_limit('admin-equipo', (int) (env('RATE_ADMIN', '30') ?: 30));
require_same_origin();
rate_limit_purga_probabilistica();
$upDir = realpath(__DIR__ . '/../../uploads') . DIRECTORY_SEPARATOR . 'equipo';
if (!is_dir($upDir)) mkdir($upDir, 0755, true);
define('EQUIPO_UPDIR', $upDir);

if ($method === 'GET' && $action === 'listar') {
    $st = $db->query("SELECT * FROM equipo ORDER BY area, sort_order, name");
    $rows = $st->fetchAll();
    $areas = $db->query("SELECT DISTINCT area FROM equipo WHERE status = 'activo' ORDER BY area")->fetchAll(PDO::FETCH_COLUMN);
    json_out(['ok' => true, 'data' => $rows, 'areas' => $areas ?: []]);
}
if ($method !== 'POST') json_error('Método no permitido.', 405);
check_csrf();

/** Guarda la foto del integrante; devuelve la ruta o null si no se envió. */
function equipo_guardar_foto(array $file): ?string {
    if (($file['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) return null;
    if (($file['error'] ?? 4) !== UPLOAD_ERR_OK) json_error('No se pudo recibir la fotografía.', 400);
    if (($file['size'] ?? 0) > 5 * 1024 * 1024 || ($file['size'] ?? 0) <= 0) {
        json_error('La fotografía debe ocupar menos de 5 MB.', 400);
    }
    if (!is_uploaded_file($file['tmp_name'])) json_error('No se pudo recibir la fotografía.', 400);
    $map = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime = $finfo->file($file['tmp_name']);
    if (!isset($map[$mime])) json_error('La foto debe ser JPG, PNG o WebP.', 400);
    if (!@getimagesize($file['tmp_name'])) json_error('El archivo no es una imagen válida.', 400);
    $name = bin2hex(random_bytes(12)) . '.' . $map[$mime];
    $dest = EQUIPO_UPDIR . DIRECTORY_SEPARATOR . $name;
    $ok = false;
    if (function_exists('imagecreatefromstring')) {
        $data = @file_get_contents($file['tmp_name']);
        $img = $data !== false ? @imagecreatefromstring($data) : false;
        unset($data);
        if ($img === false) json_error('El archivo no es una imagen válida.', 400);
        if (imagesx($img) * imagesy($img) > 40 * 1024 * 1024) { imagedestroy($img); json_error('La imagen es demasiado grande.', 400); }
        $img = foto_enderezar_exif($img, $file['tmp_name']);
        if ($mime === 'image/jpeg') $ok = @imagejpeg($img, $dest, 88);
        elseif ($mime === 'image/png') { @imagesavealpha($img, true); $ok = @imagepng($img, $dest, 6); }
        elseif ($mime === 'image/webp' && function_exists('imagewebp')) $ok = @imagewebp($img, $dest, 85);
        imagedestroy($img);
        if (!$ok) json_error('No se pudo procesar la fotografía.', 400);
    } else {
        if (!move_uploaded_file($file['tmp_name'], $dest)) json_error('No se pudo guardar la fotografía.', 400);
    }
    @chmod($dest, 0644);
    return 'uploads/equipo/' . $name;
}

/** Endereza la imagen según su etiqueta EXIF (fotos de celular). */
function foto_enderezar_exif(GdImage $img, string $tmp): GdImage {
    if (!function_exists('exif_read_data')) return $img;
    $exif = @exif_read_data($tmp);
    $orient = (int) ($exif['Orientation'] ?? 1);
    if ($orient < 2 || $orient > 8) return $img;
    if (in_array($orient, [2, 4, 5, 7], true) && function_exists('imageflip')) {
        if ($orient === 2) imageflip($img, IMG_FLIP_HORIZONTAL);
        elseif ($orient === 4) imageflip($img, IMG_FLIP_VERTICAL);
        elseif ($orient === 5) { imageflip($img, IMG_FLIP_VERTICAL); $img = imagerotate($img, -90, 0); }
        elseif ($orient === 7) { imageflip($img, IMG_FLIP_HORIZONTAL); $img = imagerotate($img, -90, 0); }
    } elseif ($orient === 3) $img = imagerotate($img, 180, 0);
    elseif ($orient === 6) $img = imagerotate($img, -90, 0);
    elseif ($orient === 8) $img = imagerotate($img, 90, 0);
    return $img;
}

function equipo_borrar_foto(?string $src): void {
    if (!$src) return;
    if (!preg_match('#^uploads/equipo/[A-Za-z0-9]+\.(jpg|png|webp)$#', $src)) return;
    $path = realpath(__DIR__ . '/../../') . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $src);
    if ($path && is_file($path)) @unlink($path);
}

if ($action === 'guardar') {
    $id = (int) input('id');
    $name = mb_substr(input('name'), 0, 120);
    $role = mb_substr(input('role'), 0, 120);
    $area = mb_substr(input('area'), 0, 120) ?: 'Coordinación de Servicios Judiciales';
    $order = max(0, (int) input('sort_order'));
    $status = in_array(input('status'), ['activo', 'inactivo'], true) ? input('status') : 'activo';
    if (mb_strlen($name) < 3) json_error('Indica el nombre del integrante.', 400);
    if (mb_strlen($role) < 3) json_error('Indica el cargo del integrante.', 400);

    $quitarFoto = input('remove_photo') === '1';
    $actual = null;
    if ($id > 0) {
        $st = $db->prepare("SELECT * FROM equipo WHERE id = ?");
        $st->execute([$id]);
        $actual = $st->fetch();
        if (!$actual) json_error('Integrante no encontrado.', 404);
    }
    $photo = $actual['photo'] ?? null;
    if ($quitarFoto) { equipo_borrar_foto($photo); $photo = null; }
    if (isset($_FILES['photo'])) {
        $nueva = equipo_guardar_foto($_FILES['photo']);
        if ($nueva !== null) {
            if ($photo !== $nueva) equipo_borrar_foto($photo);
            $photo = $nueva;
        }
    }

    if ($id > 0) {
        $db->prepare(
            "UPDATE equipo SET name=?, role=?, area=?, photo=?, sort_order=?, status=?, updated_by=? WHERE id=?"
        )->execute([$name, $role, $area, $photo, $order, $status, $me['id'], $id]);
        audit((int) $me['id'], 'actualizar', 'equipo', $id, ['name' => $name, 'area' => $area]);
    } else {
        $db->prepare(
            "INSERT INTO equipo (name, role, area, photo, sort_order, status, created_by)
             VALUES (?, ?, ?, ?, ?, ?, ?)"
        )->execute([$name, $role, $area, $photo, $order, $status, $me['id']]);
        $id = (int) $db->lastInsertId();
        audit((int) $me['id'], 'crear', 'equipo', $id, ['name' => $name, 'area' => $area]);
    }
    json_out(['ok' => true, 'id' => $id]);
}

if ($action === 'archivar') {
    $id = (int) input('id');
    if ($id <= 0) json_error('ID inválido.', 400);
    $db->prepare("UPDATE equipo SET status = 'inactivo', updated_by = ? WHERE id = ?")->execute([$me['id'], $id]);
    audit((int) $me['id'], 'archivar', 'equipo', $id);
    json_out(['ok' => true]);
}

if ($action === 'eliminar') {
    // Borrado definitivo (registro + foto): solo administradores.
    $admin = require_role('admin');
    $id = (int) input('id');
    if ($id <= 0) json_error('ID inválido.', 400);
    $st = $db->prepare("SELECT photo, name FROM equipo WHERE id = ?");
    $st->execute([$id]);
    $row = $st->fetch();
    if (!$row) json_error('Integrante no encontrado.', 404);
    equipo_borrar_foto($row['photo'] ?? null);
    $db->prepare("DELETE FROM equipo WHERE id = ?")->execute([$id]);
    audit((int) $admin['id'], 'eliminar', 'equipo', $id, ['name' => $row['name'] ?? '']);
    json_out(['ok' => true]);
}

json_error('Acción no válida.', 400);
