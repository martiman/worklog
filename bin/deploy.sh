#!/usr/bin/env bash
# Deploy Worklog over FTPS. Touches only apps/worklog and www/worklog under the FTP target dir
# (no --delete, nothing else on the account is changed).
#
#   Code    -> <FTP_TARGET_DIR>/apps/worklog/   (lib, config, database, public)
#   Public  -> <FTP_TARGET_DIR>/www/worklog/    (api.php stub, so the existing domain docroot works)
#
# Credentials: FTP_HOST FTP_PORT FTP_USERNAME FTP_PASSWORD FTP_TARGET_DIR, taken from the env or
# from the file in DEPLOY_ENV (default: ../shape/php/scripts/set-deploy-env.sh).
# config/env.local.php (DB + JWT) must exist locally; it is uploaded with the code.
set -euo pipefail
cd "$(dirname "$0")/.."

ENV_FILE="${DEPLOY_ENV:-../shape/php/scripts/set-deploy-env.sh}"
[ -f "$ENV_FILE" ] && source "$ENV_FILE"
: "${FTP_HOST:?}" "${FTP_PORT:?}" "${FTP_USERNAME:?}" "${FTP_PASSWORD:?}" "${FTP_TARGET_DIR:?}"
[ -f config/env.local.php ] || { echo "config/env.local.php missing (copy env.example.php)" >&2; exit 1; }
grep -qE "CHANGE-ME|FILL-IN" config/env.local.php && { echo "config/env.local.php still contains placeholders" >&2; exit 1; }

STAGE="$(mktemp -d)"; trap 'rm -rf "$STAGE"' EXIT
mkdir -p "$STAGE/apps/worklog" "$STAGE/www/worklog"
cp -R lib config database public "$STAGE/apps/worklog/"
rm -f "$STAGE/apps/worklog/config/env.example.php"
cat > "$STAGE/www/worklog/api.php" <<'PHP'
<?php
require __DIR__ . '/../../apps/worklog/public/api.php';
PHP
# Frontend (static, linked Vue + Ant Design from CDN): cache-bust app files with a build stamp.
V="$(date +%s)"
cp public/app.js public/app.css public/docs.js "$STAGE/www/worklog/"
sed -e "s#app.js\"#app.js?v=$V\"#" -e "s#app.css\"#app.css?v=$V\"#" -e "s#docs.js\"#docs.js?v=$V\"#" public/index.html > "$STAGE/www/worklog/index.html"
cat > "$STAGE/www/worklog/.htaccess" <<'HT'
SetEnvIf Authorization "(.*)" HTTP_AUTHORIZATION=$1
HT

lftp -e "
  set net:max-retries 2; set net:timeout 25;
  set ftp:passive-mode true; set ftp:ssl-force true; set ftp:ssl-protect-data true;
  set ssl:verify-certificate false; set xfer:clobber on;
  open -p ${FTP_PORT} -u ${FTP_USERNAME},${FTP_PASSWORD} ${FTP_HOST};
  mkdir -p ${FTP_TARGET_DIR}/apps/worklog ${FTP_TARGET_DIR}/www/worklog;
  mirror -R --parallel=1 $STAGE/apps/worklog ${FTP_TARGET_DIR}/apps/worklog;
  mirror -R --parallel=1 $STAGE/www/worklog ${FTP_TARGET_DIR}/www/worklog;
  bye" >/dev/null
echo "Deployed. App: https://<domain>/worklog/  API: https://<domain>/worklog/api.php"
