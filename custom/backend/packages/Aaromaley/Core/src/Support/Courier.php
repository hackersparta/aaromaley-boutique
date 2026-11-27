<?php

namespace Aaromaley\Core\Support;

use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Webkul\Sales\Repositories\InvoiceRepository;
use Webkul\Sales\Repositories\OrderRepository;

/**
 * Courier status handling shared by Shiprocket's webhook and the 30-minute sync:
 * store each scan once, move the booking and the order forward, invoice COD on delivery, alert on trouble.
 */
class Courier
{
    /** Status codes kept in aaromaley_courier_events / bookings (same set the earlier Franch code used). */
    public const LABELS = [
        'BK'  => 'Booked',
        'INT' => 'In transit',
        'DRS' => 'Out for delivery',
        'DLV' => 'Delivered',
        'UD'  => 'Delivery attempted',
        'RTO' => 'Returning to us',
        'RDL' => 'Returned to us',
        'CAN' => 'Cancelled',
    ];

    public static function label(?string $code): string
    {
        return self::LABELS[strtoupper((string) $code)] ?? (string) $code;
    }

    /** Shiprocket scan text / status id → our code. */
    public static function mapStatus(string $text, ?int $id = null, bool $isReturn = false): string
    {
        $t = strtolower($text);

        if ($id) {
            $byId = [7 => 'DLV', 10 => 'RDL', 9 => 'RTO', 17 => 'DRS', 21 => 'UD', 8 => 'CAN'];
            if (isset($byId[$id])) {
                return ($id === 7 && $isReturn) ? 'RDL' : $byId[$id];
            }
        }

        $delivered = str_contains($t, 'delivered') && ! str_contains($t, 'undelivered');

        if (str_contains($t, 'rto') || str_contains($t, 'return')) {
            return $delivered ? 'RDL' : 'RTO';
        }

        if (str_contains($t, 'out for delivery')) {
            return 'DRS';
        }

        if (str_contains($t, 'undelivered') || str_contains($t, 'attempt') || str_contains($t, 'ndr')) {
            return 'UD';
        }

        if ($delivered) {
            return $isReturn ? 'RDL' : 'DLV';
        }

        if (str_contains($t, 'cancel')) {
            return 'CAN';
        }

        if (preg_match('/awb assigned|pickup scheduled|pickup generated|manifest|ready to ship|^new$/', $t)) {
            return 'BK';
        }

        return 'INT'; // picked up, shipped, in transit, reached hub, out for pickup, ...
    }

    /** Shiprocket sends Indian time; store it in the app's time zone like every other timestamp. */
    public static function parseTime(?string $s): Carbon
    {
        $s = trim((string) $s);

        foreach (['d m Y H:i:s', 'Y-m-d H:i:s', 'Y-m-d H:i', 'd-m-Y H:i:s'] as $f) {
            try {
                $c = Carbon::createFromFormat($f, $s, 'Asia/Kolkata');
                if ($c !== false) {
                    return $c->setTimezone(config('app.timezone'));
                }
            } catch (\Throwable) {
            }
        }

        try {
            return Carbon::parse($s ?: 'now', 'Asia/Kolkata')->setTimezone(config('app.timezone'));
        } catch (\Throwable) {
            return now();
        }
    }

    /**
     * @param  array<int,array{code:string,text:string,from?:string,to?:string,staff?:string,at:Carbon}>  $events
     * @return int new events stored
     */
    public static function ingest(string $awb, array $events): int
    {
        // Only parcels we booked: a stray or test update for any other AWB is ignored.
        if (! DB::table('aaromaley_courier_bookings')->where('awb', $awb)->exists()) {
            return 0;
        }

        $new = 0;

        foreach ($events as $e) {
            $text = mb_substr(trim((string) ($e['text'] ?? '')), 0, 190);
            $new += DB::table('aaromaley_courier_events')->insertOrIgnore([
                'awb' => $awb, 'status_code' => $e['code'], 'status_text' => $text,
                'trans_from' => mb_substr(trim((string) ($e['from'] ?? '')), 0, 190),
                'trans_to' => mb_substr(trim((string) ($e['to'] ?? '')), 0, 190),
                'delv_staff' => mb_substr(trim((string) ($e['staff'] ?? '')), 0, 100),
                'event_at' => $e['at'],
                'fingerprint' => sha1($awb.'|'.$e['code'].'|'.$e['at']->toIso8601String().'|'.$text),
                'created_at' => now(), 'updated_at' => now(),
            ]);
        }

        self::applyLatest($awb);

        return $new;
    }

    /** Bring the booking and order up to date with the newest event for this AWB. */
    protected static function applyLatest(string $awb): void
    {
        $booking = DB::table('aaromaley_courier_bookings')->where('awb', $awb)->where('status', 'booked')->latest('id')->first();
        $event = DB::table('aaromaley_courier_events')->where('awb', $awb)->orderByDesc('event_at')->orderByDesc('id')->first();

        if (! $booking || ! $event) {
            return;
        }

        $changed = $booking->last_status_code !== $event->status_code;

        DB::table('aaromaley_courier_bookings')->where('id', $booking->id)->update([
            'last_status_code' => $event->status_code,
            'last_status_text' => $event->status_text ?: self::label($event->status_code),
            'last_status_at'   => $event->event_at,
            'delivered_at'     => $event->status_code === 'DLV' ? $event->event_at : $booking->delivered_at,
            'updated_at'       => now(),
        ]);

        if (! $changed) {
            return;
        }

        $order = app(OrderRepository::class)->find($booking->order_id);
        $where = trim($event->trans_to ?: $event->trans_from);
        DB::table('order_comments')->insert([
            'order_id' => $booking->order_id, 'customer_notified' => 0, 'created_at' => now(), 'updated_at' => now(),
            'comment' => ($booking->courier ?: 'Courier').': '.self::label($event->status_code)
                .($event->status_text && $event->status_text !== self::label($event->status_code) ? " — {$event->status_text}" : '')
                .($where ? " ({$where})" : '')." · AWB {$awb}",
        ]);

        // Delivered: a COD order is now paid, so invoice it (Bagisto then marks the order completed).
        if ($event->status_code === 'DLV' && $order && $order->canInvoice()) {
            $items = [];

            foreach ($order->items as $item) {
                if ($item->qty_to_invoice > 0) {
                    $items[$item->id] = $item->qty_to_invoice;
                }
            }

            if ($items) {
                try {
                    app(InvoiceRepository::class)->create(['order_id' => $order->id, 'invoice' => ['items' => $items]]);
                } catch (\Throwable $e) {
                    report($e);
                }
            }
        }

        if (in_array($event->status_code, ['UD', 'RTO', 'RDL'], true)) {
            app(Notifier::class)->alert(
                "courier-{$awb}-{$event->status_code}", Notifier::WARNING,
                'Order #'.($order->increment_id ?? $booking->order_id).': '.self::label($event->status_code),
                ($booking->courier ?: 'Courier')." AWB {$awb}: ".($event->status_text ?: $event->status_code).($where ? " at {$where}" : '').'.'
            );
        }
    }
}
