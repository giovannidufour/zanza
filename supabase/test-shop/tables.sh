# supabase/test-shop/tables.sh: which public tables the test shop snapshot leaves out (_context/test-shop.md).
# Sourced by dump.sh and restore.sh.
# PRIVATE: never copied from staging (people's emails and addresses, what Gio paid, his notes). In the test project
#   they start empty after each snapshot or reset; orders get a few fake rows (fake-orders.sql).
# KEPT: never copied and never emptied, they belong to the test project itself (its admin login, its rebuild state).
PRIVATE_TABLES="orders order_items offers back_in_stock checkout_sessions checkout_session_items listing_costs memos video_jobs media_trash listing_status_log"
KEPT_TABLES="admins site_build"
