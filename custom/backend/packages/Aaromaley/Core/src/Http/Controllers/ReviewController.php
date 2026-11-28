<?php

namespace Aaromaley\Core\Http\Controllers;

use Aaromaley\Core\Support\ReviewMail;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Storefront review page (/review/{token}) and customer review photos.
 * Reviews go live straight away (owner's choice, 28 Nov 2026). To hide one, set it to Disapproved in Admin → Customers → Reviews.
 */
class ReviewController
{
    /** GET /api/aaromaley/review/{token}: the pieces in that order (no personal details beyond the first name). */
    public function show(string $token): JsonResponse
    {
        $req = $this->request($token);
        if (! $req) {
            return response()->json(['error' => 'This review link is not valid.'], 404);
        }
        if (! $req->opened_at) {
            DB::table('aaromaley_review_requests')->where('id', $req->id)->update(['opened_at' => now()]);
        }
        $order = DB::table('orders')->where('id', $req->order_id)->first(['increment_id', 'customer_first_name']);
        $done = json_decode($req->reviewed ?: '[]', true) ?: [];

        return response()->json([
            'order'     => (string) $order->increment_id,
            'firstName' => Str::title(ReviewMail::names($req->order_id)[0]),
            'items'     => array_map(fn ($i) => $i + ['reviewed' => in_array($i['productId'], $done, true)], ReviewMail::items($req->order_id)),
        ]);
    }

    /** POST /api/aaromaley/review/{token} (multipart): product_id, rating 1–5, title?, comment?, images[] (up to 3). */
    public function store(Request $request, string $token): JsonResponse
    {
        $req = $this->request($token);
        if (! $req) {
            return response()->json(['error' => 'This review link is not valid.'], 404);
        }

        $v = validator($request->all(), [
            'product_id' => 'required|integer',
            'rating'     => 'required|integer|min:1|max:5',
            'title'      => 'nullable|string|max:120',
            'comment'    => 'nullable|string|max:2000',
            'images'     => 'nullable|array|max:3',
            'images.*'   => 'image|mimes:jpg,jpeg,png,webp|max:6144',
        ], [
            'images.max'      => 'You can add up to 3 photos.',
            'images.*.max'    => 'Each photo must be under 6 MB.',
            'images.*.mimes'  => 'Photos must be JPG, PNG or WebP.',
            'images.*.image'  => 'Photos must be JPG, PNG or WebP.',
        ]);
        if ($v->fails()) {
            return response()->json(['error' => $v->errors()->first()], 422);
        }

        $pid = (int) $request->input('product_id');
        $items = collect(ReviewMail::items($req->order_id))->keyBy('productId');
        if (! $items->has($pid)) {
            return response()->json(['error' => 'That piece is not part of this order.'], 422);
        }
        $done = json_decode($req->reviewed ?: '[]', true) ?: [];
        if (in_array($pid, $done, true)) {
            return response()->json(['error' => 'You’ve already reviewed this piece. Thank you!'], 409);
        }

        $order = DB::table('orders')->where('id', $req->order_id)->first(['customer_id']);
        [$fn, $ln] = ReviewMail::names($req->order_id);
        $name = trim(Str::title($fn).' '.Str::upper(Str::substr($ln, 0, 1)).($ln !== '' ? '.' : ''));
        $rating = (int) $request->input('rating');
        $comment = trim((string) $request->input('comment'));
        $title = trim((string) $request->input('title')) ?: ['', 'Not happy', 'Could be better', 'Good', 'Very good', 'Loved it'][$rating];

        $reviewId = DB::table('product_reviews')->insertGetId([
            'name' => $name ?: 'Verified buyer', 'title' => $title, 'rating' => $rating, 'comment' => $comment,
            'status' => 'approved', 'product_id' => $pid, 'customer_id' => $order->customer_id,
            'created_at' => now(), 'updated_at' => now(),
        ]);

        foreach ((array) $request->file('images', []) as $file) {
            $path = $file->store("review/{$reviewId}", 'public');
            DB::table('product_review_attachments')->insert([
                'review_id' => $reviewId, 'type' => 'image', 'mime_type' => $file->getMimeType(), 'path' => $path,
            ]);
        }

        Cache::forget("aaromaley:review-photos:{$pid}");

        $done[] = $pid;
        DB::table('aaromaley_review_requests')->where('id', $req->id)->update(['reviewed' => json_encode(array_values(array_unique($done))), 'updated_at' => now()]);

        return response()->json(['ok' => true]);
    }

    /** GET /api/aaromaley/review-photos?product=ID → { reviewId: [photo urls] } for approved reviews only. */
    public function photos(Request $request): JsonResponse
    {
        $pid = (int) $request->query('product');
        $out = Cache::remember("aaromaley:review-photos:{$pid}", 300, fn () => DB::table('product_review_attachments as a')
            ->join('product_reviews as r', 'r.id', '=', 'a.review_id')
            ->where('r.product_id', $pid)->where('r.status', 'approved')->where('a.type', 'image')
            ->orderBy('a.id')->get(['a.review_id', 'a.path'])
            ->groupBy('review_id')->map(fn ($g) => $g->map(fn ($a) => url('storage/'.$a->path))->values())->all());

        return response()->json((object) $out)->header('Cache-Control', 'public, max-age=120');
    }

    protected function request(string $token): ?object
    {
        return strlen($token) >= 20 && strlen($token) <= 64
            ? DB::table('aaromaley_review_requests')->where('token', $token)->first()
            : null;
    }
}
