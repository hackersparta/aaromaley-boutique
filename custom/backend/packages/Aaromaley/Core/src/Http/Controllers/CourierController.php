<?php

namespace Aaromaley\Core\Http\Controllers;

use Aaromaley\Core\Support\Courier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\PersonalAccessToken;
use Webkul\BagistoApi\Services\CartTokenService;
use Webkul\Customer\Models\Customer;

class CourierController
{
    /**
     * POST /api/aaromaley/courier/push — Shiprocket tracking webhook (Settings → API → Webhooks).
     * Shiprocket sends our secret token in a header (x-api-key); the body has the AWB, current status and scans.
     */
    public function shiprocketPush(Request $request): JsonResponse
    {
        $secret = (string) config('aaromaley.shiprocket.push_token');
        $given = (string) ($request->header('x-api-key')
            ?: preg_replace('/^Bearer\s+/i', '', (string) $request->header('Authorization'))
            ?: $request->query('token', ''));

        if ($secret === '' || ! hash_equals($secret, $given)) {
            return response()->json(['status' => 'unauthorized'], 401);
        }

        $p = (array) $request->json()->all();
        $awb = preg_replace('/[^A-Za-z0-9]/', '', (string) ($p['awb'] ?? ''));

        if ($awb === '') {
            return response()->json(['status' => 'ok']); // e.g. the dashboard's "Test Webhook"
        }

        $isReturn = (bool) ($p['is_return'] ?? 0);
        $events = [];

        foreach ((array) ($p['scans'] ?? []) as $scan) {
            $label = (string) ($scan['sr-status-label'] ?? $scan['status'] ?? '');
            $activity = trim((string) ($scan['activity'] ?? ''));
            $events[] = [
                'code' => Courier::mapStatus($label ?: $activity, (int) ($scan['sr-status'] ?? 0) ?: null, $isReturn),
                'text' => $activity ?: $label,
                'to'   => (string) ($scan['location'] ?? ''),
                'at'   => Courier::parseTime($scan['date'] ?? null),
            ];
        }

        if (! $events && ! empty($p['current_status'])) {
            $events[] = [
                'code' => Courier::mapStatus((string) $p['current_status'], (int) ($p['current_status_id'] ?? 0) ?: null, $isReturn),
                'text' => (string) $p['current_status'],
                'at'   => Courier::parseTime($p['current_timestamp'] ?? null),
            ];
        }

        $saved = Courier::ingest($awb, $events);

        return response()->json(['status' => 'ok', 'saved' => $saved]);
    }

    /**
     * GET /api/aaromaley/tracking (storefront, server to server, Authorization: Bearer <customer token>)
     * → { "<order number>": { courier, awb, url, code, label, text, at, events: [...] } } for that customer's orders.
     */
    public function tracking(Request $request, CartTokenService $tokens): JsonResponse
    {
        $token = (string) $request->bearerToken();
        // Storefront sign-ins use Sanctum tokens; older API clients use the customers.token column.
        $customer = $token !== '' ? $tokens->getCustomerByToken($token) : null;

        if (! $customer && $token !== '') {
            $pat = PersonalAccessToken::findToken($token);
            $customer = $pat && $pat->tokenable instanceof Customer ? $pat->tokenable : null;
        }

        if (! $customer) {
            return response()->json([], 401);
        }

        $rows = DB::table('aaromaley_courier_bookings as b')
            ->join('orders as o', 'o.id', '=', 'b.order_id')
            ->where('o.customer_id', $customer->id)->where('b.status', 'booked')
            ->orderByDesc('b.id')->limit(50)
            ->get(['o.increment_id', 'b.courier', 'b.awb', 'b.last_status_code', 'b.last_status_text', 'b.last_status_at', 'b.created_at']);

        return response()->json($this->trackingFrom($rows));
    }

    /**
     * POST /api/aaromaley/track-order {order, phone}: order status and courier tracking for shoppers who ordered
     * as a guest. Both the order number and the mobile number used at checkout must match; nothing personal
     * (name, address, email) is returned. Strictly rate-limited (see Routes/web.php).
     */
    public function guestTrack(Request $request): JsonResponse
    {
        $number = preg_replace('/\D/', '', (string) $request->input('order'));
        $phone = substr(preg_replace('/\D/', '', (string) $request->input('phone')), -10);
        $notFound = response()->json(['error' => 'We couldn’t find an order with that order number and mobile number.'], 404);

        if ($number === '' || strlen($number) > 12 || strlen($phone) !== 10) {
            return $notFound;
        }

        $order = DB::table('orders')->where('increment_id', $number)->first(['id', 'increment_id', 'status', 'grand_total', 'total_qty_ordered', 'created_at']);
        if (! $order) {
            return $notFound;
        }

        $phones = DB::table('addresses')->where('order_id', $order->id)->whereIn('address_type', ['order_billing', 'order_shipping'])
            ->pluck('phone')->map(fn ($x) => substr(preg_replace('/\D/', '', (string) $x), -10))->all();
        if (! in_array($phone, $phones, true)) {
            return $notFound;
        }

        return $this->orderStatus($order);
    }

    /**
     * GET /api/aaromaley/track-link/{code}: the order behind a tracking link from the order email (see Support/TrackLink).
     * Same answer as guestTrack: status, total, items count and courier tracking; never the address or phone.
     */
    public function trackLink(string $code): JsonResponse
    {
        $order = \Aaromaley\Core\Support\TrackLink::order($code);

        return $order ? $this->orderStatus($order) : response()->json(['error' => 'This tracking link isn’t valid. Please check the link in your order email.'], 404);
    }

    /** Status, total, items and courier tracking for one order (shared by guestTrack and trackLink). */
    protected function orderStatus(object $order): JsonResponse
    {
        $rows = DB::table('aaromaley_courier_bookings as b')->join('orders as o', 'o.id', '=', 'b.order_id')
            ->where('o.id', $order->id)->where('b.status', 'booked')->orderByDesc('b.id')->limit(1)
            ->get(['o.increment_id', 'b.courier', 'b.awb', 'b.last_status_code', 'b.last_status_text', 'b.last_status_at', 'b.created_at']);

        return response()->json([
            'order' => [
                'id' => (int) $order->id, 'number' => (string) $order->increment_id, 'status' => $order->status,
                'placedAt' => Carbon::parse($order->created_at)->toIso8601String(), 'total' => (float) $order->grand_total,
                'items' => (int) $order->total_qty_ordered,
            ],
            'tracking' => $this->trackingFrom($rows)[$order->increment_id] ?? null,
        ]);
    }

    /** @return array<string, array<string, mixed>> courier tracking keyed by order number */
    protected function trackingFrom($rows): array
    {
        $out = [];

        foreach ($rows as $r) {
            if (isset($out[$r->increment_id])) {
                continue;
            }

            $events = DB::table('aaromaley_courier_events')->where('awb', $r->awb)->orderByDesc('event_at')->limit(30)
                ->get(['status_code', 'status_text', 'trans_from', 'trans_to', 'event_at'])
                ->map(fn ($e) => [
                    'code' => $e->status_code, 'label' => Courier::label($e->status_code), 'text' => $e->status_text,
                    'place' => trim($e->trans_to ?: $e->trans_from), 'at' => Carbon::parse($e->event_at)->toIso8601String(),
                ]);

            $out[$r->increment_id] = [
                'courier' => $r->courier, 'awb' => $r->awb, 'url' => 'https://shiprocket.co/tracking/'.rawurlencode($r->awb),
                'code' => $r->last_status_code ?: 'BK', 'label' => Courier::label($r->last_status_code ?: 'BK'),
                'text' => $r->last_status_text, 'at' => Carbon::parse($r->last_status_at ?: $r->created_at)->toIso8601String(),
                'events' => $events,
            ];
        }

        return $out;
    }
}
