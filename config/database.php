<?php

declare(strict_types=1);

/**
 * DB-first: the schema in database/schema.sql IS the API.
 * Connection and auth settings come from config/env.local.php (see env.example.php).
 */
/** Hourly rate (CZK) used for everyone without an own rate in user_rates. */
$defaultHourlyRate = 100;

$scoped = static function (array $masks): array {
    // Users get own rows only (placeholder bound from their token); unscoped roles (admin) get the variant without it.
    foreach ($masks as &$mask) {
        $mask['sql_unscoped'] = str_replace('{SCOPE}', '', $mask['sql']);
        $mask['sql'] = str_replace('{SCOPE}', 'AND w.user_id = :__scope_user_id', $mask['sql']);
    }
    return $masks;
};

return [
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
                             CONCAT(t.base_url, \'/browse/\', i.external_key) AS url,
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
            'sql' => 'SELECT i.id AS issue_id, i.external_key, CONCAT(t.base_url, \'/browse/\', i.external_key) AS url, SUM(w.seconds) AS seconds, COUNT(*) AS entries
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
        'users.create' => ['admin'],
        'users.update' => ['admin'],
        'users.delete' => ['admin'],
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
