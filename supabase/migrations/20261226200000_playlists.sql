-- 0058 playlists (Gio, 2026-12-26, decision 0285): "creami una sezione playlist in admin, dove posso aggiungere tracce,
-- riordinarle e ascoltarle. creare playlist eliminarle e rinominarle e duplicarle".
-- A playlist = a name + an ordered list of samples (the clips of the records: public.samples). Admin only: it changes
-- nothing in the shop (no rebuild, no anon access).
-- · sample_ids: the tracks in order. The same sample can be in many playlists (and twice in one). No foreign key on an
--   array: a sample that is deleted later is simply skipped by the admin.
-- · sort_order: the order of the playlists on admin → Playlists (new ones first until moved).
-- Private like play_answers (0054): no grant to anon, RLS on, only the admin reads and writes.
begin;

create table public.playlists (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(btrim(name)) between 1 and 120),
  sample_ids  uuid[] not null default '{}',
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table public.playlists enable row level security;

grant select, insert, update, delete on public.playlists to authenticated;
revoke all on public.playlists from anon;

create policy playlists_admin on public.playlists for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

commit;
