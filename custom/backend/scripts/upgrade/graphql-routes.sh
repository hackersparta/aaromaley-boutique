#!/bin/sh
# Shows whether API Platform's GraphQL is enabled and which routes serve /api/graphql.
cd /var/www/html
php artisan route:clear >/dev/null
echo "graphql.enabled: $(php -r 'require "vendor/autoload.php"; $c = require "config/api-platform.php"; var_export($c["graphql"]["enabled"] ?? null);')"
echo "--- routes"
php artisan route:list --path=graphql 2>&1 | head -15
echo "--- 2.4 vs package config diff (graphql block)"
grep -n "graphql" -A6 config/api-platform.php | head -30
