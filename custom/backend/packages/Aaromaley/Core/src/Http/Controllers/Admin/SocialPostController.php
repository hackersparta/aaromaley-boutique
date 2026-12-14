<?php

namespace Aaromaley\Core\Http\Controllers\Admin;

use Aaromaley\Core\Support\SocialCaption;
use Aaromaley\Core\Support\SocialPublisher;
use Aaromaley\Core\Support\SocialQueue;
use Aaromaley\Core\Support\SocialSettings;
use Illuminate\Http\Request;
use Illuminate\Routing\Controller;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/** Admin → Social Posts: products, queue, history and settings for Instagram + Facebook posts. */
class SocialPostController extends Controller
{
    public function index(Request $request, SocialPublisher $pub)
    {
        $tab = in_array($request->query('tab'), ['products', 'queue', 'history', 'settings'], true) ? $request->query('tab') : 'products';
        $settings = SocialSettings::all();
        $filter = $request->query('show', 'all');

        $data = [
            'tab' => $tab,
            'settings' => $settings,
            'filter' => $filter,
            'configured' => $pub->configured(),
            'paused' => (bool) $settings['paused'],
            'quota' => $pub->configured() ? $pub->quota() : null,
            'postedToday' => SocialSettings::postedOn(now()),
            'queuedCount' => DB::table('aaromaley_social_posts')->where('status', 'queued')->count(),
            'nextPost' => DB::table('aaromaley_social_posts')->where('status', 'queued')->orderBy('scheduled_at')->first(),
            'nextSlot' => SocialSettings::nextSlot(),
        ];

        if ($tab === 'products') {
            $state = SocialQueue::latestByProduct();
            $products = SocialCaption::products()->map(function ($p) use ($state, $settings) {
                $p->state = $state[$p->product_id] ?? ['queued' => null, 'posted' => null, 'reel' => null, 'failed' => null];
                $p->caption = SocialCaption::build($p, $settings);
                $p->image_urls = array_map(fn ($i) => '/storage/'.$i, $p->images);

                return $p;
            });
            $products = $products->filter(fn ($p) => match ($filter) {
                'not_posted' => ! $p->state['posted'] && ! $p->state['queued'],
                'queued' => (bool) $p->state['queued'],
                'posted' => (bool) $p->state['posted'],
                'out_of_stock' => $p->stock <= 0,
                default => true,
            })->values();
            $data['products'] = $products;
            $data['notPostedCount'] = count(SocialQueue::notPosted());
        }

        if ($tab === 'queue') {
            $data['queue'] = $this->withProducts(DB::table('aaromaley_social_posts')->whereIn('status', ['queued', 'publishing'])
                ->orderBy('scheduled_at')->orderBy('id')->get());
        }

        if ($tab === 'history') {
            $data['history'] = $this->withProducts(DB::table('aaromaley_social_posts')
                ->whereIn('status', ['posted', 'partial', 'failed', 'skipped', 'cancelled'])
                ->orderByRaw('COALESCE(posted_at, updated_at) DESC')->limit(200)->get());
        }

        return view('aaromaley::admin.social.index', $data);
    }

    /** Post a product right now (one click from the Products tab). */
    public function postNow(Request $request, SocialPublisher $pub)
    {
        $v = $this->validated($request);
        $s = SocialSettings::all();
        if (SocialSettings::postedOn(now()) >= max(1, (int) $s['max_per_day'])) {
            return back()->with('warning', 'Today\'s limit of '.$s['max_per_day'].' post(s) is reached. Schedule it, add it to the queue, or raise the limit in Settings.');
        }

        try {
            $id = SocialQueue::add($v['product_id'], $v['caption'], $v['images'], $v['platforms'], now(), 'manual');
            $r = $pub->publish($id);
        } catch (\Throwable $e) {
            return back()->with('error', $e->getMessage());
        }

        return $this->result($r);
    }

    /** Schedule at a chosen time, or add to the next free queue slot. */
    public function queue(Request $request)
    {
        $v = $this->validated($request);
        $at = null;
        if ($request->filled('at')) {
            $at = Carbon::parse($request->input('at'), SocialSettings::TZ)->setTimezone(config('app.timezone'));
            if ($at->isPast()) {
                return back()->with('error', 'That time has already passed.');
            }
        }

        try {
            $id = SocialQueue::add($v['product_id'], $v['caption'], $v['images'], $v['platforms'], $at, $at ? 'manual' : 'queue');
        } catch (\Throwable $e) {
            return back()->with('error', $e->getMessage());
        }
        $when = DB::table('aaromaley_social_posts')->where('id', $id)->value('scheduled_at');

        return back()->with('success', 'Scheduled for '.SocialSettings::label($when).'.');
    }

    public function queueAll()
    {
        $n = 0;
        foreach (SocialQueue::notPosted() as $pid) {
            try {
                SocialQueue::add((int) $pid);
                $n++;
            } catch (\Throwable) {
            }
        }

        return redirect()->route('admin.aaromaley.social.index', ['tab' => 'queue'])
            ->with('success', $n ? "{$n} products added to the queue." : 'Every product is already posted or queued.');
    }

    /** Edit a waiting post: caption, time, photos, platforms. */
    public function update(Request $request, int $id)
    {
        $post = DB::table('aaromaley_social_posts')->where('id', $id)->where('status', 'queued')->first();
        if (! $post) {
            return back()->with('error', 'This post is no longer waiting.');
        }
        $caption = trim((string) $request->input('caption'));
        if ($caption === '' || mb_strlen($caption) > 2200) {
            return back()->with('error', 'The caption must be 1 to 2,200 characters.');
        }
        if (preg_match_all('/#\w+/u', $caption) > 30) {
            return back()->with('error', 'Instagram allows at most 30 hashtags.');
        }
        $update = ['caption' => $caption, 'updated_at' => now()];
        if ($caption !== trim((string) $post->caption)) {
            $snap = json_decode((string) $post->price_snapshot, true) ?: [];
            $snap['auto'] = false; // the owner's own wording from now on (prices still refreshed)
            $update['price_snapshot'] = json_encode($snap, JSON_UNESCAPED_UNICODE);
        }
        if ($request->filled('at')) {
            $at = Carbon::parse($request->input('at'), SocialSettings::TZ)->setTimezone(config('app.timezone'));
            if ($at->isPast()) {
                return back()->with('error', 'That time has already passed.');
            }
            $update['scheduled_at'] = $at;
        }
        $platforms = array_values(array_intersect((array) $request->input('platforms', []), ['instagram', 'facebook']));
        if ($platforms) {
            $update['platforms'] = json_encode($platforms);
        }
        $images = $this->cleanImages((int) $post->product_id, (array) $request->input('images', []));
        if ($images) {
            $update['images'] = json_encode($images);
        }
        DB::table('aaromaley_social_posts')->where('id', $id)->update($update);

        return back()->with('success', 'Saved.');
    }

    public function move(Request $request, int $id)
    {
        SocialQueue::move($id, $request->input('dir') === 'up' ? 'up' : 'down');

        return back();
    }

    public function cancel(int $id)
    {
        DB::table('aaromaley_social_posts')->where('id', $id)->whereIn('status', ['queued', 'failed', 'partial'])
            ->update(['status' => 'cancelled', 'updated_at' => now()]);

        return back()->with('success', 'Removed.');
    }

    /** Post a waiting one right away, or retry a failed / half-done one. */
    public function postQueued(int $id, SocialPublisher $pub)
    {
        $post = DB::table('aaromaley_social_posts')->find($id);
        if (! $post || ! in_array($post->status, ['queued', 'failed', 'partial'], true)) {
            return back()->with('error', 'This post can\'t be posted now.');
        }
        if ($post->status === 'queued') {
            $s = SocialSettings::all();
            if (SocialSettings::postedOn(now()) >= max(1, (int) $s['max_per_day'])) {
                return back()->with('warning', 'Today\'s limit of '.$s['max_per_day'].' post(s) is reached. Raise it in Settings to post more today.');
            }
        }
        try {
            $r = $pub->publish($id);
        } catch (\Throwable $e) {
            return back()->with('error', $e->getMessage());
        }

        return $this->result($r);
    }

    public function pause()
    {
        $paused = ! SocialSettings::get('paused');
        SocialSettings::save(['paused' => $paused]);

        return back()->with('success', $paused ? 'Posting paused. Nothing goes out until you resume.' : 'Posting resumed.');
    }

    public function import(SocialPublisher $pub)
    {
        try {
            [$posts, $reels] = $pub->importExisting();
            $pub->refreshStats();
        } catch (\Throwable $e) {
            return back()->with('error', 'Instagram: '.$e->getMessage());
        }

        return back()->with('success', "Checked Instagram: {$posts} earlier photo posts and {$reels} reels with product codes recorded.");
    }

    public function settings(Request $request)
    {
        $days = array_values(array_filter(array_map('intval', (array) $request->input('days', [])), fn ($d) => $d >= 1 && $d <= 7));
        $times = SocialSettings::cleanTimes(preg_split('/[,\s]+(?=\d)/', (string) $request->input('times', '')) ?: []);
        $platforms = array_values(array_intersect((array) $request->input('platforms', []), ['instagram', 'facebook']));
        $template = trim(str_replace("\r\n", "\n", (string) $request->input('template', '')));

        if (! $days || ! $times || ! $platforms) {
            return back()->with('error', 'Choose at least one day, one time and one platform.');
        }

        $before = SocialSettings::all();
        $new = [
            'days' => $days,
            'times' => $times,
            'max_per_day' => max(1, min(25, (int) $request->input('max_per_day', 1))),
            'platforms' => $platforms,
            'template' => $template !== '' ? $template : SocialSettings::DEFAULT_TEMPLATE,
            'hashtags' => trim(preg_replace('/\s+/', ' ', (string) $request->input('hashtags', ''))),
            'fabric_hashtag' => $request->boolean('fabric_hashtag'),
            'return_text' => trim((string) $request->input('return_text', '')),
            'no_repeat_days' => max(0, min(365, (int) $request->input('no_repeat_days', 60))),
            'auto_queue_new' => $request->boolean('auto_queue_new'),
            'skip_out_of_stock' => $request->boolean('skip_out_of_stock'),
            'photos' => max(1, min(10, (int) $request->input('photos', 2))),
        ];
        if ($new['auto_queue_new'] && ! $before['auto_queue_new']) {
            $new['auto_queue_since'] = now()->toDateTimeString(); // only products added from now on
        }
        SocialSettings::save($new);

        $msg = 'Settings saved.';
        if ($before['days'] != $new['days'] || $before['times'] != $new['times'] || $before['max_per_day'] != $new['max_per_day']) {
            $n = SocialQueue::respread();
            $msg .= $n ? " {$n} waiting posts moved to the new times." : '';
        }

        return back()->with('success', $msg);
    }

    /** Message after a post attempt. */
    protected function result(object $r)
    {
        $links = array_filter([$r->ig_permalink ? 'Instagram' : null, $r->fb_permalink || $r->fb_post_id ? 'Facebook' : null]);

        return match ($r->status) {
            'posted' => back()->with('success', $r->sku.' is posted on '.implode(' and ', $links).'.'),
            'partial' => back()->with('warning', $r->sku.' is posted on '.implode(' and ', $links).' only. '.$r->error.' Use Retry in History.'),
            default => back()->with('error', 'Not posted. '.$r->error),
        };
    }

    protected function validated(Request $request): array
    {
        $pid = (int) $request->input('product_id');
        if (! $pid) {
            abort(422, 'Product missing.');
        }
        $platforms = array_values(array_intersect((array) $request->input('platforms', []), ['instagram', 'facebook']));
        $caption = str_replace("\r\n", "\n", (string) $request->input('caption', ''));

        return [
            'product_id' => $pid,
            'caption' => trim($caption) === '' ? null : $caption,
            'images' => $this->cleanImages($pid, (array) $request->input('images', [])) ?: null,
            'platforms' => $platforms ?: null,
        ];
    }

    /** Only this product's own photos, in the product's order. */
    protected function cleanImages(int $productId, array $chosen): array
    {
        $own = DB::table('product_images')->where('product_id', $productId)->orderBy('position')->orderBy('id')->pluck('path')->all();

        return array_values(array_slice(array_filter($own, fn ($p) => in_array($p, $chosen, true)), 0, 10));
    }

    protected function withProducts($rows)
    {
        $names = DB::table('product_flat')->where('locale', 'en')->where('channel', 'default')
            ->whereIn('product_id', $rows->pluck('product_id')->filter())->pluck('name', 'product_id');
        $images = DB::table('product_images')->whereIn('product_id', $rows->pluck('product_id')->filter())
            ->orderBy('position')->orderBy('id')->get(['product_id', 'path'])->groupBy('product_id');

        return $rows->map(function ($r) use ($names, $images) {
            $r->name = $names[$r->product_id] ?? $r->sku;
            $r->chosen = json_decode((string) $r->images, true) ?: [];
            $r->all_images = collect($images[$r->product_id] ?? [])->pluck('path')->all();
            $r->platform_list = json_decode((string) $r->platforms, true) ?: [];

            return $r;
        });
    }
}
