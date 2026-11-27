# PHP FPM image for Bagisto (Aaromaley Boutique backend).
# PHP_VERSION 8.3 = Bagisto 2.4 (default); 8.4 = Bagisto 2.5 (required: Laravel 13).
ARG PHP_VERSION=8.3
FROM php:${PHP_VERSION}-fpm-bookworm

# Extra trusted roots: any *.crt in docker/certs. Locally that's the corporate Zscaler root, so
# composer/pecl can verify TLS. The server build ships an empty certs folder.
COPY certs/ /usr/local/share/ca-certificates/extra/
RUN update-ca-certificates

RUN apt-get update && apt-get install -y --no-install-recommends \
        git unzip curl libzip-dev libpng-dev libjpeg62-turbo-dev libfreetype6-dev libwebp-dev \
        libicu-dev libonig-dev libxml2-dev default-mysql-client \
    && docker-php-ext-configure gd --with-freetype --with-jpeg --with-webp \
    && docker-php-ext-install -j"$(nproc)" pdo_mysql bcmath gd intl zip exif calendar opcache mbstring sockets pcntl \
    && pecl install redis && docker-php-ext-enable redis \
    && apt-get clean && rm -rf /var/lib/apt/lists/* /tmp/pear

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer
COPY php/php.ini /usr/local/etc/php/conf.d/zz-bagisto.ini
COPY php/fpm-pool.conf /usr/local/etc/php-fpm.d/zz-aaromaley.conf

ENV COMPOSER_ALLOW_SUPERUSER=1 \
    COMPOSER_MEMORY_LIMIT=-1

WORKDIR /var/www/html
