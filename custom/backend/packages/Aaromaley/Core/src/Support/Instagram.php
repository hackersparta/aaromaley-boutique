<?php

namespace Aaromaley\Core\Support;

use Illuminate\Support\Facades\Http;

/**
 * Instagram reels for the storefront ("Watch and Buy"), read with the Facebook Page token
 * (Instagram Graph API via Facebook Login). Read-only: nothing is ever posted.
 */
class Instagram
{
    protected const GRAPH = 'https://graph.facebook.com/v23.0';

    public function configured(): bool
    {
        return (bool) (config('aaromaley.instagram.account_id') && config('aaromaley.instagram.token'));
    }

    /**
     * Latest posts, newest first.
     *
     * @return array<int, array<string, mixed>>
     *
     * @throws \RuntimeException with Meta's error message
     */
    public function media(int $limit = 50): array
    {
        $r = Http::timeout(30)->retry(2, 2000, throw: false)->get(self::GRAPH.'/'.config('aaromaley.instagram.account_id').'/media', [
            'fields'       => 'id,media_type,media_product_type,caption,permalink,timestamp,thumbnail_url,media_url',
            'limit'        => $limit,
            'access_token' => config('aaromaley.instagram.token'),
        ]);

        if (! $r->successful()) {
            throw new \RuntimeException($this->reason($r));
        }

        return $r->json('data') ?? [];
    }

    /**
     * Token health from Meta's debug_token: is_valid, expires_at (0 = never), data_access_expires_at.
     *
     * @return array<string, mixed>|null null when the app id/secret are missing
     */
    public function tokenInfo(): ?array
    {
        $id = config('aaromaley.instagram.app_id');
        $secret = config('aaromaley.instagram.app_secret');

        if (! $id || ! $secret) {
            return null;
        }

        $r = Http::timeout(20)->get(self::GRAPH.'/debug_token', [
            'input_token'  => config('aaromaley.instagram.token'),
            'access_token' => $id.'|'.$secret,
        ]);

        if (! $r->successful()) {
            throw new \RuntimeException($this->reason($r));
        }

        return $r->json('data') ?? [];
    }

    protected function reason($r): string
    {
        $e = $r->json('error') ?? [];

        return trim(($e['code'] ?? $r->status()).': '.($e['message'] ?? substr($r->body(), 0, 200)));
    }
}
