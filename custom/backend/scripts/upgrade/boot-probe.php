<?php
// Boots the Laravel app and prints the first exception instead of letting the error handler swallow it:
//   php scripts/upgrade/boot-probe.php
require __DIR__.'/../../vendor/autoload.php';

try {
    $app = require __DIR__.'/../../bootstrap/app.php';
    $kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
    $kernel->bootstrap();
    echo 'Booted. Laravel ', $app->version(), ', Bagisto ', function_exists('core') ? core()->version() : '?', PHP_EOL;
    echo 'log default: ', var_export(config('logging.default'), true), PHP_EOL;
} catch (Throwable $e) {
    echo get_class($e), ': ', $e->getMessage(), PHP_EOL, '  at ', $e->getFile(), ':', $e->getLine(), PHP_EOL;
    foreach (array_slice($e->getTrace(), 0, 6) as $t) {
        echo '  ', $t['file'] ?? '?', ':', $t['line'] ?? '?', ' ', $t['class'] ?? '', $t['type'] ?? '', $t['function'], PHP_EOL;
    }
    if ($p = $e->getPrevious()) {
        echo 'previous: ', get_class($p), ': ', $p->getMessage(), PHP_EOL;
    }
}
