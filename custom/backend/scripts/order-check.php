<?php
// Shows the latest orders and the payment-method config: php scripts/order-check.php
require __DIR__.'/../vendor/autoload.php';
$app = require __DIR__.'/../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use Illuminate\Support\Facades\DB;

$orders = DB::table('orders')->orderByDesc('id')->limit(3)->get(['id', 'increment_id', 'status', 'sub_total', 'discount_amount', 'tax_amount', 'shipping_amount', 'grand_total', 'shipping_method', 'coupon_code']);
$payments = DB::table('order_payment')->orderByDesc('id')->limit(3)->pluck('method', 'order_id');

$methods = [];
foreach (array_keys(config('payment_methods') ?? []) as $code) {
    $methods[$code] = [
        'active_config'  => core()->getConfigData("sales.payment_methods.{$code}.active", 'default', 'en'),
        'active_default' => config("payment_methods.{$code}.active"),
    ];
}

echo json_encode(['orders' => $orders, 'payments' => $payments, 'payment_methods' => $methods], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE), PHP_EOL;
