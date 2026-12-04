<?php
declare(strict_types=1);

/** Valida el archivo real y su geometría antes de reservar memoria en GD. */
function uploaded_image_type(array $file): ?string {
    if (($file['error'] ?? null) !== UPLOAD_ERR_OK || !is_string($file['tmp_name'] ?? null)
        || !is_uploaded_file($file['tmp_name'])) return null;
    $path = $file['tmp_name'];
    $bytes = @filesize($path);
    if ($bytes === false || $bytes < 1 || $bytes > 5 * 1024 * 1024) return null;
    return image_file_type($path);
}

function image_file_type(string $path): ?string {
    $size = @getimagesize($path);
    if (!$size || $size[0] < 1 || $size[1] < 1 || $size[0] > 8192 || $size[1] > 8192
        || $size[0] * $size[1] > 16000000) return null;
    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($path);
    if (!in_array($mime, ['image/jpeg', 'image/png', 'image/webp'], true) || $size['mime'] !== $mime) return null;
    return $mime;
}

function write_clean_image(string $source, string $destination, string $mime, callable $orient): bool {
    if (!function_exists('imagecreatefromstring')) return false;
    $data = @file_get_contents($source, false, null, 0, 5 * 1024 * 1024 + 1);
    if ($data === false || strlen($data) > 5 * 1024 * 1024) return false;
    $image = @imagecreatefromstring($data);
    unset($data);
    if ($image === false) return false;
    $image = $orient($image, $source);
    // Red de seguridad en el servidor: aunque el navegador ya comprime, nunca se guarda más de 1920 px.
    $w = imagesx($image); $h = imagesy($image); $max = 1920;
    if (max($w, $h) > $max) {
        $scaled = $w >= $h ? @imagescale($image, $max, -1, IMG_BICUBIC) : @imagescale($image, -1, $max, IMG_BICUBIC);
        if ($scaled !== false) { imagedestroy($image); $image = $scaled; }
    }
    if ($mime === 'image/png') imagesavealpha($image, true);
    $written = match ($mime) {
        'image/jpeg' => @imagejpeg($image, $destination, 82),
        'image/png' => @imagepng($image, $destination, 6),
        'image/webp' => function_exists('imagewebp') && @imagewebp($image, $destination, 80),
        default => false,
    };
    imagedestroy($image);
    if (!$written || !is_file($destination) || !filesize($destination)) {
        if (is_file($destination)) @unlink($destination);
        return false;
    }
    @chmod($destination, 0644);
    return true;
}
