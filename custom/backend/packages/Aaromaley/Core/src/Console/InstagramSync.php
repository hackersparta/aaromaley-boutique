<?php

namespace Aaromaley\Core\Console;

use Aaromaley\Core\Support\Instagram;
use Aaromaley\Core\Support\Notifier;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;

/**
 * Copies the shop's latest Instagram reels onto the server (video + cover) for the storefront.
 * A reel is linked to a product when the product's SKU is in its caption ("AAR-035", "AAR035" or "#AAR035").
 * Reels deleted on Instagram disappear here too. Hide one with --hide=<reel id or instagram link>.
 */
class InstagramSync extends Command
{
    protected $signature = 'aaromaley:instagram-sync
        {--check-token : Only check that the Instagram token still works and warn before it lapses}
        {--hide= : Hide a reel from the website (reel id, or its instagram.com link)}
        {--unhide= : Show a hidden reel again}
        {--list : List the reels the website has}';

    protected $description = 'Copy the latest Instagram reels to the website';

    public function handle(Instagram $ig, Notifier $notify): int
    {
        if ($this->option('list')) {
            return $this->listReels();
        }

        foreach (['hide' => true, 'unhide' => false] as $opt => $hidden) {
            if ($v = $this->option($opt)) {
                $n = DB::table('aaromaley_reels')->where(fn ($q) => $q->where('media_id', $v)->orWhere('permalink', 'like', '%'.trim(parse_url($v, PHP_URL_PATH) ?: $v, '/').'%'))
                    ->update(['hidden' => $hidden, 'updated_at' => now()]);
                $this->forget();
                $this->info($n ? ($hidden ? 'Hidden.' : 'Shown again.') : 'No reel matched.');

                return $n ? self::SUCCESS : self::FAILURE;
            }
        }

        if (! $ig->configured()) {
            $this->warn('Instagram is not configured (INSTAGRAM_ACCOUNT_ID / INSTAGRAM_ACCESS_TOKEN).');

            return self::SUCCESS;
        }

        return $this->option('check-token') ? $this->checkToken($ig, $notify) : $this->sync($ig, $notify);
    }

    protected function sync(Instagram $ig, Notifier $notify): int
    {
        try {
            $media = $ig->videos(max(1, (int) config('aaromaley.instagram.keep', 100)));
        } catch (\Throwable $e) {
            $notify->alert('instagram-sync', Notifier::WARNING, 'Instagram reels are not updating',
                "The website could not read your Instagram reels.\nMeta said: {$e->getMessage()}\n\nThe reels already on the website stay as they are.");
            $this->error($e->getMessage());

            return self::FAILURE;
        }

        $keep = max(1, (int) config('aaromaley.instagram.keep', 100));
        $reels = array_slice(array_values(array_filter($media, fn ($m) => ($m['media_product_type'] ?? '') === 'REELS'
            || ($m['media_type'] ?? '') === 'VIDEO')), 0, $keep);

        $disk = Storage::disk('public');
        $skus = $this->skuIndex();
        $seen = [];

        foreach ($reels as $m) {
            $id = (string) $m['id'];
            $seen[] = $id;
            $row = DB::table('aaromaley_reels')->where('media_id', $id)->first();

            $video = $row->video ?? null;
            if ((! $video || ! $disk->exists($video)) && ! empty($m['media_url'])) {
                $video = $this->download($m['media_url'], "reels/{$id}.mp4") ?? $video;
            }
            $cover = $row->cover ?? null;
            if ((! $cover || ! $disk->exists($cover)) && ! empty($m['thumbnail_url'])) {
                $cover = $this->download($m['thumbnail_url'], "reels/{$id}.jpg") ?? $cover;
            }

            $caption = (string) ($m['caption'] ?? '');
            $data = [
                'caption'     => $caption,
                'permalink'   => $m['permalink'] ?? null,
                'posted_at'   => \Illuminate\Support\Carbon::parse($m['timestamp'])->setTimezone(config('app.timezone')),
                'video'       => $video,
                'cover'       => $cover,
                'product_ids' => json_encode($this->matchProducts($caption, $skus)),
                'updated_at'  => now(),
            ];
            // "#nosite" in a caption keeps that reel off the website.
            if (stripos($caption, '#nosite') !== false) {
                $data['hidden'] = true;
            }

            if ($row) {
                DB::table('aaromaley_reels')->where('id', $row->id)->update($data);
            } else {
                DB::table('aaromaley_reels')->insert($data + ['media_id' => $id, 'hidden' => $data['hidden'] ?? false, 'created_at' => now()]);
                $this->line("new reel {$id}");
            }
        }

        // Deleted on Instagram, or older than the newest $keep reels: remove from the website and the disk.
        foreach (DB::table('aaromaley_reels')->whereNotIn('media_id', $seen)->get() as $old) {
            foreach ([$old->video, $old->cover] as $f) {
                if ($f) {
                    $disk->delete($f);
                }
            }
            DB::table('aaromaley_reels')->where('id', $old->id)->delete();
            $this->line("removed reel {$old->media_id}");
        }

        $this->forget();
        Cache::forget('aaromaley:alert:instagram-sync');
        $this->info(count($reels).' reels on the website.');

        return self::SUCCESS;
    }

    protected function checkToken(Instagram $ig, Notifier $notify): int
    {
        try {
            $d = $ig->tokenInfo();
        } catch (\Throwable $e) {
            $d = ['is_valid' => false, 'error' => ['message' => $e->getMessage()]];
        }

        if ($d === null) {
            $this->warn('META_APP_ID / META_APP_SECRET missing, cannot check the token.');

            return self::SUCCESS;
        }

        $how = "To fix it: open developers.facebook.com/tools/explorer, choose the app \"AI Page Manager\", "
            ."click Generate Access Token, log in and allow all, then send the new token to whoever looks after the website.";

        if (empty($d['is_valid'])) {
            $notify->alert('instagram-token', Notifier::WARNING, 'Instagram connection has stopped',
                "The website can no longer read your Instagram reels (".($d['error']['message'] ?? 'token not valid').").\n"
                ."The reels already on the website stay up.\n\n{$how}");
            $this->error('Token not valid.');

            return self::FAILURE;
        }

        foreach (['expires_at' => 'The Instagram token', 'data_access_expires_at' => "Meta's permission to read your Instagram"] as $k => $what) {
            $ts = (int) ($d[$k] ?? 0);
            if ($ts && $ts < now()->addDays(14)->timestamp) {
                $when = \Illuminate\Support\Carbon::createFromTimestamp($ts)->setTimezone('Asia/Kolkata')->format('j M Y');
                $notify->alert('instagram-token', Notifier::WARNING, 'Instagram connection needs renewing',
                    "{$what} runs out on {$when}. After that, new reels stop appearing on the website.\n\n{$how}");
                $this->warn("{$k} on {$when}");
            }
        }

        $this->info('Token valid. Expires: '.(($d['expires_at'] ?? 0) ? date('Y-m-d', $d['expires_at']) : 'never')
            .'; data access until: '.(($d['data_access_expires_at'] ?? 0) ? date('Y-m-d', $d['data_access_expires_at']) : 'n/a'));

        return self::SUCCESS;
    }

    protected function listReels(): int
    {
        $rows = DB::table('aaromaley_reels')->orderByDesc('posted_at')->get();
        $this->table(['id', 'posted', 'shown', 'video', 'products', 'caption'], $rows->map(fn ($r) => [
            $r->media_id, substr((string) $r->posted_at, 0, 10), $r->hidden ? 'hidden' : 'yes', $r->video ? 'yes' : 'no',
            implode(',', json_decode($r->product_ids ?: '[]', true)), mb_substr(str_replace("\n", ' ', (string) $r->caption), 0, 50),
        ])->all());

        return self::SUCCESS;
    }

    /** @return array<string, int> normalised SKU (letters and digits, upper case) => product id */
    protected function skuIndex(): array
    {
        $out = [];
        foreach (DB::table('products')->whereNull('parent_id')->whereNotNull('sku')->get(['id', 'sku']) as $p) {
            $k = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', $p->sku));
            if (strlen($k) >= 4) {
                $out[$k] = (int) $p->id;
            }
        }

        return $out;
    }

    /** @return int[] products whose SKU appears in the caption, in caption order */
    protected function matchProducts(string $caption, array $skus): array
    {
        preg_match_all('/[A-Za-z0-9][A-Za-z0-9_-]*/', $caption, $m);
        $ids = [];
        foreach ($m[0] as $word) {
            $k = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', $word));
            if (isset($skus[$k]) && ! in_array($skus[$k], $ids, true)) {
                $ids[] = $skus[$k];
            }
        }

        return $ids;
    }

    protected function download(string $url, string $path): ?string
    {
        $disk = Storage::disk('public');
        $tmp = $disk->path($path.'.part');
        @mkdir(dirname($tmp), 0775, true);

        try {
            $r = Http::timeout(180)->withOptions(['sink' => $tmp])->get($url);
            if (! $r->successful() || filesize($tmp) < 1000) {
                @unlink($tmp);

                return null;
            }
            rename($tmp, $disk->path($path));
            @chown($disk->path($path), 'www-data');
            @chown(dirname($disk->path($path)), 'www-data');

            return $path;
        } catch (\Throwable $e) {
            @unlink($tmp);
            $this->warn("download failed for {$path}: {$e->getMessage()}");

            return null;
        }
    }

    protected function forget(): void
    {
        Cache::forget('aaromaley:reels');
    }
}
