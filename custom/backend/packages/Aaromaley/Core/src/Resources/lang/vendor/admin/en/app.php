<?php

// Aaromaley: our own wording for a few Bagisto admin lines (merged over Bagisto's English file).
// The "Powered by Bagisto…" credit is removed from the admin footer and the sign-in pages (owner's request, 13 Dec 2026).
return [
    'components' => ['layouts' => ['powered-by' => ['description' => 'Aaromaley Boutique · Admin']]],
    'users' => [
        'sessions' => ['powered-by-description' => ''],
        'reset-password' => ['powered-by-description' => ''],
        'forget-password' => ['create' => ['powered-by-description' => '']],
    ],
];
