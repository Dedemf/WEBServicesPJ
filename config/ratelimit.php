<?php
/**
 * Rate limiting por cliente (Fase 3).
 * - Almacenamiento en tabla `rate_limit` (MySQL), atómico vía INSERT ... ON DUPLICATE KEY.
 * - Respuesta 429 con cabecera Retry-After.
 * - Límites configurables en .env; clave = cliente+ruta.
 * - No depende de la IP del proxy: se usa la sesión autenticada cuando existe.
 */
declare(strict_types=1);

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
    $max = max(1, min(10000, $max));
    $ventana = max(1, min(86400, $ventana));
    $ahora = time();
    $inicioVentana = $ahora - ($ahora % $ventana);
    $clave = $grupo . '|' . rate_limit_identidad();

    // El contador se recupera de la misma conexión, sin leer la fila después de otra petición.
    $db = pdo();
    $db->prepare(
        "INSERT INTO rate_limit (clave, ventana_inicio, usos) VALUES (?, ?, LAST_INSERT_ID(1))
         ON DUPLICATE KEY UPDATE usos = LAST_INSERT_ID(IF(ventana_inicio = ?, usos + 1, 1)),
                                 ventana_inicio = ?"
    )->execute([$clave, $inicioVentana, $inicioVentana, $inicioVentana]);
    $usos = (int) $db->query('SELECT LAST_INSERT_ID()')->fetchColumn();
    rate_limit_purga_probabilistica();
    if ($usos <= $max) return false;

    header('Retry-After: ' . max(1, $inicioVentana + $ventana - $ahora));
    security_event('limite_peticiones');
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
