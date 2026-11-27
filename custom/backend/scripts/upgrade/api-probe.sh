#!/bin/sh
# Calls the GraphQL endpoint from inside the PHP container's network and shows status, body start and the log.
cd /var/www/html
: > storage/logs/laravel.log
KEY=$(php -r 'echo getenv("K") ?: "";')
curl -s -o /tmp/body.txt -w "HTTP %{http_code} %{content_type}\n" -X POST "http://${HOST:-web25}/api/graphql" \
  -H "Content-Type: application/json" -H "X-STOREFRONT-KEY: $K" -d '{"query":"{ products(first: 2) { edges { node { sku } } } }"}'
head -c 600 /tmp/body.txt; echo
echo "--- log"
grep -m3 -E "ERROR|CRITICAL|EMERGENCY" storage/logs/laravel.log | cut -c1-900
