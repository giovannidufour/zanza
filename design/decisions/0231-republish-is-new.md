# 0231 — A republished record is new again

**Date.** 2026-12-16 · **Status.** accepted · **Asked by.** Gio ("se faccio unpublish di un disco live e poi faccio di nuovo publish, lui vada in prima posizione").

**Rule.** Publishing a draft, including a record that was live, unpublished and published again, makes it a new arrival everywhere: first in the shop order (`sort_order` on top, as 0129) **and** `published_at` = the moment of this publication. So the home shelves (This week, Recent, newest published first, 0120) put it first too.

**Why.** 0129 already moved the copy on top of `sort_order`, but `published_at` kept the first publication, so on the home the record went back to its old place (or out of This week).

**Side effect.** Dashboard "days to sell" and "listed in period" count from the last publication.

**Where.** Migration 0052 (`listing_on_top` trigger).
