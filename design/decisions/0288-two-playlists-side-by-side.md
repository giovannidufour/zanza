# 0288 — Two playlists side by side

**Date.** 2026-12-26 · **Status.** accepted · **Asked by.** Gio ("vorrei poter vedere 2 playlist nello stesso schermo. una select per colonna. di default una sola playlist").

**Decision.**
- `#playlists/<id>` = one playlist (default); `#playlists/<id>+<id>` = two columns. Each column starts with a select of the playlists (the other column's playlist is not offered), then the full playlist page (0285–0287).
- One column: **Show two playlists** next to the select opens the second column with another playlist. Two columns: **Close column** on the second. Desktop only: on mobile the first playlist alone.
- One player for the page: it plays the queue of the column where play was pressed and goes on in that column.

**Rule.** Columns are views of independent playlists; nothing moves between them by itself.

**Where.** `apps/admin/admin.js` (`PlaylistsView`, `PlaylistDetail` props `dock`, `shared`, `pane`), `apps/admin/admin.css`.

**Not yet.** Dragging a track from one column to the other. No Figma frame (design/open.md).
