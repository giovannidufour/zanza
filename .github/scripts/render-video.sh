#!/usr/bin/env bash
# Renders one video_jobs row (decision 0195), run by ../workflows/render-video.yml.
# Each part = one photo (centre square, still) for exactly the length of its sample; parts end to end with a
# hard cut (A+B, 0191). H.264 30 fps (stillimage tune) + AAC 192 kbps 48 kHz stereo, faststart.
# Format (decision 0251) from the end of the file name: <name>.mp4 = 1:1 (1080², photo full frame, at least 3:01),
# <name>_3x4.mp4 = 1080×1440 and <name>_9x16.mp4 = 1080×1920 (photo 1368 px centred on black, sides cut, as long as
# the samples). Same table as VIDEO_FORMATS in apps/admin/admin.js. In 3:4 and 9:16 the black around the label is the
# record's grooves when the photo has a whole-record scan (parts[].whole): that scan, scaled so its label lies under
# the photo (scale found among GROOVE_RATIOS by SSIM, as grooveScale() in admin.js).
set -euo pipefail
[[ "$JOB_ID" =~ ^[0-9a-f-]{36}$ ]] || { echo "bad job id"; exit 1; }
work=$(mktemp -d)

token() { curl -fsS -H "Authorization: bearer $ACTIONS_ID_TOKEN_REQUEST_TOKEN" "$ACTIONS_ID_TOKEN_REQUEST_URL&audience=render-video" | jq -r .value; }
call() { curl -sS --fail-with-body -X POST "$FUNCTION_URL" -H "Authorization: Bearer $(token)" -H 'Content-Type: application/json' -d "$1"; }
reported="${RUNNER_TEMP:-/tmp}/render-video-reported"   # set once the job got its end (failed or done)
fail() { touch "$reported"; call "$(jq -n --arg id "$JOB_ID" --arg e "$1" '{job_id:$id, action:"failed", error:$e}')" >/dev/null || true; echo "$1"; exit 1; }
# --stopped: the workflow's last step, when a step failed before or outside this script (e.g. ffmpeg install) or the run
# timed out: report it unless the script already did
if [[ "${1:-}" == "--stopped" ]]; then
  [[ -e "$reported" ]] && exit 0
  touch "$reported"
  call "$(jq -n --arg id "$JOB_ID" '{job_id:$id, action:"failed", error:"the server stopped before the video was made: try again"}')" >/dev/null || true
  exit 0
fi
trap 'fail "render stopped at line $LINENO"' ERR

start=$(call "$(jq -n --arg id "$JOB_ID" '{job_id:$id, action:"start"}')")
n=$(jq '.parts | length' <<<"$start")
# decision 0235: at least 3:01, so YouTube never files the square video as a Short; a shorter video ends with silence
# while the last photo stays on screen (the last part is stretched to fill the gap). Only 1:1 (0251).
W=1080; H=1080; PHOTO=1080; MIN_SECONDS=181; GROOVES=0
case "$(jq -r '.name // ""' <<<"$start")" in
  *_3x4.mp4) H=1440; PHOTO=1368; MIN_SECONDS=0; GROOVES=1 ;;
  *_9x16.mp4) H=1920; PHOTO=1368; MIN_SECONDS=0; GROOVES=1 ;;
  *_4x3.mp4) W=1440; H=1080; PHOTO=1080; MIN_SECONDS=0; GROOVES=1 ;;   # 0327: landscape, grooves left and right
  *_16x9.mp4) W=1920; H=1080; PHOTO=1080; MIN_SECONDS=0; GROOVES=1 ;;  # 0330: widescreen, as 4:3
esac
CROP=$((PHOTO < W ? PHOTO : W))
# label side ÷ whole-record side: 3.8" in 180 mm (7"), 4" in 216 mm (Scanner 10"/12"), 3.8" in 260 / 310 mm (Take photo)
GROOVE_RATIOS="0.536222 0.470370 0.371231 0.311355"
# the ratio whose centre crop of the whole record looks most like the label (SSIM on 64 px grey)
groove_ratio() {
  local best=0.536222 bestv=-1 r side v
  local ws; ws=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0:s=x "$1" | awk -Fx '{ print ($1 < $2 ? $1 : $2) }')
  for r in $GROOVE_RATIOS; do
    side=$(awk -v w="$ws" -v r="$r" 'BEGIN { printf "%d", w * r }')
    v=$(ffmpeg -nostdin -v error -i "$1" -i "$2" -filter_complex \
      "[0]crop=$side:$side,scale=64:64,format=gray[a];[1]crop='min(iw,ih)':'min(iw,ih)',scale=64:64,format=gray[b];[a][b]ssim=stats_file=-" \
      -f null - 2>/dev/null | grep -o 'All:[0-9.]*' | tail -n 1 | cut -d: -f2 || true)
    [[ -n "$v" ]] && awk -v a="$v" -v b="$bestv" 'BEGIN { exit !(a > b) }' && { best=$r; bestv=$v; }
  done
  echo "$best"
}
durs=(); total=0
for ((i = 0; i < n; i++)); do
  curl -fsS -o "$work/a$i" "$(jq -r ".parts[$i].audio" <<<"$start")" || fail "could not read sample $((i + 1))"
  curl -fsS -o "$work/i$i" "$(jq -r ".parts[$i].image" <<<"$start")" || fail "could not read photo $((i + 1))"
  # the frame of this part, W×H: the photo PHOTO px centred, on the grooves of its whole record (3:4, 9:16) or on black
  photo="crop='min(iw,ih)':'min(iw,ih)',scale=$PHOTO:$PHOTO:flags=lanczos,crop=$CROP:$PHOTO"
  whole=$(jq -r ".parts[$i].whole // empty" <<<"$start")
  if ((GROOVES)) && [[ -n "$whole" ]] && curl -fsS -o "$work/w$i" "$whole"; then
    big=$(awk -v p="$PHOTO" -v r="$(groove_ratio "$work/w$i" "$work/i$i")" 'BEGIN { printf "%d", p / r / 2 * 2 }')
    ffmpeg -nostdin -v error -y -i "$work/w$i" -i "$work/i$i" -filter_complex \
      "[0]crop='min(iw,ih)':'min(iw,ih)',scale=$big:$big:flags=lanczos,crop='min(iw,$W)':'min(ih,$H)',pad=$W:$H:(ow-iw)/2:(oh-ih)/2:black[g];[1]$photo[f];[g][f]overlay=(W-w)/2:(H-h)/2,format=rgb24" \
      -frames:v 1 "$work/s$i.png" || fail "could not draw photo $((i + 1))"
  else
    ffmpeg -nostdin -v error -y -i "$work/i$i" -filter_complex "[0]$photo,pad=$W:$H:(ow-iw)/2:(oh-ih)/2:black,format=rgb24" \
      -frames:v 1 "$work/s$i.png" || fail "could not draw photo $((i + 1))"
  fi
  durs+=("$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$work/a$i")")
  total=$(awk -v a="$total" -v b="${durs[$i]}" 'BEGIN { print a + b }')
done
gap=$(awk -v t="$total" -v m="$MIN_SECONDS" 'BEGIN { print (t < m ? m - t : 0) }')
total=$(awk -v t="$total" -v g="$gap" 'BEGIN { print t + g }')
inputs=(); filter=""; joins=""
for ((i = 0; i < n; i++)); do
  d=${durs[$i]}; pad=""
  if ((i == n - 1)); then
    d=$(awk -v a="$d" -v g="$gap" 'BEGIN { print a + g }')
    pad=",apad=whole_dur=$d"
  fi
  inputs+=(-loop 1 -framerate 30 -t "$d" -i "$work/s$i.png" -i "$work/a$i")
  filter+="[$((2 * i)):v]setsar=1,format=yuv420p,trim=duration=$d,setpts=PTS-STARTPTS[v$i];"
  filter+="[$((2 * i + 1)):a]aresample=48000,aformat=channel_layouts=stereo,asetpts=PTS-STARTPTS$pad[a$i];"
  joins+="[v$i][a$i]"
done
filter+="${joins}concat=n=$n:v=1:a=1[v][a]"
# progress (Gio 2026-11-26): ffmpeg writes how far it is; every 3 s the job gets 5–90 %, the upload 95 %
progress() { call "$(jq -n --arg id "$JOB_ID" --argjson p "$1" '{job_id:$id, action:"progress", progress:$p}')" >/dev/null || true; }
progress 5
ffmpeg -nostdin -loglevel error -nostats -progress "$work/progress" -y "${inputs[@]}" -filter_complex "$filter" -map '[v]' -map '[a]' \
  -c:v libx264 -preset veryfast -tune stillimage -crf 18 -r 30 -g 60 -c:a aac -b:a 192k -movflags +faststart "$work/out.mp4" &
pid=$!
while kill -0 "$pid" 2>/dev/null; do
  sleep 3
  us=$( (grep '^out_time_us=' "$work/progress" 2>/dev/null || true) | tail -n 1 | cut -d= -f2)
  [[ "$us" =~ ^[0-9]+$ ]] && progress "$(awk -v u="$us" -v t="$total" 'BEGIN { p = 5 + int(85 * u / (t * 1000000)); print (p > 90 ? 90 : p) }')"
done
wait "$pid" || fail "ffmpeg could not make the video"
progress 95
curl -fsS -X PUT -H 'Content-Type: video/mp4' --data-binary @"$work/out.mp4" "$(jq -r .upload_url <<<"$start")" >/dev/null || fail "could not upload the video"
trap - ERR
call "$(jq -n --arg id "$JOB_ID" --arg k "$(jq -r .video_key <<<"$start")" '{job_id:$id, action:"done", video_key:$k}')" >/dev/null
echo "done: $(jq -r .video_key <<<"$start")"
