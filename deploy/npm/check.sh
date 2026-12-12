#!/bin/sh
set -eu
site=${1:?Supply the HTTPS origin of your Jellyfin web client}
site=${site%/}
asset=/cue-sheet/ASSET.js
style=/cue-sheet/ASSET.css
tmp=$(mktemp -d)
trap 'rm -f "$tmp/page" "$tmp/js"; rmdir "$tmp"' EXIT
curl --proto '=https' -fsS --compressed "$site$asset" -o "$tmp/js"
echo "HASH_js  $tmp/js" | shasum -a 256 -c -
curl --proto '=https' -fsS --compressed "$site$style" -o "$tmp/js"
echo "HASH_css  $tmp/js" | shasum -a 256 -c -
for path in /web/ /web/index.html; do
    curl -fsSL --max-redirs 3 --proto '=https' --compressed "$site$path" -o "$tmp/page"
    grep -qF "href=\"$style\"" "$tmp/page"
    count=$(grep -oF "src=\"$asset\"" "$tmp/page" | wc -l)
    if [ "$count" -ne 1 ]; then
        echo "$path expected one Cue Sheet script, found $count" >&2
        exit 1
    fi
    echo "$path contains one Cue Sheet script"
done
