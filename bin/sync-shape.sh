#!/usr/bin/env bash
# Copy the Shape libraries into lib/shape (vendored, pinned, no Composer needed). Canonical copy: shape/php/scripts/sync-shape.sh
# (apps keep it as bin/sync-shape.sh).
#
# Usage: bin/sync-shape.sh [path-to-shape/php]       (default: ../shape/php)
#
# Modules (docs/shape/MODULES.md): the core is always copied; business modules only when selected. Select with
#   SHAPE_MODULES=notify,upload bin/sync-shape.sh      or a file `.shape-modules` next to bin/ (names separated by commas / spaces / lines)
#   (nothing selected = all modules)
# A selected module whose `requires` are not selected is refused. lib/shape/.shape-modules records what was copied.
#
# Writes lib/shape/.shape-version with the commit of the Shape repository the copy was made from, and refuses to copy from a source
# with uncommitted changes in php/ (SYNC_ALLOW_DIRTY=1 overrides; the version then ends with "-dirty").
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

# Which modules: env > .shape-modules > all. The manifest ($ROOT/modules.json) decides names, directories and dependencies.
WANT="${SHAPE_MODULES:-}"
[ -z "$WANT" ] && [ -f .shape-modules ] && WANT="$(grep -v '^[[:space:]]*#' .shape-modules | tr -s ' \n\t' ',' )"
EXCLUDES=()
CHOSEN="all"
if [ -f "$ROOT/modules.json" ]; then
  PLAN="$(php -r '
    $m = json_decode(file_get_contents($argv[1]), true)["modules"];
    $want = array_values(array_filter(array_map("trim", explode(",", $argv[2]))));
    if ($want === [] || $want === ["all"]) { $want = array_keys($m); }
    foreach ($want as $w) {
        if (!isset($m[$w])) { fwrite(STDERR, "Unknown module: $w (known: " . implode(", ", array_keys($m)) . ")\n"); exit(2); }
        foreach ($m[$w]["requires"] as $r) {
            if (!in_array($r, $want, true)) { fwrite(STDERR, "Module $w requires $r, which is not selected.\n"); exit(3); }
        }
    }
    echo "CHOSEN=", implode(",", $want), "\n";
    foreach ($m as $n => $d) { if (!in_array($n, $want, true)) { echo "EXCLUDE=shape/src/Shape/", substr($d["php"], 6), "\n"; } }
  ' "$ROOT/modules.json" "$WANT")" || exit 1
  while IFS= read -r line; do
    case "$line" in
      CHOSEN=*) CHOSEN="${line#CHOSEN=}" ;;
      EXCLUDE=*) EXCLUDES+=(--exclude "/${line#EXCLUDE=}/") ;;
    esac
  done <<< "$PLAN"
fi

rm -rf lib/shape
mkdir -p lib/shape
rsync -a --exclude 'bin' --exclude 'tests' --exclude 'composer.json' ${EXCLUDES[@]+"${EXCLUDES[@]}"} "$SRC/" lib/shape/
echo "$VERSION" > lib/shape/.shape-version
echo "$CHOSEN" > lib/shape/.shape-modules
echo "Shape synced from $SRC (version $VERSION, modules: $CHOSEN)"
