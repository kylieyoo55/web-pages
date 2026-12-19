create type public.app_role as enum ('admin','user');
create table public.user_roles (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade not null, role app_role not null, unique(user_id, role));
grant select on public.user_roles to authenticated; grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "own roles" on public.user_roles for select to authenticated using (user_id = (select auth.uid()));
create or replace function public.has_role(_user_id uuid, _role app_role) returns boolean language sql stable security definer set search_path = public as $$ select exists (select 1 from public.user_roles where user_id=_user_id and role=_role) $$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create or replace function public.assign_admin_role() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if lower(new.email) = 'kylieyoo55@gmail.com' then
    insert into public.user_roles(user_id, role) values (new.id, 'admin') on conflict do nothing;
  end if;
  return new;
end $$;
revoke execute on function public.assign_admin_role() from public, anon, authenticated;
create trigger on_auth_user_created_admin after insert on auth.users for each row execute function public.assign_admin_role();

create table public.menu_items (id text primary key, position integer not null default 0, category text not null, name text not null, price text not null, spice text not null default 'Mild', dietary text[] not null default '{}', image text not null default '', description text not null default '', sold_out boolean not null default false, updated_at timestamptz not null default now());
grant select on public.menu_items to anon, authenticated; grant insert, update, delete on public.menu_items to authenticated; grant all on public.menu_items to service_role;
alter table public.menu_items enable row level security;
create policy "menu public read" on public.menu_items for select to anon, authenticated using (true);
create policy "menu admin insert" on public.menu_items for insert to authenticated with check ((select public.has_role((select auth.uid()),'admin')));
create policy "menu admin update" on public.menu_items for update to authenticated using ((select public.has_role((select auth.uid()),'admin')));
create policy "menu admin delete" on public.menu_items for delete to authenticated using ((select public.has_role((select auth.uid()),'admin')));

create table public.reviews (id uuid primary key default gen_random_uuid(), user_id uuid not null, dish_id text not null references public.menu_items(id) on delete cascade, user_name text not null, rating integer not null check (rating between 1 and 5), comment text not null check (char_length(comment) between 1 and 1000), status text not null default 'pending' check (status in ('pending','approved','rejected')), created_at timestamptz not null default now());
create index reviews_dish_idx on public.reviews(dish_id, created_at desc); create index reviews_user_idx on public.reviews(user_id);
grant select on public.reviews to anon; grant select, insert, update, delete on public.reviews to authenticated; grant all on public.reviews to service_role;
alter table public.reviews enable row level security;
create policy "reviews anon read approved" on public.reviews for select to anon using (status='approved');
create policy "reviews auth read" on public.reviews for select to authenticated using (status='approved' or user_id=(select auth.uid()) or (select public.has_role((select auth.uid()),'admin')));
create policy "reviews insert own" on public.reviews for insert to authenticated with check (user_id=(select auth.uid()) and status='pending');
create policy "reviews admin update" on public.reviews for update to authenticated using ((select public.has_role((select auth.uid()),'admin')));
create policy "reviews admin delete" on public.reviews for delete to authenticated using ((select public.has_role((select auth.uid()),'admin')));

create table public.reservations (id uuid primary key default gen_random_uuid(), user_id uuid not null, ref_code text not null unique default upper(substr(md5(random()::text),1,6)), reservation_date date not null, start_mins integer not null check (start_mins between 0 and 1439), guests integer not null check (guests between 1 and 4), guest_name text not null, guest_email text not null, phone text, notes text, status text not null default 'Pending' check (status in ('Pending','Confirmed','Cancelled')), created_at timestamptz not null default now());
create index reservations_user_idx on public.reservations(user_id, created_at desc); create index reservations_date_idx on public.reservations(reservation_date, start_mins);
grant select, insert, update on public.reservations to authenticated; grant all on public.reservations to service_role;
alter table public.reservations enable row level security;
create policy "res read" on public.reservations for select to authenticated using (user_id=(select auth.uid()) or (select public.has_role((select auth.uid()),'admin')));
create policy "res insert own" on public.reservations for insert to authenticated with check (user_id=(select auth.uid()) and status='Pending');
create policy "res update" on public.reservations for update to authenticated using (user_id=(select auth.uid()) or (select public.has_role((select auth.uid()),'admin')));

create or replace function public.check_reservation_capacity() returns trigger language plpgsql security definer set search_path = public as $$
declare c integer;
begin
  if new.reservation_date < current_date then raise exception 'Date must be today or later'; end if;
  perform pg_advisory_xact_lock(hashtext(new.reservation_date::text)::bigint);
  select count(*) into c from public.reservations r where r.reservation_date=new.reservation_date and r.status<>'Cancelled' and r.start_mins < new.start_mins+90 and r.start_mins+90 > new.start_mins;
  if c >= 15 then raise exception 'No tables available for this time window'; end if;
  return new;
end $$;
revoke execute on function public.check_reservation_capacity() from public, anon, authenticated;
create trigger reservations_capacity before insert on public.reservations for each row execute function public.check_reservation_capacity();

create or replace function public.slot_counts(_date date) returns table(start_mins integer, booked integer) language sql stable security definer set search_path = public as $$
  select s.m, (select count(*)::int from public.reservations r where r.reservation_date=_date and r.status<>'Cancelled' and r.start_mins < s.m+90 and r.start_mins+90 > s.m)
  from generate_series(660, 1230, 30) as s(m) $$;
grant execute on function public.slot_counts(date) to anon, authenticated;

insert into public.menu_items (id, position, category, name, price, spice, dietary, image, description) values
('crispy-mandu',0,'Starters & Sides','Crispy Mandu (6 pcs)','$14 NZD','Mild',ARRAY[]::text[],'https://images.unsplash.com/photo-1625220194771-7ebdea0b70b9?auto=format&fit=crop&w=800&q=80','Golden pan-fried Korean pork and vegetable dumplings (gun-mandu) served with savoury soy-vinegar dipping sauce.'),
('kimchi-pancake',1,'Starters & Sides','Kimchi Pancake','$20 NZD','Medium',ARRAY[]::text[],'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cb/Korean_pancake-Haemul_kimchijeon-01.jpg/500px-Korean_pancake-Haemul_kimchijeon-01.jpg','Crispy round Korean kimchi jeon pancake loaded with aged kimchi and fresh spring onions.'),
('korean-corn-dog',2,'Starters & Sides','Korean Corn Dog','$9 NZD','Mild',ARRAY[]::text[],'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c1/CornDog.jpg/500px-CornDog.jpg','Crispy golden Korean street-style corn dog on a stick lightly dusted with sugar and finished with ketchup and mustard.'),
('tteokbokki',3,'Starters & Sides','Tteokbokki (Original Spicy or Creamy Rosé)','$20 NZD','Mild Rosé / Spicy',ARRAY[]::text[],'https://images.unsplash.com/photo-1635363638580-c2809d049eee?auto=format&fit=crop&w=800&q=80','Chewy cylindrical Korean rice cakes simmered in your choice of classic glossy gochujang sauce or creamy rosé sauce.'),
('kfc-original',4,'Korean Fried Chicken','Original Crispy KFC','Half $23 / Full $38','Mild',ARRAY[]::text[],'https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?auto=format&fit=crop&w=800&q=80','Golden crispy double-fried bare Korean fried chicken (boneless or bone-in) served with house pickled radish.'),
('kfc-yangnyeom',5,'Korean Fried Chicken','Sweet & Spicy Yangnyeom KFC','Half $23 / Full $38','Medium',ARRAY[]::text[],'https://images.unsplash.com/photo-1527477396000-e27163b481c2?auto=format&fit=crop&w=800&q=80','Double-fried crispy chicken coated in glossy red sweet-and-spicy gochujang glaze and toasted sesame seeds.'),
('kfc-soy-garlic',6,'Korean Fried Chicken','Soy Garlic KFC','Half $23 / Full $38','Mild',ARRAY[]::text[],'https://images.unsplash.com/photo-1569058242253-92a9c755a0ec?auto=format&fit=crop&w=800&q=80','Crunchy fried chicken brushed with rich, dark glossy aged soy and roasted garlic glaze.'),
('kfc-honey-butter',7,'Korean Fried Chicken','Honey Butter KFC','Half $23 / Full $38','Mild',ARRAY[]::text[],'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ce/Honey_Butter_chicken_from_Korean_Fried_Chicken_%282026-04-25%29.jpg/500px-Honey_Butter_chicken_from_Korean_Fried_Chicken_%282026-04-25%29.jpg','Golden crispy Korean fried chicken glazed in sweet, fragrant honey butter.'),
('beef-bulgogi-rice',8,'Mains & Rice Bowls','Beef Bulgogi on Rice','$24 NZD','Mild',ARRAY[]::text[],'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3b/Bulgogi_%28Marinated_beef._Served_with_rice%29_-_Kogi_2023-09-11.jpg/500px-Bulgogi_%28Marinated_beef._Served_with_rice%29_-_Kogi_2023-09-11.jpg','Thinly sliced sweet-savoury soy-marinated Korean beef bulgogi stir-fried with onions and mushrooms over steamed rice.'),
('jeyuk-bokkeum',9,'Mains & Rice Bowls','Jeyuk Bokkeum (Spicy Pork BBQ)','$24 NZD','Spicy',ARRAY[]::text[],'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/95/Jeyuk-bokkeum%2C_Korean_food_02.jpg/500px-Jeyuk-bokkeum%2C_Korean_food_02.jpg','Smoky, spicy gochujang-marinated sliced pork belly stir-fried with vegetables and served with steamed rice.'),
('classic-bibimbap',10,'Mains & Rice Bowls','Classic Bibimbap','$24 NZD','Mild / Spicy on side',ARRAY['V']::text[],'https://images.unsplash.com/photo-1553163147-622ab57be1c7?auto=format&fit=crop&w=800&q=80','Warm rice bowl topped with colourful seasoned vegetables, fried egg, and gochujang. Choice of Beef, Chicken, or Tofu.'),
('japchae',11,'Mains & Rice Bowls','Japchae','$23 NZD','Mild',ARRAY['GF','V']::text[],'https://images.unsplash.com/photo-1583032015879-e5022cb87c3b?auto=format&fit=crop&w=800&q=80','Glossy Korean sweet potato glass noodles stir-fried with crisp vegetables, mushrooms, and sesame-soy seasoning.'),
('kimchi-jjigae',12,'Soups & Stews','Kimchi Jjigae','$24 NZD','Spicy',ARRAY[]::text[],'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a1/Gimchi-jjigae_1.jpg/500px-Gimchi-jjigae_1.jpg','Bubbling aged kimchi, pork, and tofu stew served hot in a traditional earthenware ttukbaegi pot with steamed rice.'),
('ttukbaegi-bulgogi',13,'Soups & Stews','Beef Bulgogi Hotpot (Ttukbaegi Bulgogi)','$25 NZD','Mild',ARRAY[]::text[],'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ea/Ttukbaegi-bulgogi.jpg/500px-Ttukbaegi-bulgogi.jpg','Sweet-savoury marinated beef, sweet potato glass noodles, and vegetables simmered in broth with steamed rice.'),
('k-table-lunch-combo',14,'Lunch Combo','K-Table Lunch Combo (11:30 AM – 2:30 PM)','$19 NZD','Mild',ARRAY[]::text[],'https://images.unsplash.com/photo-1761303506087-9788d0a98e87?auto=format&fit=crop&w=800&q=80','Mini rice bowl (choice of Beef Bulgogi or Soy Garlic Chicken) served with 2 pcs Crispy Mandu and a soft drink.'),
('korean-soft-drinks',15,'Drinks','Korean Soft Drinks (Milkis, Crushed Pear Juice, Aloe Vera)','$4.50 NZD','Mild',ARRAY['GF','V']::text[],'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=800&q=80','Chilled Korean canned favourites: creamy Milkis yogurt soda, sweet Crushed Pear Juice, or refreshing Aloe Vera.'),
('sparkling-sodas-iced-tea',16,'Drinks','Sparkling Sodas & Iced Tea (Coke, Sprite, Lemon Iced Tea)','$4.00 NZD','Mild',ARRAY['GF','V']::text[],'https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=800&q=80','Ice-cold Coke, Coke No Sugar, Sprite, or freshly chilled Lemon Iced Tea.'),
('chamisul-soju',17,'Drinks','Chamisul Soju (Original / Fresh / Grape / Peach)','$16.00 NZD','Mild',ARRAY['GF','V']::text[],'https://images.unsplash.com/photo-1776241954969-55025a3f26ff?auto=format&fit=crop&w=800&q=80','Chilled 360ml bottle (Dine-in 18+). Choice of Original, Fresh, Green Grape, or Peach.'),
('korean-barley-tea',18,'Drinks','Korean Roasted Barley Tea (Pot)','$5.00 NZD','Mild',ARRAY['V']::text[],'https://upload.wikimedia.org/wikipedia/commons/0/09/Boricha_%28barley_tea%29.jpg','Warm, nutty roasted Korean boricha barley tea served by the pot—caffeine-free and soothing.')
;
