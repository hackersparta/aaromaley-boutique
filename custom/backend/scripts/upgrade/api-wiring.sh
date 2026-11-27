#!/bin/sh
# How bagisto-api loads API Platform, and which install commands it offers.
cd /var/www/html
p=vendor/bagisto/bagisto-api
echo "--- ApiPlatformProvider references in the package"; grep -rn "ApiPlatformProvider" "$p/src" | head -8
echo "--- api-platform/laravel discovery"; php -r '$j=json_decode(file_get_contents("vendor/api-platform/laravel/composer.json"),true); echo json_encode($j["extra"]["laravel"] ?? null), "\n";'
echo "--- package artisan commands"; php artisan list 2>/dev/null | grep -iE "bagisto-api|api-platform|bagistoapi" | head
echo "--- README install steps"; grep -niE "providers.php|dont-discover|ApiPlatformProvider|artisan" "$p/README.md" | head -20
