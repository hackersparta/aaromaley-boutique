#!/bin/sh
# Shows how bagisto-api is wired in the 2.5 volume: its provider classes, autoload map and the
# config lines that reference it.
cd /var/www/html
echo "--- package dir"; ls vendor/bagisto/ 2>&1
d=$(ls -d vendor/bagisto/bagisto-api 2>/dev/null)
echo "--- providers in package"; grep -rl "extends ServiceProvider" "$d/src" 2>/dev/null | head
echo "--- autoload (package composer.json)"; php -r '$j=json_decode(file_get_contents("'"$d"'/composer.json"),true); echo json_encode($j["autoload"]??null), "\n", json_encode($j["extra"]["laravel"]??null), "\n";'
echo "--- config refs"; grep -n "Webkul\\\\BagistoApi" config/*.php | head
echo "--- in classmap?"; grep -c "BagistoApi" vendor/composer/autoload_psr4.php
echo "--- 2.4 composer.json repositories/require for api"; grep -n "bagisto-api\|BagistoApi\|repositories" composer.json
