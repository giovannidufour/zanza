# 0216 — Shop background: back to the dots of 0214, not on sticky elements

`2026-12-08` · accepted (Gio) · rolls back 0215 · Figma: `dot pattern` avg spacing=48 on store screens; `header` / `player` without pattern

**Context.** Gio compared the 2 px dashes of 0215 with the dots of 0214 on staging (picker) and decided: "preferisco i dots di prima, e preferisco che i dots non siano sugli elementi sticky".
**Decision.**
- Code back to 0214 exactly: `dot-pattern.svg` as mask on `.hm-page::before` only. Removed: `dash-pattern.svg`, the pattern layer on `.site-header` / `.site-player`, the staging pattern picker (`patternPickerScript`, `[data-pattern]` rules).
- Figma: store screens' `background` frames back to `dot pattern` avg spacing=48; `background` layers removed from the `header` and `player` components. `dash pattern` stays in the exploration section as reference.
**Rule.** 0214 applies. Sticky elements (header, player) keep a plain fill: no pattern.
**Where.** `apps/storefront/base.css`, `apps/storefront/build.js`, `packages/ui/tokens.json`.
