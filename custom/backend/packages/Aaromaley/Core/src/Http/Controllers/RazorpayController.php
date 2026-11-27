<?php

namespace Aaromaley\Core\Http\Controllers;

use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\View\View;
use Webkul\Razorpay\Http\Controllers\RazorpayController as BaseRazorpayController;
use Webkul\Sales\Repositories\OrderRepository;

/**
 * Bagisto's Razorpay controller, unchanged in how it verifies and records payments, but sending the
 * shopper back to the storefront instead of Bagisto's own (unused) shop pages.
 */
class RazorpayController extends BaseRazorpayController
{
    public function redirect(): RedirectResponse|View
    {
        $response = parent::redirect();

        // The plugin redirects "back" when it can't open the payment page.
        return $response instanceof RedirectResponse ? $this->toCheckout('failed') : $response;
    }

    public function paymentSuccess(Request $request): RedirectResponse
    {
        $response = parent::paymentSuccess($request);

        if ($response->getTargetUrl() === route('shop.checkout.onepage.success') && ($orderId = session('order_id'))) {
            $order = app(OrderRepository::class)->find($orderId);

            if ($order) {
                return redirect()->away(RazorpayBridgeController::storefront('/api/checkout/done?order='.urlencode((string) $order->increment_id)));
            }
        }

        return $this->toCheckout('failed');
    }

    public function paymentFail(): RedirectResponse
    {
        parent::paymentFail();

        return $this->toCheckout('cancelled');
    }

    private function toCheckout(string $reason): RedirectResponse
    {
        return redirect()->away(RazorpayBridgeController::storefront('/checkout?payment='.$reason));
    }
}
