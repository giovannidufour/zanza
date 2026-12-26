-- 0059 playlist markers (Gio, 2026-12-26, decision 0286): "nella vista playlist vorrei aggiungere dei marker a lato delle
-- tracce. vorrei poter settare i marker sulla base di minuti. ad esempio aggiungere un marker a 30 minuti".
-- · playlists.marker_seconds: points in the playlist's running time, in seconds (30 min = 1800), kept sorted by the admin.
--   The admin shows each one as a line between the tracks where the playlist reaches it. Admin only, like the table.
begin;

alter table public.playlists add column marker_seconds integer[] not null default '{}';

commit;
