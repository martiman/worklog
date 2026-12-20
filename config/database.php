<?php

declare(strict_types=1);

/**
 * DB-first: the schema in database/schema.sql IS the API.
 * Connection and auth settings come from config/env.local.php (see env.example.php).
 */
/** Hourly rate (CZK) used for everyone without an own rate in user_rates. */
$defaultHourlyRate = 100;

/** Link to an issue in its tracker: url_template ({base}, {key}), default {base}/browse/{key}; NULL when the tracker has no base_url. */
$issueUrl = "CASE WHEN t.base_url IS NULL THEN NULL ELSE REPLACE(REPLACE(COALESCE(t.url_template, '{base}/browse/{key}'), '{base}', t.base_url), '{key}', i.external_key) END";

$scoped = static function (array $masks): array {
    // Users get own rows only (placeholder bound from their token); unscoped roles (admin) get the variant without it.
    foreach ($masks as &$mask) {
        $mask['sql_unscoped'] = str_replace('{SCOPE}', '', $mask['sql']);
        $mask['sql'] = str_replace('{SCOPE}', 'AND w.user_id = :__scope_user_id', $mask['sql']);
    }
    return $masks;
};

return [
    // Brute-force protection: 8 failed logins per name / 40 per IP in 15 minutes -> HTTP 429 (needs the login_attempts table).
    // Behind a reverse proxy add its address to 'trusted_proxies' in env.local.php, otherwise all clients share one IP.
    'auth' => ['login_throttle' => ['enabled' => true]],
    'secret_tables' => ['login_attempts', 'notification_outbox'],   // login names / IPs / queued mails: never exposed through the API
    // Reminder about missing entries (Shape Notify). Mail goes out only when the server's config/env.local.php defines
    // notifications.transport (smtp) + notifications.cron_key; without it nothing runs. Each user opts in by entering an address
    // (profile menu). The rule runs the mask below once as an admin context and mails each person their own row.
    'notifications' => [
        'max_attempts' => 3,
        'rules' => [
            'missing_entries' => [
                'mask' => 'notify.missingDays',
                'to' => ['column' => 'notify_email', 'run_as' => ['role' => 'admin']],
                'key' => 'user_id',          // one fingerprint per person: repeated at most every repeat_days, whatever the days are
                'repeat_days' => 7,
                'subject' => 'Chybějící zápisy v pracovním výkazu',
                'intro' => "Za posledních 7 dní nemáte v pracovním výkazu zapsaný žádný záznam v těchto pracovních dnech:\n(víkendy se nepočítají; pokud jste měli volno, zprávu ignorujte).",
                'outro' => 'Upozornění vypnete v aplikaci: jméno vlevo dole → Upozornění e-mailem (prázdná adresa = vypnuto).',
                'columns' => ['display_name', 'missing_days', 'days'],
                'labels' => ['display_name' => 'Jméno', 'missing_days' => 'Počet dní', 'days' => 'Dny bez záznamu'],
            ],
        ],
    ],
    'access' => [
        // Everyone logged in can read the catalogue and work with worklogs.
        // user = hours only; user_costs = the same plus the cost of their own hours; admin = everything.
        'worklogs'       => ['read' => ['admin', 'user', 'user_costs'], 'write' => ['admin', 'user', 'user_costs']],
        'issues'         => ['read' => ['admin', 'user', 'user_costs'], 'write' => ['admin', 'user', 'user_costs']],
        'projects'       => ['read' => ['admin', 'user', 'user_costs'], 'write' => ['admin']],
        'issue_trackers' => ['read' => ['admin', 'user', 'user_costs'], 'write' => ['admin']],
        // Hourly rates (with history) and the costs derived from them are visible to admins only.
        'user_rates'     => ['read' => ['admin'], 'write' => ['admin']],
    ],

    // Row scope: a user sees and writes only own worklogs (worklogs.user_id = users.id); admin sees all.
    'scopes' => [
        'user_id' => ['self' => true, 'unscoped_roles' => ['admin']],
    ],

    'validate' => [
        'worklogs.seconds'     => 'positive',
        'projects.code'        => 'notEmpty',
        'projects.name'        => 'notEmpty',
        'issue_trackers.name'  => 'notEmpty',
        'issues.external_key'  => 'notEmpty',
    ],


    // Reporting: totals for a period [from, to) — dates as YYYY-MM-DD. Hours = seconds / 3600.
    // A user gets totals of own worklogs only (row_scopes), admin gets everyone's.
    'masks' => $scoped([
        'reports.worklogs' => [
            'sql' => 'SELECT w.id, w.started_at, w.user_id, u.display_name, w.issue_id, i.external_key AS issue,
                             ' . $issueUrl . ' AS url,
                             COALESCE(i.project_id, w.project_id) AS project_id, p.code AS project,
                             w.seconds, w.description
                      FROM worklogs w
                      JOIN users u ON u.id = w.user_id
                      LEFT JOIN issues i ON i.id = w.issue_id
                      LEFT JOIN issue_trackers t ON t.id = i.tracker_id
                      LEFT JOIN projects p ON p.id = COALESCE(i.project_id, w.project_id)
                      WHERE w.started_at >= :from AND w.started_at < :to
                        {SCOPE}
                      ORDER BY w.started_at DESC, w.id DESC',
            'params' => ['from' => ['type' => 'string', 'required' => true], 'to' => ['type' => 'string', 'required' => true]],
            'roles' => ['admin', 'user', 'user_costs'],
            'row_scopes' => ['user_id'],
            'description' => 'Worklogs in the period [from, to) with user, issue key + link, project and text (feeds the UI grid and dashboard).',
        ],
        'reports.byUser' => [
            'sql' => 'SELECT u.id AS user_id, u.display_name, SUM(w.seconds) AS seconds, COUNT(*) AS entries
                      FROM worklogs w JOIN users u ON u.id = w.user_id
                      WHERE w.started_at >= :from AND w.started_at < :to
                        {SCOPE}
                      GROUP BY u.id, u.display_name ORDER BY seconds DESC',
            'params' => ['from' => ['type' => 'string', 'required' => true], 'to' => ['type' => 'string', 'required' => true]],
            'roles' => ['admin', 'user', 'user_costs'],
            'row_scopes' => ['user_id'],
            'description' => 'Total logged seconds per user in the period [from, to).',
        ],
        'reports.byProject' => [
            'sql' => 'SELECT p.id AS project_id, p.code, p.name, SUM(w.seconds) AS seconds, COUNT(*) AS entries
                      FROM worklogs w
                      LEFT JOIN issues i ON i.id = w.issue_id
                      JOIN projects p ON p.id = COALESCE(i.project_id, w.project_id)
                      WHERE w.started_at >= :from AND w.started_at < :to
                        {SCOPE}
                      GROUP BY p.id, p.code, p.name ORDER BY seconds DESC',
            'params' => ['from' => ['type' => 'string', 'required' => true], 'to' => ['type' => 'string', 'required' => true]],
            'roles' => ['admin', 'user', 'user_costs'],
            'row_scopes' => ['user_id'],
            'description' => 'Total logged seconds per project in the period [from, to); project comes from the issue or the worklog.',
        ],
        'reports.byIssue' => [
            'sql' => 'SELECT i.id AS issue_id, i.external_key, ' . $issueUrl . ' AS url, SUM(w.seconds) AS seconds, COUNT(*) AS entries
                      FROM worklogs w JOIN issues i ON i.id = w.issue_id JOIN issue_trackers t ON t.id = i.tracker_id
                      WHERE w.started_at >= :from AND w.started_at < :to
                        {SCOPE}
                      GROUP BY i.id, i.external_key, t.base_url ORDER BY seconds DESC',
            'params' => ['from' => ['type' => 'string', 'required' => true], 'to' => ['type' => 'string', 'required' => true]],
            'roles' => ['admin', 'user', 'user_costs'],
            'row_scopes' => ['user_id'],
            'description' => 'Total logged seconds per issue in the period [from, to).',
        ],
        'reports.byDay' => [
            'sql' => 'SELECT DATE(w.started_at) AS day, w.user_id, SUM(w.seconds) AS seconds
                      FROM worklogs w
                      WHERE w.started_at >= :from AND w.started_at < :to
                        {SCOPE}
                      GROUP BY DATE(w.started_at), w.user_id ORDER BY day, w.user_id',
            'params' => ['from' => ['type' => 'string', 'required' => true], 'to' => ['type' => 'string', 'required' => true]],
            'roles' => ['admin', 'user', 'user_costs'],
            'row_scopes' => ['user_id'],
            'description' => 'Logged seconds per day and user in the period [from, to).',
        ],
        // Cost per worklog (admin: everyone's, user_costs: own only; role user never gets it): seconds x the rate valid on the worklog's date. cost is NULL when no rate applies yet.
        'reports.costs' => [
            'sql' => 'SELECT w.id, w.user_id, COALESCE(r.hourly_rate, ' . $defaultHourlyRate . ') AS hourly_rate, (r.id IS NULL) AS is_default,
                             ROUND(w.seconds / 3600 * COALESCE(r.hourly_rate, ' . $defaultHourlyRate . '), 2) AS cost
                      FROM worklogs w
                      LEFT JOIN user_rates r ON r.user_id = w.user_id
                        AND r.valid_from = (SELECT MAX(r2.valid_from) FROM user_rates r2 WHERE r2.user_id = w.user_id AND r2.valid_from <= DATE(w.started_at))
                      WHERE w.started_at >= :from AND w.started_at < :to
                        {SCOPE}',
            'params' => ['from' => ['type' => 'string', 'required' => true], 'to' => ['type' => 'string', 'required' => true]],
            'roles' => ['admin', 'user_costs'],
            'row_scopes' => ['user_id'],
            'description' => 'Admin (all) and user_costs (own only): cost of each worklog in [from, to) = seconds x the hourly rate valid on its date (default rate when the user has none).',
        ],
    ]) + [
        // Aggregate time per issue for other apps (e.g. the issue tracker shows "spent" on its board). Not row-scoped on purpose:
        // every logged-in user sees the TEAM total per issue (seconds and entries only, never costs or who logged what).
        'reports.spentByIssue' => [
            'sql' => 'SELECT i.external_key, SUM(w.seconds) AS seconds, COUNT(*) AS entries, MAX(w.started_at) AS last_started_at
                      FROM worklogs w JOIN issues i ON i.id = w.issue_id JOIN issue_trackers t ON t.id = i.tracker_id
                      WHERE t.name = :tracker AND i.external_key IN (:keys)
                      GROUP BY i.external_key ORDER BY i.external_key',
            'params' => ['tracker' => ['type' => 'string', 'required' => true], 'keys' => ['type' => 'array_string', 'required' => true]],
            'roles' => ['admin', 'user', 'user_costs'],
            'description' => 'Total logged seconds per issue key for the given tracker (name) and a list of keys, all time, whole team. Keys without worklogs are not returned.',
        ],
        // Reminder source: one row per active user who opted in (notify_email) and has workdays (Mon-Fri) in the last 7 days
        // without any worklog (days before the account existed do not count). Admin context only: it lists other people's rows.
        'notify.missingDays' => [
            'sql' => "SELECT u.id AS user_id, u.notify_email, u.display_name, COUNT(*) AS missing_days,
                             GROUP_CONCAT(CONCAT(ELT(WEEKDAY(d.day) + 1, 'po', 'út', 'st', 'čt', 'pá', 'so', 'ne'), ' ', DATE_FORMAT(d.day, '%e. %c.')) ORDER BY d.day SEPARATOR ', ') AS days
                      FROM users u
                      JOIN (SELECT CURDATE() - INTERVAL n DAY AS day FROM (SELECT 1 AS n UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4 UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7) x) d
                        ON WEEKDAY(d.day) < 5 AND d.day >= DATE(u.created_at)
                      WHERE u.is_active = 1 AND u.notify_email IS NOT NULL AND u.notify_email <> ''
                        AND NOT EXISTS (SELECT 1 FROM worklogs w WHERE w.user_id = u.id AND w.started_at >= d.day AND w.started_at < d.day + INTERVAL 1 DAY)
                      GROUP BY u.id, u.notify_email, u.display_name
                      ORDER BY u.id",
            'params' => [],
            'roles' => ['admin'],
            'row_scopes' => false,   // deliberate: lists everyone's rows (admin context only)
            'description' => 'Reminder feed: per opted-in active user the workdays (Mon-Fri) of the last 7 days without any worklog (count + list). Used by the notifications rule missing_entries.',
        ],
        'lookup.defaultRate' => [
            'sql' => 'SELECT ' . $defaultHourlyRate . ' AS hourly_rate',
            'params' => [],
            'roles' => ['admin'],
            'description' => 'Admin only: the default hourly rate used for users without an own rate.',
        ],
        // Lookups for the UI forms. Users are not exposed otherwise; admin only (to pick who a worklog belongs to).
        'lookup.users' => [
            'sql' => 'SELECT id, email AS login, display_name, role, is_active FROM users ORDER BY is_active DESC, display_name',
            'params' => [],
            'roles' => ['admin'],
            'description' => 'All users (id, login, display name, role, is_active); inactive ones (former colleagues) only matter for rates and reports. Feeds the Users page.',
        ],
        'lookup.issues' => [
            'sql' => 'SELECT i.id, i.external_key AS issue, i.project_id FROM issues i ORDER BY i.id DESC',
            'params' => [],
            'roles' => ['admin', 'user', 'user_costs'],
            'description' => 'All known issues (id, key, project) for the issue picker.',
        ],
    ],

    // User management (admin only). The users table is a Shape secret table, so it has no generic CRUD:
    // these commands are the only way to change it, and they guard against locking everyone out.
    // Setting a password is the built-in op auth.admin.change-password.
    'command_roles' => [
        'worklogs.log' => ['admin', 'user', 'user_costs'],
        'trackers.activate' => ['admin'],
        'users.create' => ['admin'],
        'users.update' => ['admin'],
        'users.delete' => ['admin'],
        'profile.notify.get' => ['admin', 'user', 'user_costs'],
        'profile.notify.set' => ['admin', 'user', 'user_costs'],
    ],
    'commands' => (static function (): array {
        $roles = ['user', 'user_costs', 'admin'];
        // Database::run() returns {columns, rows: [[...]]}; callers here want associative rows.
        $rows = static function (\ShapeRuntime\Core\CommandContext $ctx, string $sql, array $params): array {
            $r = $ctx->database()->run($sql, $params);
            return array_map(static fn (array $row): array => array_combine($r['columns'], $row), $r['rows']);
        };
        $fail = static fn (string $code, string $msg, int $status = 400): \ShapeRuntime\Core\ApiException => new \ShapeRuntime\Core\ApiException($code, $msg, $status);
        $find = static function (\ShapeRuntime\Core\CommandContext $ctx, int $id) use ($fail, $rows): array {
            $row = $rows($ctx, 'SELECT id, email, display_name, role, is_active FROM users WHERE id = :id', ['id' => $id])[0] ?? null;
            if ($row === null) {
                throw $fail('NOT_FOUND', 'User does not exist.', 404);
            }
            return $row;
        };
        $otherActiveAdmins = static fn (\ShapeRuntime\Core\CommandContext $ctx, int $id): int => (int)($rows($ctx, 
            "SELECT COUNT(*) AS n FROM users WHERE role = 'admin' AND is_active = 1 AND id <> :id", ['id' => $id])[0]['n'] ?? 0);
        $self = static fn (\ShapeRuntime\Core\CommandContext $ctx): int => (int)($ctx->getAuthContext()['sub'] ?? 0);

        return [
            // Log time from another app by issue key: finds or creates the issue (project by key prefix), then inserts the worklog.
            // Idempotent when external_id is given (same tracker + key + external_id returns the existing entry). Only admin may log for someone else.
            'worklogs.log' => static function (array $p, \ShapeRuntime\Core\CommandContext $ctx) use ($fail, $rows): array {
                $auth = $ctx->getAuthContext();
                $me = (int)($auth['sub'] ?? 0);
                $isAdmin = ($auth['role'] ?? '') === 'admin';
                $key = strtoupper(trim((string)($p['key'] ?? '')));
                if (!preg_match('/^[A-Z][A-Z0-9]*-\d+$/', $key)) {
                    throw $fail('VALIDATION_ERROR', 'Issue key must look like APS-2232.');
                }
                $seconds = $p['seconds'] ?? null;
                if (!is_numeric($seconds) || (int)$seconds != $seconds || (int)$seconds <= 0 || (int)$seconds > 86400) {
                    throw $fail('VALIDATION_ERROR', 'seconds must be a whole number between 1 and 86400.');
                }
                $seconds = (int)$seconds;
                try {
                    $startedAt = ($p['started_at'] ?? '') === '' ? new \DateTimeImmutable('now') : new \DateTimeImmutable((string)$p['started_at']);
                } catch (\Exception) {
                    throw $fail('VALIDATION_ERROR', 'started_at must be a date and time, e.g. 2026-12-01 09:30:00.');
                }
                $started = $startedAt->format('Y-m-d H:i:s');
                $description = isset($p['description']) ? mb_substr(trim((string)$p['description']), 0, 1000) : '';
                $externalId = isset($p['external_id']) && $p['external_id'] !== '' ? (string)$p['external_id'] : null;
                if ($externalId !== null && strlen($externalId) > 50) {
                    throw $fail('VALIDATION_ERROR', 'external_id is at most 50 characters.');
                }
                $userId = $me;
                if (isset($p['user_id']) && (int)$p['user_id'] !== $me) {
                    if (!$isAdmin) {
                        throw $fail('FORBIDDEN', 'Only an admin can log time for another user.', 403);
                    }
                    $userId = (int)$p['user_id'];
                    if (($rows($ctx, 'SELECT id FROM users WHERE id = :id AND is_active = 1', ['id' => $userId])[0] ?? null) === null) {
                        throw $fail('NOT_FOUND', 'User does not exist or is inactive.', 404);
                    }
                }
                $trackerName = trim((string)($p['tracker'] ?? ''));
                $tracker = $trackerName === ''
                    ? ($rows($ctx, 'SELECT id, name FROM issue_trackers ORDER BY is_default DESC, id LIMIT 1', [])[0] ?? null)
                    : ($rows($ctx, 'SELECT id, name FROM issue_trackers WHERE name = :n', ['n' => $trackerName])[0] ?? null);
                if ($tracker === null) {
                    throw $fail('NOT_FOUND', 'Issue tracker is not registered (an admin adds it in issue_trackers).', 404);
                }
                $db = $ctx->database();
                $issue = $rows($ctx, 'SELECT id FROM issues WHERE tracker_id = :t AND external_key = :k', ['t' => $tracker['id'], 'k' => $key])[0] ?? null;
                if ($issue === null) {
                    $prefix = substr($key, 0, (int)strrpos($key, '-'));
                    $project = $rows($ctx, 'SELECT id FROM projects WHERE UPPER(code) = :c', ['c' => $prefix])[0] ?? null;
                    $issue = ['id' => $db->insertReturningId('INSERT INTO issues (tracker_id, project_id, external_key) VALUES (:t, :p, :k)',
                        ['t' => $tracker['id'], 'p' => $project['id'] ?? null, 'k' => $key])];
                }
                $issueId = (int)$issue['id'];
                if ($externalId !== null) {
                    $dup = $rows($ctx, 'SELECT id, user_id FROM worklogs WHERE issue_id = :i AND external_id = :e', ['i' => $issueId, 'e' => $externalId])[0] ?? null;
                    if ($dup !== null) {
                        if (!$isAdmin && (int)$dup['user_id'] !== $me) {
                            throw $fail('CONFLICT', 'This external_id is already used by another user.', 409);
                        }
                        return ['id' => (int)$dup['id'], 'issue_id' => $issueId, 'tracker' => $tracker['name'], 'key' => $key, 'created' => false];
                    }
                }
                $id = $db->insertReturningId('INSERT INTO worklogs (user_id, issue_id, started_at, seconds, description, external_id, created_at, created_by)
                           VALUES (:u, :i, :s, :sec, :d, :e, :now, :cb)',
                    ['u' => $userId, 'i' => $issueId, 's' => $started, 'sec' => $seconds, 'd' => $description === '' ? null : $description,
                     'e' => $externalId, 'now' => date('Y-m-d H:i:s'), 'cb' => $me ?: null]);
                return ['id' => $id, 'issue_id' => $issueId, 'tracker' => $tracker['name'], 'key' => $key, 'created' => true];
            },
            // Switch the default tracker (the one new issues go to). With repoint=true the existing issues of the other trackers
            // move to it as well (keys are the same in both systems): worklogs of an issue that already exists there are merged into it.
            'trackers.activate' => static function (array $p, \ShapeRuntime\Core\CommandContext $ctx) use ($fail, $rows): array {
                $id = (int)($p['id'] ?? 0);
                $tracker = $rows($ctx, 'SELECT id, name FROM issue_trackers WHERE id = :id', ['id' => $id])[0] ?? null;
                if ($tracker === null) {
                    throw $fail('NOT_FOUND', 'Issue tracker does not exist.', 404);
                }
                $repoint = !empty($p['repoint']);
                $db = $ctx->database();
                $own = !$db->isInTransaction();
                if ($own) {
                    $db->beginTransaction();
                }
                try {
                    $db->exec('UPDATE issue_trackers SET is_default = CASE WHEN id = :id THEN 1 ELSE 0 END', ['id' => $id]);
                    $moved = 0;
                    $merged = 0;
                    if ($repoint) {
                        $merged = (int)($rows($ctx, 'SELECT COUNT(*) AS n FROM issues s WHERE s.tracker_id <> :id
                            AND EXISTS (SELECT 1 FROM issues t WHERE t.tracker_id = :id2 AND t.external_key = s.external_key)', ['id' => $id, 'id2' => $id])[0]['n'] ?? 0);
                        $moved = (int)($rows($ctx, 'SELECT COUNT(*) AS n FROM issues WHERE tracker_id <> :id', ['id' => $id])[0]['n'] ?? 0) - $merged;
                        // 1) worklogs of duplicates go to the issue that already exists in the target tracker
                        $db->exec('UPDATE worklogs SET issue_id = (SELECT t.id FROM issues t JOIN issues s ON s.external_key = t.external_key
                                     WHERE t.tracker_id = :id AND s.id = worklogs.issue_id)
                                   WHERE issue_id IN (SELECT s.id FROM issues s WHERE s.tracker_id <> :id2
                                     AND EXISTS (SELECT 1 FROM issues t WHERE t.tracker_id = :id3 AND t.external_key = s.external_key))',
                            ['id' => $id, 'id2' => $id, 'id3' => $id]);
                        // 2) the now unused duplicates go away
                        $db->exec('DELETE FROM issues WHERE tracker_id <> :id
                                   AND external_key IN (SELECT external_key FROM (SELECT external_key FROM issues WHERE tracker_id = :id2) x)',
                            ['id' => $id, 'id2' => $id]);
                        // 3) everything else moves over
                        $db->exec('UPDATE issues SET tracker_id = :id WHERE tracker_id <> :id2', ['id' => $id, 'id2' => $id]);
                    }
                    if ($own) {
                        $db->commit();
                    }
                } catch (\Throwable $e) {
                    if ($own && $db->isInTransaction()) {
                        $db->rollback();
                    }
                    throw $e;
                }
                return ['id' => $id, 'name' => $tracker['name'], 'is_default' => true, 'repointed' => $repoint, 'issues_moved' => $moved, 'issues_merged' => $merged];
            },
            'users.create' => static function (array $p, \ShapeRuntime\Core\CommandContext $ctx) use ($roles, $fail, $rows): array {
                $login = trim((string)($p['login'] ?? ''));
                $name = trim((string)($p['display_name'] ?? ''));
                $role = (string)($p['role'] ?? 'user');
                $password = (string)($p['password'] ?? '');
                if ($login === '' || strlen($login) > 100) {
                    throw $fail('VALIDATION_ERROR', 'Login is required (max 100 characters).');
                }
                if ($name === '') {
                    $name = $login;
                }
                if (!in_array($role, $roles, true)) {
                    throw $fail('VALIDATION_ERROR', 'Role is not allowed.');
                }
                if (strlen($password) < 8) {
                    throw $fail('VALIDATION_ERROR', 'Password must have at least 8 characters.');
                }
                $db = $ctx->database();
                if (($rows($ctx, 'SELECT id FROM users WHERE email = :e', ['e' => $login])[0] ?? null) !== null) {
                    throw $fail('CONFLICT', 'A user with this login already exists.', 409);
                }
                $db->exec('INSERT INTO users (email, password_hash, display_name, role, is_active) VALUES (:e, :h, :n, :r, 1)',
                    ['e' => $login, 'h' => password_hash($password, PASSWORD_BCRYPT), 'n' => $name, 'r' => $role]);
                $id = (int)($rows($ctx, 'SELECT id FROM users WHERE email = :e', ['e' => $login])[0]['id'] ?? 0);
                return ['id' => $id, 'login' => $login, 'display_name' => $name, 'role' => $role, 'is_active' => true];
            },
            'users.update' => static function (array $p, \ShapeRuntime\Core\CommandContext $ctx) use ($roles, $fail, $find, $otherActiveAdmins, $self): array {
                $id = (int)($p['id'] ?? 0);
                $u = $find($ctx, $id);
                $name = array_key_exists('display_name', $p) ? trim((string)$p['display_name']) : (string)$u['display_name'];
                $role = array_key_exists('role', $p) ? (string)$p['role'] : (string)$u['role'];
                $active = array_key_exists('is_active', $p) ? (int)(bool)$p['is_active'] : (int)$u['is_active'];
                if ($name === '') {
                    throw $fail('VALIDATION_ERROR', 'Name is required.');
                }
                if (!in_array($role, $roles, true)) {
                    throw $fail('VALIDATION_ERROR', 'Role is not allowed.');
                }
                $roleChanged = $role !== $u['role'] || $active !== (int)$u['is_active'];
                if ($roleChanged && $id === $self($ctx)) {
                    throw $fail('FORBIDDEN', 'You cannot change your own role or deactivate yourself.', 403);
                }
                if ($roleChanged && $u['role'] === 'admin' && (int)$u['is_active'] === 1 && ($role !== 'admin' || $active === 0) && $otherActiveAdmins($ctx, $id) === 0) {
                    throw $fail('FORBIDDEN', 'At least one active admin must remain.', 403);
                }
                $db = $ctx->database();
                $db->exec('UPDATE users SET display_name = :n, role = :r, is_active = :a WHERE id = :id', ['n' => $name, 'r' => $role, 'a' => $active, 'id' => $id]);
                if ($roleChanged) {
                    // end their sessions: refresh tokens are revoked, the access token expires within its TTL
                    $db->exec('UPDATE refresh_tokens SET revoked_at = CURRENT_TIMESTAMP WHERE user_id = :id AND revoked_at IS NULL', ['id' => $id]);
                }
                return ['id' => $id, 'display_name' => $name, 'role' => $role, 'is_active' => (bool)$active];
            },
            // Own reminder address (opt-in): empty = reminder off. Only the caller's own row is touched.
            'profile.notify.get' => static function (array $p, \ShapeRuntime\Core\CommandContext $ctx) use ($rows, $self): array {
                return ['notify_email' => (string)($rows($ctx, 'SELECT notify_email FROM users WHERE id = :id', ['id' => $self($ctx)])[0]['notify_email'] ?? '')];
            },
            'profile.notify.set' => static function (array $p, \ShapeRuntime\Core\CommandContext $ctx) use ($fail, $self): array {
                $mail = trim((string)($p['notify_email'] ?? ''));
                if ($mail !== '' && (strlen($mail) > 190 || filter_var($mail, FILTER_VALIDATE_EMAIL) === false)) {
                    throw $fail('VALIDATION_ERROR', 'Enter a valid e-mail address, or leave it empty to turn the reminder off.');
                }
                $ctx->database()->exec('UPDATE users SET notify_email = :m WHERE id = :id', ['m' => $mail === '' ? null : $mail, 'id' => $self($ctx)]);
                return ['notify_email' => $mail];
            },
            'users.delete' => static function (array $p, \ShapeRuntime\Core\CommandContext $ctx) use ($fail, $find, $otherActiveAdmins, $self, $rows): array {
                $id = (int)($p['id'] ?? 0);
                $u = $find($ctx, $id);
                if ($id === $self($ctx)) {
                    throw $fail('FORBIDDEN', 'You cannot delete yourself.', 403);
                }
                if ($u['role'] === 'admin' && (int)$u['is_active'] === 1 && $otherActiveAdmins($ctx, $id) === 0) {
                    throw $fail('FORBIDDEN', 'At least one active admin must remain.', 403);
                }
                $db = $ctx->database();
                if ((int)($rows($ctx, 'SELECT COUNT(*) AS n FROM worklogs WHERE user_id = :id', ['id' => $id])[0]['n'] ?? 0) > 0) {
                    throw $fail('HAS_WORKLOGS', 'The user has worklogs and cannot be deleted. Deactivate them instead.', 409);
                }
                $db->exec('DELETE FROM users WHERE id = :id', ['id' => $id]); // rates and tokens go with it (ON DELETE CASCADE)
                return ['id' => $id, 'deleted' => true];
            },
        ];
    })(),

    'exclude_tables' => ['users', 'refresh_tokens'],
];
