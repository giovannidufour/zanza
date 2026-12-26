# 0291 — Playlists: markers drawn where they fall inside the track

Date: 2026-12-26 · Status: accepted · Gio, in chat

## Context
Gio wants to see when a marker fires during a track and to read the cut in the track's own height (cassette mixtape planning, 0290).

## Decision
Every marker (0286) and ghost marker (0289) sits at its share of the track: `top = time into the track ÷ the track's length (its Plays for, 0290)` of the row's height. A line crosses the whole row there (solid = marker, dashed = ghost; `border/divider-strong`), and the label (Tag + "x:xx in") sits on the line in the time column, the ghost's beside the real one. The start time stays at the top of the row.

## Rule
Row height does not change with the track length: only the position inside the row is proportional.
