# 0305 — Home: Gio's SoundCloud mix in the first column (a try)

**Date.** 2026-12-27 · **Status.** try · **Asked by.** Gio ("su desktop 4 colonne sono troppe. devo trovare qualcosa con cui riempire la prima colonna" · "e se ci mettessi un embed di una traccia soundcloud?" · "è un mio mix ma vorrei che resti su soundcloud, e che l'utente resti sul sito" · "per ora fregiamocene dei cookies, fammi vedere solo come sta" · "usa una colonna come larghezza del widget") · **Changes.** [0304](0304-home-collections-only-four-columns.md) (desktop, when a mix is set)

**Decision.**
- Desktop: the home's 4 tile columns = the mix in the first (3 of 12 page columns) + the shelves in the other three (3 tiles per row). The widget is one column wide, sticky while the shelves scroll.
- The player is SoundCloud's own iframe: the classic player, 166 high (Gio chose it over the square visual player, "meno quadrati"), black accent, no comments / reposts / related. The track is `site.json` → `homeMix.url`; empty = no column, 4 tiles per row (0304).
- Mobile: the mix is not shown (to decide).

**Rule.** The home's first column belongs to Gio's mix while the try lasts.

**Open (design/open.md).** Cookies: SoundCloud's embed has no cookieless mode; before launch make it click-to-load (our card first, the iframe on Play) and add SoundCloud to Privacy. The mix and the site player can play together. Not drawn in Figma.
