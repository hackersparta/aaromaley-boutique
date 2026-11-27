#!/bin/sh
# Registers the Aaromaley packages with Bagisto (idempotent). Run inside the app container:
#   docker compose exec app sh scripts/apply-customizations.sh
set -e
cd /var/www/html

# 1. PSR-4 autoload for packages/Aaromaley/*
php -r '
$f = "composer.json"; $j = json_decode(file_get_contents($f), true);
$map = ["Aaromaley\\Core\\" => "packages/Aaromaley/Core/src"];
$changed = false;
foreach ($map as $ns => $path) {
    if (($j["autoload"]["psr-4"][$ns] ?? null) !== $path) { $j["autoload"]["psr-4"][$ns] = $path; $changed = true; }
}
if ($changed) { file_put_contents($f, json_encode($j, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) . "\n"); echo "composer.json autoload updated\n"; }
'
composer dump-autoload -q

# 2. Service providers
for p in 'Aaromaley\\Core\\Providers\\CoreServiceProvider'; do
  if ! grep -q "$(echo "$p" | sed 's/\\\\/\\\\\\\\/g')" bootstrap/providers.php; then
    sed -i "s/^\];/    $p::class,\n];/" bootstrap/providers.php
    echo "registered $p"
  fi
done

php artisan optimize:clear >/dev/null
php artisan bagisto-api-platform:optimize >/dev/null 2>&1 || true
chown -R www-data:www-data storage bootstrap/cache
echo "Aaromaley customisations applied."
