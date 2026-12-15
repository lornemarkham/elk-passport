#!/usr/bin/env bash
# Prepare a folder of original photos/videos for an Off the Beaten Path page.
#
#   scripts/otbp/prepare-media.sh <slug> <folder-of-originals> [staging-dir]
#
# Runs on the founder's Mac (needs ffmpeg: `brew install ffmpeg`, free).
# Originals are never modified or uploaded. Output goes to a PRIVATE staging
# folder (default ~/otbp-staging/<slug>), outside any git repository:
#   videos  -> 1280px-wide H.264/AAC mp4, +faststart (plays on every phone,
#              starts before it finishes downloading), location/metadata stripped
#   posters -> one JPEG per video, taken 1s in
#   photos  -> 600px thumbnail + 1800px large JPEG, rotated upright,
#              GPS/EXIF stripped
#   media.draft.json -> every item with "approved": false
# Nothing is public until approve-media.mjs publishes it.
set -euo pipefail

slug="${1:?usage: prepare-media.sh <slug> <folder> [staging]}"
src="${2:?usage: prepare-media.sh <slug> <folder> [staging]}"
out="${3:-$HOME/otbp-staging/$slug}"
command -v ffmpeg >/dev/null || { echo "Install ffmpeg first: brew install ffmpeg"; exit 1; }
[ -d "$src" ] || { echo "No such folder: $src"; exit 1; }
mkdir -p "$out"

items=()
n=0
shopt -s nullglob nocaseglob
for f in "$src"/*.{mp4,mov,m4v,jpg,jpeg,png,heic}; do
  n=$((n + 1))
  id="$(printf '%02d' "$n")"
  ext="${f##*.}"; ext="$(echo "$ext" | tr '[:upper:]' '[:lower:]')"
  case "$ext" in
    mp4|mov|m4v)
      ffmpeg -nostdin -loglevel error -y -i "$f" \
        -vf "scale='min(1280,iw)':-2,format=yuv420p" \
        -c:v libx264 -profile:v main -level 4.0 -preset slow -crf 24 -maxrate 3M -bufsize 6M \
        -c:a aac -b:a 128k -movflags +faststart -map_metadata -1 "$out/v$id.mp4"
      ffmpeg -nostdin -loglevel error -y -ss 1 -i "$out/v$id.mp4" -frames:v 1 -q:v 3 "$out/v$id-poster.jpg" \
        || ffmpeg -nostdin -loglevel error -y -i "$out/v$id.mp4" -frames:v 1 -q:v 3 "$out/v$id-poster.jpg"
      dims="$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0:s=x "$out/v$id.mp4")"
      items+=("{\"id\":\"v$id\",\"kind\":\"video\",\"file\":\"v$id.mp4\",\"thumb\":\"v$id-poster.jpg\",\"alt\":\"\",\"caption\":\"\",\"width\":${dims%x*},\"height\":${dims#*x},\"approved\":false}")
      ;;
    *)
      ffmpeg -nostdin -loglevel error -y -i "$f" -vf "scale='min(1800,iw)':-2" -q:v 3 -map_metadata -1 "$out/p$id.jpg"
      ffmpeg -nostdin -loglevel error -y -i "$f" -vf "scale='min(600,iw)':-2" -q:v 4 -map_metadata -1 "$out/p$id-thumb.jpg"
      items+=("{\"id\":\"p$id\",\"kind\":\"photo\",\"file\":\"p$id.jpg\",\"thumb\":\"p$id-thumb.jpg\",\"large\":\"p$id.jpg\",\"alt\":\"\",\"caption\":\"\",\"approved\":false}")
      ;;
  esac
  echo "prepared $(basename "$f") -> $id"
done

[ "$n" -gt 0 ] || { echo "No photos or videos found in $src"; exit 1; }
printf '{"items":[%s]}\n' "$(IFS=,; echo "${items[*]}")" > "$out/media.draft.json"
echo
du -sh "$out"
echo "Staged in $out (private). Open it, look at everything, then:"
echo "  1. edit media.draft.json: write each item's alt text (what the picture shows) and caption"
echo "  2. node scripts/otbp/approve-media.mjs $slug $out --approve v01,p01,... --as \"Your Name\""
