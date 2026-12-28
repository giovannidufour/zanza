# 0332 — Coming soon: illustration beside the intro, mega-raster logo, shorter texts

`2026-12-28` · accepted (Gio's Figma draft + "fai il componente in modo corretto e aggiorna il sito live e merge") · Figma: page `Coming soon` → component `coming soon` (2316:2337)

**Context.** Gio drew the illustration (`zanza logo`, 2558:14, the logo again since 0329) next to the intro in a detached copy of `coming soon`, and asked that every logo use the new `logo` variant (type=mega-raster, already in the shop header, 0311). The coming soon page still had the vector wordmark.
**Decision.** `coming soon` gets a `content` row: `intro` + `illustration` (instance of `zanza logo`, blend multiply, square, boolean `illustration` default on), two halves with gutter/small on desktop; the row wraps (min width 320 each, row gap medium-small) so on mobile the illustration sits under the intro at full width (Claude's call: the draft had no mobile). `logo` → type=mega-raster in `coming soon` and `coming soon confirm` (64 tall); no vector `logo` instance is left in the file. Texts (Gio): "Reggae and dancehall records from my personal collection." and the newsletter note "New records as they're listed. Leave anytime. Privacy".
**Rule.** The illustration is never smoothed or rounded (Gio): in code the black-on-transparent PNG (`public/home-illustration.png`) with `image-rendering: pixelated`, in Figma multiply over the page.
**Where.** `apps/storefront/build-coming-soon.js`, `coming-soon.css`, `site.json` → comingSoon.text.
Gio 2026-12-28, second draft: desktop = illustration on the left half, logo + intro on the right (`side`); mobile stays as before (logo, intro, illustration under it): `coming soon` is now a set device=desktop | mobile. Copyright never before 2027 (the launch year).
Gio 2026-12-28, later: `image-rendering: pixelated` removed from the coming soon illustration (the browser's own scaling); this replaces the code half of the Rule above.
