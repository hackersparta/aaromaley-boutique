<?php

namespace Aaromaley\Core\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;
use Webkul\BagistoApi\Services\CartTokenService;
use Webkul\Checkout\Repositories\CartRepository;

/**
 * Hands a headless (storefront) cart over to Bagisto's Razorpay checkout.
 *
 * The storefront keeps the bag behind an API token, while the Razorpay plugin reads the cart from the
 * Laravel session. The storefront's server asks for a one-time code with the cart token (handoff), then
 * sends the shopper's browser to /razorpay/start with that code, which puts the cart in the browser's
 * session and opens the plugin's normal payment page. The token itself never appears in a URL.
 */
class RazorpayBridgeController
{
    private const TTL = 900; // seconds a hand-over code stays valid

    private const PREFIX = 'aaromaley:rzp:';

    /** POST /razorpay/handoff (server to server, Authorization: Bearer <cart token>) → { code } */
    public function handoff(Request $request, CartTokenService $tokens): JsonResponse
    {
        $token = (string) $request->bearerToken();
        $cart = $token !== '' ? $tokens->getCartByToken($token) : null;

        if (! $cart || ! $cart->is_active || ! $cart->items_count) {
            return response()->json(['error' => 'Your bag has expired. Please refresh the page and try again.'], 404);
        }

        if (($cart->payment->method ?? null) !== 'razorpay') {
            return response()->json(['error' => 'Please choose online payment before paying.'], 422);
        }

        $code = Str::random(48);
        Cache::put(self::PREFIX.$code, $cart->id, self::TTL);

        return response()->json(['code' => $code]);
    }

    /** GET /razorpay/start?code=… (shopper's browser) → the Razorpay payment page */
    public function start(Request $request, CartRepository $carts): RedirectResponse
    {
        $code = (string) $request->query('code', '');
        $cartId = $code !== '' ? Cache::pull(self::PREFIX.$code) : null;
        $cart = $cartId ? $carts->find($cartId) : null;

        if (! $cart || ! $cart->is_active) {
            return redirect()->away(self::storefront('/checkout?payment=expired'));
        }

        // Same shape Bagisto's Cart::setCart() stores; Cart::initCart() reads it on the next request.
        $ref = new \stdClass;
        $ref->id = $cart->id;
        session()->put('cart', $ref);

        return redirect()->route('razorpay.payment.redirect');
    }

    /** Absolute URL on the public storefront. */
    public static function storefront(string $path): string
    {
        return rtrim((string) config('app.url'), '/').$path;
    }
}
