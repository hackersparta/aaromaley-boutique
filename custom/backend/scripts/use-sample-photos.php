<?php
// Replaces each sample product's images with the photos in seed-photos/ (see fetch-sample-photos.mjs and
// upgrade-sample-photos.mjs), stored as high-quality WebP:
//   php scripts/use-sample-photos.php
// Only touches AAR-* products that have downloaded photos; the previous images are deleted.
// Bagisto re-encodes uploads to WebP at its default quality (75), which visibly softens fabric detail,
// so each stored file is re-encoded from the original photo at QUALITY, capped at MAX_WIDTH pixels.
require __DIR__.'/../vendor/autoload.php';
$app = require __DIR__.'/../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Storage;
use Webkul\Product\Repositories\ProductImageRepository;
use Webkul\Product\Repositories\ProductRepository;

const QUALITY = 88;
const MAX_WIDTH = 1800;

$dir = base_path('seed-photos');
$credits = json_decode(@file_get_contents("{$dir}/credits.json") ?: '{}', true);
$products = app(ProductRepository::class);
$images = app(ProductImageRepository::class);
$done = 0;

foreach ($credits as $sku => $photos) {
    $id = DB::table('products')->where('sku', $sku)->value('id');

    if (! $id || ! $photos) {
        continue;
    }

    $files = [];
    $sources = [];

    foreach ($photos as $photo) {
        $path = "{$dir}/{$photo['file']}";

        if (is_file($path)) {
            $tmp = tempnam(sys_get_temp_dir(), 'aar').'.'.pathinfo($path, PATHINFO_EXTENSION);
            copy($path, $tmp);
            $files[] = new UploadedFile($tmp, $photo['file'], mime_content_type($path), null, true);
            $sources[] = $path;
        }
    }

    if (! $files) {
        continue;
    }

    $product = $products->find($id);
    // Listing only new files makes Bagisto delete the old images.
    $images->upload(['images' => ['files' => $files]], $product, 'images');

    // Re-encode what Bagisto stored, from the original photo, at high quality (same order as uploaded).
    $stored = DB::table('product_images')->where('product_id', $id)->orderBy('position')->pluck('path')->all();
    foreach ($stored as $i => $storedPath) {
        if (! isset($sources[$i])) {
            continue;
        }
        $image = image_manager()->read($sources[$i]);
        if ($image->width() > MAX_WIDTH) {
            $image->scale(width: MAX_WIDTH);
        }
        Storage::put($storedPath, (string) $image->toWebp(QUALITY));
    }

    Event::dispatch('catalog.product.update.after', $product);
    $done++;
}

echo "Photos applied to {$done} products (WebP quality ".QUALITY.', up to '.MAX_WIDTH."px wide).\n";
