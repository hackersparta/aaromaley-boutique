<?php

namespace Aaromaley\Core\Support;

use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/** Adding, moving and checking posts in the Social Posts queue. */
class SocialQueue
{
    /**
     * Add a product post. $at = null puts it in the next free slot. $caption = null uses the ready-made caption
     * (rebuilt with the live price at post time); a caption passed in is the owner's own and is kept as written.
     */
    public static function add(int $productId, ?string $caption = null, ?array $images = null, ?array $platforms = null,
        ?Carbon $at = null, string $source = 'queue'): int
    {
        $p = SocialCaption::product($productId);
        if (! $p) {
            throw new \RuntimeException('Product not found or not enabled.');
        }
        $s = SocialSettings::all();
        $auto = $caption === null || trim($caption) === trim(SocialCaption::build($p, $s));
        $caption = $caption === null || trim($caption) === '' ? SocialCaption::build($p, $s) : trim($caption);
        $images = $images ?: array_slice($p->images, 0, max(1, (int) $s['photos']));
        $platforms = array_values(array_intersect($platforms ?: $s['platforms'], ['instagram', 'facebook'])) ?: ['instagram'];
        if (mb_strlen($caption) > 2200) {
            throw new \RuntimeException('The caption is longer than Instagram allows (2,200 characters).');
        }
        if (preg_match_all('/#\w+/u', $caption) > 30) {
            throw new \RuntimeException('Instagram allows at most 30 hashtags.');
        }

        return DB::table('aaromaley_social_posts')->insertGetId([
            'product_id' => $p->product_id,
            'sku' => $p->sku,
            'status' => 'queued',
            'source' => $source,
            'caption' => $caption,
            'images' => json_encode(array_values($images)),
            'platforms' => json_encode($platforms),
            'price_snapshot' => json_encode(SocialCaption::snapshot($p) + ['auto' => $auto], JSON_UNESCAPED_UNICODE),
            'scheduled_at' => $at ?? SocialSettings::nextSlot(),
            'created_by' => optional(auth()->guard('admin')->user())->name,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    /** Latest post row per product (posted/partial/queued...), keyed by product id. */
    public static function latestByProduct(): array
    {
        $rows = DB::table('aaromaley_social_posts')->whereNotIn('status', ['cancelled'])
            ->orderBy('id')->get(['id', 'product_id', 'status', 'source', 'scheduled_at', 'posted_at', 'ig_permalink', 'fb_permalink', 'ig_type']);
        $out = [];
        foreach ($rows as $r) {
            $pid = $r->product_id;
            $out[$pid] ??= ['queued' => null, 'posted' => null, 'reel' => null, 'failed' => null];
            if ($r->ig_type === 'REEL') {
                $out[$pid]['reel'] = $r;
            } elseif (in_array($r->status, ['posted', 'partial'], true)) {
                if (! $out[$pid]['posted'] || $r->posted_at > $out[$pid]['posted']->posted_at) {
                    $out[$pid]['posted'] = $r;
                }
            } elseif (in_array($r->status, ['queued', 'publishing'], true)) {
                $out[$pid]['queued'] = $r;
            } elseif ($r->status === 'failed') {
                $out[$pid]['failed'] = $r;
            }
        }

        return $out;
    }

    /** Products never posted as a photo post and not waiting in the queue. */
    public static function notPosted(): array
    {
        $state = self::latestByProduct();

        return SocialCaption::products()
            ->filter(fn ($p) => ! ($state[$p->product_id]['posted'] ?? null) && ! ($state[$p->product_id]['queued'] ?? null) && $p->images)
            ->sortBy('product_id')   // oldest products first
            ->pluck('product_id')->all();
    }

    /** Was this product photo-posted within the no-repeat period? */
    public static function postedRecently(int $productId, int $days): bool
    {
        return $days > 0 && DB::table('aaromaley_social_posts')->where('product_id', $productId)
            ->whereIn('status', ['posted', 'partial'])->where(fn ($q) => $q->whereNull('ig_type')->orWhere('ig_type', '!=', 'REEL'))
            ->where('posted_at', '>=', now()->subDays($days))->exists();
    }

    /** Swap the time of a waiting post with its neighbour (up = earlier). */
    public static function move(int $id, string $dir): void
    {
        $row = DB::table('aaromaley_social_posts')->where('id', $id)->where('status', 'queued')->first();
        if (! $row) {
            return;
        }
        $q = DB::table('aaromaley_social_posts')->where('status', 'queued')->where('id', '!=', $id);
        $other = $dir === 'up'
            ? $q->where('scheduled_at', '<=', $row->scheduled_at)->orderByDesc('scheduled_at')->orderByDesc('id')->first()
            : $q->where('scheduled_at', '>=', $row->scheduled_at)->orderBy('scheduled_at')->orderBy('id')->first();
        if (! $other) {
            return;
        }
        DB::transaction(function () use ($row, $other) {
            DB::table('aaromaley_social_posts')->where('id', $row->id)->update(['scheduled_at' => $other->scheduled_at, 'updated_at' => now()]);
            DB::table('aaromaley_social_posts')->where('id', $other->id)->update(['scheduled_at' => $row->scheduled_at, 'updated_at' => now()]);
        });
    }

    /** Re-spread waiting queue posts over the posting slots (after the slots or daily limit change). */
    public static function respread(): int
    {
        $rows = DB::table('aaromaley_social_posts')->where('status', 'queued')->where('source', '!=', 'manual')
            ->orderBy('scheduled_at')->orderBy('id')->get(['id']);
        $fixed = DB::table('aaromaley_social_posts')->where('status', 'queued')->where('source', 'manual')->pluck('scheduled_at')->all();
        $taken = $fixed;
        $after = now();
        foreach ($rows as $r) {
            $slot = SocialSettings::nextSlot($after, $taken);
            $taken[] = $slot->toDateTimeString();
            DB::table('aaromaley_social_posts')->where('id', $r->id)->update(['scheduled_at' => $slot, 'updated_at' => now()]);
        }

        return $rows->count();
    }
}
