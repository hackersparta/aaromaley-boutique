#!/bin/sh
# Finishes the 2.5 trial install (run in app25): package configs, our customisations, storage link,
# migrations on aaromaley_v25, caches. Safe to re-run.
set -e
cd /var/www/html
for f in api-platform-vendor.php api-platform.php graphql-auth.php storefront.php; do
  cp "vendor/bagisto/bagisto-api/config/$f" "config/$f"
done
echo "API configs taken from the package"
php artisan down || true
sh scripts/apply-customizations.sh
[ -L public/storage ] || php artisan storage:link
php artisan migrate --force 2>&1 | grep -vE "^\s*$" | tail -40
php artisan optimize:clear >/dev/null
php artisan bagisto-api-platform:optimize >/dev/null 2>&1 || echo "(api optimize not available)"
php artisan config:cache >/dev/null && php artisan route:cache >/dev/null && php artisan event:cache >/dev/null
chown -R www-data:www-data storage bootstrap/cache
php artisan up
php artisan bagisto:version 2>/dev/null || true
php artisan migrate:status 2>/dev/null | grep -c "Pending" || true
