#!/usr/bin/env bash
# Copy the Shape libraries into lib/shape (vendored, pinned, no Composer needed).
# Usage: bin/sync-shape.sh [path-to-shape/php]   (default: ../shape/php)
# Writes lib/shape/.shape-version with the commit of the Shape repository the copy was made from, and refuses
# to copy from a source with uncommitted changes in php/ (set SYNC_ALLOW_DIRTY=1 to override; the version then ends with "-dirty").
set -euo pipefail
cd "$(dirname "$0")/.."
SRC="${1:-../shape/php}/packages"
[ -f "$SRC/autoload.php" ] || { echo "Shape packages not found at $SRC" >&2; exit 1; }
ROOT="$(cd "$SRC/../.." && pwd)"
VERSION="unknown"
if git -C "$ROOT" rev-parse --git-dir >/dev/null 2>&1; then
  VERSION="$(git -C "$ROOT" rev-parse --short=12 HEAD)"
  if [ -n "$(git -C "$ROOT" status --porcelain -- php)" ]; then
    [ "${SYNC_ALLOW_DIRTY:-}" = "1" ] || { echo "Shape has uncommitted changes in php/ — commit them first (or SYNC_ALLOW_DIRTY=1)." >&2; exit 1; }
    VERSION="$VERSION-dirty"
  fi
fi
rm -rf lib/shape
mkdir -p lib/shape
rsync -a --exclude 'bin' --exclude 'tests' --exclude 'composer.json' "$SRC/" lib/shape/
echo "$VERSION" > lib/shape/.shape-version
echo "Shape synced from $SRC (version $VERSION)"
