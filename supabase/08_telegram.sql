-- ============================================================
-- 08_telegram.sql
-- Sends a message to a Telegram group the moment an order is placed.
--
-- Runs entirely inside Postgres: no server, no edge function, nothing to
-- keep alive. The bot token lives in a `private` schema that PostgREST does
-- not expose, so it is never reachable from the browser.
--
-- BEFORE RUNNING: fill in the two values at the bottom of this file.
-- ============================================================

create extension if not exists pg_net with schema extensions;

-- ------------------------------------------------------------
-- A schema outside the API surface. Supabase only exposes `public`
-- (and whatever you add in Settings > API), so nothing here is readable
-- with the anon key, whatever the RLS policies say.
-- ------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from anon, authenticated;

create table if not exists private.secrets (
  key   text primary key,
  value text not null
);
revoke all on private.secrets from anon, authenticated;

-- ------------------------------------------------------------
-- The notifier.
--
-- Note this is a DEFERRED CONSTRAINT TRIGGER, which matters: place_order()
-- inserts the order with zero totals, then adds the items, then writes the
-- final amounts. A plain AFTER INSERT trigger would fire in the middle of
-- that and announce every order as 0 DA with no items. Deferring to commit
-- means we re-read the finished row.
-- ------------------------------------------------------------
create or replace function private.notify_new_order()
returns trigger
language plpgsql
security definer
set search_path = public, private, extensions, pg_temp
as $$
declare
  o        public.orders%rowtype;
  v_token  text;
  v_chat   text;
  v_items  text;
  v_msg    text;
begin
  select value into v_token from private.secrets where key = 'telegram_bot_token';
  select value into v_chat  from private.secrets where key = 'telegram_chat_id';
  if v_token is null or v_chat is null then
    return null;  -- not configured yet; never block an order over this
  end if;

  select * into o from public.orders where id = new.id;
  if not found then return null; end if;

  select string_agg(
           format('• %s%s ×%s', i.product_name,
                  coalesce(nullif(concat_ws('/', i.size, i.color), ''), '') ,
                  i.quantity),
           E'\n')
    into v_items
    from public.order_items i
   where i.order_id = o.id;

  v_msg :=
    '🧵 <b>Nouvelle commande</b>' || E'\n' ||
    '<b>' || o.reference || '</b>' || E'\n\n' ||
    '👤 ' || o.full_name || E'\n' ||
    '📞 <code>' || o.phone || '</code>' || E'\n' ||
    '📍 ' || o.commune || ', ' || o.wilaya_name ||
      ' (' || lpad(o.wilaya_code::text, 2, '0') || ')' || E'\n' ||
    '🚚 ' || case when o.delivery_method = 'home' then 'À domicile' else 'Stop desk' end || E'\n' ||
    case when o.address <> '' then '🏠 ' || o.address || E'\n' else '' end ||
    case when coalesce(o.notes,'') <> '' then '📝 ' || o.notes || E'\n' else '' end ||
    E'\n' || coalesce(v_items, '—') || E'\n\n' ||
    'Articles : ' || o.products_total || ' DA' || E'\n' ||
    'Livraison : ' || o.delivery_fee || ' DA' || E'\n' ||
    '💰 <b>Total : ' || o.total || ' DA</b>';

  -- pg_net is asynchronous: if Telegram is slow or down, the order is
  -- already committed and the customer never waits.
  perform net.http_post(
    url     := 'https://api.telegram.org/bot' || v_token || '/sendMessage',
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body    := jsonb_build_object(
                 'chat_id', v_chat,
                 'text', v_msg,
                 'parse_mode', 'HTML',
                 'disable_web_page_preview', true
               )
  );

  return null;
exception when others then
  -- A notification failure must never cost you an order.
  return null;
end $$;

revoke all on function private.notify_new_order() from anon, authenticated;

drop trigger if exists orders_notify_telegram on public.orders;
create constraint trigger orders_notify_telegram
  after insert on public.orders
  deferrable initially deferred
  for each row execute function private.notify_new_order();


-- ============================================================
-- FILL THESE IN, then run this file.
--
--   token   : from @BotFather after /newbot
--   chat_id : the group's id — negative, usually starts -100
-- ============================================================
insert into private.secrets (key, value) values
  ('telegram_bot_token', 'PASTE_BOT_TOKEN_HERE'),
  ('telegram_chat_id',   'PASTE_CHAT_ID_HERE')
on conflict (key) do update set value = excluded.value;


-- ------------------------------------------------------------
-- Test without placing a real order:
--
--   select net.http_post(
--     url := 'https://api.telegram.org/bot' ||
--            (select value from private.secrets where key='telegram_bot_token') ||
--            '/sendMessage',
--     headers := '{"Content-Type": "application/json"}'::jsonb,
--     body := jsonb_build_object(
--       'chat_id', (select value from private.secrets where key='telegram_chat_id'),
--       'text', 'Test Rizqalaallah ✅')
--   );
--
-- See what Telegram replied (pg_net logs every response):
--
--   select id, status_code, content
--     from net._http_response
--    order by id desc limit 5;
-- ------------------------------------------------------------
