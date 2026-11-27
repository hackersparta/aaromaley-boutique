<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Support\Arr;
use Webkul\CartRule\Models\CartRule;
use Webkul\Category\Models\Category;
use Webkul\Core\Repositories\CoreConfigRepository;
use Webkul\Tax\Repositories\TaxCategoryRepository;
use Webkul\Tax\Repositories\TaxRateRepository;

/**
 * Store setup for Aaromaley Boutique (India): admin account, channel, GST, payments,
 * shipping, cart rules and the category tree. Safe to run more than once.
 *
 *   php artisan db:seed --class=Database\\Seeders\\AaromaleyStoreSeeder
 */
class AaromaleyStoreSeeder extends Seeder
{
    public function run(): void
    {
        $this->admin();
        $this->channel();
        $this->configuration();
        $taxCategories = $this->gst();
        $this->cartRules();
        $this->categories();

        $this->command?->info('GST tax categories: '.json_encode($taxCategories));
    }

    /** Replace the installer's default admin (admin@example.com / admin123). */
    protected function admin(): void
    {
        $admin = DB::table('admins')->orderBy('id')->first();

        if (! $admin || $admin->email !== 'admin@example.com') {
            $this->command?->line('Admin already customised, skipping.');

            return;
        }

        $password = Str::password(16, symbols: false);

        DB::table('admins')->where('id', $admin->id)->update([
            'name'       => 'Aaromaley Admin',
            'email'      => 'admin@aaromaley.local',
            'password'   => Hash::make($password),
            'updated_at' => now(),
        ]);

        $this->command?->warn("Admin login: admin@aaromaley.local / {$password}  (shown once — change it after first login)");
    }

    protected function channel(): void
    {
        $channel = DB::table('channels')->where('code', 'default')->first();

        DB::table('channel_translations')->where('channel_id', $channel->id)->update([
            'name'        => 'Aaromaley Boutique',
            'description' => 'Wear Elegance. Live Grace. Handwoven sarees, kurtis, lehengas and bridal wear.',
            'home_seo'    => json_encode([
                'meta_title'       => 'Aaromaley Boutique — Wear Elegance. Live Grace.',
                'meta_description' => 'Handwoven Kanchipuram silks, festive kurtis and bridal lehengas from India’s finest weavers. Free shipping above ₹1,499 and cash on delivery.',
                'meta_keywords'    => 'sarees, kanchipuram silk, lehenga, kurti, bridal wear, boutique, chennai',
            ]),
        ]);
    }

    protected function configuration(): void
    {
        app(CoreConfigRepository::class)->create([
            'channel' => 'default',
            'locale'  => 'en',
            'sales'   => [
                'payment_methods' => [
                    'cashondelivery' => [
                        'active'       => 1,
                        'title'        => 'Cash on delivery',
                        'description'  => 'Pay in cash or UPI when your order arrives.',
                        'instructions' => 'We confirm every COD order on WhatsApp before dispatch.',
                        'sort'         => 2,
                    ],
                    'moneytransfer'       => ['active' => 0],
                    'paypal_standard'     => ['active' => 0],
                    'paypal_smart_button' => ['active' => 0],
                    'stripe'              => ['active' => 0],
                    // Indian gateways bundled with Bagisto 2.4: enable each once its keys are added in
                    // Admin → Configuration → Sales → Payment Methods (Razorpay is the planned default).
                    'razorpay'            => ['active' => 0],
                    'phonepe'             => ['active' => 0],
                    'payu'                => ['active' => 0],
                    'payglocal'           => ['active' => 0],
                ],
                'carriers' => [
                    'flatrate' => [
                        'active'       => 1,
                        'title'        => 'Standard delivery',
                        'description'  => 'Ships in 1–2 days from Chennai, delivered in 3–6 days.',
                        'default_rate' => 99,
                        'type'         => 'per_order',
                    ],
                    'free' => [
                        'active' => 0,
                    ],
                ],
                'shipping' => [
                    'origin' => [
                        'country'    => 'IN',
                        'state'      => 'TN',
                        'city'       => 'Chennai',
                        'zipcode'    => '600004',
                        'store_name' => 'Aaromaley Boutique',
                    ],
                ],
                'taxes' => [
                    'calculation' => [
                        'based_on'        => 'shipping_address',
                        'product_prices'  => 'including_tax',
                        'shipping_prices' => 'including_tax',
                    ],
                    'default_destination_calculation' => [
                        'country' => 'IN',
                        'state'   => 'TN',
                    ],
                ],
            ],
        ]);
    }

    /**
     * GST slabs as Bagisto tax categories (one India-wide rate each; prices are tax-inclusive).
     * Defaults to confirm with your CA: silk/handloom sarees (fabric) 5%, garments up to
     * ₹2,500 5%, garments above ₹2,500 18%, imitation jewellery 3%.
     */
    protected function gst(): array
    {
        $slabs = [
            ['code' => 'gst-5',  'name' => 'GST 5% (sarees, garments up to ₹2,500)', 'rate' => 5],
            ['code' => 'gst-18', 'name' => 'GST 18% (garments above ₹2,500)',          'rate' => 18],
            ['code' => 'gst-3',  'name' => 'GST 3% (imitation jewellery)',             'rate' => 3],
        ];

        $ids = [];

        foreach ($slabs as $slab) {
            $identifier = strtoupper($slab['code']).'-IN';

            $rate = DB::table('tax_rates')->where('identifier', $identifier)->first()
                ?? app(TaxRateRepository::class)->create([
                    'identifier' => $identifier,
                    'is_zip'     => 0,
                    'zip_code'   => '*',
                    'state'      => '*',
                    'country'    => 'IN',
                    'tax_rate'   => $slab['rate'],
                ]);

            $category = DB::table('tax_categories')->where('code', $slab['code'])->first();

            if (! $category) {
                $category = app(TaxCategoryRepository::class)->create([
                    'code'        => $slab['code'],
                    'name'        => $slab['name'],
                    'description' => $slab['name'].'. Applied India-wide; IGST/CGST+SGST split is handled on the invoice.',
                ]);

                $category->tax_rates()->sync([$rate->id]);
            }

            $ids[$slab['code']] = $category->id;
        }

        return $ids;
    }

    protected function cartRules(): void
    {
        $groups = DB::table('customer_groups')->pluck('id')->all();
        $channels = DB::table('channels')->pluck('id')->all();

        if (! DB::table('cart_rules')->where('name', 'Free shipping above ₹1,499')->exists()) {
            $this->makeRule([
                'name'               => 'Free shipping above ₹1,499',
                'description'        => 'Orders of ₹1,499 or more ship free.',
                'status'             => 1,
                'starts_from'        => null,
                'ends_till'          => null,
                'channels'           => $channels,
                'customer_groups'    => $groups,
                'coupon_type'        => 0,
                'use_auto_generation'=> 0,
                'usage_per_customer' => 0,
                'uses_per_coupon'    => 0,
                'condition_type'     => 1,
                'conditions'         => [[
                    'attribute'      => 'cart|base_sub_total_incl_tax', // ₹1,499 as the customer sees it (incl. GST)
                    'operator'       => '>=',
                    'value'          => 1499,
                    'attribute_type' => 'price',
                ]],
                'action_type'        => 'by_percent',
                'discount_amount'    => 0,
                'discount_quantity'  => 0,
                'discount_step'      => 0,
                'apply_to_shipping'  => 0,
                'free_shipping'      => 1,
                'end_other_rules'    => 0,
                'sort_order'         => 10,
            ]);
        }

        // keep the threshold on the GST-inclusive subtotal (earlier versions used the pre-tax subtotal)
        DB::table('cart_rules')->where('name', 'Free shipping above ₹1,499')->update(['conditions' => json_encode([[
            'attribute' => 'cart|base_sub_total_incl_tax', 'operator' => '>=', 'value' => 1499, 'attribute_type' => 'price',
        ]])]);

        if (! DB::table('cart_rule_coupons')->where('code', 'AAROMALEY10')->exists()) {
            $this->makeRule([
                'name'               => 'AAROMALEY10 — 10% off first order',
                'description'        => '10% off for new customers, once per customer.',
                'status'             => 1,
                'starts_from'        => null,
                'ends_till'          => null,
                'channels'           => $channels,
                'customer_groups'    => $groups,
                'coupon_type'        => 1,
                'use_auto_generation'=> 0,
                'coupon_code'        => 'AAROMALEY10',
                'usage_per_customer' => 1,
                'uses_per_coupon'    => 0,
                'condition_type'     => 1,
                'conditions'         => [],
                'action_type'        => 'by_percent',
                'discount_amount'    => 10,
                'discount_quantity'  => 0,
                'discount_step'      => 0,
                'apply_to_shipping'  => 0,
                'free_shipping'      => 0,
                'end_other_rules'    => 0,
                'sort_order'         => 20,
            ]);
        }
    }

    /** Create a cart rule with its channel/group links and optional primary coupon. */
    protected function makeRule(array $data): void
    {
        $rule = CartRule::create(Arr::only($data, (new CartRule)->getFillable()));

        $rule->channels()->sync($data['channels']);
        $rule->customer_groups()->sync($data['customer_groups']);

        if (! empty($data['coupon_code'])) {
            DB::table('cart_rule_coupons')->insert([
                'cart_rule_id'       => $rule->id,
                'code'               => $data['coupon_code'],
                'usage_limit'        => $data['uses_per_coupon'] ?? 0,
                'usage_per_customer' => $data['usage_per_customer'] ?? 0,
                'times_used'         => 0,
                'type'               => 0,
                'is_primary'         => 1,
                'expired_at'         => null,
                'created_at'         => now(),
                'updated_at'         => now(),
            ]);
        }
    }

    protected function categories(): void
    {
        $root = DB::table('categories')->whereNull('parent_id')->orderBy('id')->value('id');
        $filterable = DB::table('attributes')->whereIn('code', ['price', 'color', 'size'])->pluck('id')->all();

        $tree = [
            ['sarees',    'Sarees',          'Kanchipuram, Banarasi, Paithani, organza and handloom cotton sarees.'],
            ['lehengas',  'Lehengas',        'Festive and bridal lehengas with hand-done mirror, zari and gota work.'],
            ['kurtis',    'Kurtis & Sets',   'Chanderi, cotton and silk kurti sets for every day and every festival.'],
            ['co-ords',   'Co-ords',         'Easy linen and cotton co-ord sets.'],
            ['jewellery', 'Jewellery',       'Temple jewellery, jhumkas and polki to complete the look.'],
            ['bridal',    'Bridal Edit',     'Kanjivarams, lehengas and trousseau pieces chosen with a stylist.'],
        ];

        foreach ($tree as $i => [$slug, $name, $description]) {
            if (DB::table('category_translations')->where('slug', $slug)->exists()) {
                continue;
            }

            $translations = [];

            foreach (DB::table('locales')->get() as $locale) {
                $translations[$locale->code] = [
                    'name'             => $name,
                    'slug'             => $slug,
                    'description'      => '<p>'.$description.'</p>',
                    'meta_title'       => $name.' — Aaromaley Boutique',
                    'meta_description' => $description,
                    'meta_keywords'    => strtolower($name),
                    'locale_id'        => $locale->id,
                ];
            }

            $category = Category::create([
                'status'       => 1,
                'position'     => $i + 1,
                'display_mode' => 'products_and_description',
                'parent_id'    => $root,
            ] + $translations);

            $category->filterableAttributes()->sync($filterable);
        }
    }
}
