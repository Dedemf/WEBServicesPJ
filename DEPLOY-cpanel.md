# Despliegue en cPanel — Portal CSJ San Martín (PREPARACIÓN, no lanzar aún)

> Estado: paquete listo. El lanzamiento queda pendiente de aprobación institucional
> (dominio, proveedor y publicación). No publicar en cuentas personales.

## 1. Requisitos a confirmar con el proveedor / área de informática

- PHP 8.x con extensiones: `pdo_mysql`, `mbstring`, `fileinfo`, `gd`, `intl`, `openssl`
- MySQL o MariaDB (1 BD) con `utf8mb4`
- Certificado SSL/TLS (AutoSSL) + posibilidad de document root en `public/`
- Acceso cPanel: Administrador de archivos o SFTP, logs de errores
- Copias de seguridad y política de restauración

## 2. Estructura de despliegue

Usa `public/` como document root. Si cPanel exige `public_html/`, copia allí
el contenido de `public/` y deja `config/`, `database/`, `storage/` y
`.env` como hermanos de `public_html/` en el directorio de la cuenta.
Las rutas relativas de PHP requieren esta estructura.

Conserva `.htaccess`, `.user.ini`, `api/`, `assets/`, `vendor/` y
`uploads/.htaccess` en el document root. Mantén fuera del document root
la configuración, las migraciones, los logs, Git, las herramientas y las copias
de base de datos. El proceso PHP debe poder escribir en `storage/logs/` y en
las carpetas de imágenes, con los permisos mínimos del sistema operativo.

## 3. Pasos de instalación

1. En cPanel → MySQL: crear BD `portal_csjsm` (utf8mb4_unicode_ci) y DOS usuarios:
   - `portal_web`: solo `SELECT, INSERT, UPDATE, DELETE` (lo usa el portal, va en `.env`).
   - `portal_deploy`: con `CREATE, ALTER, INDEX, DROP` solo para migraciones por SSH.
   Nunca uses `root` ni habilites acceso remoto a MySQL (solo `localhost`).
2. Crea la BD vacía `portal_csjsm` (utf8mb4_unicode_ci) y ejecuta el
   migrador por SSH/terminal con el usuario deploy: `php database/migrate.php`
   (aplica `database/migraciones/` en orden y deja todo listo).
3. Copiar `.env.example` a `.env` (fuera del alcance web) con credenciales
   reales, `APP_ENV=production` y la URL definitiva. **Nunca subir `.env` al repo.**
   Deja `APP_ALLOWED_ORIGINS` y `TRUSTED_PROXIES` vacíos salvo necesidad verificada.
4. Subir archivos por SFTP/Administrador de archivos. Permisos: 644 archivos, 755 carpetas, `.env` 440.
   NO subir: `.git/`, `tools/`, `storage/logs/`, `database/crear-admin.php` (después del paso 5).
5. Crear el admin por SSH: `php database/crear-admin.php` (o temporalmente por
   terminal de cPanel). Borrar o bloquear ese script después.
6. Activar SSL (AutoSSL) y comprobar redirección HTTPS + cabeceras del `.htaccess`
   (HSTS, CSP, X-Frame-Options). Verifica con https://securityheaders.com.
8. Entrar al panel, cambiar la clave inicial (obligatorio) y publicar el contenido.

## 4. Pruebas de aceptación (antes de publicar)

- [ ] Portada carga sin errores y el catálogo viene de MySQL
- [ ] Login admin/editor, roles limitan operaciones (usuarios solo admin)
- [ ] 5 intentos fallidos bloquean 10 minutos (rate-limit)
- [ ] CSRF: formularios sin token son rechazados (403)
- [ ] Servicios sin URL no se publican como botón
- [ ] Subida rechaza PHP/Ejecutables y archivos >5 MB, y re-encodea a JPG/PNG/WebP
- [ ] Equipo: alta con foto/cargo/área desde el panel se ve en Nosotros agrupado por área
- [ ] `tudominio/config/`, `/database/`, `/.env`, `/.git`, `/tools/`, `/storage/` devuelven 403/404
- [ ] Cabeceras: CSP, HSTS, X-Content-Type-Options, X-Frame-Options presentes
- [ ] Responsive móvil/tablet/escritorio, foco visible, sin errores en consola
- [ ] Copia completa de BD cifrada y restauración probada en un entorno separado.
- [ ] Exportación web de contenido sin cuentas, hashes ni registros de seguridad.

## 5. Problemas conocidos pendientes

- Fotos del equipo (5) y datos de contacto: confirmar vigencia antes de publicar.
- URLs de 5 servicios marcadas `inactivo` hasta validación institucional.
- Dominio/subdominio y proveedor: pendientes de aprobación.


## Despliegue equivalente en Docker o Railway

- Inyecta secretos desde la configuración del servicio. El proxy debe terminar
  TLS, sobrescribir `X-Forwarded-Proto` y conectar desde IP o CIDR verificados.
  `TRUSTED_PROXIES` controla la confianza tanto en PHP como en Apache.
- Aplica las migraciones con `DB_MIGRATION_USER` y `DB_MIGRATION_PASS` en un
  proceso de despliegue. El usuario web necesita permisos de lectura y escritura
  sobre la base de la aplicación. Ejecuta `php database/migrate.php --check`
  para verificar el esquema con el usuario web.
- Tras la preparación, elimina del proveedor las credenciales temporales de
  migración, de MySQL raíz y de creación de la cuenta inicial. El arranque
  normal comprueba el esquema antes de atender peticiones.
