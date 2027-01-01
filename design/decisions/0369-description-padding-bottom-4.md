# 0369 — Record description: padding-bottom 4

**Date.** 2027-01-01. **Status.** accepted. **Asked by.** Gio ("ovunque nelle descrizioni ... dammi un padding bottom di 4px, così che risulti in 8px totale col gap del container e che mantenga 8px dalle conditions")

**Decision.** The record description text (the free text Gio writes, above grading / cover / conditions) gets padding-bottom 4. With the container gap 4 the description sits 8 from the grading lines, which keep gap 4 among themselves. Everywhere the description appears: `product card` (desktop and mobile, default and hover, so PLP, home shelves, More for sale) and `product info` (PDP). In Figma the text is wrapped in an auto-layout frame `description text` (fill width, hug height, padding-bottom 4), since a text layer cannot carry padding.

**Rule.** Description to grading = 8 (padding 4 + gap 4); grading, cover, conditions keep gap 4.

**Where.** `packages/ui/components.css` (`.hm-product-card__description-text`, `.hm-product-info__description`), `packages/ui/components.js`.
