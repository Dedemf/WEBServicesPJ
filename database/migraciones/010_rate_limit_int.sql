CREATE TABLE IF NOT EXISTS rate_limit (
    clave VARCHAR(190) NOT NULL,
    ventana_inicio INT UNSIGNED NOT NULL,
    usos INT UNSIGNED NOT NULL DEFAULT 0,
    actualizado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (clave),
    KEY ix_rate_ventana (ventana_inicio)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 010: rate_limit.usos a INT (evita tope SMALLINT ante ráfagas).
ALTER TABLE rate_limit MODIFY COLUMN usos INT UNSIGNED NOT NULL DEFAULT 0;
