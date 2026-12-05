-- Shared board for Finders Givers. Run once in the Supabase SQL editor.
-- One table, one row per record (item, thread or user). No contact details are stored.
create table if not exists lf_records (
  id text primary key,
  kind text not null check (kind in ('items', 'threads', 'users')),
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create or replace function lf_touch() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

drop trigger if exists lf_touch_trg on lf_records;
create trigger lf_touch_trg before insert or update on lf_records
  for each row execute function lf_touch();

create index if not exists lf_records_updated on lf_records (updated_at);

-- Demo access: anyone with the public (anon) key can read and write this one table.
alter table lf_records enable row level security;
drop policy if exists lf_open on lf_records;
create policy lf_open on lf_records for all to anon using (true) with check (true);
