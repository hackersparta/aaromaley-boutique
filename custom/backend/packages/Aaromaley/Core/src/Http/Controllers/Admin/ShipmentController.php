<?php

namespace Aaromaley\Core\Http\Controllers\Admin;

use Aaromaley\Core\Support\Shiprocket;
use Illuminate\Support\Facades\DB;
use Webkul\Admin\Http\Controllers\Sales\ShipmentController as BaseShipmentController;

/**
 * Admin → Sales → Order → Ship, with Shiprocket.
 *
 * Leave "Carrier name" empty (or type "Shiprocket") and the shop will:
 *   1. check a courier serves the pincode, 2. create the order in Shiprocket (free), 3. assign the AWB
 *   (this spends wallet money), 4. fetch the label, 5. optionally request pickup, 6. save the Bagisto
 *   shipment (the customer's "shipped" email, with the AWB, goes out from there).
 * Any other carrier name ships the old manual way (you type your own tracking number).
 *
 * SHIPROCKET_BOOKING=false (the default) stops step 3 entirely, so nothing can be charged by accident.
 */
class ShipmentController extends BaseShipmentController
{
    public function store(int $orderId)
    {
        $data = (array) request()->input('shipment', []);
        $carrier = trim((string) ($data['carrier_title'] ?? ''));

        if ($carrier !== '' && stripos($carrier, 'shiprocket') === false) {
            return parent::store($orderId);
        }

        $order = $this->orderRepository->findOrFail($orderId);

        if (! $order->canShip()) {
            return parent::store($orderId);
        }

        $cfg = config('aaromaley.shiprocket');

        if (! $cfg['booking']) {
            return $this->fail('Courier booking through Shiprocket is switched off. To ship anyway, type your own carrier name and tracking number.');
        }

        $sr = app(Shiprocket::class);

        // Weight of the parcel from the items being shipped (product weights in kg), else the default.
        $weight = 0.0;

        foreach ((array) ($data['items'] ?? []) as $itemId => $sources) {
            $item = $order->items->firstWhere('id', (int) $itemId);
            $weight += $item ? (float) $item->weight * (float) array_sum(array_map('floatval', (array) $sources)) : 0;
        }

        $weight = $weight > 0 ? $weight : (float) $cfg['default_weight'];

        $isCod = optional($order->payment)->method === 'cashondelivery';
        $to = $order->shipping_address ?? $order->billing_address;
        $pin = preg_replace('/\D/', '', (string) $to->postcode);

        // A booking from an earlier attempt that got stuck halfway is reused, never paid for twice.
        $booking = DB::table('aaromaley_courier_bookings')->where('order_id', $order->id)
            ->whereIn('status', ['created', 'booked'])->latest('id')->first();

        $rate = null;

        if (! $booking || $booking->status === 'created') {
            $res = $sr->couriers($pin, $weight, $isCod, (float) $order->base_grand_total);

            if ($res === null) {
                return $this->fail('Could not ask Shiprocket which couriers serve this pincode right now. Please try again in a minute.');
            }

            if (! $res['list']) {
                return $this->fail("No courier in Shiprocket delivers to pincode {$pin}".($isCod ? ' with cash on delivery.' : '.'));
            }

            $chosen = $this->pick($res, (string) $cfg['courier_rule'], (float) $cfg['max_freight']);

            if (! $chosen) {
                return $this->fail('Every available courier costs more than the safety limit of ₹'.number_format($cfg['max_freight']).' (SHIPROCKET_MAX_FREIGHT). Ship this one by hand in Shiprocket.');
            }

            $rate = (float) ($chosen['rate'] ?? 0);

            if (! $booking) {
                $created = $sr->createOrder($order, $weight);

                if (! $created['ok']) {
                    return $this->fail('Shiprocket did not accept the order: '.$created['message']);
                }

                $id = DB::table('aaromaley_courier_bookings')->insertGetId([
                    'order_id' => $order->id, 'courier' => 'Shiprocket', 'awb' => null, 'status' => 'created',
                    'response' => mb_substr($created['message'], 0, 250), 'weight' => $weight,
                    'cod_amount' => $isCod ? (float) $order->base_grand_total : null,
                    'sr_order_id' => $created['sr_order_id'], 'sr_shipment_id' => $created['shipment_id'],
                    'created_at' => now(), 'updated_at' => now(),
                ]);
                $booking = DB::table('aaromaley_courier_bookings')->find($id);
            }

            // This is the step that costs money.
            $assigned = $sr->assignAwb((int) $booking->sr_shipment_id, (int) $chosen['courier_company_id']);

            if (! $assigned['ok']) {
                DB::table('aaromaley_courier_bookings')->where('id', $booking->id)->update(['response' => mb_substr($assigned['message'], 0, 250), 'updated_at' => now()]);

                return $this->fail("Shiprocket could not assign a courier: {$assigned['message']} (Nothing was charged. The order is ready in Shiprocket, so you can try again.)");
            }

            DB::table('aaromaley_courier_bookings')->where('id', $booking->id)->update([
                'awb' => $assigned['awb'], 'courier' => $assigned['courier'] ?: (string) $chosen['courier_name'], 'status' => 'booked',
                'response' => 'AWB assigned', 'last_status_code' => 'BK', 'last_status_text' => 'Booked', 'last_status_at' => now(), 'updated_at' => now(),
            ]);
            $booking = DB::table('aaromaley_courier_bookings')->find($booking->id);
        }

        // Label and pickup are free and can be redone in Shiprocket, so a hiccup here never blocks the shipment.
        $label = $booking->label_url ?: $sr->label((int) $booking->sr_shipment_id);
        $pickup = null;

        if ($cfg['auto_pickup'] && ! $booking->pickup_status) {
            $pickup = $sr->pickup((int) $booking->sr_shipment_id);
        }

        DB::table('aaromaley_courier_bookings')->where('id', $booking->id)->update([
            'label_url' => $label, 'pickup_status' => $pickup ? mb_substr($pickup['message'], 0, 120) : $booking->pickup_status, 'updated_at' => now(),
        ]);

        request()->merge(['shipment' => array_merge($data, ['carrier_title' => "{$booking->courier} (via Shiprocket)", 'track_number' => $booking->awb])]);

        $response = parent::store($orderId);

        DB::table('aaromaley_courier_bookings')->where('id', $booking->id)->update([
            'shipment_id' => DB::table('shipments')->where('order_id', $orderId)->where('track_number', $booking->awb)->value('id'),
            'updated_at'  => now(),
        ]);

        DB::table('order_comments')->insert([
            'order_id' => $order->id, 'customer_notified' => 0, 'created_at' => now(), 'updated_at' => now(),
            'comment'  => "Booked with {$booking->courier} via Shiprocket — AWB {$booking->awb}, ".number_format($weight, 2).' kg'
                .($rate ? ', freight ₹'.number_format($rate, 2) : '').($isCod ? ', COD ₹'.number_format((float) $order->base_grand_total, 2) : '')
                .'. '.($label ? "Label: {$label}" : 'Label: print it from Shiprocket.')
                .' '.($pickup ? ($pickup['ok'] ? $pickup['message'].'.' : "Pickup NOT requested ({$pickup['message']}): request it in Shiprocket.") : 'Pickup: request it in Shiprocket (auto-pickup is off).'),
        ]);

        return $response;
    }

    /** Pick the courier by the configured rule, never above the freight safety limit. */
    protected function pick(array $res, string $rule, float $max): ?array
    {
        $ok = collect($res['list'])->filter(fn ($c) => (float) ($c['rate'] ?? 0) <= $max)->values();

        if ($ok->isEmpty()) {
            return null;
        }

        $cheapest = fn () => $ok->sortBy(fn ($c) => (float) ($c['rate'] ?? 1e9))->first();

        return match ($rule) {
            'cheapest' => $cheapest(),
            'fastest'  => $ok->sortBy(fn ($c) => (int) ($c['estimated_delivery_days'] ?? 99))->first(),
            default    => $ok->firstWhere('courier_company_id', $res['recommended']) ?? $cheapest(),
        };
    }

    protected function fail(string $message)
    {
        session()->flash('error', $message);

        return redirect()->back()->withInput();
    }
}
