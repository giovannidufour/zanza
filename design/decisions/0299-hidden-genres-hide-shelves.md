# 0299 — A hidden genre or tag also hides its shelf in the shop's shelves pages

**Date.** 2026-12-27 · **Status.** accepted (TEMPORARY pages, [0269](0269-shelves-shop-preview.md)) · **Asked by.** Gio (hid "Digi Music" in Attributes: "eppure continua a comparire su staging").

**Decision.**
- In `/shelves/`, its shelf pages, the mobile row and the menu "Browse shelves", a shelf that stands only for hidden genres / tags ([0297](0297-hidden-genres-and-tags.md)) is not shown: by its ties, or by its own name when it has none. Containers are never hidden this way.
- Its sub-shelves move up to the shelf it was in (or to the first level); records put straight on it go to that shelf too, or to none when it was on the first level (they stay under "all").
- Done at build time on the copy of the view (`pages/shelves.js` → `withoutHidden`); the view in the admin is untouched.

**Rule.** Hidden means hidden wherever the shop prints the name, shelves included.
