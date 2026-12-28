# 0338 — "Sold out" badge on the record photo

`2026-12-28` · accepted (Gio: "magari pensiamo ad un badge che vada in alto a destra sull'immagine, inizia impostando figma", then "il badge va bene, merge. ricorda di aggiungerlo anche su mobile") · replaces the rule of 0086 (sold said only in text) · Figma: page `media` → component `badge` (2867:2); `product image` (3:1006) boolean `badge` (on in the component, off in instances; on in the sold examples: PDP desktop / mobile · sold out (first photo), PLP desktop / collection, Search desktop and mobile results)

**Context.** Since 0334 and 0337 sold records stay mixed in the lists and on the home, so a sold copy has to read as sold at a glance, not only on its button. 0086 had rolled back every mark on the image (X, pink box, white text, greyscale); this one is neutral and small.
**Decision.** A `Badge` (tag anatomy as the old gallery counter: padding 4/8, body/extra-small, text/strong on surface/accent) at the top right of the photo, inset small (8): on product cards, home tiles and the PDP gallery's first photo, desktop and mobile, at every card size. Text = the button's: "Sold out" for sold, "Traded" for traded. The image itself stays untouched (no overlay, no filter).
**Rule.** Closed copies (sold, traded) carry the badge on their main photo; nothing else marks the image. Rendered at build time: a copy sold while the page is open shows it after the rebuild (~2 min); its button already turns "Sold out" live.
**Where.** `packages/ui` (`Badge`, `badge` prop of ProductCard / ProductTile / Gallery, `.hm-badge`, `.hm-photo-badge`), `apps/storefront/pages/shell.js` (`photoBadge`), `pages/home.js`, `pages/pdp.js`.

Gio 2026-12-28, later: the badge text is body/medium on desktop, body/extra-small on mobile (Figma `badge` = set device=desktop | mobile).
