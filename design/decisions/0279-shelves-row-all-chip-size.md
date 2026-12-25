# 0279 — Shelves preview on mobile: every shelf in the row, at the size of the open-shelf chip (temporary)

**Date.** 2026-12-25 · **Status.** accepted, temporary with [0269](0269-shelves-shop-preview.md) · **Asked by.** Gio ("i generi scrollabili orizzontalmente nella pagina principale va bene, però fammeli delle dimensioni tipo delle stesse dei tag quando sono selezionati, che hanno le X a fianco però senza le X, e poi mettimeli tutti esplosi, non importa se siano innestati, li voglio tutti visibili")

**Rule.** Replaces "one level at a time" of [0277](0277-shelves-preview-mobile-row.md). The mobile row holds **every shelf of the tree**, in the order of the tree (a shelf, then what is inside it), not indented, on the start page and on a shelf's page (there the open shelf is marked and scrolled into view). Each tag has the size of the open-shelf chip (`entity chip` size=large) without its ×: 44 high, `medium-small` at the sides, body/medium. Kind colours as [0278](0278-tag-kind-colour.md).

**Gap.** 4 between the tags of the row, as in `tag group` (Gio, same day).

**Known limits.** The row no longer says what is inside what: only the chip of the open shelf shows the path. 25 shelves at this size are about 4,000 px of row. The size is set in the page's CSS on `Tag` (design debt: if the row stays, it becomes a `tag item` size or an `entity chip` without remove, see `design/open.md`).

**Where.** `apps/storefront/pages/shelves.js` (`Row`), `home.css`.
