# 0340 — No middle dot "·" in any text

`2026-12-28` · accepted (Gio: "ricordati di non usare MAI questo simbolo") · Figma: every UI text on the COMPONENTS, PAGES and BACKEND pages (177 texts; designer notes, the Scanner page and the removed Bulk page not touched)

**Context.** The middle dot was the default separator for meta lines (SKU · status · section), page titles, toasts and the Discogs release lines. Gio never wants it.
**Decision.** Lists of facts use a comma ("48213, Draft, sale"; "Island, ILPS 9721, 1982, UK, LP"). Page titles use a bar ("Bag | HIGHMUZIK"). A label and its value use a colon ("Your offer: 25€", "Make an offer: Artist - Title"). Email bullet lists use "- ". Facts that read better stacked go on their own lines (offer target, 0339).
**Rule.** Never write "·" in shop, admin, emails, Figma or the Scanner. Code comments are not text and may keep it.
**Where.** `apps/storefront/build.js`, `build-coming-soon.js`, `scripts/site.js`, `scripts/account.js`, `apps/admin/admin.js`, `apps/admin/test-import.js`, `packages/ui/components.js`, `packages/content/content.js` (admin → Content "Shown on"), `packages/collections/collections.js`, `packages/taxonomy/groups.js`, Edge Functions `discogs-search`, `discogs-lookup`, `stripe-webhook` (redeploy needed). Still to do: the Scanner app (`apps/scanner/Sources/*.swift`, ~67 texts) and its Figma page, when Gio is not scanning.
