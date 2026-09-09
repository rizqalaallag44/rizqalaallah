-- ============================================================
-- 11_bulk_quantities.sql
--
-- Raises the per-line quantity ceiling from 20 to 500.
--
-- The old cap made a minimum order quantity above 20 impossible to satisfy:
-- a product set to "minimum 20" could not be bought at all, because the
-- customer could never exceed 20. The limit existed in four places and all
-- four had to move together.
--
-- Safe to re-run. This file is now the SOLE definition of place_order().
-- ============================================================

-- ------------------------------------------------------------
-- 1. A product may require up to 500 units per order.
-- ------------------------------------------------------------
alter table public.products
  drop constraint if exists products_min_quantity_check;

alter table public.products
  add constraint products_min_quantity_check
  check (min_quantity between 1 and 500);

-- ------------------------------------------------------------
-- 2. An order line may hold up to 500 units.
-- ------------------------------------------------------------
alter table public.order_items
  drop constraint if exists order_items_quantity_check;

alter table public.order_items
  add constraint order_items_quantity_check
  check (quantity between 1 and 500);

-- ------------------------------------------------------------
-- 3. place_order(): same ceilings, enforced server-side.
--    Per line 500, per order 2000 units across at most 20 lines.
-- ------------------------------------------------------------
create or replace function public.place_order(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_name     text := btrim(coalesce(payload->>'full_name', ''));
  v_phone    text := regexp_replace(coalesce(payload->>'phone', ''),  '[^0-9]', '', 'g');
  v_phone2   text := nullif(regexp_replace(coalesce(payload->>'phone2', ''), '[^0-9]', '', 'g'), '');
  v_wilaya   int  := nullif(payload->>'wilaya_code', '')::int;
  v_commune  text := btrim(coalesce(payload->>'commune', ''));
  v_method   text := coalesce(payload->>'delivery_method', '');
  v_address  text := btrim(coalesce(payload->>'address', ''));
  v_notes    text := left(btrim(coalesce(payload->>'notes', '')), 500);
  v_hp       text := btrim(coalesce(payload->>'hp', ''));
  v_elapsed  int  := coalesce(nullif(payload->>'elapsed_ms', '')::int, 0);
  v_items    jsonb := coalesce(payload->'items', '[]'::jsonb);

  v_w        public.wilayas%rowtype;
  v_fee      int;
  v_item     jsonb;
  v_product  public.products%rowtype;
  v_variant  public.product_variants%rowtype;
  v_qty      int;
  v_units    int := 0;
  v_subtotal int := 0;
  v_order_id uuid;
  v_ref      text;
  v_label    text;
begin
  if v_hp <> '' then
    raise exception 'REJECTED' using errcode = 'P0001';
  end if;
  if v_elapsed < 2500 then
    raise exception 'TOO_FAST' using errcode = 'P0001';
  end if;

  if char_length(v_name) < 3 or char_length(v_name) > 80 then
    raise exception 'BAD_NAME' using errcode = 'P0001';
  end if;
  if v_phone !~ '^0[5-7][0-9]{8}$' then
    raise exception 'BAD_PHONE' using errcode = 'P0001';
  end if;
  if v_phone2 is not null and v_phone2 !~ '^0[1-9][0-9]{7,8}$' then
    raise exception 'BAD_PHONE2' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.blocked_phones b where b.phone = v_phone) then
    raise exception 'PHONE_BLOCKED' using errcode = 'P0001';
  end if;
  if (select count(*) from public.orders o
      where o.phone = v_phone and o.created_at > now() - interval '10 minutes') >= 3 then
    raise exception 'RATE_LIMIT' using errcode = 'P0001';
  end if;

  select * into v_w from public.wilayas w where w.code = v_wilaya;
  if not found then
    raise exception 'BAD_WILAYA' using errcode = 'P0001';
  end if;

  if v_method = 'home' then
    if not v_w.home_enabled then raise exception 'METHOD_OFF' using errcode = 'P0001'; end if;
    v_fee := v_w.home_fee;
    if char_length(v_address) < 8 or char_length(v_address) > 200 then
      raise exception 'BAD_ADDRESS' using errcode = 'P0001';
    end if;
  elsif v_method = 'bureau' then
    if not v_w.bureau_enabled then raise exception 'METHOD_OFF' using errcode = 'P0001'; end if;
    v_fee := v_w.bureau_fee;
    v_address := '';
  else
    raise exception 'BAD_METHOD' using errcode = 'P0001';
  end if;

  -- Home delivery reaches any commune; a stop desk only exists in some.
  -- Checked here as well as in the UI, because a browser can send anything.
  if not exists (
    select 1 from public.communes c
     where c.wilaya_code = v_wilaya
       and lower(c.name) = lower(v_commune)
       and (v_method <> 'bureau' or c.stop_desk)
  ) then
    raise exception 'BAD_COMMUNE' using errcode = 'P0001';
  end if;

  if jsonb_typeof(v_items) <> 'array' or jsonb_array_length(v_items) = 0 then
    raise exception 'EMPTY_CART' using errcode = 'P0001';
  end if;
  if jsonb_array_length(v_items) > 20 then
    raise exception 'CART_TOO_BIG' using errcode = 'P0001';
  end if;

  v_ref := 'RZQ-' || to_char(now() at time zone 'Africa/Algiers', 'YY')
                  || '-' || lpad(nextval('public.order_ref_seq')::text, 5, '0');

  insert into public.orders (
    reference, full_name, phone, phone2, wilaya_code, wilaya_name, commune,
    delivery_method, address, notes, products_total, delivery_fee, total
  ) values (
    v_ref, v_name, v_phone, v_phone2, v_w.code, v_w.name_fr, v_commune,
    v_method::public.delivery_method, v_address, v_notes, 0, v_fee, 0
  ) returning id into v_order_id;

  for v_item in select * from jsonb_array_elements(v_items)
  loop
    v_qty := coalesce(nullif(v_item->>'quantity', '')::int, 0);
    if v_qty < 1 or v_qty > 500 then
      raise exception 'BAD_QTY' using errcode = 'P0001';
    end if;

    select * into v_product from public.products p
      where p.id = (v_item->>'product_id')::uuid and p.is_active;
    if not found then
      raise exception 'PRODUCT_UNAVAILABLE' using errcode = 'P0001';
    end if;

    -- bulk floor
    if v_qty < v_product.min_quantity then
      raise exception 'MIN_QTY' using errcode = 'P0001';
    end if;

    v_variant := null;
    if coalesce(v_item->>'variant_id', '') <> '' then
      select * into v_variant from public.product_variants pv
        where pv.id = (v_item->>'variant_id')::uuid
          and pv.product_id = v_product.id
          and pv.is_active
        for update;
      if not found then
        raise exception 'VARIANT_UNAVAILABLE' using errcode = 'P0001';
      end if;

      if v_variant.stock is not null then
        if v_variant.stock < v_qty then
          raise exception 'OUT_OF_STOCK' using errcode = 'P0001';
        end if;
        update public.product_variants
           set stock = stock - v_qty
         where id = v_variant.id;
      end if;
    elsif exists (select 1 from public.product_variants pv
                  where pv.product_id = v_product.id and pv.is_active) then
      raise exception 'VARIANT_REQUIRED' using errcode = 'P0001';
    end if;

    v_units    := v_units + v_qty;
    v_subtotal := v_subtotal + v_product.price * v_qty;
    v_label    := v_product.name_fr;

    insert into public.order_items (
      order_id, product_id, variant_id, product_name, size, color,
      unit_price, quantity, line_total, weight_kg
    ) values (
      v_order_id, v_product.id, v_variant.id, v_label,
      v_variant.size, v_variant.color_fr,
      v_product.price, v_qty, v_product.price * v_qty, v_product.weight_kg
    );
  end loop;

  if v_units > 2000 then
    raise exception 'CART_TOO_BIG' using errcode = 'P0001';
  end if;

  update public.orders
     set products_total = v_subtotal,
         total          = v_subtotal + v_fee
   where id = v_order_id;

  return jsonb_build_object(
    'reference',      v_ref,
    'products_total', v_subtotal,
    'delivery_fee',   v_fee,
    'total',          v_subtotal + v_fee
  );
end $$;

revoke all on function public.place_order(jsonb) from public;
grant execute on function public.place_order(jsonb) to anon, authenticated;

-- ------------------------------------------------------------
-- Check:
--   select conname, pg_get_constraintdef(oid)
--     from pg_constraint
--    where conname in ('products_min_quantity_check', 'order_items_quantity_check');
-- ------------------------------------------------------------
