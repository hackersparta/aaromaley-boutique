<?php

namespace Aaromaley\Core\Support;

use Illuminate\Support\Facades\DB;

/**
 * A permanent tracking link for one order, put in the order confirmation email:
 *   {storefront}/track/{increment_id}-{24 hex}
 * The code is an HMAC of the order id with APP_KEY, so it cannot be guessed and never expires; nothing is stored.
 * The page it opens shows the order's status, items count and courier tracking only (no address or phone).
 */
class TrackLink
{
    public static function code(int $orderId, string $incrementId): string
    {
        return $incrementId.'-'.self::sig($orderId);
    }

    public static function url(int $orderId, string $incrementId): string
    {
        return rtrim((string) config('app.url'), '/').'/track/'.self::code($orderId, $incrementId);
    }

    /** The order for a code, or null when the code is malformed or does not match. */
    public static function order(string $code): ?object
    {
        if (! preg_match('/^(\d{1,12})-([a-f0-9]{24})$/', $code, $m)) {
            return null;
        }
        $order = DB::table('orders')->where('increment_id', $m[1])->first(['id', 'increment_id', 'status', 'grand_total', 'total_qty_ordered', 'created_at']);

        return $order && hash_equals(self::sig((int) $order->id), $m[2]) ? $order : null;
    }

    protected static function sig(int $orderId): string
    {
        return substr(hash_hmac('sha256', 'aaromaley-track|'.$orderId, (string) config('app.key')), 0, 24);
    }
}
