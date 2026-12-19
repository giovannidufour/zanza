-- 0054 play answers (Gio, 2026-12-19, decision 0240): admin → Play asks Gio a few questions per record (which style,
-- which decade when the year is missing, which of his picks) and per pair of look-alike words (same or different),
-- to settle the shop's taxonomy before genres and tags are cleaned up. The answers are working notes: they change
-- NOTHING in the shop (no genre, tag or year is written, no rebuild); applying them is a later, separate step.
-- · game:    'shelf' | 'decade' | 'picks' | 'pairs'
-- · subject: the release id (shelf, decade, picks: genres and years live on the release, so copies answer together)
--            or the pair id of packages/taxonomy ('genre:Lovers|genre:Lovers Rock'). Plain text, no foreign key:
--            an answer about a release that is deleted later is simply never read again.
-- · answer:  shelf → {"style": "Roots"} or {"style": "none"}; decade → {"decade": "1990s"} or {"decade": "unknown"};
--            picks → {"picks": ["Riddim Pick"]}; pairs → {"same": true | false | null}
-- One row per game and subject: answering again replaces it, Undo deletes it.
-- Private like listing_costs (0048): no grant to anon, RLS on, only the admin reads and writes.

create table public.play_answers (
  game        text not null check (game in ('shelf', 'decade', 'picks', 'pairs')),
  subject     text not null,
  answer      jsonb not null,
  updated_at  timestamptz not null default now(),
  primary key (game, subject)
);

alter table public.play_answers enable row level security;

grant select, insert, update, delete on public.play_answers to authenticated;
revoke all on public.play_answers from anon;

create policy play_answers_admin on public.play_answers for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
