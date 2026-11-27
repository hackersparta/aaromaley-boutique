<?php

namespace Database\Seeders;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Seeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Str;
use Webkul\Product\Repositories\ProductRepository;

/**
 * Aaromaley sample catalog from database/seeders/data/catalog.json:
 * products, the `fabric` / `occasion` / `colour_family` attributes, stock, images and reviews.
 * Creates missing products and refreshes existing ones. Safe to re-run.
 *
 *   php artisan db:seed --class=Database\\Seeders\\AaromaleyCatalogSeeder
 *
 * Images for products without any: seed-photos/{SKU}-{n}.jpg (openly licensed samples from Wikimedia
 * Commons, see scripts/fetch-sample-photos.mjs) or else seed-images/{SKU}-v{0,3,1}.png (rendered artwork).
 * Replace both with your own photos in the admin.
 */
class AaromaleyCatalogSeeder extends Seeder
{
    protected const ATTRIBUTES = [
        'fabric'        => 'Fabric',
        'occasion'      => 'Occasion',
        'colour_family' => 'Colour family',
    ];

    public function run(): void
    {
        // `db:seed` unguards models; Bagisto's repositories rely on $fillable, so re-enable it.
        Model::reguard();

        $data = json_decode(file_get_contents(__DIR__.'/data/catalog.json'), true, flags: JSON_THROW_ON_ERROR);
        $repo = app(ProductRepository::class);

        $this->removeIncompleteProducts($repo);
        $this->ensureAttributes();
        $this->forgetCostPrices();

        $family = DB::table('attribute_families')->where('code', 'default')->value('id') ?? 1;
        $channel = DB::table('channels')->where('code', 'default')->value('id');
        $source = DB::table('inventory_sources')->orderBy('id')->value('id');
        $tax = DB::table('tax_categories')->pluck('id', 'code');
        $cats = DB::table('category_translations')->where('locale', 'en')->pluck('category_id', 'slug');
        [$created, $updated, $reviews] = [0, 0, 0];

        foreach ($data['products'] as $p) {
            $existing = DB::table('products')->where('sku', $p['sku'])->value('id');

            if ($existing) {
                $product = $repo->find($existing);
                $updated++;
            } else {
                $product = $repo->create(['type' => 'simple', 'attribute_family_id' => $family, 'sku' => $p['sku']]);
                Event::dispatch('catalog.product.create.after', $product);
                $created++;
            }

            $isSaree = $p['cat'] === 'sarees';
            $taxCode = match (true) {
                $p['cat'] === 'jewellery'         => 'gst-3',
                $isSaree || $p['price'] <= 2500   => 'gst-5',
                default                           => 'gst-18',
            };

            // Bagisto deletes any image not listed in `images.files`, so list the ones a product already has
            // (photos uploaded in the admin stay) and only add the rendered artwork when there are none.
            $imageIds = DB::table('product_images')->where('product_id', $product->id)->orderBy('position')->pluck('id')->all();

            $product = $repo->update([
                'channel'              => 'default',
                'locale'               => 'en',
                'sku'                  => $p['sku'],
                'product_number'       => $p['sku'],
                'name'                 => $p['name'],
                'url_key'              => Str::slug($p['name']),
                'tax_category_id'      => $tax[$taxCode] ?? null,
                'new'                  => empty($p['new']) ? 0 : 1,
                'featured'             => empty($p['featured']) ? 0 : 1,
                'visible_individually' => 1,
                'status'               => 1,
                'guest_checkout'       => 1,
                'manage_stock'         => 1,
                'fabric'               => $p['fabric'],
                'occasion'             => implode(', ', $p['occasions']),
                'colour_family'        => $p['colour'],
                'short_description'    => '<p>'.e($p['note']).'</p>',
                'description'          => $this->description($p, $isSaree),
                'meta_title'           => $p['name'].' | Aaromaley Boutique',
                'meta_description'     => $p['note'],
                'meta_keywords'        => strtolower($p['fabric'].', '.$p['cat'].', '.implode(', ', $p['occasions']).', aaromaley'),
                'price'                => $p['mrp'] ?: $p['price'],
                'special_price'        => $p['mrp'] ? $p['price'] : null,
                'weight'               => ['sarees' => 0.8, 'lehengas' => 2.5, 'kurtis' => 0.5, 'co-ords' => 0.6, 'jewellery' => 0.15][$p['cat']],
                'channels'             => [$channel],
                'categories'           => array_values(array_filter([$cats[$p['cat']] ?? null, ! empty($p['bridal']) ? ($cats['bridal'] ?? null) : null])),
                'inventories'          => [$source => $p['stock']],
                'images'               => ['files' => $imageIds ? array_combine($imageIds, $imageIds) : $this->images($p['sku'])],
            ], $product->id);

            Event::dispatch('catalog.product.update.after', $product);

            $reviews += $this->reviews($product->id, $p, $data);
        }

        $this->command?->info("Catalog: {$created} created, {$updated} refreshed, {$reviews} reviews added.");

        Model::unguard();
    }

    /** Text attributes on the default family (General group) so they're editable in the admin. */
    protected function ensureAttributes(): void
    {
        $group = DB::table('attribute_groups')->where('attribute_family_id', 1)->where('code', 'general')->value('id');
        $position = (int) DB::table('attributes')->max('position');

        foreach (self::ATTRIBUTES as $code => $label) {
            $id = DB::table('attributes')->where('code', $code)->value('id');

            if (! $id) {
                $id = DB::table('attributes')->insertGetId([
                    'code' => $code, 'admin_name' => $label, 'type' => 'text', 'position' => ++$position,
                    'is_required' => 0, 'is_unique' => 0, 'is_filterable' => 0, 'is_comparable' => 1, 'is_configurable' => 0,
                    'is_user_defined' => 1, 'is_visible_on_front' => 1, 'value_per_locale' => 0, 'value_per_channel' => 0,
                    'enable_wysiwyg' => 0, 'created_at' => now(), 'updated_at' => now(),
                ]);

                foreach (DB::table('locales')->pluck('code') as $locale) {
                    DB::table('attribute_translations')->insert(['attribute_id' => $id, 'locale' => $locale, 'name' => $label]);
                }
            }

            if ($group && ! DB::table('attribute_group_mappings')->where('attribute_id', $id)->exists()) {
                DB::table('attribute_group_mappings')->insert(['attribute_id' => $id, 'attribute_group_id' => $group, 'position' => $position]);
            }
        }
    }

    /**
     * The storefront API publishes every attribute value, including `cost`. Keep purchase prices
     * in accounting, not on products.
     */
    protected function forgetCostPrices(): void
    {
        $cost = DB::table('attributes')->where('code', 'cost')->value('id');

        if ($cost) {
            DB::table('product_attribute_values')->where('attribute_id', $cost)->delete();
        }
    }

    protected function removeIncompleteProducts(ProductRepository $repo): void
    {
        $named = DB::table('product_flat')->whereNotNull('name')->pluck('product_id');
        DB::table('products')->where('sku', 'like', 'AAR-%')->whereNotIn('id', $named)->pluck('id')
            ->each(fn ($id) => $repo->delete($id));
    }

    /** 2–5 approved reviews per product, spread over the launch weeks. */
    protected function reviews(int $productId, array $p, array $data): int
    {
        if (DB::table('product_reviews')->where('product_id', $productId)->exists()) {
            return 0;
        }

        $pool = $data['reviews'][$p['cat']] ?? $data['reviews']['sarees'];
        $seed = crc32($p['sku']);
        $count = 2 + $seed % 4;
        $ratings = [5, 5, 4, 5, 4, 5, 4];  // the review texts are all positive

        for ($i = 0; $i < $count; $i++) {
            [$title, $comment] = $pool[($seed + $i) % count($pool)];
            $at = now()->subDays(($seed + $i * 3) % 12)->subHours(($seed >> 3) % 20);

            DB::table('product_reviews')->insert([
                'product_id' => $productId,
                'customer_id' => null,
                'name'       => $data['reviewers'][($seed + $i * 5) % count($data['reviewers'])],
                'title'      => $title,
                'comment'    => $comment,
                'rating'     => $ratings[($seed + $i) % count($ratings)],
                'status'     => 'approved',
                'created_at' => $at,
                'updated_at' => $at,
            ]);
        }

        return $count;
    }

    /** Downloaded sample photos (seed-photos/, see scripts/fetch-sample-photos.mjs) when present, else the rendered artwork. */
    protected function images(string $sku): array
    {
        $photos = glob(base_path("seed-photos/{$sku}-[0-9].*")) ?: [];
        $paths = $photos ?: array_map(fn ($view) => base_path("seed-images/{$sku}-v{$view}.png"), [0, 3, 1]);
        $files = [];

        foreach ($paths as $path) {
            if (is_file($path)) {
                $tmp = tempnam(sys_get_temp_dir(), 'aar').'.'.pathinfo($path, PATHINFO_EXTENSION);
                copy($path, $tmp);
                $files[] = new UploadedFile($tmp, basename($path), mime_content_type($path), null, true);
            }
        }

        return $files;
    }

    protected function description(array $p, bool $isSaree): string
    {
        $rows = ['Fabric' => $p['fabric'], 'Occasion' => implode(', ', $p['occasions'])];

        if ($isSaree) {
            $rows['Length'] = '5.5 m saree + 0.8 m unstitched blouse piece';
        }

        $rows['Care'] = $p['cat'] === 'jewellery'
            ? 'Keep away from water and perfume; store in the pouch provided.'
            : 'Dry clean for the first three washes. Store wrapped in muslin.';
        $rows['Ships'] = 'In 1–2 days from Chennai, with a 7-day exchange';

        $html = '<p>'.e($p['note']).'</p><ul>';

        foreach ($rows as $k => $v) {
            $html .= '<li><strong>'.e($k).':</strong> '.e($v).'</li>';
        }

        return $html.'</ul>';
    }
}
