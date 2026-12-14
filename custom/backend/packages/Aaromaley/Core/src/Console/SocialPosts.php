<?php

namespace Aaromaley\Core\Console;

use Aaromaley\Core\Support\SocialCaption;
use Aaromaley\Core\Support\SocialPublisher;
use Aaromaley\Core\Support\SocialQueue;
use Aaromaley\Core\Support\SocialSettings;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/**
 * Admin → Social Posts, the timed part: posts whatever is due in the queue (every 5 minutes), queues new
 * products by themselves (if switched on), and keeps the daily limit and the pause switch.
 */
class SocialPosts extends Command
{
    protected $signature = 'aaromaley:social-posts
        {--import : Read past Instagram posts and mark products already posted}
        {--stats : Refresh likes and comments of recent posts}
        {--dry : Show what would be posted now, post nothing}';

    protected $description = 'Post due product posts to Instagram and Facebook';

    public function handle(SocialPublisher $pub): int
    {
        if (! $pub->configured()) {
            $this->warn('Instagram is not configured.');

            return self::SUCCESS;
        }

        if ($this->option('import')) {
            [$posts, $reels] = $pub->importExisting();
            $this->info("Found {$posts} photo posts and {$reels} reels with product codes.");

            return self::SUCCESS;
        }

        if ($this->option('stats')) {
            $this->info('Updated '.$pub->refreshStats().' posts.');

            return self::SUCCESS;
        }

        // A post stuck "publishing" for 15 minutes was interrupted. It may or may not have gone out.
        DB::table('aaromaley_social_posts')->where('status', 'publishing')->where('updated_at', '<', now()->subMinutes(15))
            ->update(['status' => 'failed', 'error' => 'Stopped part-way. Check Instagram/Facebook before pressing Retry, it may already be posted.', 'updated_at' => now()]);

        $s = SocialSettings::all();

        $this->autoQueue($s);

        if ($s['paused']) {
            $this->line('Paused: nothing posted.');

            return self::SUCCESS;
        }

        $due = DB::table('aaromaley_social_posts')->where('status', 'queued')->where('scheduled_at', '<=', now())
            ->orderBy('scheduled_at')->orderBy('id')->get();

        foreach ($due as $post) {
            if (SocialSettings::postedOn(now()) >= max(1, (int) $s['max_per_day'])) {
                // Today's limit is reached: move it to the next free slot.
                DB::table('aaromaley_social_posts')->where('id', $post->id)
                    ->update(['scheduled_at' => SocialSettings::nextSlot(now()->addMinute()), 'updated_at' => now()]);
                $this->line("{$post->sku}: daily limit reached, moved to the next slot.");
                continue;
            }

            $product = $post->product_id ? SocialCaption::product((int) $post->product_id) : null;
            $skip = null;
            if (! $product) {
                $skip = 'The product is disabled or deleted.';
            } elseif ($s['skip_out_of_stock'] && $product->stock <= 0) {
                $skip = 'Out of stock at posting time.';
            } elseif ($post->source !== 'manual' && SocialQueue::postedRecently((int) $post->product_id, (int) $s['no_repeat_days'])) {
                $skip = 'Already posted in the last '.(int) $s['no_repeat_days'].' days.';
            }
            if ($skip) {
                DB::table('aaromaley_social_posts')->where('id', $post->id)->update(['status' => 'skipped', 'error' => $skip, 'updated_at' => now()]);
                $this->line("{$post->sku}: skipped ({$skip})");
                continue;
            }

            if ($this->option('dry')) {
                $this->line("Would post {$post->sku} now.");
                continue;
            }

            try {
                $r = $pub->publish($post->id);
                $this->line("{$post->sku}: {$r->status}".($r->error ? " ({$r->error})" : ''));
            } catch (\Throwable $e) {
                $this->warn("{$post->sku}: {$e->getMessage()}");
            }
        }

        return self::SUCCESS;
    }

    /** New products (added after the switch was turned on) go into the queue by themselves. */
    protected function autoQueue(array $s): void
    {
        if (! $s['auto_queue_new']) {
            return;
        }
        if (! $s['auto_queue_since']) {
            SocialSettings::save(['auto_queue_since' => now()->toDateTimeString()]);

            return;
        }
        $known = DB::table('aaromaley_social_posts')->whereNotNull('product_id')->pluck('product_id')->flip();
        $new = DB::table('products')->where('created_at', '>', $s['auto_queue_since'])->pluck('id')
            ->reject(fn ($id) => isset($known[$id]));
        foreach ($new as $id) {
            $p = SocialCaption::product((int) $id);
            if (! $p || ! $p->images) {
                continue; // not enabled yet, or no photos yet: checked again next run
            }
            try {
                SocialQueue::add((int) $id, source: 'auto');
                $this->line("{$p->sku}: new product, added to the queue.");
            } catch (\Throwable $e) {
                $this->warn("{$p->sku}: {$e->getMessage()}");
            }
        }
    }
}
