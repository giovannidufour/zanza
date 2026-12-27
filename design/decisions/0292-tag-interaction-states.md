# 0292 — A tag that is a link has hover, pressed and focus, from tag/* variables

**Date.** 2026-12-27 · **Status.** accepted · **Asked by.** Gio ("creami su figma gli stati interattivi dei tags, hover etc, ovviamente attraverso variables")

**Context.** Since 0028 tags on cards, PDP, home links and the shelves preview link to a filtered PLP, but Figma `tag item` had no states and the code showed only the browser focus ring (open.md "Tag as a link").

**Rule.** `tag item` has a variant property `state` = default | hover | pressed | focus (× `size` × `kind`, 32 variants). The kind colour stays the first fill; the state is a **second fill on top**, bound to component-tier variables in the `color` collection, so one value works for genre (support-1) and tag (support-2) and for any future kind:
- `tag/overlay/default` → black-a0 · `tag/overlay/hover` → black-a8 · `tag/overlay/pressed` → black-a16 (same in every mode)
- `tag/border/focus` → text/strong: 2px stroke inside, not counted in layout (the tag does not grow). Same anatomy as `entity chip` focus.

Code: `background-color` = kind, `background-image` = the overlay layer; hover only under `@media (hover: hover)` (0043), pressed = `:active`, focus = `:focus-visible` with `outline-offset: -2px`; `data-state` forces a state for docs (0009). A non-link tag never shows a state.

**Why an overlay and not one colour per kind × state.** Six new primitives (darker greens) would be invented values that drift every time `_config` support colours change (palette tests, 0213); a black alpha over the kind follows them. black-a4 (the `action/floating` hover) barely shows on the saturated greens, hence a8 / a16.

**Accessibility.** Text stays `text-strong` on the darker tag: black on support-1 + 16% black ≈ 9:1. Focus ring black on green ≥ 3:1 against the tag (WCAG 1.4.11). Small tags (18–28 px tall) are below the 24 px target only for extra-small: unchanged by this decision, as before.

**Where.** Figma page `tags` → `tag item` (34:1534), variables `tag/overlay/*`, `tag/border/focus`. `packages/ui/tokens.json` (`tag-overlay-*`, `tag-border-focus`), `components.css` (`.hm-tag`), `components.js` + `components.d.ts` (`Tag` `state`).
