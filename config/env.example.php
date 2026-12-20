<?php

declare(strict_types=1);

/** Copy to env.local.php (git-ignored) and fill in real values. */
return [
    'db' => [
        'dsn'  => 'mysql:host=127.0.0.1;dbname=worklog;charset=utf8mb4',
        'user' => 'worklog',
        'pass' => 'CHANGE-ME',
    ],
    'auth' => [
        'driver'               => 'jwt',
        'login_format'         => 'any',   // logins like "jan.novak", not only emails
        // php -r 'echo bin2hex(random_bytes(32));'
        'jwt_secret'           => 'CHANGE-ME',
        'jwt_issuer'           => 'worklog',
        'jwt_audience'         => 'worklog.clients',
        'access_token_ttl'     => 3600,
        'refresh_token_ttl'    => 2592000,
        'users_table'          => 'users',
        'refresh_tokens_table' => 'refresh_tokens',
        'assignable_roles'     => ['user', 'admin'],
    ],
    // Reminder about missing entries (optional; nothing is sent while this block is absent). The SMTP password lives ONLY here, never in git.
    // 'notifications' => [
    //     'transport' => ['driver' => 'smtp', 'host' => 'smtp.example.com', 'port' => 587, 'encryption' => 'tls',
    //                     'user' => 'noreply@example.com', 'pass' => 'CHANGE-ME', 'from' => 'noreply@example.com', 'from_name' => 'Worklog'],
    //     'cron_key' => 'CHANGE-ME',   // php -r 'echo bin2hex(random_bytes(16));'  -> https://<host>/cron.php?key=...
    // ],
];
