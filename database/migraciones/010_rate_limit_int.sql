-- 010: rate_limit.usos a INT (evita tope SMALLINT ante ráfagas).
ALTER TABLE rate_limit MODIFY COLUMN usos INT UNSIGNED NOT NULL DEFAULT 0;
