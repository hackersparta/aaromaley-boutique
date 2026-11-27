<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Instagram reels copied to the server for the storefront (see Console/InstagramSync).
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('aaromaley_reels', function (Blueprint $table) {
            $table->id();
            $table->string('media_id', 40)->unique();   // Instagram media id
            $table->text('caption')->nullable();
            $table->string('permalink', 255)->nullable();
            $table->timestamp('posted_at')->nullable()->index();
            $table->string('video', 191)->nullable();   // path on the public disk; null if Instagram gave no file
            $table->string('cover', 191)->nullable();
            $table->json('product_ids')->nullable();    // products whose SKU is in the caption
            $table->boolean('hidden')->default(false);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('aaromaley_reels');
    }
};
