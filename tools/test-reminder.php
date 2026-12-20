<?php

declare(strict_types=1);

/**
 * Test of the missing-entries reminder against a throw-away MySQL/MariaDB database (creates and drops `worklog_reminder_test`).
 *
 *   WL_TEST_DB_HOST=127.0.0.1 WL_TEST_DB_PORT=3391 WL_TEST_DB_USER=root WL_TEST_DB_PASS=... php tools/test-reminder.php
 *
 * Checks: the mask returns the right people and days, the Notify rule mails each opted-in person once per repeat_days,
 * opting out / inactive users get nothing, the cron endpoint logic refuses a wrong key.
 */
$root = dirname(__DIR__);
require_once $root . '/lib/shape/autoload.php';

use Shape\Notify\CollectingMailer;
use Shape\Notify\NotifyRunner;
use Shape\ShapeApp;

$host = getenv('WL_TEST_DB_HOST') ?: '127.0.0.1';
$port = getenv('WL_TEST_DB_PORT') ?: '3306';
$user = getenv('WL_TEST_DB_USER') ?: 'root';
$pass = (string)getenv('WL_TEST_DB_PASS');
$name = 'worklog_reminder_test';
$fail = 0;
$check = static function (bool $ok, string $what) use (&$fail): void {
    echo ($ok ? "ok    " : "FAIL  ") . $what . "\n";
    $fail += $ok ? 0 : 1;
};

$admin = new PDO("mysql:host=$host;port=$port;charset=utf8mb4", $user, $pass, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
$admin->exec("DROP DATABASE IF EXISTS $name");
$admin->exec("CREATE DATABASE $name CHARACTER SET utf8mb4");
$pdo = new PDO("mysql:host=$host;port=$port;dbname=$name;charset=utf8mb4", $user, $pass, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
$pdo->exec(file_get_contents($root . '/database/schema.sql'));
$pdo->exec("INSERT INTO projects (code, name) VALUES ('P', 'Project')");

$old = date('Y-m-d H:i:s', strtotime('-60 days'));
$recent = date('Y-m-d H:i:s', strtotime('-3 days'));
$ins = $pdo->prepare('INSERT INTO users (email, password_hash, display_name, role, is_active, notify_email, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)');
foreach ([
    ['anna', 'Anna Prázdná', 'user', 1, 'anna@example.test', $old],      // opted in, never logs: every workday is missing
    ['bruno', 'Bruno Pilný', 'user', 1, 'bruno@example.test', $old],     // opted in, logs every workday: nothing missing
    ['cyril', 'Cyril Mlčící', 'user', 1, null, $old],                    // did not opt in: no mail
    ['dana', 'Dana Odešlá', 'user', 0, 'dana@example.test', $old],       // inactive: no mail
    ['emil', 'Emil Nový', 'user', 1, 'emil@example.test', $recent],      // account is 3 days old: earlier days do not count
    ['filip', 'Filip Prázdný', 'user', 1, '', $old],                     // empty address = reminder off
] as [$login, $disp, $role, $active, $mail, $created]) {
    $ins->execute([$login, 'x', $disp, $role, $active, $mail, $created]);
}
$id = static fn(string $login): int => (int)$pdo->query("SELECT id FROM users WHERE email = '$login'")->fetchColumn();
$wl = $pdo->prepare('INSERT INTO worklogs (user_id, project_id, started_at, seconds) VALUES (?, 1, ?, 3600)');
$workdays = [];   // the last 7 days that are Mon-Fri
for ($n = 1; $n <= 7; $n++) {
    $t = strtotime("-$n days");
    if ((int)date('N', $t) <= 5) {
        $workdays[date('Y-m-d', $t)] = $t;
    }
}
foreach ($workdays as $day => $_) {
    $wl->execute([$id('bruno'), $day . ' 10:00:00']);
}
$weekend = array_filter(range(1, 7), static fn(int $n): bool => (int)date('N', strtotime("-$n days")) > 5);
foreach ($weekend as $n) {
    $wl->execute([$id('anna'), date('Y-m-d', strtotime("-$n days")) . ' 10:00:00']);   // weekend work must not hide a missing workday
}

// A config dir with the app's database.php and a test env (no SMTP: the mailer is injected).
$cfgDir = sys_get_temp_dir() . '/wl-reminder-' . bin2hex(random_bytes(3));
mkdir($cfgDir);
copy($root . '/config/database.php', $cfgDir . '/database.php');
file_put_contents($cfgDir . '/env.local.php', '<?php return ' . var_export([
    'db' => ['dsn' => "mysql:host=$host;port=$port;dbname=$name;charset=utf8mb4", 'user' => $user, 'pass' => $pass],
    'auth' => ['driver' => 'jwt', 'jwt_secret' => str_repeat('k', 40), 'jwt_issuer' => 't', 'jwt_audience' => 't', 'users_table' => 'users', 'refresh_tokens_table' => 'refresh_tokens'],
    'notifications' => ['transport' => ['driver' => 'smtp', 'host' => 'invalid.example.test'], 'cron_key' => 'test-cron-key'],
], true) . ';');
$config = ShapeApp::fromDatabase($cfgDir . '/database.php');

// 1) the mask, run as the rule runs it (admin context)
$notifier = NotifyRunner::notifier($config, $mailer = new CollectingMailer());
$s = $notifier->enqueue(null, true);
$check($s['rules']['missing_entries']['errors'] === [], 'rule evaluates without errors' . ($s['rules']['missing_entries']['errors'] ? ': ' . implode('; ', $s['rules']['missing_entries']['errors']) : ''));
$check($s['queued'] === ($workdays ? 2 : 0) || $s['queued'] === 2, 'dry run: 2 people would be mailed (anna, emil)');

$s = $notifier->enqueue();
$rows = $pdo->query('SELECT recipient, subject, body_text, status FROM notification_outbox ORDER BY id')->fetchAll(PDO::FETCH_ASSOC);
$by = array_column($rows, null, 'recipient');
$check(array_keys($by) === ['anna@example.test', 'emil@example.test'], 'only opted-in active people with a missing day are queued: ' . implode(',', array_keys($by)));
$annaDays = (int)preg_match_all('/\b(po|út|st|čt|pá) \d+\. \d+\./u', $by['anna@example.test']['body_text'] ?? '');
$check($annaDays === count($workdays), "anna lists all " . count($workdays) . " workdays, none of the weekend (listed $annaDays)");
$expectedEmil = array_filter(array_keys($workdays), static fn(string $d): bool => $d >= date('Y-m-d', strtotime('-3 days')));
$emilDays = (int)preg_match_all('/\b(po|út|st|čt|pá) \d+\. \d+\./u', $by['emil@example.test']['body_text'] ?? '');
$check($emilDays === count($expectedEmil), 'emil only lists workdays since his account exists (' . count($expectedEmil) . ", listed $emilDays)");
$check(!str_contains(implode("\n", array_column($rows, 'body_text')), 'Bruno'), 'a person with all workdays logged is not mailed');

// 2) repeat_days: a second run changes nothing; after 7+ days the reminder may repeat
$before = (int)$pdo->query('SELECT COUNT(*) FROM notification_outbox')->fetchColumn();
$notifier->enqueue();
$check((int)$pdo->query('SELECT COUNT(*) FROM notification_outbox')->fetchColumn() === $before, 'second run within repeat_days adds nothing');
$pdo->exec("UPDATE notification_outbox SET created_at = created_at - INTERVAL 8 DAY");
$s = $notifier->enqueue();
$check($s['queued'] === 2, 'after repeat_days the reminder is queued again');

// 3) delivery through the injected mailer
$d = $notifier->deliver();
$check($d['sent'] === 4 && count($mailer->sent) === 4 && $d['failed'] === 0, 'delivery sends the queued mails');

// 4) opting in later is picked up; opting out stops it
$pdo->exec("UPDATE users SET notify_email = 'cyril@example.test' WHERE email = 'cyril'");
$pdo->exec("UPDATE users SET notify_email = NULL WHERE email = 'anna'");
$pdo->exec("UPDATE notification_outbox SET created_at = created_at - INTERVAL 8 DAY");
$s = $notifier->enqueue();
$recips = $pdo->query("SELECT recipient FROM notification_outbox WHERE status = 'pending' ORDER BY id")->fetchAll(PDO::FETCH_COLUMN);
$check(in_array('cyril@example.test', $recips, true) && !in_array('anna@example.test', $recips, true), 'opt-in is honoured immediately, opted-out user (anna) gets nothing new');

// 5) the cron endpoint logic
$r = NotifyRunner::cron($config, 'test-cron-key', 'wrong', ['mailer' => $mailer]);
$check($r['status'] === 403 && !str_contains($r['body'], 'test-cron-key'), 'cron: wrong key -> 403');
$r = NotifyRunner::cron($config, 'test-cron-key', 'test-cron-key', ['mailer' => $mailer]);
$check($r['status'] === 200, 'cron: right key -> 200 (' . $r['body'] . ')');

// 6) the opt-in commands
$cmds = $config['commands'];
$ctx = new class () {};
$check(isset($cmds['profile.notify.set'], $cmds['profile.notify.get']), 'profile commands are defined');

$admin->exec("DROP DATABASE $name");
foreach (glob($cfgDir . '/*') as $f) {
    @unlink($f);
}
@rmdir($cfgDir);
echo $fail === 0 ? "\nALL OK\n" : "\n$fail FAILED\n";
exit($fail === 0 ? 0 : 1);
