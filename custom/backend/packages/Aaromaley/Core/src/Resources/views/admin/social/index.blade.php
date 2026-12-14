@php
    use Aaromaley\Core\Support\SocialSettings as SS;
    use Aaromaley\Core\Support\SocialCaption as SC;
    $tabs = ['products' => 'Products', 'queue' => 'Queue', 'history' => 'History', 'settings' => 'Settings'];
    $dayNames = [1 => 'Mon', 2 => 'Tue', 3 => 'Wed', 4 => 'Thu', 5 => 'Fri', 6 => 'Sat', 7 => 'Sun'];
    $local = fn ($t) => $t ? \Illuminate\Support\Carbon::parse($t)->setTimezone(SS::TZ)->format('Y-m-d\TH:i') : '';
    $plat = fn ($list) => implode(' + ', array_map(fn ($p) => $p === 'instagram' ? 'Instagram' : 'Facebook', $list));
@endphp

<x-admin::layouts>
    <x-slot:title>Social Posts</x-slot>

    @push('styles')
    <style>
        .sp { --g:#17483B; --g2:#1d5444; --gold:#B8924A; --iv:#FAF6EE; --line:#e5e7eb; color:#1f2937; }
        .dark .sp { color:#e5e7eb; --line:#374151; }
        .sp h1 { font-size:20px; font-weight:700; }
        .sp .bar { display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin:10px 0 14px; }
        .sp .chip { border:1px solid var(--line); border-radius:999px; padding:4px 12px; font-size:13px; background:#fff; }
        .dark .sp .chip, .dark .sp .card, .dark .sp table, .dark .sp .row { background:#111827; }
        .sp .chip.on { border-color:#16a34a; color:#166534; background:#f0fdf4; }
        .sp .chip.off { border-color:#dc2626; color:#991b1b; background:#fef2f2; }
        .sp .tabs { display:flex; gap:4px; border-bottom:2px solid var(--line); margin-bottom:14px; }
        .sp .tabs a { padding:8px 16px; font-weight:600; font-size:14px; color:#6b7280; border-bottom:3px solid transparent; margin-bottom:-2px; }
        .sp .tabs a.act { color:var(--g); border-bottom-color:var(--gold); }
        .dark .sp .tabs a.act { color:#86efac; }
        .sp .btn { display:inline-flex; align-items:center; gap:6px; border-radius:8px; padding:7px 14px; font-size:13px; font-weight:600; border:1px solid var(--line); background:#fff; color:#1f2937; cursor:pointer; }
        .sp .btn:hover { border-color:var(--g); }
        .sp .btn.pri { background:linear-gradient(135deg,var(--g2),var(--g)); color:#fff; border-color:var(--g); }
        .sp .btn.gold { background:var(--gold); color:#fff; border-color:var(--gold); }
        .sp .btn.red { color:#b91c1c; }
        .sp .btn.sm { padding:4px 10px; font-size:12px; }
        .sp .card { background:#fff; border:1px solid var(--line); border-radius:10px; padding:14px; }
        .sp .row { background:#fff; border:1px solid var(--line); border-radius:10px; margin-bottom:8px; }
        .sp .row > summary, .sp .row > .head { display:flex; gap:12px; align-items:center; padding:10px 12px; cursor:pointer; list-style:none; }
        .sp .row > summary::-webkit-details-marker { display:none; }
        .sp .row[open] > summary { border-bottom:1px solid var(--line); }
        .sp .thumb { width:52px; height:65px; object-fit:cover; border-radius:6px; background:#f3f4f6; flex:none; }
        .sp .grow { flex:1; min-width:0; }
        .sp .name { font-weight:600; }
        .sp .muted { color:#6b7280; font-size:12px; }
        .sp .badge { display:inline-block; font-size:11px; font-weight:600; padding:2px 8px; border-radius:999px; margin:2px 4px 2px 0; }
        .sp .b-posted { background:#dcfce7; color:#166534; } .sp .b-queued { background:#e0f2fe; color:#075985; }
        .sp .b-never { background:#f3f4f6; color:#4b5563; } .sp .b-failed { background:#fee2e2; color:#991b1b; }
        .sp .b-reel { background:#fdf4e3; color:#8a6420; } .sp .b-partial { background:#fef3c7; color:#92400e; }
        .sp .b-skipped, .sp .b-cancelled { background:#f3f4f6; color:#6b7280; } .sp .b-stock { background:#fee2e2; color:#991b1b; }
        .sp .body { padding:14px; display:grid; grid-template-columns: minmax(220px, 340px) 1fr; gap:18px; }
        @media (max-width: 900px) { .sp .body { grid-template-columns:1fr; } }
        .sp .photos { display:flex; flex-wrap:wrap; gap:8px; }
        .sp .photos label { position:relative; cursor:pointer; }
        .sp .photos img { width:72px; height:90px; object-fit:cover; border-radius:6px; border:3px solid transparent; opacity:.55; }
        .sp .photos input { position:absolute; opacity:0; }
        .sp .photos input:checked + img { border-color:var(--gold); opacity:1; }
        .sp .photos .n { position:absolute; top:4px; left:6px; font-size:11px; font-weight:700; color:#fff; text-shadow:0 0 3px #000; }
        .sp textarea, .sp input[type=text], .sp input[type=number], .sp input[type=datetime-local] { width:100%; border:1px solid var(--line); border-radius:8px; padding:8px 10px; font-size:13px; background:#fff; color:#111827; }
        .sp textarea { min-height:240px; line-height:1.45; font-family:inherit; }
        .sp .actions { display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin-top:10px; }
        .sp .actions input[type=datetime-local] { width:auto; }
        .sp .count { font-size:12px; color:#6b7280; text-align:right; }
        .sp .count.bad { color:#b91c1c; font-weight:700; }
        .sp .filters a { font-size:13px; padding:4px 12px; border-radius:999px; border:1px solid var(--line); }
        .sp .filters a.act { background:var(--g); color:#fff; border-color:var(--g); }
        .sp table { width:100%; border-collapse:collapse; background:#fff; border:1px solid var(--line); border-radius:10px; overflow:hidden; font-size:13px; }
        .sp th, .sp td { padding:9px 10px; border-bottom:1px solid var(--line); text-align:left; vertical-align:top; }
        .sp th { font-size:12px; color:#6b7280; font-weight:600; background:#f9fafb; }
        .dark .sp th { background:#1f2937; }
        .sp a.link { color:#0369a1; text-decoration:underline; }
        .sp .grid2 { display:grid; grid-template-columns:repeat(auto-fit,minmax(280px,1fr)); gap:14px; }
        .sp .field { margin-bottom:14px; } .sp .field > b { display:block; font-size:13px; margin-bottom:5px; }
        .sp .hint { font-size:12px; color:#6b7280; margin-top:4px; }
        .sp .checks label { display:inline-flex; align-items:center; gap:5px; margin:0 12px 6px 0; font-size:13px; }
        .sp .warn { background:#fef3c7; border:1px solid #fcd34d; color:#92400e; border-radius:8px; padding:10px 12px; margin-bottom:12px; font-size:13px; }
        .sp pre.preview { white-space:pre-wrap; font-family:inherit; font-size:13px; background:var(--iv); color:#1f2937; border-radius:8px; padding:12px; border:1px solid #eadfca; }
    </style>
    @endpush

    <div class="sp" v-pre>
        <div class="flex items-center justify-between gap-4 max-sm:flex-wrap">
            <h1>Social Posts <span class="muted" style="font-weight:400">· Instagram + Facebook</span></h1>
            <form method="POST" action="{{ route('admin.aaromaley.social.pause') }}">@csrf
                <button class="btn {{ $paused ? 'pri' : '' }}" type="submit" data-confirm="{{ $paused ? 'Resume automatic posting?' : 'Pause all automatic posting? Waiting posts stay in the queue.' }}">
                    {{ $paused ? '▶ Resume posting' : '⏸ Pause posting' }}
                </button>
            </form>
        </div>

        <div class="bar">
            <span class="chip {{ $paused ? 'off' : 'on' }}">Automatic posting: {{ $paused ? 'Paused' : 'On' }}</span>
            <span class="chip">Posted today: {{ $postedToday }} of {{ $settings['max_per_day'] }}</span>
            <span class="chip">Waiting in queue: {{ $queuedCount }}</span>
            @if ($nextPost)
                <span class="chip">Next: {{ $nextPost->sku }} · {{ SS::label($nextPost->scheduled_at) }}</span>
            @endif
            @if ($quota)
                <span class="chip">Instagram limit: {{ $quota['used'] }} of {{ $quota['limit'] }} used (24 h)</span>
            @endif
        </div>

        @unless ($configured)
            <div class="warn">Instagram is not connected on this server, so nothing can be posted.</div>
        @endunless

        <nav class="tabs">
            @foreach ($tabs as $k => $label)
                <a href="{{ route('admin.aaromaley.social.index', ['tab' => $k]) }}" class="{{ $tab === $k ? 'act' : '' }}">{{ $label }}</a>
            @endforeach
        </nav>

        {{-- ============================== PRODUCTS ============================== --}}
        @if ($tab === 'products')
            <div class="bar" style="justify-content:space-between">
                <div class="filters bar" style="margin:0">
                    @foreach (['all' => 'All', 'not_posted' => 'Not posted', 'queued' => 'Queued', 'posted' => 'Posted', 'out_of_stock' => 'Out of stock'] as $k => $label)
                        <a href="{{ route('admin.aaromaley.social.index', ['tab' => 'products', 'show' => $k]) }}" class="{{ $filter === $k ? 'act' : '' }}">{{ $label }}</a>
                    @endforeach
                </div>
                <div class="bar" style="margin:0">
                    <form method="POST" action="{{ route('admin.aaromaley.social.import') }}">@csrf
                        <button class="btn" type="submit">↻ Check Instagram for earlier posts</button>
                    </form>
                    <form method="POST" action="{{ route('admin.aaromaley.social.queue_all') }}">@csrf
                        <button class="btn gold" type="submit" {{ $notPostedCount ? '' : 'disabled' }}
                            data-confirm="Add all {{ $notPostedCount }} not-posted products to the queue? They go out one by one at your posting times.">
                            Queue all not posted ({{ $notPostedCount }})
                        </button>
                    </form>
                </div>
            </div>

            @forelse ($products as $p)
                @php $st = $p->state; @endphp
                <details class="row">
                    <summary>
                        <img class="thumb" src="{{ $p->image_urls[0] ?? '' }}" alt="" loading="lazy">
                        <div class="grow">
                            <div class="name">{{ $p->name }}</div>
                            <div class="muted">{{ $p->sku }} · {{ SC::inr($p->selling) }}@if($p->mrp > $p->selling) <s>{{ SC::inr($p->mrp) }}</s>@endif · Stock {{ $p->stock }} · {{ count($p->images) }} photos</div>
                            <div>
                                @if ($st['posted'])
                                    <span class="badge b-posted">Posted {{ SS::label($st['posted']->posted_at, 'j M Y') }}{{ $st['posted']->source === 'imported' ? ' (earlier)' : '' }}</span>
                                    @if ($st['posted']->ig_permalink)<a class="link muted" href="{{ $st['posted']->ig_permalink }}" target="_blank" rel="noopener">Instagram</a>@endif
                                    @if ($st['posted']->fb_permalink) · <a class="link muted" href="{{ $st['posted']->fb_permalink }}" target="_blank" rel="noopener">Facebook</a>@endif
                                @endif
                                @if ($st['queued'])
                                    <span class="badge b-queued">Queued · {{ SS::label($st['queued']->scheduled_at) }}</span>
                                @endif
                                @if (! $st['posted'] && ! $st['queued'])
                                    <span class="badge b-never">Never posted</span>
                                @endif
                                @if ($st['reel'])
                                    <span class="badge b-reel">Has a reel</span>
                                @endif
                                @if ($st['failed'] && ! $st['posted'])
                                    <span class="badge b-failed">Last try failed</span>
                                @endif
                                @if ($p->stock <= 0)
                                    <span class="badge b-stock">Out of stock</span>
                                @endif
                            </div>
                        </div>
                        <span class="btn sm">Preview &amp; post ▾</span>
                    </summary>

                    <form method="POST" action="{{ route('admin.aaromaley.social.queue') }}" class="body">
                        @csrf
                        <input type="hidden" name="product_id" value="{{ $p->product_id }}">
                        <div>
                            <b style="font-size:13px">Photos</b> <span class="muted">(gold = in the post, in this order; up to 10)</span>
                            <div class="photos" style="margin-top:6px">
                                @foreach ($p->images as $i => $path)
                                    <label title="Photo {{ $i + 1 }}">
                                        <input type="checkbox" name="images[]" value="{{ $path }}" {{ $i < $settings['photos'] ? 'checked' : '' }}>
                                        <img src="/storage/{{ $path }}" alt="" loading="lazy"><span class="n">{{ $i + 1 }}</span>
                                    </label>
                                @endforeach
                            </div>
                            <div class="checks" style="margin-top:12px">
                                <b style="font-size:13px;display:block;margin-bottom:4px">Post on</b>
                                <label><input type="checkbox" name="platforms[]" value="instagram" {{ in_array('instagram', $settings['platforms']) ? 'checked' : '' }}> Instagram</label>
                                <label><input type="checkbox" name="platforms[]" value="facebook" {{ in_array('facebook', $settings['platforms']) ? 'checked' : '' }}> Facebook</label>
                            </div>
                            @if ($st['posted'])
                                <div class="warn" style="margin-top:10px">Already posted on {{ SS::label($st['posted']->posted_at, 'j M Y') }}. Posting again is allowed.</div>
                            @endif
                        </div>
                        <div>
                            <b style="font-size:13px">Caption</b> <span class="muted">(edit freely. Untouched captions use the live price at posting time.)</span>
                            <textarea name="caption" data-count>{{ $p->caption }}</textarea>
                            <div class="count"></div>
                            <div class="actions">
                                <button class="btn pri" type="submit" formaction="{{ route('admin.aaromaley.social.post_now') }}"
                                    data-confirm="Post {{ $p->sku }} on Instagram/Facebook right now? It will be public immediately.">Post now</button>
                                <button class="btn gold" type="submit">Add to queue</button>
                                <span class="muted">or at</span>
                                <input type="datetime-local" name="at" value="" min="{{ now()->setTimezone(SS::TZ)->format('Y-m-d\TH:i') }}">
                                <button class="btn" type="submit" data-needs-time>Schedule</button>
                            </div>
                            <div class="hint">Add to queue = next free posting time ({{ SS::label($nextSlot) }}).</div>
                        </div>
                    </form>
                </details>
            @empty
                <div class="card muted">No products here.</div>
            @endforelse
        @endif

        {{-- ============================== QUEUE ============================== --}}
        @if ($tab === 'queue')
            @if ($paused)
                <div class="warn">Posting is paused. These posts wait until you press Resume.</div>
            @endif
            @forelse ($queue as $q)
                <details class="row">
                    <summary>
                        <img class="thumb" src="{{ isset($q->chosen[0]) ? '/storage/'.$q->chosen[0] : '' }}" alt="">
                        <div class="grow">
                            <div class="name">{{ SS::label($q->scheduled_at) }}</div>
                            <div>{{ $q->name }} <span class="muted">· {{ $q->sku }} · {{ count($q->chosen) }} photos · {{ $plat($q->platform_list) }}</span></div>
                            <div>
                                @if ($q->status === 'publishing')<span class="badge b-queued">Posting now…</span>@endif
                                <span class="badge b-never">{{ ['manual' => 'Scheduled by you', 'queue' => 'Queue', 'auto' => 'New product (auto)'][$q->source] ?? $q->source }}</span>
                            </div>
                        </div>
                        @if ($q->status === 'queued')
                            <form method="POST" action="{{ route('admin.aaromaley.social.move', $q->id) }}">@csrf<input type="hidden" name="dir" value="up"><button class="btn sm" title="Earlier">↑</button></form>
                            <form method="POST" action="{{ route('admin.aaromaley.social.move', $q->id) }}">@csrf<input type="hidden" name="dir" value="down"><button class="btn sm" title="Later">↓</button></form>
                            <form method="POST" action="{{ route('admin.aaromaley.social.post_queued', $q->id) }}">@csrf<button class="btn sm pri" data-confirm="Post {{ $q->sku }} right now?">Post now</button></form>
                            <form method="POST" action="{{ route('admin.aaromaley.social.cancel', $q->id) }}">@csrf<button class="btn sm red" data-confirm="Remove {{ $q->sku }} from the queue?">Remove</button></form>
                            <span class="btn sm">Edit ▾</span>
                        @endif
                    </summary>
                    @if ($q->status === 'queued')
                        <form method="POST" action="{{ route('admin.aaromaley.social.update', $q->id) }}" class="body">
                            @csrf
                            <div>
                                <b style="font-size:13px">Photos</b>
                                <div class="photos" style="margin-top:6px">
                                    @foreach ($q->all_images as $i => $path)
                                        <label><input type="checkbox" name="images[]" value="{{ $path }}" {{ in_array($path, $q->chosen) ? 'checked' : '' }}>
                                            <img src="/storage/{{ $path }}" alt="" loading="lazy"><span class="n">{{ $i + 1 }}</span></label>
                                    @endforeach
                                </div>
                                <div class="checks" style="margin-top:12px">
                                    <label><input type="checkbox" name="platforms[]" value="instagram" {{ in_array('instagram', $q->platform_list) ? 'checked' : '' }}> Instagram</label>
                                    <label><input type="checkbox" name="platforms[]" value="facebook" {{ in_array('facebook', $q->platform_list) ? 'checked' : '' }}> Facebook</label>
                                </div>
                                <div class="field" style="margin-top:12px"><b>Time</b>
                                    <input type="datetime-local" name="at" value="{{ $local($q->scheduled_at) }}">
                                </div>
                            </div>
                            <div>
                                <b style="font-size:13px">Caption</b>
                                <textarea name="caption" data-count>{{ $q->caption }}</textarea>
                                <div class="count"></div>
                                <div class="actions"><button class="btn pri" type="submit">Save</button></div>
                            </div>
                        </form>
                    @endif
                </details>
            @empty
                <div class="card muted">The queue is empty. Use “Add to queue” or “Queue all not posted” on the Products tab.</div>
            @endforelse
        @endif

        {{-- ============================== HISTORY ============================== --}}
        @if ($tab === 'history')
            <div class="hint" style="margin-bottom:8px">Likes and comments are from Instagram and refresh every morning.</div>
            <table>
                <thead><tr><th>When</th><th>Product</th><th>Status</th><th>Links</th><th>Likes</th><th>Comments</th><th></th></tr></thead>
                <tbody>
                @forelse ($history as $h)
                    <tr>
                        <td>{{ SS::label($h->posted_at ?? $h->updated_at) }}</td>
                        <td>{{ $h->name }}<div class="muted">{{ $h->sku }}{{ $h->source === 'imported' ? ' · posted earlier'.($h->ig_type === 'REEL' ? ' (reel)' : '') : '' }}</div></td>
                        <td>
                            <span class="badge b-{{ $h->status }}">{{ ['posted' => 'Posted', 'partial' => 'Half done', 'failed' => 'Failed', 'skipped' => 'Skipped', 'cancelled' => 'Removed'][$h->status] ?? $h->status }}</span>
                            @if ($h->error)<div class="muted" style="max-width:360px">{{ $h->error }}</div>@endif
                        </td>
                        <td>
                            @if ($h->ig_permalink)<a class="link" href="{{ $h->ig_permalink }}" target="_blank" rel="noopener">Instagram</a>@endif
                            @if ($h->fb_permalink)<br><a class="link" href="{{ $h->fb_permalink }}" target="_blank" rel="noopener">Facebook</a>@endif
                        </td>
                        <td>{{ $h->likes ?? '–' }}</td>
                        <td>{{ $h->comments ?? '–' }}</td>
                        <td>
                            @if (in_array($h->status, ['failed', 'partial']))
                                <form method="POST" action="{{ route('admin.aaromaley.social.post_queued', $h->id) }}">@csrf
                                    <button class="btn sm pri" data-confirm="Try posting {{ $h->sku }} again{{ $h->status === 'partial' ? ' (only where it failed)' : '' }}? If it says 'stopped part-way', check Instagram first.">Retry</button>
                                </form>
                            @endif
                        </td>
                    </tr>
                @empty
                    <tr><td colspan="7" class="muted">Nothing posted yet.</td></tr>
                @endforelse
                </tbody>
            </table>
        @endif

        {{-- ============================== SETTINGS ============================== --}}
        @if ($tab === 'settings')
            <form method="POST" action="{{ route('admin.aaromaley.social.settings') }}">
                @csrf
                <div class="grid2">
                    <div class="card">
                        <div class="field"><b>Posting days</b>
                            <div class="checks">
                                @foreach ($dayNames as $n => $d)
                                    <label><input type="checkbox" name="days[]" value="{{ $n }}" {{ in_array($n, $settings['days']) ? 'checked' : '' }}> {{ $d }}</label>
                                @endforeach
                            </div>
                        </div>
                        <div class="field"><b>Posting times (India time)</b>
                            <input type="text" name="times" value="{{ implode(', ', $settings['times']) }}" placeholder="19:00, 11:00">
                            <div class="hint">24-hour times, separated by commas. Example: 11:00, 19:00</div>
                        </div>
                        <div class="field"><b>Most posts per day</b>
                            <input type="number" name="max_per_day" min="1" max="25" value="{{ $settings['max_per_day'] }}" style="width:110px">
                            <div class="hint">Counts “Post now” too. Instagram's own limit is about 100 a day.</div>
                        </div>
                        <div class="field"><b>Post on</b>
                            <div class="checks">
                                <label><input type="checkbox" name="platforms[]" value="instagram" {{ in_array('instagram', $settings['platforms']) ? 'checked' : '' }}> Instagram</label>
                                <label><input type="checkbox" name="platforms[]" value="facebook" {{ in_array('facebook', $settings['platforms']) ? 'checked' : '' }}> Facebook</label>
                            </div>
                        </div>
                        <div class="field"><b>Photos per post</b>
                            <input type="number" name="photos" min="1" max="10" value="{{ $settings['photos'] }}" style="width:110px">
                            <div class="hint">Photos 1 to N of the product (you can change them per post).</div>
                        </div>
                        <div class="field"><b>Don't post the same saree again within</b>
                            <input type="number" name="no_repeat_days" min="0" max="365" value="{{ $settings['no_repeat_days'] }}" style="width:110px"> days
                            <div class="hint">For the queue. “Post now” and your own scheduled posts are not blocked.</div>
                        </div>
                        <div class="field checks">
                            <label><input type="checkbox" name="auto_queue_new" value="1" {{ $settings['auto_queue_new'] ? 'checked' : '' }}> Put new products in the queue by themselves</label><br>
                            <label><input type="checkbox" name="skip_out_of_stock" value="1" {{ $settings['skip_out_of_stock'] ? 'checked' : '' }}> Skip a product that is out of stock at posting time</label>
                        </div>
                    </div>

                    <div class="card">
                        <div class="field"><b>Caption template</b>
                            <textarea name="template" style="min-height:200px">{{ $settings['template'] }}</textarea>
                            <div class="hint">Fill-ins: {description} {perfect_for} {name} {fabric} {price} {mrp} {price_line} {code} {link} {hashtags}</div>
                        </div>
                        <div class="field"><b>Return wording (in the price line)</b>
                            <input type="text" name="return_text" value="{{ $settings['return_text'] }}">
                        </div>
                        <div class="field"><b>Hashtags</b>
                            <input type="text" name="hashtags" value="{{ $settings['hashtags'] }}">
                            <label class="checks" style="display:block;margin-top:6px"><input type="checkbox" name="fabric_hashtag" value="1" {{ $settings['fabric_hashtag'] ? 'checked' : '' }}> Add one hashtag for the fabric (e.g. #KanchiCotton) and #BridalSaree for bridal pieces</label>
                        </div>
                        @php $sample = \Aaromaley\Core\Support\SocialCaption::products()->first(); @endphp
                        @if ($sample)
                            <div class="field"><b>Preview with the saved settings ({{ $sample->sku }})</b>
                                <pre class="preview">{{ \Aaromaley\Core\Support\SocialCaption::build($sample, $settings) }}</pre>
                            </div>
                        @endif
                    </div>
                </div>
                <div class="actions"><button class="btn pri" type="submit">Save settings</button></div>
            </form>
        @endif
    </div>

    @pushOnce('scripts')
    <script>
        (function () {
            // Confirm before anything goes public or is removed.
            document.addEventListener('click', function (e) {
                var b = e.target.closest('.sp [data-confirm]');
                if (b && !window.confirm(b.getAttribute('data-confirm'))) { e.preventDefault(); e.stopPropagation(); }
                var t = e.target.closest('.sp [data-needs-time]');
                if (t) {
                    var input = t.form.querySelector('input[name=at]');
                    if (!input.value) { e.preventDefault(); input.focus(); alert('Choose a date and time first.'); }
                }
                // "Add to queue" and "Post now" ignore any time typed in.
                var s = e.target.closest('.sp button[type=submit]');
                if (s && s.form && !s.hasAttribute('data-needs-time') && s.form.querySelector('input[name=at]') && s.form.action.indexOf('/update') === -1) {
                    s.form.querySelector('input[name=at]').value = '';
                }
            }, true);
            // Caption length (Instagram: 2,200 characters, 30 hashtags).
            function count(t) {
                var out = t.parentNode.querySelector('.count'); if (!out) return;
                var n = t.value.length, h = (t.value.match(/#[\p{L}\p{N}_]+/gu) || []).length;
                out.textContent = n + ' / 2,200 characters · ' + h + ' / 30 hashtags';
                out.className = 'count' + (n > 2200 || h > 30 ? ' bad' : '');
            }
            document.querySelectorAll('.sp textarea[data-count]').forEach(function (t) { count(t); t.addEventListener('input', function () { count(t); }); });
        })();
    </script>
    @endPushOnce
</x-admin::layouts>
