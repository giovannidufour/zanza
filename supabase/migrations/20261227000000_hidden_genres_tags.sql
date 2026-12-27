-- 0062 · Genres and tags can be hidden in the shop (decision 0297).
-- · genres.hidden, tags.hidden: false = shown as today. A hidden genre / tag stays on its records and in the admin
--   (collections can still use it); the shop build leaves it out of filters, cards, record pages and the home.
-- · No function changes: the admin writes the column through the existing admin policies, then mark_site_build().
begin;

alter table public.genres add column if not exists hidden boolean not null default false;
alter table public.tags   add column if not exists hidden boolean not null default false;

commit;
