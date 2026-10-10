<?php
declare(strict_types=1);

// Existing featured=1 remains secondary; 2 explicitly selects the large card.
function news_position(mixed $value): int {
    if (!is_scalar($value) || !in_array((string) $value, ['0', '1', '2'], true)) {
        json_error('La posición de portada no es válida.', 422);
    }
    return (int) $value;
}

function begin_news_placement(PDO $db): void {
    $key = 'news-home-' . substr(hash('sha256', env('DB_NAME')), 0, 32);
    $st = $db->prepare('SELECT GET_LOCK(?, 10)'); $st->execute([$key]);
    if ((int) $st->fetchColumn() !== 1) json_error('Otra noticia se está guardando. Vuelve a intentarlo.', 409);
    register_shutdown_function(static function () use ($db, $key): void {
        if ($db->inTransaction()) $db->rollBack();
        $db->prepare('SELECT RELEASE_LOCK(?)')->execute([$key]);
    });
    $db->beginTransaction();
}

function news_placement_check(PDO $db, string $id, int $position, string $replaceId = ''): ?array {
    if ($position === 0) return null;
    $st = $db->prepare("SELECT id, title, published_at FROM noticias WHERE status='activo' AND featured=? AND id<>? ORDER BY published_at DESC, id DESC");
    $st->execute([$position, $id]); $rows = $st->fetchAll();
    if ($replaceId !== '' && $replaceId !== $id && in_array($replaceId, array_column($rows, 'id'), true)) return null;
    $limit = $position === 2 ? 1 : 3;
    if (count($rows) < $limit && $replaceId === '') return null;
    return ['ok'=>false, 'error'=>$position===2?'Ya hay una noticia principal en portada.':'Ya hay tres noticias secundarias en portada.',
        'position'=>$position, 'destacadas'=>$rows];
}

function check_news_placement(PDO $db, string $id, int $position, string $replaceId = ''): void {
    $conflict = news_placement_check($db, $id, $position, $replaceId);
    if ($conflict !== null) json_out($conflict, 409);
}

function replace_news_placement(PDO $db, string $replaceId, int $position, int $userId): void {
    if ($replaceId === '' || $position === 0) return;
    $db->prepare("UPDATE noticias SET featured=0, updated_by=? WHERE id=? AND featured=? AND status='activo'")
        ->execute([$userId, $replaceId, $position]);
    audit($userId, 'quitar-destacado', 'noticias', null, ['id'=>$replaceId]);
}
