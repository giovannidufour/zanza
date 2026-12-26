-- 0060 playlist placeholders (Gio, 2026-12-26, decision 0287): "nelle playlist dammi la possibilità di mettere dei placeholder".
-- A placeholder = an empty slot in the playlist (a track still to find), with a name and a length that counts in the
-- total and for the markers (0286).
-- · playlists.placeholders: { "<uuid>": { "title": text, "seconds": integer | null } }. The uuid also stands in
--   sample_ids at the slot's place, so order, drag and duplicate need nothing else. Admin only, like the table.
begin;

alter table public.playlists add column placeholders jsonb not null default '{}'
  check (jsonb_typeof(placeholders) = 'object');

commit;
