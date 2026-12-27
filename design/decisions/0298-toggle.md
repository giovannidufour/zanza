# 0298 — Toggle: an on / off setting that applies at once

**Date.** 2026-12-27 · **Status.** accepted · **Asked by.** Gio ("disegna su figma il toggle, restando fedele al mio stile"; then "fai tutto").

**Decision.**
- New component `toggle` (Figma page `controls` 2818:67102; code `Toggle`), drawn from the `checkbox`: track 44 × 24, border 1 `icon/strong`, square corners, no fill; knob 16, on the left and outline only when off, on the right and filled when on. State reads from position and fill, never from colour alone. Variant `state` off | on, boolean `label`, text in `body/medium`, gap `small`.
- Code: a native checkbox with `role="switch"`; the pointer area is 44 high, the drawing stays 24.
- Checkbox vs toggle: a toggle changes something at once (a setting); a checkbox picks rows or is part of a form saved later.
- Attributes → "In the shop" ([0297](0297-hidden-genres-and-tags.md)) uses it, in the table and, with its label, in the phone rows.

**Rule.** Applies at once = toggle. Selected, or saved with a form = checkbox.

**Open (design/open.md).** Focus, hover and disabled are not designed for toggle or checkbox.
