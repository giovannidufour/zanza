# 0331 · SEO foundation: meta, structured data, entity pages, 404, sitemap

- Status: accepted (artist / label / genre pages chosen by the coordinator for Gio, to confirm at review)
- Date: 2026-12-28
- Asked by: Gio ("Baserò tantissimo la scoperta del sito tramite SEO… vorrei che fosse impeccabile e super efficace"; "è importante che la seo funzioni anche sui sold out"; "per ora però voglio che resti ancora nascosto")
- Supersedes: PR #106 (decision 0084 there), never merged (no merge base with main)

## Context
Until now `main` gave each page only a `<title>`: no description, canonical, Open Graph, structured data, sitemap or robots.txt. Without `404.html`, Cloudflare Pages answered every unknown URL with the home and status 200 (soft 404s). Artists, labels and genres had no URL of their own, only `?artist=` / `?label=` / `?genre=` filters run by JavaScript on /sale/, so the long tail people actually search for ("<artist> vinyl", "<label> 7 inch") reached no page. The footer linked /grading/, a 404 on every page.

## Decision
One module, `apps/storefront/pages/seo.js`, used by `build.js` through `page({ path, description, robots, image, images, type, jsonLd, lastmod })`.

- **Hidden until launch.** `site.json → targets.pages.noindex: true` (unchanged) = every page `noindex` (meta + `_headers`), `robots.txt` disallows all, no sitemap. At launch Gio sets it to `false`. `siteUrl` = `https://highmuzik.com` drives canonical, `og:url`, JSON-LD and the sitemap. `noindexHosts` (pages.dev and its branch aliases, staging) answer noindex even after launch.
- **Product pages.** Title `Artist - Title (7" vinyl, Label, Year)`; a description from the record (format, label, cat. no., year, Gio's note, grading, price or "Sold out", samples); Open Graph with the cover; JSON-LD `Product` (sku, label as brand, artists / cat. no. / year / country / grading / genres as properties) with an `Offer` (price, EUR, `UsedCondition`, `InStock` / `SoldOut`) only when the copy has a price, plus `BreadcrumbList` = the visible breadcrumbs.
- **Sold records stay indexed.** Same page, same title, still in the sitemap; only the Offer says `SoldOut`. People reach the shop through sold records too (Gio): the page keeps samples, photos and More for sale.
- **Artist, label and genre pages.** `/artists/<slug>/`, `/labels/<slug>/` (the whole label family, 0238), `/genres/<slug>/` (with the genres inside, 0282): the collection PLP (chip + hidden h1), every record of the shop with that entity, sold last. The links of the PDP and the cards (artist, label, genre tags, the genre breadcrumb) open them; the `?artist=` / `?label=` / `?genre=` filters keep working. **Indexable from 2 records** (sold included, Test import excluded): a one-record page would nearly duplicate the product page, so it exists (the link works) but is `noindex,follow` and out of the sitemap, and becomes indexable by itself when a second record arrives. No record = no page = 404.
- **Not indexed:** search, bag, checkout, account, offer pages, newsletter confirm, wantlist, shelves preview (temporary), /catalog/ (= /sale/ + /trade/), Test import records (0265), an empty section or collection. They say `noindex,follow`; `robots.txt` does not block them (a blocked page's noindex can't be read).
- **Filtered and paginated lists** (`?genre=`, `?page=`, sort) carry the canonical of the clean PLP; every card link is already in the HTML of page 1, so crawlers find all records.
- **Sitemap** with the product photos as `image:image` (covers and labels in image search) and `lastmod` from `published_at`.
- **404.html**, legal layout: title, one line, Browse all records.
- **/grading/** written (content/legal/grading.md, admin → Content → Grading): how Gio grades, side by side, on his own scale (Q8: M … F with − / + steps, not Goldmine or Discogs); the cover on the same scale, original or generic sleeve. A draft in Gio's voice for him to correct.
- **One stylesheet** (`css/site.css`) in place of eleven render-blocking links: faster first paint.
- Section titles say what people search ("Reggae and dancehall records for sale"); the visible headings don't change.

## Rule
Every shop page goes through `writePage` with its path; what search engines read comes from `pages/seo.js` only. Nothing becomes indexable while `noindex` is true. A sold record keeps its page and its ranking.

**Update 2026-12-31 ([0363](0363-genre-tags-open-the-filter.md)).** Genre tags on cards and on the PDP open `/sale/?genre=` again, so the other genres stay in the filter; the genre page is reached from the PDP breadcrumb and the sitemap.
