# 0233 — Home position in the Live list

**Date.** 2026-12-16 · **Status.** accepted · **Asked by.** Gio ("nella lista live la posizione da 1 al numero visibile in home (attualmente 12) basta un numerino piccolo a sinistra del handle").

**Rule.** On admin → Listings → Live, a small number (body/extra small, text/moderate, 16 px wide, right aligned, 4 px from the handle) left of each drag handle says the record's place on the home's **New in** shelf: 1 … 12 (0232). Only sale records outside the Bargain crate get a number, counted on every live listing; the slot stays empty for the others so the handles stay in line. No number while the handle is hidden (search, other tabs).

**Where.** `apps/admin/admin.js` (`HOME_NEW_IN`, `homeRank`, `OrderedRows`), `admin.css`. Figma `listings table row`: boolean `home rank` + text `home rank text` in a new `order` frame with the handle (on in Listings - desktop · selection, off elsewhere). Mobile `listing row` not drawn yet (design/open.md).
