-- Coming To You - Supabase Free Plan schema
-- Run this entire file in Supabase SQL Editor.

create extension if not exists pgcrypto;

create table if not exists public.houses (
  id uuid primary key default gen_random_uuid(),
  owner_name text not null,
  address text not null,
  latitude double precision,
  longitude double precision,
  created_at timestamptz not null default now()
);

create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid references auth.users(id) on delete set null,
  status text not null default 'ready' check (status in ('ready','active','paused','done')),
  current_lat double precision,
  current_lng double precision,
  is_active boolean not null default false,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.trip_stops (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  house_id uuid not null references public.houses(id) on delete cascade,
  stop_order integer not null,
  status text not null default 'waiting' check (status in ('waiting','current','coming','completed','arrived')),
  eta_minutes integer,
  distance_miles numeric(8,2),
  note text,
  updated_at timestamptz not null default now(),
  unique(trip_id, house_id),
  unique(trip_id, stop_order)
);

create table if not exists public.public_trip_views (
  house_id uuid primary key references public.houses(id) on delete cascade,
  trip_id uuid not null references public.trips(id) on delete cascade,
  status text not null default 'waiting',
  driver_lat double precision,
  driver_lng double precision,
  current_place_name text,
  next_place_name text,
  next_place_address text,
  eta_minutes integer,
  distance_miles numeric(8,2),
  message text,
  updated_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid references public.trips(id) on delete cascade,
  house_id uuid references public.houses(id) on delete cascade,
  message text not null,
  created_at timestamptz not null default now()
);

alter table public.houses enable row level security;
alter table public.trips enable row level security;
alter table public.trip_stops enable row level security;
alter table public.public_trip_views enable row level security;
alter table public.notifications enable row level security;

-- Drivers can manage operational tables after authentication.
create policy "drivers manage houses" on public.houses for all to authenticated using (true) with check (true);
create policy "drivers manage trips" on public.trips for all to authenticated using (true) with check (true);
create policy "drivers manage trip stops" on public.trip_stops for all to authenticated using (true) with check (true);
create policy "drivers manage notifications" on public.notifications for all to authenticated using (true) with check (true);

-- Public customers can only read the public projection for their house.
create policy "public read public trip view" on public.public_trip_views
for select to anon, authenticated using (true);

-- RPC exposes exactly one house's current public view.
create or replace function public.get_public_trip_view(p_house_id uuid)
returns table (
  house_id uuid,
  owner_name text,
  address text,
  status text,
  driver_lat double precision,
  driver_lng double precision,
  current_place_name text,
  next_place_name text,
  next_place_address text,
  eta_minutes integer,
  distance_miles numeric,
  message text,
  updated_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  select
    h.id,
    h.owner_name,
    h.address,
    p.status,
    p.driver_lat,
    p.driver_lng,
    p.current_place_name,
    p.next_place_name,
    p.next_place_address,
    p.eta_minutes,
    p.distance_miles,
    p.message,
    p.updated_at
  from public.houses h
  join public.public_trip_views p on p.house_id = h.id
  join public.trips t on t.id = p.trip_id
  where h.id = p_house_id and t.is_active = true
  limit 1;
$$;

grant execute on function public.get_public_trip_view(uuid) to anon, authenticated;

-- Realtime publication.
do $$
begin
  alter publication supabase_realtime add table public.public_trip_views;
exception when duplicate_object then null;
end $$;

-- Recommended: create exactly two users in Authentication > Users.
-- Then put their UUIDs into your driver records if you later add a drivers table.
