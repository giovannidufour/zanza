# 0370 — Text areas grow with the text; listing Description is a text area

**Date.** 2027-01-01. **Status.** accepted. **Asked by.** Gio ("Il campo description in admin è una sola riga, ma è scomodo. Fammelo che le righe si allungano man mano che scrivo. Tipo text field.")

**Decision.** Admin → Create / Edit listing → Description / comment uses the `input` type=text area (was text field, one line). Every text area (`Input variant="text-area"`, admin and shop) now grows with its text: it keeps the Figma minimum (field 120), then gets taller line by line; no inner scroll, no resize handle. CSS `field-sizing: content` where the browser has it; elsewhere `Input` sets the height from scrollHeight on input and render (React, so the admin; the static shop keeps the fixed field with the resize handle there). Figma: the two Description instances on page Create (desktop and mobile) switched to type=text area, hug height.

**Rule.** A multi-line text field is `variant="text-area"`; it grows with the text, never scrolls inside.

**Where.** `packages/ui/components.js` (Input, growArea), `packages/ui/components.css`, `apps/admin/admin.js` (notes field).
