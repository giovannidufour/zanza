# 0230 — "Trade" and "Offer" in the price ellipse

**Date.** 2026-12-16 · **Status.** accepted · **Asked by.** Gio (on a card without a price the samples jumped to the left: "al posto del prezzo, sempre cerchiato in quell'ovale, mettiamo un piccolo testo").

**Rule.** The price slot of a card, tile and PDP is never empty for a copy that can be had: a trade copy shows **Trade** and a Best offer copy shows **Offer**, inside the same ellipse as a price (`.hm-price`) and in the slot's own type style, so the samples stay on the right. A copy with no price yet (0207) keeps no slot. The buyer of an accepted offer still reads "Your offer · 25€" (0191), without the ellipse.

**Supersedes.** 0068's "Trade only" price line and the empty, hidden slot of Best offer copies (0158, 0191).

**Where.** `apps/storefront/pages/shell.js` (`priceText`), `apps/storefront/scripts/site.js` (`[data-offer-price]`). Figma: `price` instances in `product card`, `product tile`, `product info`, `product return card` overrides.
