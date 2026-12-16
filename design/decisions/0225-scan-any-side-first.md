# 0225 — Scanner: any empty position can be the next scan

**Date.** 2026-12-15 · **Status.** accepted · **Asked by.** Gio ("vorrei poter fare che una scansione è un lato 2 anche se non c'è il lato 1… a volte registro solo un lato e voglio tenere solo un lato").

**Rule.** In the image positions, clicking an **empty** position makes it the "Next scan". The file name follows it. After a scan, the next scan goes back to the first empty position, as before.

**Archive record, one side only.** The images chip asks only for the labels of sides that have a clip, assigned or written: a record with Label B and clip B only is green. The row thumbnail is Label A, or Label B when there is no A. Shop drafts still ask for both labels.

**Admin photos.** The Archive downloads the admin's photos (0222) only into a record that has no scan made on this Mac. Push closes the gaps (a Label B pushed alone is the admin's photo 1), so a scanned record is never filled from the admin.

**Where.** `apps/scanner/Sources/` → `AdminPanel.swift` (`ImageSlotRow.pick`, note under the list), `DraftSession.swift` (`pickTarget`), `AppModel.swift` (`imageMedia`, row thumbnail). Figma: Scanner page, note under the image list.
