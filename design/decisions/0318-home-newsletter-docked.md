# 0318 — Home: the compact newsletter docked to the window corner

**Date.** 2026-12-27 · **Status.** accepted (a try) · **Asked by.** Gio ("vorrei che la larghezza del newsletter block sia uguale a una colonna + margine della pagina, e che mantenga 0px margin left e bottom") · **Changes.** [0310](0310-home-newsletter-sticky-and-card-tint.md)

**Decision.** On desktop the green compact newsletter of the home side column touches the window's left and bottom edges (0; above the site player when it is open) and is as wide as the page margin + the side column. It stays sticky to its column, so at the end of the page it stops above the footer instead of covering its links. Figma: in Home - desktop the instance is a direct child of the screen, x 0, width 254 (8 + 246), constraints left / bottom, "fix position when scrolling" on (Gio placed it; the fixed flag added).

**Rule.** The home newsletter box is flush with the window's bottom left corner, never with a margin; it never covers the footer.

**Where.** `apps/storefront/home.css`.
