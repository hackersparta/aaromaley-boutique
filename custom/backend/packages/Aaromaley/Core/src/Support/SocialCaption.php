<?php

namespace Aaromaley\Core\Support;

use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Product data and ready-made captions for Admin → Social Posts. Only facts from the product itself are
 * used (no invented claims); the owner can edit every caption before it goes out.
 */
class SocialCaption
{
    public const SITE = 'aaromaleyboutique.com';

    /** Fabric words -> one extra hashtag (first match wins). */
    protected const FABRIC_TAGS = [
        'kanchi'     => '#KanchiCotton',
        'narayanpet' => '#NarayanpetCotton',
        'banarasi'   => '#BanarasiSaree',
        'katan'      => '#BanarasiSaree',
        'tissue'     => '#TissueSilk',
        'silk cotton'=> '#SilkCotton',
        'modal'      => '#ModalSilk',
        'ajrakh'     => '#AjrakhPrint',
        'organza'    => '#OrganzaSaree',
        'linen'      => '#LinenSaree',
        'chiffon'    => '#ChiffonSaree',
        'georgette'  => '#GeorgetteSaree',
        'cotton'     => '#CottonSaree',
        'silk'       => '#SilkSaree',
    ];

    /**
     * Every enabled product (newest first), with what the module needs.
     *
     * @return Collection<int, object>
     */
    public static function products(?array $ids = null): Collection
    {
        $q = DB::table('product_flat as f')
            ->where('f.locale', 'en')->where('f.channel', 'default')
            ->where('f.status', 1)->where('f.visible_individually', 1)->whereNull('f.parent_id');
        if ($ids !== null) {
            $q->whereIn('f.product_id', $ids);
        }
        $rows = $q->orderByDesc('f.product_id')
            ->get(['f.product_id', 'f.sku', 'f.name', 'f.url_key', 'f.short_description', 'f.description', 'f.price', 'f.special_price', 'f.created_at']);

        $pids = $rows->pluck('product_id');
        $attr = DB::table('product_attribute_values as v')->join('attributes as a', 'a.id', '=', 'v.attribute_id')
            ->whereIn('v.product_id', $pids)->whereIn('a.code', ['fabric'])
            ->get(['v.product_id', 'a.code', 'v.text_value'])->groupBy('product_id');
        $images = DB::table('product_images')->whereIn('product_id', $pids)->orderBy('position')->orderBy('id')
            ->get(['product_id', 'path'])->groupBy('product_id');
        $stock = DB::table('product_inventories')->whereIn('product_id', $pids)->groupBy('product_id')
            ->pluck(DB::raw('SUM(qty)'), 'product_id');
        $cats = DB::table('product_categories as pc')->join('category_translations as t', 't.category_id', '=', 'pc.category_id')
            ->whereIn('pc.product_id', $pids)->where('t.locale', 'en')->get(['pc.product_id', 't.name'])->groupBy('product_id');

        return $rows->map(function ($p) use ($attr, $images, $stock, $cats) {
            $a = collect($attr[$p->product_id] ?? [])->pluck('text_value', 'code');
            $p->fabric = trim((string) ($a['fabric'] ?? ''));
            $p->images = collect($images[$p->product_id] ?? [])->pluck('path')->values()->all();
            $p->stock = (int) ($stock[$p->product_id] ?? 0);
            $p->categories = collect($cats[$p->product_id] ?? [])->pluck('name')->unique()->values()->all();
            $p->selling = self::selling($p);
            $p->mrp = (float) $p->price;

            return $p;
        });
    }

    public static function product(int $id): ?object
    {
        return self::products([$id])->first();
    }

    /** What the customer pays: the special price when it's lower, otherwise the price. */
    public static function selling(object $p): float
    {
        $price = (float) $p->price;
        $special = (float) $p->special_price;

        return $special > 0 && $special < $price ? $special : $price;
    }

    public static function inr(float $n): string
    {
        // Indian grouping: 1,499 / 12,499 / 1,24,999
        $n = (int) round($n);
        $s = (string) $n;
        if (strlen($s) <= 3) {
            return '₹'.$s;
        }
        $last3 = substr($s, -3);
        $rest = substr($s, 0, -3);
        $rest = preg_replace('/\B(?=(\d{2})+(?!\d))/', ',', $rest);

        return '₹'.$rest.','.$last3;
    }

    /** "₹1,499 (MRP ₹2,141) | Free shipping | 7-day return or exchange" */
    public static function priceLine(object $p, ?array $settings = null): string
    {
        $s = $settings ?? SocialSettings::all();
        $free = (float) config('aaromaley.payment_fees.free_shipping_from', 1499);
        $parts = [self::inr($p->selling).($p->mrp > $p->selling ? ' (MRP '.self::inr($p->mrp).')' : '')];
        $parts[] = $p->selling >= $free ? 'Free shipping' : 'Free shipping above '.self::inr($free);
        if (trim((string) $s['return_text']) !== '') {
            $parts[] = trim($s['return_text']);
        }

        return implode(' | ', $parts);
    }

    public static function hashtags(object $p, ?array $settings = null): string
    {
        $s = $settings ?? SocialSettings::all();
        $tags = preg_split('/\s+/', trim((string) $s['hashtags'])) ?: [];
        if ($s['fabric_hashtag']) {
            $hay = strtolower($p->fabric.' '.$p->name);
            foreach (self::FABRIC_TAGS as $word => $tag) {
                if (str_contains($hay, $word)) {
                    $tags[] = $tag;
                    break;
                }
            }
            if (in_array('Bridal', $p->categories ?? [], true)) {
                $tags[] = '#BridalSaree';
            }
        }
        $seen = [];
        $out = [];
        foreach ($tags as $t) {
            $t = trim($t);
            if ($t === '') {
                continue;
            }
            $t = str_starts_with($t, '#') ? $t : '#'.$t;
            if (! isset($seen[strtolower($t)])) {
                $seen[strtolower($t)] = true;
                $out[] = $t;
            }
        }

        return implode(' ', $out);
    }

    /** The caption for a product, from the template in Settings. */
    public static function build(object $p, ?array $settings = null): string
    {
        $s = $settings ?? SocialSettings::all();
        $description = self::plain($p->short_description) ?: self::firstParagraph($p->description) ?: $p->name;
        $perfect = self::perfectFor($p->description);

        $text = strtr($s['template'] ?: SocialSettings::DEFAULT_TEMPLATE, [
            '{description}' => $description,
            '{name}'        => $p->name,
            '{fabric}'      => $p->fabric,
            '{perfect_for}' => $perfect,
            '{price}'       => self::inr($p->selling),
            '{mrp}'         => self::inr($p->mrp),
            '{price_line}'  => self::priceLine($p, $s),
            '{code}'        => $p->sku,
            '{link}'        => self::SITE.'/product/'.$p->url_key,
            '{hashtags}'    => self::hashtags($p, $s),
        ]);

        // Drop empty lines left by empty fields (e.g. no "Perfect for"), keep single blank lines between blocks.
        $text = preg_replace("/[ \t]+\n/", "\n", $text);
        $text = preg_replace("/\n{3,}/", "\n\n", $text);

        return trim($text);
    }

    /** Prices in the caption right now, so they can be refreshed if the price changes before posting. */
    public static function snapshot(object $p): array
    {
        return ['selling' => self::inr($p->selling), 'mrp' => self::inr($p->mrp)];
    }

    /** Swap old prices in a caption for the current ones (owner's own wording is kept). */
    public static function refreshPrices(string $caption, ?array $snapshot, object $p): string
    {
        if (! $snapshot) {
            return $caption;
        }
        $now = self::snapshot($p);
        $map = [];
        if (($snapshot['mrp'] ?? null) && $snapshot['mrp'] !== $now['mrp']) {
            $map['MRP '.$snapshot['mrp']] = 'MRP '.$now['mrp'];
        }
        if (($snapshot['selling'] ?? null) && $snapshot['selling'] !== $now['selling']) {
            $map[$snapshot['selling']] = $now['selling'];
        }
        if (! $map) {
            return $caption;
        }
        // MRP first (longer), then the selling price wherever it stands on its own.
        $caption = strtr($caption, array_filter($map, fn ($k) => str_starts_with($k, 'MRP '), ARRAY_FILTER_USE_KEY));
        foreach ($map as $old => $new) {
            if (! str_starts_with($old, 'MRP ')) {
                $caption = preg_replace('/(?<!MRP )(?<!above )'.preg_quote($old, '/').'(?![\d,])/u', $new, $caption);
            }
        }

        return $caption;
    }

    public static function perfectFor(?string $html): string
    {
        $text = self::plain($html);
        if (preg_match('/Perfect for:?\s*(.+?)(?:\n|$)/iu', $text, $m)) {
            $line = rtrim(trim($m[1]), '.');

            return $line !== '' ? 'Perfect for '.$line.'.' : '';
        }

        return '';
    }

    public static function firstParagraph(?string $html): string
    {
        if (preg_match('/<p[^>]*>(.*?)<\/p>/is', (string) $html, $m)) {
            return self::plain($m[1]);
        }

        return '';
    }

    public static function plain(?string $html): string
    {
        $text = html_entity_decode(strip_tags(str_replace(['</p>', '</li>', '<br>', '<br/>', '<br />'], ["\n", "\n", "\n", "\n", "\n"], (string) $html)), ENT_QUOTES | ENT_HTML5, 'UTF-8');

        return trim(preg_replace("/[ \t]+/", ' ', preg_replace("/\n{2,}/", "\n", $text)));
    }

    /** Product ids per normalised SKU (AARS020 => 58), for reading codes out of captions. */
    public static function skuMap(): array
    {
        return DB::table('products')->pluck('id', 'sku')
            ->mapWithKeys(fn ($id, $sku) => [strtoupper(preg_replace('/[^A-Za-z0-9]/', '', $sku)) => $id])->all();
    }

    /** Product ids whose SKU appears in a caption. */
    public static function productsIn(string $caption, array $skus): array
    {
        preg_match_all('/[A-Za-z0-9][A-Za-z0-9_-]*/', $caption, $m);
        $ids = [];
        foreach ($m[0] as $word) {
            $k = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', $word));
            if (isset($skus[$k]) && ! in_array($skus[$k], $ids, true)) {
                $ids[] = $skus[$k];
            }
        }

        return $ids;
    }
}
