-- 008: Sedes oficiales del Distrito Judicial de San Martín (fuente: Gob.pe /sedes, CSJSM)
-- El distrito comprende el departamento de San Martín y la provincia de Alto Amazonas (Loreto).
-- Idempotente: usa UPDATE por nombre + INSERT solo si falta, por lo que puede reejecutarse.

-- Datos de referencia (se usa dos veces: para actualizar y para insertar)
-- Central telefónica: 042-582080 · Horario: lunes a viernes de 8:00 a. m. a 5:00 p. m.

-- 1. Las sedes provisionales de 007 quedan sustituidas por las oficiales verificadas.
UPDATE sedes SET status = 'inactivo' WHERE name IN ('Sede Tarapoto', 'Sede Juanjuí');

-- 2. Actualiza por nombre las sedes que ya existían (p. ej. la Sede Central de 002).
UPDATE sedes s JOIN (
  SELECT 'Sede Central · Moyobamba' name, 'Jr. Pedro Canga N° 354 (a media cuadra de la Plaza de Armas)' address, 'Moyobamba · Moyobamba · San Martín' province, 1 ordr UNION ALL
  SELECT 'Sede Juzgados Moyobamba · 20 de Abril', 'Jr. 20 de Abril Cdra 13', 'Moyobamba · Moyobamba · San Martín', 2 UNION ALL
  SELECT 'Sede Tarapoto · Martínez de Compañón', 'Jr. Martínez de Compañón N° 105 (a 20 metros de la Plaza de Armas)', 'Tarapoto · San Martín · San Martín', 3 UNION ALL
  SELECT 'Sede Extra Penal Tarapoto', 'Jr. Martínez Compañón N° 933', 'Tarapoto · San Martín · San Martín', 4 UNION ALL
  SELECT 'Sede Santa Rosa', 'Jr. Santa Rosa N° 161', 'Tarapoto · San Martín · San Martín', 5 UNION ALL
  SELECT 'Sede Juanjuí', 'Jr. Pajatén N° 748 / Jr. Prol. Miguel Grau cdra 3', 'Juanjuí · Mariscal Cáceres · San Martín', 6 UNION ALL
  SELECT 'Sede Lamas', 'Jr. Reynaldo Bartra S/N', 'Lamas · Lamas · San Martín', 7 UNION ALL
  SELECT 'Sede Picota', 'Carretera Fernando Belaunde Terry KM 59, cruce con Jr. Tiwinza', 'Picota · Picota · San Martín', 8 UNION ALL
  SELECT 'Sede Bellavista', 'Av. Lima Cdra 7, 3.er piso', 'Bellavista · Bellavista · San Martín', 9 UNION ALL
  SELECT 'Sede Rioja', 'Esquina de los Jr. Juan Simmons Sela y Jr. Teobaldo López (a 300 m de la carretera Fernando Belaunde Terry)', 'Rioja · Rioja · San Martín', 10 UNION ALL
  SELECT 'Sede Nueva Cajamarca', 'Jr. Libertad MZ. 21 LT 13', 'Nueva Cajamarca · Rioja · San Martín', 11 UNION ALL
  SELECT 'Sede San José de Sisa', 'Jr. Eladio Tapullima N° 210', 'San José de Sisa · El Dorado · San Martín', 12 UNION ALL
  SELECT 'Sede Saposoa', 'Jr. San Martín N° 554 / 556', 'Saposoa · Huallaga · San Martín', 13 UNION ALL
  SELECT 'Sede Tocache', 'Jr. San Juan N° 384', 'Tocache · Tocache · San Martín', 14 UNION ALL
  SELECT 'Sede Soritor', 'Jr. Hipólito Rangel N° 482 (a media cuadra de la Plaza de Armas)', 'Soritor · Moyobamba · San Martín', 15 UNION ALL
  SELECT 'Sede Yurimaguas', 'Jr. Bolívar N° 108', 'Yurimaguas · Alto Amazonas · Loreto', 16
) v ON v.name = s.name
SET s.address = v.address,
    s.province_district = v.province,
    s.hours = 'Lunes a viernes de 8:00 a. m. a 5:00 p. m.',
    s.mesa_hours = 'Lunes a viernes de 8:00 a. m. a 5:00 p. m.',
    s.phone = '(042) 582080',
    s.sort_order = v.ordr,
    s.status = 'activo';

-- 3. Coordenadas oficiales (Gob.pe) para el enlace "Ver mapa".
UPDATE sedes s JOIN (
  SELECT 'Sede Central · Moyobamba' name, '-6.033722' lat, '-76.973858' lon UNION ALL
  SELECT 'Sede Juzgados Moyobamba · 20 de Abril', '-6.038536', '-76.971013' UNION ALL
  SELECT 'Sede Tarapoto · Martínez de Compañón', '-6.487852', '-76.360612' UNION ALL
  SELECT 'Sede Extra Penal Tarapoto', '-6.492984', '-76.366595' UNION ALL
  SELECT 'Sede Santa Rosa', '-6.4844', '-76.364515' UNION ALL
  SELECT 'Sede Juanjuí', '-7.175596', '-76.72743' UNION ALL
  SELECT 'Sede Lamas', '-6.420469', '-76.517451' UNION ALL
  SELECT 'Sede Picota', '-6.913628', '-76.33249' UNION ALL
  SELECT 'Sede Bellavista', '-7.057363', '-76.587142' UNION ALL
  SELECT 'Sede Rioja', '-6.056322', '-77.166599' UNION ALL
  SELECT 'Sede Nueva Cajamarca', '-5.942526', '-77.307111' UNION ALL
  SELECT 'Sede San José de Sisa', '-6.613547', '-76.691711' UNION ALL
  SELECT 'Sede Saposoa', '-6.935674', '-76.770643' UNION ALL
  SELECT 'Sede Tocache', '-8.187818', '-76.510386' UNION ALL
  SELECT 'Sede Soritor', '-6.139051', '-77.102884' UNION ALL
  SELECT 'Sede Yurimaguas', '-5.894836', '-76.104054'
) v ON v.name = s.name
SET s.map_url = CONCAT('https://maps.google.com/maps?daddr=', v.lat, ',', v.lon, '&ll=');

-- 4. Inserta las sedes que aún no existan por nombre.
INSERT INTO sedes (name, address, province_district, hours, mesa_hours, phone, map_url, sort_order, status)
SELECT v.name, v.address, v.province, v.hours, v.hours, '(042) 582080',
       CONCAT('https://maps.google.com/maps?daddr=', v.lat, ',', v.lon, '&ll='), v.ordr, 'activo'
FROM (
  SELECT 'Sede Central · Moyobamba' name, 'Jr. Pedro Canga N° 354 (a media cuadra de la Plaza de Armas)' address, 'Moyobamba · Moyobamba · San Martín' province, 'Lunes a viernes de 8:00 a. m. a 5:00 p. m.' hours, '-6.033722' lat, '-76.973858' lon, 1 ordr UNION ALL
  SELECT 'Sede Juzgados Moyobamba · 20 de Abril', 'Jr. 20 de Abril Cdra 13', 'Moyobamba · Moyobamba · San Martín', 'Lunes a viernes de 8:00 a. m. a 5:00 p. m.', '-6.038536', '-76.971013', 2 UNION ALL
  SELECT 'Sede Tarapoto · Martínez de Compañón', 'Jr. Martínez de Compañón N° 105 (a 20 metros de la Plaza de Armas)', 'Tarapoto · San Martín · San Martín', 'Lunes a viernes de 8:00 a. m. a 5:00 p. m.', '-6.487852', '-76.360612', 3 UNION ALL
  SELECT 'Sede Extra Penal Tarapoto', 'Jr. Martínez Compañón N° 933', 'Tarapoto · San Martín · San Martín', 'Lunes a viernes de 8:00 a. m. a 5:00 p. m.', '-6.492984', '-76.366595', 4 UNION ALL
  SELECT 'Sede Santa Rosa', 'Jr. Santa Rosa N° 161', 'Tarapoto · San Martín · San Martín', 'Lunes a viernes de 8:00 a. m. a 5:00 p. m.', '-6.4844', '-76.364515', 5 UNION ALL
  SELECT 'Sede Juanjuí', 'Jr. Pajatén N° 748 / Jr. Prol. Miguel Grau cdra 3', 'Juanjuí · Mariscal Cáceres · San Martín', 'Lunes a viernes de 8:00 a. m. a 5:00 p. m.', '-7.175596', '-76.72743', 6 UNION ALL
  SELECT 'Sede Lamas', 'Jr. Reynaldo Bartra S/N', 'Lamas · Lamas · San Martín', 'Lunes a viernes de 8:00 a. m. a 5:00 p. m.', '-6.420469', '-76.517451', 7 UNION ALL
  SELECT 'Sede Picota', 'Carretera Fernando Belaunde Terry KM 59, cruce con Jr. Tiwinza', 'Picota · Picota · San Martín', 'Lunes a viernes de 8:00 a. m. a 5:00 p. m.', '-6.913628', '-76.33249', 8 UNION ALL
  SELECT 'Sede Bellavista', 'Av. Lima Cdra 7, 3.er piso', 'Bellavista · Bellavista · San Martín', 'Lunes a viernes de 8:00 a. m. a 5:00 p. m.', '-7.057363', '-76.587142', 9 UNION ALL
  SELECT 'Sede Rioja', 'Esquina de los Jr. Juan Simmons Sela y Jr. Teobaldo López (a 300 m de la carretera Fernando Belaunde Terry)', 'Rioja · Rioja · San Martín', 'Lunes a viernes de 8:00 a. m. a 5:00 p. m.', '-6.056322', '-77.166599', 10 UNION ALL
  SELECT 'Sede Nueva Cajamarca', 'Jr. Libertad MZ. 21 LT 13', 'Nueva Cajamarca · Rioja · San Martín', 'Lunes a viernes de 8:00 a. m. a 5:00 p. m.', '-5.942526', '-77.307111', 11 UNION ALL
  SELECT 'Sede San José de Sisa', 'Jr. Eladio Tapullima N° 210', 'San José de Sisa · El Dorado · San Martín', 'Lunes a viernes de 8:00 a. m. a 5:00 p. m.', '-6.613547', '-76.691711', 12 UNION ALL
  SELECT 'Sede Saposoa', 'Jr. San Martín N° 554 / 556', 'Saposoa · Huallaga · San Martín', 'Lunes a viernes de 8:00 a. m. a 5:00 p. m.', '-6.935674', '-76.770643', 13 UNION ALL
  SELECT 'Sede Tocache', 'Jr. San Juan N° 384', 'Tocache · Tocache · San Martín', 'Lunes a viernes de 8:00 a. m. a 5:00 p. m.', '-8.187818', '-76.510386', 14 UNION ALL
  SELECT 'Sede Soritor', 'Jr. Hipólito Rangel N° 482 (a media cuadra de la Plaza de Armas)', 'Soritor · Moyobamba · San Martín', 'Lunes a viernes de 8:00 a. m. a 5:00 p. m.', '-6.139051', '-77.102884', 15 UNION ALL
  SELECT 'Sede Yurimaguas', 'Jr. Bolívar N° 108', 'Yurimaguas · Alto Amazonas · Loreto', 'Lunes a viernes de 8:00 a. m. a 5:00 p. m.', '-5.894836', '-76.104054', 16
) v WHERE NOT EXISTS (SELECT 1 FROM sedes s WHERE s.name = v.name);

-- 5. Limpieza: elimina filas duplicadas por nombre (conserva la más antigua).
DELETE s FROM sedes s
  JOIN (SELECT name, MIN(id) mid FROM sedes GROUP BY name) k ON k.name = s.name
  WHERE s.id > k.mid;

-- 6. Referencias institucionales.
INSERT INTO ajustes_sitio (setting_key, setting_value, description) VALUES
  ('sede_address', 'Jr. Pedro Canga N° 354, Moyobamba (a media cuadra de la Plaza de Armas)', 'Dirección de la sede central'),
  ('contact_phone', '(042) 582080', 'Central telefónica'),
  ('sede_hours', 'Lunes a viernes de 8:00 a. m. a 5:00 p. m.', 'Horario de atención'),
  ('total_sedes', '16', 'Sedes del distrito judicial de San Martín'),
  ('fuente_sedes', 'Gob.pe · csjsanmartin/sedes', 'Fuente del directorio de sedes')
ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), description = VALUES(description);

-- 7. FAQs de orientación sobre sedes.
INSERT INTO preguntas_frecuentes (question, answer, sort_order, status) VALUES
  ('¿Cuántas sedes tiene la Corte Superior de Justicia de San Martín?',
   'El Distrito Judicial de San Martín cuenta con 16 sedes registradas: Sede Central y Juzgados Moyobamba (20 de Abril), Tarapoto (Martínez de Compañón), Extra Penal Tarapoto, Santa Rosa, Juanjuí, Lamas, Picota, Bellavista, Rioja, Nueva Cajamarca, San José de Sisa, Saposoa, Tocache, Soritor y Yurimaguas.', 9, 'activo'),
  ('¿El horario de atención es igual en todas las sedes?',
   'Sí. Todas las sedes atienden de lunes a viernes de 8:00 a. m. a 5:00 p. m., con el mismo horario para Mesa de Partes. Confirma siempre en la sede más cercana o en el directorio oficial en Gob.pe si necesitas una gestión con un especialista.', 10, 'activo'),
  ('¿A qué provincia pertenece cada sede?',
   'Moyobamba (Sede Central, Juzgados 20 de Abril y Soritor), San Martín (Tarapoto, Extra Penal y Santa Rosa), Mariscal Cáceres (Juanjuí), Lamas (Lamas), Picota (Picota), Bellavista (Bellavista), Rioja (Rioja y Nueva Cajamarca), El Dorado (San José de Sisa), Huallaga (Saposoa), Tocache (Tocache) y Alto Amazonas en Loreto (Yurimaguas).', 11, 'activo')
ON DUPLICATE KEY UPDATE answer = VALUES(answer);
