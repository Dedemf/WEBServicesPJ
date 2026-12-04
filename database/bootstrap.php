<?php
/**
 * Preparación inicial del despliegue (solo CLI, idempotente):
 *  - IMPORT_CONTENIDO=1  → carga database/seed/contenido.sql una sola vez (noticias, servicios, sedes, equipo…).
 *  - BOOTSTRAP_ADMIN_PASS → crea el administrador inicial si todavía no existe ninguno.
 * Después de usarse, borra esas variables del servicio.
 */
declare(strict_types=1);

if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require_once __DIR__ . '/../config/config.php';

try {
    $db = pdo();

    if (getenv('IMPORT_CONTENIDO') === '1') {
        $marca = 'seed_contenido';
        $st = $db->prepare('SELECT COUNT(*) FROM ajustes_sitio WHERE setting_key = ?');
        $st->execute([$marca]);
        if ((int) $st->fetchColumn() > 0) {
            echo "Contenido inicial: ya importado, se omite.\n";
        } else {
            $file = __DIR__ . '/seed/contenido.sql';
            if (!is_readable($file)) throw new RuntimeException('Falta database/seed/contenido.sql');
            $n = 0;
            foreach (preg_split('/\r?\n/', (string) file_get_contents($file)) as $line) {
                $line = trim($line);
                if ($line === '' || str_starts_with($line, '--')) continue;
                $db->exec($line);
                $n++;
            }
            $db->prepare('INSERT INTO ajustes_sitio (setting_key, setting_value, description) VALUES (?, ?, ?)')
               ->execute([$marca, date('Y-m-d'), 'Carga inicial de contenido aplicada']);
            echo "Contenido inicial importado ($n sentencias).\n";
        }
    }

    $pass = getenv('BOOTSTRAP_ADMIN_PASS') ?: '';
    if ($pass !== '') {
        if (mb_strlen($pass) < 10 || strlen($pass) > 72 || str_contains($pass, "\0")) throw new RuntimeException('BOOTSTRAP_ADMIN_PASS debe tener al menos 10 caracteres.');
        $hay = (int) $db->query("SELECT COUNT(*) FROM usuarios WHERE role = 'admin' AND status = 'activo'")->fetchColumn();
        if ($hay > 0) {
            echo "Administrador: ya existe uno activo, se omite.\n";
        } else {
            $user = getenv('BOOTSTRAP_ADMIN_USER') ?: 'admin';
            if (!preg_match('/^[a-z0-9._-]{3,40}$/i', $user)) throw new RuntimeException('BOOTSTRAP_ADMIN_USER inválido.');
            $db->prepare(
                "INSERT INTO usuarios (username, display_name, password_hash, role, status, must_change_password)
                 VALUES (?, 'Administrador', ?, 'admin', 'activo', 1)"
            )->execute([$user, password_hash($pass, defined('PASSWORD_ARGON2ID') ? PASSWORD_ARGON2ID : PASSWORD_DEFAULT)]);
            echo "Administrador '$user' creado (debe cambiar la clave al entrar).\n";
        }
    }
} catch (Throwable $e) {
    fwrite(STDERR, "Falló la preparación inicial de datos.\n");
    exit(1);
}
