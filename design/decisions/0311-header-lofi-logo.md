# 0311 — Header: the low-fi "mega-raster" logo

**Date.** 2026-12-27 · **Status.** accepted (a try) · **Asked by.** Gio ("prova ad usare questa nuova versione del logo … che è low fi per questione di stile", "aggiorna sia figma che codice") · **Changes.** [0309](0309-header-raster-logo.md)

**Decision.** Figma `logo` gains `type=mega-raster` (2820:27451, box 288 × 86): a 100 × 30 px pixel wordmark, low resolution on purpose. `header` (desktop and mobile) uses it. In code `Logo type="mega-raster" src=…` works like type=raster (PNG as a mask over currentColor); the asset `apps/storefront/public/logo-lofi.png` is the Figma source made black on transparent and upscaled ×8 with nearest neighbour, so the pixels stay square at any size instead of being blurred by the browser. Header sizes unchanged (64 / 48). `logo-raster.png` stays in the repo for a quick switch back.

**Rule.** The pixelation of the header logo is the style: never smooth or redraw it in code; a new low-fi asset is upscaled with nearest neighbour.

**Where.** `packages/ui/components.js` / `.css` / `.d.ts` (`Logo`), `apps/storefront/pages/shell.js`, `apps/storefront/public/logo-lofi.png`.
