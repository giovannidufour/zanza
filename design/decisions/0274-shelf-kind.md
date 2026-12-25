# 0274 — Which shelf: a shelf is a container, a genre or a tag

**Date.** 2026-12-25 · **Status.** accepted · **Asked by.** Gio ("per ogni gruppo che ho in shelves, poter definire se una cosa è un contenitore, è un genere o è un tag… su admin i tag di un colore diverso rispetto ai generi… i tag nei filtri a sinistra restino visibili e cliccabili sempre innestati"; "per i colori dei tag usa la variable che ho creato in config chiamata support2")

**Context.** His shelves are the candidate taxonomy (0256–0263). He already reads them in three ways: hats that only group ("Digital"), genres, and cuts that are tags ("Dem Bow"). The board has to say which is which.

**Rule.**
- Every shelf and sub-shelf has a **kind**: `container` | `genre` | `tag`. Default **genre**, the only one not stored (`kind` on the shelf in the `shelves` list; `SH.kindOf`, `SH.setKind`). It travels with the shelf: moves, nesting, views, the shop preview.
- **Set** in the Edit shelf drawer: select "This is a" (Container / Genre / Tag) with a one-line explanation.
- **Shown** in the admin after the name of every shelf, sub-shelf row and tree branch as a small chip with the word (label/micro, uppercase): Genre on `surface/support-1`, Tag on `surface/support-2`, Container outlined (`border/divider/strong`). Never colour alone: the word is always there.
- **Token.** `support-2` (Figma `_config`, default mode #7be8cb) and `surface/support-2`, created by Gio. Its backend mode aliased `support-1` (tags and genres would have looked the same in the admin): pointed at `_config/support-2`, in Figma and in `tokens.json`.
- **Shop** (preview 0269, menu 0271): nothing is pulled out. A tag stays in the tree where he nested it, visible and a link like any other shelf; so does a container.
- The kind changes no record and no shop genre or tag yet: it is the note of what each shelf will become.

**Where.** `packages/taxonomy/shelves.js` (+ test), `apps/admin/admin.js` (`PlayShelves`: `kindChip`, drawer select), `admin.css`, `packages/ui/tokens.json` → `tokens.css`. Figma: page Play, set `shelf kind` in `shelf` and `shelf sub`.
