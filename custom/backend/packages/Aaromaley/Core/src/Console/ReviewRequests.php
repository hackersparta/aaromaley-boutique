<?php

namespace Aaromaley\Core\Console;

use Aaromaley\Core\Support\ReviewMail;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

/**
 * Sends one "rate your purchase" email per delivered order:
 *  - Shiprocket orders: N days after the courier marked the parcel delivered;
 *  - orders shipped by hand (no Shiprocket booking): M days after the shipment was created.
 * Skips cancelled orders, test emails and orders placed before reviews.send_from.
 */
class ReviewRequests extends Command
{
    protected $signature = 'aaromaley:review-requests
        {--dry-run : Only list the orders that would get an email}
        {--order= : Send for this order number now (testing), even if not delivered}
        {--to= : With --order, send to this address instead of the customer}';

    protected $description = 'Email customers a few days after delivery asking them to rate their pieces';

    public function handle(ReviewMail $mail): int
    {
        if ($n = $this->option('order')) {
            $order = $this->orders()->where('o.increment_id', $n)->first();
            if (! $order) {
                $this->error('No such order.');

                return self::FAILURE;
            }
            $token = $mail->send($order, $this->option('to') ?: null);
            $this->info("Sent for order #{$n}. Review link: ".rtrim(config('app.url'), '/')."/review/{$token}");

            return self::SUCCESS;
        }

        $cfg = config('aaromaley.reviews');
        if (! ($cfg['enabled'] ?? true)) {
            $this->line('Review emails are switched off (AAROMALEY_REVIEW_EMAILS=false).');

            return self::SUCCESS;
        }

        $q = $this->orders()
            ->whereNotIn('o.status', ['canceled', 'closed', 'fraud', 'pending_payment'])
            ->where('o.created_at', '>=', $cfg['send_from'])
            ->whereNotExists(fn ($s) => $s->from('aaromaley_review_requests as r')->whereColumn('r.order_id', 'o.id'))
            ->where(function ($w) use ($cfg) {
                $w->whereExists(fn ($s) => $s->from('aaromaley_courier_bookings as b')->whereColumn('b.order_id', 'o.id')
                    ->where('b.last_status_code', 'DLV')->where('b.last_status_at', '<=', now()->subDays($cfg['days_after_delivery'])))
                  ->orWhere(fn ($m) => $m
                    ->whereNotExists(fn ($s) => $s->from('aaromaley_courier_bookings as b')->whereColumn('b.order_id', 'o.id')->where('b.status', 'booked'))
                    ->whereExists(fn ($s) => $s->from('shipments as sh')->whereColumn('sh.order_id', 'o.id')
                        ->where('sh.created_at', '<=', now()->subDays($cfg['days_after_manual_ship']))));
            });

        foreach (config('aaromaley.social_proof.test_emails', []) as $pattern) {
            $q->where('o.customer_email', 'not like', $pattern);
        }

        $orders = $q->orderBy('o.id')->limit(50)->get();
        $sent = 0;

        foreach ($orders as $o) {
            if ($this->option('dry-run')) {
                $this->line("would email #{$o->increment_id} ({$o->customer_email})");
                continue;
            }
            try {
                $mail->send($o);
                $sent++;
            } catch (\Throwable $e) {
                Log::error("Review email for order #{$o->increment_id} failed: ".$e->getMessage());
                $this->warn("#{$o->increment_id}: {$e->getMessage()}");
            }
        }

        $this->info($this->option('dry-run') ? count($orders).' order(s) due.' : "{$sent} review email(s) sent.");

        return self::SUCCESS;
    }

    protected function orders()
    {
        return DB::table('orders as o')->select(['o.id', 'o.increment_id', 'o.customer_email', 'o.customer_first_name', 'o.customer_last_name', 'o.customer_id', 'o.status']);
    }
}
