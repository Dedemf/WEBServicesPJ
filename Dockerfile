# Portal de Servicios Judiciales · CSJ San Martín (PHP 8.3 + Apache) para Railway
FROM php:8.3-apache

RUN apt-get update && apt-get install -y --no-install-recommends \
      libpng-dev libjpeg-dev libwebp-dev libfreetype6-dev libexif-dev \
 && docker-php-ext-configure gd --with-jpeg --with-webp --with-freetype \
 && docker-php-ext-install -j"$(nproc)" gd pdo_mysql exif \
 && a2enmod rewrite headers \
 && rm -rf /var/lib/apt/lists/*

ENV APP_DIR=/var/www/app
WORKDIR /var/www/app
COPY . /var/www/app

# La raíz web es public/; config/, database/ y el resto quedan fuera del alcance web.
COPY docker/apache-app.conf /etc/apache2/conf-available/app.conf
COPY docker/php-app.ini /usr/local/etc/php/conf.d/app.ini
RUN sed -ri "s#/var/www/html#/var/www/app/public#g" /etc/apache2/sites-available/*.conf \
 && a2enconf app \
 && cp -a /var/www/app/public/uploads /opt/uploads-default \
 && mkdir -p /var/www/app/storage/logs \
 && chown -R www-data:www-data /var/www/app/storage /var/www/app/public/uploads \
 && chmod +x /var/www/app/docker/start.sh

CMD ["/var/www/app/docker/start.sh"]
