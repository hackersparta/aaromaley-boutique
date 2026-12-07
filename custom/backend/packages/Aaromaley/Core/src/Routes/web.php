<?php

use Aaromaley\Core\Http\Controllers\CourierController;
use Aaromaley\Core\Http\Controllers\FeedController;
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

// Meta Conversions API: server copy of a Purchase, sent from the thank-you page (only after cookie consent).
Route::post('api/aaromaley/meta-purchase', [StorefrontController::class, 'metaPurchase'])
    ->middleware('throttle:20,1')
    ->name('aaromaley.meta-purchase');

// Product catalogue for Meta Commerce Manager (Instagram/Facebook Shop, product tags, dynamic ads).
Route::get('api/aaromaley/meta-feed.csv', [FeedController::class, 'meta'])
    ->middleware('throttle:30,1')
    ->name('aaromaley.meta-feed');

// Homepage banners (Admin → Settings → Themes → "Homepage banners - desktop/phone"). ?preview=1 shows unpublished drafts.
Route::get('api/aaromaley/banners', [StorefrontController::class, 'banners'])
    ->middleware('throttle:120,1')
    ->name('aaromaley.banners');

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

// "Rate your purchase": review page data and submission (token from the email), and approved review photos.
// Tracking link from the order confirmation email (never expires; status only, no personal details).
Route::get('api/aaromaley/track-link/{code}', [CourierController::class, 'trackLink'])
    ->middleware('throttle:60,1')->where('code', '[0-9]{1,12}-[a-f0-9]{24}')->name('aaromaley.track-link');

Route::get('api/aaromaley/review/{token}', [\Aaromaley\Core\Http\Controllers\ReviewController::class, 'show'])
    ->middleware('throttle:60,1')->where('token', '[A-Za-z0-9]{20,64}')->name('aaromaley.review.show');
Route::post('api/aaromaley/review/{token}', [\Aaromaley\Core\Http\Controllers\ReviewController::class, 'store'])
    ->middleware('throttle:20,1')->where('token', '[A-Za-z0-9]{20,64}')->name('aaromaley.review.store');
Route::get('api/aaromaley/review-photos', [\Aaromaley\Core\Http\Controllers\ReviewController::class, 'photos'])
    ->middleware('throttle:120,1')->name('aaromaley.review.photos');

// Guest order tracking: order number + checkout mobile number. Tight limit against guessing.
Route::post('api/aaromaley/track-order', [CourierController::class, 'guestTrack'])
    ->middleware('throttle:8,1')
    ->name('aaromaley.track-order');

Route::get('razorpay/start', [RazorpayBridgeController::class, 'start'])
    ->middleware(['web', 'throttle:30,1'])
    ->name('aaromaley.razorpay.start');
