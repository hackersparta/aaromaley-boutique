<?php

namespace Aaromaley\Core\Providers;

use Aaromaley\Core\Console\Backup;
use Aaromaley\Core\Console\BusinessCheck;
use Aaromaley\Core\Console\CourierSync;
use Aaromaley\Core\Console\DailyReport;
use Aaromaley\Core\Console\HealthCheck;
use Aaromaley\Core\Console\InstagramSync;
use Aaromaley\Core\Console\ReviewRequests;
use Aaromaley\Core\Console\SocialPosts;
use Aaromaley\Core\Payment\CashOnDelivery;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Support\ServiceProvider;

/**
 * Aaromaley Boutique customisations for Bagisto. Keep fixes and India-specific
 * behaviour here rather than editing Bagisto or vendor code.
 */
class CoreServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->mergeConfigFrom(__DIR__.'/../Config/aaromaley.php', 'aaromaley');

        // Admin sidebar item + role permission for Social Posts (Instagram + Facebook).
        $this->mergeConfigFrom(__DIR__.'/../Config/menu.php', 'menu.admin');
        $this->mergeConfigFrom(__DIR__.'/../Config/acl.php', 'acl');

        // Razorpay: same verification, but shoppers return to the storefront (see Http/Controllers).
        $this->app->bind(\Webkul\Razorpay\Http\Controllers\RazorpayController::class, \Aaromaley\Core\Http\Controllers\RazorpayController::class);

        // Admin "Ship": book the parcel with Shiprocket first (see Http/Controllers/Admin/ShipmentController).
        $this->app->bind(\Webkul\Admin\Http\Controllers\Sales\ShipmentController::class, \Aaromaley\Core\Http\Controllers\Admin\ShipmentController::class);
    }

    public function boot(): void
    {
        // Cash on Delivery that also resolves the cart from a headless API cart token.
        config(['payment_methods.cashondelivery.class' => CashOnDelivery::class]);

        // Hand-over from the headless storefront's cart to Razorpay's payment page.
        $this->loadRoutesFrom(__DIR__.'/../Routes/web.php');
        // Admin → Social Posts pages.
        $this->loadRoutesFrom(__DIR__.'/../Routes/admin.php');
        $this->loadViewsFrom(__DIR__.'/../Resources/views', 'aaromaley');

        // Guest orders from the headless storefront have no customer name, so every email said "Dear ,".
        // Take it from the cart's billing address while the order is being created.
        \Webkul\Sales\Models\Order::creating(function ($order) {
            if (trim((string) $order->customer_first_name) !== '' || ! $order->cart_id) {
                return;
            }
            $a = \Illuminate\Support\Facades\DB::table('addresses')->where('cart_id', $order->cart_id)
                ->where('address_type', 'cart_billing')->first(['first_name', 'last_name']);
            if ($a) {
                $order->customer_first_name = $a->first_name;
                $order->customer_last_name = $a->last_name;
            }
        });

        // Our own copies of some Bagisto shop views (e.g. the order email with the tracking link) win over the core ones.
        $this->app['view']->prependNamespace('shop', __DIR__.'/../Resources/views/shop');
        // Same for a few admin views (the green sign-in page), and our admin wording (no 'Powered by Bagisto' credit).
        $this->app['view']->prependNamespace('admin', __DIR__.'/../Resources/views/admin');
        $this->app['translation.loader']->addPath(__DIR__.'/../Resources/lang');
        $this->loadMigrationsFrom(__DIR__.'/../Database/Migrations');

        // Cash-on-delivery fee on top of the delivery charge (after Bagisto has worked out the totals).
        \Illuminate\Support\Facades\Event::listen('checkout.cart.collect.totals.after', [\Aaromaley\Core\Listeners\CodFee::class, 'handle']);

        if ($this->app->runningInConsole()) {
            $this->commands([HealthCheck::class, BusinessCheck::class, DailyReport::class, Backup::class, CourierSync::class, InstagramSync::class, ReviewRequests::class, SocialPosts::class]);
        }

        // Monitoring, reports and backups (run by the `scheduler` container: php artisan schedule:work).
        $this->callAfterResolving(Schedule::class, function (Schedule $schedule) {
            $schedule->command('aaromaley:health-check --quiet-ok')->everyFiveMinutes()->withoutOverlapping();
            $schedule->command('aaromaley:business-check')->everyFifteenMinutes()->withoutOverlapping();
            $schedule->command('aaromaley:daily-report')->dailyAt('09:00')->timezone('Asia/Kolkata');
            $schedule->command('aaromaley:courier-sync')->everyThirtyMinutes()->withoutOverlapping();
            $schedule->command('aaromaley:instagram-sync')->everyFourHours()->withoutOverlapping(20);
            $schedule->command('aaromaley:instagram-sync --check-token')->dailyAt('10:00')->timezone('Asia/Kolkata');
            // Social Posts: post what is due (queue times are checked every 5 minutes), likes/comments each morning.
            $schedule->command('aaromaley:social-posts')->everyFiveMinutes()->withoutOverlapping(30);
            $schedule->command('aaromaley:social-posts --stats')->dailyAt('08:30')->timezone('Asia/Kolkata')->withoutOverlapping();
            $schedule->command('aaromaley:review-requests')->dailyAt('11:00')->timezone('Asia/Kolkata')->withoutOverlapping();
            $schedule->command('aaromaley:backup')->dailyAt('02:00')->timezone('Asia/Kolkata')->withoutOverlapping();
        });
    }
}
