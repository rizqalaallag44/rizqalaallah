-- ============================================================
-- 09_communes_livrees.sql
-- Restrict the shop to the communes actually served by the agency:
-- 1542 -> 95. A customer whose commune is not listed cannot check
-- out, which is intended.
--
-- Written as four independent statements with no temporary table, because
-- the Supabase SQL Editor runs each statement in its own transaction.
-- Safe to re-run. Paste the whole file and press Run.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Delete every commune that is not on the served list.
--    Orders store their own copy of the commune name, so past orders and
--    past exports are unaffected.
-- ------------------------------------------------------------
delete from public.communes c
 where not exists (
   select 1
     from (values
    (1, 'Adrar'),
    (2, 'Boukadir'),
    (2, 'Chettia'),
    (2, 'Chlef'),
    (2, 'Tenes'),
    (3, 'Laghouat'),
    (4, 'Ain Beida'),
    (4, 'Ain Fekroune'),
    (4, 'Ain M''lila'),
    (4, 'Oum El Bouaghi'),
    (5, 'Barika'),
    (5, 'Batna'),
    (6, 'Akbou'),
    (6, 'Bejaia'),
    (7, 'Biskra'),
    (7, 'Zeribet El Oued'),
    (8, 'Bechar'),
    (9, 'Blida'),
    (10, 'Bouira'),
    (11, 'Tamanrasset'),
    (12, 'Tebessa'),
    (13, 'Ghazaouet'),
    (13, 'Maghnia'),
    (13, 'Tlemcen'),
    (14, 'Tiaret'),
    (15, 'Azazga'),
    (15, 'Tizi Ouzou'),
    (16, 'Bab Ezzouar'),
    (16, 'Bir Touta'),
    (16, 'Cheraga'),
    (16, 'Dar El Beida'),
    (16, 'Rais Hamidou'),
    (17, 'Ain Oussera'),
    (17, 'Djelfa'),
    (17, 'Messaad'),
    (18, 'Jijel'),
    (19, 'Ain Oulmane'),
    (19, 'El Eulma'),
    (19, 'Setif'),
    (20, 'Saida'),
    (21, 'Skikda'),
    (22, 'Sidi Bel Abbes'),
    (22, 'Telagh'),
    (23, 'Annaba'),
    (24, 'Guelma'),
    (25, 'Constantine'),
    (25, 'El Khroub'),
    (26, 'Medea'),
    (27, 'Mostaganem'),
    (28, 'M''sila'),
    (28, 'Sidi Aissa'),
    (29, 'Mascara'),
    (29, 'Sig'),
    (30, 'Ouargla'),
    (31, 'Bir El Djir'),
    (31, 'Oran'),
    (32, 'Bougtoub'),
    (32, 'El Bayadh'),
    (33, 'Illizi'),
    (34, 'Bordj Bou Arreridj'),
    (34, 'Ras El Oued'),
    (35, 'Boumerdes'),
    (36, 'El Tarf'),
    (37, 'Tindouf'),
    (38, 'Tissemsilt'),
    (39, 'El Oued'),
    (40, 'Kais'),
    (40, 'Khenchela'),
    (41, 'Souk Ahras'),
    (42, 'Kolea'),
    (42, 'Tipaza'),
    (43, 'Chelghoum Laid'),
    (43, 'Ferdjioua'),
    (43, 'Mila'),
    (44, 'Ain Defla'),
    (44, 'El Attaf'),
    (44, 'Khemis Miliana'),
    (45, 'Ain Safra'),
    (45, 'Mecheria'),
    (46, 'Ain Temouchent'),
    (47, 'Ghardaia'),
    (47, 'Metlili'),
    (48, 'Oued Rhiou'),
    (48, 'Relizane'),
    (49, 'Timimoun'),
    (50, 'Bordj Badji Mokhtar'),
    (50, 'Timiaouine'),
    (51, 'Ouled Djellal'),
    (52, 'Beni Abbes'),
    (53, 'In Salah'),
    (54, 'In Guezzam'),
    (55, 'Touggourt'),
    (56, 'Djanet'),
    (57, 'El M''ghair'),
    (58, 'El Meniaa')
     ) as s(wilaya_code, name)
    where s.wilaya_code = c.wilaya_code
      and lower(s.name) = lower(c.name)
 );

-- ------------------------------------------------------------
-- 2. Home delivery only: no stop desk in these wilayas.
-- ------------------------------------------------------------
update public.wilayas
   set bureau_enabled = false
 where code in (49, 52, 54, 57);

-- ------------------------------------------------------------
-- 3. Not served at all: absent from the agency's tariff grid.
-- ------------------------------------------------------------
update public.wilayas
   set home_enabled = false, bureau_enabled = false
 where code in (50);

-- ------------------------------------------------------------
-- 4. Everywhere else keeps both methods on.
-- ------------------------------------------------------------
update public.wilayas
   set home_enabled = true, bureau_enabled = true
 where code not in (49, 52, 54, 57, 50);

-- ------------------------------------------------------------
-- Check the result:
--
--   select w.code, w.name_fr, count(c.id) as communes,
--          w.home_enabled, w.bureau_enabled
--     from public.wilayas w
--     left join public.communes c on c.wilaya_code = w.code
--    group by w.code, w.name_fr, w.home_enabled, w.bureau_enabled
--    order by w.code;
-- ------------------------------------------------------------
