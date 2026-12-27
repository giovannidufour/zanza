# Toggle

An on / off setting that applies at once, without Save (Attributes → "In the shop"). Figma: page `controls` → `toggle` (state off | on, boolean `label`). Decision [0298](../../../../design/decisions/0298-toggle.md).

## API

<!-- api: ToggleProps -->
<!-- generated from components.d.ts by build-docs.js: edit the .d.ts, not this table -->
| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `label` | `ReactNode` |  | Text next to the track. Figma: `label text`. |
| `checked` | `boolean` |  | Native checked (controlled, with onChange). Figma: state=on. |
| `hideLabel` | `boolean` |  | Hide the label visually; it stays the accessible name (e.g. "Show &lt;genre> in the shop" on a table row). Figma: `label` = false. |
| `state` | `"off" \| "on"` |  | Documentation only: pins the Figma state when `checked` is not given. Do not use in product code. |

`*` required.
<!-- /api -->

- A native checkbox with `role="switch"`: space toggles, the screen reader says "on" / "off". The row is the `<label>`.
- state=on = `checked`: knob right and filled; off: knob left, outline only (position + fill, never colour alone).
- `label=false` = `hideLabel` (label visually hidden, still the accessible name).
- The clickable area is 44 high (the track is 24): an invisible area above and below.
- Focus: the browser ring around the track (no `border/focus` token yet). Disabled and hover: not designed (`disabled` only blocks the control).

## Tokens

| part | token |
| --- | --- |
| track border, knob border, knob fill (on) | `icon-strong` |
| label | `text-strong` |
| gap track–label | `small` |
