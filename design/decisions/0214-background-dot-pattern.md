# 0214 — Shop background: irregular 1 px dot pattern

`2026-12-07` · accepted (Gio) · Figma: Home → section `dot pattern exploration`, component `dot pattern` (avg spacing=48), variable `color/pattern/dot`

**Context.** Gio wanted a background pattern: sparse 1 px black dots, far apart, on a transparent ground (the site colour shows through). A first grid version was rejected ("non a griglia ma disordinati in modo irregolare"). Of the irregular options (~24, ~32, ~48 px average spacing, and ~32 px with the content blocks masked) Gio picked **C: ~48 px, everywhere**.
**Decision.**
- Figma: component set `dot pattern`, a 960×960 seamless tile of 1×1 px dots scattered at random (seeded, minimum distance 0.55 × average spacing, wrapping at the edges so tiles join without seams); variants `avg spacing` = 16 / 24 / 32 / 48. Dot fill = new variable `pattern/dot` (black in frontend and backend, white in frontend-dark).
- Code: token `pattern-dot`; the 48 variant exported as `apps/storefront/public/dot-pattern.svg` (400 dots) and used as a CSS mask on `.hm-page::before` (colour = `--pattern-dot`), above the page surface and below the content. It scrolls with the page. Not on the coming-soon page.
- Dots also pass under text and inside transparent buttons (option C, chosen knowingly). Header, footer and any block with its own fill cover them, as in Figma.
- Contrast: 1 px dots don't change the ground colour; `text/moderate` stays 4.55:1 (0213).
**Rule.** The pattern lives only in `dot-pattern.svg` (geometry, exported from Figma) + `pattern-dot` (colour). A new density = re-export the Figma variant, never draw dots in CSS.
**Where.** `apps/storefront/base.css`, `apps/storefront/public/dot-pattern.svg`, `packages/ui/tokens.json`.
