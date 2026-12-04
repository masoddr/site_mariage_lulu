# Refonte de l'accueil en page d'atterrissage — conception

*4 décembre 2026 — décidé avec Massyl*

## Intention

Lucie a produit une direction artistique complète (`DA-Mariage-Lulax.ai`, un PDF
de 1568 × 15542 px, plus 16 SVG et une poignée de PNG). Elle y dessine un
accueil très différent de celui qu'on a aujourd'hui : non plus une lettre unique
portant six formes cliquables, mais **une longue page qui défile**, section par
section, chacune avec son titre calligraphié, son cadre et son fond.

Le but de ce chantier est d'amener l'accueil à cette forme, sans toucher au
contenu des pages internes, qui reste la référence.

**Pourquoi maintenant** : la DA est le premier document où Lucie décrit le site
comme un tout plutôt que comme un assemblage de visuels isolés. Tant que
l'accueil ne lui ressemble pas, chaque nouvel élément qu'elle envoie doit être
intégré au jugé.

**C'est réussi si** un invité qui arrive sur le site reconnaît la maquette de
Lucie, comprend d'un coup d'œil ce qu'il y a à savoir, et trouve sans chercher
où confirmer sa présence.

## Objectifs

- L'accueil suit l'ordre et la composition de la DA.
- Chaque section renvoie vers sa page existante, qui garde son contenu complet.
- Les visuels de Lucie (SVG et PNG) sont utilisés tels quels, pas réinterprétés
  en CSS.
- L'ouverture de l'enveloppe est conservée et débouche sur le hero.

## Non-objectifs

- **Réécrire le contenu des pages internes.** Les textes de
  `/infos-pratiques`, `/programme`, `/dress-code` et `/rsvp` viennent des mails
  de Lucie (`docs/sources-lucie.md`) et sont plus complets et plus à jour que
  ceux de la DA, qui est restée à l'état de brouillon — elle répète mot pour mot
  le même paragraphe sous « Infos Pratiques » et sous « Programme », et écrit
  « pâtex ou gnocchis ». **La DA fait foi pour la forme, `sources-lucie.md` pour
  le fond.**
- **Restyler les pages internes.** Elles gardent leur apparence actuelle ce
  tour-ci. Voir « Questions ouvertes ».
- Changer quoi que ce soit au formulaire RSVP, à l'écriture dans le Sheet, ou à
  la vérification du mot de passe côté serveur.

## Anti-objectifs

Ce qui ferait de ce chantier un échec même s'il fonctionne :

- **Lisser les sections vers une apparence commune.** Dans la DA elles ne se
  ressemblent pas, et c'est voulu : fond rayé et cartouche pour le Programme,
  cadre ornementé sur fond uni pour les Photos, croquis en filigrane pour le
  Dress Code, roses d'angle pour le RSVP. Un gabarit unique les trahirait.
- **Perdre l'ouverture de l'enveloppe.** C'est l'effet signature du site et le
  cœur du devbook §1.
- Faire grossir le poids de la page au point que l'accueil devienne lent sur un
  téléphone en 4G dans une forêt — c'est précisément le contexte d'usage.

## Où est la DA

Le `.ai` d'origine pèse 40 Mo et vit hors du dépôt. Il est découpé section par
section dans **`docs/sources/da/`** (8 JPEG, 856 Ko au total), nommés dans
l'ordre de lecture : `0-porte-mot-de-passe` … `7-confirmez-presence`. C'est la
référence visuelle du chantier — proportions, rythme vertical, position de
chaque élément. Le tableau de la section « Structure » ci-dessous ne fait que
lister ; **la composition se lit dans ces images**.

## Contraintes

- Astro 7 en `output: 'static'`, adaptateur Vercel, Node 24. L'accueil porte
  déjà `export const prerender = false` : son contenu dépend du cookie de
  session, et la lettre ne doit pas être lisible dans la source tant que le site
  est verrouillé. **Cette propriété doit survivre** à la refonte.
- Tailwind 4 configuré en CSS (bloc `@theme` de `src/styles/global.css`), pas de
  `tailwind.config.js`.
- GSAP en TypeScript vanilla, pas de framework UI.
- `prefers-reduced-motion` doit continuer à sauter l'animation.
- Les PNG passent par `python scripts/prepare_assets.py`, qui les recadre sur
  leur boîte opaque avant `src/assets/images/`. Le dossier source n'est jamais
  modifié.

## Approches

**A — Une section générique pilotée par les données.** Un `HomeSection.astro`
prenant `{titre, fond, cadre, extrait, href}`, alimenté par un
`src/data/home-sections.ts` sur le modèle de l'actuel `shapes.ts`. Réordonner
une section reviendrait à déplacer une ligne. *Écarté* : les sections de la DA
sont trop dissemblables ; le composant finirait en pile de conditions, ou
lisserait tout — ce qui est justement l'anti-objectif ci-dessus.

**B — Un composant par section, sur des primitives partagées.** ← **retenu**
Chaque section est maîtresse de sa mise en page, posée sur deux ou trois briques
communes. `index.astro` redevient une liste lisible de sept sections. On paie
sept fichiers au lieu d'un et un peu de répétition de classes entre eux ; en
échange chaque section peut être aussi singulière que la DA le demande.

**C — Tout inliner dans `index.astro`.** *Écarté* : la page ferait dans les 600
lignes et la logique de session s'y noierait.

Également envisagé puis abandonné : garder `Letter.astro` en l'adaptant. La
lettre et les six formes disparaissent entièrement de la DA ; la rafistoler
coûterait plus cher que de repartir des sections.

## Ce qui a été décidé

### Structure de l'accueil

Dans l'ordre de la DA :

| # | Section | Contenu | Mène à |
|---|---|---|---|
| 0 | Porte mot de passe | titre « Lucie & Lucas », cadre floral vert, champ | — |
| 1 | Hero | polaroïd + enveloppe ouverte + tournesol + pastille « 31 Juillet 2027 » + médaillon du lieu | — |
| 2 | Infos Pratiques | titre + extrait | `/infos-pratiques` |
| 3 | Bandeau Domaine Verdé | le logo seul sur fond crème | — |
| 4 | Photos | cadre ornementé, appareil photo, « Toutes les photos seront à retrouver ici » | `/a-venir` |
| 5 | Programme | fond rayé, cartouche, extrait | `/programme` |
| 6 | Dress Code | titre, croquis fontaine et escalier, extrait | `/dress-code` |
| 7 | Confirmez votre présence | cartouche jaune, clé, « Avant le 31/03/2027 » | `/rsvp` |

Chaque section 2 à 7 porte un **extrait** court, pas le texte intégral : la page
détaillée reste la destination. Le rédactionnel des extraits est laissé au
constructeur, tiré de `sources-lucie.md`.

À noter : la DA place le RSVP en bas de l'accueil, ce qui rejoint le mail de
Lucie (« le formulaire disponible en bas du site »). L'écart noté dans
`sources-lucie.md` se referme donc à moitié — il y a bien un appel en bas de
l'accueil, mais le formulaire lui-même reste sur `/rsvp`. Mettre à jour le
tableau « Écarts assumés » en conséquence.

### La porte

`docs/sources/da/0-porte-mot-de-passe.jpg` ne montre **aucune enveloppe** : un
fond crème, une arche botanique verte (`Fichier 3.svg`), le titre
« Lucie & Lucas » (`Fichier 2.svg`), et le libellé « Entrez votre mot de passe
ici : » au-dessus d'un champ à coins arrondis. C'est la porte à construire —
reprendre aussi ce libellé, qui remplace l'actuel « Mot de passe ».

Le fond dégradé vert sombre de `index.astro`, marqué « placeholder », disparaît
donc. Avec lui disparaissent `BACKDROP_RESTING_BRIGHTNESS` et le flou du
`backdrop` dans `opening-sequence.ts` : ils existaient pour assombrir une image
de fond derrière une lettre claire, et il n'y a plus ni l'une ni l'autre.
L'enchaînement devient un crème vers crème.

### L'ouverture

Trois temps, décidés avec Massyl :

1. **L'arche s'efface** et l'enveloppe entre à l'écran — c'est une phase
   nouvelle, à écrire ; elle n'existe pas aujourd'hui puisque l'enveloppe était
   déjà posée derrière le champ.
2. **L'enveloppe s'ouvre** : le rabat pivote, la carte « Lucie & Lucas » monte
   hors de la poche. Ces deux phases de `opening-sequence.ts` ne bougent pas.
   Cet état intermédiaire *est* déjà l'image du hero de la DA.
3. **L'enveloppe se repose à sa place dans le hero** pendant que le reste de la
   page se révèle dessous — au lieu de disparaître, de déplier une lettre plein
   écran et d'y faire atterrir six formes en stagger.

Conséquences sur le code :
- `SceneElements` perd `panel` et `shapes` ; `readScene()` ne doit plus échouer
  quand ils sont absents.
- `jumpToOpenState()` et le chemin `prefers-reduced-motion` posent directement
  la page dans son état final.
- Le mode `replay` (`/?animation`) et le mode `open` restent tels quels.
- Le partiel `/partials/lettre` reste le point d'entrée protégé par cookie, mais
  renvoie désormais les sections de l'accueil plutôt que la lettre. Le nom de la
  route peut rester, ou suivre le contenu — au choix du constructeur.

### Les visuels

Les 16 SVG sont déjà rangés dans `assets-source/da/`. Correspondances établies
en les rasterisant un par un :

| Fichier | Ce que c'est | Section |
|---|---|---|
| `Fichier 2.svg` | « Lucie & Lucas » calligraphié, olive `#696d47` | 0 |
| `Fichier 3.svg` | cadre ovale botanique vert | 0 |
| `Fichier 4.svg` | pastille dorée festonnée « 31 Juillet 2027 » | 1 |
| `Fichier 18.svg` | titre « Infos Pratiques », brun `#391d05` | 2 |
| `Fichier 15.svg` | logo « DOMAINE VERDÉ » (villa + cyprès) | 3 |
| `Fichier 7.svg` | cadre rectangulaire ornementé, taupe `#cdbdab` | 4 |
| `Fichier 16.svg` | titre « Photos » | 4 |
| `Fichier 8.svg` | titre « Programme » | 5 |
| `Fichier 19.svg` | fond rayé crème / beurre | 5 |
| `Fichier 9.svg` | cartouche crème vierge | 5 |
| `Fichier 14.svg` | titre « Dress Code » | 6 |
| `Fichier 13.svg` | croquis de fontaine | 6 |
| `Fichier 20.svg` | croquis d'escalier en fer forgé | 6 |
| `Fichier 11.svg` | cartouche jaune « Confirmez votre présence ici » | 7 |
| `Fichier 12.svg` | coin de roses dorées | 7 |
| `Fichier 10.svg` | clé ornementée + étiquette « L » | 7 |

Les PNG sont dans `/home/mouaddour/Documents/04_PERSO/images mariage lulu/` :

| Fichier | Taille | Usage |
|---|---|---|
| `polaroid.png` | 3789 × 4239 | hero |
| `enveloppe_ouverte_lucas_lucie.png` | 4658 × 6209 | hero (voir réserve ci-dessous) |
| `tournesol.png` | 1080 × 1350 | hero |
| `appareil photo.png` | 736 × 447 | section Photos |
| `Fichier 5.png` | 3603 × 4296 | médaillon « Domaine Verdé / Vacquiers, 31340 », texte déjà incrusté — à utiliser tel quel, aucune police à charger |

Règles d'intégration :
- **SVG** : inlinés en composants Astro, pour être recolorables et nets à toute
  échelle. Les titres portent un `role="img"` et un `aria-label` donnant le
  texte, puisque ce sont des lettres devenues tracés.
- Les SVG exportés d'Illustrator portent tous des blocs `<style>` génériques
  `.cls-1`, `.cls-2` : **ils se percutent dès que plusieurs sont inlinés dans la
  même page.** Les convertir en attributs `fill` lors du passage en composant.
- **Deux exceptions à l'inline** : `Fichier 12.svg` pèse 1 Mo et
  `Fichier 3.svg` 700 Ko. Les passer d'abord à SVGO ; si l'un reste au-dessus de
  60 Ko, le rasteriser via `prepare_assets.py` et le servir en `<Image>`. Ce
  sont des décors purement ornementaux : ni recoloration ni mise à l'échelle
  extrême ne sont en jeu, l'inline ne leur apporte rien.
- **PNG** : copiés dans `assets-source/`, passés par `prepare_assets.py`, puis
  servis par `<Image>` d'`astro:assets` avec `widths` et `sizes`, comme le fait
  déjà `dress-code.astro`. Astro s'occupe du WebP/AVIF et du `srcset`.
- Mettre à jour `docs/sources-lucie.md` : les SVG et ces PNG n'y sont plus
  « non exploités ».

**Réserve sur l'enveloppe du hero.** `enveloppe_ouverte_lucas_lucie.png` est une
enveloppe *ouverte*, à plat. L'animation, elle, a besoin des trois couches
découpées (`enveloppe-fermee-corps`, `enveloppe-fermee-rabat`, l'intérieur) que
`prepare_assets.py` produit déjà et que `Envelope.astro` empile. Le constructeur
doit donc **garder `Envelope.astro` comme source de vérité du hero** et se
servir du PNG à plat uniquement comme référence de rendu — sinon l'enveloppe
changerait d'aspect entre la fin de l'animation et l'état au repos. La carte
blanche de `Envelope.astro` porte aujourd'hui du texte en CSS ; elle doit
reprendre le « Lucie & Lucas » calligraphié de la DA.

### Poids et chargement

Budget : **≤ 400 Ko au-dessus de la ligne de flottaison**, porte et hero
compris. C'est ce qui donne les règles ci-dessus sur les deux gros SVG.

Seules les images du hero sont `loading="eager"` ; tout ce qui est en dessous
est `loading="lazy"`. Les sections sont injectées d'un bloc après le
déverrouillage, mais ce bloc ne doit coûter que du balisage — sinon on retombe
exactement sur l'anti-objectif du téléphone en 4G.

### Le document redevient un document

Aujourd'hui `[data-letter-slot]` est un `fixed inset-0 overflow-y-auto` : une
lettre en plein écran qui défile dans sa propre boîte. Une page d'atterrissage
de sept sections doit redevenir **un document qui défile normalement**, sinon le
défilement natif, l'ancrage et toute révélation au défilement deviennent
pénibles.

Conséquence : l'enveloppe, elle, est en `fixed` et centrée pendant l'animation.
Pour qu'elle se repose *dans* la composition du hero, c'est un passage de
relais type FLIP — mesurer sa position d'arrivée dans le hero une fois les
images décodées, puis l'y transporter — avant de lui rendre sa place dans le
flux. Prévoir le cas du redimensionnement pendant l'animation.

### La palette

La DA est plus chaude que les jetons actuels (`--color-forest: #374f35`,
`--color-paper: #e9e7e1`). Ajouter au bloc `@theme` les teintes relevées dans
les SVG, sans toucher aux existantes :

```
--color-ink-brown: #391d05;   /* les titres calligraphiés */
--color-olive:     #696d47;   /* « Lucie & Lucas » de la porte */
--color-butter:    #f4e5b5;   /* cartouches, fond rayé */
--color-cream:     #faf8f2;   /* fonds de section */
--color-taupe:     #cdbdab;   /* cadre ornementé */
```

### Ce qui disparaît

Une fois plus rien ne les référence : `src/components/Letter.astro`,
`src/components/ShapeCard.astro`, `src/data/shapes.ts` et les six PNG de
`src/assets/images/shapes/`. Les sources restent dans `assets-source/shapes/`,
qui n'est pas touché. Supprimer dans le même temps les passages du devbook §1.4
et §2 qui décrivent les six formes, devenus faux.

## Ce qui reste au constructeur

- Le découpage exact des composants sous `src/components/home/`, et le nom des
  primitives partagées (un porteur de titre calligraphié, un appel vers la page
  détaillée).
- Le texte des extraits de chaque section, tiré de `sources-lucie.md`.
- Les points de rupture responsive. La DA est une colonne de 1568 px de large :
  elle décrit le rendu large, pas le mobile. Le mobile est à inventer, en
  gardant la règle qu'aucune section ne doit déborder horizontalement.
- La façon de révéler les sections au défilement, s'il y en a une. Rien ne
  l'impose ; si c'est fait, `prefers-reduced-motion` s'applique aussi.
- Le niveau de titre HTML de chaque section (`h2` sous un `h1` unique dans le
  hero, selon toute vraisemblance).

## Constat relevé en chemin — à ne pas traiter ici

`/infos-pratiques`, `/programme`, `/dress-code`, `/a-venir` et `/rsvp` sont
**pré-rendues et publiques** : aucun middleware, aucun contrôle de session. Seul
l'accueil est protégé. Garder l'accueil derrière son cookie ne protège donc
presque rien, puisque tout son contenu détaillé est accessible en devinant une
URL.

Ce n'est pas introduit par ce chantier et ce n'est pas son sujet : garder le
comportement actuel à l'identique. Mais c'est à signaler à Massyl, qui décidera
s'il faut un middleware — ce serait un chantier à part.

## Questions ouvertes

- **Les pages internes gardent-elles leur apparence actuelle ?** Hors périmètre
  ce tour-ci, mais l'écart de palette entre un accueil chaud et des pages vertes
  se verra. À trancher avec Massyl une fois l'accueil en place.
- **La photo du domaine n'est plus attendue ?** Le devbook §1.1 et
  `sources-lucie.md` réservent une photo du domaine pour le fond de l'accueil.
  La DA la remplace par un fond crème et l'arche florale. Si Lucie confirme,
  retirer la ligne de « Ce qui manque encore » et corriger le devbook §1.1.
- `IMG_2392.jpg` et `IMG_8266.HEIC` restent non identifiés.
