# 0232 — Home shelves follow the Live order: "New in" (12) + Recent

**Date.** 2026-12-16 · **Status.** accepted · **Asked by.** Gio ("modificando l'ordine dei live listings si modificasse anche l'ordine in home page … si chiami \"new in\" … fai 12 nell'ordine della lista live di admin").

**Rule.** The home shelves show the sale records in Gio's order of admin → Listings → Live (`sort_order`, 0129), not by publication date. First shelf **New in** = the first 12; then the newsletter box; then **Recent** = the next 12. Dragging a live listing in the admin reorders the home after the rebuild.

**Replaces.** "This week (n)" (published in the last 7 days, max 6; 0120) and 0129's "home shelves stay by date". The newsletter box is always between the two shelves.

**Where.** `apps/storefront/pages/home.js`; Figma Home screens, shelf title.
