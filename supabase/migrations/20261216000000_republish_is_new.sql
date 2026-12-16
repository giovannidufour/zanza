-- 0052 republish is new (Gio, 2026-12-16, decision 0231): a live record that is unpublished and published again is a
-- new arrival everywhere, not only in the shop lists. 0029 already put it back on top of sort_order (admin Listings,
-- /sale/ and the other PLPs), but published_at kept the first publication (coalesce in admin_save_listing and
-- admin_bulk_status), so the home shelves (This week, Recent: newest published first, decision 0120) showed it in its
-- old place, or not at all in This week.
-- · draft → live (available, reserved, sold, traded): sort_order on top (as 0029) and published_at = now()
-- · the dashboard's "days to sell" and "listed" (0167) then count from the last publication: the record was off the shop
-- · a BEFORE trigger runs after the SET list, so its published_at wins over coalesce(published_at, now())
begin;

create or replace function public.listing_on_top() returns trigger
  language plpgsql security definer set search_path = ''
  as $$
begin
  if tg_op = 'INSERT' then
    if new.sort_order is null then
      new.sort_order := coalesce((select min(sort_order) from public.listings), 1) - 1;
    end if;
  elsif old.status = 'draft' and new.status <> 'draft' and new.status <> 'archived' then
    new.sort_order := coalesce((select min(sort_order) from public.listings where id <> new.id), 1) - 1;
    new.published_at := now();
  end if;
  return new;
end
$$;
revoke execute on function public.listing_on_top() from public, anon, authenticated;

commit;
