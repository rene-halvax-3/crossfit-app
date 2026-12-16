-- CrossFit-App Beta – Datenbank einrichten (im selben Supabase-Projekt wie der Essensplaner)
-- Supabase: SQL Editor -> New query -> alles einfügen -> Run. Kann gefahrlos mehrmals ausgeführt werden.
-- Nutzt die vorhandene Tabelle public.members und die Funktion public.is_member() des Essensplaners.

create table if not exists public.cf_profiles (
  person     text primary key check (person in ('rene', 'nadine')),
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.cf_results (
  session_id text not null,
  part       text not null,
  person     text not null check (person in ('rene', 'nadine')),
  date       date not null,
  lift       text,
  data       jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (session_id, part, person)
);
create index if not exists cf_results_date on public.cf_results (date);
create index if not exists cf_results_lift on public.cf_results (person, lift, date);

create table if not exists public.cf_attendance (
  session_id text not null,
  person     text not null check (person in ('rene', 'nadine')),
  date       date,
  created_at timestamptz not null default now(),
  primary key (session_id, person)
);

alter table public.cf_profiles   enable row level security;
alter table public.cf_results    enable row level security;
alter table public.cf_attendance enable row level security;

-- Lesen: beide; Schreiben: nur die eigene Zeile (person passt zur eigenen E-Mail)
create or replace function public.my_person() returns text
language sql stable security definer set search_path = public as $$
  select person from public.members where lower(email) = lower(auth.jwt() ->> 'email') limit 1;
$$;

drop policy if exists "cf lesen" on public.cf_profiles;
create policy "cf lesen" on public.cf_profiles for select to authenticated using (public.is_member());
drop policy if exists "cf eigenes" on public.cf_profiles;
create policy "cf eigenes" on public.cf_profiles for all to authenticated
  using (public.is_member() and person = public.my_person()) with check (person = public.my_person());

drop policy if exists "cf lesen" on public.cf_results;
create policy "cf lesen" on public.cf_results for select to authenticated using (public.is_member());
drop policy if exists "cf eigenes" on public.cf_results;
create policy "cf eigenes" on public.cf_results for all to authenticated
  using (public.is_member() and person = public.my_person()) with check (person = public.my_person());

drop policy if exists "cf lesen" on public.cf_attendance;
create policy "cf lesen" on public.cf_attendance for select to authenticated using (public.is_member());
drop policy if exists "cf eigenes" on public.cf_attendance;
create policy "cf eigenes" on public.cf_attendance for all to authenticated
  using (public.is_member() and person = public.my_person()) with check (person = public.my_person());

grant select, insert, update, delete on public.cf_profiles, public.cf_results, public.cf_attendance to authenticated;
revoke all on public.cf_profiles, public.cf_results, public.cf_attendance from anon;
grant execute on function public.my_person() to authenticated;
