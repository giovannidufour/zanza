# 0324 — Home mobile: newsletter position set in the admin, full width

**Date.** 2026-12-27 · **Status.** accepted · **Asked by.** Gio ("vorrei poter decidere dal admin dopo quanti dischi far comparire il box newsletter su mobile. e vorrei che fosse largo come il viewport, cioè senza margini left e right") · **Changes.** [0323](0323-home-newsletter-compact-mobile.md)

**Decision.** Admin → Settings → "Newsletter on the home": a number 0–24 = after how many records of the home (New in, then Recent) the green newsletter box comes on phones; 0 = before the first; empty = after New in (12, as before). Saved by itself when the field is left or Enter is pressed (no Save), in the site_texts row `home.newsletter` = `{ after: n }` (no migration, admin_set_text rebuilds the shop). The box is inserted in the shelf at that point (grid and list views). On phones it spans the whole viewport: no page margins left and right. Desktop unchanged (side column, 0318).

**Rule.** The mobile newsletter position is Gio's setting, not code; the box is always edge to edge on phones.

**Where.** `apps/admin/admin.js` (`HomeNewsletterAfter`), `apps/storefront/build.js`, `apps/storefront/pages/home.js` (`Shelf` insert), `apps/storefront/home.css`.

**Figma.** Settings field = `number setting` instance 2849:312 (Settings - desktop · records per page). **Open (design/open.md).** Not drawn: the edge-to-edge box (Home - mobile has 8 px padding on the screen frame, so a child can't go past it).
