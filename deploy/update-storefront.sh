#!/bin/bash
# Updates only the storefront on the server, keeping the database, orders, uploads and backend as they are.
# Expects /opt/aaromaley/storefront-update.tgz (packaged by deploy/package-storefront.ps1). Run as root:
#   bash /opt/aaromaley/deploy/update-storefront.sh
# The previous storefront code is kept in storefront.prev; if the new build fails it's restored and rebuilt.
set -uo pipefail
ROOT=/opt/aaromaley
cd "$ROOT"
dc() { docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env.compose "$@"; }
[ -f storefront-update.tgz ] || { echo "storefront-update.tgz missing"; exit 1; }

echo "== swap code (previous kept in storefront.prev)"
rm -rf storefront.prev && mv storefront storefront.prev
mkdir storefront && tar xzf storefront-update.tgz -C storefront 2>/dev/null && rm storefront-update.tgz

wait_ready() {
  for i in $(seq 1 120); do
    dc logs --since 15m storefront 2>/dev/null | grep -q "Ready in" && return 0
    dc logs --since 15m storefront 2>/dev/null | grep -qE "Failed to compile|ELIFECYCLE|Build error" && return 1
    sleep 5
  done
  return 1
}

echo "== rebuild storefront"
dc build storefront && dc up -d --force-recreate storefront
if wait_ready; then
  echo "storefront ready"
else
  echo "!! new build failed - restoring the previous storefront"
  dc logs --tail 40 storefront
  rm -rf storefront && mv storefront.prev storefront
  dc build storefront && dc up -d --force-recreate storefront && wait_ready && echo "previous storefront restored"
  exit 1
fi
curl -s -o /dev/null -w "home: %{http_code}\n" -m 60 https://aaromaleyboutique.com/
echo "update finished"
