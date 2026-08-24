-- ============================================================
-- Rizqalaallah — 02_rls.sql
-- Deny by default. The public (anon) key can read the catalogue and the
-- delivery grid, and nothing else. It can never read, edit or delete an
-- order — orders are created only through place_order() in 03_functions.sql.
-- ============================================================

alter table public.admin_users      enable row level security;
alter table public.categories       enable row level security;
alter table public.products         enable row level security;
alter table public.product_images   enable row level security;
alter table public.product_variants enable row level security;
alter table public.wilayas          enable row level security;
alter table public.communes         enable row level security;
alter table public.orders           enable row level security;
alter table public.order_items      enable row level security;
alter table public.blocked_phones   enable row level security;
alter table public.settings         enable row level security;

-- ---------- admin_users ----------
-- Rows are added by you in the Supabase dashboard only. Nobody can self-promote.
drop policy if exists admin_users_self on public.admin_users;
create policy admin_users_self on public.admin_users
  for select to authenticated using (user_id = auth.uid());

-- ---------- catalogue: public reads active rows, admin does everything ----------
drop policy if exists categories_public on public.categories;
create policy categories_public on public.categories
  for select to anon, authenticated using (is_active);

drop policy if exists categories_admin on public.categories;
create policy categories_admin on public.categories
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists products_public on public.products;
create policy products_public on public.products
  for select to anon, authenticated using (is_active);

drop policy if exists products_admin on public.products;
create policy products_admin on public.products
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists product_images_public on public.product_images;
create policy product_images_public on public.product_images
  for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id and p.is_active));

drop policy if exists product_images_admin on public.product_images;
create policy product_images_admin on public.product_images
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists product_variants_public on public.product_variants;
create policy product_variants_public on public.product_variants
  for select to anon, authenticated
  using (is_active and exists (select 1 from public.products p where p.id = product_id and p.is_active));

drop policy if exists product_variants_admin on public.product_variants;
create policy product_variants_admin on public.product_variants
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- delivery grid ----------
drop policy if exists wilayas_public on public.wilayas;
create policy wilayas_public on public.wilayas
  for select to anon, authenticated using (true);

drop policy if exists wilayas_admin on public.wilayas;
create policy wilayas_admin on public.wilayas
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists communes_public on public.communes;
create policy communes_public on public.communes
  for select to anon, authenticated using (true);

drop policy if exists communes_admin on public.communes;
create policy communes_admin on public.communes
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- orders: admin only. No anon policy at all. ----------
drop policy if exists orders_admin on public.orders;
create policy orders_admin on public.orders
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists order_items_admin on public.order_items;
create policy order_items_admin on public.order_items
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- anti-abuse ----------
drop policy if exists blocked_phones_admin on public.blocked_phones;
create policy blocked_phones_admin on public.blocked_phones
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- settings ----------
drop policy if exists settings_public on public.settings;
create policy settings_public on public.settings
  for select to anon, authenticated using (key = 'store');

drop policy if exists settings_admin on public.settings;
create policy settings_admin on public.settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ============================================================
-- Storage: product photos
-- ============================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880,
        array['image/jpeg','image/png','image/webp','image/avif'])
on conflict (id) do update
  set public = true,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg','image/png','image/webp','image/avif'];

drop policy if exists product_images_read on storage.objects;
create policy product_images_read on storage.objects
  for select to anon, authenticated using (bucket_id = 'product-images');

drop policy if exists product_images_write on storage.objects;
create policy product_images_write on storage.objects
  for insert to authenticated with check (bucket_id = 'product-images' and public.is_admin());

drop policy if exists product_images_delete on storage.objects;
create policy product_images_delete on storage.objects
  for delete to authenticated using (bucket_id = 'product-images' and public.is_admin());
