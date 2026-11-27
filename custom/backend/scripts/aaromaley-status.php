<?php
// Quick status report of the Aaromaley store setup: php scripts/aaromaley-status.php
require __DIR__.'/../vendor/autoload.php';
$app = require __DIR__.'/../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use Illuminate\Support\Facades\DB;

$out = [
    'channel'          => DB::table('channel_translations')->value('name'),
    'currencies'       => DB::table('currencies')->pluck('code'),
    'categories'       => DB::table('category_translations')->where('locale', 'en')->pluck('slug', 'name'),
    'filterable_rows'  => DB::table('category_filterable_attributes')->count(),
    'tax_categories'   => DB::table('tax_categories')->pluck('name', 'code'),
    'cart_rules'       => DB::table('cart_rules')->pluck('name'),
    'coupons'          => DB::table('cart_rule_coupons')->pluck('code'),
    'cod_active'       => core()->getConfigData('sales.payment_methods.cashondelivery.active'),
    'flatrate'         => core()->getConfigData('sales.carriers.flatrate.default_rate').' '.core()->getConfigData('sales.carriers.flatrate.type'),
    'prices_incl_tax'  => core()->getConfigData('sales.taxes.calculation.product_prices'),
    'products'         => DB::table('products')->count(),
    'storefront_keys'  => DB::table('storefront_keys')->count(),
];

echo json_encode($out, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), PHP_EOL;

