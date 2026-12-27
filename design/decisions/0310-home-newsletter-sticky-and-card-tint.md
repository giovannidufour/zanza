# 0310 — Home: compact newsletter sticky bottom left; collection card hover keeps its tint

**Date.** 2026-12-27 · **Status.** try · **Asked by.** Gio ("il box newsletter verde nella home vorrei lasciarlo sticky bottom left" · "e vorrei che nei box collection oltre ai trattini ristabilissi anche quel leggero cambiamento di sfondo ad hover") · **Changes.** [0306](0306-home-side-illustration-compact-newsletter.md) (sticky column), [0307](0307-collection-card-dashed-hover.md) (no tint)

**Decision.**
- The home's side column runs the height of the shelves. Illustration and mix scroll with the page; the compact newsletter sits at the end of the column and sticks to the bottom left of the window (8 from the bottom, above the player when it is open).
- `collection card` hover = dashed [4,4] border AND surface/hover background (pressed stays [2,2], no tint). An exception to 0005's "do not tint the background", asked by Gio. Figma hover variant has the fill again.

**Rule.** The home's newsletter is always in reach at the bottom left on desktop. Collection cards: dashes plus the light tint on hover.

**Open (design/open.md).** On short windows (≈ 900 px tall at 1440 wide) the sticky newsletter covers the lower part of the mix at the top of the page.
