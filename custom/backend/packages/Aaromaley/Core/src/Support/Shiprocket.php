<?php

namespace Aaromaley\Core\Support;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Webkul\Sales\Models\Order;

/**
 * Shiprocket API client (https://apidocs.shiprocket.in).
 *
 * Free calls: login, pincode serviceability, create order, cancel order, tracking, label, pickup status.
 * Calls that spend wallet money: assignAwb() (the courier's freight is deducted when the AWB is assigned).
 * Login tokens last 10 days; one is cached for 9 days and renewed when Shiprocket answers 401.
 */
class Shiprocket
{
    private const BASE = 'https://apiv2.shiprocket.in/v1/external';

    private const TOKEN_KEY = 'aaromaley:sr:token';

    public function configured(): bool
    {
        return (bool) (config('aaromaley.shiprocket.email') && config('aaromaley.shiprocket.password'));
    }

    protected function token(bool $fresh = false): ?string
    {
        if ($fresh) {
            Cache::forget(self::TOKEN_KEY);
        }

        if ($t = Cache::get(self::TOKEN_KEY)) {
            return $t;
        }

        if (! $this->configured()) {
            return null;
        }

        try {
            $res = Http::timeout(20)->acceptJson()->asJson()->post(self::BASE.'/auth/login', [
                'email'    => config('aaromaley.shiprocket.email'),
                'password' => config('aaromaley.shiprocket.password'),
            ]);
        } catch (\Throwable) {
            return null;
        }

        $t = $res->json('token');

        if (! $t) {
            return null;
        }

        Cache::put(self::TOKEN_KEY, $t, now()->addDays(9));

        return $t;
    }

    /** @return array{0:int,1:array} [http status (0 = no answer), decoded body] */
    public function call(string $method, string $path, array $data = []): array
    {
        for ($try = 0; $try < 2; $try++) {
            $token = $this->token($try === 1);

            if (! $token) {
                return [0, ['message' => 'Could not sign in to Shiprocket (check the API email and password).']];
            }

            try {
                $req = Http::timeout(25)->acceptJson()->withToken($token);
                $res = strtoupper($method) === 'GET'
                    ? $req->get(self::BASE.$path, $data)
                    : $req->asJson()->post(self::BASE.$path, $data);
            } catch (\Throwable $e) {
                return [0, ['message' => 'Could not reach Shiprocket: '.$e->getMessage()]];
            }

            if ($res->status() === 401 && $try === 0) {
                continue;
            }

            return [$res->status(), (array) $res->json()];
        }

        return [0, []];
    }

    /** Best human-readable reason from a failed Shiprocket reply. */
    public function reason(array $j): string
    {
        $errors = [];

        foreach ((array) ($j['errors'] ?? []) as $k => $v) {
            $errors[] = is_array($v) ? implode(' ', array_map('strval', $v)) : (string) $v;
        }

        $msg = $j['message']
            ?? $j['response']['data']['awb_assign_error']
            ?? $j['response']['message']
            ?? '';

        return trim(implode(' ', array_filter([(string) $msg, implode(' ', $errors)]))) ?: 'Shiprocket did not give a reason.';
    }

    /* ------------------------------ pincode check ------------------------------ */

    /**
     * Couriers that can deliver from the pickup pincode to $pincode.
     *
     * @return array{list:array,recommended:?int}|null null = Shiprocket could not be asked (never treat as "not serviceable")
     */
    public function couriers(string $pincode, float $weight, bool $cod, float $value = 0): ?array
    {
        [$status, $j] = $this->call('GET', '/courier/serviceability/', [
            'pickup_postcode'   => config('aaromaley.shiprocket.pickup_pincode'),
            'delivery_postcode' => $pincode,
            'weight'            => max($weight, 0.1),
            'cod'               => $cod ? 1 : 0,
            'declared_value'    => max((int) round($value), 1),
        ]);

        $list = (array) ($j['data']['available_courier_companies'] ?? []);

        if ($status === 200 && $list) {
            return ['list' => array_values($list), 'recommended' => isset($j['data']['recommended_courier_company_id']) ? (int) $j['data']['recommended_courier_company_id'] : null];
        }

        if (in_array($status, [200, 404, 422], true) && (int) ($j['status'] ?? $status) !== 401) {
            return ['list' => [], 'recommended' => null]; // Shiprocket answered: nobody serves this pincode
        }

        return null;
    }

    /**
     * What the website shows for a pincode. Cached; unknown (Shiprocket down) is never cached for long
     * and never blocks a customer.
     *
     * @return array{known:bool,serviceable:bool,cod:bool,days_min:?int,days_max:?int}
     */
    public function deliveryInfo(string $pin): array
    {
        $key = "aaromaley:sr:pin:{$pin}";

        if ($hit = Cache::get($key)) {
            return $hit;
        }

        $w = (float) config('aaromaley.shiprocket.default_weight', 0.5);
        $prepaid = $this->couriers($pin, $w, false);
        $cod = $this->couriers($pin, $w, true);

        if ($prepaid === null || $cod === null) {
            $out = ['known' => false, 'serviceable' => true, 'cod' => true, 'days_min' => null, 'days_max' => null];
            Cache::put($key, $out, now()->addMinutes(2));

            return $out;
        }

        $list = collect($prepaid['list']);
        $days = $list->map(fn ($c) => (int) ($c['estimated_delivery_days'] ?? 0))->filter(fn ($d) => $d > 0)->values();
        $rec = $list->firstWhere('courier_company_id', $prepaid['recommended']);
        $min = $days->min();
        $max = $min ? min(12, max($min + 1, (int) ($rec['estimated_delivery_days'] ?? $days->max()))) : null;

        $out = [
            'known'       => true,
            'serviceable' => $list->isNotEmpty(),
            'cod'         => $list->isNotEmpty() && count($cod['list']) > 0,
            'days_min'    => $min ?: null,
            'days_max'    => $max,
        ];
        Cache::put($key, $out, now()->addHours(12));

        return $out;
    }

    /* --------------------------------- booking --------------------------------- */

    /** Free. Creates the order in Shiprocket (no courier, no charge). @return array{ok:bool,message:string,sr_order_id:?int,shipment_id:?int,auto_awb:string} */
    public function createOrder(Order $order, float $weightKg): array
    {
        $cfg = config('aaromaley.shiprocket');
        $to = $order->shipping_address ?? $order->billing_address;
        $isCod = optional($order->payment)->method === 'cashondelivery';
        $state = DB::table('country_states')->where('country_code', 'IN')->where('code', $to->state)->value('default_name') ?: $to->state;
        $digits = fn ($p) => substr(preg_replace('/\D/', '', (string) $p), -10);

        $items = [];
        $sub = 0.0;

        foreach ($order->items->whereNull('parent_id') as $item) {
            $price = round((float) ($item->price_incl_tax ?: $item->price), 2);
            $units = max(1, (int) $item->qty_ordered);
            $sub += $price * $units;
            $items[] = ['name' => mb_substr((string) $item->name, 0, 120), 'sku' => (string) $item->sku, 'units' => $units, 'selling_price' => $price, 'discount' => '', 'tax' => '', 'hsn' => ''];
        }

        $discount = round((float) $order->base_discount_amount, 2);
        $shipping = max(0, round((float) $order->base_grand_total - $sub + $discount, 2)); // so COD collects exactly the grand total

        $payload = [
            'order_id'              => 'AAR'.$order->increment_id,
            'order_date'            => $order->created_at->copy()->setTimezone('Asia/Kolkata')->format('Y-m-d H:i'),
            'pickup_location'       => $cfg['pickup_location'],
            'billing_customer_name' => mb_substr(trim((string) $to->first_name), 0, 60) ?: 'Customer',
            'billing_last_name'     => mb_substr(trim((string) $to->last_name), 0, 60),
            'billing_address'       => mb_substr(preg_replace('/\s+/', ' ', trim((string) $to->address)), 0, 190),
            'billing_address_2'     => '',
            'billing_city'          => (string) $to->city,
            'billing_pincode'       => preg_replace('/\D/', '', (string) $to->postcode),
            'billing_state'         => (string) $state,
            'billing_country'       => 'India',
            'billing_email'         => (string) ($to->email ?: $order->customer_email),
            'billing_phone'         => $digits($to->phone),
            'shipping_is_billing'   => true,
            'order_items'           => $items,
            'payment_method'        => $isCod ? 'COD' : 'Prepaid',
            'shipping_charges'      => $shipping,
            'total_discount'        => $discount,
            'sub_total'             => round($sub, 2),
            'length'                => $cfg['package']['length'],
            'breadth'               => $cfg['package']['breadth'],
            'height'                => $cfg['package']['height'],
            'weight'                => max($weightKg, 0.1),
        ];

        [$status, $j] = $this->call('POST', '/orders/create/adhoc', $payload);

        if (! empty($j['order_id']) && ! empty($j['shipment_id'])) {
            return ['ok' => true, 'message' => 'Order created in Shiprocket', 'sr_order_id' => (int) $j['order_id'], 'shipment_id' => (int) $j['shipment_id'], 'auto_awb' => (string) ($j['awb_code'] ?? '')];
        }

        return ['ok' => false, 'message' => $this->reason($j), 'sr_order_id' => null, 'shipment_id' => null, 'auto_awb' => ''];
    }

    /** Spends wallet money (freight). @return array{ok:bool,message:string,awb:string,courier:string} */
    public function assignAwb(int $shipmentId, ?int $courierId = null): array
    {
        $body = ['shipment_id' => $shipmentId];

        if ($courierId) {
            $body['courier_id'] = $courierId;
        }

        [$status, $j] = $this->call('POST', '/courier/assign/awb', $body);
        $d = $j['response']['data'] ?? [];

        if ((int) ($j['awb_assign_status'] ?? 0) === 1 && ! empty($d['awb_code'])) {
            return ['ok' => true, 'message' => 'AWB assigned', 'awb' => (string) $d['awb_code'], 'courier' => (string) ($d['courier_name'] ?? '')];
        }

        return ['ok' => false, 'message' => $this->reason($j), 'awb' => '', 'courier' => ''];
    }

    public function label(int $shipmentId): ?string
    {
        [$status, $j] = $this->call('POST', '/courier/generate/label', ['shipment_id' => [$shipmentId]]);

        return ! empty($j['label_url']) ? (string) $j['label_url'] : null;
    }

    /** @return array{ok:bool,message:string} */
    public function pickup(int $shipmentId): array
    {
        [$status, $j] = $this->call('POST', '/courier/generate/pickup', ['shipment_id' => [$shipmentId]]);

        if ((int) ($j['pickup_status'] ?? 0) === 1) {
            return ['ok' => true, 'message' => trim('Pickup requested '.($j['response']['pickup_scheduled_date'] ?? ''))];
        }

        return ['ok' => false, 'message' => $this->reason($j)];
    }

    public function cancelOrder(int $srOrderId): bool
    {
        [$status] = $this->call('POST', '/orders/cancel', ['ids' => [$srOrderId]]);

        return $status === 200;
    }

    /** Scan history for one AWB, or null if Shiprocket could not be asked. */
    public function track(string $awb): ?array
    {
        [$status, $j] = $this->call('GET', '/courier/track/awb/'.rawurlencode($awb));

        return $status === 200 ? (array) ($j['tracking_data'] ?? []) : null;
    }
}
