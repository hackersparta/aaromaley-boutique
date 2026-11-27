#!/bin/sh
# Prints the installed Bagisto, Laravel and API versions and the newest Bagisto releases on Packagist:
#   docker compose exec app sh scripts/versions.sh
cd /var/www/html
echo "Bagisto installed: $(php artisan tinker --execute='echo core()->version();' 2>/dev/null | tail -1)"
php artisan --version
composer show 2>/dev/null | grep -Ei '^(bagisto/|laravel/framework |api-platform/core )'
echo
echo "Newest bagisto-api releases (switch to Bagisto 2.5 once a 2.5.x appears here):"
curl -s https://repo.packagist.org/p2/bagisto/bagisto-api.json | php -r '$d=json_decode(stream_get_contents(STDIN),true); foreach (array_slice($d["packages"]["bagisto/bagisto-api"]??[],0,4) as $v) echo "  ", $v["version"], "  ", substr($v["time"]??"",0,10), PHP_EOL;'
echo
echo "Newest Bagisto releases on Packagist:"
curl -s https://repo.packagist.org/p2/bagisto/bagisto.json | php -r '$d=json_decode(stream_get_contents(STDIN),true); foreach (array_slice($d["packages"]["bagisto/bagisto"]??[],0,6) as $v) echo "  ", $v["version"], "  ", substr($v["time"]??"",0,10), PHP_EOL;'
