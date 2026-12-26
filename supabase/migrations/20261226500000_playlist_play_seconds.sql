-- 0061 playlist track overrides (Gio, 2026-12-26, decision 0290): "vorrei poter fare un override delle tracce in termini di
-- tempo ... anche se una traccia dura x io la faro andare per y. Sto progettando un mixtape su cassetta".
-- · playlists.play_seconds: { "<sample id>": seconds } = how long that clip plays in this playlist, instead of its file
--   length. Used for the total, the start times and the markers (0286, 0289). Admin only, like the table.
begin;

alter table public.playlists add column play_seconds jsonb not null default '{}'
  check (jsonb_typeof(play_seconds) = 'object');

commit;
