<?php

namespace Aaromaley\Core\Support;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;

/**
 * Posts product photos + caption to Instagram (carousel) and the Facebook Page, with the same Page token the
 * reel sync uses (it has instagram_content_publish and pages_manage_posts). Photos are sent as public JPEG
 * copies padded to 4:5, because Instagram takes only JPEG and refuses pictures taller than 4:5.
 */
class SocialPublisher
{
    protected const GRAPH = 'https://graph.facebook.com/v23.0';

    public function configured(): bool
    {
        return (bool) (config('aaromaley.instagram.account_id') && config('aaromaley.instagram.token'));
    }

    /**
     * Publish one row of aaromaley_social_posts. Platforms that already succeeded are not posted again
     * (so Retry after a "partial" only redoes the failed one). Returns the updated row.
     */
    public function publish(int $postId): object
    {
        // Claim the row so two runs can never post it twice.
        $claimed = DB::table('aaromaley_social_posts')->where('id', $postId)
            ->whereIn('status', ['queued', 'failed', 'partial'])
            ->update(['status' => 'publishing', 'updated_at' => now(), 'attempts' => DB::raw('attempts + 1')]);
        if (! $claimed) {
            throw new \RuntimeException('This post is already being posted or is finished.');
        }

        $post = DB::table('aaromaley_social_posts')->find($postId);
        $platforms = json_decode((string) $post->platforms, true) ?: ['instagram'];
        $errors = [];
        $update = [];

        try {
            $product = $post->product_id ? SocialCaption::product((int) $post->product_id) : null;
            $caption = (string) $post->caption;
            $snap = json_decode((string) $post->price_snapshot, true);
            if ($product) {
                // Untouched captions are rebuilt with today's price and wording; edited ones get only the prices refreshed.
                $caption = ($snap['auto'] ?? false) ? SocialCaption::build($product) : SocialCaption::refreshPrices($caption, $snap, $product);
                $update['caption'] = $caption;
                $update['price_snapshot'] = json_encode(SocialCaption::snapshot($product) + ['auto' => (bool) ($snap['auto'] ?? false)], JSON_UNESCAPED_UNICODE);
            }
            $images = json_decode((string) $post->images, true) ?: [];
            $urls = array_values(array_filter(array_map(fn ($p) => $this->jpeg($p), array_slice($images, 0, 10))));
            if (! $urls) {
                throw new \RuntimeException('No photo could be prepared for this product.');
            }

            if (in_array('instagram', $platforms, true) && ! $post->ig_media_id) {
                try {
                    [$id, $link] = $this->instagram($urls, $caption);
                    $update['ig_media_id'] = $id;
                    $update['ig_permalink'] = $link;
                    $update['ig_type'] = count($urls) > 1 ? 'CAROUSEL_ALBUM' : 'IMAGE';
                } catch (\Throwable $e) {
                    $errors[] = 'Instagram: '.$e->getMessage();
                }
            }

            if (in_array('facebook', $platforms, true) && ! $post->fb_post_id) {
                try {
                    [$id, $link] = $this->facebook($urls, $caption);
                    $update['fb_post_id'] = $id;
                    $update['fb_permalink'] = $link;
                } catch (\Throwable $e) {
                    $errors[] = 'Facebook: '.$e->getMessage();
                }
            }
        } catch (\Throwable $e) {
            $errors[] = $e->getMessage();
        }

        $done = (in_array('instagram', $platforms, true) ? ($update['ig_media_id'] ?? $post->ig_media_id) : true)
            && (in_array('facebook', $platforms, true) ? ($update['fb_post_id'] ?? $post->fb_post_id) : true);
        $any = ($update['ig_media_id'] ?? $post->ig_media_id) || ($update['fb_post_id'] ?? $post->fb_post_id);

        $update['status'] = $done ? 'posted' : ($any ? 'partial' : 'failed');
        $update['error'] = $errors ? mb_substr(implode(' · ', $errors), 0, 2000) : null;
        if ($any && ! $post->posted_at) {
            $update['posted_at'] = now();
        }
        $update['updated_at'] = now();
        DB::table('aaromaley_social_posts')->where('id', $postId)->update($update);

        if ($errors) {
            try {
                app(Notifier::class)->alert('social-post-'.$postId, Notifier::WARNING, 'Social post problem ('.($post->sku ?: 'post #'.$postId).')',
                    implode("\n", $errors)."\nAdmin → Social Posts → History → Retry.");
            } catch (\Throwable) {
                // an alert failing must not hide the result
            }
        }

        return DB::table('aaromaley_social_posts')->find($postId);
    }

    /** @return array{0:string,1:?string} media id, permalink */
    protected function instagram(array $urls, string $caption): array
    {
        $ig = config('aaromaley.instagram.account_id');

        $quota = $this->quota();
        if ($quota && $quota['used'] >= $quota['limit']) {
            throw new \RuntimeException("Instagram's daily limit is used up ({$quota['used']} of {$quota['limit']} in 24 hours). It will go out on the next run.");
        }

        if (count($urls) === 1) {
            $container = $this->post("/{$ig}/media", ['image_url' => $urls[0], 'caption' => $caption])['id'];
        } else {
            $children = [];
            foreach ($urls as $u) {
                $children[] = $this->post("/{$ig}/media", ['image_url' => $u, 'is_carousel_item' => 'true'])['id'];
            }
            foreach ($children as $c) {
                $this->waitReady($c);
            }
            $container = $this->post("/{$ig}/media", ['media_type' => 'CAROUSEL', 'children' => implode(',', $children), 'caption' => $caption])['id'];
        }
        $this->waitReady($container);

        $id = $this->post("/{$ig}/media_publish", ['creation_id' => $container])['id'];
        $link = null;
        try {
            $link = $this->get("/{$id}", ['fields' => 'permalink'])['permalink'] ?? null;
        } catch (\Throwable) {
        }
        Cache::forget('aar_social_ig_quota');

        return [$id, $link];
    }

    /** @return array{0:string,1:?string} post id, permalink */
    protected function facebook(array $urls, string $caption): array
    {
        $page = $this->pageId();
        $media = [];
        foreach ($urls as $u) {
            $media[] = json_encode(['media_fbid' => $this->post("/{$page}/photos", ['url' => $u, 'published' => 'false'])['id']]);
        }
        $id = $this->post("/{$page}/feed", ['message' => $caption, 'attached_media' => $media])['id'];
        $link = null;
        try {
            $link = $this->get("/{$id}", ['fields' => 'permalink_url'])['permalink_url'] ?? null;
        } catch (\Throwable) {
        }

        return [$id, $link];
    }

    protected function waitReady(string $container): void
    {
        for ($i = 0; $i < 20; $i++) {
            $s = $this->get("/{$container}", ['fields' => 'status_code,status'])['status_code'] ?? 'FINISHED';
            if ($s === 'FINISHED') {
                return;
            }
            if (in_array($s, ['ERROR', 'EXPIRED'], true)) {
                throw new \RuntimeException('Instagram could not process a photo ('.$s.').');
            }
            sleep(2);
        }
        throw new \RuntimeException('Instagram took too long to process the photos. Try again in a few minutes.');
    }

    /** Instagram's own 24-hour publishing limit: ['used' => n, 'limit' => n] (cached 5 minutes). */
    public function quota(): ?array
    {
        return Cache::remember('aar_social_ig_quota', 300, function () {
            try {
                $d = $this->get('/'.config('aaromaley.instagram.account_id').'/content_publishing_limit', ['fields' => 'quota_usage,config'])['data'][0] ?? null;

                return $d ? ['used' => (int) ($d['quota_usage'] ?? 0), 'limit' => (int) ($d['config']['quota_total'] ?? 100)] : null;
            } catch (\Throwable) {
                return null;
            }
        });
    }

    public function pageId(): string
    {
        return Cache::rememberForever('aar_social_fb_page', fn () => (string) $this->get('/me', ['fields' => 'id'])['id']);
    }

    /** Likes and comments for recent Instagram posts. */
    public function refreshStats(int $days = 45): int
    {
        $n = 0;
        $rows = DB::table('aaromaley_social_posts')->whereNotNull('ig_media_id')
            ->where(fn ($q) => $q->whereNull('posted_at')->orWhere('posted_at', '>=', now()->subDays($days)))->get(['id', 'ig_media_id']);
        foreach ($rows as $r) {
            try {
                $d = $this->get('/'.$r->ig_media_id, ['fields' => 'like_count,comments_count']);
                DB::table('aaromaley_social_posts')->where('id', $r->id)->update([
                    'likes' => $d['like_count'] ?? null, 'comments' => $d['comments_count'] ?? null, 'stats_at' => now(),
                ]);
                $n++;
            } catch (\Throwable) {
            }
        }

        return $n;
    }

    /**
     * Read past Instagram posts and record which products already have a photo post (and which have a reel),
     * so the module doesn't post them twice. Returns [found posts, found reels].
     */
    public function importExisting(int $pages = 10): array
    {
        $skus = SocialCaption::skuMap();
        $url = self::GRAPH.'/'.config('aaromaley.instagram.account_id').'/media';
        $query = ['fields' => 'id,media_type,media_product_type,caption,permalink,timestamp,like_count,comments_count', 'limit' => 50, 'access_token' => config('aaromaley.instagram.token')];
        $posts = 0;
        $reels = 0;
        for ($p = 0; $p < $pages && $url; $p++) {
            $r = Http::timeout(30)->retry(2, 2000, throw: false)->get($url, $query);
            if (! $r->successful()) {
                throw new \RuntimeException($this->reason($r));
            }
            foreach ($r->json('data') ?? [] as $m) {
                $ids = SocialCaption::productsIn((string) ($m['caption'] ?? ''), $skus);
                if (! $ids || DB::table('aaromaley_social_posts')->where('ig_media_id', $m['id'])->exists()) {
                    continue;
                }
                $isReel = ($m['media_product_type'] ?? '') === 'REELS' || ($m['media_type'] ?? '') === 'VIDEO';
                foreach ($ids as $pid) {
                    DB::table('aaromaley_social_posts')->insert([
                        'product_id' => $pid,
                        'sku' => DB::table('products')->where('id', $pid)->value('sku'),
                        'status' => 'posted', 'source' => 'imported',
                        'caption' => $m['caption'] ?? null,
                        'platforms' => json_encode(['instagram']),
                        'posted_at' => isset($m['timestamp']) ? \Illuminate\Support\Carbon::parse($m['timestamp'])->setTimezone(config('app.timezone')) : now(),
                        'ig_media_id' => $m['id'], 'ig_permalink' => $m['permalink'] ?? null,
                        'ig_type' => $isReel ? 'REEL' : ($m['media_type'] ?? null),
                        'likes' => $m['like_count'] ?? null, 'comments' => $m['comments_count'] ?? null, 'stats_at' => now(),
                        'created_at' => now(), 'updated_at' => now(),
                    ]);
                }
                $isReel ? $reels++ : $posts++;
            }
            $url = $r->json('paging.next');
            $query = [];
        }

        return [$posts, $reels];
    }

    /**
     * Public JPEG copy of a product photo, padded (never cropped) to 4:5 with the photo's own edge colour,
     * at most 1440 px wide. Kept in storage/app/public/social/.
     */
    public function jpeg(string $path): ?string
    {
        $disk = Storage::disk('public');
        // Path hash in the name: two products can have photos with the same file name.
        $target = 'social/'.substr(md5($path), 0, 10).'-'.pathinfo($path, PATHINFO_FILENAME).'-45.jpg';
        if (! $disk->exists($target)) {
            if (! $disk->exists($path)) {
                return null;
            }
            $src = $disk->path($path);
            $img = match (strtolower(pathinfo($path, PATHINFO_EXTENSION))) {
                'webp' => @imagecreatefromwebp($src),
                'png' => @imagecreatefrompng($src),
                'jpg', 'jpeg' => @imagecreatefromjpeg($src),
                default => false,
            };
            if (! $img) {
                return null;
            }
            $w = imagesx($img);
            $h = imagesy($img);
            $scale = min(1, 1440 / max($w, $h * 0.8));
            $nw = (int) round($w * $scale);
            $nh = (int) round($h * $scale);
            // 4:5 canvas that holds the whole photo.
            if ($nw / $nh < 0.8) {
                $cw = (int) ceil($nh * 0.8);
                $ch = $nh;
                $edge = $this->edgeColour($img, 'sides');
            } else {
                $cw = $nw;
                $ch = (int) ceil($nw / 0.8);
                $edge = $this->edgeColour($img, 'ends');
            }
            $canvas = imagecreatetruecolor($cw, $ch);
            imagefill($canvas, 0, 0, imagecolorallocate($canvas, ...$edge));
            $dx = (int) floor(($cw - $nw) / 2);
            $dy = (int) floor(($ch - $nh) / 2);
            // Fill the added border by stretching the photo's own outermost pixels, so it blends in.
            if ($dx > 0) {
                imagecopyresampled($canvas, $img, 0, 0, 0, 0, $dx + 1, $nh, 2, $h);
                imagecopyresampled($canvas, $img, $dx + $nw - 1, 0, $w - 2, 0, $cw - $dx - $nw + 1, $nh, 2, $h);
            }
            if ($dy > 0) {
                imagecopyresampled($canvas, $img, 0, 0, 0, 0, $nw, $dy + 1, $w, 2);
                imagecopyresampled($canvas, $img, 0, $dy + $nh - 1, 0, $h - 2, $nw, $ch - $dy - $nh + 1, $w, 2);
            }
            imagecopyresampled($canvas, $img, $dx, $dy, 0, 0, $nw, $nh, $w, $h);
            $disk->makeDirectory('social');
            imagejpeg($canvas, $disk->path($target), 92);
            imagedestroy($img);
            imagedestroy($canvas);
            @chown($disk->path($target), 'www-data');
            @chown(dirname($disk->path($target)), 'www-data');
        }

        return rtrim(config('app.url'), '/').'/storage/'.$target;
    }

    /** Average colour of the outer pixels (left+right columns, or top+bottom rows). */
    protected function edgeColour($img, string $where): array
    {
        $w = imagesx($img);
        $h = imagesy($img);
        $sum = [0, 0, 0];
        $n = 0;
        $points = [];
        if ($where === 'sides') {
            for ($y = 0; $y < $h; $y += max(1, intdiv($h, 60))) {
                $points[] = [0, $y];
                $points[] = [$w - 1, $y];
            }
        } else {
            for ($x = 0; $x < $w; $x += max(1, intdiv($w, 60))) {
                $points[] = [$x, 0];
                $points[] = [$x, $h - 1];
            }
        }
        foreach ($points as [$x, $y]) {
            $c = imagecolorsforindex($img, imagecolorat($img, $x, $y));
            $sum[0] += $c['red'];
            $sum[1] += $c['green'];
            $sum[2] += $c['blue'];
            $n++;
        }

        return $n ? array_map(fn ($v) => (int) round($v / $n), $sum) : [255, 255, 255];
    }

    protected function get(string $path, array $query = []): array
    {
        $r = Http::timeout(30)->retry(2, 1500, throw: false)
            ->get(self::GRAPH.$path, $query + ['access_token' => config('aaromaley.instagram.token')]);
        if (! $r->successful()) {
            throw new \RuntimeException($this->reason($r));
        }

        return $r->json() ?? [];
    }

    protected function post(string $path, array $data): array
    {
        // No automatic retry: a repeated POST could create a duplicate post.
        $r = Http::timeout(60)->asForm()->post(self::GRAPH.$path, $data + ['access_token' => config('aaromaley.instagram.token')]);
        if (! $r->successful() || ! $r->json('id')) {
            throw new \RuntimeException($this->reason($r));
        }

        return $r->json();
    }

    protected function reason($r): string
    {
        $e = $r->json('error') ?? [];
        $msg = $e['error_user_msg'] ?? $e['message'] ?? substr((string) $r->body(), 0, 200);

        return trim(($e['code'] ?? $r->status()).': '.$msg);
    }
}
