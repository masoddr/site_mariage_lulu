# Site "Le Mariage des LULU" — Plan technique + prompt de démarrage pour Cursor

## 0. Décisions de stack (avant de lancer Cursor)

| Sujet | Choix recommandé | Pourquoi |
|---|---|---|
| Framework | **Astro** (déjà décidé) | Bon fit : site majoritairement statique, quelques îlots interactifs |
| Animation enveloppe/lettre | **GSAP** (vanilla TS, pas besoin de React) | C'est LE standard pour des séquences chorégraphiées (timelines, easing physique). Rendu "premium", pas de rendu "vieux HTML" tant qu'on soigne l'easing et le stagger. Reste léger, s'intègre nativement dans un `<script>` Astro sans framework UI. |
| Style | **Tailwind CSS 4**, via le plugin `@tailwindcss/vite` | Rapide à mettre en place avec Astro, évite le CSS qui traîne. ⚠️ L'ancienne intégration `@astrojs/tailwind` est **dépréciée** et ne cible que Tailwind 3 : elle ne recevra pas de support Astro 6+. Tailwind 4 se configure en CSS (bloc `@theme` dans `global.css`), il n'y a plus de `tailwind.config.js`. |
| Rendu | **Astro en `output: 'static'`** + adapter Vercel | Il te faut un backend léger pour : (1) vérifier le mot de passe côté serveur, (2) traiter le formulaire RSVP et envoyer les mails. ⚠️ Le mode `hybrid` a été **supprimé dans Astro 5** : il a été fusionné dans `static`, qui a désormais son comportement. Concrètement, tout est pré-rendu par défaut et chaque route qui a besoin du serveur porte `export const prerender = false`. L'adapter reste obligatoire. |
| Runtime | **Node 24** (`.nvmrc` + `package.json#engines`) | Version par défaut sur Vercel, et Astro 7 exige Node ≥ 22.12. ⚠️ Node 20 est **désactivé sur Vercel depuis le 01/10/2026** : ne pas partir dessus. |
| Emails | **Resend** (API simple, bon niveau gratuit) | Plus simple qu'un SMTP/Nodemailer à configurer, s'intègre en 5 lignes dans une route API Astro |
| Stockage des réponses RSVP | Un simple **Google Sheet** (via API) ou une petite base **Supabase/Turso** | Pour ne pas dépendre uniquement des emails pour savoir qui a répondu. Commence simple : Google Sheet si tu veux zéro infra, Supabase si tu veux une vraie base + un futur tableau de bord |
| Données invités (nom, hébergement) | Fichier **JSON généré une fois depuis ton Excel** | Sert à peupler la liste déroulante ET à savoir si la personne est "grisée" (déjà à l'hôtel) |
| Hébergement du site | **Vercel** | Adapter Astro officiel, domaines custom faciles, fonctions serverless incluses |

Un point important sur le mot de passe : ne mets jamais le mot de passe en clair dans le JS client (n'importe qui peut l'ouvrir dans l'inspecteur). Il doit être vérifié côté serveur (route API Astro) contre une variable d'environnement, qui renvoie un token/flag si c'est bon.

Les variables d'environnement passent par `astro:env` (schéma déclaré dans `env.schema` de `astro.config.mjs`) plutôt que par `import.meta.env` brut : elles sont ainsi typées, validées, et les secrets marqués `access: 'secret'` ne peuvent pas fuiter dans le bundle client.

À savoir aussi : la protection CSRF d'Astro (`security.checkOrigin`) est **active par défaut** et renvoie 403 sur un POST dont l'en-tête `Origin` ne correspond pas au site. C'est transparent pour un `fetch` depuis le site lui-même, mais ça explique un 403 si tu testes une route au curl sans cet en-tête.

---

## 1. Choréographie de la page d'accueil (le morceau délicat)

**Révisé par la DA de Lucie (spec du 2026-12-04) : la lettre unique et ses six formes cliquables sont abandonnées.** La page d'accueil est désormais une longue page qu'on fait défiler, précédée d'une porte (mot de passe) et d'une animation d'ouverture en trois mouvements qui pose l'enveloppe dans le hero. Ce qui suit décrit l'implémentation réelle ; voir `src/scripts/opening-sequence.ts` pour le détail technique.

1. **État initial (porte verrouillée)** : fond crème avec l'arche florale aquarellée (`ArcheFlorale.astro`, rastérisée depuis `Fichier 3.svg`) derrière l'enveloppe fermée, champ mot de passe. **À confirmer avec Lucie** : le brief d'origine attendait une photo du domaine en fond d'accueil ; la DA l'a remplacée par ce fond crème + arche, mais aucun arbitrage explicite n'a été tracé avec Lucie sur cet abandon — voir `docs/sources-lucie.md`, section « Ce qui manque encore ».
2. **Mot de passe correct** → une timeline GSAP unique (`gsap.timeline()`), construite dans `opening-sequence.ts`, enchaîne trois mouvements sans à-coups :
   - **Mouvement 1** : l'arche florale s'efface, l'enveloppe (déjà montée, invisible) apparaît en fondu.
   - **Mouvement 2** : le rabat de l'enveloppe pivote (`rotateX`, `transform-origin: top`) et la carte sort de la pochette.
   - **Mouvement 3** : l'enveloppe s'envole (FLIP) jusqu'à son emplacement réservé dans le hero, puis les sections de la page se révèlent.
   - Aucun easing `linear` nulle part : c'est ce qui donnerait le rendu "robotique/old-school" qu'on veut éviter.
3. Respecter `prefers-reduced-motion` : si activé, on saute directement à l'état final — page complète affichée, sans animation.
4. **Les sept sections de la page** (voir §2) ne sont plus des "formes" sorties d'une enveloppe : ce sont des blocs de contenu empilés verticalement, chacun suivant un crop de `docs/sources/da/`, menant chacun vers sa page de détail existante via un lien (sauf la section RSVP, qui en plus de son lien porte l'appel à agir). Chaque page de détail revient à l'accueil.
5. Sur les cinq pages liées (`/rsvp`, `/infos-pratiques`, `/dress-code`, `/programme`, `/a-venir`), un lien de retour cohérent vers l'accueil est prévu (`BackToHome.astro`, posé par `PageLayout.astro`).

---

## 2. Structure de pages

```
/                → page d'accueil : porte (mot de passe) + animation d'ouverture + 7 sections défilantes
/rsvp            → formulaire de confirmation (lien depuis la section RSVP)
/infos-pratiques → infos pratiques + liste d'hébergements à proximité (lien depuis la section Infos pratiques)
/dress-code      → dress code (lien depuis la section Dress code)
/programme       → programme du week-end (lien depuis la section Programme)
/a-venir         → page d'attente pour les photos du mariage, publiées après coup (lien depuis la section Photos)
```

Les sept sections de l'accueil, dans leur ordre d'affichage, sont `Hero`, `InfosPratiquesSection`, `DomaineVerdeBand`, `PhotosSection`, `ProgrammeSection`, `DressCodeSection`, `RsvpSection` (voir `src/pages/partials/lettre.astro`, qui les assemble). `DomaineVerdeBand` est purement illustratif, sans lien.

Le retour vers `/` depuis chaque page liée est assuré par le layout partagé (pas de formes "Programme"/"Invit" non cliquables : ce concept n'existe plus).

---

## 2bis. Organisation des assets

**Les six "formes" (`presence.png`, `infos-pratiques.png`, `dress-code.png`, `appareil-photo.png`, `programme.png`, `invit.png`) ont disparu avec la lettre (§1) : `src/assets/images/shapes/` a été supprimé en tâche 11.** Les visuels de la DA de Lucie (arche florale, coin de roses, enveloppe, etc.) vivent désormais sous `src/assets/images/da/` et `src/assets/images/envelope/`, voir `docs/sources-lucie.md`. Ce qui suit, sur le pipeline de préparation, reste valable pour l'enveloppe et les visuels encore en service :

```
assets-source/            visuels reçus de Lucie, jamais modifiés (source de vérité)
  envelope/                 enveloppe-fermee.png, enveloppe-ouverte.png
  da/                       visuels de la DA (dont les rastérisations SVGO→PNG, voir docs/sources-lucie.md)

src/assets/images/        régénéré par scripts/prepare_assets.py, consommé par astro:assets
```

⚠️ Les fichiers de Lucie sont exportés sur des canvas surdimensionnés : jusqu'à **55 % de `presence.png` n'est que de la marge transparente**. Cette marge devient de la surface invisible en CSS et casse silencieusement toute mise en page. `scripts/prepare_assets.py` recadre chaque visuel sur sa boîte englobante opaque. À relancer à chaque nouvel envoi de Lucie :

```bash
python scripts/prepare_assets.py
```

⚠️ `enveloppe-fermee.png` embarque aussi une **ombre portée claire incrustée** dans le PNG (15 % du visuel, beige). Elle passe pour une ombre sur fond blanc, mais devient un halo blanc sur le fond sombre de l'accueil. Le script la retire (seuillage du canal alpha, voir `ALPHA_CUTOFFS`) et `Envelope.astro` la remplace par une vraie ombre CSS sombre, qui reste correcte quel que soit le fond.

⚠️ Les mariés sont **Lucie et Lucas** (LUcie + LUcas = LULU), pas « Ludo ». Le contenu "programme" et "invit" des anciennes formes vit maintenant dans les composants dédiés (`ProgrammeSection.astro`, page `/programme`, `Hero.astro`) ; "Infos pratiques" et "Dress code" ont depuis reçu leur texte définitif de Lucie, repris dans `docs/sources-lucie.md`.

### Poids des images : rien à faire à la main

La conversion WebP manuelle avec fallback `<picture>` n'est **plus nécessaire**. Les visuels sont importés depuis `src/assets/`, donc `astro:assets` s'en charge au build : conversion WebP, `srcset` responsive et `width`/`height` posés pour éviter le décalage de mise en page. Il suffit d'utiliser le composant `<Image>` plutôt qu'une balise `<img>`.

La configuration se trouve dans le bloc `image` de `astro.config.mjs` (`layout: 'constrained'`, `objectFit: 'contain'` car les découpes transparentes ne doivent jamais être rognées).

---

## 3. Formulaire RSVP — logique

- Liste déroulante des noms → chargée depuis `guests.json` (généré depuis ton Excel).
- Chaque entrée de `guests.json` a un champ `hebergement: "hotel" | "libre"`.
  - Si `"hotel"` → le select hébergement est affiché mais désactivé (griséé), valeur pré-remplie "Logement à l'hôtel".
  - Si `"libre"` → select actif avec les 2 options (tente sur le domaine / je cherche moi-même à proximité, avec renvoi vers Infos Pratiques).
- Soumission → route API Astro (`POST /api/rsvp`) qui :
  1. valide les données,
  2. enregistre la réponse (Google Sheet ou Supabase),
  3. envoie un mail à l'invité (email qu'il a renseigné) + un mail à Lucie, via Resend.

---

## 4. Ordre de développement conseillé (à donner à Cursor, étape par étape — ne pas tout demander d'un coup)

1. ~~Scaffold du projet Astro + Tailwind + adapter Vercel, structure de dossiers ci-dessus.~~ ✅ **Fait** (commit `906d0c5`).
2. Conversion du fichier Excel en `src/data/guests.json` (script one-shot, pas besoin de l'automatiser).
3. ~~Page d'accueil : mise en place statique de l'enveloppe (sans animation, sans mot de passe) pour valider le layout et les assets.~~ ✅ **Fait**. Les deux états de la séquence sont posés l'un après l'autre sur la page pour être vérifiables à l'œil ; l'étape 5 en fera un seul écran.
4. Route API `/api/check-password` + logique client (fetch, gestion des erreurs, état "déverrouillé" en `sessionStorage`).
5. Timeline GSAP de la séquence d'ouverture (enveloppe → lettre → formes), en itérant sur les easings/timings.
6. Pages statiques : Infos pratiques, Dress Code, À venir (photos).
7. ~~Formulaire RSVP + route API `/api/rsvp` + intégration Resend + stockage des réponses.~~ ✅ **Fait**, avec deux réserves assumées : le stockage passe par les logs de fonction Vercel (`recordRsvp` dans `src/lib/notify.ts` est le seul point à changer pour basculer vers un Google Sheet), et la sauce est un champ libre tant que Lucie n'a pas envoyé la carte.
8. Tests responsive (l'animation d'enveloppe est le point le plus risqué en mobile — prévoir une version allégée sur petits écrans).
9. Achat + configuration DNS de `lemariagedeslulu` sur Vercel.

---

## 5. État du projet et charte

L'étape 1 (scaffold) est faite : voir le `README.md` pour l'arborescence réelle, les scripts et la liste de ce qui reste à fournir par Lucie.

### Charte graphique

Couleurs échantillonnées directement dans les visuels de Lucie et exposées comme tokens Tailwind dans `src/styles/global.css` :

| Token | Valeur | Origine |
|---|---|---|
| `forest` | `#374F35` | le vert du feuillage des visuels de Lucie (échantillonné à l'origine sur les 6 formes, depuis supprimées) |
| `forest-deep` | `#22301F` | variante sombre pour les contrastes |
| `kraft` | `#D4CAC1` | le papier de l'enveloppe |
| `paper` | `#E9E7E1` | l'ivoire du carton d'invitation |
| `ink` | `#1A1A18` | le texte |

### Dette connue, à reprendre

- **`src/pages/_gate.test.ts`** : un fichier de test logé dans un répertoire
  routé par Astro. Sous son nom d'origine (`gate.test.ts`) il était routé
  comme une page `/gate.test` et faisait échouer `npm run build` ; le préfixe
  `_` l'en exclut (convention Astro) et `vitest.config.ts` le capte toujours
  via `include: ['src/**/*.test.ts']`. Ça marche, mais ça repose sur une
  convention de nommage là où il suffirait que le fichier ne soit pas dans
  `src/pages/`. À déplacer dans un répertoire non routé (p. ex. `tests/` ou
  à côté de `src/lib/session.ts`, qu'il importe) lors d'une prochaine passe.

- **`--color-butter` et `--color-taupe`** sont déclarées dans `global.css` et
  vérifiées par `theme.test.ts`, mais aucune classe ne les utilise : ces
  couleurs vivent en attributs `fill` à l'intérieur des SVG de la DA. Le spec
  demandait les tokens ; le test défend aujourd'hui des tokens que rien ne
  consomme.

- **`FondRaye` (`ProgrammeSection.astro`)** est `absolute inset-x-0 top-0`
  avec `[&_svg]:h-auto`, donc la hauteur de la bande rayée suit son propre
  ratio d'aspect plutôt que celle de la section — elle peut s'arrêter trop
  tôt ou déborder selon le viewport. Cosmétique, à l'œil.

- **`assets-source/decor/`** est listé dans `README.md:51` mais n'existe pas
  sur le disque.

### Méthode de travail

On avance étape par étape plutôt qu'en un seul prompt géant : le code est bien plus propre quand chaque étape est isolée et vérifiable. Après chaque étape, valider avec `npm run build` et `npm run check` (0 erreur attendue) avant de passer à la suivante.
