# 0213 — Palette: Mode 5 is the default, tests stay in Figma; `text/moderate` → black-a58

`2026-12-07` · accepted (Gio) · replaces 0211 and 0212 · Figma: `_config` default mode, `_primitives/black-a58`, `text/moderate`

**Context.** Gio tried the `_config` palettes on staging (0211, 0212) and picked Mode 5 for now. The palette tests stay in Figma only. On the new accent `text/moderate` (black-a56) fell to 4.40:1, under AA.
**Decision.**
- Figma `_config`: the default (first) mode now holds Mode 5's values (accent `#cfd1de`, support-1 `#96e87b`) and is named "Mode 5"; the old default values (acid-green, light-blue) moved to the mode that was Mode 5, now named "Mode 1". The other test modes stay as they were.
- Figma: no page, section or frame sets a `_config` mode any more (PDP, PLP, the Home dark-ink demo frames of 0197 were cleared): everything shows the default.
- Code: only the default. `accent` = `#cfd1de`, `support-1` = `#96e87b` (raw hex, as in Figma). Removed: `configModes`, the `[data-config]` blocks, admin → Settings → Color mode, the staging palette picker, Figma `color mode setting` + its screen. A leftover `site_texts` row `setting.color_mode` is ignored.
- `text/moderate` → new primitive `black-a58` in modes frontend and backend (frontend-dark keeps white-56). Lowest alpha for 4.5:1 on the worst ground of 0067 (surface/subtle over the accent): 4.55:1. On the accent 4.69:1, white 5.33:1, cream 5.26:1.
**Rule.** A palette change = new values in the `_config` default mode, re-exported into `accent` / `support-1`; then re-check `text/moderate` on surface/subtle over the accent (0067 method) and step the alpha if it fails.
**Where.** Figma variables; `packages/ui/tokens.json`.
