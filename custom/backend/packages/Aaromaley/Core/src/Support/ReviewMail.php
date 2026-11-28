<?php

namespace Aaromaley\Core\Support;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

/**
 * "How do you like your order?" email with one-tap star links per piece. Each link opens the storefront's
 * review page (/review/{token}?p={product}&r={stars}); the token is the only thing that identifies the order.
 */
class ReviewMail
{
    /** Create (or reuse) the request row for an order and send the email. Returns the token. */
    public function send(object $order, ?string $to = null): string
    {
        $row = DB::table('aaromaley_review_requests')->where('order_id', $order->id)->first();
        $token = $row->token ?? Str::random(40);
        $to = $to ?: $order->customer_email;

        $html = $this->html($order, $token);
        $first = \Illuminate\Support\Str::title(self::names($order->id)[0]) ?: 'there';

        Mail::html($html, fn ($m) => $m->to($to)->subject("{$first}, how do you like your Aaromaley order #{$order->increment_id}?"));

        if ($row) {
            DB::table('aaromaley_review_requests')->where('id', $row->id)->update(['sent_at' => now(), 'updated_at' => now()]);
        } else {
            DB::table('aaromaley_review_requests')->insert([
                'order_id' => $order->id, 'email' => $to, 'token' => $token, 'reviewed' => json_encode([]),
                'sent_at' => now(), 'created_at' => now(), 'updated_at' => now(),
            ]);
        }

        return $token;
    }

    /** [first, last] name: from the order, or from its billing address for guest orders. */
    public static function names(int $orderId): array
    {
        $o = DB::table('orders')->where('id', $orderId)->first(['customer_first_name', 'customer_last_name']);
        if (trim((string) ($o->customer_first_name ?? '')) !== '') {
            return [trim($o->customer_first_name), trim((string) $o->customer_last_name)];
        }
        $a = DB::table('addresses')->where('order_id', $orderId)->where('address_type', 'order_billing')->first(['first_name', 'last_name']);

        return [trim((string) ($a->first_name ?? '')), trim((string) ($a->last_name ?? ''))];
    }

    /** @return array<int, array{productId:int, name:string, image:?string}> top-level items of an order */
    public static function items(int $orderId): array
    {
        return DB::table('order_items')->where('order_id', $orderId)->whereNull('parent_id')->orderBy('id')->get(['product_id', 'name'])
            ->unique('product_id')->map(function ($i) {
                $path = DB::table('product_images')->where('product_id', $i->product_id)->orderBy('position')->value('path');

                return ['productId' => (int) $i->product_id, 'name' => (string) $i->name, 'image' => $path ? url('storage/'.$path) : null];
            })->values()->all();
    }

    protected function html(object $order, string $token): string
    {
        $site = rtrim(config('app.url'), '/');
        $logo = $site.'/storage/branding/aaromaley-logo.png';
        $first = e(\Illuminate\Support\Str::title(self::names($order->id)[0]) ?: 'there');
        $rows = '';

        foreach (self::items($order->id) as $it) {
            $stars = '';
            for ($n = 1; $n <= 5; $n++) {
                $href = e("{$site}/review/{$token}?p={$it['productId']}&r={$n}");
                $stars .= "<a href=\"{$href}\" style=\"text-decoration:none;font-size:30px;color:#C9A04A;padding:0 3px\" title=\"{$n} star".($n > 1 ? 's' : '')."\">&#9733;</a>";
            }
            $img = $it['image'] ? '<img src="'.e($it['image']).'" width="84" height="105" alt="" style="display:block;border-radius:10px;object-fit:cover">' : '';
            $rows .= '<tr><td style="padding:14px 0;border-top:1px solid #E4DACA;width:96px;vertical-align:top">'.$img.'</td>'
                .'<td style="padding:14px 0 14px 12px;border-top:1px solid #E4DACA;vertical-align:top">'
                .'<div style="font:600 15px/1.4 Georgia,serif;color:#14201C">'.e($it['name']).'</div>'
                .'<div style="font:13px/1.4 Arial,sans-serif;color:#5F665F;margin:4px 0 6px">Tap a star to rate it:</div>'
                .'<div>'.$stars.'</div></td></tr>';
        }

        $cta = e("{$site}/review/{$token}");

        return <<<HTML
<!doctype html><html><body style="margin:0;background:#FAF6EE;padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td style="background:#0B231D;padding:22px;text-align:center"><img src="{$logo}" alt="Aaromaley Boutique" height="64" style="height:64px"></td></tr>
<tr><td style="padding:26px 26px 8px;font:15px/1.6 Arial,sans-serif;color:#14201C">
<p style="margin:0 0 12px">Hi {$first},</p>
<p style="margin:0 0 12px">Your order <b>#{$order->increment_id}</b> reached you a few days ago. We hope you love it! Would you tell us how it is? It takes 10 seconds, and it helps other women choose with confidence.</p>
</td></tr>
<tr><td style="padding:0 26px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">{$rows}</table></td></tr>
<tr><td style="padding:18px 26px 8px;text-align:center"><a href="{$cta}" style="display:inline-block;background:#17483B;color:#F5EDDD;font:600 15px Arial,sans-serif;padding:13px 26px;border-radius:999px;text-decoration:none">Write a review (add photos too)</a></td></tr>
<tr><td style="padding:14px 26px 26px;font:12px/1.6 Arial,sans-serif;color:#5F665F;text-align:center">
Something not right? Reply to this email or WhatsApp us on +91 63801 95879. We'll make it right.<br>
You're getting this one email because you ordered from Aaromaley Boutique.</td></tr>
</table></body></html>
HTML;
    }
}
