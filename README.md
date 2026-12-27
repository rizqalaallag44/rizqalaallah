# Rizqalaallah — mise en route

Boutique de couture, paiement à la livraison, 58 wilayas.
Stack : **Vite + React + TypeScript** (site statique) → **Netlify**, données et
authentification → **Supabase**. Pas de serveur à gérer.

---

## Ce dont vous avez besoin

- Un compte [Supabase](https://supabase.com) (gratuit pour commencer)
- Un compte [GitHub](https://github.com)
- Un compte [Netlify](https://netlify.com)
- Node.js 20+ si vous voulez lancer le site sur votre machine

---

## 1. Créer le projet Supabase

1. **New project**. Notez le mot de passe de la base, choisissez la région
   la plus proche (Frankfurt ou Paris pour l'Algérie).
2. Ouvrez **SQL Editor** et exécutez les fichiers du dossier `supabase/`
   **dans cet ordre**, un par un :

   | Fichier | Ce qu'il fait |
   |---|---|
   | `01_schema.sql` | Tables, index, séquence de références |
   | `02_rls.sql` | Sécurité ligne par ligne + bucket photos |
   | `03_functions.sql` | `place_order()` et `mark_exported()` |
   | `04_seed_geo.sql` | 58 wilayas + 1542 communes |
   | `05_seed_demo.sql` | *(facultatif)* 3 pièces d'exemple |

   Chaque fichier doit finir sur **Success**. S'il y a une erreur, corrigez-la
   avant de passer au suivant.

3. **Project Settings → API** : copiez `Project URL` et la clé `anon public`.

> La clé `anon` est publique, c'est normal : elle est inoffensive parce que
> RLS est actif sur toutes les tables. **Ne copiez jamais la clé `service_role`
> dans ce projet.**

---

## 2. Fermer les inscriptions et créer votre compte admin

C'est l'étape la plus importante. Sans elle, n'importe qui peut se créer un compte.

1. **Authentication → Sign In / Providers → Email** :
   - décochez **Enable email signups** (ou, dans les versions récentes,
     activez **Disable new user signups**)
   - laissez **Confirm email** activé
2. **Authentication → Users → Add user → Create new user** :
   votre e-mail, un mot de passe long, cochez *Auto Confirm User*.
3. Copiez l'`UID` de l'utilisateur créé, puis dans **SQL Editor** :

   ```sql
   insert into public.admin_users (user_id, email)
   values ('COLLEZ-L-UID-ICI', 'vous@exemple.com');
   ```

Se connecter ne suffit pas : il faut être dans `admin_users`. Pour retirer
quelqu'un de l'équipe, supprimez sa ligne — c'est immédiat.

---

## 3. Lancer le site sur votre machine (facultatif)

```bash
npm install
cp .env.example .env
# collez VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY dans .env
npm run dev
```

Boutique : http://localhost:5173 — Administration : http://localhost:5173/admin

---

## 4. Mettre en ligne

### GitHub

```bash
git init
git add .
git commit -m "Rizqalaallah v1"
git branch -M main
git remote add origin https://github.com/VOTRE-COMPTE/rizqalaallah.git
git push -u origin main
```

`.env` est déjà ignoré par `.gitignore` : vos clés ne partent pas sur GitHub.

### Netlify

1. **Add new site → Import an existing project → GitHub** → choisissez le dépôt.
2. Netlify lit `netlify.toml` : build `npm run build`, dossier `dist`. Ne changez rien.
3. **Site configuration → Environment variables** → ajoutez :
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. **Deploy**. Les variables ne sont lues qu'au build : après les avoir
   ajoutées, relancez un déploiement (**Trigger deploy → Clear cache and deploy site**).

### Nom de domaine

**Domain management → Add a domain** → `rizqalaallah.com`, puis suivez les
instructions DNS. Le HTTPS est automatique. L'administration se trouve alors
sur `rizqalaallah.com/admin`.

### Dernière étape côté Supabase

**Authentication → URL Configuration → Site URL** : mettez `https://rizqalaallah.com`.

---

## 5. Avant la première vente

- [ ] **Admin → Livraison** : remplacez les tarifs. Ceux du fichier de départ
      sont des estimations par zone, pas vos vrais prix. Coupez le « bureau »
      dans les wilayas où votre agence n'a pas de point relais.
- [ ] **Admin → Réglages** : téléphone affiché, Instagram, bandeau d'annonce.
- [ ] **Admin → Produits** : vos pièces et vos photos (portrait 4:5, 5 Mo max).
- [ ] Supprimez les pièces de démonstration (voir la fin de `05_seed_demo.sql`).
- [ ] **Passez une vraie commande de bout en bout** et vérifiez qu'elle
      apparaît dans « Nouvelles ».
- [ ] Exportez-la vers Ecotrack et ouvrez le fichier : les codes wilaya et les
      noms de communes doivent correspondre à ce qu'attend l'agence.

---

## Le circuit d'une commande

```
Panier → Coordonnées → Wilaya → Mode → Frais calculés → Commande enregistrée
   → vous appelez le client
   → « Marquer confirmée »           (onglet À envoyer)
   → « Exporter vers Ecotrack »      (onglet Envoyées)
   → l'agence livre, encaisse
```

**Nouvelles** : jamais appelées.
**À envoyer** : confirmées au téléphone, pas encore transmises.
**Envoyées** : déjà dans un fichier d'export — elles ne reviendront jamais
dans un export suivant. C'est ce qui empêche les anciens acheteurs de se
mélanger aux nouveaux.

### L'export Ecotrack

Le bouton charge **votre** fichier `upload_ecotrack_v31.xlsx`
(dans `public/templates/`) et n'écrit que les lignes de données : en-têtes,
couleurs, largeurs de colonnes restent identiques. Si l'agence change son
modèle, remplacez simplement ce fichier — tant que l'ordre des colonnes ne
change pas, rien d'autre n'est à modifier.

| Colonne | Contenu |
|---|---|
| reference commande | `RZQ-26-00001` |
| code wilaya | 1 à 58, depuis votre fichier |
| adresse de livraison | l'adresse, ou `Stop desk — <commune>` |
| produit | `Robe brodée (M/Beige) x1 + Chemise (L) x2` |
| poids (kg) | somme des poids unitaires × quantités |
| montant du colis | total **avec** livraison (case décochable) |
| STOP DESK | `OUI` si retrait au bureau |

> **Vérifiez votre contrat** : si l'agence ajoute elle-même ses frais,
> décochez « inclut les frais de livraison », sinon le client paie deux fois.

---

## Ce qui protège la boutique

| Menace | Réponse |
|---|---|
| Prix modifié dans le navigateur | Prix, frais et total recalculés par `place_order()` en base. Le navigateur n'envoie que des identifiants et des quantités. |
| Robots de spam | Champ piège invisible + rejet si le formulaire est envoyé en moins de 2,5 s |
| Faux numéros | Format `0[5-7]` + 8 chiffres, vérifié aussi en base |
| Flood de commandes | 3 commandes maximum par numéro toutes les 10 minutes |
| Récidivistes | Liste de numéros bloqués (Admin → Réglages), appliquée en base |
| Lecture des commandes | Aucune politique RLS pour le public : la clé anon ne peut lire aucune commande, même avec la référence |
| Compte admin détourné | Il faut être connecté **et** figurer dans `admin_users` |
| Double envoi au livreur | `mark_exported()` réserve les lignes de façon atomique |
| XSS, clickjacking | CSP stricte, `frame-ancestors 'none'`, `X-Content-Type-Options`, HSTS (`netlify.toml`) |
| Formule piégée dans un XLSX | Les cellules commençant par `=`, `+`, `-`, `@` sont neutralisées |

**Ce qui n'est pas couvert**, en toute franchise :

- Un attaquant qui change de numéro à chaque commande contourne la limite.
  Si le spam devient réel, ajoutez un CAPTCHA (Cloudflare Turnstile) — le point
  d'insertion est le champ `hp` du paiement et la vérification du payload dans
  `place_order()`.
- Pas de sauvegarde automatique au-delà de celle de Supabase. Sur le plan
  gratuit, la rétention est courte : exportez vos commandes régulièrement.
- Les photos du bucket sont publiques en lecture (nécessaire pour les afficher).
  N'y mettez rien de confidentiel.

---

## Modifier le site

| Envie | Fichier |
|---|---|
| Textes français / arabes | `src/lib/i18n.tsx` |
| Couleurs, polices, espacements | `src/styles.css` (variables en haut) |
| Logo | `public/logo.jpeg` (+ `logo-512.png`, `favicon.png`) |
| Règles anti-fraude | `supabase/03_functions.sql`, puis réexécutez la fonction |
| Modèle Ecotrack | `public/templates/upload_ecotrack_v31.xlsx` |

Après modification d'un fichier SQL, recollez son contenu dans le SQL Editor :
`create or replace function` remplace l'ancienne version sans rien casser.

---

## Structure

```
supabase/            les 5 fichiers SQL, à exécuter dans l'ordre
public/
  logo.jpeg          l'enseigne de l'atelier
  templates/         le modèle Ecotrack de l'agence
src/
  lib/               client Supabase, traductions, limites, utilitaires
  components/        en-tête, formulaire de commande, pied de page, éléments d’interface
  pages/             accueil, boutique, produit, commande, confirmation
  admin/             commandes, produits, livraison, réglages, export Ecotrack
netlify.toml         build + en-têtes de sécurité
```

---

## Problèmes courants

**La boutique est vide.** Les variables d'environnement Netlify manquent ou le
site n'a pas été redéployé depuis leur ajout.

**« Accès refusé » après connexion.** Votre `user_id` n'est pas dans
`admin_users`. Reprenez l'étape 2.

**Une commande est refusée avec « Réessayez ».** Trois commandes ont déjà été
envoyées depuis ce numéro en moins de dix minutes. Normal en test : utilisez un
autre numéro ou patientez.

**Les photos ne s'affichent pas.** Le bucket `product-images` doit être public :
réexécutez `02_rls.sql`.

**`/admin` renvoie une erreur 404 en production.** La règle de redirection SPA
de `netlify.toml` n'a pas été prise en compte — vérifiez que le fichier est bien
à la racine du dépôt.
