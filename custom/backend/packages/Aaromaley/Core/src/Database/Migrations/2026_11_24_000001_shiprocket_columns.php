<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Shiprocket: a booking exists (order created in Shiprocket) before it has an AWB, and longer AWB codes.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('aaromaley_courier_bookings', function (Blueprint $table) {
            $table->string('awb', 40)->nullable()->change();
            $table->unsignedBigInteger('sr_order_id')->nullable()->index();
            $table->unsignedBigInteger('sr_shipment_id')->nullable()->index();
            $table->string('label_url', 500)->nullable();
            $table->string('pickup_status', 120)->nullable();
        });

        Schema::table('aaromaley_courier_events', function (Blueprint $table) {
            $table->string('awb', 40)->change();
        });
    }

    public function down(): void
    {
        Schema::table('aaromaley_courier_bookings', function (Blueprint $table) {
            $table->dropColumn(['sr_order_id', 'sr_shipment_id', 'label_url', 'pickup_status']);
        });
    }
};
