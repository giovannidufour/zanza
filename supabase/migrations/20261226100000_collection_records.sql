-- 0057 single records in a collection (Gio, 2026-12-26, decision 0283): "nelle collection vorrei poter anche associare
-- dischi individuali". Besides the rules (years / genres / tags), a collection can list releases added by hand.
-- · collections.release_ids: the releases added by hand. A record is in the collection when it matches the rules
--   OR is in this list. A release that is deleted simply stops matching (no foreign key on an array).
-- · collections_has_rule: a collection needs at least one rule or one record.
-- The shop build reads the column with select=* (no change there); a write already rebuilds the shop (0038 trigger).
begin;

alter table public.collections add column release_ids uuid[] not null default '{}';
alter table public.collections drop constraint collections_has_rule;
alter table public.collections add constraint collections_has_rule
  check (cardinality(years) + cardinality(genre_ids) + cardinality(tag_ids) + cardinality(release_ids) > 0);

commit;
