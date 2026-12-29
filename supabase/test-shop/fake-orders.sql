-- supabase/test-shop/fake-orders.sql: a few fake orders for the test shop (_context/test-shop.md), so the admin and
-- the order emails have something to show. One per record already sold in the snapshot (at most 3): no available record
-- changes. Addresses and emails are made up (example.com never receives mail).
with sold as (
  select id, price_cents, row_number() over (order by sold_at desc nulls last, id) as n
    from public.listings where status = 'sold' and price_cents is not null limit 3
), made as (
  insert into public.orders (stripe_session_id, email, customer_name, shipping_address, shipping_country, shipping_cents,
                             subtotal_cents, total_cents, currency, status, created_at)
  select 'test_fake_' || n, 'buyer' || n || '@example.com', (array['Ada Test', 'Bo Test', 'Cy Test'])[n],
         jsonb_build_object('name', (array['Ada Test', 'Bo Test', 'Cy Test'])[n], 'line1', 'Teststrasse ' || n,
                            'postal_code', '10999', 'city', 'Berlin', 'country', 'DE'),
         'DE', 500, price_cents, price_cents + 500, 'EUR', (array['paid', 'shipped', 'paid'])[n], now() - n * interval '1 day'
    from sold
  returning id, stripe_session_id
)
insert into public.order_items (order_id, listing_id, price_cents)
select made.id, sold.id, sold.price_cents from made join sold on made.stripe_session_id = 'test_fake_' || sold.n;
