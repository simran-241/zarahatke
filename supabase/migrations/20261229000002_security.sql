-- Supabase exposes the public schema over REST. With RLS on and no policy, its public keys can
-- read and write nothing. The API connects as the table owner, which RLS does not restrict.
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
  end loop;
end $$;
