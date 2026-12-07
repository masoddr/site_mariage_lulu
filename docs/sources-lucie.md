# Sources — ce que Lucie a envoyé

Dépôt des **sources brutes** du contenu du site : liens externes et textes des
mails, recopiés tels quels. Rien n'est reformulé ici. Quand une page du site
contredit ce fichier, c'est ce fichier qui fait foi — ou alors c'est qu'un
arbitrage a été pris, et il est noté dans la section « Écarts assumés » en bas.

## Liens externes

| Quoi | Lien | Récupéré dans |
|---|---|---|
| Drive des visuels (dossier Illustrator `DA-Mariage-Lulax`) | https://drive.google.com/drive/folders/1syO35_KoIUEEdDTxz7DRla0dowNx7Mrq | `docs/sources/da-mariage-lulax/` |
| Google Sheet de la liste des invités (onglet `fichier inscription`) | https://docs.google.com/spreadsheets/d/1hnOdTrLM1wTOViaL8vFh3Dtkh7_tbw4bx9H7FBDsh_M/edit | `docs/sources/fichier-inscription.csv` |

### Ce qui a été extrait du dossier Drive

Le dossier pèse 103 Mo (fichier `.ai`, HEIC, PNG en 4000 px) : il est **ignoré
par git**, comme `resitemariage/` et `sitemariage/`. Seuls les éléments
réellement utilisés par le site en sont sortis et versionnés :

| Source dans le dossier | Destination | Usage |
|---|---|---|
| `Fonts/BillaMount-Regular.ttf` | `public/fonts/billa-mount.woff2` + `.woff` | les titres, via le `@font-face` de `global.css` |
| `Links/Image 13-10-2026 à 13.53.png` | `assets-source/dress-code/couleurs.png` | les 3 pastilles de la page Dress code |

**Visuels repérés mais non versionnés.** Ils pèsent 9 Mo et ne servent encore
nulle part ; ils restent dans le Drive plutôt que dans le dépôt. Pour en
utiliser un, le copier dans `assets-source/decor/` puis relancer
`python scripts/prepare_assets.py` :

| Fichier du dossier Drive | Ce que c'est |
|---|---|
| `PNG/Fichier 6.png` | un tournesol à l'aquarelle |
| `PNG/Fichier 5.png` | un cartouche ovale « Domaine Verdé — Vacquiers, 31340 » |
| `PNG/Fichier 35.png` | une enveloppe ouverte avec le carton « Lucie & Lucas » |
| `PNG/Fichier 1.png` | un polaroid du couple |

La conversion de la police se refait avec `fontTools` :

```python
from fontTools.ttLib import TTFont
f = TTFont("…/Fonts/BillaMount-Regular.ttf"); f.flavor = "woff2"
f.save("public/fonts/billa-mount.woff2")
```

Tout ce qui est dans `assets-source/` est recadré vers `src/assets/images/` par
`python scripts/prepare_assets.py`.

**Les 16 SVG de `SVG/`** (versions vectorielles des formes et des blocs de
texte, noms non parlants « Fichier 2…20 ») sont désormais exploités : ce sont
les visuels de la DA de l'accueil. Les 14 qui passent sous 60 Ko après SVGO
sont inlinés dans les composants de `src/components/da/art/` ; les deux
exceptions (`Fichier 3.svg`, `Fichier 12.svg`) sont rastérisées en PNG — voir
« Conversion des SVG surdimensionnés » ci-dessous. Les cinq PNG déjà
versionnés (couleurs, enveloppe ouverte/fermée) vivent sous
`assets-source/envelope/` et `assets-source/dress-code/`, recadrés vers
`src/assets/images/` par `prepare_assets.py` comme le reste.

Restent non exploitées : les photos `Links/IMG_2392.jpg` et
`Links/IMG_8266.HEIC`. L'une des deux est peut-être la photo du domaine
initialement attendue pour le fond de l'accueil — mais la DA a depuis remplacé
cette idée par le fond crème et l'arche florale (`ArcheFlorale.astro`). **À
confirmer avec Lucie** : doit-on encore utiliser l'une de ces deux photos
quelque part, ou l'idée de la photo de fond est-elle abandonnée ?

### Conversion des SVG surdimensionnés (`Fichier 3.svg`, `Fichier 12.svg`)

`Fichier 12.svg` (≈ 1 Mo) et `Fichier 3.svg` (≈ 700 Ko) restent à ~920 Ko et
~680 Ko même après SVGO — bien au-dessus du budget d'inlining de 60 Ko. Ils
sont donc rastérisés en PNG puis servis via `astro:assets` (`CoinRoses.astro`,
`ArcheFlorale.astro`) plutôt qu'inlinés. **Ni la config SVGO ni l'étape de
rastérisation ne sont committées** : la procédure ci-dessous permet de la
rejouer à l'identique si Lucie envoie une version mise à jour de ces deux
fichiers (ou d'un autre SVG qui franchirait le même seuil).

1. **SVGO** (4.1.0, déjà présent en dépendance transitive d'Astro — pas
   d'ajout de dépendance nécessaire) avec cette config, à recréer en local
   (fichier `svgo.config.mjs` one-shot, non committé) :

   ```js
   export default {
     multipass: true,
     plugins: [
       { name: 'inlineStyles', params: { onlyMatchedOnce: false } }, // inline .cls-N même répétées
       'convertStyleToAttrs', // style="fill:…" -> fill="…"
       'preset-default',
       'removeDimensions', // retire width/height, garde viewBox
       { name: 'removeAttrs', params: { attrs: ['class', 'data-name', 'id'] } },
     ],
   };
   ```

   ```bash
   npx svgo --config svgo.config.mjs -i "assets-source/da/Fichier 3.svg" -o /tmp/fichier-3.svg
   npx svgo --config svgo.config.mjs -i "assets-source/da/Fichier 12.svg" -o /tmp/fichier-12.svg
   ```

   Le réglage `onlyMatchedOnce: false` est nécessaire : les exports Illustrator
   partagent une règle `.cls-N` entre dizaines de `<path>`, et l'option par
   défaut de `inlineStyles` ignore les règles qui matchent plusieurs éléments.

2. **Rastérisation en PNG via `sharp`** (consommé comme dépendance transitive
   d'Astro — **pas de dépendance propre dans `package.json`**, ce qui est
   fragile : un bump d'Astro qui changerait sa dépendance à `sharp` casserait
   silencieusement ce script). Densité 150, taille = `viewBox` natif du SVG
   d'origine (pas celui post-SVGO, le `viewBox` est identique) :

   ```js
   // node -e "...", avec sharp résolu depuis node_modules/astro
   import sharp from 'sharp';
   await sharp('/tmp/fichier-3.svg', { density: 150 })
     .png()
     .toFile('assets-source/da/arche-florale.png'); // 1504×2180 attendu
   await sharp('/tmp/fichier-12.svg', { density: 150 })
     .png()
     .toFile('assets-source/da/coin-roses.png'); // 1596×2148 attendu
   ```

3. Relancer `python scripts/prepare_assets.py` pour recadrer les deux PNG sur
   leur boîte englobante opaque, comme le reste des visuels.

Si on refait cette étape souvent, il vaudrait la peine de déclarer `sharp` en
dépendance directe (même version que celle qu'Astro embarque) et de committer
`svgo.config.mjs`, plutôt que de reconstituer la config à chaque fois depuis
cette note.

### Le Sheet des invités

La source est l'onglet **`fichier inscription`**, exporté dans
`docs/sources/fichier-inscription.csv` et converti par
`python scripts/import_guests.py` vers `src/data/guests.json` (89 invités,
31 déjà logés). C'est aussi l'onglet que le site remplit quand quelqu'un
répond — voir `docs/stockage-rsvp.md`.

- Le CSV n'a **aucun email** : le champ reste `null`, c'est le formulaire RSVP
  qui le collectera.
- La colonne `Logement` (`HOTEL OFFERT`, `CAMPING CAR`, `DOMAINE VERDE`) est
  recopiée telle quelle dans le champ `logement` ; toute personne y figurant est
  marquée `hebergement: "hotel"` (= déjà logée, donc champ grisé dans le
  formulaire). Le site n'écrit **jamais** dans cette colonne.
- Lucie et Lucas ont leur propre ligne et sont exclus de la liste déroulante.

#### Pourquoi pas l'onglet `LAÏQUE`

Le premier import lisait l'onglet `LAÏQUE`, qui ne contient que des **prénoms**.
C'était une erreur de fond : **12 prénoms y sont portés par 25 personnes
différentes** (deux Corinne, deux Fabienne, trois Maxime…). Le script les
fusionnait donc silencieusement en un seul invité, et ces personnes n'avaient
aucun moyen de s'identifier dans le formulaire — la première à choisir
« CORINNE » répondait à la place de l'autre. `fichier inscription` porte les
noms complets et lève l'ambiguïté. L'ancien export reste versionné dans
`docs/sources/invites-laique.csv` à titre d'historique, mais **plus rien ne le
lit**.

---

## Mail du vendredi 28 août, 16:32 — Lucie GALPERN &lt;lucie.galpern@gmail.com&gt; (à Lucas et Massyl)

> Hello,
>
> j'ai pas mal avancé :)
> voici les éléments à faire sortir de l'enveloppe en PJ
>
> - l'appareil photo, dress code, infos pratiques et présence seront des liens
>   cliquables qui renverront vers d'autres pages (l'idée c'est qu'on puisse
>   faire retour sur ces pages pour retourner à l'accueil)
>
> - appareil photo vers une page "à venir" ou on publiera les photos du mariage
>   quand on les aura
> - dress code, je te l'envoi après votre soirée garçon d'honneur quand vous avez
>   décidé de comment vous vous habillez avec les garçons pour dire aux autres
>   invités garçon de ne pas s'habiller dans ces teintes
> - infos pratiques je prépare le texte et je te l'envoie quand je l'ai
> - présence renverra vers le formulaire (il faut que je te prépare l'excel avec
>   les listes déroulantes)
>
> tandis que programme et invit seront juste des éléments simples
>
> est ce que ça te convient ? :)
>
> des gros bisous, j'espère que ca va pas trop etre une galère pour toi...

**Pièces jointes** : les 6 formes, rangées dans `assets-source/shapes/`.

---

## Mail suivant — les textes définitifs

> Hello Massyl,
>
> Voici les éléments textes :
>
> **Infos Pratiques**
>
> **Horaires & arrivée**
> Le domaine ouvrira ses portes à 15h, où des rafraîchissements vous attendront
> jusqu'au début de la cérémonie, qui commencera à 16h.
> Pour que tout le monde puisse profiter pleinement de ce moment et que la
> cérémonie commence à l'heure, nous comptons sur vous pour arriver suffisamment
> tôt. Évitez donc les arrivées de dernière minute à 15h50
> Comment accéder au domaine ? Passez le portail, puis remontez la grande allée.
> Le parking se trouve au fond, derrière la villa.
>
> **Au menu !**
> Pour le repas, nous avons opté pour un food truck qui vous proposera des pâtes
> ou des gnocchis, accompagnés de la sauce de votre choix.
> Afin de limiter l'attente, nous vous invitons à choisir votre menu à l'avance,
> directement dans le formulaire de confirmation que vous retrouverez plus bas.
>
> **Où dormir ?**
> Le domaine est niché au cœur d'une forêt, et vous pourrez tout à fait planter
> votre tente sur place pour profiter de la soirée sans vous soucier du retour.
> Si l'option camping vous tente, pensez simplement à apporter votre matériel !
> Pour ceux qui préfèrent un peu plus de confort, un hôtel se trouve à environ
> 15 minutes en voiture : Hôtel Eurocentre – Castelnau-d'Estrétefonds.
> N'hésitez pas à vous organiser entre vous pour partager les taxis et limiter
> les trajets. Vous pouvez aussi regarder les Airbnb, il y en a plusieurs aux
> alentours.
>
> **Confirmation de présence**
> Pour nous aider à organiser cette belle journée au mieux, merci de confirmer
> votre présence avant la fin du mois de mars, en remplissant le formulaire
> disponible en bas de du site.
>
> On a hâte de partager cette journée avec vous ! ❤️
>
> **Programme**
>
> **Samedi**
>
> 15h - Ouverture des portes du domaine
> 16h - Début de la cérémonie
> 17h30 - Photos de groupe
> 18h00 - vin d'honneur
> 20h - Repas
>
> - Soirée dansante -
>
> **Dimanche**
>
> 10h30 - Brunch
>
> **Dress code**
> Le bleu ciel, le vert olive et le jaune beurre indiqués ci-dessus sont les
> couleurs dédiées à la team d'honneur et aux témoins des mariés.
>
> Quant aux invités, n'hésitez pas à oser la couleur, qu'elle soit pastel ou
> pétillante !
>
> Les titres et les jours du programmes sont à écrire en police Billa Mount
> Le reste des textes en time new roman
>
> Je t'envoie la liste des invités pour le formulaire dès qu'on aura tranché sur
> les derniers invités !
>
> merci encore à tous les deuuuux

---

## Écarts assumés entre ces sources et le site

| Source | Site | Pourquoi |
|---|---|---|
| « le formulaire disponible en bas du site » | une section RSVP en bas de l'accueil, avec son appel à agir, qui renvoie vers `/rsvp` | Le formulaire lui-même reste une page à part (devbook §2) ; seul l'appel à y répondre apparaît en bas de l'accueil, ce qui rapproche la formulation de Lucie sans dupliquer le formulaire. |
| « programme […] juste un élément simple » | page dédiée `/programme` | Le texte du programme est arrivé après ce mail ; trop long pour tenir dans le visuel. Arbitré avec Massyl. |
| Couleurs du dress code « indiquées ci-dessus » | l'aquarelle de Lucie affichée telle quelle | Le visuel a été retrouvé dans le Drive ; plus besoin de pastilles CSS approximées. |

## Ce qui manque encore

- La **liste définitive des invités** (voir ci-dessus) et les 4 entrées à
  clarifier.
- La **photo du domaine** initialement attendue pour le fond de la page
  d'accueil n'a plus d'usage prévu : la DA l'a remplacée par le fond crème et
  l'arche florale. Peut-être encore dans `Links/` du dossier Drive — à
  confirmer avec Lucie si on en a encore besoin ailleurs, sinon considérer la
  demande caduque.
- **Une version retina de l'arche florale** (`ArcheFlorale.astro`, derrière
  la porte). Rastérisée depuis `Fichier 3.svg`, c'est un dessin au trait en
  RGBA : son candidat 2× pèse 520 Ko (435 Ko même en qualité 40), ce qui
  dépasserait à lui seul le budget de 400 Ko au-dessus de la flottaison. Le
  `srcset` s'arrête donc à 540w et les écrans à forte densité l'affichent en
  1×. La vraie correction se fait à la source : si Lucie peut renvoyer ce
  motif avec la transparence aplatie sur le crème (plutôt qu'en RGBA) et une
  résolution plus proche de la taille d'affichage, on pourra re-rastériser
  plus léger et retrouver un vrai 2×.

## Compromis assumé : poids de la page déverrouillée

La page d'accueil une fois déverrouillée pèse environ 443 Ko de HTML, dont
~390 Ko de SVG inliné (les 14 composants de `src/components/da/art/`, voir
ci-dessus). Comme cette réponse porte `Cache-Control: private, no-store`
(nécessaire : le contenu est derrière le mot de passe, voir
`src/pages/partials/lettre.astro`), rien de tout cela n'est mis en cache —
chaque visite retélécharge l'intégralité du HTML. C'est la conséquence directe
du choix d'inliner les visuels de la DA plutôt que de les servir comme images
(`<img src>`), qui elles seraient mises en cache par le navigateur
indépendamment de la page. Le choix d'inliner reste délibéré : il évite une
requête par visuel sur une page qui en compte 16 et garde le HTML seul
responsable du budget de poids au-dessus de la flottaison. C'est un
compromis, pas un oubli — à revisiter si le poids total devient un problème
réel en usage.
