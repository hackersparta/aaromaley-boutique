<?php

namespace Aaromaley\Core\Support;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

/**
 * Sends alerts and reports to the shop team over Telegram and email.
 * Alerts with the same key are de-duplicated for `repeat_after_minutes`.
 */
class Notifier
{
    public const CRITICAL = '🔴';
    public const WARNING = '🟠';
    public const INFO = '🟢';

    /** @return array<string, bool> channel => delivered */
    public function alert(string $key, string $level, string $title, string $body): array
    {
        $cacheKey = 'aaromaley:alert:'.$key;

        if (Cache::has($cacheKey)) {
            return [];
        }

        Cache::put($cacheKey, true, now()->addMinutes(config('aaromaley.alerts.repeat_after_minutes', 60)));

        Log::channel('stack')->warning("[Aaromaley alert] {$title}: {$body}");

        return $this->send("{$level} {$title}", $body);
    }

    /** Send without de-duplication (reports, recoveries). */
    public function send(string $subject, string $body): array
    {
        return [
            'telegram' => $this->telegram("<b>".e($subject)."</b>\n".e($body)),
            'email'    => $this->email($subject, $body),
        ];
    }

    protected function telegram(string $html): bool
    {
        $token = config('aaromaley.alerts.telegram_token');
        $chat = config('aaromaley.alerts.telegram_chat_id');

        if (! $token || ! $chat) {
            return false;
        }

        try {
            return Http::timeout(10)->asForm()
                ->post("https://api.telegram.org/bot{$token}/sendMessage", ['chat_id' => $chat, 'text' => $html, 'parse_mode' => 'HTML', 'disable_web_page_preview' => true])
                ->successful();
        } catch (\Throwable $e) {
            Log::error('Telegram alert failed: '.$e->getMessage());

            return false;
        }
    }

    protected function email(string $subject, string $body): bool
    {
        $to = config('aaromaley.alerts.emails', []);

        if (! $to) {
            return false;
        }

        try {
            Mail::raw($body, fn ($m) => $m->to($to)->subject('[Aaromaley] '.$subject));

            return true;
        } catch (\Throwable $e) {
            Log::error('Email alert failed: '.$e->getMessage());

            return false;
        }
    }
}
