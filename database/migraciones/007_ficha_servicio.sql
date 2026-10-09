-- 007: ficha de servicio (detalle administrable) + contenido inicial.
-- Aplica una sola vez via migrate.php (tabla migraciones).
DROP PROCEDURE IF EXISTS agregar_columna_servicio;
CREATE PROCEDURE agregar_columna_servicio()
BEGIN
  DECLARE n INT;
  SELECT COUNT(*) INTO n FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'servicios' AND COLUMN_NAME = 'requisitos';
  IF n = 0 THEN ALTER TABLE servicios ADD COLUMN requisitos TEXT NULL AFTER description; END IF;
  SELECT COUNT(*) INTO n FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'servicios' AND COLUMN_NAME = 'pasos';
  IF n = 0 THEN ALTER TABLE servicios ADD COLUMN pasos TEXT NULL AFTER requisitos; END IF;
  SELECT COUNT(*) INTO n FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'servicios' AND COLUMN_NAME = 'horario';
  IF n = 0 THEN ALTER TABLE servicios ADD COLUMN horario VARCHAR(255) NULL AFTER pasos; END IF;
  SELECT COUNT(*) INTO n FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'servicios' AND COLUMN_NAME = 'contacto';
  IF n = 0 THEN ALTER TABLE servicios ADD COLUMN contacto VARCHAR(255) NULL AFTER horario; END IF;
END;
CALL agregar_columna_servicio();
DROP PROCEDURE agregar_columna_servicio;

-- Fichas iniciales (orientativas, con enlaces ya validados donde existen)
UPDATE servicios SET
  requisitos = 'Documento de identidad. Escrito o formulario del trámite. Medios probatorios en PDF.',
  pasos = '1. Ingresa a la mesa de partes virtual.\n2. Registra tus datos y adjunta documentos.\n3. Envía y guarda tu constancia de recepción.',
  horario = 'Lunes a viernes, horario de Mesa de Partes (confirmar en sede).',
  contacto = 'Orientación en sede central: (042) 582080'
WHERE slug = 'mesa-de-partes';

UPDATE servicios SET
  requisitos = 'Casilla electrónica asignada (SINOE). DNI y credenciales personales.',
  pasos = '1. Ingresa al SINOE con tu usuario.\n2. Revisa tu bandeja de notificaciones.\n3. Descarga los cargos generados.',
  horario = 'Disponible en línea las 24 horas.',
  contacto = 'Soporte SINOE en canales oficiales del Poder Judicial'
WHERE slug = 'casilla-electronica';

UPDATE servicios SET
  requisitos = 'Número de expediente, nombres de las partes o materia.',
  pasos = '1. Ingresa al CEJ nacional.\n2. Busca por número, parte o materia.\n3. Revisa el estado y actuaciones publicadas.',
  horario = 'Disponible en línea las 24 horas.',
  contacto = 'Consultas en sede correspondiente al proceso'
WHERE slug = 'consulta-expedientes';

UPDATE servicios SET
  requisitos = 'Documento de identidad para trámites presenciales.',
  pasos = '1. Ubica tu sede en el directorio.\n2. Acude con tus documentos.\n3. Solicita orientación en atención al usuario.',
  horario = 'Lunes a viernes (confirmar por sede).',
  contacto = 'Sede Central Moyobamba: (042) 582080'
WHERE slug = 'directorio-sedes';

-- Dos sedes adicionales (editables; confirmar vigencia antes de publicar)
INSERT INTO servicios (slug, name, summary, description, category_id, url, link_type, icon, sort_order, featured, status)
SELECT 'seguimiento-denuncias', 'Seguimiento de Denuncias',
  'Orientación para hacer seguimiento a denuncias y procesos.',
  'Canales oficiales para consultar el estado de denuncias. Información orientativa.',
  (SELECT id FROM categorias WHERE slug = 'digital'),
  NULL, 'externo', 'search', 20, 0, 'inactivo'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM servicios WHERE slug = 'seguimiento-denuncias');

INSERT INTO sedes (name, address, province_district, hours, phone, sort_order, status) VALUES
  ('Sede Tarapoto', 'Dirección por confirmar en directorio oficial Gob.pe', 'Tarapoto · San Martín', 'Lunes a viernes (confirmar)', '(042) 582080', 2, 'activo'),
  ('Sede Juanjuí', 'Dirección por confirmar en directorio oficial Gob.pe', 'Juanjuí · Mariscal Cáceres', 'Lunes a viernes (confirmar)', '(042) 582080', 3, 'activo')
ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id);

-- FAQs adicionales para la nueva página de ayuda
INSERT INTO preguntas_frecuentes (question, answer, sort_order, status) VALUES
  ('¿Necesito crear una cuenta en este portal para hacer un trámite?',
   'No. Este portal solo orienta y enlaza a las plataformas oficiales. Los trámites se hacen en mesa de partes virtual, SINOE, REM@JU o en sede con tu DNI.', 6, 'activo'),
  ('¿Qué hago si un botón dice "Enlace por confirmar"?',
   'Significa que la URL oficial aún no fue validada por la institución. No uses enlaces no verificados; consulta en sede o en Gob.pe mientras se valida.', 7, 'activo'),
  ('¿Dónde veo el estado de mi expediente?',
   'En el CEJ nacional (cej.pj.gob.pe) con tu número de expediente o nombres de las partes. Este portal te lleva al enlace oficial.', 8, 'activo')
ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id);
