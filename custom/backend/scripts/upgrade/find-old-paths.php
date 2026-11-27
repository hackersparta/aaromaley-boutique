<?php
// Finds database columns that still hold pre-2.5 storage paths ("product/<id>/..."):
//   php scripts/upgrade/find-old-paths.php
require __DIR__.'/../../vendor/autoload.php';
$app = require __DIR__.'/../../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use Illuminate\Support\Facades\DB;

$db = DB::getDatabaseName();
$cols = DB::select("SELECT table_name t, column_name c FROM information_schema.columns
    WHERE table_schema = ? AND data_type IN ('varchar','text','mediumtext','longtext','json')", [$db]);
foreach ($cols as $col) {
    $n = DB::table($col->t)->where($col->c, 'like', '%product/%')->where($col->c, 'not like', '%products/%')->count();
    if ($n) {
        $ex = DB::table($col->t)->where($col->c, 'like', '%product/%')->where($col->c, 'not like', '%products/%')->value($col->c);
        echo "{$col->t}.{$col->c}: {$n} rows, e.g. ".substr((string) $ex, 0, 140).PHP_EOL;
    }
}
echo 'product_images sample: '.DB::table('product_images')->value('path').PHP_EOL;
