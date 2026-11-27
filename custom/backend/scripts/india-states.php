<?php
// Prints Bagisto's Indian state codes as JSON: php scripts/india-states.php
require __DIR__.'/../vendor/autoload.php';
$app = require __DIR__.'/../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

echo json_encode(Illuminate\Support\Facades\DB::table('country_states')->where('country_code', 'IN')->orderBy('default_name')->pluck('default_name', 'code'), JSON_UNESCAPED_UNICODE), PHP_EOL;
