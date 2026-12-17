-- =====================================================================
-- Mustafa Collection — database setup for Supabase (version 2)
-- Paste ALL of this into Supabase > SQL Editor > New query, press RUN.
-- Safe to run again: it only adds what is missing.
--
-- The OWNER EMAIL is written in ONE place, in is_owner() just below.
-- Contact numbers, payment details, social links and delivery rules live in the
-- "settings" table and are edited from the dashboard (Settings tab).
-- =====================================================================

create extension if not exists pgcrypto;

-- Who is the owner? Only this login can manage products and orders.
create or replace function public.is_owner() returns boolean
language sql stable as $$
  select coalesce(lower(auth.jwt() ->> 'email') = lower('Mustafacollection7264@gmail.com'), false)
$$;


-- ---------------------------------------------------------------------
-- 0) SHOP SETTINGS (one row; edited from the dashboard's Settings tab)
-- ---------------------------------------------------------------------
create table if not exists public.settings (
  id                 integer primary key default 1 check (id = 1),
  whatsapp1          text not null default '0320 5297002',
  whatsapp2          text not null default '0311 5581362',
  phone1             text not null default '0320 5297002',
  phone2             text not null default '0311 5581362',
  email              text not null default 'Mustafacollection7264@gmail.com',
  easypaisa_number   text not null default '0311 5581362',
  easypaisa_title    text not null default '',
  instagram          text not null default 'https://www.instagram.com/mustafa744936/',
  facebook           text not null default 'https://www.facebook.com/share/1JWK4YaxwC/',
  tiktok             text not null default 'https://www.tiktok.com/@mustafa.collectio45',
  free_city          text not null default 'Rawalpindi',
  delivery_fee_other integer check (delivery_fee_other is null or delivery_fee_other between 0 and 100000),
  updated_at         timestamptz not null default now(),
  constraint settings_links check (
    (instagram = '' or instagram ~ '^https://') and (facebook = '' or facebook ~ '^https://') and (tiktok = '' or tiktok ~ '^https://')),
  constraint settings_lengths check (
    char_length(whatsapp1) between 10 and 20 and char_length(whatsapp2) <= 20 and char_length(phone1) <= 20 and char_length(phone2) <= 20
    and char_length(email) <= 120 and char_length(easypaisa_number) <= 20 and char_length(easypaisa_title) <= 60
    and char_length(instagram) <= 300 and char_length(facebook) <= 300 and char_length(tiktok) <= 300
    and char_length(free_city) between 2 and 60)
);
-- shop page text (announcement bar + exchange policy)
alter table public.settings add column if not exists announcement    text not null default '' check (char_length(announcement) <= 140);
alter table public.settings add column if not exists exchange_policy text not null default '' check (char_length(exchange_policy) <= 1000);
insert into public.settings (id) values (1) on conflict (id) do nothing;

alter table public.settings enable row level security;
drop policy if exists "Anyone can read settings" on public.settings;
drop policy if exists "Owner can edit settings"  on public.settings;
create policy "Anyone can read settings" on public.settings for select using (true);
create policy "Owner can edit settings"  on public.settings for update to authenticated using (public.is_owner()) with check (public.is_owner());

-- ---------------------------------------------------------------------
-- 1) PRODUCTS
-- ---------------------------------------------------------------------
create table if not exists public.products (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 80),
  category    text not null,
  price       integer check (price is null or price >= 0),
  description text default '' check (char_length(description) <= 600),
  image_url   text,
  image_path  text,
  in_stock    boolean not null default true,
  featured    boolean not null default false,
  created_at  timestamptz not null default now()
);
alter table public.products add column if not exists images      text[]  not null default '{}';
alter table public.products add column if not exists image_paths text[]  not null default '{}';
alter table public.products add column if not exists sale_price  integer check (sale_price is null or sale_price >= 0);
alter table public.products add column if not exists stock       integer check (stock is null or stock >= 0);
-- product details shown on the item page
alter table public.products add column if not exists material text not null default '' check (char_length(material) <= 120);
alter table public.products add column if not exists size     text not null default '' check (char_length(size) <= 120);
alter table public.products add column if not exists includes text not null default '' check (char_length(includes) <= 160);

alter table public.products enable row level security;
drop policy if exists "Anyone can view products" on public.products;
create policy "Anyone can view products" on public.products for select using (true);
drop policy if exists "Owner can add products"    on public.products;
drop policy if exists "Owner can edit products"   on public.products;
drop policy if exists "Owner can delete products" on public.products;
create policy "Owner can add products"    on public.products for insert to authenticated with check (public.is_owner());
create policy "Owner can edit products"   on public.products for update to authenticated using (public.is_owner()) with check (public.is_owner());
create policy "Owner can delete products" on public.products for delete to authenticated using (public.is_owner());

-- ---------------------------------------------------------------------
-- 2) ORDERS (customers never write here directly: only through place_order)
-- ---------------------------------------------------------------------
create table if not exists public.orders (
  id             uuid primary key default gen_random_uuid(),
  order_no       text not null unique,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  customer_name  text not null,
  phone          text not null,
  city           text not null,
  address        text not null,
  note           text not null default '',
  items          jsonb not null,
  subtotal       integer not null default 0,
  has_unpriced   boolean not null default false,
  delivery_fee   integer,                 -- null = to be confirmed on WhatsApp
  total          integer not null default 0,
  payment_method text not null check (payment_method in ('cod','easypaisa')),
  payment_status text not null default 'na' check (payment_status in ('na','pending','verified','rejected')),
  txn_id         text not null default '',
  proof_path     text,
  status         text not null default 'new' check (status in ('new','confirmed','dispatched','delivered','cancelled')),
  stock_applied  boolean not null default false,
  admin_note     text not null default ''
);
create index if not exists orders_created_idx on public.orders (created_at desc);

alter table public.orders enable row level security;
drop policy if exists "Owner reads orders"   on public.orders;
drop policy if exists "Owner edits orders"   on public.orders;
drop policy if exists "Owner deletes orders" on public.orders;
create policy "Owner reads orders"   on public.orders for select to authenticated using (public.is_owner());
create policy "Owner edits orders"   on public.orders for update to authenticated using (public.is_owner()) with check (public.is_owner());
create policy "Owner deletes orders" on public.orders for delete to authenticated using (public.is_owner());

-- Place an order. Prices are taken from the database, never from the browser.
-- p_items: [{"id":"<product uuid>","qty":2}, ...]
create or replace function public.place_order(
  p_name text, p_phone text, p_city text, p_address text, p_note text,
  p_items jsonb, p_payment text, p_txn text, p_proof text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  free_city   text    := 'Rawalpindi';   -- read from settings below
  other_fee   integer := null;           -- null = confirmed on WhatsApp
  v_items     jsonb := '[]'::jsonb;
  v_sub       integer := 0;
  v_unpriced  boolean := false;
  v_fee       integer;
  v_no        text;
  v_line      jsonb;
  v_qty       integer;
  v_price     integer;
  p           public.products%rowtype;
  v_digits    text := regexp_replace(coalesce(p_phone,''), '\D', '', 'g');
begin
  select s.free_city, s.delivery_fee_other into free_city, other_fee from public.settings s where s.id = 1;
  free_city := coalesce(free_city, 'Rawalpindi');
  if char_length(trim(coalesce(p_name,''))) not between 2 and 80 then raise exception 'Please enter your name.'; end if;
  if char_length(v_digits) not between 10 and 13 then raise exception 'Please enter a valid phone number.'; end if;
  if char_length(trim(coalesce(p_city,''))) not between 2 and 60 then raise exception 'Please write your city.'; end if;
  if char_length(trim(coalesce(p_address,''))) not between 8 and 300 then raise exception 'Please write your full address.'; end if;
  if char_length(coalesce(p_note,'')) > 300 then raise exception 'Note is too long.'; end if;
  if p_payment not in ('cod','easypaisa') then raise exception 'Please choose a payment method.'; end if;
  if p_payment = 'easypaisa' and char_length(trim(coalesce(p_txn,''))) < 4 and p_proof is null then
    raise exception 'Please add the Easypaisa transaction ID or a screenshot.'; end if;
  if char_length(coalesce(p_txn,'')) > 40 then raise exception 'Transaction ID is too long.'; end if;
  if p_proof is not null and p_proof !~ '^[0-9a-f-]{36}\.jpg$' then raise exception 'Invalid screenshot.'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 30 then
    raise exception 'Your cart is empty.'; end if;

  for v_line in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_line->>'qty')::integer;
    if v_qty is null or v_qty not between 1 and 20 then raise exception 'Invalid quantity.'; end if;
    select * into p from public.products where id = (v_line->>'id')::uuid;
    if not found then raise exception 'An item in your cart is no longer available. Please remove it.'; end if;
    if not p.in_stock then raise exception '% is sold out. Please remove it from your cart.', p.name; end if;
    if p.stock is not null and v_qty > p.stock then
      raise exception 'Only % left of %. Please lower the quantity.', p.stock, p.name; end if;
    v_price := coalesce(p.sale_price, p.price);
    if v_price is null then v_unpriced := true; else v_sub := v_sub + v_price * v_qty; end if;
    v_items := v_items || jsonb_build_object('id', p.id, 'name', p.name, 'qty', v_qty, 'price', v_price,
                                             'image', coalesce(p.images[1], p.image_url));
  end loop;

  v_fee := case when lower(trim(p_city)) = lower(free_city) then 0 else other_fee end;

  loop
    v_no := 'MC-' || to_char(now() at time zone 'Asia/Karachi', 'YYMMDD') || '-' ||
            lpad((floor(random() * 9000) + 1000)::int::text, 4, '0');
    exit when not exists (select 1 from public.orders where order_no = v_no);
  end loop;

  insert into public.orders (order_no, customer_name, phone, city, address, note, items, subtotal, has_unpriced,
                             delivery_fee, total, payment_method, payment_status, txn_id, proof_path)
  values (v_no, trim(p_name), trim(p_phone), trim(p_city), trim(p_address), coalesce(trim(p_note),''), v_items, v_sub,
          v_unpriced, v_fee, v_sub + coalesce(v_fee, 0), p_payment,
          case when p_payment = 'easypaisa' then 'pending' else 'na' end, coalesce(trim(p_txn),''), p_proof);

  return jsonb_build_object('order_no', v_no, 'items', v_items, 'subtotal', v_sub, 'has_unpriced', v_unpriced,
                            'delivery_fee', v_fee, 'total', v_sub + coalesce(v_fee, 0));
end $$;

-- Track an order: needs the order number AND the phone used (last 10 digits must match).
create or replace function public.track_order(p_no text, p_phone text)
returns table (order_no text, created_at timestamptz, updated_at timestamptz, status text, payment_method text,
               payment_status text, total integer, has_unpriced boolean, delivery_fee integer, item_count integer)
language sql stable security definer set search_path = public as $$
  select o.order_no, o.created_at, o.updated_at, o.status, o.payment_method, o.payment_status, o.total,
         o.has_unpriced, o.delivery_fee, (select coalesce(sum((x->>'qty')::int),0)::int from jsonb_array_elements(o.items) x)
  from public.orders o
  where upper(o.order_no) = upper(trim(p_no))
    and char_length(regexp_replace(coalesce(p_phone,''), '\D', '', 'g')) >= 10
    and right(regexp_replace(o.phone, '\D', '', 'g'), 10) = right(regexp_replace(p_phone, '\D', '', 'g'), 10)
$$;

-- Owner changes an order's status. Stock goes down once when an order is confirmed,
-- and comes back if a confirmed order is cancelled.
create or replace function public.set_order_status(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
declare o public.orders%rowtype; x jsonb;
begin
  if not public.is_owner() then raise exception 'Not allowed.'; end if;
  if p_status not in ('new','confirmed','dispatched','delivered','cancelled') then raise exception 'Unknown status.'; end if;
  select * into o from public.orders where id = p_id for update;
  if not found then raise exception 'Order not found.'; end if;

  if p_status in ('confirmed','dispatched','delivered') and not o.stock_applied then
    for x in select * from jsonb_array_elements(o.items) loop
      update public.products set stock = greatest(stock - (x->>'qty')::int, 0),
                                 in_stock = case when greatest(stock - (x->>'qty')::int, 0) = 0 then false else in_stock end
      where id = (x->>'id')::uuid and stock is not null;
    end loop;
    update public.orders set stock_applied = true where id = p_id;
  elsif p_status in ('new','cancelled') and o.stock_applied then
    for x in select * from jsonb_array_elements(o.items) loop
      update public.products set stock = stock + (x->>'qty')::int, in_stock = true
      where id = (x->>'id')::uuid and stock is not null;
    end loop;
    update public.orders set stock_applied = false where id = p_id;
  end if;

  update public.orders set status = p_status, updated_at = now() where id = p_id;
end $$;

revoke all on function public.place_order(text,text,text,text,text,jsonb,text,text,text) from public;
revoke all on function public.track_order(text,text) from public;
revoke all on function public.set_order_status(uuid,text) from public;
grant execute on function public.place_order(text,text,text,text,text,jsonb,text,text,text) to anon, authenticated;
grant execute on function public.track_order(text,text) to anon, authenticated;
grant execute on function public.set_order_status(uuid,text) to authenticated;

-- table access for the website (RLS above still decides who may do what)
grant usage on schema public to anon, authenticated;
grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;
grant select on public.settings to anon, authenticated;
grant update on public.settings to authenticated;
grant select, update, delete on public.orders to authenticated;
grant execute on function public.is_owner() to anon, authenticated;

-- ---------------------------------------------------------------------
-- 3) STORAGE: product photos (public) and payment screenshots (private)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public) values ('products', 'products', true)
on conflict (id) do update set public = true;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('proofs', 'proofs', false, 5242880, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg'];

drop policy if exists "Anyone can view product photos"  on storage.objects;
drop policy if exists "Owner can manage product photos" on storage.objects;
drop policy if exists "Customers can upload payment proofs" on storage.objects;
drop policy if exists "Owner can view payment proofs"   on storage.objects;
drop policy if exists "Owner can delete payment proofs" on storage.objects;

create policy "Anyone can view product photos" on storage.objects
  for select using (bucket_id = 'products');
create policy "Owner can manage product photos" on storage.objects
  for all to authenticated
  using (bucket_id = 'products' and public.is_owner())
  with check (bucket_id = 'products' and public.is_owner());
create policy "Customers can upload payment proofs" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'proofs' and name ~ '^[0-9a-f-]{36}\.jpg$');
create policy "Owner can view payment proofs" on storage.objects
  for select to authenticated using (bucket_id = 'proofs' and public.is_owner());
create policy "Owner can delete payment proofs" on storage.objects
  for delete to authenticated using (bucket_id = 'proofs' and public.is_owner());
