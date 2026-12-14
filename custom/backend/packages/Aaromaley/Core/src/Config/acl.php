<?php

// Role permission for Admin → Social Posts (Settings → Roles shows it as "Social Posts").
return [
    [
        'key'   => 'social_posts',
        'name'  => 'Social Posts',
        'route' => [
            'admin.aaromaley.social.index',
            'admin.aaromaley.social.post_now',
            'admin.aaromaley.social.queue',
            'admin.aaromaley.social.queue_all',
            'admin.aaromaley.social.pause',
            'admin.aaromaley.social.import',
            'admin.aaromaley.social.settings',
            'admin.aaromaley.social.update',
            'admin.aaromaley.social.move',
            'admin.aaromaley.social.cancel',
            'admin.aaromaley.social.post_queued',
        ],
        'sort'  => 7,
    ],
];
