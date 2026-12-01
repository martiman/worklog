#!/usr/bin/env bash
# Copy the Shape libraries into lib/shape (vendored, pinned, no Composer needed).
# Usage: bin/sync-shape.sh [path-to-shape/php]   (default: ../shape/php)
set -euo pipefail
cd "$(dirname "$0")/.."
SRC="${1:-../shape/php}/packages"
[ -f "$SRC/autoload.php" ] || { echo "Shape packages not found at $SRC" >&2; exit 1; }
rm -rf lib/shape
mkdir -p lib/shape
rsync -a --exclude 'bin' --exclude 'tests' --exclude 'composer.json' "$SRC/" lib/shape/
echo "Shape synced from $SRC"
