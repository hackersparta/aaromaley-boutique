{{--
    Aaromaley invoice PDF (overrides shop::customers.account.orders.pdf, used by the admin "Print" button and the
    customer's invoice download). Rendered by dompdf: plain tables and inline-friendly CSS only. Prices include GST.
--}}
@php
    $order = $invoice->order;
    $logo = base_path('packages/Aaromaley/Core/src/Resources/assets/invoice-logo.png');
    $logoData = is_file($logo) ? base64_encode(file_get_contents($logo)) : null;
    $payTitle = core()->getConfigData('sales.payment_methods.'.$order->payment->method.'.title') ?: $order->payment->method;
    $gstin = trim((string) env('AAROMALEY_GSTIN', ''));
    $money = fn ($v) => core()->formatPrice((float) $v, $orderCurrencyCode);
    $addr = function ($a) {
        if (! $a) return '';
        $lines = array_filter([
            $a->company_name ?? null,
            $a->name,
            trim(str_replace(["\r", "\n"], ', ', (string) $a->address)),
            trim($a->city.' '.$a->postcode),
            (\Illuminate\Support\Facades\DB::table('country_states')->where('country_code', $a->country)->where('code', $a->state)->value('default_name') ?: $a->state)
                .', '.($a->country === 'IN' ? 'India' : $a->country),
            $a->phone ? 'Phone: '.$a->phone : null,
        ]);
        return implode('<br>', array_map('e', $lines));
    };
    $shipping = $invoice->shipping_amount_incl_tax ?? $invoice->shipping_amount;
    $subtotal = $invoice->sub_total_incl_tax ?? $invoice->sub_total;
@endphp
<!DOCTYPE html>
<html lang="en">
<head>
<meta http-equiv="Content-Type" content="text/html; charset=utf-8"/>
<style>
    @page { margin: 34px 38px; }
    * { font-family: 'DejaVu Sans', sans-serif; }
    body { color: #14201C; font-size: 10.5px; line-height: 1.45; }
    table { width: 100%; border-collapse: collapse; }
    td, th { vertical-align: top; }
    .muted { color: #6B7570; }
    .gold { color: #97702E; }
    .brand { color: #17483B; }
    .rule { height: 3px; background: #17483B; margin: 14px 0 0; }
    .rule-gold { height: 1px; background: #C9A04A; margin: 2px 0 18px; }
    .title { font-size: 22px; letter-spacing: 3px; color: #17483B; font-weight: bold; text-align: right; }
    .meta td { padding: 1.5px 0; font-size: 10px; }
    .meta td.k { color: #6B7570; text-align: right; padding-right: 10px; }
    .meta td.v { text-align: right; width: 120px; font-weight: bold; }
    .box-h { font-size: 8.5px; letter-spacing: 1.6px; text-transform: uppercase; color: #97702E; font-weight: bold; padding-bottom: 5px; border-bottom: 1px solid #E6DFCF; }
    .box { padding: 6px 0 0; }
    .items th { background: #17483B; color: #F6EEDC; font-size: 9px; letter-spacing: 1px; text-transform: uppercase; padding: 8px 10px; text-align: left; }
    .items td { padding: 10px; border-bottom: 1px solid #ECE6D8; }
    .items .r { text-align: right; }
    .items .c { text-align: center; }
    .sku { font-size: 8.5px; color: #6B7570; }
    .totals td { padding: 5px 10px; }
    .totals .k { color: #6B7570; text-align: right; }
    .totals .v { text-align: right; width: 110px; }
    .grand td { background: #17483B; color: #F6EEDC; font-weight: bold; font-size: 12px; padding: 9px 10px; }
    .note { font-size: 9px; color: #6B7570; }
    .foot { margin-top: 30px; padding-top: 12px; border-top: 1px solid #E6DFCF; text-align: center; font-size: 9px; color: #6B7570; }
    .thanks { font-size: 13px; color: #17483B; text-align: center; margin-top: 26px; }
</style>
</head>
<body>

{{-- Header: logo + business, and the invoice title with numbers and dates --}}
<table>
    <tr>
        <td style="width: 55%;">
            @if ($logoData)
                <img src="data:image/png;base64,{{ $logoData }}" style="height: 74px;"/>
            @else
                <div style="font-size: 20px; letter-spacing: 4px;" class="gold">AAROMALEY BOUTIQUE</div>
            @endif
            <div style="margin-top: 8px; font-size: 9.5px;" class="muted">
                <b class="brand">Aaromaley Boutique</b><br>
                No. 3/85, Valluvar Salai, Ramapuram, Chennai 600089, Tamil Nadu, India<br>
                +91 6380 195879 &nbsp;·&nbsp; support@aaromaleyboutique.com &nbsp;·&nbsp; aaromaleyboutique.com
                @if ($gstin)<br><b class="brand">GSTIN: {{ $gstin }}</b>@endif
            </div>
        </td>
        <td style="width: 45%;">
            <div class="title">INVOICE</div>
            <table class="meta" style="margin-top: 10px;">
                <tr><td class="k">Invoice no.</td><td class="v">#{{ $invoice->increment_id ?? $invoice->id }}</td></tr>
                <tr><td class="k">Invoice date</td><td class="v">{{ core()->formatDate($invoice->created_at, 'd M Y') }}</td></tr>
                <tr><td class="k">Order no.</td><td class="v">#{{ $order->increment_id }}</td></tr>
                <tr><td class="k">Order date</td><td class="v">{{ core()->formatDate($order->created_at, 'd M Y') }}</td></tr>
                <tr><td class="k">Payment</td><td class="v">{{ $payTitle }}</td></tr>
            </table>
        </td>
    </tr>
</table>
<div class="rule"></div>
<div class="rule-gold"></div>

{{-- Billing and shipping --}}
<table>
    <tr>
        <td style="width: 48%;">
            <div class="box-h">Billed to</div>
            <div class="box">{!! $addr($order->billing_address) !!}</div>
        </td>
        <td style="width: 4%;"></td>
        <td style="width: 48%;">
            <div class="box-h">Shipped to</div>
            <div class="box">{!! $addr($order->shipping_address ?? $order->billing_address) !!}
                @if ($order->shipping_title)<br><span class="muted">Delivery: {{ implode(' - ', array_unique(array_map('trim', explode(' - ', $order->shipping_title)))) }}</span>@endif
            </div>
        </td>
    </tr>
</table>

{{-- Items --}}
<table class="items" style="margin-top: 22px;">
    <tr>
        <th style="width: 5%;">#</th>
        <th>Item</th>
        <th class="c" style="width: 9%;">Qty</th>
        <th class="r" style="width: 18%;">Price</th>
        <th class="r" style="width: 18%;">Amount</th>
    </tr>
    @foreach ($invoice->items as $k => $item)
        <tr>
            <td class="muted">{{ $k + 1 }}</td>
            <td><b>{{ $item->name }}</b><br><span class="sku">SKU: {{ $item->sku }}</span></td>
            <td class="c">{{ (int) $item->qty }}</td>
            <td class="r">{{ $money($item->price_incl_tax ?? $item->price) }}</td>
            <td class="r"><b>{{ $money($item->total_incl_tax ?? $item->total) }}</b></td>
        </tr>
    @endforeach
</table>

{{-- Totals --}}
<table style="margin-top: 14px;">
    <tr>
        <td style="width: 52%;" class="note">
            All prices include GST.<br>
            Questions about this order? WhatsApp +91 6380 195879 or email support@aaromaleyboutique.com.<br>
            7-day return or exchange: see aaromaleyboutique.com/refund-policy.
        </td>
        <td style="width: 48%;">
            <table class="totals">
                <tr><td class="k">Subtotal</td><td class="v">{{ $money($subtotal) }}</td></tr>
                <tr><td class="k">Shipping and handling</td><td class="v">{{ (float) $shipping > 0 ? $money($shipping) : 'Free' }}</td></tr>
                @if ((float) $invoice->discount_amount > 0)
                    <tr><td class="k">Discount</td><td class="v">− {{ $money($invoice->discount_amount) }}</td></tr>
                @endif
                <tr class="grand"><td style="text-align: right;">Total paid / payable</td><td style="text-align: right;">{{ $money($invoice->grand_total) }}</td></tr>
                @if ((float) $invoice->tax_amount > 0)
                    <tr><td class="k" style="font-size: 9px;">Includes GST of</td><td class="v" style="font-size: 9px;">{{ $money($invoice->tax_amount) }}</td></tr>
                @endif
            </table>
        </td>
    </tr>
</table>

<div class="thanks">Thank you for shopping with Aaromaley Boutique.</div>
<div class="foot">
    Aaromaley Boutique &nbsp;·&nbsp; Wear elegance. Live grace. &nbsp;·&nbsp; This is a computer-generated invoice and needs no signature.
</div>

</body>
</html>
