<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Admin → Social Posts: product posts to Instagram and the Facebook Page (one click, or a daily queue).
 * aaromaley_social_posts: one row per post (queued, posted, failed...). aaromaley_kv: the module's settings.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('aaromaley_social_posts', function (Blueprint $t) {
            $t->id();
            $t->unsignedInteger('product_id')->nullable()->index();
            $t->string('sku', 64)->nullable()->index();
            // queued (waiting for its time) | publishing | posted | partial (one platform failed) | failed | skipped | cancelled
            $t->string('status', 20)->default('queued')->index();
            // manual (Post now / Schedule) | queue | auto (new product) | imported (found on Instagram)
            $t->string('source', 20)->default('queue');
            $t->text('caption')->nullable();
            $t->json('images')->nullable();     // product image paths, in order
            $t->json('platforms')->nullable();  // ["instagram","facebook"]
            $t->json('price_snapshot')->nullable(); // prices written in the caption, to refresh them at post time
            $t->dateTime('scheduled_at')->nullable()->index();
            $t->dateTime('posted_at')->nullable()->index();
            $t->string('ig_media_id', 64)->nullable();
            $t->string('ig_permalink')->nullable();
            $t->string('ig_type', 30)->nullable(); // CAROUSEL_ALBUM, IMAGE, VIDEO (imported reels)
            $t->string('fb_post_id', 80)->nullable();
            $t->string('fb_permalink')->nullable();
            $t->unsignedInteger('likes')->nullable();
            $t->unsignedInteger('comments')->nullable();
            $t->dateTime('stats_at')->nullable();
            $t->unsignedTinyInteger('attempts')->default(0);
            $t->text('error')->nullable();
            $t->string('created_by', 120)->nullable();
            $t->timestamps();
        });

        if (! Schema::hasTable('aaromaley_kv')) {
            Schema::create('aaromaley_kv', function (Blueprint $t) {
                $t->string('key', 120)->primary();
                $t->json('value')->nullable();
                $t->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('aaromaley_social_posts');
        Schema::dropIfExists('aaromaley_kv');
    }
};
