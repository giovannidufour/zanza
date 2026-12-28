# 0335 — Listings → Live: "Show sold out"

`2026-12-28` · accepted (Gio: "in admin nei listings live mettimi una spunta tipo show sold outs", "così posso continuare ad ordinare i listings") · Figma: BACKEND → Listings → `listings filter` (2412:1671), boolean `option` (checkbox `show sold out`, on in the component, off in the Drafts filters frame)

**Context.** Since 0334 sold records stay mixed in the shop's lists, in the admin order. Live showed only available + reserved, so Gio could not see where the sold ones sit or move them.
**Decision.** On Live a Checkbox "Show sold out" between the tabs and the search (mobile: under the search). Ticked, Live lists the sold copies too, in their place in the one global order (0129), and drag works as usual. Traded copies stay out (not in sale lists). The Live count stays available + reserved. Off by default; the choice is remembered in the browser (localStorage `hm-listings-show-sold`).
**Rule.** `ListingsFilter` takes one optional `option` (a Checkbox); only Live uses it.
**Where.** `packages/ui` (`ListingsFilter` option, css, d.ts), `apps/admin/admin.js` (`Listings`: showSold, withSold).
