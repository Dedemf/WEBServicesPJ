<?php
/**
 * Gestión de sedes judiciales. Roles admin y editor (eliminar: solo admin).
 * GET action=listar · POST action=guardar|estado|eliminar (con X-CSRF-Token)
 * Foto: JPG/PNG/WebP ≤5 MB, se re-encodea para limpiar metadatos.
 */
declare(strict_types=1);
require_once __DIR__ . '/../../../config/security.php';

$me = require_role('admin', 'editor');
$method = $_SERVER['REQUEST_METHOD'];
$action = qparam('action', 40) ?: input('action');
$db = pdo();
rate_limit('admin-sedes', (int) (env('RATE_ADMIN', '30') ?: 30));
require_same_origin();
rate_limit_purga_probabilistica();
$upDir = realpath(__DIR__ . '/../../uploads') . DIRECTORY_SEPARATOR . 'sedes';
if (!is_dir($upDir)) mkdir($upDir, 0755, true);
define('SEDES_UPDIR', $upDir);

if ($method === 'GET' && $action === 'listar') {
    $rows = $db->query("SELECT * FROM sedes ORDER BY sort_order, name")->fetchAll();
    json_out(['ok' => true, 'data' => $rows]);
}
if ($method !== 'POST') json_error('Método no permitido.', 405);
check_csrf();

/** Guarda la foto de la sede; devuelve la ruta o null si no se envió. */
function sede_guardar_foto(array $file): ?string {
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
    $dest = SEDES_UPDIR . DIRECTORY_SEPARATOR . $name;
    $ok = false;
    if (function_exists('imagecreatefromstring')) {
        $data = @file_get_contents($file['tmp_name']);
        $img = $data !== false ? @imagecreatefromstring($data) : false;
        unset($data);
        if ($img === false) json_error('El archivo no es una imagen válida.', 400);
        if (imagesx($img) * imagesy($img) > 40 * 1024 * 1024) { imagedestroy($img); json_error('La imagen es demasiado grande.', 400); }
        $img = sede_enderezar_exif($img, $file['tmp_name']);
        if ($mime === 'image/jpeg') $ok = @imagejpeg($img, $dest, 88);
        elseif ($mime === 'image/png') { @imagesavealpha($img, true); $ok = @imagepng($img, $dest, 6); }
        elseif ($mime === 'image/webp' && function_exists('imagewebp')) $ok = @imagewebp($img, $dest, 85);
        imagedestroy($img);
        if (!$ok) json_error('No se pudo procesar la fotografía.', 400);
    } else {
        if (!move_uploaded_file($file['tmp_name'], $dest)) json_error('No se pudo guardar la fotografía.', 400);
    }
    @chmod($dest, 0644);
    return 'uploads/sedes/' . $name;
}

/** Endereza la imagen según su etiqueta EXIF (fotos de celular). */
function sede_enderezar_exif(GdImage $img, string $tmp): GdImage {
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

function sede_borrar_foto(?string $src): void {
    if (!$src) return;
    if (!preg_match('#^uploads/sedes/[A-Za-z0-9]+\.(jpg|png|webp)$#', $src)) return;
    $path = realpath(__DIR__ . '/../../') . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $src);
    if ($path && is_file($path)) @unlink($path);
}

/** Texto opcional: recorta y devuelve null si queda vacío. */
function sede_texto(string $k, int $max): ?string {
    $v = trim(mb_substr(input($k), 0, $max));
    return $v === '' ? null : $v;
}

if ($action === 'guardar') {
    $id = (int) input('id');
    $name = mb_substr(trim(input('name')), 0, 120);
    $address = mb_substr(trim(input('address')), 0, 255);
    if (mb_strlen($name) < 3) json_error('Indica el nombre de la sede.', 400);
    if (mb_strlen($address) < 3) json_error('Indica la dirección de la sede.', 400);

    // province_district se guarda como "Distrito · Provincia · Departamento".
    $partes = array_filter([
        mb_substr(trim(input('district')), 0, 40),
        mb_substr(trim(input('province')), 0, 40),
        mb_substr(trim(input('department')), 0, 40) ?: 'San Martín',
    ], fn($x) => $x !== '');
    $pd = implode(' · ', $partes);

    $email = sede_texto('email', 120);
    if ($email !== null && !filter_var($email, FILTER_VALIDATE_EMAIL)) json_error('El correo no es válido.', 400);
    $map = sede_texto('map_url', 500);
    if ($map !== null && !preg_match('#^https://#i', $map)) json_error('El enlace del mapa debe empezar con https://', 400);
    $ext = sede_texto('phone_extension', 10);
    if ($ext !== null && !preg_match('/^[0-9]{2,10}$/', $ext)) json_error('El anexo debe tener solo números.', 400);
    $order = max(0, (int) input('sort_order'));
    $status = in_array(input('status'), ['activo', 'inactivo'], true) ? input('status') : 'activo';

    $actual = null;
    if ($id > 0) {
        $st = $db->prepare("SELECT * FROM sedes WHERE id = ?");
        $st->execute([$id]);
        $actual = $st->fetch();
        if (!$actual) json_error('Sede no encontrada.', 404);
    }
    $img = $actual['image_url'] ?? null;
    if (input('remove_photo') === '1') { sede_borrar_foto($img); $img = null; }
    if (isset($_FILES['photo'])) {
        $nueva = sede_guardar_foto($_FILES['photo']);
        if ($nueva !== null) {
            if ($img !== $nueva) sede_borrar_foto($img);
            $img = $nueva;
        }
    }
    $campos = [$name, $address, $pd ?: null, sede_texto('hours', 255), sede_texto('mesa_hours', 255), sede_texto('phone', 60),
        $ext, sede_texto('phone_office', 120), $email, $map, $img, sede_texto('image_caption', 160), $order, $status];

    if ($id > 0) {
        $db->prepare(
            "UPDATE sedes SET name=?, address=?, province_district=?, hours=?, mesa_hours=?, phone=?, phone_extension=?,
             phone_office=?, email=?, map_url=?, image_url=?, image_caption=?, sort_order=?, status=? WHERE id=?"
        )->execute([...$campos, $id]);
        audit((int) $me['id'], 'actualizar', 'sedes', $id, ['name' => $name]);
    } else {
        $db->prepare(
            "INSERT INTO sedes (name, address, province_district, hours, mesa_hours, phone, phone_extension,
             phone_office, email, map_url, image_url, image_caption, sort_order, status)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)"
        )->execute($campos);
        $id = (int) $db->lastInsertId();
        audit((int) $me['id'], 'crear', 'sedes', $id, ['name' => $name]);
    }
    json_out(['ok' => true, 'id' => $id]);
}

if ($action === 'estado') {
    $id = (int) input('id');
    $status = input('status') === 'activo' ? 'activo' : 'inactivo';
    if ($id <= 0) json_error('ID inválido.', 400);
    $db->prepare("UPDATE sedes SET status = ? WHERE id = ?")->execute([$status, $id]);
    audit((int) $me['id'], 'estado', 'sedes', $id, ['status' => $status]);
    json_out(['ok' => true]);
}

if ($action === 'eliminar') {
    $admin = require_role('admin');
    $id = (int) input('id');
    if ($id <= 0) json_error('ID inválido.', 400);
    $st = $db->prepare("SELECT name, image_url FROM sedes WHERE id = ?");
    $st->execute([$id]);
    $row = $st->fetch();
    if (!$row) json_error('Sede no encontrada.', 404);
    sede_borrar_foto($row['image_url'] ?? null);
    $db->prepare("DELETE FROM sedes WHERE id = ?")->execute([$id]);
    audit((int) $admin['id'], 'eliminar', 'sedes', $id, ['name' => $row['name'] ?? '']);
    json_out(['ok' => true]);
}

json_error('Acción no válida.', 400);
