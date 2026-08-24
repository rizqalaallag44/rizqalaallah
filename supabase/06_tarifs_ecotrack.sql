-- ============================================================
-- 06_tarifs_ecotrack.sql
-- Real delivery tariffs from the agency's grid (À domicile / Stop desk).
-- Safe to re-run: it only updates the two fee columns.
--
-- NOTE: the grid supplied covers 57 wilayas. Code(s) [50] were
-- absent from it, so they are switched OFF below rather than left at a
-- guessed price. Set them in Admin > Livraison once you know the tariff.
-- ============================================================

update public.wilayas w
   set home_fee   = t.home,
       bureau_fee = t.bureau
  from (values
  (1, 1400, 1100),
  (2, 850, 450),
  (3, 1000, 700),
  (4, 850, 500),
  (5, 850, 500),
  (6, 750, 400),
  (7, 950, 600),
  (8, 1400, 1100),
  (9, 850, 450),
  (10, 850, 450),
  (11, 1800, 1400),
  (12, 950, 600),
  (13, 850, 500),
  (14, 850, 500),
  (15, 850, 450),
  (16, 700, 450),
  (17, 900, 600),
  (18, 850, 500),
  (19, 850, 450),
  (20, 900, 600),
  (21, 850, 500),
  (22, 850, 500),
  (23, 850, 500),
  (24, 900, 600),
  (25, 850, 450),
  (26, 850, 450),
  (27, 850, 500),
  (28, 850, 500),
  (29, 900, 600),
  (30, 1100, 800),
  (31, 850, 450),
  (32, 1100, 800),
  (33, 2000, 1700),
  (34, 850, 450),
  (35, 850, 450),
  (36, 950, 600),
  (37, 1800, 1400),
  (38, 850, 500),
  (39, 1100, 800),
  (40, 900, 600),
  (41, 900, 600),
  (42, 850, 450),
  (43, 850, 500),
  (44, 850, 450),
  (45, 1100, 800),
  (46, 900, 600),
  (47, 1100, 800),
  (48, 850, 500),
  (49, 1400, 1100),
  (51, 1000, 700),
  (52, 1400, 1100),
  (53, 1400, 1100),
  (54, 2000, 1700),
  (55, 1100, 800),
  (56, 2000, 1700),
  (57, 1100, 800),
  (58, 1300, 1000)
  ) as t(code, home, bureau)
 where w.code = t.code;

-- Not in the agency's grid: disable so no customer is quoted a wrong price.
update public.wilayas
   set home_enabled = false, bureau_enabled = false
 where code in (50);

-- Check the result:
--   select code, name_fr, home_fee, bureau_fee, home_enabled, bureau_enabled
--     from public.wilayas order by code;
