#!/usr/bin/env bash
# Renders one video_jobs row (decision 0195), run by ../workflows/render-video.yml.
# Each part = one photo (centre square, 1080, still) for exactly the length of its sample; parts end to end with a
# hard cut (A+B, 0191). H.264 30 fps (stillimage tune) + AAC 192 kbps 48 kHz stereo, faststart.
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
# while the last photo stays on screen (the last part is stretched to fill the gap)
MIN_SECONDS=181
durs=(); total=0
for ((i = 0; i < n; i++)); do
  curl -fsS -o "$work/a$i" "$(jq -r ".parts[$i].audio" <<<"$start")" || fail "could not read sample $((i + 1))"
  curl -fsS -o "$work/i$i" "$(jq -r ".parts[$i].image" <<<"$start")" || fail "could not read photo $((i + 1))"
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
  inputs+=(-loop 1 -framerate 30 -t "$d" -i "$work/i$i" -i "$work/a$i")
  filter+="[$((2 * i)):v]crop='min(iw,ih)':'min(iw,ih)',scale=1080:1080:flags=lanczos,setsar=1,format=yuv420p,trim=duration=$d,setpts=PTS-STARTPTS[v$i];"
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
