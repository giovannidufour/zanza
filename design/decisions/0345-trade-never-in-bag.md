# 0345 — Trade copies never go in the bag

`2026-12-28` · fix (Gio: "Perché posso fare add to bag su dischi che dovrebbero essere for trade?", /trade/ in grid view)

**Context.** The grid tile (`TileFor`, used by the home shelves and every PLP in grid view) handled only Best offer copies, so a trade copy got a plain Add to bag button, and site.js synced it like any copy.
**Decision.** The tile gives a trade copy the same action as the list card: "Make an offer" linking to its offer page while available, else its state (Reserved, Traded, Sold out) as a disabled button. site.js keeps a list of trade ids (from the page's `data-listing-section` and from `listing_availability.section`): `addToBag` refuses them, their buttons are never synced as bag buttons, and a trade id already in a bag is removed on the next page load. Checkout was already safe: `checkout_items` reads only `section = 'sale'`, so create-checkout answers "unavailable".
**Rule.** A trade copy is offered, never bought: no Add to bag anywhere.
**Where.** `apps/storefront/pages/home.js` (`TileFor`), `pages/shell.js` (exports `TRADE_CARD_LABEL`), `scripts/site.js` (`tradeIds`, `renderBag`, `addToBag`, `syncAddButtons`). Figma: no new state; the tile's button with the label "Make an offer" is already how Best offer tiles are drawn.
