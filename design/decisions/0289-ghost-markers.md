# 0289 — Ghost markers (mixed running time)

**Date.** 2026-12-26 · **Status.** accepted · **Asked by.** Gio ("quando creo un marker segnami anche un marker ghost che si posiziona sottraendo 20 secondi ogni traccia").

**Decision.**
- Every marker (0286) also gets a **ghost**: the same time on the mixed running time, where each track gives up its last 20 s (`MIX_OVERLAP`) to the next one; the last track plays whole.
- The ghost shows in the row it lands on, under the real markers: Tag kind genre (the real marker is kind tag) with "<time> mix", and how far into the track ("7:20 in").
- The count line adds the mixed total: "Total 23:00 (mixed 22:20)". Placeholders with a length count as tracks; with no length they are skipped.
- Nothing is saved: ghosts follow the markers, the order and the lengths.

**Rule.** Ghost = marker time measured with 20 s of mix per transition; it is derived, never stored.

**Where.** `apps/admin/admin.js` (`PlaylistDetail`, `MIX_OVERLAP`).

**Not yet.** The 20 s are fixed in code (not a setting). Visual: the genre/tag Tag colours stand in for "ghost"; no Figma frame (design/open.md).
