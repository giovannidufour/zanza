# 0309 — Header: the raster variant of the logo

**Date.** 2026-12-27 · **Status.** accepted · **Asked by.** Gio ("ho aggiunto una variant raster del logo, e vorrei che venga utilizzata nel header sia desktop che mobile. fai anche lato codice") · **Changes.** [0183](0183-header-wordmark-logo.md) (header wordmark)

**Decision.** Figma `logo` has `type` vector | raster; `header` (desktop and mobile) uses type=raster. In code `Logo type="raster" src=…` renders Gio's PNG (`apps/storefront/public/logo-raster.png`, 355 × 107, black on transparent) as a CSS mask over currentColor, so the wordmark stays text/strong in every colour mode (frontend-dark included). Header sizes unchanged (64 desktop / 48 mobile, shrinks when short of room). Coming soon keeps the vector.

**Rule.** The shop header shows the raster wordmark; the vector stays for Coming soon and as the default of `Logo`.

**Where.** `packages/ui/components.js` / `.css` / `.d.ts` (`Logo`), `apps/storefront/pages/shell.js`.

**Open (design/open.md).** The PNG is 355 px wide: at 2x on desktop (≈ 212 px shown) it is drawn from ~424 px of need, slightly soft. Figma header instances are 62 / 46 high, code 64 / 48 (as before).
