# 0264 — Drawer: docked beside the page, for the record in Play → Which shelf

**Date.** 2026-12-25 · **Status.** accepted · **Asked by.** Gio ("anziché aprirsi in sovrapposizione al contenuto, spingesse la pagina… e si aprisse come effettivamente un drawer a lato. Questo per far sì che il player non venga nascosto dal drawer", only for the record preview) · Figma: page `dialog` → `drawer` (description), page `Play` → `note: play`. Adds to [0243](0243-play-edit-answers-drawer.md).

**Context.** In Which shelf a click on a record opens its Drawer: photos, clips, shelf. As a modal panel it covered the right end of the docked player and blocked the page, so he could not reach the player or open the next record while listening.

**Rule.**
- `Drawer` takes `docked`. Docked, the panel is the same (480 wide, full height, left border) but stands **beside** the page: not modal, no backdrop, the page is 480 narrower (`body[data-drawer-docked]`) and stays usable. Esc and the close button close it; focus returns to the opener when it was inside the panel.
- Anything fixed to the viewport gives the panel room where it is declared: the admin player ends where the panel starts.
- Docked is for desktop. On mobile the Drawer is the whole screen and stays modal.
- Used for the record Drawer of Play → Which shelf only. A click on another record while it is open shows that record in the same panel. The Drawers that edit something (shelf, views, answers) stay over the page.

**Where.** `packages/ui/components.js` (`Drawer`), `components.css` (`.hm-drawer[data-docked]`, `body[data-drawer-docked]`), `components.d.ts`; `apps/admin/admin.js` (`PlayShelves`), `apps/admin/admin.css` (`.admin-player`).
