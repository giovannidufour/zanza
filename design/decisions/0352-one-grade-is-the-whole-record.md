# 0352 — One grade is for the whole record

`2026-12-29` · accepted (Gio, thread "Rewrite the site copy": "rimuovi da ovunque il discorso graded side by side: se c'è solo un side con grading, quel grading vale per entrambi i lati, è un grading generale") · amends [0035](0035-media-grade-per-side.md) · Figma: Legal → Grading screens

**Context.** The Grading page said every record is graded "side by side" and that a single grade is the grade of side A. Gio grades the whole record when he gives one grade; side B gets its own grade only when it differs.
**Decision.** "Record: VG+" = the whole record; "Record: VG+ / VG" = side A VG+, side B VG. No copy says "graded side by side" (Grading page, its meta description, the descriptions of 0331). The data model does not change (side A required, side B optional).
**Rule.** One media grade describes the whole record; never describe grading as "side by side".
**Where.** `apps/storefront/content/legal/grading.md`, `apps/storefront/build.js` (LEGAL_DESCRIPTION, page descriptions).
