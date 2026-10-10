<?php
/**
 * Rate limiting por cliente (Fase 3).
 * - Almacenamiento en tabla `rate_limit` (MySQL), atómico vía INSERT ... ON DUPLICATE KEY.
 * - Respuesta 429 con cabecera Retry-After.
 * - Límites configurables en .env; clave = cliente+ruta.
 * - No depende de la IP del proxy: se usa la sesión autenticada cuando existe.
 */
declare(strict_types=1);

/** Crea la tabla de control si no existe (idempotente). */
function rate_limit_tabla(): void {
    static $lista = false;
    if ($lista) return;
    pdo()->exec(
        "CREATE TABLE IF NOT EXISTS rate_limit (
            clave VARCHAR(190) NOT NULL,
            ventana_inicio INT UNSIGNED NOT NULL,
            usos SMALLINT UNSIGNED NOT NULL DEFAULT 0,
            actualizado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            PRIMARY KEY (clave),
            KEY ix_rate_ventana (ventana_inicio)
         ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
    );
    $lista = true;
}

/** Identificador estable del cliente: sesión si está autenticada, si no la IP. */
function rate_limit_identidad(): string {
    if (!empty($_SESSION['uid'])) return 'u' . (int) $_SESSION['uid'];
    return 'ip' . client_ip();
}

/**
 * Aplica el límite. $max = peticiones máximas por ventana.
 * Devuelve true si se superó (y ya envió la respuesta 429).
 */
function rate_limit(string $grupo, int $max, int $ventana = 60): bool {
    rate_limit_tabla();
    $ahora = time();
    $inicioVentana = $ahora - ($ahora % $ventana);
    $clave = $grupo . '|' . rate_limit_identidad();

    // Reinicio de ventana y recuento atómico
    pdo()->prepare(
        "INSERT INTO rate_limit (clave, ventana_inicio, usos) VALUES (?, ?, 1)
         ON DUPLICATE KEY UPDATE usos = IF(ventana_inicio = VALUES(ventana_inicio), usos + 1, 1),
                                 ventana_inicio = VALUES(ventana_inicio)"
    )->execute([$clave, $inicioVentana]);

    $st = pdo()->prepare("SELECT usos, ventana_inicio FROM rate_limit WHERE clave = ?");
    $st->execute([$clave]);
    $fila = $st->fetch();

    if (!$fila || (int) $fila['usos'] <= $max) return false;

    $restante = ((int) $fila['ventana_inicio'] + $ventana) - $ahora;
    header('Retry-After: ' . max(1, $restante));
    error_log('rate-limit superado grupo=' . $grupo . ' clave=' . $clave);
    json_error('Demasiadas solicitudes. Inténtalo de nuevo en unos segundos.', 429);
}

/** Borra contadores antiguos (llamar periódicamente o al azar). */
function rate_limit_purgar(int $antiguedad = 86400): void {
    pdo()->prepare("DELETE FROM rate_limit WHERE ventana_inicio < ?")->execute([time() - $antiguedad]);
}

/** Ejecuta la purga de forma probabilística (1 de cada 200 peticiones). */
function rate_limit_purga_probabilistica(): void {
    if (random_int(1, 200) === 1) rate_limit_purgar();
}
