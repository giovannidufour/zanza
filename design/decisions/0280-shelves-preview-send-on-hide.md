# 0280 — Shelves preview: a change also goes to the shop when the tab is hidden or closed (temporary)

**Date.** 2026-12-26 · **Status.** accepted, temporary with [0269](0269-shelves-shop-preview.md) · **Asked by.** Gio ("perché su staging vedo ancora machine music?": he had renamed the shelf the evening before and the shop still showed the old name)

**Context.** While a view is the one in the shop, Which shelf sends its changes one minute after the last one, or when he moves to another admin page (0269). A change made less than a minute before closing or reloading the tab, or locking the phone, was never sent: the shop kept the old copy until the page was opened again and left open for a minute.

**Rule.** A change still waiting is sent at once when the page becomes hidden (`visibilitychange` → hidden) or is unloaded (`pagehide`), besides the two cases of 0269. One send, not two. No visible change.

**Not covered.** A request started while the tab is closing can still be dropped by the browser; opening Which shelf on that view again sends it after a minute, as before. Shelf names and the shop's genres stay two separate lists (design/open.md).

**Where.** `apps/admin/admin.js` (PlayShelves, the shop preview block).
