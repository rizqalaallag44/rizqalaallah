-- ============================================================
-- Rizqalaallah — 01_schema.sql
-- Run this FIRST in Supabase → SQL Editor.
-- Money is stored as integer DZD (no decimals). Never use float for money.
-- ============================================================

create extension if not exists "pgcrypto";

-- ------------------------------------------------------------
-- Admin allow-list.  Being able to sign in is NOT enough to be an
-- admin: your auth user id must also exist in this table.
-- ------------------------------------------------------------
create table if not exists public.admin_users (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  email      text,
  created_at timestamptz not null default now()
);

-- Used by every RLS policy. SECURITY DEFINER so that reading admin_users
-- from inside a policy does not recurse into admin_users' own policy.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (select 1 from public.admin_users a where a.user_id = auth.uid());
$$;

-- ------------------------------------------------------------
-- Catalogue
-- ------------------------------------------------------------
create table if not exists public.categories (
  id         uuid primary key default gen_random_uuid(),
  slug       text not null unique,
  name_fr    text not null,
  name_ar    text not null default '',
  position   int  not null default 0,
  is_active  boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id             uuid primary key default gen_random_uuid(),
  slug           text not null unique,
  category_id    uuid references public.categories(id) on delete set null,
  name_fr        text not null,
  name_ar        text not null default '',
  description_fr text not null default '',
  description_ar text not null default '',
  price          int  not null check (price >= 0 and price <= 10000000),
  compare_at     int  check (compare_at is null or compare_at >= 0),
  weight_kg      numeric(5,2) not null default 1 check (weight_kg > 0 and weight_kg <= 100),
  -- Pieces sold in bulk: the customer cannot order fewer than this.
  min_quantity   int not null default 1 check (min_quantity between 1 and 20),
  is_active      boolean not null default true,
  position       int not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index if not exists products_category_idx on public.products (category_id);
create index if not exists products_active_idx   on public.products (is_active, position);

create table if not exists public.product_images (
  id         uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  url        text not null,
  position   int  not null default 0
);
create index if not exists product_images_product_idx on public.product_images (product_id, position);

-- One row per buyable combination. A product with no variants is sold as-is.
create table if not exists public.product_variants (
  id         uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  size       text,
  color_fr   text,
  color_ar   text,
  color_hex  text,
  -- NULL stock = made to order / unlimited. 0 = sold out.
  stock      int check (stock is null or stock >= 0),
  is_active  boolean not null default true
);
create index if not exists product_variants_product_idx on public.product_variants (product_id);

-- ------------------------------------------------------------
-- Geography + delivery pricing (editable from the admin panel)
-- ------------------------------------------------------------
create table if not exists public.wilayas (
  code           int primary key check (code between 1 and 58),
  name_fr        text not null,
  name_ar        text not null default '',
  home_enabled   boolean not null default true,
  home_fee       int not null default 0 check (home_fee >= 0 and home_fee <= 100000),
  bureau_enabled boolean not null default true,
  bureau_fee     int not null default 0 check (bureau_fee >= 0 and bureau_fee <= 100000)
);

create table if not exists public.communes (
  id          bigserial primary key,
  wilaya_code int not null references public.wilayas(code) on delete cascade,
  name        text not null,
  unique (wilaya_code, name)
);
create index if not exists communes_wilaya_idx on public.communes (wilaya_code);

-- ------------------------------------------------------------
-- Orders
-- ------------------------------------------------------------
create type public.delivery_method as enum ('home', 'bureau');
create type public.order_status    as enum ('new', 'serious', 'cancelled');

create sequence if not exists public.order_ref_seq start 1;

create table if not exists public.orders (
  id              uuid primary key default gen_random_uuid(),
  reference       text not null unique,
  full_name       text not null check (char_length(full_name) between 3 and 80),
  phone           text not null check (phone ~ '^0[5-7][0-9]{8}$'),
  phone2          text check (phone2 is null or phone2 ~ '^0[1-9][0-9]{7,8}$'),
  wilaya_code     int  not null references public.wilayas(code),
  wilaya_name     text not null,
  commune         text not null,
  delivery_method public.delivery_method not null,
  address         text not null default '',
  notes           text not null default '' check (char_length(notes) <= 500),
  products_total  int not null check (products_total >= 0),
  delivery_fee    int not null check (delivery_fee >= 0),
  total           int not null check (total >= 0),
  status          public.order_status not null default 'new',
  confirmed_at    timestamptz,
  -- Export bookkeeping: an order leaves for the agency exactly once.
  exported_at     timestamptz,
  export_batch    uuid,
  created_at      timestamptz not null default now()
);

create index if not exists orders_status_idx    on public.orders (status, created_at desc);
create index if not exists orders_ratelimit_idx on public.orders (phone, created_at desc);
create index if not exists orders_export_idx    on public.orders (status, exported_at);

create table if not exists public.order_items (
  id            uuid primary key default gen_random_uuid(),
  order_id      uuid not null references public.orders(id) on delete cascade,
  product_id    uuid references public.products(id) on delete set null,
  variant_id    uuid references public.product_variants(id) on delete set null,
  -- Snapshot: the order must stay readable after the product is edited or deleted.
  product_name  text not null,
  size          text,
  color         text,
  unit_price    int not null check (unit_price >= 0),
  quantity      int not null check (quantity between 1 and 20),
  line_total    int not null check (line_total >= 0),
  weight_kg     numeric(5,2) not null default 1
);
create index if not exists order_items_order_idx on public.order_items (order_id);

-- ------------------------------------------------------------
-- Anti-abuse
-- ------------------------------------------------------------
create table if not exists public.blocked_phones (
  phone      text primary key check (phone ~ '^0[5-7][0-9]{8}$'),
  reason     text not null default '',
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- Store settings (single-row key/value)
-- ------------------------------------------------------------
create table if not exists public.settings (
  key   text primary key,
  value jsonb not null
);

insert into public.settings (key, value) values
  ('store', jsonb_build_object(
      'phone', '0555 00 00 00',
      'phone2', '',
      'whatsapp', '',
      'instagram', '',
      'facebook', '',
      'tiktok', '',
      'announcement_fr', 'Livraison partout en Algérie — paiement à la livraison',
      'announcement_ar', 'التوصيل إلى جميع ولايات الوطن — الدفع عند الاستلام'
  )),
  ('ecotrack', jsonb_build_object('amount_includes_delivery', true))
on conflict (key) do nothing;

-- ------------------------------------------------------------
-- updated_at trigger
-- ------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists products_touch on public.products;
create trigger products_touch before update on public.products
  for each row execute function public.touch_updated_at();
