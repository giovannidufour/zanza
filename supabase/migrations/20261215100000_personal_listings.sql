-- 0051 personal listings (Gio, 2026-12-15, decision 0221): the Personal collection becomes listings of their own
-- section 'personal', so a record Gio keeps is a full object like a shop copy: Discogs match, release, tracks
-- (release_lines), samples with the shop's audio treatment, photos, the Scanner (it reads every draft) and the
-- admin's bulk actions. It replaces the separate table of 0050 (collection_records), whose rows move here.
-- · section 'personal': never public. A personal copy is always a draft (or archived): the publish paths
--   (admin_save_listing, admin_set_status, admin_bulk_status) all stop on the check below, and the shop's policy
--   (listings_read: status <> 'draft') never shows a draft. Drafts do not ask for a shop rebuild (0013).
-- · "Move to Bargain crate" (admin bulk action) = section 'sale' + bargain, still a draft.
-- · collection_records rows → listings: one release (format, label, cat no, year) + line 1 (artist, title), the Label
--   photos in photo_keys (as Take photos does), the Full photos in original_keys (applied 2026-12-15 in two steps:
--   all in original_keys first, Labels moved to photo_keys right after; same result). The table, its triggers and its purge reference go;
--   admin_media_to_purge goes back to the 0045 version. Dropping a table fires no row triggers: no photo is trashed.

alter table public.listings drop constraint if exists listings_section_check;
alter table public.listings add constraint listings_section_check check (section in ('sale', 'trade', 'personal'));
alter table public.listings add constraint personal_never_public check (section <> 'personal' or status in ('draft', 'archived'));
alter table public.listings add constraint bargain_only_for_sale check (not bargain or section = 'sale');

do $$
declare
  c record;
  v_release uuid;
  v_name text;
  v_base text;
  v_slug text;
  v_n int;
begin
  for c in select * from public.collection_records order by created_at loop
    insert into public.releases (label, cat_no, year, year_precision, format, macro_genre)
    values (nullif(trim(c.label), ''), nullif(trim(c.cat_no), ''),
            case when trim(c.year) ~ '^\d{4}$' then trim(c.year)::smallint end, 'year', c.format, '{}')
    returning id into v_release;
    insert into public.release_lines (release_id, position, artist, title)
    values (v_release, 1, nullif(trim(c.artist), ''), coalesce(nullif(trim(c.title), ''), 'Untitled record'));
    v_name := concat_ws(' - ', nullif(trim(c.artist), ''), coalesce(nullif(trim(c.title), ''), 'Untitled record'));
    v_base := coalesce(nullif(public.slugify(v_name), ''), 'record');
    v_slug := v_base;
    v_n := 1;
    while exists (select 1 from public.listings where slug = v_slug) loop
      v_n := v_n + 1;
      v_slug := v_base || '-' || v_n;
    end loop;
    insert into public.listings (slug, release_id, section, status, price_mode, sleeve_type, notes, photo_keys, original_keys, created_at)
    values (v_slug, v_release, 'personal', 'draft', 'fixed', 'original', nullif(trim(c.notes), ''),
            c.label_keys, c.full_keys, c.created_at);
  end loop;
end
$$;

drop table public.collection_records;   -- its triggers go with it
drop function public.collection_records_touch();
drop function public.trash_removed_collection_photos();

create or replace function public.admin_media_to_purge(p_limit int default 100) returns text[]
  language plpgsql security invoker set search_path = ''
  as $$
declare
  v_keys text[];
begin
  if not public.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  delete from public.media_trash t
   where exists (select 1 from public.listings l where t.key = any (l.photo_keys) or t.key = any (l.original_keys))
      or exists (select 1 from public.samples s where s.audio_key = t.key);
  select coalesce(array_agg(key), '{}') into v_keys from (
    select key from public.media_trash where trashed_at < now() - interval '7 days' order by trashed_at limit p_limit) k;
  return v_keys;
end
$$;
