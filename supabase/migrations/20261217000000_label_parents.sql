-- 0053 label families (Gio, 2026-12-17, decision 0238): on Discogs a label can have a parent label and sublabels
-- (Exterminator → XTerminator, Kings & Lions, Vena Recordings). The shop's label link (/sale/?label=<slug>) shows the
-- whole family: the label, its parent and every sublabel of the top label.
-- · labels.parent_id: the parent label, one level or more (a sublabel of a sublabel works). No cycles.
-- · admin_entity (label): also returns parent { id, name } and sublabels [{ id, name }].
-- · admin_save_entity (label): p.parent_id ('' or null = none). A change rebuilds the shop (the filter changes).
-- · admin_attributes: labels carry parent_id, so the admin can hide the label itself and its sublabels as parents.
-- · Deleting or merging a label: its sublabels lose the parent (on delete set null); set it again by hand.
begin;

alter table public.labels add column parent_id uuid references public.labels on delete set null;
alter table public.labels add constraint labels_parent_not_self check (parent_id is distinct from id);
create index labels_parent on public.labels (parent_id);

-- true when making p_parent the parent of p_id would close a loop (p_parent is p_id or one of its sublabels)
create or replace function public.label_parent_loops(p_id uuid, p_parent uuid) returns boolean
  language sql stable security invoker set search_path = ''
  as $$
  with recursive up(id, depth) as (
    select p_parent, 0
    union all
    select b.parent_id, up.depth + 1 from public.labels b join up on b.id = up.id
     where b.parent_id is not null and up.depth < 50
  )
  select exists (select 1 from up where id = p_id);
$$;

create or replace function public.admin_entity(p_kind text, p_id uuid) returns jsonb
  language plpgsql stable security invoker set search_path = ''
  as $$
declare v jsonb;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  perform public.check_kind(p_kind);
  if p_kind = 'artist' then
    select jsonb_build_object('id', id, 'name', name, 'slug', slug, 'discogs_id', discogs_artist_id,
           'aliases', coalesce((select jsonb_agg(x.name order by lower(x.name)) from public.artist_aliases x where x.artist_id = a.id), '[]'))
      into v from public.artists a where id = p_id;
  elsif p_kind = 'label' then
    select jsonb_build_object('id', id, 'name', name, 'slug', slug, 'discogs_id', discogs_label_id,
           'aliases', coalesce((select jsonb_agg(x.name order by lower(x.name)) from public.label_aliases x where x.label_id = b.id), '[]'),
           'parent', (select jsonb_build_object('id', p.id, 'name', p.name) from public.labels p where p.id = b.parent_id),
           'sublabels', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name) order by lower(s.name))
                                    from public.labels s where s.parent_id = b.id), '[]'))
      into v from public.labels b where id = p_id;
  elsif p_kind = 'genre' then
    select jsonb_build_object('id', id, 'name', name, 'slug', slug) into v from public.genres where id = p_id;
  else
    select jsonb_build_object('id', id, 'name', name, 'slug', slug) into v from public.tags where id = p_id;
  end if;
  if v is null then raise exception 'not found' using errcode = 'P0002'; end if;
  return v || jsonb_build_object('listing_ids', coalesce((
    select jsonb_agg(l.id order by l.created_at desc) from public.listings l
     where l.release_id in (select e.release_id from public.entity_links() e where e.kind = p_kind and e.entity_id = p_id)), '[]'));
end
$$;

create or replace function public.admin_save_entity(p_kind text, p_id uuid, p jsonb) returns uuid
  language plpgsql security invoker set search_path = ''
  as $$
declare
  v_table text := case p_kind when 'artist' then 'artists' when 'label' then 'labels' when 'genre' then 'genres' when 'tag' then 'tags' end;
  v_name text := nullif(trim(p->>'name'), '');
  v_slug text := nullif(public.slugify(p->>'slug'), '');
  v_discogs int := nullif(trim(p->>'discogs_id'), '')::int;
  v_parent uuid := nullif(trim(coalesce(p->>'parent_id', '')), '')::uuid;
  v_old_parent uuid;
  v_id uuid := p_id;
  v_taken boolean;
  v_alias text;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  perform public.check_kind(p_kind);
  if v_name is null then raise exception 'name: enter a name' using errcode = '22023'; end if;
  -- genres and tags: one per name (case-insensitive); artists and labels may share a name (two different people)
  if p_kind in ('genre', 'tag') then
    execute format('select exists (select 1 from public.%I where lower(name) = lower($1) and id is distinct from $2)', v_table)
      into v_taken using v_name, v_id;
    if v_taken then raise exception 'name: another % already has this name', p_kind using errcode = '23505'; end if;
  end if;
  if v_slug is not null then
    execute format('select exists (select 1 from public.%I where slug = $1 and id is distinct from $2)', v_table) into v_taken using v_slug, v_id;
    if v_taken then raise exception 'slug: another % already has this slug', p_kind using errcode = '23505'; end if;
  end if;
  if v_discogs is not null then
    if p_kind = 'artist' then select exists (select 1 from public.artists where discogs_artist_id = v_discogs and id is distinct from v_id) into v_taken;
    elsif p_kind = 'label' then select exists (select 1 from public.labels where discogs_label_id = v_discogs and id is distinct from v_id) into v_taken;
    end if;
    if v_taken then raise exception 'discogs_id: another % already has this Discogs ID', p_kind using errcode = '23505'; end if;
  end if;
  if p_kind = 'label' and v_parent is not null then
    if not exists (select 1 from public.labels where id = v_parent) then raise exception 'parent_id: this label no longer exists' using errcode = '23503'; end if;
    if v_id is not null and public.label_parent_loops(v_id, v_parent) then
      raise exception 'parent_id: a label cannot be the parent of itself or of its parent' using errcode = '22023';
    end if;
  end if;

  if v_id is null then
    v_slug := coalesce(v_slug, public.free_slug(v_table, v_name));
    execute format('insert into public.%I (name, slug) values ($1, $2) returning id', v_table) into v_id using v_name, v_slug;
  else
    if v_slug is null then
      execute format('select slug from public.%I where id = $1', v_table) into v_slug using v_id;
    end if;
    execute format('update public.%I set name = $1, slug = $2 where id = $3', v_table) using v_name, v_slug, v_id;
    if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  end if;

  if p_kind = 'artist' then
    update public.artists set discogs_artist_id = v_discogs where id = v_id;
    delete from public.artist_aliases where artist_id = v_id;
    for v_alias in select distinct on (lower(trim(x))) trim(x) from jsonb_array_elements_text(coalesce(p->'aliases', '[]')) x
                    where nullif(trim(x), '') is not null and lower(trim(x)) <> lower(v_name) loop
      insert into public.artist_aliases (artist_id, name) values (v_id, v_alias);
    end loop;
  elsif p_kind = 'label' then
    select parent_id into v_old_parent from public.labels where id = v_id;
    -- a caller that does not know parents (older admin) sends no parent_id: the parent stays
    if not (p ? 'parent_id') then v_parent := v_old_parent; end if;
    update public.labels set discogs_label_id = v_discogs, parent_id = v_parent where id = v_id;
    delete from public.label_aliases where label_id = v_id;
    for v_alias in select distinct on (lower(trim(x))) trim(x) from jsonb_array_elements_text(coalesce(p->'aliases', '[]')) x
                    where nullif(trim(x), '') is not null and lower(trim(x)) <> lower(v_name) loop
      insert into public.label_aliases (label_id, name) values (v_id, v_alias);
    end loop;
    if v_parent is distinct from v_old_parent then perform public.mark_site_build(); end if;
  elsif p_kind = 'genre' then
    perform public.sync_genres(array(select release_id from public.release_genres where genre_id = v_id));
    perform public.mark_site_build();
  else
    perform public.mark_site_build();
  end if;
  return v_id;
end
$$;

create or replace function public.admin_attributes() returns jsonb
  language plpgsql stable security invoker set search_path = ''
  as $$
declare v jsonb;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  with recs as (
    select e.kind, e.entity_id, count(distinct l.id) as n
      from public.entity_links() e join public.listings l on l.release_id = e.release_id
     group by e.kind, e.entity_id
  )
  select jsonb_build_object(
    'artists', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name, 'slug', a.slug, 'discogs_id', a.discogs_artist_id,
                 'aliases', coalesce((select jsonb_agg(x.name order by lower(x.name)) from public.artist_aliases x where x.artist_id = a.id), '[]'),
                 'records', coalesce((select n from recs where kind = 'artist' and entity_id = a.id), 0)) order by lower(a.name), a.name)
               from public.artists a), '[]'),
    'labels', coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'name', b.name, 'slug', b.slug, 'discogs_id', b.discogs_label_id,
                 'parent_id', b.parent_id,
                 'aliases', coalesce((select jsonb_agg(x.name order by lower(x.name)) from public.label_aliases x where x.label_id = b.id), '[]'),
                 'records', coalesce((select n from recs where kind = 'label' and entity_id = b.id), 0)) order by lower(b.name), b.name)
               from public.labels b), '[]'),
    'genres', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'slug', g.slug,
                 'records', coalesce((select n from recs where kind = 'genre' and entity_id = g.id), 0)) order by lower(g.name), g.name)
               from public.genres g), '[]'),
    'tags', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'slug', t.slug,
                 'records', coalesce((select n from recs where kind = 'tag' and entity_id = t.id), 0)) order by lower(t.name), t.name)
               from public.tags t), '[]'))
  into v;
  return v;
end
$$;

commit;
