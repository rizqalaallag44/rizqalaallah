# Rizqalaallah — project handover

Paste this into a new conversation to restore full context.
Last updated: 25 August 2026.

---

## 1. What this is

**Rizqalaallah** (الرزق على الله) — an Algerian sewing atelier's online shop.
Cash on delivery only, no online payment, no customer accounts.

Live at `rizqalaallah.com`, admin at `admin.rizqalaallah.com`.

**Delivery model:** home delivery reaches all 1542 communes; stop desk only the 89 with
an agency counter (`communes.stop_desk`). The customer picks the method first, and the
commune list adapts. Wilayas 49/52/54/57 are home-only; wilaya 50 is not served.

**The order pipeline:**

```
Products → Cart → Customer info → Wilaya → Delivery method → Fee calculated
  → Order saved → Telegram alert → owner phones customer
  → "Confirmée" → Ecotrack xlsx export → COD agency delivers and collects
```

---

## 2. Stack

| Layer | Choice |
|---|---|
| Frontend | Vite + React 18 + TypeScript (static SPA) |
| Hosting | Vercel (Hobby) — `vercel.json` in repo. Netlify config also present and working |
| Database / auth / storage | Supabase (free tier) |
| Repo | GitHub, `rizqalaallag44/rizqalaallah`, branch `main` |
| Alerts | Telegram bot, driven from Postgres |

Two env vars only: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
Baked in at **build time** — added after a deploy means a white page until redeploy.

---

## 3. File layout

```
supabase/           8 SQL files, run in numeric order
  01_schema.sql       tables, indexes, order reference sequence
  02_rls.sql          RLS policies + storage bucket
  03_functions.sql    mark_exported() only
  04_seed_geo.sql     58 wilayas + 1542 communes
  05_seed_demo.sql    optional demo products
  06_tarifs_ecotrack.sql  real delivery tariffs
  07_min_quantity.sql min order qty (place_order here is SUPERSEDED by 10)
  09_communes_livrees.sql  superseded by 10 — do not run on a fresh setup
  10_stopdesk_communes.sql stop_desk flag (place_order here SUPERSEDED by 11)
  11_bulk_quantities.sql   qty ceiling 20 -> 500 + place_order()  [SOLE DEFINITION]
  08_telegram.sql     order notifications
public/
  logo.jpeg, logo-512.png, favicon.png, apple-touch-icon.png
  templates/upload_ecotrack_v31.xlsx    the agency's own template
src/
  lib/       supabase, i18n, limits, utils, host, image, receipt, store, tiktok
  components/ Layout, ui, Socials
  pages/     Home, Shop, ProductPage (includes the order form), Confirmation, Static
  admin/     AdminApp, Orders, Products, Delivery, Settings, ecotrack
```

---

## 4. Design

Palette taken from the workshop sign:

```
--ink #14110C   --iron #211D16   --brass #8A6F45
--parchment #F6EFE3   --line #D3C3A5   --muted #6B5F4B
```

Fonts: **Fraunces** (Latin display), **Karla** (Latin body), **Amiri** (Arabic body),
**Aref Ruqaa** (the header wordmark — Arabic in both languages).

Signature device: the **running stitch** — dashed rules as section dividers, a dashed
frame that appears over product photos on hover, dashed focus rings.

Languages: **French default**, Arabic optional with full RTL.

---

## 5. Security model

- RLS on all 11 tables, deny by default
- Anon can read **only** active catalogue + delivery grid. **No policy on orders at all** — the public key cannot read an order even with its reference
- Orders enter through one `SECURITY DEFINER` function, `place_order()`, which recomputes prices, delivery fees, totals and bulk minimums **from the database**. The browser sends only IDs and quantities, so a tampered request changes nothing
- Admin requires a Supabase login **and** a row in `admin_users`. Public signups are disabled
- Anti-fraud: Algerian phone regex `^0[5-7][0-9]{8}$`, hidden honeypot field, 2.5s minimum form fill time, max 3 orders per phone per 10 minutes, blocked-phone list — all enforced in the database
- Telegram bot token lives in a `private` schema that PostgREST does not expose
- Security headers in `vercel.json`: CSP, HSTS, frame-deny, nosniff, `noindex` on admin
- XLSX cells starting `= + - @` are neutralised against formula injection

---

## 6. Key implementation decisions

**Ecotrack export** loads the agency's real template from `public/templates/` at export
time and writes only data rows, so headers, fills, column widths all survive. Orders get
`exported_at` + `export_batch`; `mark_exported()` claims rows atomically, so the same
order can never ship twice. An "Envoyée" button marks an order sent without producing a
file, for parcels handed over by hand.

**Admin routing by hostname.** A Vercel rewrite cannot do this — it changes the server
path but the browser URL stays `/`, and React Router reads the browser URL. So
`src/lib/host.ts` detects `admin.*` on the client and mounts the panel at the root.

**Images compressed in-browser** before upload: 1400px long edge, WebP q82. A 12MP photo
lands at ~134 KB. Handles EXIF rotation, skips already-small files, flattens transparency.

**Receipt as a shareable JPG**, drawn on canvas rather than screenshotting the DOM.
1080px wide, opens the native share sheet on phones so customers send it to WhatsApp.

**Print stylesheet** strips all page furniture so one order prints on one A4 sheet.

---

## 7. Bugs found and fixed (do not reintroduce)

| Bug | Cause | Fix |
|---|---|---|
| Hero image a tall crop | `aspect-ratio: 1` + `object-fit: cover` on a square image | `width:100%; height:auto` |
| Content glued to screen edges on 4 pages | `padding: X 0 Y` shorthand on elements that also carry `.wrap`, resetting `padding-inline` to 0 | use `padding-block` |
| Every parcel exported as 1 kg | `Math.max(1, ...)` floor in the export | removed |
| Pale band between follow band and footer | `margin-top: 20px` on `.footer` showing page background | removed |
| `admin.` subdomain served the shop | server rewrite can't reach a client-side router | hostname detection in the client |
| Heading duplicated on homepage | eyebrow and `<h2>` used the same key | added `home.howSub` |

---

## 8. Current state

Done: shop, one-page product + order form (no cart), admin (orders/products/delivery/settings), 58 wilayas with
real tariffs, Ecotrack export, bulk minimum quantity, FR/AR with RTL, social links
(Facebook, Instagram, TikTok, WhatsApp, two phones), floating WhatsApp button, image
compression, shareable receipts, Arabic wordmark, Telegram alerts.

**Outstanding:**

1. **Product photos** — the biggest remaining gap; the design assumes photography
2. **Wilaya 50 (Bordj Badji Mokhtar)** — absent from the agency's tariff grid, so it is
   switched off. Ask whether they serve it
3. Delete the demo products and the "ossana" test item
4. Verify the Arabic checkout and the receipt image end to end — never seen rendered
5. 2FA on the Supabase login

**Known technical debt:**

1. `place_order()` is defined in **11_bulk_quantities.sql** — the only version to run.
   Older copies live in 07 and 10; 03 has none. On a fresh setup run
   01,02,03,04,06,07,08,10,11 in that order and skip 09 entirely.
   Quantity ceilings appear in four places (products constraint, order_items
   constraint, place_order, and `MAX_PER_LINE` in src/lib/limits.ts) — change all four
2. Orders list loads 500 rows and filters client-side. Search will silently miss older
   orders past ~500. Needs real pagination in a few months
3. `Products.tsx` is ~509 lines doing three jobs
4. One `dangerouslySetInnerHTML` (homepage headline). Safe now — renders an internal
   translation string — but becomes an XSS hole if headlines ever become admin-editable

---

## 9. Capacity

At 30 products, 100 visits/day, 30 orders/day:

- Supabase **database**: ~1 MB/month of orders against 500 MB — irrelevant
- Supabase **storage**: 90 photos ≈ 15 MB against 1 GB — years
- Supabase **bandwidth**: **~6–9 GB against 10 GB — the only tight limit.** Monthly reset,
  not cumulative. Check Usage monthly. If over: pay $25 for Pro (also gives backups), or
  generate smaller grid thumbnails (grid shows ~350px but downloads 1400px, so roughly a
  4× saving)
- Vercel: ~0.6 GB against 100 GB — never a concern

**Biggest real risk is no backups on Supabase free.** Keep every Ecotrack export file in a
backed-up folder — it is the only record of who bought what.

---

## 10. Deploying a change

```bash
git add .
git commit -m "message"
git push
```

Vercel rebuilds automatically. SQL changes are pasted into the Supabase SQL Editor;
`create or replace` makes re-running safe.

Tuning points: texts in `src/lib/i18n.tsx`, colours and fonts at the top of
`src/styles.css`, image compression in `DEFAULTS` in `src/lib/image.ts`, anti-fraud
rules in the `place_order` function inside `07_min_quantity.sql`.

## Update: no cart (one product = one order)
- The cart, its drawer and the /commande page were removed. The order form (`src/components/OrderForm.tsx`) sits at the bottom of each product page and sends a single item to `place_order()`. `/commande` redirects to `/boutique`.
- Colour: first in-stock colour is pre-selected; size is pre-selected only if the product has a single size.
- Quantity is an editable field. At the minimum or maximum the +/− buttons stay tappable and show an explanatory message (`p.minHit`, `p.maxHit`, `p.maxStock`) instead of silently doing nothing.
- A customer who wants two different products places two orders (the database accepts several lines, the UI no longer offers it).

## Update: minimum counts the product total
- `sql/12_min_total.sql` (run LAST, after 11): the minimum quantity of a product is checked on the sum across all its colours/sizes in the order (8 red + 5 blue = 13 passes a minimum of 10). `place_order()` in 12 is now the authoritative one. Re-running 07/10/11 afterwards brings back the per-line rule: re-run 12.
- Product page: one stepper per colour (or per size). With sizes AND colours: size buttons first, then one stepper per colour of that size; a small badge on each size shows how many pieces are already chosen. The order is sent as several lines.
- Deploy order matters: run 12 in Supabase BEFORE (or right after) pushing the new site, otherwise a mixed-colour order below the minimum in one colour is refused by the old function.
