#!/bin/bash
# First install of Aaromaley on the server. Run as root from the unpacked release:
#   bash /opt/aaromaley/deploy/server-install.sh
# Only creates: /opt/aaromaley, docker volumes aaromaley_*, containers aaromaley-*, and the nginx site
# for $HOST. It never edits other nginx sites, containers or databases.
set -euo pipefail
HOST=aaromaley.187.127.160.214.nip.io
URL=https://$HOST
ROOT=/opt/aaromaley
REL=$ROOT/release
cd "$ROOT"
dc() { docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env.compose "$@"; }

echo "== secrets"
if [ ! -f deploy/.env.compose ]; then
  DB_PASSWORD=$(openssl rand -hex 18); DB_ROOT_PASSWORD=$(openssl rand -hex 18)
  STOREFRONT_KEY=$(cat "$REL/storefront.key")
  printf 'PUBLIC_URL=%s\nSTOREFRONT_KEY=%s\nDB_PASSWORD=%s\nDB_ROOT_PASSWORD=%s\n' "$URL" "$STOREFRONT_KEY" "$DB_PASSWORD" "$DB_ROOT_PASSWORD" > deploy/.env.compose
  chmod 600 deploy/.env.compose
fi
. deploy/.env.compose
sed -e "s#^APP_URL=.*#APP_URL=$URL#" -e "s#^APP_ENV=.*#APP_ENV=production#" -e "s#^APP_DEBUG=.*#APP_DEBUG=false#" \
    -e "s#^DB_PASSWORD=.*#DB_PASSWORD=$DB_PASSWORD#" "$REL/env.local" > custom/backend/.env.production
chmod 600 custom/backend/.env.production

echo "== code volumes"
for v in backend vendor; do
  docker volume inspect "aaromaley_$v" >/dev/null 2>&1 || docker volume create "aaromaley_$v" >/dev/null
  docker run --rm -v "aaromaley_$v:/dst" -v "$REL:/rel:ro" alpine sh -c "cd /dst && tar xzf /rel/$v.tgz"
done
docker run --rm -v aaromaley_backend:/dst alpine sh -c "mkdir -p /dst/storage/logs /dst/storage/framework/cache /dst/storage/framework/sessions /dst/storage/framework/views && chown -R 33:33 /dst/storage /dst/bootstrap/cache"

echo "== build images"
dc build app storefront

echo "== database"
dc up -d mysql redis mailpit
for i in $(seq 1 60); do dc exec -T mysql mysqladmin ping -h localhost -p"$DB_ROOT_PASSWORD" --silent >/dev/null 2>&1 && break; sleep 3; done
if [ "$(dc exec -T mysql mysql -uroot -p"$DB_ROOT_PASSWORD" -N -e 'select count(*) from information_schema.tables where table_schema="aaromaley"' 2>/dev/null)" = "0" ]; then
  dc exec -T mysql mysql -uroot -p"$DB_ROOT_PASSWORD" aaromaley < "$REL/aaromaley.sql"
  echo "database imported"
else
  echo "database already has tables - not importing"
fi

echo "== backend"
dc up -d app queue scheduler
dc exec -T app sh -c "php artisan optimize:clear >/dev/null && php artisan config:cache >/dev/null && php artisan route:cache >/dev/null && php artisan event:cache >/dev/null && ([ -L public/storage ] || php artisan storage:link) && chown -R www-data:www-data storage bootstrap/cache"
if [ -f "$REL/admin.pass" ]; then
  dc exec -T app php scripts/set-admin-password.php "$(cat "$REL/admin.pass")" && rm -f "$REL/admin.pass"
fi

echo "== storefront (builds on first start, a few minutes)"
dc up -d storefront web

echo "== host nginx site"
cp "$REL/nginx-site" "/etc/nginx/sites-available/$HOST"
ln -sf "/etc/nginx/sites-available/$HOST" "/etc/nginx/sites-enabled/$HOST"
nginx -t && systemctl reload nginx

echo "== https"
certbot --nginx -d "$HOST" --non-interactive --redirect --agree-tos --register-unsafely-without-email || echo "certbot failed - site stays on http for now"
nginx -t && systemctl reload nginx
echo "install finished"
