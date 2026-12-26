# 0287 — Playlist placeholders

**Date.** 2026-12-26 · **Status.** accepted · **Asked by.** Gio ("nelle playlist dammi la possibilità di mettere dei placeholder").

**Decision.**
- A placeholder = an empty slot in a playlist (a track still to find): a **Name** and a **Length** (minutes: "4", "4.5" or "4:30"), both optional, saved when the field is left.
- Database (migration 0060): `playlists.placeholders` jsonb `{ "<uuid>": { title, seconds } }`; the uuid stands in `sample_ids` at the slot's place, so drag, ↑ ↓, Remove and Duplicate work as for a clip.
- Playlist page: **Add placeholder** (next to Add marker) puts one at the end. Its row: handle, start time and markers (0286), empty photo, "Placeholder", the Name and Length fields (Input compact), Remove.
- Its length counts in the total and in the running time for the markers; with no length it counts 0. The player skips it. Counts read "3 tracks · 1 placeholder".

**Rule.** A placeholder is a timed slot of the playlist, never a clip: it is not played and not searched.

**Where.** `supabase/migrations/20261226400000_playlist_placeholders.sql`, `apps/admin/admin.js` (`PlaylistDetail`, `trackCount`), `apps/admin/admin.css`.

**Not yet.** Turning a placeholder into a clip in place (today: add the clip, drag it there, remove the placeholder). No Figma frame (design/open.md).
