#!/usr/bin/env bash
# Builds the lighter JPEG copies the player loads first (assets/derived/).
# The original PNGs in assets/ are never changed; the player falls back to them
# if a derived file is missing. Needs macOS "sips".
#   cards, notes, symbols, choice cards: <KEY>.jpg (840 px) and <KEY>_sm.jpg (320 px)
#   scenes: <KEY>.jpg at full size          character: <KEY>.jpg (900 px tall)
# Existing files are skipped. Use --force to rebuild everything.
# Usage: bash tools/build-derivatives.sh [--force]     OUT=/some/dir overrides the output folder.
set -u
root="$(cd "$(dirname "$0")/.." && pwd)"
out="${OUT:-$root/assets/derived}"
force="${1:-}"
mkdir -p "$out"
present=0; built=0; failed=0

make() { # source, target, max side (empty = keep size)
  if [ -s "$2" ] && [ "$force" != "--force" ]; then present=$((present + 1)); return; fi
  if [ -n "$3" ]; then sips -s format jpeg -s formatOptions 86 -Z "$3" "$1" --out "$2" >/dev/null 2>&1
  else sips -s format jpeg -s formatOptions 86 "$1" --out "$2" >/dev/null 2>&1; fi
  if [ -s "$2" ]; then built=$((built + 1)); else failed=$((failed + 1)); echo "FAILED $2" >&2; fi
}

while IFS=$'\t' read -r key rel id; do
  [ -z "$key" ] && continue
  src="$root/assets/$rel"
  [ -s "$src" ] || { failed=$((failed + 1)); echo "MISSING $rel" >&2; continue; }
  case "$key" in
    SC*) make "$src" "$out/$key.jpg" "" ;;
    BRO) make "$src" "$out/$key.jpg" 900 ;;
    *)   make "$src" "$out/$key.jpg" 840; make "$src" "$out/${key}_sm.jpg" 320 ;;
  esac
done < "$root/tools/asset-register.tsv"

echo "derivatives: $present already present, $built built, $failed failed"
[ "$failed" -eq 0 ]
