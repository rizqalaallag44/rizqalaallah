-- ============================================================
-- 05_seed_demo.sql  (OPTIONAL)
-- A handful of categories and pieces so the shop is not empty on
-- the first visit. No photos: add those from Admin > Produits.
-- Delete everything it created with the last statement in this file.
-- ============================================================

insert into public.categories (slug, name_fr, name_ar, position) values
  ('robes',      'Robes',          'فساتين',      1),
  ('caftans',    'Caftans',        'قفاطين',      2),
  ('chemises',   'Chemises',       'قمصان',       3),
  ('sur-mesure', 'Sur mesure',     'على المقاس',  4)
on conflict (slug) do nothing;

insert into public.products (slug, category_id, name_fr, name_ar, description_fr, description_ar, price, compare_at, weight_kg, position)
select 'robe-brodee-main', c.id,
       'Robe brodée à la main', 'فستان مطرز يدويًا',
       E'Coupe droite, col rond, broderie au fil de soie réalisée à la main.\nDoublure coton. Se lave à froid.',
       E'قصّة مستقيمة، ياقة دائرية، تطريز بخيط الحرير باليد.\nبطانة قطنية. يُغسل بماء بارد.',
       9500, 11000, 0.8, 1
from public.categories c where c.slug = 'robes'
on conflict (slug) do nothing;

insert into public.products (slug, category_id, name_fr, name_ar, description_fr, description_ar, price, weight_kg, position)
select 'caftan-velours', c.id,
       'Caftan velours', 'قفطان مخمل',
       'Velours épais, passementerie dorée cousue à la main, fermeture par boutons tissu.',
       'مخمل سميك، شريط مذهّب مخيط باليد، إغلاق بأزرار قماشية.',
       18000, 1.4, 2
from public.categories c where c.slug = 'caftans'
on conflict (slug) do nothing;

insert into public.products (slug, category_id, name_fr, name_ar, description_fr, description_ar, price, weight_kg, position)
select 'chemise-lin', c.id,
       'Chemise en lin', 'قميص كتان',
       'Lin lavé, coupe ample, coutures anglaises. Pièce cousue à la commande.',
       'كتان مغسول، قصّة واسعة، خياطة إنجليزية. تُخاط عند الطلب.',
       5400, 0.4, 3
from public.categories c where c.slug = 'chemises'
on conflict (slug) do nothing;

-- Sizes and colours for the two pieces that have options.
insert into public.product_variants (product_id, size, color_fr, color_ar, color_hex, stock)
select p.id, s.size, v.fr, v.ar, v.hex, null
from public.products p
cross join (values ('S'), ('M'), ('L'), ('XL')) as s(size)
cross join (values ('Beige', 'بيج', '#C8B08F'), ('Noir', 'أسود', '#1C1811')) as v(fr, ar, hex)
where p.slug = 'robe-brodee-main';

insert into public.product_variants (product_id, size, color_fr, color_ar, color_hex, stock)
select p.id, s.size, 'Écru', 'عاجي', '#EDE2CE', null
from public.products p
cross join (values ('M'), ('L'), ('XL')) as s(size)
where p.slug = 'chemise-lin';

-- ------------------------------------------------------------
-- To wipe the demo data later:
--
--   delete from public.products where slug in
--     ('robe-brodee-main', 'caftan-velours', 'chemise-lin');
--   delete from public.categories where slug in
--     ('robes', 'caftans', 'chemises', 'sur-mesure');
-- ------------------------------------------------------------
