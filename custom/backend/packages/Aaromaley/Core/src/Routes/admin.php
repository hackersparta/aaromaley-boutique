<?php

use Aaromaley\Core\Http\Controllers\Admin\SocialPostController;
use Illuminate\Support\Facades\Route;
use Webkul\Core\Http\Middleware\NoCacheMiddleware;

// Admin → Social Posts (Instagram + Facebook). Same guard as Bagisto's own admin pages; ACL key "social_posts".
Route::group(['middleware' => ['web', 'admin', NoCacheMiddleware::class], 'prefix' => config('app.admin_url').'/social-posts'], function () {
    Route::get('/', [SocialPostController::class, 'index'])->name('admin.aaromaley.social.index');
    Route::post('post-now', [SocialPostController::class, 'postNow'])->name('admin.aaromaley.social.post_now');
    Route::post('queue', [SocialPostController::class, 'queue'])->name('admin.aaromaley.social.queue');
    Route::post('queue-all', [SocialPostController::class, 'queueAll'])->name('admin.aaromaley.social.queue_all');
    Route::post('pause', [SocialPostController::class, 'pause'])->name('admin.aaromaley.social.pause');
    Route::post('import', [SocialPostController::class, 'import'])->name('admin.aaromaley.social.import');
    Route::post('settings', [SocialPostController::class, 'settings'])->name('admin.aaromaley.social.settings');
    Route::post('{id}/update', [SocialPostController::class, 'update'])->whereNumber('id')->name('admin.aaromaley.social.update');
    Route::post('{id}/move', [SocialPostController::class, 'move'])->whereNumber('id')->name('admin.aaromaley.social.move');
    Route::post('{id}/cancel', [SocialPostController::class, 'cancel'])->whereNumber('id')->name('admin.aaromaley.social.cancel');
    Route::post('{id}/post', [SocialPostController::class, 'postQueued'])->whereNumber('id')->name('admin.aaromaley.social.post_queued');
});
