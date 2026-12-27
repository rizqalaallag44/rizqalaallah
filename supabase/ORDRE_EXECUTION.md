# Ordre d'exécution des fichiers SQL

Coller chaque fichier dans **Supabase → SQL Editor**, puis **Run**.
Chaque fichier doit afficher **Success** avant de passer au suivant.

## Base de données neuve

| # | Fichier | Rôle |
|---|---|---|
| 1 | `01_schema.sql` | Tables, index, séquence des références |
| 2 | `02_rls.sql` | Sécurité ligne par ligne + bucket photos |
| 3 | `03_functions.sql` | `mark_exported()` |
| 4 | `04_seed_geo.sql` | 58 wilayas + 1542 communes |
| 5 | `06_tarifs_ecotrack.sql` | Tarifs réels de l'agence |
| 6 | `07_min_quantity.sql` | Colonne `min_quantity` |
| 7 | `08_telegram.sql` | Alertes Telegram — **remplir le token et le chat id avant** |
| 8 | `10_stopdesk_communes.sql` | Colonne `stop_desk` + communes avec agence |
| 9 | `11_bulk_quantities.sql` | Plafond des quantités à 500 |
| 10 | `12_min_total.sql` | **Dernier.** Minimum par produit sur le total, toutes couleurs confondues + `place_order()` final |

**`05_seed_demo.sql`** est facultatif : 3 pièces d'exemple pour tester.

**`09_communes_livrees.sql`** est obsolète. Il supprimait les communes non
desservies ; le fichier 10 a remplacé cette approche par un simple drapeau.
**Ne pas l'exécuter sur une base neuve.**

---

## Le piège à connaître

La fonction `place_order()` a été réécrite plusieurs fois. Elle existe dans
**07**, **10**, **11** et **12**.

**Seule celle du fichier 12 est correcte.** C'est pourquoi 12 passe en dernier :
il écrase les versions précédentes.

Réexécuter 07, 10 ou 11 après 12 ferait perdre silencieusement le minimum sur le
total (retour à « chaque ligne seule »), et pour 07 et 10 aussi le plafond à 500
et la vérification des points relais. Si cela arrive, il suffit de rejouer 12.

---

## Les plafonds de quantité vivent à quatre endroits

Pour changer la limite de 500, il faut modifier les quatre, sinon le site
propose des quantités que la base refuse :

1. Contrainte `products_min_quantity_check`
2. Contrainte `order_items_quantity_check`
3. `place_order()` — variables `v_qty` et `v_units`
4. `MAX_PER_LINE` dans `src/lib/limits.ts`

Les deux premiers sont dans `11_bulk_quantities.sql`. Le minimum par produit
(`min_quantity`) se compte sur le total de la commande, voir `12_min_total.sql`.

---

## Vérifier que tout est en place

```sql
-- Wilayas, communes, points relais
select w.code, w.name_fr,
       count(c.id)                            as communes,
       count(c.id) filter (where c.stop_desk) as avec_desk,
       w.home_enabled, w.home_fee,
       w.bureau_enabled, w.bureau_fee
  from public.wilayas w
  left join public.communes c on c.wilaya_code = w.code
 group by w.code, w.name_fr, w.home_enabled, w.home_fee,
          w.bureau_enabled, w.bureau_fee
 order by w.code;
```

Attendu : 58 wilayas, 1542 communes au total, 89 avec `stop_desk`.
Wilayas 49, 52, 54, 57 : `bureau_enabled = false`.
Wilaya 50 : les deux à `false`.

```sql
-- RLS active partout
select tablename, rowsecurity
  from pg_tables
 where schemaname = 'public'
 order by tablename;
```

Les 11 tables doivent afficher `true`.

```sql
-- Administrateurs autorisés
select * from public.admin_users;
```

```sql
-- Plafonds de quantité
select conname, pg_get_constraintdef(oid)
  from pg_constraint
 where conname in ('products_min_quantity_check', 'order_items_quantity_check');
```

Les deux doivent indiquer `between 1 and 500`.

---

## Remettre les commandes à zéro

```sql
delete from public.orders;
alter sequence public.order_ref_seq restart with 1;
```

Irréversible, et il n'y a pas de sauvegarde sur le plan gratuit.
