#!/usr/bin/env bash
# Deploy Worklog to worklog.androsoft.cz over FTPS using the shared ftp-deploy helper.
# Never deletes anything on the server. Always run with --dry-run first.
#
#   bin/deploy.sh --dry-run     show what would be uploaded
#   bin/deploy.sh               upload (changes the live site: ask first)
#
# Connection settings (host, user, certificate pin, FTP_WORKLOG_DIR) live outside the repo in
# ~/.config/androsoft-deploy/ftp.env, the password in the macOS Keychain; see ~/.claude/skills/ftp-deploy.
# ftp-lib.sh forces TLS, verifies the certificate chain and checks the pinned fingerprint.
#
# Server layout: code lives OUTSIDE every document root, at the FTP root (not reachable by URL):
#   /apps/worklog/{lib,config,public/api.php}      FTP_WORKLOG_APP_DIR (default /apps/worklog)
#   /androsoft_cz/worklog/{index.html,app.*,docs.js,api.php stub,.htaccess}   FTP_WORKLOG_DIR (document root)
# The stub api.php in the docroot requires ../../apps/worklog/public/api.php, which finds lib/ and config/
# next to its public/ folder (same code as local dev).
# The server keeps its own config/env.local.php (database + JWT secret) in the app dir: it is NEVER uploaded
# unless WORKLOG_ENV_LOCAL points at a file to upload (first-time setup only).
# database/ (schema, admin script) and bin/ are not uploaded.
set -euo pipefail
cd "$(dirname "$0")/.."

DRY=""; [ "${1:-}" = "--dry-run" ] && DRY="--dry-run"
source "${FTP_LIB:-$HOME/.claude/skills/ftp-deploy/scripts/ftp-lib.sh}"
: "${FTP_WORKLOG_DIR:?FTP_WORKLOG_DIR is empty in $ENV_FILE}"

APP_DIR="${FTP_WORKLOG_APP_DIR:-/apps/worklog}"
STAGE="$(mktemp -d)"; trap 'rm -rf "$STAGE"' EXIT
mkdir -p "$STAGE/app/public" "$STAGE/web"
cp -R lib config "$STAGE/app/"
rm -f "$STAGE/app/config/env.example.php" "$STAGE/app/config/env.local.php"
if [ -n "${WORKLOG_ENV_LOCAL:-}" ]; then
  grep -qE "CHANGE-ME|FILL-IN" "$WORKLOG_ENV_LOCAL" && { echo "$WORKLOG_ENV_LOCAL still contains placeholders" >&2; exit 1; }
  cp "$WORKLOG_ENV_LOCAL" "$STAGE/app/config/env.local.php"
fi
cp public/api.php "$STAGE/app/public/api.php"
cat > "$STAGE/web/api.php" <<'PHP'
<?php
require __DIR__ . '/../../apps/worklog/public/api.php';
PHP
cp public/app.js public/app.css public/docs.js "$STAGE/web/"
# Frontend: cache-bust app files with a build stamp.
V="$(date +%s)"
sed -e "s#app.js\"#app.js?v=$V\"#" -e "s#app.css\"#app.css?v=$V\"#" -e "s#docs.js\"#docs.js?v=$V\"#" public/index.html > "$STAGE/web/index.html"
cp deploy/root.htaccess "$STAGE/web/.htaccess"
# Defence in depth in case the app dir is ever moved under a document root.
cp deploy/deny.htaccess "$STAGE/app/.htaccess"

# lftp echoes URLs with credentials in dry-run output: redact them.
ftp_lftp "mkdir -p ${APP_DIR}; mirror -R --parallel=1 $DRY --exclude-glob .DS_Store $STAGE/app ${APP_DIR}; mirror -R --parallel=1 $DRY --exclude-glob .DS_Store $STAGE/web ${FTP_WORKLOG_DIR};" 2>&1 | sed -E 's#(ftp://)[^@ ]*@#\1***@#g'
echo "Done${DRY:+ (dry run)}: Worklog -> ${FTP_HOST}:${FTP_WORKLOG_DIR} (https://worklog.androsoft.cz/), app code -> ${APP_DIR}"
