# 0323 — Home mobile: the green compact newsletter

**Date.** 2026-12-27 · **Status.** accepted · **Asked by.** Gio ("anche mobile, vorrei usare questa come blocco newsletter. per ora usa lo stesso posizionamento dell'attuale live. aggiorna figma e sito. merge") · **Changes.** [0306](0306-home-side-illustration-compact-newsletter.md) (the dashed box stayed for mobile)

**Decision.** On mobile the home newsletter between the New in and Recent shelves is the compact green box (Figma `home newsletter compact` placement=inline: `HomeNewsletter compact` + `FooterNewsletter layout="stacked"`), full width, same place as before. Figma Home - mobile: the instance replaced (2847:5550). When there is no mix column (homeMix empty) the dashed box of 0120 is still used.

**Rule.** The home has one newsletter style: the green compact box, on desktop (side column) and mobile (between the shelves).

**Where.** `apps/storefront/pages/home.js`.
