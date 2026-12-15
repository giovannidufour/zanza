-- 0050 collection records (Gio, 2026-12-15, decision 0220): admin → Personal collection. Records Gio keeps (e.g. 10"
-- acetates that do not go in the Scanner) photographed from the phone with the same pipeline as Create bargain
-- (packages/crate-photo), for his archive only: no listing, no SKU, never sold, never read by the shop.
-- Private like listing_costs (0048): no grant to anon, RLS on, only the admin (public.is_admin()) reads and writes.
-- Photos live in R2 under originals/<uuid>.webp (random, unguessable keys, as listings.original_keys, 0045):
-- label_keys = the Label crops (side A, then B), full_keys = the Full crops (same order).
-- Keys removed or a record deleted → media_trash (purge-media deletes them after 7 days if nothing references them).

create table public.collection_records (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  format      text not null default '7"' check (format in ('7"', '10"', '12"')),
  artist      text not null default '',
  title       text not null default '',
  label       text not null default '',
  cat_no      text not null default '',
  year        text not null default '',
  notes       text not null default '',
  label_keys  text[] not null default '{}',
  full_keys   text[] not null default '{}'
);
create index collection_records_created on public.collection_records (created_at desc);

alter table public.collection_records enable row level security;
grant select, insert, update, delete on public.collection_records to authenticated;
revoke all on public.collection_records from anon;
create policy collection_records_admin on public.collection_records for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create function public.collection_records_touch() returns trigger
  language plpgsql set search_path = ''
  as $$ begin new.updated_at := now(); return new; end $$;
create trigger collection_records_touch before update on public.collection_records
  for each row execute function public.collection_records_touch();

-- photos removed from a record, or the record deleted: candidates for the trash
create function public.trash_removed_collection_photos() returns trigger
  language plpgsql security definer set search_path = ''
  as $$
begin
  if tg_op = 'DELETE' then
    perform public.trash_media(old.label_keys || old.full_keys);
  else
    perform public.trash_media(array(select unnest(old.label_keys || old.full_keys) except select unnest(new.label_keys || new.full_keys)));
  end if;
  return null;
end
$$;
create trigger collection_records_trash after update of label_keys, full_keys or delete on public.collection_records
  for each row execute function public.trash_removed_collection_photos();
revoke execute on function public.trash_removed_collection_photos() from public, anon, authenticated;

-- purge: a key still used by a collection record stays (same function as 0045, one more reference)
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
      or exists (select 1 from public.samples s where s.audio_key = t.key)
      or exists (select 1 from public.collection_records c where t.key = any (c.label_keys) or t.key = any (c.full_keys));
  select coalesce(array_agg(key), '{}') into v_keys from (
    select key from public.media_trash where trashed_at < now() - interval '7 days' order by trashed_at limit p_limit) k;
  return v_keys;
end
$$;
