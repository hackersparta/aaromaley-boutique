<?php

namespace Aaromaley\Core\Console;

use Aaromaley\Core\Support\Notifier;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/** Business anomalies: alerts on unconfirmed COD orders; counts low stock (reported daily). Runs every 15 minutes. */
class BusinessCheck extends Command
{
    protected $signature = 'aaromaley:business-check';

    protected $description = 'Alert on unconfirmed COD orders; count low stock';

    public function handle(Notifier $notify): int
    {
        $t = config('aaromaley.thresholds');

        // COD orders still pending after N hours — they need a confirmation call/WhatsApp before dispatch.
        $stale = DB::table('orders')
            ->join('order_payment', 'order_payment.order_id', '=', 'orders.id')
            ->where('order_payment.method', 'cashondelivery')
            ->where('orders.status', 'pending')
            ->where('orders.created_at', '<=', now()->subHours($t['unconfirmed_cod_hours']))
            ->orderBy('orders.created_at')
            ->get(['orders.increment_id', 'orders.customer_first_name', 'orders.grand_total', 'orders.created_at']);

        if ($stale->isNotEmpty()) {
            $lines = $stale->take(10)->map(fn ($o) => "#{$o->increment_id} · {$o->customer_first_name} · ₹".number_format($o->grand_total).' · '.$o->created_at)->implode("\n");
            $notify->alert('cod-pending:'.$stale->count(), Notifier::WARNING, "{$stale->count()} COD orders waiting for confirmation", $lines);
        }
        $this->line("COD orders pending > {$t['unconfirmed_cod_hours']}h: {$stale->count()}");

        // Low stock
        $low = DB::table('product_inventories')
            ->join('products', 'products.id', '=', 'product_inventories.product_id')
            ->leftJoin('product_flat', function ($j) {
                $j->on('product_flat.product_id', '=', 'products.id')->where('product_flat.locale', 'en');
            })
            ->groupBy('products.id', 'products.sku', 'product_flat.name')
            ->havingRaw('SUM(product_inventories.qty) <= ?', [$t['low_stock_qty']])
            ->get(['products.sku', 'product_flat.name', DB::raw('SUM(product_inventories.qty) as qty')]);

        // No separate email for low stock (it repeated about hourly): the 9 AM daily report lists it.
        $this->line("Low-stock pieces (≤ {$t['low_stock_qty']}): {$low->count()}");

        return self::SUCCESS;
    }
}
