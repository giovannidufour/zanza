# 0307 — Collection card: hover and pressed are the dashed border, as every outlined control

**Date.** 2026-12-27 · **Status.** accepted · **Asked by.** Gio ("vorrei che i box collections in home si comportassero anch'essi come gli altri stati di hover con i trattini") · **Changes.** [0174](0174-curated-collections.md) (hover = surface/hover)

**Decision.** `collection card` follows [0005](0005-border-pattern-carries-state.md): border solid (default), dashed [4,4] (hover), dashed [2,2] (pressed), no background tint. Same mechanism as Button secondary and Tab (four 1px gradients, `--hm-dash-on/off`, 150 ms placeholder, off with reduced motion). Figma `collection card`: hover without fill, dash [4,4]; new variant `state=pressed`, dash [2,2].

**Rule.** The collection cards are outlined controls: the border pattern carries their state.

**Where.** `packages/ui/components.css` (`.hm-collection-card`), `components.d.ts` (`CollectionCard state`), Figma page Home → `collection card`.
