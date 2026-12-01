/* In-app documentation (MCP, API) — Czech + English. Written for a regular user who logs hours.
   Code samples are shared; {API}, {MCP} and {LOGIN} are replaced at runtime. */
(() => {
  'use strict';
  const P = (x) => ({ t: 'p', x });
  const H = (x) => ({ t: 'h3', x });
  const L = (...items) => ({ t: 'ul', items });
  const N = (kind, x) => ({ t: 'note', kind, x });
  const C = (ref, title) => ({ t: 'code', ref, title });
  const T = (head, rows) => ({ t: 'table', head, rows });

  const CODE = {
    quick: `1,5h APS-2236                              dnes, 1,5 h
20.4.2027 30m APS-654                      20. 4. 2027, 30 minut
19.4.2027 1d APS-555 celý den na školení   19. 4. 2027, 8 h + popis
včera 2h30m APS-12 oprava exportu          včera, 2 h 30 m`,

    quickEn: `1.5h APS-2236                              today, 1.5 h
20.4.2027 30m APS-654                      20 Apr 2027, 30 minutes
19.4.2027 1d APS-555 all-day training      19 Apr 2027, 8 h + description
yesterday 2h30m APS-12 export fix          yesterday, 2 h 30 m`,

    quickApi: `1,5h APS-2236                -> seconds 5400,  started_at = now
20.4.2027 30m APS-654        -> seconds 1800,  started_at 2027-04-20 08:00:00
19.4.2027 1d APS-555 ...     -> seconds 28800, started_at 2027-04-19 08:00:00`,

    login: `curl -s {API} -X POST -H 'Content-Type: application/json' \\
  -d '{"op":"auth.token","payload":{"email":"{LOGIN}","password":"YOUR-PASSWORD"}}'
# -> {"access_token":"eyJ...","token_type":"Bearer","expires_in":3600,"refresh_token":"...","user":{...}}`,

    refresh: `# new token pair from the refresh token (valid 30 days, one-time use)
curl -s {API} -X POST -H 'Content-Type: application/json' \\
  -d '{"op":"auth.refresh","payload":{"refresh_token":"..."}}'

# change your own password (requires a valid token; revokes all refresh tokens)
curl -s {API} -X POST -H 'Content-Type: application/json' -H "Authorization: Bearer $TOKEN" \\
  -d '{"op":"auth.change-password","payload":{"current_password":"...","new_password":"..."}}'`,

    env: `# ~/.zshrc (or ~/.bashrc)
export WORKLOG_USER="{LOGIN}"
export WORKLOG_PASSWORD="..."`,

    helper: `#!/bin/sh
# ~/bin/worklog-headers.sh  (chmod +x) - prints the Authorization header for Claude Code
set -eu
CACHE="$HOME/.cache/worklog/token"
mkdir -p "$(dirname "$CACHE")"
if [ -z "$(find "$CACHE" -mmin -50 2>/dev/null)" ]; then
  BODY=$(jq -n --arg e "$WORKLOG_USER" --arg p "$WORKLOG_PASSWORD" \\
    '{op:"auth.token",payload:{email:$e,password:$p}}')
  curl -sf -X POST {API} \\
    -H 'Content-Type: application/json' --data-binary "$BODY" \\
    | jq -r '.access_token' > "$CACHE"
  chmod 600 "$CACHE"
fi
jq -n --arg t "$(cat "$CACHE")" '{Authorization: ("Bearer " + $t)}'`,

    addHelper: `chmod +x ~/bin/worklog-headers.sh
claude mcp add-json worklog --scope user \\
  '{"type":"http","url":"{MCP}","headersHelper":"'"$HOME"'/bin/worklog-headers.sh"}'`,

    addStatic: `TOKEN=$(curl -s {API} -X POST -H 'Content-Type: application/json' \\
  -d '{"op":"auth.token","payload":{"email":"{LOGIN}","password":"YOUR-PASSWORD"}}' | jq -r .access_token)
claude mcp add --transport http worklog "{MCP}" --header "Authorization: Bearer $TOKEN"`,

    verify: `claude mcp list        # "worklog" should be listed as connected
# inside a Claude Code session:
/mcp`,

    mcpRaw: `curl -s "{MCP}" -X POST -H 'Content-Type: application/json' -H "Authorization: Bearer $TOKEN" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"curl","version":"1"}}}'
curl -s "{MCP}" -X POST -H 'Content-Type: application/json' -H "Authorization: Bearer $TOKEN" \\
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/list"}'`,

    skillCs: `---
name: worklog
description: Zapisuje a vyhodnocuje odpracované hodiny (worklogy) v aplikaci Trafinoil Worklog přes MCP server "worklog". Použij, když uživatel chce zapsat čas na úkol (např. APS-2232), opravit nebo smazat svůj záznam, nebo zjistit kolik hodin odpracoval.
allowed-tools: mcp__worklog__reports_worklogs mcp__worklog__reports_byDay mcp__worklog__lookup_issues
---

# Worklog

Pracuješ s MCP serverem \`worklog\`. Uživatel vidí a zapisuje jen své vlastní záznamy.

## Pravidla
- Čas je v sekundách (seconds), 1 h = 3600. Uživateli ho ukazuj v hodinách a minutách.
- started_at je lokální čas Europe/Prague ve tvaru YYYY-MM-DD HH:MM:SS.
- user_id nikdy neposílej, doplní se samo.
- Období v reportech je [from, to): konec je výlučný. Celý listopad = from 2026-11-01, to 2026-12-01.
- Klíč úkolu má tvar APS-2232. Jeho id najdi v lookup_issues. Když klíč neexistuje, řekni to uživateli a nic nevymýšlej.
- Před smazáním záznamu se vždy zeptej na potvrzení.

## Zapsat čas
1. Najdi issue_id podle klíče (lookup_issues).
2. worklogs_mutate: action insert, data {issue_id, started_at, seconds, description}.
3. Shrň uživateli: úkol, datum, délku, text.

## Přehled hodin
reports_worklogs (kdy, úkol, odkaz, text) nebo reports_byDay (součty po dnech). Výsledek dej do tabulky, hodiny na 1 desetinné místo, nakonec součet.`,

    skillEn: `---
name: worklog
description: Records and summarises worked hours (worklogs) in the Trafinoil Worklog app through the MCP server "worklog". Use when the user wants to log time on an issue (e.g. APS-2232), fix or delete their own entry, or see how many hours they worked.
allowed-tools: mcp__worklog__reports_worklogs mcp__worklog__reports_byDay mcp__worklog__lookup_issues
---

# Worklog

You work with the MCP server \`worklog\`. The user sees and writes only their own entries.

## Rules
- Time is in seconds (seconds), 1 h = 3600. Show it to the user as hours and minutes.
- started_at is local Europe/Prague time as YYYY-MM-DD HH:MM:SS.
- Never send user_id; it is filled in automatically.
- Report periods are [from, to): the end is exclusive. All of November = from 2026-11-01, to 2026-12-01.
- An issue key looks like APS-2232. Find its id in lookup_issues. If the key does not exist, tell the user and do not invent anything.
- Always ask for confirmation before deleting an entry.

## Log time
1. Find issue_id from the key (lookup_issues).
2. worklogs_mutate: action insert, data {issue_id, started_at, seconds, description}.
3. Summarise for the user: issue, date, duration, text.

## Hours overview
reports_worklogs (when, issue, link, text) or reports_byDay (totals per day). Put the result in a table, hours with 1 decimal, total at the end.`,

    skillTree: `~/.claude/skills/worklog/
├── SKILL.md
└── scripts/
    └── worklog.sh      # only for the variant without MCP`,

    skillApiMd: `---
name: worklog-api
description: Logs and reads worked hours in the Trafinoil Worklog app through its HTTP API (script worklog.sh). Use for logging time on issues like APS-2232 when the MCP server is not connected.
allowed-tools: Bash(\${CLAUDE_SKILL_DIR}/scripts/*)
---

Use only the script \${CLAUDE_SKILL_DIR}/scripts/worklog.sh (it signs in with WORKLOG_USER / WORKLOG_PASSWORD).

- Read:  worklog.sh get "/_/reports.worklogs?from=2026-11-01&to=2026-12-01"
- Issue id from a key: worklog.sh get "/_/lookup.issues"
- Write: worklog.sh post '{"op":"mutation","payload":{"mutations":[{"table":"worklogs","action":"insert","data":{"issue_id":123,"started_at":"2026-11-26 09:00:00","seconds":5400,"description":"text"}}]}}'
- Time is in seconds, started_at is Europe/Prague local time, report periods are [from, to). Never send user_id.
- Ask before deleting anything.`,

    skillScript: `#!/usr/bin/env bash
# Usage: worklog.sh get "/_/reports.worklogs?from=2026-11-01&to=2026-12-01"
#        worklog.sh post '{"op":"mutation","payload":{"mutations":[...]}}'
set -euo pipefail
API="{API}"
CACHE="$HOME/.cache/worklog/token"
mkdir -p "$(dirname "$CACHE")"
if [ -z "$(find "$CACHE" -mmin -50 2>/dev/null)" ]; then
  jq -n --arg e "$WORKLOG_USER" --arg p "$WORKLOG_PASSWORD" '{op:"auth.token",payload:{email:$e,password:$p}}' \\
    | curl -sf -X POST "$API" -H 'Content-Type: application/json' --data-binary @- \\
    | jq -r .access_token > "$CACHE"
  chmod 600 "$CACHE"
fi
TOKEN=$(cat "$CACHE")
case "\${1:-}" in
  get)  curl -sf "$API\${2:?path}" -H "Authorization: Bearer $TOKEN" ;;
  post) curl -sf -X POST "$API" -H 'Content-Type: application/json' -H "Authorization: Bearer $TOKEN" --data-binary "\${2:?JSON body}" ;;
  *)    echo "usage: worklog.sh get <path> | post <json>" >&2; exit 2 ;;
esac`,

    readMask: `curl -s "{API}/_/reports.worklogs?from=2026-11-01&to=2026-12-01" -H "Authorization: Bearer $TOKEN"
# -> {"value":[{"id":2810,"started_at":"2026-11-15 17:00:00","issue_id":123,"issue":"APS-2232",
#               "url":"https://.../browse/APS-2232","seconds":3600,"description":"..."}, ...]}

curl -s "{API}/_/reports.byDay?from=2026-11-01&to=2026-12-01" -H "Authorization: Bearer $TOKEN"
# -> {"value":[{"day":"2026-11-15","seconds":14400}, ...]}

# issue id from its key: look for "issue":"APS-2232" in the result
curl -s "{API}/_/lookup.issues" -H "Authorization: Bearer $TOKEN"
# -> {"value":[{"id":123,"issue":"APS-2232"}, ...]}`,

    readOdata: `curl -s -G "{API}/worklogs" -H "Authorization: Bearer $TOKEN" \\
  --data-urlencode '$orderby=started_at desc' --data-urlencode '$top=50' \\
  --data-urlencode '$select=id,started_at,seconds,issue_id' --data-urlencode '$count=true'
# -> {"value":[{"id":...}], "@odata.count": 711}

# filter: applied before paging and $count (ops eq ne gt ge lt le, and / or / not, parentheses)
curl -s -G "{API}/worklogs" -H "Authorization: Bearer $TOKEN" \\
  --data-urlencode '$filter=started_at ge 2026-11-01 and seconds ge 3600' \\
  --data-urlencode '$top=50' --data-urlencode '$count=true'
# text: contains(description,'review')  startswith(description,'Fix')  endswith(description,'done')

curl -s "{API}/worklogs/2810" -H "Authorization: Bearer $TOKEN"         # one entry by id`,

    insert: `curl -s {API} -X POST -H 'Content-Type: application/json' -H "Authorization: Bearer $TOKEN" -d '{
  "op": "mutation",
  "payload": { "mutations": [
    { "table": "worklogs", "action": "insert",
      "data": { "issue_id": 123, "started_at": "2026-11-26 09:00:00", "seconds": 5400, "description": "Code review" } }
  ] }
}'
# -> {"results":[{"ref":null,"action":"insert","table":"worklogs","affected":1,"id":3085}]}`,

    update: `# update and delete address an entry by filter (always include the id)
-d '{"op":"mutation","payload":{"mutations":[
  {"table":"worklogs","action":"update","filter":{"id":3085},"data":{"seconds":7200,"description":"Code review + fixes"}},
  {"table":"worklogs","action":"delete","filter":{"id":3084}}
]}}'`,

    errorEx: `{"error":{"code":"VALIDATION_ERROR","message":"seconds must be positive"}}
{"error":{"code":"CONSTRAINT_VIOLATION","message":"Foreign key constraint failed: ...","hint":"Check that every *_id value points at an existing row...","detail":"FK_VIOLATION"}}
{"error":{"code":"AUTH_INVALID","message":"JWT expired."}}`,
  };

  const MCP_CS = {
    title: 'MCP server',
    lead: 'Aplikace má vestavěný MCP server (Model Context Protocol). Claude se k němu připojí a zapisuje a čte vaše hodiny stejně, jako to děláte vy v aplikaci. Vidí a upravuje jen vaše vlastní záznamy.',
    sections: [
      { id: 'prehled', h: 'Co server nabízí', blocks: [
        P('Adresa serveru je `{MCP}` (streamable HTTP, JSON-RPC přes POST). Autorizace je hlavičkou `Authorization: Bearer <token>`.'),
        L('`worklogs_mutate`: zápis, úprava a smazání záznamu (`action`: `insert`, `update`, `delete`).',
          '`worklogs_list`, `worklogs_get`: čtení záznamů.',
          '`reports_worklogs`: záznamy za období (kdy, úkol, odkaz, délka, text). `reports_byDay`: součty po dnech.',
          '`lookup_issues`: najde `id` úkolu podle klíče, např. `APS-2232`.',
          '**Chyby** mají tvar `code`, `message`, `hint` a často `expected` / `example`, takže Claude umí chybné volání opravit sám.'),
        N('ok', '**Tip:** při první práci přiložte k relaci zdroj `shape://README.md`. Claude pak hned zná nástroje i pravidla.'),
      ] },
      { id: 'rychly', h: 'Rychlý zápis v aplikaci', blocks: [
        P('Nad přehledem a seznamem záznamů je řádek pro rychlý zápis. Napište jednu větu a stiskněte Enter. Pod polem hned vidíte, jak se text přečetl.'),
        C('quick', 'Příklady'),
        L('**Datum** (volitelné, bez něj dnes): `20.4.`, `20.4.2027`, `2027-04-20`, `dnes`, `včera`.',
          '**Délka**: `30m`, `1,5h`, `1h30m`, `1:30`, `1d` (= 8 hodin).',
          '**Úkol**: klíč ve tvaru `APS-2236`. Neznámý klíč se založí automaticky.',
          '**Popis**: cokoli dalšího. Pořadí částí je libovolné.',
          'Záznam z dneška dostane aktuální čas, záznam k jinému dni nebo s `1d` začíná v 8:00. Čas můžete kdykoli upravit v dialogu záznamu.'),
      ] },
      { id: 'prihlaseni', h: 'Přihlášení a token', blocks: [
        P('Server používá stejný token jako aplikace. Získáte ho přihlášením (`auth.token`) a platí **1 hodinu**. Aby se Claude Code nemusel přihlašovat ručně, použijte níže `headersHelper`, který token obnovuje sám.'),
        C('login', 'Získání tokenu'),
        N('warn', 'Heslo nevkládejte do konfigurace ani do repozitáře, používejte proměnné prostředí. Token se chová jako heslo.'),
      ] },
      { id: 'claude-code', h: 'Claude Code (doporučeno)', blocks: [
        H('Varianta A: trvalé připojení s automatickým přihlášením'),
        P('Nastavte proměnné prostředí, uložte pomocný skript a zaregistrujte server na úrovni uživatele (`--scope user`, aby skript viděl proměnné prostředí).'),
        C('env', 'Proměnné prostředí'),
        C('helper', 'Skript s hlavičkou (vyžaduje jq a curl)'),
        C('addHelper', 'Registrace serveru'),
        L('Skript vypíše JSON `{"Authorization":"Bearer …"}` a token si uloží do `~/.cache/worklog/token` na 50 minut.',
          'Claude Code ho spouští při každém připojení; po odpovědi 401/403 ho spustí znovu a volání zopakuje. Časový limit skriptu je 10 s.'),
        H('Varianta B: rychle se statickým tokenem (platí 1 hodinu)'),
        C('addStatic', 'Jednorázové připojení'),
        H('Ověření'),
        C('verify', 'Kontrola připojení'),
        P('Když se server nepřipojí, otestujte ho napřímo:'),
        C('mcpRaw', 'Test protokolu přes curl'),
      ] },
      { id: 'desktop', h: 'Claude Desktop a claude.ai', blocks: [
        P('Ve webové aplikaci i v desktopu lze přidat vlastní konektor (Customize → Connectors → Add custom connector) s adresou `{MCP}`. U autentizace zvolte „No sign-in“ a token zadejte do pole Request headers jako `Authorization: Bearer <token>`. Podle dokumentace Anthropic jde o beta funkci dostupnou jen některým organizacím.'),
        N('warn', 'Token platí 1 hodinu a konektor ho neobnovuje. Po hodině je nutné konektor smazat a přidat znovu s novým tokenem. Pro každodenní práci proto doporučujeme Claude Code s `headersHelper`.'),
      ] },
      { id: 'skills', h: 'Jak MCP nejlépe využít ve skills', blocks: [
        P('MCP dodá nástroje, **skill** (soubor `SKILL.md`) naučí Claude postup: jak zapsat hodiny a jaká pravidla platí. Claude Code skill načte sám podle popisu (`description`), nebo ho spustíte příkazem `/worklog`.'),
        L('Osobní skill: `~/.claude/skills/worklog/SKILL.md` (platí všude). Projektový: `.claude/skills/worklog/SKILL.md` (sdílí tým v gitu).',
          'Pravidla (sekundy, období `[from, to)`, tvar klíče úkolu) patří do skillu, ne do každého zadání.',
          '`allowed-tools` předschvaluje jen čtecí volání. Zápis (`worklogs_mutate`) Claude Code vždy potvrdí, což je záměr.',
          'Názvy MCP nástrojů mají tvar `mcp__<server>__<nástroj>`, tedy `mcp__worklog__reports_byDay`, pokud jste server pojmenovali `worklog`. Přesný zápis v `allowed-tools` si ověřte přes `/mcp` ve své verzi.'),
        C('skillCs', '~/.claude/skills/worklog/SKILL.md'),
        H('Příklady zadání'),
        L('„Zapiš mi dnes od 9:00 hodinu a půl na APS-2232: oprava exportu.“',
          '„Kolik hodin jsem měl minulý týden po dnech?“',
          '„Najdi mé záznamy bez popisu za posledních 14 dní a navrhni jim text.“',
          '„Oprav včerejší záznam na APS-2232 na dvě hodiny.“'),
      ] },
      { id: 'tipy', h: 'Bezpečnost', blocks: [
        L('Token se chová jako heslo. Nikdy ho nevkládejte do sdílených souborů ani do chatu.',
          'Odebrání připojení: `claude mcp remove worklog`. Změna hesla v aplikaci odhlásí všechny relace; už vydaný token platí nejvýše do konce své hodiny.',
          'Claude má jen vaše práva: vidí a mění pouze vaše záznamy.'),
      ] },
    ],
  };

  const MCP_EN = {
    title: 'MCP server',
    lead: 'The app has a built-in MCP server (Model Context Protocol). Claude connects to it and logs and reads your hours just as you do in the app. It sees and edits only your own entries.',
    sections: [
      { id: 'prehled', h: 'What the server offers', blocks: [
        P('The server URL is `{MCP}` (streamable HTTP, JSON-RPC over POST). Authorisation is the `Authorization: Bearer <token>` header.'),
        L('`worklogs_mutate`: create, edit and delete an entry (`action`: `insert`, `update`, `delete`).',
          '`worklogs_list`, `worklogs_get`: read entries.',
          '`reports_worklogs`: entries for a period (when, issue, link, duration, text). `reports_byDay`: totals per day.',
          '`lookup_issues`: finds the `id` of an issue from its key, e.g. `APS-2232`.',
          '**Errors** carry `code`, `message`, `hint` and often `expected` / `example`, so Claude can correct a bad call by itself.'),
        N('ok', '**Tip:** attach the resource `shape://README.md` to the session at the start. Claude then knows the tools and the rules right away.'),
      ] },
      { id: 'rychly', h: 'Quick entry in the app', blocks: [
        P('Above the overview and the entry list there is a quick-entry line. Type one sentence and press Enter. Below the field you immediately see how the text was read.'),
        C('quickEn', 'Examples'),
        L('**Date** (optional, defaults to today): `20.4.`, `20.4.2027`, `2027-04-20`, `today`, `yesterday`.',
          '**Duration**: `30m`, `1.5h`, `1h30m`, `1:30`, `1d` (= 8 hours).',
          '**Issue**: a key like `APS-2236`. An unknown key is created automatically.',
          '**Description**: anything else. The parts can come in any order.',
          'An entry for today gets the current time; an entry for another day or with `1d` starts at 8:00. You can edit the time in the entry dialog at any time.'),
      ] },
      { id: 'prihlaseni', h: 'Signing in and the token', blocks: [
        P('The server uses the same token as the app. You get one by signing in (`auth.token`) and it is valid for **1 hour**. To spare Claude Code from signing in by hand, use the `headersHelper` below, which renews the token by itself.'),
        C('login', 'Getting a token'),
        N('warn', 'Never put the password into configuration or a repository; use environment variables. A token behaves like a password.'),
      ] },
      { id: 'claude-code', h: 'Claude Code (recommended)', blocks: [
        H('Option A: permanent connection with automatic sign-in'),
        P('Set the environment variables, save the helper script and register the server at user level (`--scope user`, so the script can see the environment variables).'),
        C('env', 'Environment variables'),
        C('helper', 'Header script (needs jq and curl)'),
        C('addHelper', 'Registering the server'),
        L('The script prints the JSON `{"Authorization":"Bearer …"}` and caches the token in `~/.cache/worklog/token` for 50 minutes.',
          'Claude Code runs it on every connection; after a 401/403 response it runs it again and retries the call. The script time limit is 10 s.'),
        H('Option B: quick, with a static token (valid for 1 hour)'),
        C('addStatic', 'One-off connection'),
        H('Verification'),
        C('verify', 'Checking the connection'),
        P('If the server does not connect, test it directly:'),
        C('mcpRaw', 'Protocol test with curl'),
      ] },
      { id: 'desktop', h: 'Claude Desktop and claude.ai', blocks: [
        P('In the web app and in the desktop app you can add a custom connector (Customize → Connectors → Add custom connector) with the URL `{MCP}`. For authentication choose “No sign-in” and put the token into Request headers as `Authorization: Bearer <token>`. According to Anthropic’s documentation this is a beta feature available only to some organisations.'),
        N('warn', 'The token is valid for 1 hour and the connector does not renew it. After an hour you must delete the connector and add it again with a new token. For daily work we therefore recommend Claude Code with `headersHelper`.'),
      ] },
      { id: 'skills', h: 'Using MCP best in skills', blocks: [
        P('MCP provides the tools; a **skill** (a `SKILL.md` file) teaches Claude the procedure: how to log hours and which rules apply. Claude Code loads a skill by itself based on its description (`description`), or you run it with `/worklog`.'),
        L('Personal skill: `~/.claude/skills/worklog/SKILL.md` (applies everywhere). Project skill: `.claude/skills/worklog/SKILL.md` (shared by the team in git).',
          'The rules (seconds, the `[from, to)` period, issue key format) belong in the skill, not in every prompt.',
          '`allowed-tools` pre-approves only read calls. Claude Code always asks before a write (`worklogs_mutate`), which is intentional.',
          'MCP tool names look like `mcp__<server>__<tool>`, i.e. `mcp__worklog__reports_byDay` if you named the server `worklog`. Check the exact `allowed-tools` spelling with `/mcp` in your version.'),
        C('skillEn', '~/.claude/skills/worklog/SKILL.md'),
        H('Example requests'),
        L('“Log an hour and a half today from 9:00 on APS-2232: export fix.”',
          '“How many hours did I log last week, day by day?”',
          '“Find my entries without a description from the last 14 days and suggest text for them.”',
          '“Change yesterday’s entry on APS-2232 to two hours.”'),
      ] },
      { id: 'tipy', h: 'Security', blocks: [
        L('A token behaves like a password. Never put it in shared files or in chat.',
          'To remove the connection: `claude mcp remove worklog`. Changing your password in the app signs out all sessions; a token already issued stays valid until the end of its hour.',
          'Claude has only your rights: it sees and changes only your entries.'),
      ] },
    ],
  };

  const API_CS = {
    title: 'API',
    lead: 'REST/JSON API na jedné adrese `{API}`. Stejné rozhraní používá webová aplikace i MCP server. Všechny požadavky kromě přihlášení vyžadují hlavičku `Authorization: Bearer <token>`. Vidíte a zapisujete jen své vlastní záznamy.',
    sections: [
      { id: 'prehled', h: 'Přehled', blocks: [
        P('Jsou tři tvary volání, všechny na stejné adrese:'),
        L('`POST {op, payload}`: obálka pro přihlášení, dotazy (`query`) a zápis (`mutation`).',
          '`GET {API}/worklogs` ve stylu OData: výpis záznamů se `$top`, `$skip`, `$orderby`, `$select`, `$filter`, `$count`.',
          '`GET {API}/_/<maska>?param=hodnota`: pojmenované dotazy, například reporty.'),
        P('Čas se ukládá v **sekundách**. `started_at` je lokální čas `Europe/Prague` ve tvaru `YYYY-MM-DD HH:MM:SS`.'),
      ] },
      { id: 'rychly', h: 'Rychlý zápis a API', blocks: [
        P('Aplikace převádí rychlý zápis na běžné volání zápisu. Přes API ani MCP se text neparsuje: pošlete už hotové hodnoty `seconds` a `started_at`.'),
        C('quickApi', 'Co aplikace z rychlého zápisu pošle'),
      ] },
      { id: 'prihlaseni', h: 'Přihlášení', blocks: [
        T(['Operace', 'Popis'], [
          ['`auth.token`', 'přihlášení jménem a heslem, vrací `access_token` (1 hodina) a `refresh_token` (30 dní)'],
          ['`auth.refresh`', 'nový pár tokenů z `refresh_token` (použitelný jednou)'],
          ['`auth.logout`', 'zneplatní `refresh_token`'],
          ['`auth.change-password`', 'změna vlastního hesla (`current_password`, `new_password`)'],
        ]),
        C('login', 'Přihlášení'),
        C('refresh', 'Obnovení tokenu a změna hesla'),
        P('Vypršený token vrací `401` s kódem `AUTH_INVALID`; použijte `auth.refresh` nebo se přihlaste znovu.'),
      ] },
      { id: 'cteni', h: 'Čtení záznamů', blocks: [
        H('Reporty (doporučeno)'),
        P('Masky vrací všechny řádky období bez limitu. Období je `[from, to)`: konec je výlučný.'),
        T(['Maska', 'Parametry', 'Vrací'], [
          ['`reports.worklogs`', 'from, to', 'vaše záznamy: kdy, úkol, odkaz, sekundy, text'],
          ['`reports.byDay`', 'from, to', 'součty po dnech'],
          ['`lookup.issues`', '–', 'úkoly: `id` a klíč, např. APS-2232 (pro zápis)'],
        ]),
        C('readMask', 'Čtení přes masku'),
        H('Výpis záznamů (OData)'),
        P('Výchozí limit je 100 řádků, `$top` nejvýše 200, dál stránkujte přes `$skip`.'),
        C('readOdata', 'Výpis s řazením, filtrem a počtem'),
        N('ok', '**Filtr `$filter`:** podmínky `eq ne gt ge lt le`, spojky `and`, `or`, `not`, závorky a funkce `contains(sloupec,\'text\')`, `startswith`, `endswith`. Textové hodnoty jsou v jednoduchých uvozovkách, data se píší `2026-11-20` nebo `2026-11-20T10:00:00`, prázdnou hodnotu značí `null`. Filtr se uplatní před stránkováním i `$count`. Chybný výraz nebo neznámý sloupec vrátí `QUERY_VALIDATION_ERROR`.'),
      ] },
      { id: 'zapis', h: 'Zápis hodin', blocks: [
        P('Zápis jde obálkou `mutation` s polem `mutations`. Dávka je atomická: buď projdou všechny změny, nebo žádná. `insert` má `data`, `update` a `delete` mají `filter` (vždy s `id`). Smazání je trvalé.'),
        L('`issue_id` získáte z `lookup.issues` podle klíče úkolu (např. APS-2232).',
          '`user_id` **neposílejte**, doplní se vaše vlastní. Cizí hodnota skončí chybou `SCOPE_MISMATCH`.',
          '`seconds` musí být kladné číslo, `description` je nepovinný text (nejvýš 1000 znaků).'),
        C('insert', 'Nový záznam'),
        C('update', 'Úprava a smazání'),
      ] },
      { id: 'model', h: 'Záznam (worklog)', blocks: [
        T(['Pole', 'Význam'], [
          ['`id`', 'číslo záznamu (přidělí server)'],
          ['`issue_id`', 'úkol, ke kterému se čas váže (viz `lookup.issues`)'],
          ['`started_at`', 'začátek práce, lokální čas, `YYYY-MM-DD HH:MM:SS`'],
          ['`seconds`', 'délka v sekundách'],
          ['`description`', 'text záznamu'],
        ]),
        P('Pole `created_*` a `updated_*` plní server, neposílejte je.'),
      ] },
      { id: 'chyby', h: 'Chyby', blocks: [
        P('Každá chyba má tvar `{"error":{"code","message", …}}` a často `hint`, `expected` a `example`, které říkají, jak volání opravit.'),
        C('errorEx', 'Příklady chyb'),
        T(['Kód', 'HTTP', 'Význam'], [
          ['`AUTH_REQUIRED` / `AUTH_INVALID`', '401', 'chybí, vypršel nebo je neplatný token'],
          ['`AUTH_INVALID_CREDENTIALS`', '401', 'špatné jméno, heslo nebo současné heslo'],
          ['`VALIDATION_ERROR`', '400', 'neplatná hodnota (např. nekladné `seconds`)'],
          ['`CONSTRAINT_VIOLATION`', '409', 'odkaz na neexistující úkol (`FK_VIOLATION`)'],
          ['`QUERY_VALIDATION_ERROR`', '400', 'špatný parametr dotazu, např. `$top` nad 200'],
        ]),
      ] },
      { id: 'claude', h: 'Použití s Claude a skills', blocks: [
        L('**Claude Code:** nejlepší je MCP server (viz stránka MCP): nástroje a opravy chyb dostanete bez psaní skriptů.',
          '**Bez MCP:** přibalte do skillu malý skript, který se přihlásí a volá API. Claude ho spouští přes Bash a vy mu povolíte jen tento skript v `allowed-tools`.'),
        C('skillTree', 'Struktura skillu'),
        C('skillApiMd', 'SKILL.md pro variantu bez MCP'),
        C('skillScript', 'scripts/worklog.sh (ověřeno)'),
        N('ok', 'Skript `worklog.sh` jsme vyzkoušeli proti této aplikaci: přihlášení z proměnných `WORKLOG_USER` / `WORKLOG_PASSWORD`, uložení tokenu na 50 minut, čtení přes `get` a dotaz přes `post`.'),
      ] },
    ],
  };

  const API_EN = {
    title: 'API',
    lead: 'A REST/JSON API on a single address, `{API}`. The web app and the MCP server use the same interface. Every request except sign-in needs the `Authorization: Bearer <token>` header. You see and write only your own entries.',
    sections: [
      { id: 'prehled', h: 'Overview', blocks: [
        P('There are three call shapes, all on the same address:'),
        L('`POST {op, payload}`: the envelope for sign-in, queries (`query`) and writes (`mutation`).',
          '`GET {API}/worklogs` in OData style: a listing of entries with `$top`, `$skip`, `$orderby`, `$select`, `$filter`, `$count`.',
          '`GET {API}/_/<mask>?param=value`: named queries, for example the reports.'),
        P('Time is stored in **seconds**. `started_at` is local `Europe/Prague` time as `YYYY-MM-DD HH:MM:SS`.'),
      ] },
      { id: 'rychly', h: 'Quick entry and the API', blocks: [
        P('The app turns a quick entry into an ordinary write call. The API and MCP do not parse such text: send the finished `seconds` and `started_at` values.'),
        C('quickApi', 'What the app sends for a quick entry'),
      ] },
      { id: 'prihlaseni', h: 'Signing in', blocks: [
        T(['Operation', 'Description'], [
          ['`auth.token`', 'sign in with name and password; returns `access_token` (1 hour) and `refresh_token` (30 days)'],
          ['`auth.refresh`', 'a new token pair from the `refresh_token` (single use)'],
          ['`auth.logout`', 'revokes the `refresh_token`'],
          ['`auth.change-password`', 'change your own password (`current_password`, `new_password`)'],
        ]),
        C('login', 'Sign in'),
        C('refresh', 'Refreshing the token and changing the password'),
        P('An expired token returns `401` with the code `AUTH_INVALID`; use `auth.refresh` or sign in again.'),
      ] },
      { id: 'cteni', h: 'Reading entries', blocks: [
        H('Reports (recommended)'),
        P('Masks return all rows of the period without a limit. The period is `[from, to)`: the end is exclusive.'),
        T(['Mask', 'Parameters', 'Returns'], [
          ['`reports.worklogs`', 'from, to', 'your entries: when, issue, link, seconds, text'],
          ['`reports.byDay`', 'from, to', 'totals per day'],
          ['`lookup.issues`', '–', 'issues: `id` and key, e.g. APS-2232 (needed for writing)'],
        ]),
        C('readMask', 'Reading through a mask'),
        H('Listing entries (OData)'),
        P('The default limit is 100 rows, `$top` is at most 200; page further with `$skip`.'),
        C('readOdata', 'A listing with ordering, filter and a count'),
        N('ok', '**The `$filter` option:** conditions `eq ne gt ge lt le`, joined with `and`, `or`, `not`, parentheses and the functions `contains(column,\'text\')`, `startswith`, `endswith`. Text values go in single quotes, dates are written `2026-11-20` or `2026-11-20T10:00:00`, and an empty value is `null`. The filter is applied before paging and `$count`. A malformed expression or an unknown column returns `QUERY_VALIDATION_ERROR`.'),
      ] },
      { id: 'zapis', h: 'Logging hours', blocks: [
        P('Writes go through the `mutation` envelope with a `mutations` array. A batch is atomic: either all changes go through or none. `insert` takes `data`, `update` and `delete` take `filter` (always with `id`). Deletion is permanent.'),
        L('Get `issue_id` from `lookup.issues` using the issue key (e.g. APS-2232).',
          '**Do not send** `user_id`; your own is filled in, and a foreign value ends with `SCOPE_MISMATCH`.',
          '`seconds` must be a positive number; `description` is optional text (at most 1000 characters).'),
        C('insert', 'A new entry'),
        C('update', 'Update and delete'),
      ] },
      { id: 'model', h: 'The entry (worklog)', blocks: [
        T(['Field', 'Meaning'], [
          ['`id`', 'entry number (assigned by the server)'],
          ['`issue_id`', 'the issue the time belongs to (see `lookup.issues`)'],
          ['`started_at`', 'start of the work, local time, `YYYY-MM-DD HH:MM:SS`'],
          ['`seconds`', 'duration in seconds'],
          ['`description`', 'text of the entry'],
        ]),
        P('The `created_*` and `updated_*` fields are filled by the server; do not send them.'),
      ] },
      { id: 'chyby', h: 'Errors', blocks: [
        P('Every error has the shape `{"error":{"code","message", …}}` and often `hint`, `expected` and `example`, which tell you how to fix the call.'),
        C('errorEx', 'Error examples'),
        T(['Code', 'HTTP', 'Meaning'], [
          ['`AUTH_REQUIRED` / `AUTH_INVALID`', '401', 'the token is missing, expired or invalid'],
          ['`AUTH_INVALID_CREDENTIALS`', '401', 'wrong name, password or current password'],
          ['`VALIDATION_ERROR`', '400', 'invalid value (e.g. non-positive `seconds`)'],
          ['`CONSTRAINT_VIOLATION`', '409', 'a reference to an issue that does not exist (`FK_VIOLATION`)'],
          ['`QUERY_VALIDATION_ERROR`', '400', 'a bad query parameter, e.g. `$top` above 200'],
        ]),
      ] },
      { id: 'claude', h: 'Using it with Claude and skills', blocks: [
        L('**Claude Code:** the MCP server is best (see the MCP page): you get tools and error correction without writing scripts.',
          '**Without MCP:** bundle a small script in the skill that signs in and calls the API. Claude runs it through Bash and you allow only this script in `allowed-tools`.'),
        C('skillTree', 'Skill layout'),
        C('skillApiMd', 'SKILL.md for the variant without MCP'),
        C('skillScript', 'scripts/worklog.sh (verified)'),
        N('ok', 'We tested the `worklog.sh` script against this app: sign-in from `WORKLOG_USER` / `WORKLOG_PASSWORD`, token cached for 50 minutes, reading with `get` and a query with `post`.'),
      ] },
    ],
  };

  window.WL_DOCS = { code: CODE, mcp: { cs: MCP_CS, en: MCP_EN }, api: { cs: API_CS, en: API_EN } };
})();
