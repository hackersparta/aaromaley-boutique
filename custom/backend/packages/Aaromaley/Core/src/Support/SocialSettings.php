<?php

namespace Aaromaley\Core\Support;

use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Settings for Admin → Social Posts (kept in aaromaley_kv under "social"), and the posting-slot calendar.
 * All times are India time (Asia/Kolkata).
 */
class SocialSettings
{
    public const TZ = 'Asia/Kolkata';

    public const KEY = 'social';

    public const DEFAULT_TEMPLATE = "{description}\n\n{perfect_for}\n\n{price_line}\n\nCode: {code}\n\nShop now 👉 {link}\n\n{hashtags}";

    public static function defaults(): array
    {
        return [
            'paused'            => false,
            'days'              => [1, 2, 3, 4, 5, 6, 7],   // ISO weekday: 1 = Monday ... 7 = Sunday
            'times'             => ['19:00'],
            'max_per_day'       => 1,
            'platforms'         => ['instagram', 'facebook'],
            'template'          => self::DEFAULT_TEMPLATE,
            'hashtags'          => '#AaromaleyBoutique #SareeLove #SareesOfInstagram #ChennaiSarees',
            'fabric_hashtag'    => true,
            'return_text'       => '7-day return or exchange',
            'no_repeat_days'    => 60,
            'auto_queue_new'    => true,
            'auto_queue_since'  => null,    // products created after this are queued by themselves
            'skip_out_of_stock' => true,
            'photos'            => 2,       // photos per post by default (1 and 2)
        ];
    }

    public static function all(): array
    {
        $row = DB::table('aaromaley_kv')->where('key', self::KEY)->value('value');

        return array_replace(self::defaults(), $row ? (json_decode($row, true) ?: []) : []);
    }

    public static function get(string $key)
    {
        return self::all()[$key] ?? null;
    }

    public static function save(array $values): void
    {
        $merged = array_replace(self::all(), $values);
        DB::table('aaromaley_kv')->updateOrInsert(['key' => self::KEY], [
            'value'      => json_encode($merged, JSON_UNESCAPED_UNICODE),
            'updated_at' => now(),
            'created_at' => now(),
        ]);
    }

    /** Clean the times list: "7:00 pm", "19:00" -> "19:00", sorted, no duplicates. */
    public static function cleanTimes(array $times): array
    {
        $out = [];
        foreach ($times as $t) {
            $t = trim((string) $t);
            if ($t === '') {
                continue;
            }
            try {
                $out[] = Carbon::parse($t, self::TZ)->format('H:i');
            } catch (\Throwable) {
                // ignore what isn't a time
            }
        }
        $out = array_values(array_unique($out));
        sort($out);

        return $out;
    }

    /**
     * The next free posting slot (India time, returned in app time) after $after, that has room under the
     * daily limit. $taken: scheduled_at values already used by waiting posts.
     */
    public static function nextSlot(?Carbon $after = null, ?array $taken = null): Carbon
    {
        $s = self::all();
        $after = ($after ?? now())->copy()->setTimezone(self::TZ);
        $times = $s['times'] ?: ['19:00'];
        $days = $s['days'] ?: [1, 2, 3, 4, 5, 6, 7];
        $max = max(1, (int) $s['max_per_day']);

        $taken ??= DB::table('aaromaley_social_posts')->where('status', 'queued')->whereNotNull('scheduled_at')
            ->pluck('scheduled_at')->all();
        $taken = collect($taken)->map(fn ($t) => Carbon::parse($t)->setTimezone(self::TZ));
        $perDay = $taken->groupBy(fn ($t) => $t->format('Y-m-d'))->map->count();
        $usedSlots = $taken->map(fn ($t) => $t->format('Y-m-d H:i'))->flip();

        // Posts already made today count against today's limit too.
        $postedToday = self::postedOn($after);

        for ($d = 0; $d < 400; $d++) {
            $day = $after->copy()->startOfDay()->addDays($d);
            if (! in_array((int) $day->isoWeekday(), array_map('intval', $days), true)) {
                continue;
            }
            $count = ($perDay[$day->format('Y-m-d')] ?? 0) + ($d === 0 ? $postedToday : 0);
            foreach ($times as $time) {
                if ($count >= $max) {
                    break;
                }
                [$h, $m] = array_map('intval', explode(':', $time));
                $slot = $day->copy()->setTime($h, $m);
                if ($slot->lessThanOrEqualTo($after) || isset($usedSlots[$slot->format('Y-m-d H:i')])) {
                    continue;
                }

                return $slot->setTimezone(config('app.timezone'));
            }
        }

        return $after->copy()->addDay()->setTimezone(config('app.timezone'));
    }

    /** Posts that went out (fully or partly) on the given India-time day. */
    public static function postedOn(Carbon $day): int
    {
        $d = $day->copy()->setTimezone(self::TZ);

        return DB::table('aaromaley_social_posts')->whereIn('status', ['posted', 'partial'])->where('source', '!=', 'imported')
            ->whereBetween('posted_at', [
                $d->copy()->startOfDay()->setTimezone(config('app.timezone')),
                $d->copy()->endOfDay()->setTimezone(config('app.timezone')),
            ])->count();
    }

    /** India-time label for a stored time. */
    public static function label($t, string $format = 'D j M, g:i a'): string
    {
        return $t ? Carbon::parse($t)->setTimezone(self::TZ)->format($format) : '';
    }
}
