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

*Dokumentace níže je česky.*

MVP evidence worklogů vývojářů: single-tenant REST/OData API postavené na [Shape](../shape) (DB-first). Schéma v `database/schema.sql` je API.

## Struktura

```
public/api.php        vstup API (document root = public/)
public/index.html     webové UI (Vue 3 + Ant Design Vue z CDN, bez kompilace) + app.js, app.css, docs.js (texty stránek MCP a API)
tools/gen-circuit.py  vygeneruje SVG pozadí s obvody do public/index.html (python3 tools/gen-circuit.py public/index.html)
config/database.php   přístupová práva, validace, reportovací masky
config/env.local.php  DB + JWT (mimo git; vzor env.example.php)
database/schema.sql   MySQL schéma
lib/shape/            zkopírovaná knihovna Shape (vendored)
bin/sync-shape.sh     aktualizace lib/shape z ../shape/php
bin/create-user.php   vypíše SQL pro založení uživatele
bin/deploy.sh         nasazení přes FTPS
```

## Jak je připojená knihovna Shape

Knihovna je **zkopírovaná** do `lib/shape/` (bez Composeru, funguje i na sdíleném hostingu a verze je zafixovaná v repu).
Aktualizace: `bin/sync-shape.sh` (volitelně cesta k `shape/php`), pak commit.

## Spuštění

```bash
mysql -u USER -p DBNAME < database/schema.sql
cp config/env.example.php config/env.local.php     # vyplnit DB a jwt_secret
php bin/create-user.php admin "Admin" admin   # vypíše SQL INSERT, vložit v phpMyAdmin
php -S 127.0.0.1:8099 -t public
```

## Webové UI

Otevřete `https://<doména>/worklog/` (lokálně `php -S 127.0.0.1:8099 -t public` a `http://127.0.0.1:8099/`). Čisté statické soubory, Vue a Ant Design se načítají z CDN, nic se nekompiluje.

- **Vzhled:** barvy a logo ve stylu Trafinoil (žlutý emblém, „trafin“ + „oil“), pozadí s motivem obvodů a spojnic, **světlý a tmavý režim** (výchozí podle systému) a **čeština / angličtina**. Přepínače jsou v menu profilu dole v panelu a na přihlašovací stránce; volba se pamatuje v prohlížeči.
- **MCP** a **API:** stránky v menu popisují připojení k MCP serveru (Claude Code, Claude Desktop, claude.ai, skills) a popis API s příklady. Texty jsou v `public/docs.js` (česky i anglicky).
- **Přihlášení** jménem a heslem; token se obnovuje automaticky. Logo a název jsou nahoře a jméno s profilem dole v postranním panelu (ten je ve výchozím stavu úzký pruh, rozbalí se klepnutím na logo). Heslo si uživatel změní v menu profilu (Změnit heslo): zadá současné a dvakrát nové (min. 8 znaků), ostatní relace se odhlásí a tato zůstane přihlášená.
- **Přehled:** volba období: aktuální týden, aktuální měsíc, předchozí měsíc (po dnech, průměr na pracovní den) nebo 3 / 6 / 12 měsíců (po měsících, bez rozlišení let), jeden sloupcový graf, který admin v pohledu celého týmu přepíná mezi členěním **Projekt / Vývojář** (výchozí je vývojář a náklady v Kč; běžný uživatel má hodiny podle projektů), tabulka členové × měsíce. Admin vidí celý tým a po kliknutí na člena nebo výběrem vidí jednotlivce; běžný uživatel jen sebe.
- **Sazby a náklady (jen admin):** stránka **Sazby** nastavuje hodinovou sazbu každého uživatele s historií (sazba platí od zvoleného data, starší záznamy zůstanou na dřívější sazbě). Kdo nemá vlastní sazbu, počítá se s výchozí **100 Kč/h** (`$defaultHourlyRate` v `config/database.php`). Přehled má u admina kartu **Náklady** a přepínač **Hodiny / Náklady**, který přepne graf, členy, úkoly i tabulku. Běžný uživatel sazby ani náklady nevidí. Tabulka `user_rates` se zakládá migrací `database/migrations/2026-11-user-rates.sql` (bez ní se počítá jen s výchozí sazbou).
- **Záznamy:** tabulka s filtrem od–do, hledáním, řazením, stránkováním a exportem do CSV (středníky, UTF-8 s BOM, pro Excel). Nový, upravit a smazat v modálních oknech. Délka se píše např. `1h 30m`, `45m`, `1:30`; neznámý klíč úkolu (např. `APS-2232`) se založí automaticky.
- Uživatel vidí a upravuje jen své záznamy, admin všechny a může je přiřadit komukoli.

## Datový model

| Tabulka | Účel |
|---|---|
| `users`, `refresh_tokens` | přihlášení jménem a heslem (jméno je ve sloupci `email`, pole loginu se jmenuje `email`) |
| `issue_trackers` | zdroj ticketů (Jira teď, jiný tracker později) |
| `projects` | dimenze pro reporting |
| `issues` | lokální odkaz na ticket: `tracker_id` + `external_key` (např. `APS-123`) |
| `worklogs` | `user_id`, `issue_id` nebo `project_id`, `started_at`, `seconds`, `description`; `external_id` + `synced_at` pro nahrání do trackeru |

Všechna id jsou `INT`, vazby jsou cizí klíče. `created_by/at`, `updated_by/at` plní Shape sám.

## API (příklady)

```bash
B=http://127.0.0.1:8099/api.php
# login
curl -s $B -X POST -H 'content-type: application/json' -d '{"op":"auth.token","payload":{"email":"jan","password":"..."}}'
# změna vlastního hesla (vyžaduje token a současné heslo; odhlásí ostatní relace)
curl -s $B -X POST -H "Authorization: Bearer $TOKEN" -H 'content-type: application/json' \
  -d '{"op":"auth.change-password","payload":{"current_password":"...","new_password":"..."}}'
# výpis (OData)
curl -s "$B/worklogs?\$filter=user_id eq 2&\$orderby=started_at" -H "Authorization: Bearer $TOKEN"
# zápis
curl -s $B -X POST -H "Authorization: Bearer $TOKEN" -H 'content-type: application/json' \
  -d '{"op":"mutation","payload":{"mutations":[{"table":"worklogs","action":"insert","data":{"user_id":2,"issue_id":1,"started_at":"2026-11-25 09:00:00","seconds":3600}}]}}'
# reporty za období [from, to)
curl -s "$B/_/reports.byUser?from=2026-11-01&to=2026-12-01" -H "Authorization: Bearer $TOKEN"
```

UI čte hlavně `reports.worklogs` (seznam s uživatelem, úkolem, projektem a odkazem) a `lookup.users` / `lookup.issues` (číselníky do formuláře). Další reporty: `reports.byUser`, `byProject`, `byIssue`, `byDay`. Čas je v sekundách. Popis všeho: `GET /api.php?manifest`.

## Role a viditelnost dat

- `user`: vidí a zapisuje **jen vlastní worklogy** (řádkový scope `user_id` = jeho `users.id`, volba `self` ve Shape); `user_id` může vynechat, doplní se sám, cizí hodnota je odmítnuta (`SCOPE_MISMATCH`). Reporty `reports.*` počítá jen z vlastních worklogů. Čte issues, projekty a trackery, zapisuje issues.
- `admin`: vidí a zapisuje worklogy všech (musí uvést `user_id`), reporty počítá přes všechny; navíc spravuje `projects` a `issue_trackers`.
- Hesla: uživatel si změní vlastní přes `auth.change-password`; admin resetuje cizí přes `auth.admin.change-password` (`{"email":"<login>","new_password":"..."}`). Přihlašovací jména nemusí být e-maily (`login_format: any`).
- Po změně práv se uživatelé musí znovu přihlásit (staré tokeny scope nenesou).

## Nasazení na hosting

`bin/deploy.sh` nahraje kód do `apps/worklog/` a veřejný vstup do `www/worklog/` (nic jiného na účtu nemění). Před tím musí existovat `config/env.local.php` s údaji k databázi a `jwt_secret`. API pak běží na `https://<doména>/worklog/api.php`.

## Co v MVP není (vědomě)

- Nahrání worklogů do Jiry (schéma má `external_id` a `synced_at`, až bude potřeba).
- Správa uživatelů přes API (zakládají se skriptem), MCP, multi-tenancy.
