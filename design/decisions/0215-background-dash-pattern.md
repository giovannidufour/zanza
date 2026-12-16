# 0215 — Shop background: 2 px dashes at random angles, also on header and player; staging pattern picker

`2026-12-08` · accepted (Gio) · amends 0214 · Figma: Home → section `dot pattern exploration`, component `dash pattern` (direction=random); components `header`, `player`

**Context.** After the dots of 0214 went live, Gio tried dashes going in different directions at the same density. Options in Figma: E random angle, F 4 directions, G horizontal + vertical, H diagonals; first 3 px, then 2 px (Gio). He picked **E, 2 px**, asked for a picker to switch while he judges it, and for the pattern on the sticky elements (header, player) too, in code and in Figma.
**Decision.**
- Figma: component set `dash pattern`, same 400 positions as `dot pattern` avg spacing=48; each dot becomes a 2 px line (1 px stroke bound to `pattern/dot`) centred on it, seeded random angle; 960×960 seamless tile (a dash crossing an edge is drawn again on the other side). Variants `direction` = random / 4 directions / horizontal + vertical / diagonals.
- Code: `apps/storefront/public/dash-pattern.svg` (direction=random) is the default mask on `.hm-page::before`; the same layer now sits on `.site-header` and `.site-player` (above their fill, below their content, own tile). Footer unchanged (own fill, no pattern). Token `pattern-dot` unchanged.
- Picker: on every host not in `liveHosts`, a native `<select>` bottom left (above the player) switches Dashes (default) / Dots (0214, `dot-pattern.svg`) / No pattern, instantly, in this browser only (localStorage `hm-pattern` → `<html data-pattern>`). Runs in `<head>`. Never on the live host. Same mechanism as the removed palette picker (0212).
- Figma: store screens' `background` frames use `dash pattern` direction=random; components `header` and `player` carry a `background` layer of the same tile.
**Rule.** Geometry only in the exported SVGs, colour only in `pattern-dot`. When Gio settles: drop `patternPickerScript` from `apps/storefront/build.js` and the `[data-pattern]` rules (keep the chosen SVG).
**Where.** `apps/storefront/base.css`, `apps/storefront/build.js` (`patternPickerScript`), `apps/storefront/public/dash-pattern.svg`, `dot-pattern.svg`, `packages/ui/tokens.json`.
