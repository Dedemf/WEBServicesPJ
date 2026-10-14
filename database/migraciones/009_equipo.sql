-- 009: Equipo de trabajo (página Nosotros). Administrable desde el panel.
-- Cada integrante: foto, nombre, cargo y área. Se agrupa por área en el portal.
CREATE TABLE IF NOT EXISTS equipo (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(120) NOT NULL,
  role VARCHAR(120) NOT NULL,
  area VARCHAR(120) NOT NULL DEFAULT 'Coordinación de Servicios Judiciales',
  photo VARCHAR(255) NULL,
  sort_order INT NOT NULL DEFAULT 0,
  status ENUM('activo','inactivo') NOT NULL DEFAULT 'activo',
  created_by INT UNSIGNED NULL,
  updated_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_equipo_status (status, sort_order),
  CONSTRAINT fk_equipo_created_by FOREIGN KEY (created_by) REFERENCES usuarios (id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_equipo_updated_by FOREIGN KEY (updated_by) REFERENCES usuarios (id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
