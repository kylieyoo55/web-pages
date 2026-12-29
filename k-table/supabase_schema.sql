create table if not exists public.menu_items (
  id text primary key,
  position integer not null default 0,
  category text not null,
  name text not null,
  price text not null,
  spice text not null default 'Mild',
  dietary text[] not null default '{}',
  image text not null,
  description text not null default '',
  sold_out boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.reviews (
  id text primary key,
  dish_id text not null,
  dish_name text not null,
  user_name text not null,
  user_email text not null,
  rating integer not null check (rating between 1 and 5),
  comment text not null,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

create table if not exists public.reservations (
  id text primary key,
  ref_code text not null unique,
  reservation_date date not null,
  start_mins integer not null check (start_mins between 0 and 1439),
  time_window text not null,
  guests integer not null check (guests between 1 and 4),
  guest_name text not null,
  guest_email text not null,
  tables_occupied integer not null default 1 check (tables_occupied = 1),
  deposit_amount numeric(8, 2) not null default 10,
  currency text not null default 'NZD',
  payment_status text not null default 'Payment not captured',
  status text not null default 'Pending Payment'
    check (status in ('Pending Payment', 'Confirmed', 'Cancelled')),
  created_at timestamptz not null default now()
);

create index if not exists reviews_status_created_at_idx
  on public.reviews (status, created_at desc);
create index if not exists reservations_date_start_idx
  on public.reservations (reservation_date, start_mins)
  where status <> 'Cancelled';

alter table public.menu_items enable row level security;
alter table public.reviews enable row level security;
alter table public.reservations enable row level security;

revoke all on public.menu_items, public.reviews, public.reservations
  from anon, authenticated;
grant all on public.menu_items, public.reviews, public.reservations to service_role;

create or replace function public.create_reservation(
  p_id text,
  p_ref_code text,
  p_reservation_date date,
  p_start_mins integer,
  p_time_window text,
  p_guests integer,
  p_guest_name text,
  p_guest_email text
)
returns setof public.reservations
language plpgsql
security definer
set search_path = public
as $$
declare
  overlapping_count integer;
begin
  perform pg_advisory_xact_lock(hashtext(p_reservation_date::text)::bigint);

  select count(*)
    into overlapping_count
    from public.reservations r
   where r.reservation_date = p_reservation_date
     and r.status <> 'Cancelled'
     and r.start_mins < p_start_mins + 90
     and r.start_mins + 90 > p_start_mins;

  if overlapping_count >= 15 then
    raise exception 'No tables available for this time window'
      using errcode = 'P0001';
  end if;

  return query
    insert into public.reservations (
      id, ref_code, reservation_date, start_mins, time_window,
      guests, guest_name, guest_email, payment_status, status
    )
    values (
      p_id, p_ref_code, p_reservation_date, p_start_mins, p_time_window,
      p_guests, p_guest_name, p_guest_email,
      'Payment not captured', 'Pending Payment'
    )
    returning *;
end;
$$;

revoke all on function public.create_reservation(
  text, text, date, integer, text, integer, text, text
) from public, anon, authenticated;
grant execute on function public.create_reservation(
  text, text, date, integer, text, integer, text, text
) to service_role;
