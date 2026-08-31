-- ============================================================
-- Rizqalaallah — 03_functions.sql
--
-- mark_exported() only.
--
-- place_order() USED to live here, but it is now defined in
-- 07_min_quantity.sql, which is the single source of truth for it.
-- Keeping a second copy here was dangerous: re-running this file on a
-- fresh setup would have silently replaced the current function with an
-- older one that does not enforce per-product minimum quantities.
--
-- Run order on a clean database:
--   01_schema -> 02_rls -> 03_functions -> 04_seed_geo
--   -> 06_tarifs_ecotrack -> 07_min_quantity -> 08_telegram
--
-- 07 must come after this file: that is where place_order() is created.
-- ============================================================

-- ============================================================
-- Admin helper: stamp a batch of serious orders as exported, atomically.
-- Returns the rows that were actually stamped by THIS call, so two people
-- clicking Export at the same time can never ship the same order twice.
-- ============================================================
create or replace function public.mark_exported(order_ids uuid[])
returns table (id uuid, reference text)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_batch uuid := gen_random_uuid();
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN' using errcode = 'P0001';
  end if;

  return query
  update public.orders o
     set exported_at = now(), export_batch = v_batch
   where o.id = any(order_ids)
     and o.status = 'serious'
     and o.exported_at is null
  returning o.id, o.reference;
end $$;

revoke all on function public.mark_exported(uuid[]) from public;
grant execute on function public.mark_exported(uuid[]) to authenticated;
