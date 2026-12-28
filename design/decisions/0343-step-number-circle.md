# 0343 — Step: the number sits in a circle

`2026-12-28` · accepted (Gio redrew "How trading works - desktop" in Figma) · Figma: component `step` 2229:9255 (page Trade), screens "How trading works - desktop" 2885:38409 and "How trading works - mobile" 2894:3961

**Context.** Gio redrew How trading works: the step number in a 1px circle, a bigger title and a smaller text, and new copy for the six steps.
**Decision.** `step` = number label/large centred in a 40 circle (1px border-divider/strong, as the arrow circle of `offer column head`, 0339) + title body/large + body body/small; gap 16, text gap 4. The same component serves Check your wantlist (0152), which follows. Gio's frame was 42x40; the circle is 40x40 (Claude's reading of a round mark). The default steps (admin → Content → How trading works) are Gio's new texts; nothing was saved there, so the shop shows them.
**Rule.** Numbered steps always use `step` (DS `Step`); never draw loose numbered rows.
**Where.** `packages/ui/components.js` + `components.css` (`Step`), `packages/content/content.js` (`STEPS`).
