create table public.cvs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  bullets jsonb not null check (jsonb_typeof(bullets) = 'array' and pg_column_size(bullets) < 200000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index cvs_user on public.cvs (user_id, updated_at desc);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  cv_id uuid references public.cvs (id) on delete set null,
  title text not null check (char_length(title) between 1 and 120),
  posting text not null check (char_length(posting) between 200 and 15000),
  bullets jsonb not null check (jsonb_typeof(bullets) = 'array' and pg_column_size(bullets) < 200000),
  rows jsonb not null check (jsonb_typeof(rows) = 'array' and pg_column_size(rows) < 200000),
  overrides jsonb not null default '{}' check (jsonb_typeof(overrides) = 'object' and pg_column_size(overrides) < 200000),
  dropped jsonb,
  created_at timestamptz not null default now()
);
create index reports_user on public.reports (user_id, created_at desc);

alter table public.cvs enable row level security;
alter table public.reports enable row level security;

-- Explicit, because projects can be set not to expose new tables to the Data API; the policies below still decide which rows.
revoke all on public.cvs, public.reports from anon;
grant select, insert, update, delete on public.cvs, public.reports to authenticated, service_role;

create policy cvs_owner on public.cvs for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy reports_owner on public.reports for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create function public.enforce_row_cap() returns trigger
language plpgsql security definer set search_path = '' as $$
declare existing int;
begin
  execute format('select count(*) from public.%I where user_id = $1', tg_table_name)
    into existing using new.user_id;
  if existing >= tg_argv[0]::int then
    raise exception 'row cap reached for %', tg_table_name using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger cvs_cap before insert on public.cvs
  for each row execute function public.enforce_row_cap('20');
create trigger reports_cap before insert on public.reports
  for each row execute function public.enforce_row_cap('200');

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;
create trigger cvs_touch before update on public.cvs
  for each row execute function public.touch_updated_at();
