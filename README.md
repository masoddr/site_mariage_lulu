# Le Mariage des LULU

Site d'invitation pour le mariage de Lucie et Lucas — Domaine Verdé, forêt Royale
de Vacquiers, le 31 juillet 2027.

Le plan technique complet et l'ordre de développement sont dans [`devbook.md`](./devbook.md).
Les **sources envoyées par Lucie** — textes des mails recopiés tels quels, lien
du Drive des visuels, lien du Sheet des invités — sont dans
[`docs/sources-lucie.md`](./docs/sources-lucie.md). C'est la référence à relire
avant de toucher au contenu d'une page.

## Stack

| Brique | Version | Note |
|---|---|---|
| Astro | 7.x | `output: 'static'` + adapter Vercel, routes API en `prerender = false` |
| Tailwind CSS | 4.x | via le plugin `@tailwindcss/vite` (l'intégration `@astrojs/tailwind` est dépréciée) |
| Node | 24.x | version par défaut sur Vercel ; Node 20 y est désactivé depuis le 01/10/2026 |
| Hébergement | Vercel | fonctions serverless pour le mot de passe et le RSVP |

## Démarrage

```bash
nvm use            # lit .nvmrc → Node 24
npm install
cp .env.example .env   # puis renseigner les valeurs
npm run dev
```

## Scripts

| Commande | Rôle |
|---|---|
| `npm run dev` | serveur de développement |
| `npm run build` | build de production dans `dist/` |
| `npm run preview` | prévisualisation du build |
| `npm run check` | vérification des types Astro/TypeScript |

## Structure

```
docs/
  sources-lucie.md               mails et liens de Lucie, bruts (source de vérité du contenu)
  sources/invites-laique.csv     export du Sheet des invités
  sources/da-mariage-lulax/      dossier Illustrator du Drive (103 Mo, non versionné)
public/fonts/                    Billa Mount, convertie du .ttf du Drive
assets-source/                   visuels reçus de Lucie, jamais modifiés
  da/                            visuels de la DA (dont les SVG rastérisés)
  envelope/                      enveloppe fermée et ouverte
  dress-code/                    les 3 couleurs aquarellées
  decor/                         visuels du Drive pas encore utilisés
  shapes/                        archive : les 6 formes de l'ancienne lettre,
                                 conservées comme source d'origine, plus utilisées
scripts/
  prepare_assets.py              recadre les visuels -> src/assets/images/
  import_guests.py               CSV du Sheet -> src/data/guests.json
src/
  assets/images/                 généré par le script, consommé par astro:assets
  components/BackToHome.astro    lien de retour vers l'accueil
  components/Envelope.astro      enveloppe fermée (état initial de la porte)
  components/PasswordGate.astro  la porte : arche florale + champ mot de passe
  components/RsvpForm.astro      le formulaire de confirmation de présence
  components/home/               les 7 sections de la page d'accueil, dans l'ordre :
                                 Hero, InfosPratiquesSection, DomaineVerdeBand,
                                 PhotosSection, ProgrammeSection,
                                 DressCodeSection, RsvpSection
  components/da/art/             bibliothèque des 16 visuels de la DA de Lucie,
                                 un composant sans props par visuel (14 en SVG
                                 inliné, 2 trop lourds servis en <Image> :
                                 ArcheFlorale, CoinRoses — voir docs/sources-lucie.md)
  components/da/ScriptTitle.astro   primitive partagée : titre en Billa Mount
  components/da/SectionLink.astro   primitive partagée : lien d'une section
                                    vers sa page de détail
  data/guests.json               liste des invités (généré par import_guests.py)
  data/guests.ts                 accès typé à guests.json
  layouts/BaseLayout.astro       <html>, meta tags, styles globaux
  layouts/PageLayout.astro       gabarit des 5 pages internes (titre + retour)
  lib/session.ts                 jeton de session de la porte (signé, côté serveur)
  scripts/unlock.ts              câblage de la porte : POST, puis séquence
  scripts/opening-sequence.ts    l'animation d'ouverture en 3 mouvements (GSAP)
  pages/index.astro              la porte, puis les 7 sections (si déverrouillé)
  pages/partials/lettre.astro    fragment protégé : les 7 sections, servi après
                                 le mot de passe (403 sans session valide)
  pages/rsvp.astro               formulaire de confirmation de présence
  pages/a-venir.astro            page d'attente pour les photos
  pages/api/check-password.ts    POST — vérifie SITE_PASSWORD côté serveur
  pages/api/rsvp.ts              POST — enregistre le RSVP et envoie les mails
  styles/global.css              import Tailwind + tokens de la charte
  types.ts                       types métier (Guest, RsvpPayload…)
```

L'accueil n'est plus une lettre unique portant six formes cliquables : c'est
une longue page qui défile, précédée de la porte (mot de passe) et d'une
animation d'ouverture en trois mouvements qui dépose l'enveloppe dans le hero.

Depuis les retours de Lucie du 13/12/2026, **tout le contenu tient sur cette
seule page** : les pages `/infos-pratiques`, `/programme` et `/dress-code` ont
été supprimées et leurs textes repris en entier dans les sections
correspondantes. Seules `/rsvp` et `/a-venir` restent des pages à part, parce
qu'elles ne sont pas du contenu à lire. Voir devbook §1 et §2 pour le
détail.

### Retraitement des visuels

Les fichiers de Lucie arrivent sur des canvas surdimensionnés (jusqu'à 55 % de
marge transparente sur certains envois), ce qui casse la mise en page CSS. À
relancer à chaque nouvel envoi :

```bash
python scripts/prepare_assets.py
```

Le poids des images est géré par `astro:assets` au build (WebP + `srcset`
responsive) : pas de conversion manuelle à faire.

Les visuels de la DA arrivent eux en SVG : la procédure de conversion (SVGO,
et rastérisation en PNG pour les deux fichiers trop lourds) est décrite dans
[`docs/sources-lucie.md`](./docs/sources-lucie.md).

## Variables d'environnement

Déclarées dans `astro.config.mjs` (`env.schema`) et donc typées via
`astro:env/server`. Voir [`.env.example`](./.env.example) pour la liste.

## État d'avancement

Suit l'ordre du devbook §4.

- [x] 1. Scaffold Astro + Tailwind + adapter Vercel
- [x] 2. Conversion du Sheet en `src/data/guests.json` (liste provisoire)
- [x] 3. Page d'accueil (la porte, puis les 7 sections de la DA)
- [x] 4. Route `/api/check-password` + déverrouillage côté client
- [x] 5. Timeline GSAP de la séquence d'ouverture (3 mouvements)
- [x] 6. Contenu des pages Infos pratiques, Programme, Dress code, À venir
- [x] 7. Formulaire RSVP + `/api/rsvp` + stockage Google Sheet.
      **Les mails de confirmation sont désactivés** (décision du 15/12/2026) :
      ils demandaient de vérifier un domaine chez Resend à côté de la
      messagerie IONOS existante. Le code reste en place et dormant dans
      `src/lib/notify.ts` — renseigner `RESEND_API_KEY` et `NOTIFY_EMAIL`
      dans Vercel suffit à tout rallumer.
- [ ] 8. Tests responsive (version allégée de l'animation sur mobile)
- [ ] 9. Achat et configuration DNS du domaine sur Vercel

### Reste à fournir par Lucie

- La photo du domaine initialement prévue en fond d'accueil n'a plus d'usage :
  la DA l'a remplacée par le fond crème et l'arche florale. À confirmer avec
  Lucie si elle doit servir ailleurs — voir
  [`docs/sources-lucie.md`](./docs/sources-lucie.md), « Ce qui manque encore ».
- Une **version retina de l'arche florale** : son candidat 2× est trop lourd
  (520 Ko), la porte l'affiche donc en 1× sur les écrans à forte densité. Le
  correctif est au niveau de l'asset, détaillé dans `docs/sources-lucie.md`.
- La **liste définitive des invités** : celle importée est provisoire (90 noms,
  aucun email, 4 entrées du type « sa meuf ? » à clarifier). Détail des
  ambiguïtés dans [`docs/sources-lucie.md`](./docs/sources-lucie.md).

### Décisions en attente

- Les pages internes (`/rsvp`, `/a-venir`) ne sont **pas** protégées par le
  mot de passe : seule l'accueil l'est. À arbitrer si les URLs ne doivent pas
  être partageables.
- Le poids de la page déverrouillée (~443 Ko de HTML, dont ~390 Ko de SVG
  inliné, non mis en cache car `Cache-Control: private, no-store`) est un
  compromis assumé et non un oubli — raisonnement dans
  [`docs/sources-lucie.md`](./docs/sources-lucie.md).
- `src/pages/_gate.test.ts` est un fichier de test logé dans un répertoire
  routé par Astro. Il échappe au routage grâce au préfixe `_`, mais s'appuie
  sur cette convention plutôt que de simplement vivre hors de `src/pages/`.
  À déplacer dans un répertoire non routé lors d'une prochaine passe (hérité
  de la tâche 9 du plan de refonte de l'accueil).
