# 0237 — Light photos: cards and tiles stop at the 800 copy; Safari photos are WebP too

**Date.** 2026-12-16 · **Status.** accepted · **Asked by.** Gio ("Le immagini usate nelle card in homepage sono enormi!", then "verifica anche tutte le altre immagini del sito"). Extends 0108. No Figma change (Settings → Photo sizes is not in Figma, design/open.md).

**Context.** Measured on staging (desktop 1728 px, 2× screen):
- Home tiles (`sizes` 25vw ≈ 432 px → 864 px needed) loaded the **1600 photo** (~390 KB) for a tile 422 px wide; 24 tiles on the home. On a 3× phone the same happens (100vw). PLP cards (16vw) picked the 800 copy here but pick the 1600 on screens wider than ~2500 px.
- 56 photos (28 listings, mostly Bargain crate from admin → Take photo on the iPhone) were **PNG, ~3.5 MB each, without copies**: Safari cannot make WebP from a canvas, `toBlob(…, 'image/webp')` silently returns a PNG. They showed on the home, every PLP, "More for sale" on every PDP, bag and player.
- PDP gallery (565 px, 1600 photo) and the small spots (return card, bag, player: 200 copy) were right.

**Decision.**
- Shop: `IMAGE_MAX` in `pages/shell.js`: ProductCard and home ProductTile get a srcset that stops at the **800** copy, and `src` is the 800 copy. 800 px in a tile of at most ~480 px is still above 1.5×. The PDP gallery keeps the 1600 photo.
- Admin: every photo the admin makes goes through `webpBlob`: the browser's WebP when it gives one, otherwise the libwebp encoder in WebAssembly (`apps/admin/vendor/webp`, from `@jsquash/webp` 1.5.0, ~280 KB), loaded only then. Same quality as before (0.86 uploads, 0.9 Take photo). No Edge Function change, `packages/images` unchanged.
- Settings → Photo sizes also converts any `photos/<uuid>.png|jpg` into a WebP with its copies under a new key, swaps the key in `listings.photo_keys`, puts the old file in `media_trash` (purge-media deletes it after 7 days) and rebuilds the shop.

**Rule.** Every shop photo is a WebP with its 200/400/800 copies; only the PDP gallery may load the 1600 photo.

**Where.** `apps/storefront/pages/shell.js` (`IMAGE_MAX`, `imageOf` → `maxWidth`), `pages/home.js`, `apps/admin/admin.js` (`webpBlob`, `loadWebpEncoder`, `PhotoSizes`), `apps/admin/build.js` (copies `vendor/webp` to `dist/webp`).
