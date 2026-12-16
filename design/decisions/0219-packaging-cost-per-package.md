# 0219 — Shipping: a packaging cost per package, inside the shipping amount

`2026-12-09` · accepted (Gio: "Per mailer, dentro la spedizione") · Figma: BACKEND → `Shipping` → packaging table, column `cost` (2701:820 header, 2701:821 / 2701:832 fields), check example 2201:8650, note 2201:8651

**Context.** Gio buys the mailers he ships in and wants buyers to pay them back on top of the carrier's rate. A 7" mailer and an LP mailer don't cost the same, and an order split into two parcels uses two mailers.
**Decision.**
- Each package on the admin page Shipping gets a **Packaging cost** (€, empty = free), stored as `cost_cents` on the package in `shipping_settings.config` (JSON: no migration).
- `packages/shipping/shipping.js` adds the package's cost to the rate of **every parcel**; each parcel reports `packaging_cents` and `price_cents` (rate + packaging), the estimate's `price_cents` is their sum.
- The buyer sees **one shipping amount** (bag and Stripe), no separate "Packaging" line: a line of its own reads as a surcharge and Stripe would need a fake product for it. The admin's "Check an order" shows the split.
- Picking the cheapest packing already counts the packaging cost (one parcel in a dearer mailer can beat two cheap ones).
**Rule.** Packaging is a per-package cost added to each parcel's shipping price by the shared shipping function; it is never shown to the buyer as its own line.
**Where.** `packages/shipping/shipping.js` (+ copies in `supabase/functions/create-checkout` and `offer`: redeploy both before entering a cost) · `apps/admin/admin.js` (Shipping → Packaging).
