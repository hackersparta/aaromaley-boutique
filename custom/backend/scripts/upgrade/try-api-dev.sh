#!/bin/sh
# Trial only: swaps bagisto-api to its unreleased dev-main branch (which carries the "V2.5.0 fixes").
# Never use this on the live store; wait for a tagged 2.5 release of bagisto-api.
set -e
cd /var/www/html
mkdir -p /tmp/parked
for f in api-platform.php graphql-auth.php storefront.php; do [ -f "config/$f" ] && mv "config/$f" /tmp/parked/ || true; done
composer require "bagisto/bagisto-api:dev-main@dev" --no-interaction --with-all-dependencies --no-scripts 2>&1 | grep -vE "^\s+[a-z0-9-]+/[a-z0-9-]+ \.+" | tail -12
for f in /tmp/parked/*.php; do [ -f "$f" ] && mv "$f" config/ || true; done
# take the package's own 2.5 configs where it ships them
ls vendor/bagisto/bagisto-api/config 2>/dev/null && echo "(package ships configs above)"
composer dump-autoload -q
php scripts/upgrade/boot-probe.php
