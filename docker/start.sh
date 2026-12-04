#!/bin/sh
# Arranque en Railway: puerto dinámico, uploads persistentes, migraciones y Apache.
set -e
APP=/var/www/app
PORT="${PORT:-80}"

sed -ri "s/^Listen .*/Listen ${PORT}/" /etc/apache2/ports.conf
sed -ri "s/<VirtualHost \*:[0-9]+>/<VirtualHost *:${PORT}>/" /etc/apache2/sites-available/000-default.conf

# El volumen de uploads puede montarse vacío: se restauran .htaccess y carpetas base.
mkdir -p "$APP/public/uploads"
cp -an /opt/uploads-default/. "$APP/public/uploads/" 2>/dev/null || true
for d in noticias equipo sedes; do mkdir -p "$APP/public/uploads/$d"; done
chown -R www-data:www-data "$APP/public/uploads" "$APP/storage" 2>/dev/null || true

# Migraciones (idempotentes). Espera a que la base esté disponible.
i=0
until php "$APP/database/migrate.php"; do
  i=$((i+1)); [ "$i" -ge 15 ] && { echo "Migraciones: la base no respondió, se inicia igual."; break; }
  echo "Esperando la base de datos ($i/15)…"; sleep 4
done

exec apache2-foreground
