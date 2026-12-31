# 0360 — Collections: "On home" is a toggle in the list

**Date.** 2026-12-31. **Status.** accepted. **Asked by.** Gio ("nella vista collections, quella con le righe, vorrei poter accendere e spegnere le collection visibili in home attraverso un toggle direttamente nella lista, non solo nel dettaglio della collection"). **Amends.** [0174](0174-curated-collections.md) (On home read-only Yes / No in the list). **Pattern from.** [0298](0298-toggle.md), [0297](0297-hidden-genres-and-tags.md) (Attributes "In the shop").

**Decision.**
- Admin → Collections: the "On home" column is a `Toggle` (hidden label "Show <name> on the home") instead of the text Yes / No. On phones the row (ListingRow) shows it under the meta with its label "On home"; the meta no longer says "On home / Not on home".
- It applies at once (writes `collections.on_home`, the shop rebuilds by the existing trigger), with a status line "<name> is on / off the home. The shop updates in about 2 minutes." On error the list reloads.
- The edit page keeps its "Show on the home" checkbox, saved with Save: same field, two places, as 0298 says (checkbox in a form, toggle when it applies at once).
- Dragging a row never starts from the toggle (useDragOrder already ignores inputs).

**Rule.** A per-row on / off that applies at once is a Toggle in the list itself, not only on the detail page.

**Figma.** BACKEND → Collections: `collection row` (2528:40716) row variant, the `on home` text property is gone, replaced by a 96 wide cell with a `toggle` instance (label off); list frame 2528:40808 shows one collection off (Oddities). No phone frame of the list exists.

**Where.** `apps/admin/admin.js` (`Collections`).
