# 0312 — Home: the side illustration stays put, the side content passes over it

**Date.** 2026-12-27 · **Status.** replaced by [0313](0313-home-illustration-pinned.md) · **Asked by.** Gio ("è possibile che in home questo elemento resti in posizione anche quando la pagina scrolla verticalmente, e che i contenuti ci passino sopra?", "se sì, fallo e mergia") · **Changes.** [0310](0310-home-newsletter-sticky-and-card-tint.md)

**Decision.** On desktop the decorative illustration (`zanza logo`, 0306) at the top of the home side column is sticky: 8 (small) below the visible part of the header. The SoundCloud player and the compact newsletter scroll over it (they sit above it). The newsletter keeps its sticky bottom-left place (0310).

**Rule.** The home illustration is a backdrop of the side column: nothing scrolls under it, the side content scrolls over it.

**Where.** `apps/storefront/home.css`.
