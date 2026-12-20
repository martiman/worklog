<?php

declare(strict_types=1);

/**
 * Optional external trigger for the reminder mails (a free uptime monitor / web cron calling the URL every few hours):
 *   https://<host>/cron.php?key=<notifications.cron_key from config/env.local.php>
 * Without a configured key (or with a wrong one) it answers 403 and does nothing. The key is never logged.
 */
$root = is_file(__DIR__ . '/lib/shape/autoload.php') ? __DIR__ : dirname(__DIR__);
require_once $root . '/lib/shape/autoload.php';

use Shape\ShapeApp;

header('Content-Type: text/plain');
header('Cache-Control: no-store');
$config = ShapeApp::fromDatabase($root . '/config/database.php');
if (($config['notifications']['transport']['driver'] ?? 'log') === 'log') {
    http_response_code(503);
    echo 'notifications are not configured';
    exit;
}
$r = \Shape\Notify\NotifyRunner::cron($config, (string)($config['notifications']['cron_key'] ?? ''), isset($_GET['key']) ? (string)$_GET['key'] : null);
http_response_code($r['status']);
echo $r['body'];
