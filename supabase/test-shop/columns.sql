-- supabase/test-shop/columns.sql: every column of schema public, one line each, to compare staging and test
select table_name || '.' || column_name || ' ' || data_type
  from information_schema.columns where table_schema = 'public' order by 1;
