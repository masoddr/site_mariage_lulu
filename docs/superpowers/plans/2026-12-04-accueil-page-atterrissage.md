# Accueil en page d'atterrissage — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transformer l'accueil du site de mariage — aujourd'hui une lettre unique portant six formes cliquables — en une page d'atterrissage de sept sections qui défile, fidèle à la direction artistique de Lucie, chaque section renvoyant vers sa page détaillée existante.

**Architecture:** Un composant par section sous `src/components/home/`, posé sur deux primitives partagées (`ScriptTitle`, `SectionLink`) et sur une bibliothèque de visuels inlinés sous `src/components/da/art/`. L'ouverture de l'enveloppe passe de deux à trois temps : l'arche florale de la porte s'efface, l'enveloppe entre et s'ouvre, puis elle est transportée en FLIP jusqu'à sa place dans le hero pendant que la page se révèle. Le conteneur plein écran `fixed` de la lettre disparaît au profit d'un document qui défile normalement.

**Tech Stack:** Astro 7 (`output: 'static'` + adaptateur Vercel), Tailwind 4 configuré en CSS, GSAP 3 en TypeScript vanilla, `astro:assets` pour les images, Vitest + happy-dom pour les rares unités de logique.

**Spec:** [`docs/superpowers/specs/2026-12-04-accueil-page-atterrissage-design.md`](../specs/2026-12-04-accueil-page-atterrissage-design.md)

**Référence visuelle :** `docs/sources/da/*.jpg`, huit crops nommés dans l'ordre de lecture. **Ouvrir le crop de la section avant de la construire** — le présent plan fixe les interfaces et les valeurs, la composition se lit dans l'image.

## Global Constraints

- **Node ≥ 22.12 obligatoire.** `astro check` et `astro build` échouent sous Node 20. Le dépôt porte `.nvmrc` = `24` ; préfixer chaque commande de `export PATH="$HOME/.nvm/versions/node/v24.20.0/bin:$PATH"` ou lancer `nvm use`.
- `src/pages/index.astro` et `src/pages/partials/lettre.astro` gardent `export const prerender = false`. **Le contenu des sections ne doit jamais apparaître dans la source de la page verrouillée.**
- Tailwind 4 : aucune création de `tailwind.config.js`. Les jetons vivent dans le bloc `@theme` de `src/styles/global.css`.
- `prefers-reduced-motion: reduce` saute toute animation et pose la page dans son état final.
- Aucune police chargée pour les titres de section : ce sont des tracés SVG. Billa Mount (`--font-display`) reste pour les titres des pages internes, Times New Roman (`--font-serif`) pour le corps de texte — exigence de Lucie, voir `docs/sources-lucie.md`.
- Budget : **≤ 400 Ko au-dessus de la ligne de flottaison** (porte + hero). Seules les images du hero sont `loading="eager"`, tout le reste est `loading="lazy"`.
- Les PNG entrent par `assets-source/`, passent par `python scripts/prepare_assets.py`, et ne sont consommés que depuis `src/assets/images/`. Le dossier source n'est jamais modifié.
- Commentaires de code en anglais, documentation et contenu en français — convention du dépôt.
- Le texte des sections vient de `docs/sources-lucie.md`, **jamais de la DA**, qui est un brouillon (elle répète le même paragraphe sous deux titres et écrit « pâtex »).

## Review Focus

Les cinq modes de défaillance que la spec implique et qu'aucune tâche n'exerce spontanément. Chacun a son test rattaché à la tâche qui possède le code.

1. **`prefers-reduced-motion` sur la séquence à trois temps** — un invité qui a activé l'option doit obtenir la page complète, enveloppe posée dans le hero, sans aucune animation ni état intermédiaire figé. Test en Tâche 10.
2. **La source verrouillée fuit le contenu** — la refonte réécrit le partiel ; si une section remonte dans `index.astro`, le mot de passe devient cosmétique et personne ne le verra. Test en Tâche 9.
3. **Redimensionnement pendant l'animation** — la cible du FLIP est mesurée dans le hero ; tourner son téléphone en plein vol doit laisser l'enveloppe à sa place, pas à côté. Test en Tâche 10.
4. **Collision des classes `.cls-1` entre SVG inlinés** — deux visuels d'Illustrator dans la même page se repeignent mutuellement, en silence. Test en Tâche 2.
5. **Les modes `replay` (`/?animation`) et `open`** — `SceneElements` perd deux champs ; `readScene()` renvoyait `null` dès qu'un champ manquait, ce qui ferait échouer les deux modes sans rien signaler. Test en Tâche 10.

---

### Task 1: Outillage de vérification et jetons de palette

**Files:**
- Modify: `package.json` (dépendances de dev, script `test`)
- Create: `vitest.config.ts`
- Modify: `src/styles/global.css` (bloc `@theme`)
- Test: `src/styles/theme.test.ts`

**Interfaces:**
- Produces: `npm test` (Vitest, environnement `happy-dom`) ; les jetons Tailwind `--color-ink-brown`, `--color-olive`, `--color-butter`, `--color-cream`, `--color-taupe`, utilisables comme `text-ink-brown`, `bg-butter`, etc.

- [ ] **Step 1: Write the failing test**

```ts
// src/styles/theme.test.ts
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./global.css', import.meta.url), 'utf8');

describe('@theme tokens', () => {
  it.each([
    ['--color-ink-brown', '#391d05'],
    ['--color-olive', '#696d47'],
    ['--color-butter', '#f4e5b5'],
    ['--color-cream', '#faf8f2'],
    ['--color-taupe', '#cdbdab'],
  ])('declares %s as %s', (token, value) => {
    expect(css).toMatch(new RegExp(`${token}:\\s*${value};`, 'i'));
  });

  it('keeps the existing forest and paper tokens', () => {
    expect(css).toMatch(/--color-forest:\s*#374f35;/i);
    expect(css).toMatch(/--color-paper:\s*#e9e7e1;/i);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`
Expected: FAIL — `vitest` n'est pas installé.

- [ ] **Step 3: Install Vitest and happy-dom, add the `test` script**

`npm install -D vitest happy-dom`. Script `"test": "vitest run"` dans `package.json`. `vitest.config.ts` fixe `test.environment = 'happy-dom'` et `test.include = ['src/**/*.test.ts']`.

- [ ] **Step 4: Run test to verify it fails for the right reason**

Run: `npm test`
Expected: FAIL — les cinq jetons manquent dans `global.css`.

- [ ] **Step 5: Add the five tokens to the `@theme` block**

Les ajouter sous les jetons existants, avec un commentaire d'une ligne disant d'où vient chaque teinte (relevée dans les SVG de la DA). Ne pas toucher à `--color-forest`, `--color-paper`, `--color-kraft`, `--color-ink`, ni aux deux familles de polices.

- [ ] **Step 6: Run the full gate**

Run: `npm test && npm run check`
Expected: tests PASS, `0 errors`.

- [ ] **Step 7: Commit**

```bash
git add package.json package-lock.json vitest.config.ts src/styles/global.css src/styles/theme.test.ts
git commit -m "chore: ajoute Vitest et les jetons de palette de la DA"
```

---

### Task 2: Bibliothèque de visuels

**Files:**
- Create: `src/components/da/art/*.astro` (un par visuel, voir table)
- Create: `src/components/da/art/index.test.ts`
- Modify: `assets-source/` (copie des PNG), `src/assets/images/` (sortie de `prepare_assets.py`)

**Interfaces:**
- Produces: un composant Astro par visuel, sans props, rendant un `<svg>` nu sans `<style>` ni `width`/`height` fixes — la taille vient du parent. Noms exacts :

| Composant | Source | Section |
|---|---|---|
| `TitreLucieLucas.astro` | `Fichier 2.svg` | 0 |
| `ArcheFlorale.astro` | `Fichier 3.svg` | 0 |
| `PastilleDate.astro` | `Fichier 4.svg` | 1 |
| `TitreInfosPratiques.astro` | `Fichier 18.svg` | 2 |
| `LogoDomaineVerde.astro` | `Fichier 15.svg` | 3 |
| `CadreOrnemente.astro` | `Fichier 7.svg` | 4 |
| `TitrePhotos.astro` | `Fichier 16.svg` | 4 |
| `TitreProgramme.astro` | `Fichier 8.svg` | 5 |
| `FondRaye.astro` | `Fichier 19.svg` | 5 |
| `CartoucheCreme.astro` | `Fichier 9.svg` | 5 |
| `TitreDressCode.astro` | `Fichier 14.svg` | 6 |
| `CroquisFontaine.astro` | `Fichier 13.svg` | 6 |
| `CroquisEscalier.astro` | `Fichier 20.svg` | 6 |
| `CartoucheRsvp.astro` | `Fichier 11.svg` | 7 |
| `CoinRoses.astro` | `Fichier 12.svg` | 7 |
| `CleEtiquette.astro` | `Fichier 10.svg` | 7 |

- Produces aussi, sous `src/assets/images/da/` : `polaroid.png`, `enveloppe-ouverte.png`, `tournesol.png`, `appareil-photo.png`, `medaillon-domaine.png`.

- [ ] **Step 1: Write the failing test**

Ce test couvre le **Review Focus n°4** : la collision des classes d'Illustrator.

```ts
// src/components/da/art/index.test.ts
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const dir = new URL('.', import.meta.url);
const components = readdirSync(dir).filter((f) => f.endsWith('.astro'));

describe('DA artwork components', () => {
  it('ships all sixteen artworks', () => {
    expect(components).toHaveLength(16);
  });

  it.each(components)('%s carries no <style> block and no .cls- class', (file) => {
    const svg = readFileSync(new URL(file, dir), 'utf8');
    expect(svg).not.toMatch(/<style[\s>]/i);
    expect(svg).not.toMatch(/\bcls-\d/);
  });

  it.each(components)('%s has a viewBox and no fixed width/height', (file) => {
    const svg = readFileSync(new URL(file, dir), 'utf8');
    expect(svg).toMatch(/viewBox="/);
    expect(svg).not.toMatch(/<svg[^>]*\s(width|height)=/i);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- index.test`
Expected: FAIL — le dossier est vide.

- [ ] **Step 3: Convert the sixteen SVGs into components**

Pour chacun : passer le fichier de `assets-source/da/` à SVGO, puis **remplacer le bloc `<style>` par des attributs `fill` sur les tracés** et retirer `width`/`height` de la balise `<svg>`. Les couleurs à reporter sont celles déjà relevées : `#391d05` pour les titres bruns, `#696d47` pour l'olive, `#f4e5b5` et `#faf8f2` pour les cartouches et le fond rayé, `#cdbdab` pour le cadre. Garder `viewBox` intact.

**Exception de poids.** `Fichier 12.svg` pèse 1 Mo et `Fichier 3.svg` 700 Ko. Les passer à SVGO ; si l'un reste **au-dessus de 60 Ko**, ne pas l'inliner : le copier dans `assets-source/da/` en PNG via `prepare_assets.py` et faire de `CoinRoses.astro` / `ArcheFlorale.astro` un composant qui rend une `<Image>`. Dans ce cas le composant est exempté du test ci-dessus — l'exclure explicitement de la liste, avec un commentaire disant pourquoi.

- [ ] **Step 4: Import the five PNGs**

Copier dans `assets-source/da/` depuis `/home/mouaddour/Documents/04_PERSO/images mariage lulu/` : `polaroid.png`, `enveloppe_ouverte_lucas_lucie.png` → `enveloppe-ouverte.png`, `tournesol.png`, `appareil photo.png` → `appareil-photo.png`, `Fichier 5.png` → `medaillon-domaine.png` (le médaillon porte déjà « Domaine Verdé / Vacquiers, 31340 » incrusté : aucune police à charger). Lancer `python scripts/prepare_assets.py`.

- [ ] **Step 5: Run test to verify it passes**

Run: `npm test -- index.test`
Expected: PASS.

- [ ] **Step 6: Check the weight budget**

Run: `du -ch src/components/da/art/*.astro src/assets/images/da/* | tail -1`
Noter le total dans le message de commit. Les PNG seront réduits par `astro:assets` au build ; c'est le poids des SVG inlinés qui compte pour le budget.

- [ ] **Step 7: Commit**

```bash
git add src/components/da/art assets-source/da src/assets/images/da
git commit -m "feat: inline les 16 visuels de la DA et importe les 5 PNG"
```

---

### Task 3: Primitives partagées

**Files:**
- Create: `src/components/da/ScriptTitle.astro`, `src/components/da/SectionLink.astro`
- Test: `src/components/da/primitives.test.ts`

**Interfaces:**
- Produces: `ScriptTitle` — props `{ label: string; as?: 'h1' | 'h2'; class?: string }`, slot par défaut recevant le composant de titre. Rend l'élément de titre demandé (`h2` par défaut) contenant un conteneur `role="img"` portant `aria-label={label}`, puisque les lettres sont devenues des tracés.
- Produces: `SectionLink` — props `{ href: string; label: string; class?: string }`. Rend une ancre avec le même traitement de focus visible que `BackToHome.astro`.

- [ ] **Step 1: Write the failing test**

```ts
// src/components/da/primitives.test.ts
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, describe, expect, it } from 'vitest';
import ScriptTitle from './ScriptTitle.astro';
import SectionLink from './SectionLink.astro';

let container: AstroContainer;
beforeAll(async () => { container = await AstroContainer.create(); });

describe('ScriptTitle', () => {
  it('exposes the calligraphic title to assistive tech', async () => {
    const html = await container.renderToString(ScriptTitle, { props: { label: 'Infos Pratiques' } });
    expect(html).toMatch(/role="img"/);
    expect(html).toMatch(/aria-label="Infos Pratiques"/);
  });

  it('renders an h2 by default and an h1 on request', async () => {
    expect(await container.renderToString(ScriptTitle, { props: { label: 'X' } })).toMatch(/<h2[\s>]/);
    expect(await container.renderToString(ScriptTitle, { props: { label: 'X', as: 'h1' } })).toMatch(/<h1[\s>]/);
  });
});

describe('SectionLink', () => {
  it('links to the detail page with its label as accessible text', async () => {
    const html = await container.renderToString(SectionLink, {
      props: { href: '/infos-pratiques', label: 'Lire les infos pratiques' },
    });
    expect(html).toMatch(/href="\/infos-pratiques"/);
    expect(html).toContain('Lire les infos pratiques');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- primitives`
Expected: FAIL — les deux composants n'existent pas.

- [ ] **Step 3: Implement both components**

`ScriptTitle` choisit sa balise via `const Tag = as` et rend `<Tag><div role="img" aria-label={label}><slot /></div></Tag>`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- primitives`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/da/ScriptTitle.astro src/components/da/SectionLink.astro src/components/da/primitives.test.ts
git commit -m "feat: ajoute les primitives ScriptTitle et SectionLink"
```

---

### Task 4: La porte

**Référence :** `docs/sources/da/0-porte-mot-de-passe.jpg`

**Files:**
- Modify: `src/components/PasswordGate.astro`
- Modify: `src/pages/index.astro` (bloc de la porte uniquement)

**Interfaces:**
- Consumes: `TitreLucieLucas`, `ArcheFlorale` (Tâche 2) ; `ScriptTitle` (Tâche 3).
- Produces: la porte conserve ses crochets existants `[data-password-form]`, `[data-password-submit]`, `[data-password-message]`, que `unlock.ts` lit. **Ne pas les renommer.** Ajoute `[data-gate-arch]` sur l'arche, que la Tâche 10 fera s'effacer.
- Produces: `<Envelope>` reste **dans le DOM de la porte mais invisible** (voir ruling R-5 ci-dessous), prête à être révélée par le premier temps de la Tâche 10.

- [ ] **Step 1: Restyle the gate to the DA**

Fond crème (`bg-cream`), arche botanique verte en fond, titre « Lucie & Lucas » via `ScriptTitle` avec `as="h1"`. Le libellé du champ devient **« Entrez votre mot de passe ici : »** — texte exact de la DA, il remplace « Mot de passe ». Champ à coins arrondis, bordure olive, centré. Les couleurs actuelles du formulaire visent un fond sombre (`text-paper/70`, `border-paper/25`) : les basculer vers l'olive sur crème.

- [ ] **Step 2: Neutralise the placeholder backdrop without removing it**

Le `div[data-backdrop]` en dégradé vert sombre doit cesser de se voir : le repeindre en crème uni. **Garder l'élément et son attribut `data-backdrop`** — `opening-sequence.ts` le lit encore, et le supprimer ici laisserait `astro check` en échec pendant six tâches, le temps d'arriver à la Tâche 10. C'est elle qui retire l'élément et ses références d'un seul geste.

- [ ] **Step 2 bis — ruling R-5 : l'enveloppe ne se voit pas sur la porte**

`docs/sources/da/0-porte-mot-de-passe.jpg` ne montre aucune enveloppe, et la spec le dit
mot pour mot. Or `index.astro` rend `<Envelope>` dans `[data-envelope-stage]` dès que
`willAnimate` est vrai, donc elle s'affiche derrière le champ.

**La masquer, sans la retirer du DOM.** La supprimer du mode `locked` priverait la
Tâche 10 de l'élément que son premier temps doit faire entrer, et casserait `readScene()`
entre-temps. La garder montée mais invisible — `opacity-0`, `invisible`, ou l'équivalent
que la timeline saura reprendre — satisfait la DA aujourd'hui et laisse la Tâche 10
l'animer demain. L'enveloppe est un visuel, pas une information : sa présence dans la
source de la page verrouillée ne fuite rien.

- [ ] **Step 2 ter : l'arche doit effectivement se charger**

Elle est l'unique visuel de l'écran et se trouve au-dessus de la flottaison : elle porte
`loading="eager"`, contrairement à la règle générale du plan qui ne l'accorde qu'au hero —
la porte et le hero ne coexistent jamais, le budget n'est pas payé deux fois. Vérifier
aussi que `widths` et `sizes` correspondent à la boîte réellement rendue : l'image source
fait 1504 × 2180 px pour une boîte d'environ 384 px, et une requête en pleine résolution
mangerait à elle seule le budget de 400 Ko.

- [ ] **Step 3: Verify in the browser**

Lancer le serveur de dev, ouvrir `/` sans cookie de session, comparer avec `docs/sources/da/0-porte-mot-de-passe.jpg`. Vérifier au clavier seul que le champ puis le bouton reçoivent un focus visible.

- [ ] **Step 4: Run the gate**

Run: `npm test && npm run check`
Expected: tests PASS, `0 errors`. Le `backdrop` étant conservé, rien ne doit casser.

- [ ] **Step 5: Commit**

```bash
git add src/components/PasswordGate.astro src/pages/index.astro
git commit -m "feat: la porte mot de passe suit la DA"
```

---

### Task 5: Le hero

**Référence :** `docs/sources/da/1-hero.jpg`

**Files:**
- Create: `src/components/home/Hero.astro`
- Modify: `src/components/Envelope.astro` (la carte intérieure)

**Interfaces:**
- Consumes: `PastilleDate` (Tâche 2), les PNG `polaroid`, `tournesol`, `medaillon-domaine`, et `Envelope.astro`.
- Produces: `Hero.astro`, sans props. Expose **`[data-hero-envelope-slot]`** : la boîte vide, aux dimensions de l'enveloppe, que la Tâche 10 visera en FLIP. L'enveloppe n'est pas rendue à l'intérieur — elle y atterrit.

- [ ] **Step 1: Build the hero composition**

Polaroïd incliné en haut à gauche, enveloppe au centre, tournesol en haut à droite derrière l'enveloppe, pastille dorée « 31 Juillet 2027 » en bas à gauche, médaillon du lieu en bas à droite. Les proportions et les chevauchements se lisent dans le crop. Le `h1` de la page est ici.

- [ ] **Step 2: Keep `Envelope.astro` as the single source of truth**

La spec est explicite : `enveloppe-ouverte.png` sert de **référence de rendu uniquement**. L'enveloppe affichée reste celle de `Envelope.astro`, empilée en trois couches, sinon elle changerait d'aspect entre la fin de l'animation et l'état au repos. Remplacer le texte CSS de la carte intérieure (`<p>Lucie & Lucas</p>` / `<p>31.07.2027</p>`) par `TitreLucieLucas`.

- [ ] **Step 3: Load only the hero eagerly**

Les `<Image>` du hero portent `loading="eager"` avec `widths` et `sizes`. C'est le seul endroit du document qui y a droit.

- [ ] **Step 4: Verify in the browser at three widths**

375 px, 768 px, 1280 px. Aucune section ne doit déborder horizontalement — vérifier que `document.documentElement.scrollWidth <= window.innerWidth`.

- [ ] **Step 5: Run the gate and commit**

Run: `npm test && npm run check`

```bash
git add src/components/home/Hero.astro src/components/Envelope.astro
git commit -m "feat: ajoute le hero de la DA"
```

---

### Task 6: Infos Pratiques et bandeau Domaine Verdé

**Référence :** `docs/sources/da/2-infos-pratiques.jpg`, `3-logo-domaine-verde.jpg`

**Files:**
- Create: `src/components/home/InfosPratiquesSection.astro`, `src/components/home/DomaineVerdeBand.astro`

**Interfaces:**
- Consumes: `TitreInfosPratiques`, `LogoDomaineVerde` (Tâche 2) ; `ScriptTitle`, `SectionLink` (Tâche 3).
- Produces: deux composants sans props. Le bandeau ne porte ni titre ni lien : c'est une respiration.

- [ ] **Step 1: Build the Infos Pratiques section**

Titre calligraphié, puis un **extrait court** — pas le texte intégral. Le trier depuis `docs/sources-lucie.md` : les horaires d'ouverture et de cérémonie suffisent à donner l'essentiel, le reste (accès, menu, hébergement) vit sur la page. `SectionLink` vers `/infos-pratiques`.

- [ ] **Step 2: Build the Domaine Verdé band**

Le logo seul, centré, sur fond crème.

- [ ] **Step 3: Verify in the browser and commit**

Run: `npm test && npm run check`

```bash
git add src/components/home/InfosPratiquesSection.astro src/components/home/DomaineVerdeBand.astro
git commit -m "feat: ajoute les sections Infos Pratiques et Domaine Verdé"
```

---

### Task 7: Photos et Programme

**Référence :** `docs/sources/da/4-photos.jpg`, `5-programme.jpg`

**Files:**
- Create: `src/components/home/PhotosSection.astro`, `src/components/home/ProgrammeSection.astro`

**Interfaces:**
- Consumes: `CadreOrnemente`, `TitrePhotos`, `TitreProgramme`, `FondRaye`, `CartoucheCreme` (Tâche 2) ; `ScriptTitle`, `SectionLink` (Tâche 3) ; le PNG `appareil-photo`.
- Produces: deux composants sans props.

- [ ] **Step 1: Build the Photos section**

Cadre ornementé entourant le titre, l'appareil photo, et la phrase exacte de la DA : **« Toutes les photos seront à retrouver ici »**. `SectionLink` vers `/a-venir`.

- [ ] **Step 2: Build the Programme section**

Fond rayé crème/beurre en pleine largeur, cartouche crème posé dessus, titre et extrait à l'intérieur. L'extrait reprend les grandes étapes du samedi depuis `docs/sources-lucie.md` ; le détail heure par heure et le dimanche restent sur la page. `SectionLink` vers `/programme`.

- [ ] **Step 3: Mind the lazy loading**

Tout ce qui est ici est en dessous de la flottaison : `loading="lazy"` sur l'appareil photo.

- [ ] **Step 4: Verify in the browser and commit**

Run: `npm test && npm run check`

```bash
git add src/components/home/PhotosSection.astro src/components/home/ProgrammeSection.astro
git commit -m "feat: ajoute les sections Photos et Programme"
```

---

### Task 8: Dress Code et Confirmez votre présence

**Référence :** `docs/sources/da/6-dress-code.jpg`, `7-confirmez-presence.jpg`

**Files:**
- Create: `src/components/home/DressCodeSection.astro`, `src/components/home/RsvpSection.astro`

**Interfaces:**
- Consumes: `TitreDressCode`, `CroquisFontaine`, `CroquisEscalier`, `CartoucheRsvp`, `CoinRoses`, `CleEtiquette` (Tâche 2) ; `ScriptTitle`, `SectionLink` (Tâche 3) ; l'aquarelle existante `src/assets/images/dress-code/couleurs.png`.
- Produces: deux composants sans props.

- [ ] **Step 1: Build the Dress Code section**

Titre, croquis de fontaine et d'escalier en filigrane de part et d'autre, les trois pastilles de couleur sous « Couleurs à éviter : », et l'extrait. L'aquarelle se rend avec `mix-blend-multiply`, comme dans `src/pages/dress-code.astro` — le scan est sur papier blanc opaque. `SectionLink` vers `/dress-code`.

- [ ] **Step 2: Build the RSVP section**

Cartouche jaune beurre portant « Confirmez votre présence ici », coins de roses dorées en fond, clé à l'étiquette « L », et la date limite exacte de la DA : **« Avant le 31/03/2027 »**. `SectionLink` vers `/rsvp` — c'est l'appel à l'action le plus important de la page, il doit se voir comme tel.

- [ ] **Step 3: Verify in the browser and commit**

Run: `npm test && npm run check`

```bash
git add src/components/home/DressCodeSection.astro src/components/home/RsvpSection.astro
git commit -m "feat: ajoute les sections Dress Code et RSVP"
```

---

### Task 9: Le partiel et le document qui défile

**Files:**
- Modify: `src/pages/partials/lettre.astro`
- Modify: `src/pages/index.astro`
- Test: `src/pages/gate.test.ts`

**Interfaces:**
- Consumes: les sept composants de section (Tâches 5 à 8).
- Produces: `[data-sections]` remplace `[data-letter-slot]` — un conteneur **dans le flux**, qui défile avec le document, et non plus un `fixed inset-0 overflow-y-auto`. `unlock.ts` et `opening-sequence.ts` sont mis à jour en Tâche 10 ; ici, les laisser pointer sur l'ancien sélecteur et accepter que l'animation soit cassée entre les deux tâches.
- La route reste `/partials/lettre` : la renommer obligerait à toucher `unlock.ts` dans deux tâches différentes.

- [ ] **Step 1: Write the failing test**

Ce test couvre le **Review Focus n°2** : la fuite de contenu dans la source verrouillée.

**Ruling R-7 — ce test doit porter sur le rendu, pas sur le texte source.**

La première rédaction de ce test cherchait des `import <Composant>` dans `index.astro`.
C'était une erreur : elle contraignait la *forme du code* au lieu de vérifier la
*propriété voulue*. Un import direct rendu sous condition (`{unlocked && <Hero />}`)
satisfait parfaitement l'invariant — la branche ne s'exécute jamais pour un visiteur
verrouillé, donc aucun texte de section n'atteint la réponse — mais échouait au test.
Résultat : l'implémenteur a tordu l'architecture pour passer le test.

Le test doit donc **demander la page sans cookie et vérifier que sa réponse ne contient
aucun texte de section**. Au minimum :

- une requête verrouillée ne contient ni « Infos Pratiques », ni « Programme », ni
  « Dress Code », ni « Confirmez », ni « food truck », ni « rafraîchissements » ;
- une requête munie d'un cookie valide les contient ;
- `index.astro` porte toujours `export const prerender = false`.

Le choix de l'outil est laissé au constructeur : conteneur Astro, `fetch` contre un
serveur de dev, ou appel direct du module de route. Ce qui compte est que l'assertion
porte sur ce que le serveur renvoie.

- [ ] **Step 2: Run test to verify it fails or passes for the right reason**

Run: `npm test -- gate`
Expected: PASS si `index.astro` est encore intact — le test est un garde-fou, pas un moteur. **Le faire échouer volontairement** en important `Hero` dans `index.astro`, vérifier le FAIL, puis annuler l'import.

- [ ] **Step 3: Replace the letter with the sections in the partial**

`lettre.astro` rend les sept sections dans l'ordre à la place de `<Letter />`. Le contrôle de session, le `403` et le `Cache-Control: no-store` ne bougent pas.

- [ ] **Step 4: Un-fix the container in `index.astro`**

`[data-letter-slot]` devient `[data-sections]`, sans `fixed`, sans `inset-0`, sans `overflow-y-auto` : un conteneur normal. Le document doit défiler nativement.

- [ ] **Step 5: Verify the whole page end to end**

Avec un cookie valide, parcourir la page de haut en bas : les sept sections dans l'ordre de la DA, le défilement natif fonctionne, les sept liens mènent aux bonnes pages. Sans cookie, `view-source:` ne doit contenir aucun texte de section.

- [ ] **Step 6: Run the gate and commit**

Run: `npm test && npm run check`

```bash
git add src/pages/partials/lettre.astro src/pages/index.astro src/pages/gate.test.ts
git commit -m "feat: le partiel protégé sert les sections, le document redéfile"
```

---

### Task 10: L'ouverture en trois temps

**Files:**
- Modify: `src/scripts/opening-sequence.ts`
- Modify: `src/scripts/unlock.ts`
- Test: `src/scripts/opening-sequence.test.ts`

**Interfaces:**
- Consumes: `[data-gate-arch]` (Tâche 4), `[data-hero-envelope-slot]` (Tâche 5), `[data-sections]` (Tâche 9).
- Produces: `SceneElements` perd `panel` et `shapes`, gagne `arch: HTMLElement | null` et `heroSlot: HTMLElement`. `backdrop` disparaît — **y compris le `div[data-backdrop]` de `index.astro`, que la Tâche 4 avait seulement repeint en crème** — ainsi que `BACKDROP_RESTING_BRIGHTNESS` et le flou — il n'y a plus de fond sombre à assombrir. `readScene`, `jumpToOpenState`, `playOpeningSequence` et `prefersReducedMotion` gardent leurs signatures. `HomeMode` est inchangé.

- [ ] **Step 1: Write the failing tests**

Ces trois tests couvrent le **Review Focus n°1, n°3 et n°5**.

```ts
// src/scripts/opening-sequence.test.ts
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { jumpToOpenState, readScene } from './opening-sequence';

/** Minimal DOM carrying every hook the scene reads. */
function mountScene(): void {
  document.body.innerHTML = `
    <div data-gate-arch></div>
    <div data-envelope-stage>
      <div data-envelope>
        <div data-envelope-flap><img data-envelope-flap-face></div>
        <div data-envelope-card></div>
      </div>
    </div>
    <div data-sections><div data-hero-envelope-slot></div></div>`;
}

beforeEach(mountScene);

describe('readScene', () => {
  it('resolves without the panel and shapes the letter used to provide', () => {
    const scene = readScene();
    expect(scene).not.toBeNull();
    expect(scene!.heroSlot).toBeInstanceOf(HTMLElement);
  });

  it('still resolves when the gate arch is absent, as in replay mode', () => {
    document.querySelector('[data-gate-arch]')!.remove();
    expect(readScene()).not.toBeNull();
  });

  it('returns null when the hero slot is missing', () => {
    document.querySelector('[data-hero-envelope-slot]')!.remove();
    expect(readScene()).toBeNull();
  });
});

describe('jumpToOpenState', () => {
  it('leaves the sections visible and the stage gone', () => {
    jumpToOpenState(readScene()!);
    const stage = document.querySelector<HTMLElement>('[data-envelope-stage]')!;
    const sections = document.querySelector<HTMLElement>('[data-sections]')!;
    expect(stage.style.display).toBe('none');
    expect(sections.style.visibility).not.toBe('hidden');
    expect(Number(sections.style.opacity || '1')).toBe(1);
  });
});

describe('playOpeningSequence', () => {
  it('jumps straight to the open state when motion is reduced', async () => {
    vi.spyOn(window, 'matchMedia').mockImplementation((q) =>
      ({ matches: q.includes('prefers-reduced-motion'), media: q } as MediaQueryList));
    const { playOpeningSequence } = await import('./opening-sequence');
    expect(playOpeningSequence(readScene()!)).toBeNull();
    expect(document.querySelector<HTMLElement>('[data-envelope-stage]')!.style.display).toBe('none');
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- opening-sequence`
Expected: FAIL — `heroSlot` n'existe pas, `readScene` exige encore `panel` et `backdrop`.

- [ ] **Step 3: Rework `SceneElements` and `readScene`**

Retirer `backdrop`, `panel`, `shapes` ; ajouter `arch` (optionnel, absent en replay) et `heroSlot` (obligatoire). Le garde de `readScene` ne doit plus exiger les champs supprimés — c'est la cause du Review Focus n°5.

- [ ] **Step 4: Rework the timeline into three movements**

1. L'arche s'efface (sautée si `arch` est `null`) et l'enveloppe entre à l'écran. La Tâche 4 l'a laissée montée dans le DOM mais invisible (ruling R-5) : ce temps la **révèle**, il n'a pas à la créer.
2. Le rabat pivote et la carte monte — **ces deux phases ne changent pas**, y compris `FLAP_OPEN_DEGREES`, `CARD_RISE_RATIO`, `FLAP_SHADED_BRIGHTNESS` et les deux objets `Tempo`.
3. L'enveloppe est transportée jusqu'à `heroSlot` et les sections se révèlent.

Pour le troisième temps : mesurer `heroSlot.getBoundingClientRect()` **après** `waitForImages`, calculer le delta avec la position courante de l'enveloppe, animer `x`/`y`/`scale`, puis reposer l'enveloppe dans le flux. Supprimer `PANEL_FOLDED_CLIP`, `PANEL_OPEN_CLIP` et le stagger des formes.

- [ ] **Step 5: Handle resize during the sequence**

Review Focus n°3. Un `resize` pendant le vol invalide la mesure. Le plus simple qui marche : écouter `resize` le temps de la timeline et, à chaque événement, recalculer la cible et réajuster. Documenter le choix en commentaire.

- [ ] **Step 6: Point `unlock.ts` at the new container**

`[data-letter-slot]` → `[data-sections]`. `openEnvelope`, `wirePasswordForm` et `initHomePage` gardent leur forme ; seuls les sélecteurs changent.

- [ ] **Step 7: Run tests to verify they pass**

Run: `npm test -- opening-sequence`
Expected: PASS.

- [ ] **Step 8: Verify the three modes in the browser**

- Sans cookie : saisir le mot de passe, regarder les trois temps s'enchaîner, l'enveloppe doit finir exactement dans sa boîte du hero.
- `/?animation` avec cookie : la séquence rejoue sans arche.
- `/` avec cookie : la page est directement ouverte.
- Avec `prefers-reduced-motion` forcé (`preview_eval` ou les réglages du navigateur) : la page complète s'affiche d'un coup, sans état intermédiaire.
- Redimensionner la fenêtre pendant l'animation : l'enveloppe atterrit quand même dans sa boîte.

- [ ] **Step 9: Run the gate and commit**

Run: `npm test && npm run check`
Expected: tests PASS, `0 errors` — les erreurs laissées en Tâche 4 doivent avoir disparu.

```bash
git add src/scripts/opening-sequence.ts src/scripts/unlock.ts src/scripts/opening-sequence.test.ts
git commit -m "feat: l'ouverture en trois temps dépose l'enveloppe dans le hero"
```

---

### Task 11: Nettoyage et documentation

**Files:**
- Delete: `src/components/Letter.astro`, `src/components/ShapeCard.astro`, `src/data/shapes.ts`, `src/assets/images/shapes/`
- Modify: `devbook.md`, `docs/sources-lucie.md`

- [ ] **Step 1: Confirm nothing references the deleted units**

Run: `grep -rn "Letter\|ShapeCard\|data/shapes\|data-shape\|images/shapes" src/`
Expected: aucune correspondance. `assets-source/shapes/` n'est **pas** supprimé — c'est la source d'origine envoyée par Lucie.

- [ ] **Step 2: Delete them, then run the gate**

Run: `npm test && npm run check && npm run build`
Expected: tests PASS, `0 errors`, build réussi.

- [ ] **Step 3: Correct the devbook**

§1.4 et §2 décrivent les six formes et la lettre : devenus faux. Les réécrire d'après la spec. §1.1 attend une photo du domaine en fond d'accueil, que la DA remplace par le crème et l'arche — le signaler comme à confirmer avec Lucie plutôt que de l'effacer.

- [ ] **Step 4: Update `docs/sources-lucie.md`**

Les 16 SVG et les cinq PNG ne sont plus « non exploités » : indiquer où ils vivent. Dans « Écarts assumés », la ligne « le formulaire disponible en bas du site » se referme à moitié — il y a désormais un appel en bas de l'accueil, le formulaire restant sur `/rsvp`.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "chore: supprime la lettre et les six formes, met à jour la documentation"
```

---

## Vérification finale

- [ ] `npm test && npm run check && npm run build` au vert.
- [ ] Les sept sections suivent l'ordre et la composition des crops de `docs/sources/da/`.
- [ ] Les sept liens mènent aux bonnes pages ; chaque page revient à l'accueil.
- [ ] Sans cookie, la source de `/` ne contient aucun texte de section.
- [ ] `prefers-reduced-motion` donne la page complète, sans animation.
- [ ] À 375 px, aucune section ne déborde horizontalement.
- [ ] Poids au-dessus de la flottaison ≤ 400 Ko.
