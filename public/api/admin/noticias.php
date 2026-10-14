<?php
/**
 * Gestión de noticias. Roles admin y editor.
 * Fotos JPG/PNG/WebP ≤5 MB c/u; máximo configurable (NEWS_MAX_PHOTOS, por defecto 100).
 * Las fotos se suben en lotes para no depender de los límites del servidor:
 *   POST action=guardar           (primer lote + datos de la noticia)
 *   POST action=agregar_fotos     (lotes siguientes, misma noticia)
 *   POST action=destacar|archivar · GET action=listar
 */
declare(strict_types=1);
require_once __DIR__ . '/../../../config/security.php';
require_once __DIR__ . '/../../../config/news-placement.php';

$me = require_role('admin', 'editor');
$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? ($_POST['action'] ?? '');
$db = pdo();
rate_limit('admin-noticias', (int) (env('RATE_ADMIN', '30') ?: 30));
require_same_origin();
rate_limit_purga_probabilistica();
$upDir = realpath(__DIR__ . '/../../uploads') . DIRECTORY_SEPARATOR . 'noticias';
if (!is_dir($upDir)) mkdir($upDir, 0755, true);
define('NEWS_UPDIR', $upDir);
// Máximo de fotografías por noticia. Configurable en .env (NEWS_MAX_PHOTOS).
define('NEWS_MAX_PHOTOS', max(1, (int) (env('NEWS_MAX_PHOTOS', '100') ?: 100)));

if ($method === 'GET' && $action === 'listar') {
    $st = $db->query("SELECT * FROM noticias ORDER BY published_at DESC, created_at DESC");
    $rows = $st->fetchAll();
    foreach ($rows as &$r) $r['photos'] = $r['photos'] ? json_decode($r['photos'], true) : [];
    json_out(['ok' => true, 'data' => $rows]);
}
if ($method !== 'POST') json_error('Método no permitido.', 405);
check_csrf();

/** Normaliza watch/youtu.be/shorts/live a embed. '' = sin video. Lanza error si no es YouTube. */
function youtube_embed(string $url): string {
    $url = trim($url);
    if ($url === '') return '';
    if (!preg_match('#^(https://)?(www\.|m\.)?(youtube\.com|youtu\.be)/#i', $url)) {
        json_error('El video debe ser un enlace de YouTube (watch, youtu.be, embed o shorts).', 400);
    }
    if (preg_match('#(?:youtube\.com/(?:watch\?v=|embed/|shorts/|live/)|youtu\.be/)([\w-]{11})#i', $url, $m)) {
        return 'https://www.youtube.com/embed/' . $m[1];
    }
    json_error('No se reconoció el video de YouTube. Revisa el enlace.', 400);
}

/** Carpeta de fotos de una noticia (una carpeta por noticia, para mantener el orden). */
function news_photo_dir(string $id): string {
    $safe = preg_replace('/[^A-Za-z0-9_-]/', '', $id);
    $dir = NEWS_UPDIR . DIRECTORY_SEPARATOR . $safe;
    if (!is_dir($dir)) mkdir($dir, 0755, true);
    return $dir;
}

/** Borra una carpeta de fotos y su contenido (uso interno si falla el guardado). */
function news_remove_dir(string $dir): void {
    if (!is_dir($dir)) return;
    foreach (glob($dir . DIRECTORY_SEPARATOR . '*') ?: [] as $f) { if (is_file($f)) @unlink($f); }
    @rmdir($dir);
}

/**
 * Guarda las fotos recibidas y devuelve tambien cuantas se rechazaron,
 * para informar al editor en lugar de descartarlas en silencio.
 * $huecos = espacio libre que queda en la noticia.
 */
function guardar_fotos(array $files, string $id, int $huecos): array {
    $dir = news_photo_dir($id);
    // Cuota total de disco para uploads (evita llenado malicioso). 0 = sin límite.
    $quotaMb = (int) (env('UPLOADS_QUOTA_MB', '500') ?: 500);
    $out = [];
    $rechazadas = 0;
    $map = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
    $items = [];
    if (isset($files['name']) && is_array($files['name'])) {
        foreach ($files['name'] as $i => $n) {
            $items[] = ['name' => $n, 'type' => $files['type'][$i] ?? '', 'tmp_name' => $files['tmp_name'][$i] ?? '', 'error' => $files['error'][$i] ?? 4, 'size' => $files['size'][$i] ?? 0];
        }
    }
    foreach ($items as $f) {
        if (count($out) >= $huecos) { $rechazadas++; continue; }
        if (($f['error'] ?? 4) !== UPLOAD_ERR_OK) { $rechazadas++; error_log('foto rechazada (codigo ' . $f['error'] . ') noticia=' . $id . ' ip=' . client_ip()); continue; }
        if (($f['size'] ?? 0) > 5 * 1024 * 1024 || ($f['size'] ?? 0) <= 0) { $rechazadas++; continue; }
        if (!is_uploaded_file($f['tmp_name'])) { $rechazadas++; continue; }
        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $mime = $finfo->file($f['tmp_name']);
        if (!isset($map[$mime])) { $rechazadas++; error_log('foto rechazada (mime ' . $mime . ') noticia=' . $id . ' ip=' . client_ip()); continue; }
        if (!@getimagesize($f['tmp_name'])) { $rechazadas++; continue; }
        if ($quotaMb > 0 && uploads_disk_usage() > $quotaMb * 1024 * 1024) {
            $rechazadas++;
            error_log('foto rechazada (cuota uploads llena) noticia=' . $id . ' ip=' . client_ip());
            continue;
        }
        $name = bin2hex(random_bytes(12)) . '.' . $map[$mime];
        $dest = $dir . DIRECTORY_SEPARATOR . $name;
        // Re-encode con GD: elimina EXIF/scripts ocultos en metadatos. Si GD falla, rechaza.
        if (!reencode_image($f['tmp_name'], $dest, $mime)) { $rechazadas++; error_log('foto rechazada (re-encode falló) noticia=' . $id . ' ip=' . client_ip()); continue; }
        @chmod($dest, 0644);
        $out[] = ['src' => 'uploads/noticias/' . $id . '/' . $name];
    }
    return ['fotos' => $out, 'rechazadas' => $rechazadas];
}

/** Tamaño total usado en uploads/noticias (para cuota anti-DoS). */
function uploads_disk_usage(): int {
    $total = 0;
    $base = NEWS_UPDIR;
    if (!is_dir($base)) return 0;
    try {
        $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($base, FilesystemIterator::SKIP_DOTS));
        $n = 0;
        foreach ($it as $file) {
            if ($file->isFile()) $total += $file->getSize();
            if (++$n > 20000 || $total > 2 * 1024 * 1024 * 1024) break;
        }
    } catch (Throwable $e) { return 0; }
    return $total;
}

/** Re-encodea la imagen para limpiar metadatos. Devuelve true si quedó imagen válida. */
function reencode_image(string $tmp, string $dest, string $mime): bool {
    if (!function_exists('imagecreatefromstring')) {
        // Sin GD no se puede sanitizar: solo mover si ya pasó finfo+getimagesize.
        return move_uploaded_file($tmp, $dest);
    }
    $data = @file_get_contents($tmp);
    if ($data === false || $data === '') return false;
    $img = @imagecreatefromstring($data);
    unset($data);
    if ($img === false) return false;
    // Tope de megapíxeles para evitar descompresión gigante (image bomb).
    if (imagesx($img) * imagesy($img) > 40 * 1024 * 1024) { imagedestroy($img); return false; }
    $img = noticia_enderezar_exif($img, $tmp);
    $ok = false;
    if ($mime === 'image/jpeg') $ok = @imagejpeg($img, $dest, 88);
    elseif ($mime === 'image/png') { @imagesavealpha($img, true); $ok = @imagepng($img, $dest, 6); }
    elseif ($mime === 'image/webp' && function_exists('imagewebp')) $ok = @imagewebp($img, $dest, 85);
    imagedestroy($img);
    return $ok && is_file($dest) && filesize($dest) > 0;
}

/** Endereza la imagen según su etiqueta EXIF (fotos de celular). */
function noticia_enderezar_exif(GdImage $img, string $tmp): GdImage {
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

/* Acepta un id de noticia con formato valido. */
function news_id_valido(string $id): bool {
    return (bool) preg_match('/^[A-Za-z0-9_-]{1,40}$/', $id);
}

if ($action === 'destacar') {
    $id = mb_substr(trim($_POST['id'] ?? ''), 0, 40);
    $on = news_position($_POST['featured'] ?? '0');
    if ($id === '') json_error('ID inválido.', 400);
    begin_news_placement($db);
    check_news_placement($db, $id, $on);
    $db->prepare("UPDATE noticias SET featured = ?, updated_by = ? WHERE id = ?")->execute([$on, $me['id'], $id]);
    audit((int) $me['id'], $on ? 'destacar' : 'quitar-destacado', 'noticias', null, ['id' => $id]);
    $db->commit();
    json_out(['ok' => true]);
}

if ($action === 'guardar') {
    $in = fn(string $k, int $max = 5000): string => mb_substr(trim($_POST[$k] ?? ''), 0, $max);
    $id = $in('id', 40);
    $title = $in('title', 160);
    $summary = $in('summary', 280);
    $body = $in('body', 20000);
    $category = $in('category', 60) ?: 'Institucional';
    $external = $in('external', 500);
    $video = youtube_embed($in('video', 500));
    if (mb_strlen($title) < 5) json_error('El título es muy corto.', 400);
    if (mb_strlen($summary) < 10) json_error('Agrega un resumen.', 400);
    if ($body === '') json_error('El contenido está vacío.', 400);
    if ($external !== '' && !preg_match('#^https://#i', $external)) json_error('El enlace externo debe usar https://', 400);
    $featured = news_position($_POST['featured'] ?? '0');
    $replaceId = $in('replace_featured_id', 40);
    $status = in_array($_POST['status'] ?? '', ['activo', 'inactivo', 'archivado'], true) ? $_POST['status'] : 'activo';
    $date = $in('published_at', 10);
    if ($date === '') $date = date('Y-m-d');
    $parsedDate = DateTimeImmutable::createFromFormat('!Y-m-d', $date);
    if (!$parsedDate || $parsedDate->format('Y-m-d') !== $date) {
        json_error('La fecha de publicación no es válida.', 422);
    }
    $primary = max(0, (int) ($_POST['primary_photo_index'] ?? 0));

    // El id se resuelve antes de guardar fotos: cada noticia tiene su carpeta.
    $esNueva = $id === '';
    if ($esNueva) $id = 'n' . date('YmdHis') . bin2hex(random_bytes(3));
    if (!news_id_valido($id)) json_error('Identificador de noticia no válido.', 422);
    begin_news_placement($db);
    check_news_placement($db, $id, $status === 'activo' ? $featured : 0, $replaceId);

    $existing = [];
    if (!$esNueva) {
        $st = $db->prepare("SELECT photos, image FROM noticias WHERE id = ?");
        $st->execute([$id]);
        $row = $st->fetch();
        if ($row) $existing = $row['photos'] && is_array(json_decode($row['photos'], true)) ? json_decode($row['photos'], true) : [];
    }
    // Las conservadas se mantienen en el orden en que llegan del panel.
    $keep = json_decode($_POST['keep_photos'] ?? '[]', true);
    $kept = is_array($keep)
        ? array_values(array_filter(array_map(fn($i) => $existing[$i] ?? null, array_map('intval', $keep)), fn($p) => $p !== null))
        : $existing;
    $huecos = max(0, NEWS_MAX_PHOTOS - count($kept));
    $new = isset($_FILES['photos']) ? guardar_fotos($_FILES['photos'], $id, $huecos) : ['fotos' => [], 'rechazadas' => 0];
    $photos = array_values(array_slice(array_merge($kept, $new['fotos']), 0, NEWS_MAX_PHOTOS));
    $image = $photos[$primary]['src'] ?? $photos[0]['src'] ?? ($existing[0]['src'] ?? null);

    try {
        replace_news_placement($db, $replaceId, $status === 'activo' ? $featured : 0, (int) $me['id']);
        $db->prepare(
            "INSERT INTO noticias (id, title, summary, body, category, image, photos, primary_photo_index, external, video_url, featured, official, status, published_at, created_by, updated_by)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE title=VALUES(title), summary=VALUES(summary), body=VALUES(body), category=VALUES(category),
               image=VALUES(image), photos=VALUES(photos), primary_photo_index=VALUES(primary_photo_index), external=VALUES(external),
               video_url=VALUES(video_url), featured=VALUES(featured), status=VALUES(status), published_at=VALUES(published_at), updated_by=VALUES(updated_by)"
        )->execute([$id, $title, $summary, $body, $category, $image, json_encode($photos, JSON_UNESCAPED_UNICODE), $primary,
            $external ?: null, $video ?: null, $featured, $status, $date, $me['id'], $me['id']]);
    } catch (Throwable $e) {
        if ($db->inTransaction()) $db->rollBack();
        if ($esNueva) news_remove_dir(news_photo_dir($id)); // no dejar fotos huérfanas
        throw $e;
    }
    audit((int) $me['id'], $esNueva ? 'crear' : 'guardar', 'noticias', null, ['id' => $id, 'title' => $title, 'fotos' => count($photos)]);
    $db->commit();
    json_out([
        'ok' => true, 'id' => $id, 'fotos' => count($photos), 'rechazadas' => $new['rechazadas'],
        'max_fotos' => NEWS_MAX_PHOTOS, 'pendientes' => max(0, NEWS_MAX_PHOTOS - count($photos)),
    ]);
}

/**
 * Lotes adicionales de fotos para una noticia ya creada.
 * El panel envía una petición por lote para no depender de los límites del servidor.
 */
if ($action === 'agregar_fotos') {
    $id = mb_substr(trim($_POST['id'] ?? ''), 0, 40);
    if ($id === '' || !news_id_valido($id)) json_error('Identificador de noticia no válido.', 422);
    $primary = max(0, (int) ($_POST['primary_photo_index'] ?? 0));

    $st = $db->prepare("SELECT photos, image FROM noticias WHERE id = ?");
    $st->execute([$id]);
    $row = $st->fetch();
    if (!$row) json_error('Noticia no encontrada.', 404);
    $existing = $row['photos'] && is_array(json_decode($row['photos'], true)) ? json_decode($row['photos'], true) : [];

    $huecos = max(0, NEWS_MAX_PHOTOS - count($existing));
    if ($huecos === 0) {
        json_out(['ok' => false, 'error' => 'La noticia ya alcanzó el máximo de fotografías permitido.', 'fotos' => count($existing), 'max_fotos' => NEWS_MAX_PHOTOS, 'pendientes' => 0], 409);
    }
    $new = isset($_FILES['photos']) ? guardar_fotos($_FILES['photos'], $id, $huecos) : ['fotos' => [], 'rechazadas' => 0];
    $photos = array_values(array_slice(array_merge($existing, $new['fotos']), 0, NEWS_MAX_PHOTOS));
    $image = $photos[$primary]['src'] ?? ($row['image'] ?: ($photos[0]['src'] ?? null));

    $db->prepare("UPDATE noticias SET photos = ?, image = ?, primary_photo_index = ?, updated_by = ? WHERE id = ?")
        ->execute([json_encode($photos, JSON_UNESCAPED_UNICODE), $image, min($primary, max(0, count($photos) - 1)), $me['id'], $id]);
    audit((int) $me['id'], 'agregar-fotos', 'noticias', null, ['id' => $id, 'nuevas' => count($new['fotos'])]);
    json_out([
        'ok' => true, 'id' => $id, 'fotos' => count($photos), 'rechazadas' => $new['rechazadas'],
        'max_fotos' => NEWS_MAX_PHOTOS, 'pendientes' => max(0, NEWS_MAX_PHOTOS - count($photos)),
    ]);
}

if ($action === 'archivar') {
    $id = mb_substr(trim($_POST['id'] ?? ''), 0, 40);
    if ($id === '') json_error('ID inválido.', 400);
    $db->prepare("UPDATE noticias SET status = 'archivado', updated_by = ? WHERE id = ?")->execute([$me['id'], $id]);
    audit((int) $me['id'], 'archivar', 'noticias', null, ['id' => $id]);
    json_out(['ok' => true]);
}

json_error('Acción no válida.', 400);
