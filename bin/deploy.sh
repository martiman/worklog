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
# Server layout is flat: code and public files share one document root. config/, lib/ (and database/ if
# ever uploaded) are shielded by a deny .htaccess; api.php finds lib/ and config/ next to itself.
# The server keeps its own config/env.local.php (database + JWT secret): it is NEVER uploaded unless
# WORKLOG_ENV_LOCAL points at a file to upload (first-time setup only).
# database/ (schema, admin script) and bin/ are not uploaded.
set -euo pipefail
cd "$(dirname "$0")/.."

DRY=""; [ "${1:-}" = "--dry-run" ] && DRY="--dry-run"
source "${FTP_LIB:-$HOME/.claude/skills/ftp-deploy/scripts/ftp-lib.sh}"
: "${FTP_WORKLOG_DIR:?FTP_WORKLOG_DIR is empty in $ENV_FILE}"

STAGE="$(mktemp -d)"; trap 'rm -rf "$STAGE"' EXIT
cp -R lib config "$STAGE/"
rm -f "$STAGE/config/env.example.php" "$STAGE/config/env.local.php"
if [ -n "${WORKLOG_ENV_LOCAL:-}" ]; then
  grep -qE "CHANGE-ME|FILL-IN" "$WORKLOG_ENV_LOCAL" && { echo "$WORKLOG_ENV_LOCAL still contains placeholders" >&2; exit 1; }
  cp "$WORKLOG_ENV_LOCAL" "$STAGE/config/env.local.php"
fi
cp public/api.php public/cron.php public/app.js public/app.css public/docs.js "$STAGE/"
# Frontend: cache-bust app files with a build stamp.
V="$(date +%s)"
sed -e "s#app.js\"#app.js?v=$V\"#" -e "s#app.css\"#app.css?v=$V\"#" -e "s#docs.js\"#docs.js?v=$V\"#" public/index.html > "$STAGE/index.html"
cp deploy/root.htaccess "$STAGE/.htaccess"
cp deploy/deny.htaccess "$STAGE/config/.htaccess"
cp deploy/deny.htaccess "$STAGE/lib/.htaccess"

# lftp echoes URLs with credentials in dry-run output: redact them.
ftp_lftp "mirror -R --parallel=1 $DRY --exclude-glob .DS_Store $STAGE ${FTP_WORKLOG_DIR};" 2>&1 | sed -E 's#(ftp://)[^@ ]*@#\1***@#g'
echo "Done${DRY:+ (dry run)}: Worklog -> ${FTP_HOST}:${FTP_WORKLOG_DIR} (https://worklog.androsoft.cz/)"
