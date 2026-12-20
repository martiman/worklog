<?php

declare(strict_types=1);

// Error guard: some hosts force display_errors=On, which would leak server paths in responses.
// Log everything, show nothing; a fatal error becomes a generic JSON 500.
ob_start();
set_error_handler(static function (int $no, string $msg, string $file, int $line): bool {
    error_log("PHP [$no] $msg in $file:$line");
    return true; // handled: never printed
});
register_shutdown_function(static function (): void {
    $e = error_get_last();
    if ($e !== null && in_array($e['type'], [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR], true)) {
        error_log("PHP fatal {$e['message']} in {$e['file']}:{$e['line']}");
        while (ob_get_level() > 0) {
            ob_end_clean();
        }
        if (!headers_sent()) {
            http_response_code(500);
            header('Content-Type: application/json');
        }
        echo '{"error":"Internal server error"}';
    }
});

// Two layouts, one file: local dev serves public/ (lib/ and config/ one level up);
// the hosting is flat (everything in the document root).
$root = is_file(__DIR__ . '/lib/shape/autoload.php') ? __DIR__ : dirname(__DIR__);

require_once $root . '/lib/shape/autoload.php';

use Shape\ShapeApp;
use Shape\ShapeRouter;

$config = ShapeApp::fromDatabase($root . '/config/database.php');
ShapeRouter::run($config, 'worklog');

// Reminder mails without a cron: after the reply is out, deliver due mails and (at most once an hour) evaluate the rules.
// Does nothing until config/env.local.php defines a real mail transport (notifications.transport.driver = smtp).
if (($config['notifications']['transport']['driver'] ?? 'log') !== 'log') {
    $stamp = sys_get_temp_dir() . '/worklog-notify-' . md5($root) . '.stamp';
    $due = !is_file($stamp) || time() - (int)@filemtime($stamp) >= 3600;
    if ($due) {
        @touch($stamp);
    }
    \Shape\Notify\NotifyRunner::runAfterResponse($config, ['enqueue' => $due, 'limit' => 10, 'max_seconds' => 8]);
}
