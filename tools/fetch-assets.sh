#!/usr/bin/env bash
# Downloads the 58 original PNGs listed in tools/asset-register.tsv into assets/.
# Files that are already present are left alone. Use --force to download again.
# The Drive folder must be shared as "anyone with the link"; no credentials are used.
# Usage: bash tools/fetch-assets.sh [--force]
set -u
root="$(cd "$(dirname "$0")/.." && pwd)"
force="${1:-}"
present=0; fetched=0; failed=0

while IFS=$'\t' read -r key rel id; do
  [ -z "$key" ] && continue
  out="$root/assets/$rel"
  if [ -s "$out" ] && [ "$force" != "--force" ]; then present=$((present + 1)); continue; fi
  mkdir -p "$(dirname "$out")"
  tmp="$out.part"
  if curl -sSL --fail --max-time 120 -o "$tmp" "https://drive.google.com/uc?export=download&id=$id" \
     && [ "$(head -c 8 "$tmp" | xxd -p)" = "89504e470d0a1a0a" ]; then
    mv "$tmp" "$out"; fetched=$((fetched + 1)); echo "fetched  $key  $rel"
  else
    rm -f "$tmp"; failed=$((failed + 1)); echo "FAILED   $key  $rel" >&2
  fi
done < "$root/tools/asset-register.tsv"

echo "assets: $present already present, $fetched downloaded, $failed failed"
[ "$failed" -eq 0 ]
