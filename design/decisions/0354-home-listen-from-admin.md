# 0354 — Home: Listen, SoundCloud links from admin, our card until Play

**Date.** 2026-12-29 · **Status.** accepted · **Asked by.** Gio ("vorrei che il contenuto di quella sezione possa essere configurabile tramite admin… aggiungere 1 o più link di embed" · "spiegami se basta che aggiunga un URL" · "su mobile… mettimelo sotto view all for sale… fa merge quando hai finito") · **Changes.** [0305](0305-home-mix-column.md) (where the link lives, the iframe on load, mobile)

**Decision.**
- Admin → Content → Home has a **Listen** list (Figma page Content → `Content - desktop, Home`): one row per SoundCloud link, a Show checkbox (untick = hidden, not deleted), Remove, Add link. Gio pastes the page address (track or playlist, or the app's on.soundcloud.com share link), never the embed code: Save refuses an embed code or a non-SoundCloud address. At most 3 ticked, in list order. Stored in site_texts `short.home` → `listen` = `[{ url, on }]` (no migration). The first link is the mix of 0305.
- The shop shows one **ListenCard** per link (Figma `listen card`, DS `ListenCard`): our card (account name, title, Play, "Play loads SoundCloud's player.") until Play; Play swaps in SoundCloud's classic player (166 high, auto_play) at the same height and pauses the site player. Before Play the visitor's browser asks SoundCloud nothing, so no SoundCloud cookies. Title and account come from SoundCloud's oEmbed at build (`apps/storefront/data/listen.js`); without it, from the address.
- Desktop: the side column (illustration pinned, Listen, compact newsletter) is always there; no link = illustration and newsletter only. Mobile: Listen last, under View all for sale.
- Privacy names SoundCloud (loads on Play, Art. 6(1)(a)).

**Rule.** Embeds on the shop are click-to-load: our card first, the third party's iframe only on the visitor's press; Gio gives a page address, the build makes the player.

**Where.** `packages/content/content.js` (field `listen`, `isSoundCloudUrl`, `listenShown`), `apps/admin/admin.js` (ContentField `soundcloud`, PasswordColumn), `apps/storefront/data/listen.js`, `pages/home.js`, `home.css`, `scripts/site.js`, `packages/ui` ListenCard, `content/legal/privacy.md`. site.json `homeMix` removed.
