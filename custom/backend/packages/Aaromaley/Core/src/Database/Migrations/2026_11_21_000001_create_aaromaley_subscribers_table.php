<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Footer sign-ups from the storefront: WhatsApp numbers and emails.
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('aaromaley_subscribers', function (Blueprint $table) {
            $table->id();
            $table->string('contact', 191)->unique();
            $table->string('kind', 20); // email | whatsapp
            $table->string('source', 40)->default('footer');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('aaromaley_subscribers');
    }
};
