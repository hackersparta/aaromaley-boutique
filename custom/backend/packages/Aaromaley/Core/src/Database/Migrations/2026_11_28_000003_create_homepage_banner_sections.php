<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/*
 * Homepage banners for the storefront: two Bagisto "Image Carousel" sections, edited in
 * Admin → Settings → Themes. Banner 1 desktop goes with banner 1 phone, and so on.
 * They start switched off and empty; the storefront keeps its old hero until images are published.
 */
return new class extends Migration
{
    private const SECTIONS = [
        ['Homepage banners - desktop (1920x735)', 30],
        ['Homepage banners - phone (1080x1350)', 31],
    ];

    public function up(): void
    {
        $channel = DB::table('channels')->min('id');

        foreach (self::SECTIONS as [$name, $sort]) {
            if (DB::table('theme_sections')->where('type', 'image_carousel')->where('name', $name)->exists()) {
                continue;
            }
            $id = DB::table('theme_sections')->insertGetId([
                'theme_code' => 'default', 'type' => 'image_carousel', 'name' => $name,
                'sort_order' => $sort, 'status' => 0, 'channel_id' => $channel,
                'created_at' => now(), 'updated_at' => now(),
            ]);
            DB::table('theme_section_translations')->insert([
                'section_id' => $id, 'locale' => 'en', 'options' => json_encode(['images' => []]),
            ]);
        }
    }

    public function down(): void
    {
        $ids = DB::table('theme_sections')->whereIn('name', array_column(self::SECTIONS, 0))->pluck('id');
        DB::table('theme_section_translations')->whereIn('section_id', $ids)->delete();
        DB::table('theme_sections')->whereIn('id', $ids)->delete();
    }
};
