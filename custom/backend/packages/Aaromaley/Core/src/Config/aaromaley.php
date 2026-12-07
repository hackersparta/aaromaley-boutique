<?php

// Aaromaley monitoring, alerts and reports. Values come from .env so they can differ per server.
return [
    // Highest order value (₹, incl. shipping) for which Cash on Delivery is offered.
    'cod_max_amount' => (int) env('AAROMALEY_COD_MAX', 10000),

    // Cash-on-delivery fee (added to the delivery charge, see Listeners/CodFee). The ₹22 online-payment discount
    // is a Bagisto cart rule. free_shipping_from must match the "Free shipping above ₹1,499" cart rule.
    'payment_fees' => [
        'cod_fee'            => (float) env('AAROMALEY_COD_FEE', 40),
        'free_shipping_from' => (float) env('AAROMALEY_FREE_SHIPPING_FROM', 1499),
    ],

    // "X sold in last 24 hours", "Someone in Chennai bought…", "Only N left": real orders and stock only.
    'social_proof' => [
        'count_from'     => env('AAROMALEY_SOCIAL_PROOF_FROM', '2026-11-27 00:00:00'), // earlier orders were tests
        'test_emails'    => array_filter(array_map('trim', explode(',', (string) env('AAROMALEY_TEST_EMAILS', 'support@aaromaleyboutique.com,test@gmail.com,%@example.com')))),
        'preview_key'    => env('AAROMALEY_PREVIEW_KEY'), // owner's browser sees test orders too
        'low_stock_from' => (int) env('AAROMALEY_LOW_STOCK_FROM', 10), // show "Only N left" at or below this
    ],

    // Shiprocket (courier booking, pincode check, tracking). Secrets live in .env.production, never in code.
    'shiprocket' => [
        'email'           => env('SHIPROCKET_EMAIL'),
        'password'        => env('SHIPROCKET_PASSWORD'),
        'pickup_location' => env('SHIPROCKET_PICKUP', 'home'),     // nickname of the pickup address in Shiprocket
        'pickup_pincode'  => env('SHIPROCKET_PICKUP_PINCODE', '600116'),
        // Ship button books a courier and SPENDS WALLET MONEY only when this is true. Keep false until go-live.
        'booking'         => filter_var(env('SHIPROCKET_BOOKING', false), FILTER_VALIDATE_BOOLEAN),
        'auto_pickup'     => filter_var(env('SHIPROCKET_AUTO_PICKUP', false), FILTER_VALIDATE_BOOLEAN),
        'courier_rule'    => env('SHIPROCKET_COURIER_RULE', 'recommended'), // recommended | cheapest | fastest
        'max_freight'     => (float) env('SHIPROCKET_MAX_FREIGHT', 250),    // ₹; refuse couriers dearer than this
        'push_token'      => env('SHIPROCKET_PUSH_TOKEN'),                  // secret Shiprocket sends with each tracking update
        'default_weight'  => (float) env('SHIPROCKET_DEFAULT_WEIGHT', 0.5), // kg, when products have no weight
        'package'         => ['length' => 30, 'breadth' => 25, 'height' => 5], // cm
    ],

    // "Rate your purchase" emails (Console/ReviewRequests, daily 11:00 IST). Orders placed before send_from are skipped.
    'reviews' => [
        'enabled'                => filter_var(env('AAROMALEY_REVIEW_EMAILS', true), FILTER_VALIDATE_BOOLEAN),
        'days_after_delivery'    => (int) env('AAROMALEY_REVIEW_DAYS', 3),        // after Shiprocket says delivered
        'days_after_manual_ship' => (int) env('AAROMALEY_REVIEW_MANUAL_DAYS', 8), // shipped by hand: no delivery scan
        'send_from'              => env('AAROMALEY_REVIEW_FROM', '2026-11-28 00:00:00'),
    ],

    // Instagram reels on the website (Facebook Page token; secrets live in .env.production).
    'instagram' => [
        'app_id'     => env('META_APP_ID'),
        'app_secret' => env('META_APP_SECRET'),
        'account_id' => env('INSTAGRAM_ACCOUNT_ID'),
        'token'      => env('INSTAGRAM_ACCESS_TOKEN'),
        'keep'       => (int) env('INSTAGRAM_KEEP_REELS', 100), // newest reels kept on the server (about 10 MB each)
    ],

    'alerts' => [
        // Telegram: create a bot with @BotFather, add it to a group/chat, then set both values.
        'telegram_token'   => env('AAROMALEY_TELEGRAM_BOT_TOKEN'),
        'telegram_chat_id' => env('AAROMALEY_TELEGRAM_CHAT_ID'),

        // Email recipients (comma separated). Locally these land in Mailpit: http://localhost:8026
        'emails' => array_filter(array_map('trim', explode(',', (string) env('AAROMALEY_ALERT_EMAILS', env('ADMIN_MAIL_ADDRESS', ''))))),

        // The same alert is not repeated within this many minutes.
        'repeat_after_minutes' => (int) env('AAROMALEY_ALERT_REPEAT_MINUTES', 60),
    ],

    // Meta Pixel + Conversions API: the server sends its own copy of each Purchase (same event id as the
    // browser pixel, so Meta counts it once). Only for visitors who said OK on the cookie notice. Token in .env only.
    'meta' => [
        'pixel_id'      => env('META_PIXEL_ID'),
        'capi_token'    => env('META_CAPI_TOKEN'),
        'graph_version' => env('META_GRAPH_VERSION', 'v23.0'),
        'test_code'     => env('META_TEST_EVENT_CODE'), // set only while testing in Events Manager → Test events
    ],

    'thresholds' => [
        'disk_free_percent_min'   => 15,   // alert below this much free disk
        'queue_backlog_max'       => 100,  // jobs waiting in the queue
        'failed_jobs_per_hour'    => 3,
        'low_stock_qty'           => 2,    // a piece is "low" at or below this quantity
        'unconfirmed_cod_hours'   => 24,   // COD orders still "pending" after this long
    ],

    'backups' => [
        'keep_days' => (int) env('AAROMALEY_BACKUP_KEEP_DAYS', 14),
        'path'      => storage_path('backups'),
    ],
];
