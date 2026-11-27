<?php
// Cancels open test orders (customer email @example.com) so their reserved stock returns:
//   php scripts/cancel-test-orders.php
// Uses Bagisto's own cancel, which releases product_ordered_inventories. Never touches real customers' orders.
require __DIR__.'/../vendor/autoload.php';
$app = require __DIR__.'/../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use Webkul\Sales\Repositories\OrderRepository;

$repo = app(OrderRepository::class);
$orders = $repo->findWhere([['customer_email', 'like', '%@example.com'], ['status', 'in', ['pending', 'processing']]]);
$done = 0;

foreach ($orders as $order) {
    if ($repo->cancel($order)) {
        $done++;
    }
}

echo "Cancelled {$done} of {$orders->count()} open test orders.\n";
