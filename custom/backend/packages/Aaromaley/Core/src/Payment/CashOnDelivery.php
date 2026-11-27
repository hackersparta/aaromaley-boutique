<?php

namespace Aaromaley\Core\Payment;

use Webkul\BagistoApi\Facades\CartTokenFacade;
use Webkul\BagistoApi\Facades\TokenHeaderFacade;
use Webkul\Checkout\Facades\Cart;
use Webkul\Payment\Payment\CashOnDelivery as BaseCashOnDelivery;

/**
 * Cash on Delivery that also works for headless (API) checkouts.
 *
 * Bagisto's COD only shows when the Cart service already holds a cart, which is true for the
 * Blade storefront (session) but not for bagisto-api requests, where the cart comes from the
 * Bearer cart token. Resolve it from the token when needed.
 */
class CashOnDelivery extends BaseCashOnDelivery
{
    /**
     * Bagisto's order emails read this note two ways: $details['title'] (order, invoice, cancel, refund)
     * and $details->title (shipped, stock-location). The base class returns a plain array, which crashes
     * the second kind. ArrayObject with ARRAY_AS_PROPS serves both.
     */
    public function getAdditionalDetails()
    {
        $instructions = $this->getConfigData('instructions');

        if (empty($instructions)) {
            return [];
        }

        return new \ArrayObject([
            'title' => trans('admin::app.configuration.index.sales.payment-methods.instructions'),
            'value' => $instructions,
        ], \ArrayObject::ARRAY_AS_PROPS);
    }

    public function isAvailable()
    {
        if (! $this->cart && ! Cart::getCart()) {
            $token = TokenHeaderFacade::getAuthorizationBearerToken(request());

            if ($token && ($cart = CartTokenFacade::getCartByToken($token))) {
                Cart::setCart($cart);
            }
        }

        $cart = $this->cart ?? Cart::getCart();
        $max = (int) config('aaromaley.cod_max_amount', 0);

        // No COD on large orders (fake orders and returned parcels cost the most there).
        if ($max > 0 && $cart && (float) $cart->base_grand_total > $max) {
            return false;
        }

        return parent::isAvailable();
    }
}
