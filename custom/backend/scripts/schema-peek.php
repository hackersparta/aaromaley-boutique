<?php
// Shows columns + sample rows for a few tables: php scripts/schema-peek.php table1 table2 ...
require __DIR__.'/../vendor/autoload.php';
$app = require __DIR__.'/../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

foreach (array_slice($argv, 1) as $t) {
    echo "== {$t}: ".implode(', ', Schema::getColumnListing($t)).PHP_EOL;
    foreach (DB::table($t)->limit(3)->get() as $row) {
        echo '   '.mb_substr(json_encode($row, JSON_UNESCAPED_UNICODE), 0, 300).PHP_EOL;
    }
}
