-- 011: Sedes administrables desde el panel (extensión, oficina, foto y leyenda).
-- Los valores que antes vivían en config/sedes-oficiales.json se copian a la base.
ALTER TABLE sedes
  ADD COLUMN phone_extension VARCHAR(10) NULL AFTER phone,
  ADD COLUMN phone_office VARCHAR(120) NULL AFTER phone_extension,
  ADD COLUMN image_url VARCHAR(255) NULL AFTER map_url,
  ADD COLUMN image_caption VARCHAR(160) NULL AFTER image_url;

UPDATE sedes SET phone_extension='31001', phone_office='Mesa de Partes de Presidencia', image_url='assets/corteportada.jpeg', image_caption='Fachada de la sede central' WHERE name='Sede Central · Moyobamba';
UPDATE sedes SET phone_extension='31112', phone_office='Módulo de Atención al Usuario' WHERE name='Sede Juzgados Moyobamba · 20 de Abril';
UPDATE sedes SET phone_extension='31724', phone_office='Mesa de Partes NCPP' WHERE name='Sede Tarapoto · Martínez de Compañón';
UPDATE sedes SET phone_extension='31049', phone_office='Administración Tarapoto' WHERE name='Sede Extra Penal Tarapoto';
UPDATE sedes SET phone_extension='31750', phone_office='Mesa de Partes', image_url='assets/sedes/oficial-4.jpg', image_caption='Visita institucional a la sede de Juanjuí · 2025' WHERE name='Sede Juanjuí';
UPDATE sedes SET phone_extension='31901', phone_office='Mesa de Partes', image_url='assets/sedes/oficial-5.jpg', image_caption='Visita institucional a la sede de Lamas · 2025' WHERE name='Sede Lamas';
UPDATE sedes SET phone_extension='31817', phone_office='Mesa de Partes', image_url='assets/sedes/oficial-6.jpg', image_caption='Visita institucional a Sede Picota · 2025' WHERE name='Sede Picota';
UPDATE sedes SET phone_extension='31805', phone_office='Apoyo Administrativo', image_url='assets/sedes/oficial-7.jpg', image_caption='Visita institucional a Sede Bellavista · 2025' WHERE name='Sede Bellavista';
UPDATE sedes SET phone_extension='31628', phone_office='Mesa de Partes', image_url='assets/sedes/oficial-8.jpg', image_caption='Visita institucional a la sede de Rioja · 2022' WHERE name='Sede Rioja';
UPDATE sedes SET phone_extension='31875', phone_office='Mesa de Partes' WHERE name='Sede Nueva Cajamarca';
UPDATE sedes SET phone_extension='31821', phone_office='Mesa de Partes' WHERE name='Sede San José de Sisa';
UPDATE sedes SET phone_extension='31786', phone_office='Mesa de Partes' WHERE name='Sede Tocache';
UPDATE sedes SET phone_extension='31831', phone_office='Mesa de Partes JPL' WHERE name='Sede Soritor';
UPDATE sedes SET phone_extension='31765', phone_office='Central de Notificaciones', image_url='assets/sedes/oficial-13.jpg', image_caption='Acondicionamiento de la sede de Yurimaguas · 2021' WHERE name='Sede Yurimaguas';
UPDATE sedes SET image_url='assets/sedes/oficial-14.jpg', image_caption='Visita institucional a la sede de Saposoa · 2021' WHERE name='Sede Saposoa';
UPDATE sedes SET image_url='assets/sedes/oficial-15.jpg', image_caption='Visita institucional a Sede Santa Rosa · 2022' WHERE name='Sede Santa Rosa';
