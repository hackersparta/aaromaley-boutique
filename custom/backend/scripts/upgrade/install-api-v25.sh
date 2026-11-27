#!/bin/sh
# Installs bagisto/bagisto-api into the 2.5 code volume. The configs copied from 2.4 reference its
# classes, so they are parked while composer runs. Run in app25:
#   docker compose -f docker-compose.yml -f docker-compose.v25.yml exec app25 sh scripts/upgrade/install-api-v25.sh
set -e
cd /var/www/html
mkdir -p /tmp/parked
for f in api-platform.php graphql-auth.php storefront.php; do [ -f "config/$f" ] && mv "config/$f" /tmp/parked/ || true; done
php artisan --version
composer require bagisto/bagisto-api:^2.4.4 --no-interaction --with-all-dependencies 2>&1 | tail -25
for f in /tmp/parked/*.php; do [ -f "$f" ] && mv "$f" config/ && echo "restored config/$(basename "$f")"; done
php artisan --version
composer show bagisto/bagisto-api api-platform/laravel 2>/dev/null | grep -E '^(name|versions)'
