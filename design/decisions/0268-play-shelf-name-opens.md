# 0268 — Play: the name of a shelf opens it

**Date.** 2026-12-25 · **Status.** accepted · **Asked by.** Gio ("cliccando il nome della shelf o del subshelf ci entrassi direttamente") · Figma: page `Play` → `note: play` (nothing changes at rest).

**Rule.**
- The name of a shelf, of a sub-shelf, of a branch of the tree and of a sub-shelf row (0267) is a link to that shelf's page (`#play/shelf/<id>`).
- It looks as before; it is underlined on hover and focus.
- The head of a shelf is still what moves it: a drag that starts on the name moves the shelf and opens nothing. Only the text is the link, the rest of the head is not.
- The **Open** button stays (the name is the short way, the button the visible one).

**Where.** `apps/admin/admin.js` (`PlayShelves` → `nameLink`), `apps/admin/admin.css` (`.admin-shelves__open`).
