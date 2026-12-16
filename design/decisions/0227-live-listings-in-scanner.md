# 0227 — Scanner Shop shows live listings too

**Date.** 2026-12-16 · **Status.** accepted · **Asked by.** Gio ("vorrei… che siano visibili i listings live, in modo tale che io possa eventualmente aggiungere immagini o clip anche se live").

**Rule.** The Scanner's Shop list shows drafts **and** live listings (available, reserved). Drafts come first. The kicker says the status: `SKU … · Draft`, `· Live` or `· Reserved`. Sold, archived and deleted listings stay out.

**Push on a live listing.** Same as a draft: photos and clips are attached to the listing. When only clips change, the listing row is touched so the shop rebuilds (samples have no rebuild trigger).

**Not on live listings.** "Move to Archive" (0224) is hidden: a live record must be unpublished in the admin first.

**Where.** Edge Functions `scan-targets` (search and id lookup on draft/available/reserved, `status` in the summary) and `scanner-push` (accepts the same statuses). `apps/scanner/Sources/` → `Backend.swift` (`DraftSummary.status`), `AdminPanel.swift`, `ContentView.swift`, `Pricing.swift`. Needs both functions deployed on store-staging.
