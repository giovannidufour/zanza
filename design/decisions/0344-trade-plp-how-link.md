# 0344 — For trade: a How trading works card on top of the list

`2026-12-28` · accepted (Gio: "in cima alla pagina fammi un link stile collection in home, che sia how trading works"; "che sia largo come la lista dei dischi, in cima ad essa") · Figma: `collection card` instance "how trading works" at the top of `products` in "Trade PLP - desktop" 2873:10206 and "Trade PLP - mobile" 2873:10725

**Decision.** /trade/ opens its list with a `collection card` (DS `CollectionCard`, label "How trading works") linking to /how-trading-works/. It is as wide as the list column (not the page), gap 8 as the cards below; in grid view it spans the row.
**Rule.** It follows the trade switch (0102): /trade/ exists only when trade is on.
**Where.** `apps/storefront/pages/plp.js` (`Plp`, section `trade`).
