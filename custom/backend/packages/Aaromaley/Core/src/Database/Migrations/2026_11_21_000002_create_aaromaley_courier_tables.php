<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Courier bookings (one row per booking attempt) and the tracking events the courier pushes to us.
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('aaromaley_courier_bookings', function (Blueprint $table) {
            $table->id();
            $table->unsignedInteger('order_id')->index();
            $table->unsignedInteger('shipment_id')->nullable()->index();
            $table->string('courier', 40);
            $table->string('awb', 20)->index();
            $table->string('status', 20); // booked | failed
            $table->string('response', 255)->nullable();
            $table->decimal('weight', 8, 3)->nullable();
            $table->decimal('cod_amount', 12, 2)->nullable();
            $table->string('last_status_code', 10)->nullable();
            $table->string('last_status_text', 191)->nullable();
            $table->timestamp('last_status_at')->nullable();
            $table->timestamp('delivered_at')->nullable();
            $table->timestamps();
        });

        Schema::create('aaromaley_courier_events', function (Blueprint $table) {
            $table->id();
            $table->string('awb', 20)->index();
            $table->string('status_code', 10);
            $table->string('status_text', 191)->nullable();
            $table->string('trans_from', 191)->nullable();
            $table->string('trans_to', 191)->nullable();
            $table->string('delv_staff', 100)->nullable();
            $table->timestamp('event_at')->nullable();
            $table->char('fingerprint', 40)->unique(); // the same push sent twice is stored once
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('aaromaley_courier_events');
        Schema::dropIfExists('aaromaley_courier_bookings');
    }
};
