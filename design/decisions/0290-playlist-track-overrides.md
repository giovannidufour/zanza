# 0290 — Playlists: how long a clip plays (override)

Date: 2026-12-26 · Status: accepted · Gio, in chat

## Context
Gio is planning a mixtape on cassette, so the running time matters: "anche se una traccia dura x io la farò andare per y".

## Decision
Each clip row on the playlist page has a compact **Plays for** Input (suffix "min", accepts `3`, `3.5` or `3:30`, saved on blur or Enter). Empty = the whole clip (its length is the Input's placeholder). When set, the meta line reads "10:00 → plays 7:30".
The override replaces the clip's length everywhere the playlist counts time: start times, total, markers (0286) and ghost markers (0289). It belongs to the playlist, not to the clip: stored in `playlists.play_seconds` (jsonb `{sample id: seconds}`, migration 0061), copied by Duplicate, dropped when the clip leaves the playlist. Playback is not cut: the player still plays the whole clip.

## Rule
Times in a playlist use `play_seconds[id]` when set, else the clip length. Placeholders keep their own Length (0287).
