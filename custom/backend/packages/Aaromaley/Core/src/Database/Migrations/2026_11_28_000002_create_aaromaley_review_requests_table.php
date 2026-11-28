<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// "Rate your purchase" emails: one per delivered order (see Console/ReviewRequests, Http/Controllers/ReviewController).
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('aaromaley_review_requests', function (Blueprint $table) {
            $table->id();
            $table->unsignedInteger('order_id')->unique();
            $table->string('email', 191);
            $table->string('token', 64)->unique();
            $table->json('reviewed')->nullable();      // product ids already reviewed through this link
            $table->timestamp('sent_at')->nullable();
            $table->timestamp('opened_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('aaromaley_review_requests');
    }
};
