<?php
// Lists the first URL segment of every route that is not admin/api: php scripts/route-prefixes.php
require __DIR__.'/../vendor/autoload.php';
$app = require __DIR__.'/../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

$seen = [];
foreach (app('router')->getRoutes() as $r) {
    $uri = $r->uri();
    if (preg_match('#^(admin|api)(/|$)#', $uri)) {
        continue;
    }
    $seg = explode('/', $uri)[0];
    $seen[$seg][] = implode('|', $r->methods()).' '.$uri;
}
ksort($seen);
foreach ($seen as $seg => $routes) {
    echo str_pad($seg === '' ? '/' : $seg, 28).count($routes)." routes, e.g. ".$routes[0].PHP_EOL;
}
