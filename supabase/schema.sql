-- =============================================================================
-- YatraManager — Supabase / PostgreSQL Schema (5,000+ Pilgrims Scale)
-- Security rules followed:
--   • RLS enabled on every table in `public`
--   • Role checks use `auth.jwt() -> 'app_metadata' ->> 'role'` (NEVER user_metadata)
--   • Policies use `TO authenticated` (NEVER deprecated auth.role())
--   • UPDATE policies include both USING and WITH CHECK + matching SELECT policy
--   • Views use WITH (security_invoker = true)
--   • Functions use SECURITY INVOKER so RLS always applies
--   • `anon` has no table grants (pilgrim PII is protected)
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- Helper: read verified role from JWT app_metadata (admin | coordinator | accounts)
-- NOTE: Assign roles via Supabase Dashboard / Admin API using raw_app_meta_data:
--   UPDATE auth.users
--   SET raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
--   WHERE email = 'admin@example.com';
-- -----------------------------------------------------------------------------
create or replace function public.current_app_role()
returns text
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(
    (select auth.jwt() -> 'app_metadata' ->> 'role'),
    'viewer'
  );
$$;

-- Updated_at trigger helper
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 1. Profiles (mirror of user display info; role authorization uses app_metadata)
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  phone text,
  display_role text not null default 'coordinator'
    check (display_role in ('admin', 'coordinator', 'accounts', 'viewer')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 2. Trips / Yatras
-- -----------------------------------------------------------------------------
create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  destination text not null,
  start_date date not null,
  end_date date not null,
  default_fee_per_person numeric(12,2) not null default 0 check (default_fee_per_person >= 0),
  currency text not null default 'INR',
  status text not null default 'active' check (status in ('draft', 'active', 'completed')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 3. Groups (each registered under one Group Head)
-- -----------------------------------------------------------------------------
create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  group_code text not null,
  title text not null default '',
  head_name text not null,
  head_phone text not null,
  village_city text not null default '',
  expected_count integer not null default 1 check (expected_count >= 1),
  fee_per_person_override numeric(12,2) check (fee_per_person_override >= 0),
  preferred_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (trip_id, group_code)
);

-- -----------------------------------------------------------------------------
-- 4. Buses / Sleeper Coaches
-- -----------------------------------------------------------------------------
create table if not exists public.buses (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  bus_number text not null,
  reg_plate text not null default '',
  layout_type text not null default 'sleeper_2x1_30'
    check (layout_type in ('sleeper_2x1_30', 'sleeper_2x1_36', 'seater_2x2_40')),
  total_berths integer not null check (total_berths > 0),
  driver_name text,
  driver_phone text,
  coordinator_name text,
  coordinator_phone text,
  departure_point text,
  status text not null default 'active' check (status in ('active', 'maintenance', 'departed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (trip_id, bus_number)
);

-- -----------------------------------------------------------------------------
-- 5. Bus Seats / Berths (Lower/Upper Deck, Front/Middle/Rear priority)
-- -----------------------------------------------------------------------------
create table if not exists public.bus_seats (
  id uuid primary key default gen_random_uuid(),
  bus_id uuid not null references public.buses (id) on delete cascade,
  seat_label text not null,
  deck text not null check (deck in ('lower', 'upper')),
  row_num integer not null check (row_num >= 1),
  col_pos text not null
    check (col_pos in ('left_single', 'right_window', 'right_aisle', 'left_window', 'left_aisle', 'back_center')),
  zone text not null check (zone in ('front', 'middle', 'rear')),
  is_ladies_only boolean not null default false,
  is_blocked boolean not null default false,
  priority_rank integer not null default 100,
  unique (bus_id, seat_label)
);

-- -----------------------------------------------------------------------------
-- 6. Dharmashalas / Accommodations
-- -----------------------------------------------------------------------------
create table if not exists public.dharmashalas (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  name text not null,
  address text not null default '',
  distance_to_temple_m integer not null default 500 check (distance_to_temple_m >= 0),
  has_lift boolean not null default false,
  elderly_friendly boolean not null default true,
  contact_person text,
  contact_phone text,
  total_booking_cost numeric(12,2) not null default 0 check (total_booking_cost >= 0),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 7. Rooms / Halls inside Dharmashalas
-- -----------------------------------------------------------------------------
create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  dharmashala_id uuid not null references public.dharmashalas (id) on delete cascade,
  room_number text not null,
  floor_number integer not null default 0 check (floor_number >= 0),
  room_type text not null default 'shared' check (room_type in ('private', 'shared', 'hall')),
  capacity integer not null check (capacity >= 1),
  has_attached_bath boolean not null default true,
  is_ac boolean not null default false,
  elderly_friendly boolean not null default false,
  notes text,
  unique (dharmashala_id, room_number)
);

-- -----------------------------------------------------------------------------
-- 8. Pilgrims (scales comfortably to 5,000 - 100,000+ rows)
-- -----------------------------------------------------------------------------
create table if not exists public.pilgrims (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  full_name text not null,
  age integer not null check (age >= 0 and age <= 120),
  gender text not null check (gender in ('M', 'F', 'O')),
  phone text,
  id_last4 text,
  is_head boolean not null default false,
  mobility_flag text not null default 'none'
    check (mobility_flag in ('none', 'walking_difficulty', 'wheelchair', 'medical')),
  berth_pref text not null default 'auto'
    check (berth_pref in ('auto', 'front_lower', 'lower', 'upper')),
  emergency_phone text,
  bus_id uuid references public.buses (id) on delete set null,
  seat_id uuid unique references public.bus_seats (id) on delete set null,
  room_id uuid references public.rooms (id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 9. Payments Received
-- -----------------------------------------------------------------------------
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete restrict,
  receipt_no text not null,
  amount numeric(12,2) not null check (amount > 0),
  payment_date date not null default current_date,
  mode text not null check (mode in ('cash', 'upi', 'bank', 'cheque')),
  reference_no text,
  received_by uuid references auth.users (id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  unique (trip_id, receipt_no)
);

-- -----------------------------------------------------------------------------
-- 10. Trip Expenses
-- -----------------------------------------------------------------------------
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  category text not null
    check (category in ('bus', 'dharmashala', 'food', 'temple_puja', 'medical', 'staff', 'misc')),
  vendor_name text not null,
  description text not null,
  amount numeric(12,2) not null check (amount > 0),
  expense_date date not null default current_date,
  mode text not null check (mode in ('cash', 'upi', 'bank', 'cheque')),
  reference_no text,
  recorded_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Indexes for 5,000+ pilgrims & fast joins/searches
-- -----------------------------------------------------------------------------
create index if not exists idx_groups_trip on public.groups (trip_id);
create index if not exists idx_groups_head_phone on public.groups (head_phone);
create index if not exists idx_pilgrims_trip_group on public.pilgrims (trip_id, group_id);
create index if not exists idx_pilgrims_trip_bus on public.pilgrims (trip_id, bus_id);
create index if not exists idx_pilgrims_trip_room on public.pilgrims (trip_id, room_id);
create index if not exists idx_pilgrims_trip_age on public.pilgrims (trip_id, age desc);
create index if not exists idx_pilgrims_unassigned_bus on public.pilgrims (trip_id) where seat_id is null;
create index if not exists idx_pilgrims_unassigned_room on public.pilgrims (trip_id) where room_id is null;
create index if not exists idx_pilgrims_name_lower on public.pilgrims (lower(full_name));
create index if not exists idx_bus_seats_bus_priority on public.bus_seats (bus_id, priority_rank);
create index if not exists idx_dharmashalas_distance on public.dharmashalas (trip_id, distance_to_temple_m);
create index if not exists idx_rooms_dharmashala_floor on public.rooms (dharmashala_id, floor_number);
create index if not exists idx_payments_trip_group on public.payments (trip_id, group_id);
create index if not exists idx_expenses_trip_category on public.expenses (trip_id, category);

-- updated_at triggers
drop trigger if exists trg_profiles_updated on public.profiles;
create trigger trg_profiles_updated before update on public.profiles
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_trips_updated on public.trips;
create trigger trg_trips_updated before update on public.trips
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_groups_updated on public.groups;
create trigger trg_groups_updated before update on public.groups
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_buses_updated on public.buses;
create trigger trg_buses_updated before update on public.buses
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_dharmashalas_updated on public.dharmashalas;
create trigger trg_dharmashalas_updated before update on public.dharmashalas
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_pilgrims_updated on public.pilgrims;
create trigger trg_pilgrims_updated before update on public.pilgrims
  for each row execute function public.handle_updated_at();

-- -----------------------------------------------------------------------------
-- Atomic Seat Swap / Move RPC (SECURITY INVOKER — honors RLS!)
-- -----------------------------------------------------------------------------
create or replace function public.assign_or_swap_seat(
  p_pilgrim_id uuid,
  p_target_seat_id uuid
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_source_seat_id uuid;
  v_source_bus_id uuid;
  v_target_bus_id uuid;
  v_occupant_id uuid;
begin
  if public.current_app_role() not in ('admin', 'coordinator') then
    raise exception 'Insufficient permissions to assign seats';
  end if;

  select seat_id, bus_id into v_source_seat_id, v_source_bus_id
  from public.pilgrims
  where id = p_pilgrim_id
  for update;

  if not found then
    raise exception 'Pilgrim not found';
  end if;

  -- Unassign case
  if p_target_seat_id is null then
    update public.pilgrims
    set bus_id = null, seat_id = null
    where id = p_pilgrim_id;
    return;
  end if;

  select bus_id into v_target_bus_id
  from public.bus_seats
  where id = p_target_seat_id and is_blocked = false;

  if not found then
    raise exception 'Target seat not found or blocked';
  end if;

  select id into v_occupant_id
  from public.pilgrims
  where seat_id = p_target_seat_id
  for update;

  if v_occupant_id = p_pilgrim_id then
    return;
  end if;

  -- Temporarily clear source & target to satisfy UNIQUE(seat_id)
  if v_occupant_id is not null then
    update public.pilgrims set seat_id = null where id = v_occupant_id;
  end if;
  update public.pilgrims set seat_id = null where id = p_pilgrim_id;

  -- Move dragged pilgrim into target seat
  update public.pilgrims
  set bus_id = v_target_bus_id, seat_id = p_target_seat_id
  where id = p_pilgrim_id;

  -- Swap occupant into previous seat (or unassign if dragged from sidebar)
  if v_occupant_id is not null then
    update public.pilgrims
    set bus_id = case when v_source_seat_id is not null then v_source_bus_id else null end,
        seat_id = v_source_seat_id
    where id = v_occupant_id;
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- Reporting Views (WITH (security_invoker = true) so RLS is enforced!)
-- -----------------------------------------------------------------------------
create or replace view public.v_group_financial_summary
with (security_invoker = true)
as
select
  g.id as group_id,
  g.trip_id,
  g.group_code,
  g.head_name,
  g.head_phone,
  count(distinct p.id)::int as registered_count,
  coalesce(g.fee_per_person_override, t.default_fee_per_person) as fee_per_person,
  (count(distinct p.id) * coalesce(g.fee_per_person_override, t.default_fee_per_person)) as total_due,
  coalesce(pay.total_paid, 0) as total_paid,
  (count(distinct p.id) * coalesce(g.fee_per_person_override, t.default_fee_per_person))
    - coalesce(pay.total_paid, 0) as balance_due
from public.groups g
join public.trips t on t.id = g.trip_id
left join public.pilgrims p on p.group_id = g.id
left join (
  select group_id, sum(amount) as total_paid
  from public.payments
  group by group_id
) pay on pay.group_id = g.id
group by g.id, g.trip_id, g.group_code, g.head_name, g.head_phone,
         g.fee_per_person_override, t.default_fee_per_person, pay.total_paid;

create or replace view public.v_bus_occupancy
with (security_invoker = true)
as
select
  b.id as bus_id,
  b.trip_id,
  b.bus_number,
  b.total_berths,
  count(p.id)::int as assigned_count,
  (b.total_berths - count(p.id)::int) as available_count,
  count(p.id) filter (where p.age >= 60)::int as senior_count
from public.buses b
left join public.pilgrims p on p.bus_id = b.id and p.seat_id is not null
group by b.id, b.trip_id, b.bus_number, b.total_berths;

create or replace view public.v_room_occupancy
with (security_invoker = true)
as
select
  r.id as room_id,
  r.dharmashala_id,
  d.trip_id,
  d.name as dharmashala_name,
  d.distance_to_temple_m,
  r.room_number,
  r.floor_number,
  r.capacity,
  count(p.id)::int as assigned_count,
  (r.capacity - count(p.id)::int) as available_beds
from public.rooms r
join public.dharmashalas d on d.id = r.dharmashala_id
left join public.pilgrims p on p.room_id = r.id
group by r.id, r.dharmashala_id, d.trip_id, d.name, d.distance_to_temple_m,
         r.room_number, r.floor_number, r.capacity;

-- -----------------------------------------------------------------------------
-- Row Level Security (enable on EVERY table in public)
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.trips enable row level security;
alter table public.groups enable row level security;
alter table public.buses enable row level security;
alter table public.bus_seats enable row level security;
alter table public.dharmashalas enable row level security;
alter table public.rooms enable row level security;
alter table public.pilgrims enable row level security;
alter table public.payments enable row level security;
alter table public.expenses enable row level security;

-- Revoke anon access explicitly; grant authenticated role access
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke execute on function public.assign_or_swap_seat(uuid, uuid) from public, anon;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant select on public.v_group_financial_summary, public.v_bus_occupancy, public.v_room_occupancy to authenticated;
grant execute on function public.current_app_role() to authenticated;
grant execute on function public.assign_or_swap_seat(uuid, uuid) to authenticated;

-- Profiles: users read/update own profile; admin reads all
create policy "profiles_select_own_or_admin" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id or public.current_app_role() = 'admin');

create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Trips: staff read; admin writes
create policy "trips_select_staff" on public.trips
  for select to authenticated
  using (public.current_app_role() in ('admin', 'coordinator', 'accounts'));

create policy "trips_insert_admin" on public.trips
  for insert to authenticated
  with check (public.current_app_role() = 'admin');

create policy "trips_update_admin" on public.trips
  for update to authenticated
  using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

create policy "trips_delete_admin" on public.trips
  for delete to authenticated
  using (public.current_app_role() = 'admin');

-- Groups: staff read; admin + coordinator manage
create policy "groups_select_staff" on public.groups
  for select to authenticated
  using (public.current_app_role() in ('admin', 'coordinator', 'accounts'));

create policy "groups_insert_ops" on public.groups
  for insert to authenticated
  with check (public.current_app_role() in ('admin', 'coordinator'));

create policy "groups_update_ops" on public.groups
  for update to authenticated
  using (public.current_app_role() in ('admin', 'coordinator'))
  with check (public.current_app_role() in ('admin', 'coordinator'));

create policy "groups_delete_admin" on public.groups
  for delete to authenticated
  using (public.current_app_role() = 'admin');

-- Pilgrims: staff read; admin + coordinator manage
create policy "pilgrims_select_staff" on public.pilgrims
  for select to authenticated
  using (public.current_app_role() in ('admin', 'coordinator', 'accounts'));

create policy "pilgrims_insert_ops" on public.pilgrims
  for insert to authenticated
  with check (public.current_app_role() in ('admin', 'coordinator'));

create policy "pilgrims_update_ops" on public.pilgrims
  for update to authenticated
  using (public.current_app_role() in ('admin', 'coordinator'))
  with check (public.current_app_role() in ('admin', 'coordinator'));

create policy "pilgrims_delete_admin" on public.pilgrims
  for delete to authenticated
  using (public.current_app_role() = 'admin');

-- Buses & Bus Seats
create policy "buses_select_staff" on public.buses
  for select to authenticated
  using (public.current_app_role() in ('admin', 'coordinator', 'accounts'));

create policy "buses_write_ops" on public.buses
  for insert to authenticated
  with check (public.current_app_role() in ('admin', 'coordinator'));

create policy "buses_update_ops" on public.buses
  for update to authenticated
  using (public.current_app_role() in ('admin', 'coordinator'))
  with check (public.current_app_role() in ('admin', 'coordinator'));

create policy "buses_delete_admin" on public.buses
  for delete to authenticated
  using (public.current_app_role() = 'admin');

create policy "bus_seats_select_staff" on public.bus_seats
  for select to authenticated
  using (public.current_app_role() in ('admin', 'coordinator', 'accounts'));

create policy "bus_seats_insert_ops" on public.bus_seats
  for insert to authenticated
  with check (public.current_app_role() in ('admin', 'coordinator'));

create policy "bus_seats_update_ops" on public.bus_seats
  for update to authenticated
  using (public.current_app_role() in ('admin', 'coordinator'))
  with check (public.current_app_role() in ('admin', 'coordinator'));

create policy "bus_seats_delete_admin" on public.bus_seats
  for delete to authenticated
  using (public.current_app_role() = 'admin');

-- Dharmashalas & Rooms
create policy "dharmashalas_select_staff" on public.dharmashalas
  for select to authenticated
  using (public.current_app_role() in ('admin', 'coordinator', 'accounts'));

create policy "dharmashalas_insert_ops" on public.dharmashalas
  for insert to authenticated
  with check (public.current_app_role() in ('admin', 'coordinator'));

create policy "dharmashalas_update_ops" on public.dharmashalas
  for update to authenticated
  using (public.current_app_role() in ('admin', 'coordinator'))
  with check (public.current_app_role() in ('admin', 'coordinator'));

create policy "dharmashalas_delete_admin" on public.dharmashalas
  for delete to authenticated
  using (public.current_app_role() = 'admin');

create policy "rooms_select_staff" on public.rooms
  for select to authenticated
  using (public.current_app_role() in ('admin', 'coordinator', 'accounts'));

create policy "rooms_insert_ops" on public.rooms
  for insert to authenticated
  with check (public.current_app_role() in ('admin', 'coordinator'));

create policy "rooms_update_ops" on public.rooms
  for update to authenticated
  using (public.current_app_role() in ('admin', 'coordinator'))
  with check (public.current_app_role() in ('admin', 'coordinator'));

create policy "rooms_delete_admin" on public.rooms
  for delete to authenticated
  using (public.current_app_role() = 'admin');

-- Payments: admin + accounts manage; coordinator cannot edit/delete payments
create policy "payments_select_finance" on public.payments
  for select to authenticated
  using (public.current_app_role() in ('admin', 'accounts'));

create policy "payments_insert_finance" on public.payments
  for insert to authenticated
  with check (public.current_app_role() in ('admin', 'accounts'));

create policy "payments_update_finance" on public.payments
  for update to authenticated
  using (public.current_app_role() in ('admin', 'accounts'))
  with check (public.current_app_role() in ('admin', 'accounts'));

create policy "payments_delete_admin" on public.payments
  for delete to authenticated
  using (public.current_app_role() = 'admin');

-- Expenses: admin + accounts manage
create policy "expenses_select_finance" on public.expenses
  for select to authenticated
  using (public.current_app_role() in ('admin', 'accounts'));

create policy "expenses_insert_finance" on public.expenses
  for insert to authenticated
  with check (public.current_app_role() in ('admin', 'accounts'));

create policy "expenses_update_finance" on public.expenses
  for update to authenticated
  using (public.current_app_role() in ('admin', 'accounts'))
  with check (public.current_app_role() in ('admin', 'accounts'));

create policy "expenses_delete_admin" on public.expenses
  for delete to authenticated
  using (public.current_app_role() = 'admin');

-- -----------------------------------------------------------------------------
-- 11. Group Head Login Linkage (optional auth_user_id per registered group)
-- -----------------------------------------------------------------------------
alter table public.groups
  add column if not exists auth_user_id uuid references auth.users (id) on delete set null;

create index if not exists idx_groups_auth_user on public.groups (auth_user_id);

-- -----------------------------------------------------------------------------
-- 12. Pooja Slots & Pooja Registrations
-- -----------------------------------------------------------------------------
create table if not exists public.pooja_slots (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  title text not null,
  temple_name text not null,
  pooja_date date not null,
  time_slot text not null,
  capacity integer not null check (capacity >= 1),
  fee_per_person numeric(12,2) not null default 0 check (fee_per_person >= 0),
  priest_name text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.pooja_registrations (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  slot_id uuid not null references public.pooja_slots (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  participant_count integer not null default 1 check (participant_count >= 1),
  sankalp_name text not null,
  gotra text,
  status text not null default 'confirmed'
    check (status in ('confirmed', 'pending', 'cancelled')),
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists idx_pooja_slots_trip_date on public.pooja_slots (trip_id, pooja_date);
create index if not exists idx_pooja_reg_slot on public.pooja_registrations (slot_id);
create index if not exists idx_pooja_reg_group on public.pooja_registrations (group_id);

drop trigger if exists trg_pooja_slots_updated on public.pooja_slots;
create trigger trg_pooja_slots_updated before update on public.pooja_slots
  for each row execute function public.handle_updated_at();

alter table public.pooja_slots enable row level security;
alter table public.pooja_registrations enable row level security;

revoke all on public.pooja_slots, public.pooja_registrations from anon;
grant select, insert, update, delete on public.pooja_slots, public.pooja_registrations to authenticated;

-- Pooja Slots: staff & group heads can view; admin + coordinator manage
create policy "pooja_slots_select_all" on public.pooja_slots
  for select to authenticated
  using (public.current_app_role() in ('admin', 'coordinator', 'accounts', 'group_head'));

create policy "pooja_slots_insert_ops" on public.pooja_slots
  for insert to authenticated
  with check (public.current_app_role() in ('admin', 'coordinator'));

create policy "pooja_slots_update_ops" on public.pooja_slots
  for update to authenticated
  using (public.current_app_role() in ('admin', 'coordinator'))
  with check (public.current_app_role() in ('admin', 'coordinator'));

create policy "pooja_slots_delete_admin" on public.pooja_slots
  for delete to authenticated
  using (public.current_app_role() = 'admin');

-- Pooja Registrations: staff see all; group_head sees/creates/manages only their own group
create policy "pooja_reg_select" on public.pooja_registrations
  for select to authenticated
  using (
    public.current_app_role() in ('admin', 'coordinator', 'accounts')
    or exists (
      select 1 from public.groups g
      where g.id = pooja_registrations.group_id
        and g.auth_user_id = (select auth.uid())
    )
  );

create policy "pooja_reg_insert" on public.pooja_registrations
  for insert to authenticated
  with check (
    public.current_app_role() in ('admin', 'coordinator')
    or exists (
      select 1 from public.groups g
      where g.id = pooja_registrations.group_id
        and g.auth_user_id = (select auth.uid())
    )
  );

create policy "pooja_reg_update" on public.pooja_registrations
  for update to authenticated
  using (public.current_app_role() in ('admin', 'coordinator'))
  with check (public.current_app_role() in ('admin', 'coordinator'));

create policy "pooja_reg_delete_admin" on public.pooja_registrations
  for delete to authenticated
  using (public.current_app_role() = 'admin');

-- Allow group_head to read their own group, members, and payments
create policy "groups_select_own_head" on public.groups
  for select to authenticated
  using (auth_user_id = (select auth.uid()));

create policy "pilgrims_select_own_head" on public.pilgrims
  for select to authenticated
  using (
    exists (
      select 1 from public.groups g
      where g.id = pilgrims.group_id
        and g.auth_user_id = (select auth.uid())
    )
  );

create policy "payments_select_own_head" on public.payments
  for select to authenticated
  using (
    exists (
      select 1 from public.groups g
      where g.id = payments.group_id
        and g.auth_user_id = (select auth.uid())
    )
  );

