#!/bin/sh
# Arranque en Railway: puerto dinámico, uploads persistentes, usuario MySQL, migraciones y Apache.
set -e
APP=/var/www/app
PORT="${PORT:-80}"
case "$PORT" in *[!0-9]*) echo "Puerto HTTP inválido."; exit 1 ;; esac

# Un solo MPM (prefork, requerido por mod_php).
rm -f /etc/apache2/mods-enabled/mpm_*.load /etc/apache2/mods-enabled/mpm_*.conf
a2enmod mpm_prefork setenvif >/dev/null 2>&1
php "$APP/docker/trusted-tls.php" > /etc/apache2/conf-enabled/portal-trusted-tls.conf

sed -ri "s/^Listen .*/Listen ${PORT}/" /etc/apache2/ports.conf
sed -ri "s/<VirtualHost \*:[0-9]+>/<VirtualHost *:${PORT}>/" /etc/apache2/sites-available/000-default.conf

# El volumen de uploads puede montarse vacío: se restauran .htaccess y carpetas base.
mkdir -p "$APP/public/uploads"
cp -an /opt/uploads-default/. "$APP/public/uploads/" 2>/dev/null || true
for d in noticias equipo sedes; do mkdir -p "$APP/public/uploads/$d"; done
chown -R www-data:www-data "$APP/public/uploads" "$APP/storage" 2>/dev/null || true

# Usuario MySQL propio (sin privilegios globales). Solo si se entregan las credenciales raíz.
if [ -n "$DB_ROOT_PASS" ]; then
  i=0
  until php "$APP/database/provision-db-user.php"; do
    i=$((i+1)); [ "$i" -ge 15 ] && { echo "No se pudo preparar el usuario MySQL."; exit 1; }
    echo "Esperando la base de datos ($i/15)…"; sleep 4
  done
fi

# El usuario web solo verifica que el esquema esté al día. Las migraciones
# se ejecutan con credenciales de despliegue independientes, si se entregaron.
if [ -n "${DB_ROOT_PASS:-}" ] && [ -z "${DB_MIGRATION_USER:-}" ]; then
  DB_MIGRATION_USER="${DB_ROOT_USER:-root}"
  DB_MIGRATION_PASS="$DB_ROOT_PASS"
  export DB_MIGRATION_USER DB_MIGRATION_PASS
fi
i=0
while :; do
  if [ -n "${DB_MIGRATION_USER:-}" ] || [ "${APP_ENV:-production}" = "development" ]; then
    php "$APP/database/migrate.php" && break
  else
    php "$APP/database/migrate.php" --check && break
  fi
  i=$((i+1)); [ "$i" -ge 15 ] && { echo "Esquema MySQL no disponible o pendiente de migración."; exit 1; }
  sleep 4
done

# Carga inicial de contenido y administrador (solo si se definieron las variables).
if [ "$IMPORT_CONTENIDO" = "1" ] || [ -n "$BOOTSTRAP_ADMIN_PASS" ]; then
  php "$APP/database/bootstrap.php" || echo "bootstrap: revisa los mensajes anteriores."
fi

unset DB_ROOT_USER DB_ROOT_PASS DB_MIGRATION_USER DB_MIGRATION_PASS BOOTSTRAP_ADMIN_USER BOOTSTRAP_ADMIN_PASS
exec apache2-foreground
