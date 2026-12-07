<?php

namespace Aaromaley\Core\Http\Controllers;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\Response;

/**
 * GET /api/aaromaley/meta-feed.csv
 *
 * Product catalogue for Meta Commerce Manager (Instagram/Facebook Shop, product tags, dynamic ads).
 * Commerce Manager fetches it on a schedule. One row per enabled, visible product; id = SKU, which
 * matches the content_ids the pixel and Conversions API send. Photos are served as JPEG copies
 * (storage/app/public/feed/) because Meta's catalogue doesn't take WebP reliably. Rebuilt at most hourly.
 */
class FeedController
{
    private const SITE = 'https://aaromaleyboutique.com';

    private const COLUMNS = ['id', 'title', 'description', 'availability', 'condition', 'price', 'sale_price', 'link',
        'image_link', 'additional_image_link', 'brand', 'google_product_category', 'product_type', 'color', 'material',
        'custom_label_0', 'custom_label_1'];

    public function meta(): Response
    {
        $csv = Cache::remember('aar_meta_feed_csv', now()->addHour(), fn () => $this->build());

        return response($csv, 200, [
            'Content-Type'  => 'text/csv; charset=UTF-8',
            'Cache-Control' => 'public, max-age=900',
        ]);
    }

    private function build(): string
    {
        $products = DB::table('product_flat as f')
            ->where('f.locale', 'en')->where('f.channel', 'default')
            ->where('f.status', 1)->where('f.visible_individually', 1)->whereNull('f.parent_id')
            ->orderBy('f.sku')
            ->get(['f.product_id', 'f.sku', 'f.name', 'f.url_key', 'f.short_description', 'f.description', 'f.price', 'f.special_price']);

        $ids = $products->pluck('product_id');
        $attr = DB::table('product_attribute_values as v')->join('attributes as a', 'a.id', '=', 'v.attribute_id')
            ->whereIn('v.product_id', $ids)->whereIn('a.code', ['fabric', 'colour_family', 'occasion'])
            ->get(['v.product_id', 'a.code', 'v.text_value'])
            ->groupBy('product_id');
        $cats = DB::table('product_categories as pc')->join('category_translations as t', 't.category_id', '=', 'pc.category_id')
            ->whereIn('pc.product_id', $ids)->where('t.locale', 'en')
            ->get(['pc.product_id', 't.name'])->groupBy('product_id');
        $images = DB::table('product_images')->whereIn('product_id', $ids)->orderBy('position')
            ->get(['product_id', 'path'])->groupBy('product_id');

        $out = fopen('php://temp', 'r+');
        fputcsv($out, self::COLUMNS);

        foreach ($products as $p) {
            $a = collect($attr[$p->product_id] ?? [])->pluck('text_value', 'code');
            $photos = collect($images[$p->product_id] ?? [])->pluck('path')->map(fn ($path) => $this->jpeg($path))->filter()->values();
            if ($photos->isEmpty()) {
                continue; // Meta rejects items without an image
            }
            $price = (float) $p->price;
            $sale = (float) $p->special_price;
            $categories = collect($cats[$p->product_id] ?? [])->pluck('name')->unique()->values();
            $desc = $this->plain($p->description ?: $p->short_description) ?: $p->name;

            fputcsv($out, [
                $p->sku,
                mb_substr($p->name, 0, 200),
                mb_substr($desc, 0, 9999),
                'in stock', // back orders are on: every piece can be ordered (we restock from the supplier)
                'new',
                number_format($price, 2, '.', '').' INR',
                $sale > 0 && $sale < $price ? number_format($sale, 2, '.', '').' INR' : '',
                self::SITE.'/product/'.$p->url_key,
                $photos->first(),
                $photos->slice(1, 20)->implode(','),
                'Aaromaley Boutique',
                'Apparel & Accessories > Clothing > Traditional & Ceremonial Clothing > Saris & Lehengas',
                $categories->implode(' > '),
                (string) ($a['colour_family'] ?? ''),
                (string) ($a['fabric'] ?? ''),
                (string) ($a['occasion'] ?? ''),
                $categories->contains('Bridal') ? 'bridal' : '',
            ]);
        }

        rewind($out);
        $csv = stream_get_contents($out);
        fclose($out);

        return $csv;
    }

    /** Public JPEG copy of a product photo (made once, kept in storage/app/public/feed/). */
    private function jpeg(string $path): ?string
    {
        $disk = Storage::disk('public');
        $target = 'feed/'.pathinfo($path, PATHINFO_FILENAME).'.jpg';
        if (! $disk->exists($target)) {
            if (! $disk->exists($path)) {
                return null;
            }
            $src = $disk->path($path);
            $img = match (strtolower(pathinfo($path, PATHINFO_EXTENSION))) {
                'webp' => @imagecreatefromwebp($src),
                'png' => @imagecreatefrompng($src),
                'jpg', 'jpeg' => @imagecreatefromjpeg($src),
                default => false,
            };
            if (! $img) {
                return null;
            }
            // Flatten any transparency onto white.
            $w = imagesx($img);
            $h = imagesy($img);
            $canvas = imagecreatetruecolor($w, $h);
            imagefill($canvas, 0, 0, imagecolorallocate($canvas, 255, 255, 255));
            imagecopy($canvas, $img, 0, 0, 0, 0, $w, $h);
            $disk->makeDirectory('feed');
            imagejpeg($canvas, $disk->path($target), 88);
            imagedestroy($img);
            imagedestroy($canvas);
        }

        return self::SITE.'/storage/'.$target;
    }

    private function plain(?string $html): string
    {
        $text = html_entity_decode(strip_tags(str_replace(['</p>', '</li>', '<br>', '<br/>', '<br />'], ["\n", "\n", "\n", "\n", "\n"], (string) $html)), ENT_QUOTES | ENT_HTML5, 'UTF-8');

        return trim(preg_replace("/[ \t]+/", ' ', preg_replace("/\n{2,}/", "\n", $text)));
    }
}
