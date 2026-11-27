<?php

use Aaromaley\Core\Http\Controllers\CourierController;
use Aaromaley\Core\Http\Controllers\RazorpayBridgeController;
use Aaromaley\Core\Http\Controllers\StorefrontController;
use Illuminate\Support\Facades\Route;

// Storefront → Razorpay hand-over (see RazorpayBridgeController). The handoff call is server to server
// and authenticated by the cart token, so it sits outside the session/CSRF "web" group.
Route::post('razorpay/handoff', [RazorpayBridgeController::class, 'handoff'])
    ->middleware('throttle:30,1')
    ->name('aaromaley.razorpay.handoff');

// Storefront helpers (see StorefrontController). Paths under /api/ reach this app; other paths go to the storefront.
Route::post('api/aaromaley/coupon-check', [StorefrontController::class, 'couponCheck'])
    ->middleware('throttle:60,1')
    ->name('aaromaley.coupon-check');

Route::post('api/aaromaley/subscribe', [StorefrontController::class, 'subscribe'])
    ->middleware('throttle:10,1')
    ->name('aaromaley.subscribe');

// "Check delivery to your pincode": real answer from Shiprocket (cached), used by the product page and checkout.
Route::get('api/aaromaley/delivery', [StorefrontController::class, 'delivery'])
    ->middleware('throttle:40,1')
    ->name('aaromaley.delivery');

// Real stock / sales for product pages and the "someone just bought" note (never invented).
Route::get('api/aaromaley/product-stats', [StorefrontController::class, 'productStats'])
    ->middleware('throttle:120,1')
    ->name('aaromaley.product-stats');

Route::get('api/aaromaley/recent-buys', [StorefrontController::class, 'recentBuys'])
    ->middleware('throttle:60,1')
    ->name('aaromaley.recent-buys');

// Instagram reels ("Watch and Buy" on the homepage, floating reel on matching product pages).
Route::get('api/aaromaley/reels', [StorefrontController::class, 'reels'])
    ->middleware('throttle:120,1')
    ->name('aaromaley.reels');

// Shiprocket tracking webhook. The URL must not contain "shiprocket", "kartrocket", "sr" or "kr".
Route::post('api/aaromaley/courier/push', [CourierController::class, 'shiprocketPush'])
    ->middleware('throttle:240,1')
    ->name('aaromaley.courier.push');

// Storefront: courier tracking for the signed-in customer's orders (server to server, customer token).
Route::get('api/aaromaley/tracking', [CourierController::class, 'tracking'])
    ->middleware('throttle:60,1')
    ->name('aaromaley.tracking');

// Guest order tracking: order number + checkout mobile number. Tight limit against guessing.
Route::post('api/aaromaley/track-order', [CourierController::class, 'guestTrack'])
    ->middleware('throttle:8,1')
    ->name('aaromaley.track-order');

Route::get('razorpay/start', [RazorpayBridgeController::class, 'start'])
    ->middleware(['web', 'throttle:30,1'])
    ->name('aaromaley.razorpay.start');
