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
            'sql' => 'SELECT id, display_name, is_active FROM users ORDER BY is_active DESC, display_name',
            'params' => [],
            'roles' => ['admin'],
            'description' => 'All users (id, display name, is_active); inactive ones (former colleagues) only matter for rates and reports.',
        ],
        'lookup.issues' => [
            'sql' => 'SELECT i.id, i.external_key AS issue, i.project_id FROM issues i ORDER BY i.id DESC',
            'params' => [],
            'roles' => ['admin', 'user', 'user_costs'],
            'description' => 'All known issues (id, key, project) for the issue picker.',
        ],
    ],

    'exclude_tables' => ['users', 'refresh_tokens'],
];
