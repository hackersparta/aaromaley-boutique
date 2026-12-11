<?php

namespace Aaromaley\Core\Http\Controllers;

use Aaromaley\Core\Support\Shiprocket;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Webkul\BagistoApi\Services\CartTokenService;

/**
 * Small endpoints the headless storefront needs that bagisto-api doesn't provide.
 */
class StorefrontController
{
    /**
     * POST /api/aaromaley/coupon-check (server to server, Authorization: Bearer <cart token>)
     *
     * Bagisto enforces a coupon's "uses per customer" only for signed-in customers, so a guest could
     * reuse a first-order code forever. Count earlier orders that used the cart's coupon with the same
     * email or mobile number (cancelled orders don't count).
     */
    public function couponCheck(Request $request, CartTokenService $tokens): JsonResponse
    {
        $token = (string) $request->bearerToken();
        $cart = $token !== '' ? $tokens->getCartByToken($token) : null;
        $code = $cart?->coupon_code;

        if (! $cart || ! $code) {
            return response()->json(['ok' => true]);
        }

        $coupon = DB::table('cart_rule_coupons')->where('code', $code)->first();
        $rule = $coupon ? DB::table('cart_rules')->find($coupon->cart_rule_id) : null;
        $limit = (int) ($coupon->usage_per_customer ?? 0) ?: (int) ($rule->usage_per_customer ?? 0);

        if ($limit < 1) {
            return response()->json(['ok' => true]);
        }

        $addresses = DB::table('addresses')->where('cart_id', $cart->id);
        // The address the shopper just entered wins over an email the cart remembered from earlier.
        $email = Str::lower(trim((string) ((clone $addresses)->where('address_type', 'cart_billing')->value('email')
            ?: (clone $addresses)->whereNotNull('email')->value('email') ?: $cart->customer_email)));
        $phones = (clone $addresses)->pluck('phone')
            ->map(fn ($p) => substr(preg_replace('/\D/', '', (string) $p), -10))
            ->filter(fn ($p) => strlen($p) === 10)->unique()->values();

        if ($email === '' && $phones->isEmpty()) {
            return response()->json(['ok' => true]); // not known yet; checked again before the order is placed
        }

        $used = DB::table('orders')
            ->where('coupon_code', $code)
            ->where('status', '!=', 'canceled')
            ->where(function ($q) use ($email, $phones) {
                if ($email !== '') {
                    $q->orWhereRaw('LOWER(customer_email) = ?', [$email]);
                }

                if ($phones->isNotEmpty()) {
                    $q->orWhereIn('id', DB::table('addresses')->whereNotNull('order_id')
                        ->where(function ($w) use ($phones) {
                            foreach ($phones as $p) {
                                $w->orWhere('phone', 'like', '%'.$p);
                            }
                        })->select('order_id'));
                }
            })
            ->count();

        if ($used < $limit) {
            return response()->json(['ok' => true]);
        }

        return response()->json([
            'ok'      => false,
            'code'    => $code,
            'message' => "{$code} has already been used with this mobile number or email, so we’ve removed it. Please check the new total.",
        ]);
    }

    /**
     * POST /api/aaromaley/subscribe { contact } — footer sign-up ("WhatsApp number or email").
     * Emails also go to Bagisto's newsletter list (Admin → Marketing → Newsletter Subscriptions).
     */
    public function subscribe(Request $request): JsonResponse
    {
        $raw = trim((string) $request->input('contact', ''));
        $digits = preg_replace('/[\s\-()]/', '', $raw);

        if (filter_var($raw, FILTER_VALIDATE_EMAIL) && strlen($raw) <= 190) {
            [$kind, $contact] = ['email', Str::lower($raw)];
        } elseif (preg_match('/^(?:\+?91|0)?([6-9]\d{9})$/', $digits, $m)) {
            [$kind, $contact] = ['whatsapp', '+91'.$m[1]];
        } else {
            return response()->json(['error' => 'Please enter a valid email or 10-digit mobile number.'], 422);
        }

        // Where the customer said yes: the footer box or the unticked offers box at checkout.
        $source = in_array($request->input('source'), ['footer', 'checkout'], true) ? $request->input('source') : 'footer';

        DB::table('aaromaley_subscribers')->insertOrIgnore([
            'contact' => $contact, 'kind' => $kind, 'source' => $source,
            'created_at' => now(), 'updated_at' => now(),
        ]);

        if ($kind === 'email' && ! DB::table('subscribers_list')->where('email', $contact)->exists()) {
            DB::table('subscribers_list')->insert([
                'email' => $contact, 'is_subscribed' => 1, 'token' => Str::random(40),
                'channel_id' => core()->getCurrentChannel()->id, 'created_at' => now(), 'updated_at' => now(),
            ]);
        }

        return response()->json(['ok' => true, 'kind' => $kind]);
    }

    /**
     * GET /api/aaromaley/delivery?pincode=600001 — can we deliver there, how fast, is cash on delivery possible?
     * "known": false means Shiprocket couldn't be asked; the site then shows its general promise and never blocks.
     */
    public function delivery(Request $request): JsonResponse
    {
        $pin = preg_replace('/\D/', '', (string) $request->query('pincode', ''));

        if (! preg_match('/^[1-9]\d{5}$/', $pin)) {
            return response()->json(['error' => 'Enter a valid 6-digit pincode.'], 422);
        }

        return response()->json(app(Shiprocket::class)->deliveryInfo($pin));
    }

    /**
     * POST /api/aaromaley/meta-purchase { order, fbp?, fbc?, url? }  (browser, thank-you page, after cookie consent)
     *
     * Sends Meta a server-side copy of the Purchase so ad blockers and iPhone privacy don't lose the sale.
     * Value and items come from the order in the database, never from the browser. Each order is sent at most
     * once, only real orders from the last 2 days, and only IP, browser and Meta's own cookies are shared
     * (no name, email, phone or address, as the privacy policy says).
     */
    public function metaPurchase(Request $request): JsonResponse
    {
        $cfg = config('aaromaley.meta');
        $ref = trim((string) $request->input('order', ''));
        if (! $cfg['pixel_id'] || ! $cfg['capi_token'] || $ref === '' || ! preg_match('/^[0-9A-Za-z-]{1,40}$/', $ref)) {
            return response()->json(['ok' => false], 422);
        }

        $order = $this->realOrders(false)
            ->where(fn ($q) => $q->where('o.increment_id', $ref)->orWhere('o.id', ctype_digit($ref) ? (int) $ref : 0))
            ->where('o.created_at', '>=', now()->subDays(2))
            ->first(['o.id', 'o.increment_id', 'o.base_grand_total']);
        if (! $order) {
            return response()->json(['ok' => false], 404);
        }
        if (! Cache::add('aar_meta_capi_'.$order->id, 1, now()->addDays(30))) {
            return response()->json(['ok' => true, 'sent' => 'already']);
        }

        $items = DB::table('order_items')->where('order_id', $order->id)->whereNull('parent_id')
            ->get(['sku', 'qty_ordered', 'base_price']);
        $cookie = fn (string $v) => preg_match('/^fb\.\d\.\d+\.[A-Za-z0-9_.-]{1,500}$/', $v) ? $v : null;
        $url = (string) $request->input('url', '');

        $event = array_filter([
            'event_name'       => 'Purchase',
            'event_time'       => time(),
            // Must match the browser pixel's eventID (lib/track.ts) so Meta keeps one of the two.
            'event_id'         => 'order-'.$ref,
            'action_source'    => 'website',
            'event_source_url' => str_starts_with($url, 'https://aaromaleyboutique.com/') ? $url : 'https://aaromaleyboutique.com/',
            'user_data'        => array_filter([
                'client_ip_address' => $request->ip(),
                'client_user_agent' => substr((string) $request->userAgent(), 0, 500),
                'fbp'               => $cookie((string) $request->input('fbp', '')),
                'fbc'               => $cookie((string) $request->input('fbc', '')),
            ]),
            'custom_data'      => [
                'currency'     => 'INR',
                'value'        => round((float) $order->base_grand_total, 2),
                'order_id'     => (string) $order->increment_id,
                'content_type' => 'product',
                'content_ids'  => $items->pluck('sku')->values()->all(),
                'contents'     => $items->map(fn ($i) => ['id' => $i->sku, 'quantity' => (int) $i->qty_ordered, 'item_price' => round((float) $i->base_price, 2)])->values()->all(),
                'num_items'    => (int) $items->sum('qty_ordered'),
            ],
        ]);

        try {
            $res = \Illuminate\Support\Facades\Http::timeout(8)->asJson()
                ->post("https://graph.facebook.com/{$cfg['graph_version']}/{$cfg['pixel_id']}/events?access_token=".urlencode($cfg['capi_token']),
                    array_filter(['data' => [$event], 'test_event_code' => $cfg['test_code'] ?: null]));
            if (! $res->successful()) {
                Cache::forget('aar_meta_capi_'.$order->id);
                \Illuminate\Support\Facades\Log::warning('Meta CAPI purchase failed', ['order' => $order->increment_id, 'status' => $res->status(), 'body' => substr($res->body(), 0, 500)]);

                return response()->json(['ok' => false], 502);
            }
        } catch (\Throwable $e) {
            Cache::forget('aar_meta_capi_'.$order->id);
            \Illuminate\Support\Facades\Log::warning('Meta CAPI purchase error', ['order' => $order->increment_id, 'error' => $e->getMessage()]);

            return response()->json(['ok' => false], 502);
        }

        return response()->json(['ok' => true]);
    }

    /* ------------------------- social proof (real orders only) ------------------------- */

    /** Preview mode (owner's browser, ?preview=KEY once): test orders count too, so you can see the messages work. */
    protected function isPreview(Request $request): bool
    {
        $key = (string) config('aaromaley.social_proof.preview_key');

        return $key !== '' && hash_equals($key, (string) $request->header('X-Aaromaley-Preview', ''));
    }

    /** Orders that are real sales: not cancelled/failed; for the public, only after launch and not test emails. */
    protected function realOrders(bool $preview)
    {
        $q = DB::table('orders as o')->whereNotIn('o.status', ['canceled', 'closed', 'fraud', 'pending_payment']);

        if (! $preview) {
            $q->where('o.created_at', '>=', config('aaromaley.social_proof.count_from'));

            foreach (config('aaromaley.social_proof.test_emails') as $pattern) {
                $q->where('o.customer_email', 'not like', $pattern);
            }
        }

        return $q;
    }

    /**
     * GET /api/aaromaley/product-stats?ids=1,2,3
     * → { "1": { "left": 4|null, "sold24h": 3 } }  left = sellable stock, only when it's low; sold24h = units in real orders.
     */
    public function productStats(Request $request): JsonResponse
    {
        $ids = array_values(array_unique(array_filter(array_map('intval', explode(',', (string) $request->query('ids', ''))))));
        $ids = array_slice($ids, 0, 60);
        $preview = $this->isPreview($request);

        if (! $ids) {
            return response()->json([]);
        }

        $build = function () use ($ids, $preview) {
            $lowMax = (int) config('aaromaley.social_proof.low_stock_from');
            $stock = DB::table('product_inventories')->whereIn('product_id', $ids)->groupBy('product_id')
                ->selectRaw('product_id as pid, SUM(qty) as q')->pluck('q', 'pid');
            $held = DB::table('product_ordered_inventories')->whereIn('product_id', $ids)->groupBy('product_id')
                ->selectRaw('product_id as pid, SUM(qty) as q')->pluck('q', 'pid');
            $sold = $this->realOrders($preview)
                ->join('order_items as i', 'i.order_id', '=', 'o.id')
                ->whereNull('i.parent_id')->whereIn('i.product_id', $ids)
                ->where('o.created_at', '>=', now()->subDay())
                ->groupBy('i.product_id')->selectRaw('i.product_id as pid, SUM(i.qty_ordered) as q')->pluck('q', 'pid');

            $out = [];
            foreach ($ids as $id) {
                $left = max(0, (int) ($stock[$id] ?? 0) - (int) ($held[$id] ?? 0));
                $out[$id] = ['left' => isset($stock[$id]) && $left <= $lowMax ? $left : null, 'sold24h' => (int) ($sold[$id] ?? 0)];
            }

            return $out;
        };

        $out = $preview ? $build() : Cache::remember('aaromaley:stats:'.implode(',', $ids), 60, $build);

        return response()->json($out)->header('Cache-Control', 'no-store');
    }

    /**
     * GET /api/aaromaley/recent-buys → up to 6 real purchases from the last 72 hours, newest first.
     * Only the product and the delivery city are shared — never a name.
     */
    public function recentBuys(Request $request): JsonResponse
    {
        $preview = $this->isPreview($request);

        $build = fn () => $this->realOrders($preview)
            ->join('order_items as i', 'i.order_id', '=', 'o.id')->whereNull('i.parent_id')
            ->join('products as p', 'p.id', '=', 'i.product_id')   // only pieces still in the shop
            ->join('addresses as a', fn ($j) => $j->on('a.order_id', '=', 'o.id')->where('a.address_type', 'order_shipping'))
            ->where('o.created_at', '>=', now()->subHours(72))
            ->orderByDesc('o.created_at')->limit(6)
            ->get(['i.product_id', 'i.name', 'a.city', 'o.created_at'])
            ->map(fn ($r) => [
                'productId'  => (int) $r->product_id,
                'name'       => $r->name,
                'city'       => Str::title(Str::lower(trim((string) $r->city))) ?: null,
                'minutesAgo' => max(1, (int) round(now()->diffInMinutes(\Illuminate\Support\Carbon::parse($r->created_at), true))),
            ])->values();

        $out = $preview ? $build() : Cache::remember('aaromaley:recent-buys', 60, $build);

        return response()->json($out)->header('Cache-Control', 'no-store');
    }

    /** Names of the two Bagisto "Image Carousel" sections that hold the homepage banners. */
    private const BANNERS_DESKTOP = 'Homepage banners - desktop (1920x735)';

    private const BANNERS_PHONE = 'Homepage banners - phone (1080x1350)';

    /**
     * GET /api/aaromaley/banners[?preview=1]
     *
     * Homepage banners as pairs: desktop image n with phone image n, plus the link and title entered for the
     * desktop image. Published sections only; ?preview=1 also shows unpublished drafts so a new banner can be
     * checked on the live site before it goes up.
     */
    public function banners(Request $request): JsonResponse
    {
        $preview = $request->boolean('preview');
        $read = function (string $name) use ($preview): array {
            $s = DB::table('theme_sections')->where('type', 'image_carousel')->where('name', $name)->first();
            if (! $s || (! $preview && ! $s->status)) {
                return [];
            }
            $t = DB::table('theme_section_translations')->where('section_id', $s->id)->where('locale', 'en')->first();
            $raw = $t ? (($preview && $t->draft_options) ? $t->draft_options : $t->options) : null;
            $images = (json_decode((string) $raw, true) ?: [])['images'] ?? [];

            return array_values(array_filter($images, fn ($i) => ! empty($i['image'])));
        };
        $url = fn (string $path) => '/'.ltrim($path, '/');

        $desktop = $read(self::BANNERS_DESKTOP);
        $phone = $read(self::BANNERS_PHONE);
        $out = [];
        foreach (array_slice($desktop, 0, 5) as $k => $d) {
            $link = trim((string) ($d['link'] ?? ''));
            $out[] = [
                'desktop' => $url($d['image']),
                'mobile'  => isset($phone[$k]) ? $url($phone[$k]['image']) : null,
                'link'    => str_starts_with($link, '/') ? $link : '/shop',   // only links inside our own site
                'title'   => trim((string) ($d['title'] ?? '')),
            ];
        }

        return response()->json($out)->header('Cache-Control', $preview ? 'no-store' : 'public, max-age=60');
    }

    /**
     * GET /api/aaromaley/reels[?product=ID][&limit=N]
     *
     * Instagram reels copied to this server (see Console/InstagramSync), newest first. With ?product= only the reels
     * whose caption has that product's SKU. Videos and covers are served from /storage/reels/.
     */
    public function reels(Request $request): JsonResponse
    {
        $all = Cache::remember('aaromaley:reels', 300, fn () => DB::table('aaromaley_reels')
            ->where('hidden', false)->where(fn ($q) => $q->whereNotNull('video')->orWhereNotNull('cover'))
            ->orderByDesc('posted_at')->get()
            ->map(fn ($r) => [
                'id'         => $r->media_id,
                'video'      => $r->video ? '/storage/'.$r->video : null,
                'cover'      => $r->cover ? '/storage/'.$r->cover : null,
                'caption'    => Str::limit(trim(preg_replace('/\s+/', ' ', (string) $r->caption)), 160),
                'permalink'  => $r->permalink,
                'postedAt'   => $r->posted_at,
                'productIds' => array_map('intval', json_decode($r->product_ids ?: '[]', true) ?: []),
            ])->values()->all());

        $pid = (int) $request->query('product', 0);
        if ($pid) {
            $all = array_values(array_filter($all, fn ($r) => in_array($pid, $r['productIds'], true)));
        }

        $limit = max(1, min(100, (int) $request->query('limit', 10)));

        return response()->json(array_slice($all, 0, $limit))->header('Cache-Control', 'public, max-age=60');
    }
}
