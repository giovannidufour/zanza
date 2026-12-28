# 0347 — Trade says "Propose a trade"

`2026-12-28` · accepted (Gio: "sia i dischi trade che i dischi in cui c'è un'offerta economica da fare sono entrambi make an offer… Non è forse un po' confuso?", then "e propose a trade?", "vai, poi merge")

**Decision.** The action on a record for trade is "Propose a trade" (list card, grid tile, record page, offer page title, page `<title>`), "Trade" where the card is narrow (mobile list card; Gio, was "Propose"). The trade form sends with "Send proposal" and its sent state reads "Proposal sent", matching the naming in CLAUDE.md (proposal = a trade offer). A money offer (Best offer, 0158) keeps "Make an offer".
**Rule.** "Offer" words belong to money offers; trade copy uses "propose / proposal".
**Where.** `apps/storefront/pages/shell.js` (`TRADE_CARD_LABEL`, short label), `pages/trade.js`, `scripts/site.js` (trade sent title), `build.js` (trade titles, /trade/ description), `packages/content/content.js` (admin labels). Figma: page Trade (components `trade actions`, `offer submit`, `page title`; PDP, offer and PLP frames) and Content rows. Not changed: the How trading works step "You make an offer" (Gio's text, admin → Content) and the emails Gio receives ("Trade offer …").
