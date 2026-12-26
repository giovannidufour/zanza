# 0286 — Playlist markers

**Date.** 2026-12-26 · **Status.** accepted · **Asked by.** Gio ("nella vista playlist vorrei aggiungere dei marker a lato delle tracce … ad esempio aggiungere un marker a 30 minuti").

**Decision.**
- Database (migration 0059): `playlists.marker_seconds` (integer[]), points in the playlist's running time; Duplicate copies them.
- Playlist page: **Add marker** (Input with suffix "min": "30", "45.5" or "30:30") + Add marker button; the markers as EntityChips (× removes).
- A column beside the tracks: where each playable track starts in the playlist (0:00, 3:05…), and under it a Tag (kind tag) for every marker that falls inside that track, with how far into the track ("1:30 in"). Reordering moves them by itself.
- A track whose length is not known yet stops the count (the rows after it show nothing until it is read). Markers past the end: "Not reached yet: 30:00 (the playlist lasts 23:00)."

**Rule.** Markers are times in the whole playlist, not tied to a track: the track they land on follows the order and the lengths.

**Where.** `supabase/migrations/20261226300000_playlist_markers.sql`, `apps/admin/admin.js` (`PlaylistDetail`), `apps/admin/admin.css`.

**Not yet.** No Figma frame (design/open.md, with 0285). No marker names, no marker in the player.
