<?php

namespace Aaromaley\Core\Console;

use Aaromaley\Core\Support\Notifier;
use Illuminate\Console\Command;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/** Morning summary of the previous day: sales, orders, AOV, top pieces, low stock. Runs daily at 09:00 IST. */
class DailyReport extends Command
{
    protected $signature = 'aaromaley:daily-report {--date= : Report a specific day (YYYY-MM-DD), default yesterday} {--print : Print instead of sending}';

    protected $description = 'Send the daily sales summary to Telegram and email';

    public function handle(Notifier $notify): int
    {
        $day = $this->option('date') ? Carbon::parse($this->option('date')) : now()->subDay();
        [$from, $to] = [$day->copy()->startOfDay(), $day->copy()->endOfDay()];
        $valid = ['pending', 'processing', 'completed'];

        $orders = DB::table('orders')->whereBetween('created_at', [$from, $to])->whereIn('status', $valid);
        $count = (clone $orders)->count();
        $sales = (float) (clone $orders)->sum('base_grand_total');
        $cod = DB::table('orders')->join('order_payment', 'order_payment.order_id', '=', 'orders.id')
            ->whereBetween('orders.created_at', [$from, $to])->whereIn('orders.status', $valid)
            ->where('order_payment.method', 'cashondelivery')->count();
        $cancelled = DB::table('orders')->whereBetween('created_at', [$from, $to])->where('status', 'canceled')->count();
        $newCustomers = DB::table('customers')->whereBetween('created_at', [$from, $to])->count();

        $top = DB::table('order_items')->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->whereBetween('orders.created_at', [$from, $to])->whereIn('orders.status', $valid)->whereNull('order_items.parent_id')
            ->groupBy('order_items.name')->orderByDesc(DB::raw('SUM(order_items.qty_ordered)'))->limit(3)
            ->get(['order_items.name', DB::raw('SUM(order_items.qty_ordered) as qty')]);

        $low = DB::table('product_inventories')->join('products', 'products.id', '=', 'product_inventories.product_id')
            ->groupBy('products.sku')->havingRaw('SUM(product_inventories.qty) <= ?', [config('aaromaley.thresholds.low_stock_qty')])->pluck('products.sku');

        $signups = DB::table('aaromaley_subscribers')->whereBetween('created_at', [$from, $to])->pluck('contact');

        $inr = fn ($n) => '₹'.number_format($n, 0);
        $body = implode("\n", array_filter([
            "Orders: {$count}".($cod ? " ({$cod} cash on delivery)" : ''),
            'Sales: '.$inr($sales).($count ? ' · avg order '.$inr($sales / $count) : ''),
            $cancelled ? "Cancelled: {$cancelled}" : null,
            "New customers: {$newCustomers}",
            $top->isNotEmpty() ? "Top pieces:\n".$top->map(fn ($t) => "  • {$t->name} × {$t->qty}")->implode("\n") : 'Top pieces: —',
            'Low stock: '.($low->isNotEmpty() ? $low->implode(', ') : 'none'),
            'New customer reviews (last 24 hours): '.\Illuminate\Support\Facades\DB::table('product_reviews')->where('created_at', '>=', now()->subDay())->count().' (live on the site; hide one in Admin → Customers → Reviews)',
            'Newsletter sign-ups: '.($signups->isNotEmpty() ? $signups->count().' ('.$signups->implode(', ').')' : 'none'),
            $this->socialLine($from, $to),
            'Last health check: '.(cache('aaromaley:last-health-check') ?? 'not run yet'),
        ]));
        $subject = 'Daily report · '.$day->format('D, j M Y');

        if ($this->option('print')) {
            $this->line("{$subject}\n{$body}");

            return self::SUCCESS;
        }

        $sent = $notify->send($subject, $body);
        $this->line("{$subject}\n{$body}\n\nDelivered: ".json_encode($sent));

        return self::SUCCESS;
    }

    /** "Instagram/Facebook posts: AAR-S-014 · next: AAR-S-015 Mon 15 Dec, 7:00 pm" (Admin → Social Posts). */
    protected function socialLine($from, $to): ?string
    {
        if (! \Illuminate\Support\Facades\Schema::hasTable('aaromaley_social_posts')) {
            return null;
        }
        $rows = DB::table('aaromaley_social_posts')->where('source', '!=', 'imported')
            ->where(fn ($q) => $q->whereBetween('posted_at', [$from, $to])
                ->orWhere(fn ($q) => $q->whereIn('status', ['failed', 'skipped'])->whereBetween('updated_at', [$from, $to])))
            ->get(['sku', 'status']);
        $posted = $rows->whereIn('status', ['posted', 'partial'])->pluck('sku');
        $failed = $rows->where('status', 'failed')->pluck('sku');
        $next = DB::table('aaromaley_social_posts')->where('status', 'queued')->orderBy('scheduled_at')->first(['sku', 'scheduled_at']);
        $paused = \Aaromaley\Core\Support\SocialSettings::get('paused');

        return 'Instagram/Facebook posts: '.($posted->isNotEmpty() ? $posted->implode(', ') : 'none')
            .($failed->isNotEmpty() ? ' · FAILED: '.$failed->implode(', ').' (Admin → Social Posts → History)' : '')
            .($paused ? ' · posting is PAUSED' : ($next ? ' · next: '.$next->sku.' '.\Aaromaley\Core\Support\SocialSettings::label($next->scheduled_at) : ' · queue empty'));
    }
}
