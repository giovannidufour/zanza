# 0360 — PLP grid: price, samples and button at the bottom of every tile

**Date.** 2026-12-31. **Status.** accepted. **Asked by.** Gio ("per ogni riga di dischi la card del disco più alta comanda l'altezza … add to bag, prezzo e samples allineati in basso alla card"). **Extends.** [0120](0120-home-v2.md) (tiles of a home row share the tallest height), [0313](0313-plp-view-toggle.md) (PLP grid view)

**Context.** On the home the tile's title block pushes price row and button down (`margin-bottom: auto`) and grid stretch makes every tile of a row as tall as the tallest one. In the PLP grid view (/sale/, /trade/, collections, search…) each tile sits inside a wrapper (`.plp-item` > `.plp-item__grid`), so the wrapper stretched but the tile did not: a record with a short title had its price and Add to bag higher than its neighbours.

**Decision.** In the PLP grid view the wrappers are flex columns and the tile fills them, so the tile is as tall as the tallest tile of its row and the price row (price + samples) and the action button sit at its bottom, same gap as before. Applies to every action (Add to bag, Trade, Make an offer, Notify me) and to tiles without a button (the price row goes to the bottom). No component change: `ProductTile` already did this, only the PLP wrappers were in the way.

**Rule.** Any layout that places `ProductTile`s in a row must let the tile stretch to the row height (no non-stretching wrapper between grid cell and tile).
