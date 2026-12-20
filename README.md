# Worklog

> Simple time tracking for developers, with a REST/OData API and web UI built on the Shape library.

**Worklog** is time tracking for development teams. A developer logs what they worked on and for how long in one line (`APS-2232 1h30m fix export`). Managers get overviews by project, developer and month, including costs. Entries can be created through the web UI, the REST/OData API or an MCP server, so an AI assistant can log time too.

- **Quick entry and inline editing** in the entry list, with filters, search and CSV export for Excel
- **Reports** by period, project and person; for admins also costs based on hourly rates with history
- **Roles:** a user sees and edits only their own entries, an admin sees the whole team
- **Issues from a tracker** (Jira for now) are created automatically from the key; the model allows for other trackers and for pushing worklogs back
- **No build step and no Composer:** PHP + MySQL, Vue 3 and Ant Design from a CDN, runs on shared hosting; the database schema is the API definition
- **Czech and English** UI, light and dark mode

---

MVP time tracking for developers: a single-tenant REST/OData API built on [Shape](../shape) (database-first). The schema in `database/schema.sql` is the API.

## Structure

```
public/api.php        API entry point (document root = public/)
public/index.html     web UI (Vue 3 + Ant Design Vue from a CDN, no build step) + app.js, app.css, docs.js (texts of the MCP and API pages)
tools/gen-circuit.py  generates the SVG circuit background into public/index.html (python3 tools/gen-circuit.py public/index.html)
config/database.php   access rights, validation, reporting masks
config/env.local.php  DB + JWT (not in git; template: env.example.php)
database/schema.sql   MySQL schema
lib/shape/            copied Shape library (vendored)
bin/sync-shape.sh     updates lib/shape from ../shape/php
bin/create-user.php   prints the SQL that creates a user
bin/deploy.sh         deployment over FTPS
```

## How the Shape library is included

The library is **copied** into `lib/shape/` (no Composer, works on shared hosting, and the version is pinned in the repository).
To update: `bin/sync-shape.sh` (optionally with the path to `shape/php`), then commit.

## Getting started

```bash
mysql -u USER -p DBNAME < database/schema.sql
cp config/env.example.php config/env.local.php     # fill in the DB and jwt_secret
php bin/create-user.php admin "Admin" admin   # prints an SQL INSERT, run it in phpMyAdmin
php -S 127.0.0.1:8099 -t public
```

## Web UI

Open `https://<domain>/worklog/` (locally: `php -S 127.0.0.1:8099 -t public` and `http://127.0.0.1:8099/`). Plain static files; Vue and Ant Design are loaded from a CDN, nothing is compiled.

- **Look:** Trafinoil-style colors and logo (yellow emblem, "trafin" + "oil"), a background of circuits and connectors, **light and dark mode** (system default) and **Czech / English**. The switches are in the profile menu at the bottom of the side panel and on the login page; the choice is remembered in the browser.
- **MCP** and **API:** the pages in the menu describe how to connect to the MCP server (Claude Code, Claude Desktop, claude.ai, skills) and the API with examples. The texts are in `public/docs.js` (Czech and English).
- **Login** with a user name and password; the token is refreshed automatically. The logo and name are at the top and the user name with the profile at the bottom of the side panel (a narrow strip by default, click the logo to expand it). A user changes their password in the profile menu (Change password): they enter the current one and the new one twice (min. 8 characters); other sessions are signed out and this one stays signed in.
- **Overview:** period selection: current week, current month, previous month (by days, average per working day) or 3 / 6 / 12 months (by months, years not distinguished); one bar chart, which an admin viewing the whole team switches between **Project / Developer** breakdown (default is developer, with costs in CZK; a regular user sees hours by project); a members × months table. An admin sees the whole team and, by clicking a member or choosing one, an individual; a regular user sees only themselves.
- **Rates and costs (admin only):** the **Rates** page sets each user's hourly rate with history (a rate applies from the chosen date, older entries keep the earlier rate). Anyone without their own rate is counted at the default **100 CZK/h** (`$defaultHourlyRate` in `config/database.php`). For an admin the overview has a **Costs** card and an **Hours / Costs** switch that changes the chart, members, tasks and the table. A regular `user` sees neither rates nor costs; a `user_costs` user sees the costs of their own entries only. The `user_rates` table is created by the migration `database/migrations/2026-11-user-rates.sql` (without it only the default rate is used).
- **Entries:** a table with a from–to filter, search, sorting, paging and CSV export (semicolons, UTF-8 with BOM, for Excel). New, edit and delete in modal windows. A duration is written as e.g. `1h 30m`, `45m`, `1:30`; an unknown task key (e.g. `APS-2232`) is created automatically.
- A user sees and edits only their own entries; an admin sees all of them and can assign them to anyone.

## Reminder about missing entries (optional)

Built on the Shape **Notify** module, no custom mail code: the mask `notify.missingDays` (config/database.php) lists, per opted-in active user, the workdays (Mon–Fri) of the last 7 days without any worklog; the rule `missing_entries` mails each person their own list, at most once per `repeat_days` (7).

- **Per user, opt-in:** everyone chooses in the profile menu (*Upozornění e-mailem*) — an address turns it on, an empty one turns it off. Nobody is mailed before they enter an address.
- **Setup (once):** run `database/migrations/2026-12-missing-entries-reminder.sql` (adds `users.notify_email` and the `notification_outbox` table), then add the block from `config/env.example.php` to the **server's** `config/env.local.php` (SMTP transport + `cron_key`). The SMTP password lives only there, never in git; without the block nothing runs.
- **Delivery without cron:** `api.php` delivers due mails after the reply is sent and evaluates the rule at most once an hour (`Shape\Notify\NotifyRunner::runAfterResponse`). Optionally call `https://<host>/cron.php?key=<cron_key>` from an uptime monitor every few hours (wrong key → 403).
- **Test:** `WL_TEST_DB_PORT=3391 WL_TEST_DB_PASS=… php tools/test-reminder.php` (throw-away MySQL/MariaDB database).
- Public holidays are not known; a holiday looks like a missing day (the mail says so).

## Data model

| Table | Purpose |
|---|---|
| `users`, `refresh_tokens` | login with a user name and password (the name is stored in the `email` column, and the login field is called `email`) |
| `issue_trackers` | source of tickets (Jira now, another tracker later) |
| `projects` | dimension for reporting |
| `issues` | local reference to a ticket: `tracker_id` + `external_key` (e.g. `APS-123`) |
| `worklogs` | `user_id`, `issue_id` or `project_id`, `started_at`, `seconds`, `description`; `external_id` + `synced_at` for pushing to the tracker |

All ids are `INT`, relations are foreign keys. `created_by/at` and `updated_by/at` are filled in by Shape itself.

## API (examples)

```bash
B=http://127.0.0.1:8099/api.php
# login
curl -s $B -X POST -H 'content-type: application/json' -d '{"op":"auth.token","payload":{"email":"jan","password":"..."}}'
# change your own password (needs a token and the current password; signs out other sessions)
curl -s $B -X POST -H "Authorization: Bearer $TOKEN" -H 'content-type: application/json' \
  -d '{"op":"auth.change-password","payload":{"current_password":"...","new_password":"..."}}'
# list (OData)
curl -s "$B/worklogs?\$filter=user_id eq 2&\$orderby=started_at" -H "Authorization: Bearer $TOKEN"
# write
curl -s $B -X POST -H "Authorization: Bearer $TOKEN" -H 'content-type: application/json' \
  -d '{"op":"mutation","payload":{"mutations":[{"table":"worklogs","action":"insert","data":{"user_id":2,"issue_id":1,"started_at":"2026-11-25 09:00:00","seconds":3600}}]}}'
# reports for a period [from, to)
curl -s "$B/_/reports.byUser?from=2026-11-01&to=2026-12-01" -H "Authorization: Bearer $TOKEN"
```

The UI mainly reads `reports.worklogs` (a list with user, task, project and link) and `lookup.users` / `lookup.issues` (lookups for the form). Other reports: `reports.byUser`, `byProject`, `byIssue`, `byDay`. Time is in seconds. Description of everything: `GET /api.php?manifest`.

### For other apps (e.g. an issue tracker)
- **Log time by issue key:** command `worklogs.log` (any logged-in role). The issue is looked up by tracker + key and created when unknown (project from the key prefix). Only an admin may pass `user_id` for someone else.
  ```bash
  curl -s $B -X POST -H "Authorization: Bearer $TOKEN" -H 'content-type: application/json' \
    -d '{"op":"command","payload":{"name":"worklogs.log","params":{"tracker":"aps-tracker","key":"APS-2716","seconds":5400,"started_at":"2026-12-01 09:30:00","description":"...","external_id":"te-42"}}}'
  ```
  `tracker` is the `issue_trackers.name` (default: the first tracker; an unknown one is an error: an admin registers it). `seconds` 1–86400, `started_at` defaults to now, `external_id` (max 50 chars) makes the call idempotent (same issue + `external_id` returns the existing entry with `"created": false`).
- **Time spent per issue:** `GET $B/_/reports.spentByIssue?tracker=aps-tracker&keys=APS-2716,APS-2717` returns `external_key, seconds, entries, last_started_at` for the whole team, all time. It deliberately returns only totals (no costs, no names); keys without worklogs are omitted.
- **Which tracker is used:** `issue_trackers.is_default` marks the tracker that new issues go to (the UI and `worklogs.log` without `tracker`). Issue links come from `url_template` (`{base}`, `{key}`; empty = `{base}/browse/{key}`), e.g. `{base}/#/issue/{key}` for the APS tracker. Switching is global: admin page **Trackers** or the command `trackers.activate` (`{"id": 2, "repoint": true}`); `repoint` also moves existing issues of the other trackers to it (keys are the same in both systems; worklogs of an issue that already exists there are merged into it). Existing databases: run `database/migrations/2026-12-tracker-switch.sql` once.
- **Login throttling:** after 8 failed logins per name (or 40 per IP) within 15 minutes the API answers HTTP 429 with `Retry-After` (Shape `auth.login_throttle`, enabled in `config/database.php`). It needs the `login_attempts` table: existing databases run `database/migrations/2026-12-login-throttle.sql` **before** deploying, otherwise login fails with `AUTH_CONFIG_ERROR`. Behind a reverse proxy add the proxy address to `auth.login_throttle.trusted_proxies` in `config/env.local.php`.
- **Deep link:** `#/new?issue=APS-2716&dur=1h30m&description=text&date=2026-12-01` opens the new-entry dialog prefilled (after login if needed). All parameters are optional.

## Importing worklogs from Jira

`bin/jira-sync.py` pulls worklogs from Jira (read only) into Worklog through its API, for the whole team (projects APS, SUP HelpDesk, DS Dispečer, DIG DigiTeam; override with `JIRA_PROJECTS`). It is a dry run unless you pass `--apply`.

```bash
export JIRA_EMAIL=... JIRA_API_TOKEN=...          # Jira Cloud login
export WORKLOG_USER=... WORKLOG_PASSWORD=...      # Worklog admin
bin/jira-sync.py                # preview
bin/jira-sync.py --apply        # write
bin/jira-sync.py --since 2026-11-01
```

Each Jira worklog id is stored in `worklogs.external_id`, so re-runs never duplicate. A hand-typed entry with the same user, issue, day and duration is adopted rather than duplicated. Jira authors are matched to Worklog users by display name; unmatched authors are listed and skipped. Missing issues are created. By default it looks back 45 days (developers log back-dated time), updates hours changed in Jira after import, and reports Worklog entries that no longer exist in Jira (they are not deleted).

## Roles and data visibility

- `user`: sees and writes **only their own worklogs** (row scope `user_id` = their `users.id`, the `self` option in Shape); `user_id` can be omitted and is filled in automatically, a foreign value is rejected (`SCOPE_MISMATCH`). The `reports.*` reports count only their own worklogs. They read issues, projects and trackers and write issues.
- `user_costs`: the same as `user` (own entries only) plus the **cost of their own hours**: `reports.costs` is row-scoped to their `user_id`, so the Costs card and the Hours / Costs switch appear, but only for themselves. Rates (`user_rates`, `lookup.defaultRate`) stay admin-only. Because roles are enforced by Shape on the server, this holds for the UI, the REST/OData API and MCP alike.
- `user` sees hours only: no costs and no rates, in the UI or through any API.
- `admin`: sees and writes everyone's worklogs (must specify `user_id`), reports count across all of them; also manages `projects` and `issue_trackers`.
- Passwords: a user changes their own through `auth.change-password`; an admin resets someone else's through `auth.admin.change-password` (`{"email":"<login>","new_password":"..."}`). Login names do not have to be e-mail addresses (`login_format: any`).
- **Trackers page (admin):** list, add and edit trackers (name, type, base URL, link template) and switch the default tracker for everyone (optionally moving the existing issues).
- **Users page (admin):** list, create, edit name / role / active, set a new password, delete. Backed by the commands `users.create`, `users.update`, `users.delete` (admin-only via `command_roles`; the `users` table is a Shape secret table with no generic CRUD) and the built-in `auth.admin.change-password`. You cannot change your own role, deactivate or delete yourself, the last active admin cannot be removed, and a user with worklogs cannot be deleted (deactivate instead). A role change or deactivation revokes the user's refresh tokens, so they are signed out when the access token expires (within an hour). `bin/create-user.php` still works for the first admin.
- After a change of rights users must sign in again (old tokens do not carry the scope).

## Deployment to hosting

Worklog runs at https://worklog.androsoft.cz/ (hosting ftp.androsoft.cz, explicit FTPS only).

```bash
bin/deploy.sh --dry-run   # list what would be uploaded
bin/deploy.sh             # upload; never deletes anything on the server
```

- The script uses the `ftp-deploy` helper (`~/.claude/skills/ftp-deploy/scripts/ftp-lib.sh`): TLS is forced for login and data, the certificate chain is verified and the server certificate must match a pinned SHA-256 fingerprint. There is no plain-FTP fallback.
- No credentials are in this repo. Host, user, pin and the remote folder (`FTP_WORKLOG_DIR`) are in `~/.config/androsoft-deploy/ftp.env`; the password is in the macOS Keychain (service `androsoft-ftp`).
- The server layout is flat: code and public files share one document root (`/androsoft_cz/worklog`). `api.php` finds `lib/` and `config/` next to itself locally (`public/` as document root) and on the server alike.
- The server keeps its own `config/env.local.php` (database and `jwt_secret`); the script never uploads it. For a first-time setup, upload it once with `WORKLOG_ENV_LOCAL=/path/to/env.local.php bin/deploy.sh`.
- `database/` (schema, admin script) and `bin/` are not uploaded.

### Security notes

- `deploy/root.htaccess` becomes the root `.htaccess`: no directory listing, `Authorization` passed to PHP, security headers (HSTS, `nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, CSP `frame-ancestors`).
- `deploy/deny.htaccess` is uploaded into `config/` and `lib/` (`Require all denied`), because they sit inside the document root. Moving them above the document root would be safer if the hosting offers a folder there.
- `api.php` has an error guard: the host forces `display_errors=On`, so errors are logged and never printed; a fatal error returns a generic JSON 500.
- `database/create-admin.sql` holds the admin password hash and is git-ignored. Do not upload it, and change the admin password if it was ever reachable from the web.

## Not in the MVP (on purpose)

- Pushing worklogs to Jira (the schema has `external_id` and `synced_at` for when it is needed).
- Multi-tenancy.

The MCP server is built in: it is served at `/api.php?mcp` (streamable HTTP, same login and roles as the API), see the MCP page in the web UI.
