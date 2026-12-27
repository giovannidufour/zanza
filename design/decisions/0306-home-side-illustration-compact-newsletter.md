# 0306 — Home side column: decorative illustration, mix, compact newsletter (a try)

**Date.** 2026-12-27 · **Status.** try · **Asked by.** Gio ("e sotto forse un box newsletter. me lo disegni in figma?" · "prova ad usare questo come newsletter. è una prova. guarda che ci sono anche degli override del campo input, poi decideremo cosa fare" · "aggiungi anche questo elemento puramente decorativo" · "e poi merge") · **Extends.** [0305](0305-home-mix-column.md)

**Decision.**
- Desktop side column (one tile column, sticky), top to bottom, gap 16: the illustration of Figma `zanza logo` (decorative, `alt=""`, square, fills the column), the SoundCloud mix, the newsletter.
- The newsletter there is Figma `home newsletter compact`: a solid 1px border/divider/strong box on surface/base, padding 16, gap 8, title "Newsletter", the email field over a primary Subscribe that fills the width, the note under it. In code: `HomeNewsletter compact` + `FooterNewsletter layout="stacked"`.
- The dashed newsletter between the shelves stays on mobile only (the side column is not shown on phones).
- The illustration is the Figma image (186 x 180) with its white cut out (black on transparent), so the page shows through as with Figma's multiply; drawn `pixelated`.

**Rule.** With the mix column on, the home has one newsletter per device: the compact box in the side on desktop, the dashed box between the shelves on mobile.

**Open (design/open.md).** The field on surface/base is an instance override in Figma (Gio decides later). The illustration source is 186 px: soft at 2x on wide screens. The side column (~800 px tall at 1440 wide) is taller than short laptop screens, so its bottom can stay out of view while sticky. The ZANZA logo is the platform mark (0185): using it on the shop is Gio's try.
