# 0334 — Sold records keep their place in the PLPs (for now)

`2026-12-28` · accepted (Gio: "i sold out non serve che vadano a fine delle liste per ora", "quando saranno molti li metterò alla fine, per ora aiuta a dare credibilità il fatto che siano mischiati") · amends 0174 (sold last) · Figma: no change (order is data)

**Context.** Since 0174 every PLP listed the records for sale first and the sold ones at the end. With few records sold, Gio wants them mixed in: sold copies scattered through the list show the shop is real and selling.
**Decision.** Every PLP (For sale, For trade, catalog, collections, Bargain crate, search, wantlist, artist / label / genre pages) follows the listing order of admin → Live, sold records included where they are. Price sorts sort by price only. Wantlist groups (0152) are unchanged.
**Rule.** Sold records are not moved to the end of any list while `SOLD_LAST` is false. To restore 0174, set `SOLD_LAST = true` in `apps/storefront/pages/plp.js` (`soldLast`) and in `apps/storefront/scripts/site.js` (`applySort`).
**Where.** `apps/storefront/pages/plp.js`, `apps/storefront/scripts/site.js`, `apps/storefront/build.js` (comment).
