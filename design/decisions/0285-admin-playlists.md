# 0285 — Admin → Playlists

**Date.** 2026-12-26 · **Status.** accepted · **Asked by.** Gio ("creami una sezione playlist in admin, dove posso aggiungere tracce, riordinarle e ascoltarle. creare playlist eliminarle e rinominarle e duplicarle").

**Decision.**
- Database (migration 0058): `playlists` (name, `sample_ids` uuid[] in order, `sort_order`). Admin only (RLS like `play_answers`), never read by the shop, no rebuild.
- A track = a clip (`samples`) of any record that is not archived: shop, Bargain crate, Personal collection. The same clip can be in many playlists, once per playlist. A clip deleted later is skipped and counted as "no longer found".
- Admin nav: **Playlists** after Play. `#playlists` = the list (Collections layout: drag to reorder, New playlist). `#playlists/<id>` = one playlist: Name (saved on Enter or leaving the field), **Play all**, **Duplicate** ("<name> copy", first in the list, opens it), **Delete** (Dialog); the tracks as table rows with DragHandle (drag or ↑ ↓), an 80 px photo (twice the list thumbnail), play button, record + meta, Remove; under them **Add tracks**, a search over every clip (artist, title, label, year, format, genres with their family genres (0282), tags, clip title; a result shows its genres and tags), every clip listed before typing, the search narrows the list; each with a checkbox (ticked = in the playlist; tick adds it at the end, untick takes every copy out) and play.
- Total length next to the track count, and each track's length in its meta line: `samples.duration_s` when set, otherwise read from the file's metadata in the browser ("at least" while one is unknown).
- Every change is saved at once. The player is the shop's Player (as on Play): previous / next through the playlist, and the next track starts when one ends (`usePlayDock({ onEnded })`). A clip played from the search plays alone.

**Rule.** Playlists are admin working lists of clips by sample id: they never change a listing or the shop.

**Where.** `supabase/migrations/20261226200000_playlists.sql`, `apps/admin/admin.js` (`Playlists`, `PlaylistDetail`, `usePlayDock`, `loadPlayListings`), `apps/admin/admin.css`.

**Not yet.** No Figma frame: the pages reuse DS components (table rows, Input, Button, PlayerButton, DragHandle, Dialog, Player) (design/open.md). No shuffle, no sharing or export, no playlist in the shop.
