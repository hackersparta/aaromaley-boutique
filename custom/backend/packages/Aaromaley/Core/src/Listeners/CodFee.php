<?php

namespace Aaromaley\Core\Listeners;

use Illuminate\Support\Facades\DB;

/**
 * Cash-on-delivery fee, charged as part of the delivery charge.
 *
 * Runs after Bagisto's totals ("checkout.cart.collect.totals.after"). The selected flat-rate delivery charge is
 * recomputed from scratch every time: ₹99 (or ₹0 at/above the free-shipping amount) + the COD fee when the
 * cart's payment method is cash on delivery. Bagisto copies this rate into the order, invoice and the courier
 * COD amount, so everything stays consistent. Recomputing from scratch (rather than adding) means running it
 * twice never charges twice, and switching to online payment removes the fee.
 *
 * The ₹22 online-payment discount is NOT here: it is an ordinary Bagisto cart rule (payment method = razorpay).
 */
class CodFee
{
    public function handle($cart): void
    {
        if (! $cart || ! $cart->id) {
            return;
        }

        $rate = $cart->selected_shipping_rate;

        if (! $rate || $rate->carrier !== 'flatrate') {
            return;
        }

        $cfg = config('aaromaley.payment_fees');
        $method = DB::table('cart_payment')->where('cart_id', $cart->id)->value('method');
        $free = (float) $cart->base_sub_total_incl_tax >= (float) $cfg['free_shipping_from'];
        $base = $free ? 0.0 : (float) core()->getConfigData('sales.carriers.flatrate.default_rate');
        $fee = $method === 'cashondelivery' ? (float) $cfg['cod_fee'] : 0.0;
        $new = round($base + $fee, 2);

        $oldPrice = (float) $rate->price;
        $oldDiscount = (float) $rate->discount_amount;

        if (abs($oldPrice - $new) < 0.005 && $oldDiscount == 0.0 && abs((float) $cart->shipping_amount - $new) < 0.005) {
            return; // already right
        }

        $rate->forceFill([
            'price' => $new, 'base_price' => $new, 'price_incl_tax' => $new, 'base_price_incl_tax' => $new,
            'discount_amount' => 0, 'base_discount_amount' => 0,
        ])->save();

        // Grand total held: price + tax - discount for the old charge; swap in the new charge.
        $delta = $new - $oldPrice + $oldDiscount;

        $cart->shipping_amount = $cart->base_shipping_amount = $new;
        $cart->shipping_amount_incl_tax = $cart->base_shipping_amount_incl_tax = $new;
        $cart->discount_amount = round((float) $cart->discount_amount - $oldDiscount, 2);
        $cart->base_discount_amount = round((float) $cart->base_discount_amount - $oldDiscount, 2);
        $cart->grand_total = round((float) $cart->grand_total + $delta, 2);
        $cart->base_grand_total = round((float) $cart->base_grand_total + $delta, 2);
        $cart->save();
    }
}
