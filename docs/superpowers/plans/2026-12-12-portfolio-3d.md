# Portfolio 3D de Maxime Lubrano : plan de construction

> **Pour les agents d'exécution :** SOUS-SKILL REQUIS : superpowers:subagent-driven-development ou superpowers:executing-plans, tâche par tâche. Les étapes utilisent des cases (`- [ ]`) pour le suivi.

**Objectif :** construire maximelubrano.fr : une page unique en vrai HTML (Astro) posée sur un décor Three.js plein écran piloté par le scroll, qui raconte sans l'expliquer le trajet d'une donnée, avec une CSP stricte servie par Cloudflare Pages.

**Architecture :** Astro génère tout le contenu en HTML statique, lisible sans JavaScript. Un module 3D isolé (`src/three/`) est chargé en différé ; il ne reçoit qu'un nombre, la progression de scroll de 0 à 6, et ne touche jamais au contenu. Un module de scroll (`src/scripts/scroll/`) calcule cette progression avec GSAP ScrollTrigger et Lenis, gère le fondu du texte et la navigation du menu. Les objets principaux viennent de Blender (GLB), les effets sont générés par le code.

**Pile :** Astro 7.5, Three.js 0.187, GSAP 3.15 (ScrollTrigger), Lenis 1.3, polices @fontsource-variable (Inter, Sora), Vitest 5 (tests unitaires), @playwright/test 1.66 (tests de bout en bout et captures), @axe-core/playwright (accessibilité), @gltf-transform/cli 4.5 (optimisation des modèles), Lighthouse (performance). Blender 5.3 (installé dans `D:\Program Files\Blender Foundation\Blender 5.3`) piloté par Blender MCP.

**Spec :** `docs/superpowers/specs/2026-12-12-portfolio-3d-design.md` (la référence). `docs/superpowers/specs/prototype-reference.html` ne sert que de direction : aucune ligne de son code n'est reprise.

## Contraintes globales

Chaque tâche les inclut implicitement.

- Contenu : uniquement les faits du § 4, **corrigés par le CV de Maxime (12/12) sur deux points** : Kapix = « Stage – Administration Linux et DevOps, juillet à août 2023, Montpellier » ; formation = « Mastère 2 Expert Cybersécurité, Ynov Toulouse, depuis 2021, cursus commencé par le Bachelor Cybersécurité » (plus de Licence Informatique). Le numéro de téléphone reste dans `cv.pdf` mais n'apparaît **jamais** sur le site. Aucune date de début chez Akelion, aucune date de fin pour le Mastère, aucun pourcentage, aucun outil offensif (Metasploit, Mimikatz, BloodHound…).
- Ton : sobre et professionnel. Jamais « votre entreprise », « menace / défense », ni rien qui ressemble à la vente d'un service.
- Le parcours n'est jamais expliqué : pas de « Étape 3 sur 6 », pas de « le paquet est arrivé », pas de grand titre 3D « Serveur », « Internet ».
- Le seul grand titre du site est le nom sur l'accueil. Le reste du texte est de taille normale et compact, sans encadré de carte, avec un léger dégradé sombre côté texte.
- `lang="fr"` ; aucune info importante dans la 3D ou dans une image.
- Pas de photo, pas de données du visiteur, pas d'outil d'analyse ni de traceur, aucun cookie.
- Palette : fond `#061316`, texte `#DCEFF2`, texte secondaire `#8FB3B8`, accent `#3FE0FF`, rouge `#FF5A66` réservé au décor, jamais aux infos. Contraste du texte ≥ 4.5:1.
- Typo : Sora (titres), Inter (texte), monospace système pour les clins d'œil du décor. Polices auto-hébergées via npm.
- Clichés interdits : vert néon sur noir, terminal, pluie de caractères, tête de mort.
- Aucune ressource chargée depuis un autre domaine. Aucun `<script>` en ligne, aucun `<style>` en ligne, aucun attribut `style=""` dans le HTML produit.
- En-têtes (`public/_headers`) : `Content-Security-Policy` avec au minimum `default-src 'self'`, `script-src 'self'` (sans `unsafe-inline`), `object-src 'none'`, `base-uri 'self'`, `frame-ancestors 'none'` ; plus `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`.
- Mobile : lisible à 360 px de large, texte en bas d'écran, scène allégée (densité de pixels plafonnée, moins de particules, halo réduit ou coupé).
- `prefers-reduced-motion` : aucune caméra liée au scroll, fond fixe, sections qui défilent normalement.
- Sans WebGL ou en cas d'erreur 3D : site entièrement lisible avec un fond de repli.
- 3D : moins de 3 Mo au total. Lighthouse performance ≥ 90 sur ordinateur.
- Canvas `aria-hidden="true"`, navigation au clavier, focus visible.
- E-mail jamais en clair dans le HTML.

## Points de validation et commits

Chaque tâche se termine par une **porte de validation** : je te montre le résultat (tests, captures), tu valides, puis je fais **un seul commit** pour la tâche. Rien n'est poussé sur GitHub avant la tâche 10, et seulement avec ton accord.

## Points de focus pour la relecture

Cas que la spec implique sans les nommer, les plus susceptibles de gêner un visiteur. Chacun a son test dans la tâche indiquée.

1. **Lien direct ou clic dans le menu en plein trajet** (`/#formation` ouvert à froid, ou clic sur « Contact » depuis l'accueil) : le texte de la section doit être net et la caméra posée sur sa scène, sans rejouer cinq transitions visibles. → tâche 3.
2. **Tabulation au clavier vers une section dont le texte est effacé** : le focus doit ramener la page sur cette section, texte visible. → tâche 3.
3. **Changement de hauteur d'écran sur mobile** (barre d'adresse qui se replie, rotation) : la progression est recalculée, le texte d'une section au repos reste visible. → tâche 3.
4. **Modèles 3D encore en chargement quand le visiteur défile** (réseau lent) : aucune erreur, le texte n'attend rien, la scène s'affiche quand son modèle arrive. → tâche 4.
5. **Perte du contexte WebGL** (téléphone mis en veille, pilote graphique) : bascule propre vers le fond de repli, sans écran noir ni erreur. → tâche 4.

---

## Structure des fichiers

```
astro.config.mjs            build statique, inlineStylesheets: 'never', assetsInlineLimit: 0
package.json                scripts : dev, build, preview, test, e2e, capture, models, lighthouse
vitest.config.ts
playwright.config.ts        projets "desktop" (1440×900) et "mobile" (360×800), serveur = scripts/serve-dist.mjs
public/_headers             en-têtes de sécurité et de cache
public/cv.pdf               CV fourni par Maxime (CV_Maxime_Lubrano_CDI_Cybersecurite.pdf)
public/models/*.glb         modèles optimisés (sortie de scripts/optimize-models.mjs)
public/og.png               image de partage 1200×630
public/fallback.webp        fond de repli (sans WebGL)
scripts/serve-dist.mjs      serveur statique local de dist/ qui applique public/_headers
scripts/optimize-models.mjs gltf-transform : assets-src/models → public/models
assets-src/models/*.glb     exports bruts de Blender
assets-src/blender/*.blend  fichiers sources Blender
src/content/site.ts         toutes les infos du § 4 et les textes, source unique
src/layouts/Base.astro      <head>, SEO, Open Graph, polices, canvas, scripts
src/components/Header.astro
src/components/Section.astro      enveloppe d'une section (id, côté du texte)
src/components/Footer.astro
src/components/EmailLink.astro
src/components/sections/*.astro   Accueil, Akelion, Formation, Securite, Infra, Postes, Contact
src/pages/index.astro
src/pages/mentions-legales.astro
src/styles/tokens.css, src/styles/global.css
src/scripts/main.ts               point d'entrée : capacités, e-mail, scroll, 3D en différé
src/scripts/capabilities.ts
src/scripts/email.ts
src/scripts/scroll/progress.ts    calculs purs (testés)
src/scripts/scroll/controller.ts  Lenis + ScrollTrigger + fondus + menu + focus
src/three/Stage.ts                rendu, post-traitement, boucle, repli
src/three/quality.ts              réglages par niveau (high / low)
src/three/types.ts
src/three/assets.ts               chargement GLB progressif
src/three/packet.ts               le paquet et sa traînée
src/three/route.ts                images-clés caméra et six transitions
src/three/notes.ts                clins d'œil textuels
src/three/scenes/constellation.ts, serverRoom.ts, globe.ts, firewall.ts, network.ts, desk.ts
tests/unit/*.test.ts
tests/e2e/*.spec.ts
tests/visual/capture.spec.ts      captures (dossier de sortie ignoré par git)
```

## Interfaces partagées

À respecter à l'identique d'une tâche à l'autre.

```ts
// src/content/site.ts
export const SECTION_IDS = ['accueil','akelion','formation','securite','infra','postes','contact'] as const;
export type SectionId = typeof SECTION_IDS[number];
export type Side = 'left' | 'right' | 'center';
export interface SectionMeta { id: SectionId; menuLabel: string; side: Side }
export const SECTIONS: SectionMeta[];   // ordre = SECTION_IDS ; côtés : left, right, left, right, left, right, center

// src/scripts/scroll/progress.ts
export const REST_END = 0.4;   // part d'une section où la caméra est à l'arrêt
export const FADE = 0.08;      // durée des fondus du texte, en part de section
export function progressFromScroll(scrollY: number, tops: number[]): number;      // 0..6, bornée
export function restScrollY(index: number, tops: number[]): number;               // = tops[index]
export function textOpacity(index: number, p: number): number;                    // 0..1 ; fondu d'entrée sur [index - FADE, index], de sortie sur [index + REST_END - FADE, index + REST_END]
export function transitionPhase(p: number): { from: number; t: number };          // t = 0 au repos, 0..1 lissé pendant la transition from → from+1

// src/scripts/capabilities.ts
export type QualityTier = 'high' | 'low';
export function detectCapabilities(): { webgl: boolean; reducedMotion: boolean; tier: QualityTier };

// src/scripts/email.ts
export function assembleEmail(user: string, reversedDomain: string): string;
export function hydrateEmailLinks(root: ParentNode): void;   // lit data-u et data-d sur [data-email]

// src/three/types.ts
export interface CameraKey { position: THREE.Vector3; target: THREE.Vector3; packet: THREE.Vector3 }
export interface SceneModule {
  id: SectionId;
  group: THREE.Group;
  anchors: Record<string, THREE.Vector3>;   // points en coordonnées monde utilisés par les transitions
  key(side: Side, tier: QualityTier): CameraKey;
  update(time: number, dt: number, active: boolean): void;   // active = scène visible, sinon animations gelées
  attachModel?(gltf: GLTF): void;
}

// src/three/route.ts
export function buildRoute(scenes: SceneModule[], tier: QualityTier): Route;
export interface Route { sample(p: number, out: CameraKey): { flash: number } }

// src/three/Stage.ts
export function createStage(canvas: HTMLCanvasElement, opts: { tier: QualityTier; reducedMotion: boolean }): Promise<Stage>;
export interface Stage { setProgress(p: number): void; dispose(): void }
// État publié sur <html> : data-stage = "loading" | "ready" | "fallback", data-progress = progression lissée (2 décimales)
// Mise en page : la classe html.is-staged active les sections hautes et les fondus ; sans elle, défilement normal.
```

---

### Tâche 0 : Outils (avant toute construction)

**Fichiers :** aucun fichier du site.

- [ ] **Étape 1 : frontend-design.** Vérifier qu'il figure dans les skills disponibles. Résultat constaté le 12/12 : `frontend-design:frontend-design` est présent. Il sera invoqué au début des tâches 2 et 4.
- [ ] **Étape 2 : lire Blender MCP avant installation.** Lire le README et `addon.py` du dépôt `ahujasid/blender-mcp` ; te résumer ce qu'il exécute, s'il envoie de la télémétrie (et comment la couper), et sa compatibilité avec Blender 5.3. Garder les intégrations Hyper3D et Hunyuan3D désactivées (spec § 8).
- [ ] **Étape 3 : installer le serveur MCP, avec ton accord.** `claude mcp add blender uvx blender-mcp` (uv est déjà installé : `C:\Users\maxim\.local\bin\uvx.exe`).
- [ ] **Étape 4 : installer l'addon, avec toi.** Je télécharge `addon.py` (avec ton accord), tu l'installes dans Blender : Édition › Préférences › Modules complémentaires › Installer depuis le disque, tu l'actives, puis panneau latéral (N) › BlenderMCP › Connect.
- [ ] **Étape 5 : vérifier.** Appeler l'outil d'info de scène de Blender MCP. Attendu : la scène par défaut est décrite.
- [ ] **Étape 6 : Playwright.** Vérifier que le serveur MCP Playwright répond (déjà constaté) ; le lanceur de tests @playwright/test arrive en tâche 1 via npm et utilise le Chromium déjà présent.
- [ ] **Porte :** tu confirmes que Blender MCP fonctionne. Aucun autre skill tiers n'est proposé pour l'instant ; si j'en trouve un utile, je te le montre et je le lis avant.

### Tâche 1 : Socle Astro, tests et en-têtes de sécurité

**Fichiers :**
- Créer : `package.json`, `astro.config.mjs`, `tsconfig.json`, `vitest.config.ts`, `playwright.config.ts`, `.gitignore`, `public/_headers`, `scripts/serve-dist.mjs`, `src/pages/index.astro` (page minimale), `src/layouts/Base.astro`
- Tests : `tests/unit/headers.test.ts`, `tests/e2e/security.spec.ts`

**Interfaces :** produit `npm run build`, `npm run test`, `npm run e2e`, et le serveur `node scripts/serve-dist.mjs --port 4321` qui sert `dist/` avec les en-têtes du bloc `/*` de `_headers`.

- [ ] **Étape 1 :** `git init`, puis `npm create astro@latest` en mode vide et TypeScript strict, et `npm i three gsap lenis @fontsource-variable/inter @fontsource-variable/sora` et `npm i -D vitest @playwright/test @axe-core/playwright @gltf-transform/cli lighthouse @types/three`. Versions figées dans `package.json` après installation.
- [ ] **Étape 2 : test des en-têtes (doit échouer).** `tests/unit/headers.test.ts` lit `public/_headers` et vérifie : la CSP contient `default-src 'self'`, `script-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `frame-ancestors 'none'`, `form-action 'none'` ; ne contient ni `unsafe-inline`, ni `unsafe-eval`, ni `http:`, ni `https:` ; présence de `Strict-Transport-Security: max-age=63072000; includeSubDomains`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (camera, microphone, geolocation, usb, payment à `()`), `X-Frame-Options: DENY`, `Cross-Origin-Opener-Policy: same-origin`.
- [ ] **Étape 3 :** `npm run test`. Attendu : échec, fichier absent.
- [ ] **Étape 4 : écrire `public/_headers`.** CSP de départ : `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' blob:; font-src 'self'; connect-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'; upgrade-insecure-requests`. Une directive ne s'élargit que si un test de violation le prouve nécessaire, et le motif est noté en commentaire dans le fichier. Cache : `/_astro/*` et `/models/*` en `public, max-age=31536000, immutable`.
- [ ] **Étape 5 :** `npm run test`. Attendu : réussite.
- [ ] **Étape 6 : test de sécurité du HTML produit (doit échouer sur une page qui en contient).** `tests/e2e/security.spec.ts` : (a) aucun fichier `dist/**/*.html` ne contient `<script` sans `src`, ni `<style`, ni ` style="` ; (b) sur la page servie par `serve-dist.mjs`, aucun événement `securitypolicyviolation` (écouté via un script d'initialisation Playwright) et aucune requête vers une autre origine que `http://localhost:4321`.
- [ ] **Étape 7 :** configurer `astro.config.mjs` (`build.inlineStylesheets: 'never'`, `vite.build.assetsInlineLimit: 0`) et vérifier dans `dist/` qu'Astro n'insère aucun script en ligne. Si Astro 7 en insère un pour un script court, le forcer en fichier externe (import depuis `src/scripts/main.ts`). Lancer `npm run build && npm run e2e`. Attendu : réussite.
- [ ] **Porte puis commit :** `chore: socle Astro, tests et en-têtes de sécurité`.

### Tâche 2 : Contenu en vrai HTML, menu, pied de page, mentions légales

Invoquer `frontend-design:frontend-design` au début : il peut affiner la typo et la mise en page dans le cadre des contraintes globales.

**Fichiers :**
- Créer : `src/content/site.ts`, `src/components/*.astro`, `src/components/sections/*.astro`, `src/pages/mentions-legales.astro`, `src/styles/tokens.css`, `src/styles/global.css`, `src/scripts/email.ts`, `src/scripts/main.ts`, `public/og.png`
- Tests : `tests/unit/email.test.ts`, `tests/e2e/content.spec.ts`, `tests/e2e/a11y.spec.ts`

**Interfaces :** produit `SECTIONS`, `SECTION_IDS`, `assembleEmail`, `hydrateEmailLinks` (voir Interfaces partagées). Chaque section : `<section id="{id}" data-side="{side}" class="section"><div class="section__sticky"><div class="section__text">…</div></div></section>`.

**Textes (faits du § 4 uniquement, à valider avec ce plan) :**

| Section | Texte |
|---|---|
| Accueil | Surtitre « Systèmes, sécurité et infrastructure ». Titre `h1` « Maxime Lubrano ». « Responsable des systèmes et de la sécurité informatique chez Akelion, en alternance. Étudiant en Mastère Expert Cybersécurité à Ynov Toulouse. » Quatre domaines : Infrastructure, Sécurité réseau, Postes et identités, Développement full stack. Boutons « Télécharger mon CV » (`/cv.pdf`) et « Me contacter » (`#contact`). |
| Akelion | `h2` « Akelion ». « Responsable des systèmes informatiques et de la sécurité informatique, en alternance. » Liste : infrastructure montée de A à Z, avec un pare-feu OPNsense et des serveurs et du stockage Synology ; réseau segmenté ; Entra ID configuré de zéro et tous les PC de l'entreprise reliés à Intune ; toutes les règles de sécurité Intune décidées et mises en place. Bloc « En cours » : développement de l'ERP propriétaire d'Akelion, comme architecte logiciel, chef de projet et développeur full stack. Compétences en développement : Bash, Go, JavaScript, C, full stack. |
| Formation | Mastère 2 Expert Cybersécurité, Ynov Toulouse, depuis 2021, en alternance chez Akelion, cursus commencé par le Bachelor Cybersécurité : sécurité des systèmes, pentest, cryptographie, gouvernance SMSI, DevSecOps. Langues : français (langue maternelle), anglais (niveau B2). |
| Sécurité réseau | Chez Akelion : mise en place du pare-feu OPNsense et segmentation du réseau. Outils : OPNsense, pfSense, Suricata, Fail2ban, ufw, segmentation VLAN. Supervision et analyse : Wazuh, Wireshark, Splunk, Nessus, OpenVAS. |
| Infrastructure et serveurs | Akelion : serveurs et stockage Synology, dans l'infrastructure montée de A à Z. Kapix, Montpellier, stage d'administration Linux et DevOps, juillet à août 2023, start-up d'outils no-code : reverse proxy Nginx avec répartition de charge multi-backend, CORS et protection DDoS ; certificats HTTPS, GeoIP et règles de sécurité sur les serveurs de préproduction ; clusters Kubernetes prêts pour la production sur DigitalOcean et Scaleway ; répartition de charge de base de données avec Pgpool-II ; livrables : un tutoriel, une vidéo sur Nginx, un rapport de recommandations. Outils : Linux, Docker, Nginx, Kubernetes, Active Directory, Synology. |
| Postes et identités | Chez Akelion : Entra ID configuré de zéro, tous les PC reliés à Intune, toutes les règles de sécurité Intune décidées et mises en place. Chez Kapix : intégration de Keycloak (IAM). Outils : Entra ID, Intune, Active Directory, Keycloak. |
| Contact | `h2` « Contact ». « Pour un poste ou une question sur mon parcours, écrivez-moi. » E-mail, LinkedIn, GitHub, CV. |
| Pied de page | « © 2026 Maxime Lubrano », Mentions légales, LinkedIn, GitHub. |
| Mentions légales | Éditeur : Maxime Lubrano, contact par l'e-mail protégé. Hébergeur : Cloudflare, Inc. (adresse officielle à vérifier sur cloudflare.com au moment de l'écrire). Données : aucun cookie, aucun outil de mesure d'audience, aucune donnée collectée. |

Menu : Akelion, Formation, Sécurité réseau, Infrastructure, Postes et identités, Contact (mis en avant), plus le nom qui ramène à l'accueil. Sur mobile, menu repliable en bouton accessible (`aria-expanded`, fermeture à Échap), sans script en ligne.

- [ ] **Étape 1 : tests unitaires de l'e-mail (doivent échouer).** `assembleEmail('maxime.lubrano', 'rf.liamtoh')` vaut `'maxime.lubrano@hotmail.fr'` ; `hydrateEmailLinks` transforme `<a data-email data-u="maxime.lubrano" data-d="rf.liamtoh">` en lien `href="mailto:maxime.lubrano@hotmail.fr"` dont le texte est l'adresse.
- [ ] **Étape 2 :** `npm run test`. Attendu : échec. Puis écrire `src/scripts/email.ts`. Attendu : réussite.
- [ ] **Étape 3 : tests de contenu (doivent échouer).** `tests/e2e/content.spec.ts`, sur ordinateur et mobile :
  - `html[lang="fr"]`, un seul `h1`, texte « Maxime Lubrano » ;
  - les sept sections `#accueil` … `#contact` existent et le menu contient un lien vers chacune des six dernières ;
  - chaque chaîne de la liste `FACTS` (exportée de `site.ts` : « OPNsense », « Synology », « Entra ID », « Intune », « ERP », « Ynov Toulouse », « Mastère », « Bachelor Cybersécurité », « 2023 », « B2 », « Kapix », « Pgpool-II », « Keycloak », « DigitalOcean », « Scaleway ») est présente dans le texte visible ;
  - aucun « % » dans le texte, aucune des chaînes « Metasploit », « Mimikatz », « BloodHound », « votre entreprise », « Étape », « Licence », « 2024 » ; aucun numéro de téléphone (regex `0\d([ .]?\d{2}){4}` sans résultat) dans le texte ni dans `dist/**/*.html` ;
  - JavaScript coupé : tout le texte est visible, aucune section n'a une opacité inférieure à 1 ;
  - `dist/index.html` ne contient pas « hotmail.fr » ni « maxime.lubrano@ » ; avec JavaScript, le lien e-mail de Contact a `href="mailto:maxime.lubrano@hotmail.fr"` ;
  - à 360 px : `document.documentElement.scrollWidth <= 360` ; le menu mobile s'ouvre, se ferme à Échap et rend le focus au bouton ;
  - `/mentions-legales` répond et est liée depuis le pied de page ;
  - `<meta name="description">`, `og:title`, `og:description`, `og:image` (`/og.png`) présents.
- [ ] **Étape 4 : test d'accessibilité.** `tests/e2e/a11y.spec.ts` : axe-core sans violation de niveau « serious » ou « critical » sur `/` et `/mentions-legales` ; chaque lien et bouton atteint au clavier montre un contour de focus visible.
- [ ] **Étape 5 :** construire les composants, les styles et les textes ; polices importées depuis `@fontsource-variable` dans `global.css`. Sans 3D à ce stade : fond `#061316` uni. `og.png` : nom et poste sur fond du site, généré une fois par capture Playwright d'une page dédiée, non publiée.
- [ ] **Étape 6 :** `npm run build && npm run test && npm run e2e`. Attendu : tout réussit.
- [ ] **Porte :** captures ordinateur et mobile de chaque section en HTML seul. Tu valides les textes et la mise en page, puis commit : `feat: contenu HTML, menu, mentions légales`.

### Tâche 3 : Moteur de scroll, fondus du texte, menu et focus

**Fichiers :**
- Créer : `src/scripts/scroll/progress.ts`, `src/scripts/scroll/controller.ts`, `src/scripts/capabilities.ts`
- Modifier : `src/scripts/main.ts`, `src/styles/global.css`
- Tests : `tests/unit/progress.test.ts`, `tests/e2e/navigation.spec.ts`

**Interfaces :** consomme `SECTIONS`. Produit `progressFromScroll`, `restScrollY`, `textOpacity`, `transitionPhase`, `detectCapabilities`, la classe `html.is-staged`, et un abonnement `onProgress(cb: (p: number) => void): () => void` exporté par `controller.ts` pour la tâche 4.

Mise en page en mode « staged » : chaque section mesure `240lvh` (la dernière `100lvh`), le bloc `.section__sticky` est `position: sticky; top: 0; height: 100svh`. Texte à gauche ou à droite selon `data-side` sur ordinateur, en bas d'écran sur mobile, avec un dégradé sombre du même côté. Sans `is-staged` (pas de JS, animations réduites, pas de WebGL) : sections de hauteur naturelle, défilement normal.

- [ ] **Étape 1 : tests unitaires (doivent échouer).** Avec `tops = [0, 2400, 4800, 7200, 9600, 12000, 14400]` :
  - `progressFromScroll(0, tops) === 0` ; `progressFromScroll(1200, tops) === 0.5` ; `progressFromScroll(14400, tops) === 6` ; `progressFromScroll(99999, tops) === 6` ; `progressFromScroll(-50, tops) === 0` ;
  - `restScrollY(3, tops) === 7200` ;
  - `textOpacity(2, 2) === 1` ; `textOpacity(2, 2 + REST_END - FADE) === 1` ; `textOpacity(2, 2 + REST_END) === 0` (le texte a disparu quand la transition commence) ; `textOpacity(2, 1.5) === 0` ; `textOpacity(2, 2 - FADE / 2)` strictement entre 0 et 1 ; `textOpacity(6, 6) === 1` ;
  - `transitionPhase(2.2)` vaut `{ from: 2, t: 0 }` ; `transitionPhase(3)` vaut `{ from: 3, t: 0 }` ; `transitionPhase(2.7).t` strictement entre 0 et 1 ; `t` est croissante sur `[2 + REST_END, 3)`.
- [ ] **Étape 2 :** `npm run test`. Attendu : échec. Écrire `progress.ts` (t = smoothstep sur `[REST_END, 1]`). Attendu : réussite.
- [ ] **Étape 3 : tests de navigation (doivent échouer).** `tests/e2e/navigation.spec.ts`, ordinateur et mobile :
  - clic sur chaque lien du menu depuis l'accueil : en moins de 2,5 s, le texte de la section cible a une opacité de 1 et son `h2` est dans la fenêtre ;
  - ouverture directe de `/#formation` : texte de Formation à l'opacité 1, `data-progress` entre 1.95 et 2.05, et `data-progress` ne passe jamais par une valeur supérieure à 2.05 pendant le chargement ;
  - depuis l'accueil, Tab jusqu'au premier lien de la section Contact (texte effacé à ce moment) : la page revient sur Contact et le texte est à l'opacité 1 ;
  - redimensionnement de 360×800 à 360×640 puis 800×360 avec la page sur Infrastructure au repos : le texte d'Infrastructure reste à l'opacité 1 ;
  - animations réduites (`reducedMotion: 'reduce'`) : pas de classe `is-staged`, toutes les sections à l'opacité 1.
- [ ] **Étape 4 :** écrire `capabilities.ts` et `controller.ts` : Lenis synchronisé sur le ticker de GSAP (`gsap.ticker.add`, `lagSmoothing(0)`), un ScrollTrigger par section qui publie `p = index + progress`, fondus appliqués par `element.style.opacity` (autorisé par la CSP), `pointer-events: none` sous 0.5 d'opacité. Menu : `lenis.scrollTo(restScrollY(i))`, immédiat si la distance dépasse deux sections, puis `history.replaceState` avec l'ancre. Lien direct au chargement : position immédiate. `focusin` dans une section dont le texte est effacé : saut immédiat sur sa position de repos. `ScrollTrigger.refresh()` sur `resize` (avec anti-rebond de 150 ms).
- [ ] **Étape 5 :** `npm run build && npm run test && npm run e2e`. Attendu : tout réussit.
- [ ] **Porte puis commit :** courte vidéo ou captures du défilement sur fond uni ; commit `feat: moteur de scroll, fondus et navigation`.

### Tâche 4 : Scène 3D de base, paquet, constellation, repli

Invoquer `frontend-design:frontend-design` pour la direction de la lumière et du halo.

**Fichiers :**
- Créer : `src/three/Stage.ts`, `src/three/quality.ts`, `src/three/types.ts`, `src/three/assets.ts`, `src/three/packet.ts`, `src/three/route.ts`, `src/three/scenes/constellation.ts`, `public/fallback.webp`
- Modifier : `src/scripts/main.ts`, `src/layouts/Base.astro` (canvas `aria-hidden="true"` et indicateur de chargement)
- Tests : `tests/unit/route.test.ts`, `tests/unit/quality.test.ts`, `tests/e2e/stage.spec.ts`, `tests/visual/capture.spec.ts`

**Interfaces :** consomme `onProgress`, `detectCapabilities`, `transitionPhase`. Produit `createStage`, `SceneModule`, `CameraKey`, `buildRoute`, `loadModel(name: string): Promise<GLTF>` dans `assets.ts` (charge `/models/{name}.glb`), et les six scènes placeholders (groupes vides positionnés le long du trajet) que les tâches 6 à 8 remplacent.

Réglages (`quality.ts`) : `high` = densité de pixels ≤ 1.75, constellation 1 800 points, halo actif ; `low` (largeur < 768 px ou pointeur grossier) = densité ≤ 1.25, 800 points, halo coupé. Le module 3D est importé dynamiquement après `requestIdleCallback` (ou 1 s), donc jamais sur le chemin de rendu du titre. Rendu suspendu quand l'onglet est caché.

- [ ] **Étape 1 : tests unitaires (doivent échouer).**
  - `route.test.ts` : avec six scènes factices dont les clés sont connues, `sample(i)` et `sample(i + REST_END)` rendent exactement la clé de la scène `i` (caméra à l'arrêt pendant la lecture) ; `sample(i + 1 - 1e-6)` est à moins de 0.01 de la clé `i + 1` (pas de saut en fin de transition) ; pour 600 valeurs de p régulièrement réparties, deux positions caméra successives sont à moins de 2 unités (pas de téléportation) ; `flash` vaut 0 hors des transitions.
  - `quality.test.ts` : les valeurs ci-dessus pour `high` et `low`.
- [ ] **Étape 2 :** `npm run test`. Attendu : échec. Écrire `types.ts`, `quality.ts`, `route.ts` (transitions par défaut : interpolation lissée entre clés, remplacées en tâches 6 à 8). Attendu : réussite.
- [ ] **Étape 3 : tests de la scène (doivent échouer).** `tests/e2e/stage.spec.ts` :
  - avec WebGL : `data-stage` passe à `ready`, aucune erreur console, aucune violation CSP, et un pixel central du canvas n'est pas la couleur de fond pure ;
  - sans WebGL (script d'initialisation qui fait renvoyer `null` à `getContext('webgl2')` et `getContext('webgl')`) : `data-stage="fallback"`, pas de `is-staged`, tout le texte visible ;
  - contexte perdu (`WEBGL_lose_context.loseContext()`) : `data-stage="fallback"` en moins d'1 s, aucune erreur non gérée ;
  - modèles lents (`page.route('**/models/*.glb')` retardé de 5 s) : défilement jusqu'à Akelion, texte à l'opacité 1, aucune erreur console ;
  - animations réduites : `data-progress` identique avant et après un défilement de toute la page.
- [ ] **Étape 4 :** écrire `Stage.ts` (WebGLRenderer, tone mapping ACES, brouillard exponentiel couleur fond, EffectComposer + UnrealBloomPass en `high`), `packet.ts`, `constellation.ts` (points et liaisons générés, rotation lente, le paquet naît au centre), `assets.ts`, le repli (`fallback.webp`, dégradé CSS si l'image manque) et l'indicateur de chargement discret qui ne masque jamais le texte.
- [ ] **Étape 5 : script de captures.** `tests/visual/capture.spec.ts` (`npm run capture`) : pour chaque projet (desktop 1440×900, mobile 360×800), défile jusqu'à `restScrollY(i)` pour i = 0..6, attend que `data-progress` soit à ±0.01 de `i`, capture `captures/{projet}/section-{i}-{id}.png` ; puis pour i = 0..5, défile jusqu'à p = `i + REST_END + (1 - REST_END) / 2` (milieu de transition), attend la même stabilité, capture `captures/{projet}/transition-{i}-{i+1}.png`. 26 captures, dossier `captures/` ignoré par git.
- [ ] **Étape 6 :** `npm run build && npm run test && npm run e2e && npm run capture`. Attendu : tout réussit, 26 fichiers créés.
- [ ] **Porte puis commit :** je te montre l'accueil sur ordinateur et mobile ; commit `feat: scène 3D de base, paquet, constellation et repli`.

### Tâche 5 : Modèles Blender (remplacée par la révision R, en fin de document)

**Fichiers :**
- Créer : `assets-src/blender/{server-rack,firewall-wall,network,desk}.blend`, `assets-src/models/*.glb`, `scripts/optimize-models.mjs`, `public/models/*.glb`
- Tests : `tests/unit/models.test.ts`

**Interfaces :** produit quatre GLB et leurs nœuds nommés, lus par les tâches 6 à 8 :
- `server-rack.glb` : une baie ; matériaux `metal_dark`, `metal_light`, `emissive_led` ; nœuds `led_*` (voyants animés par le code), `anchor_cable_out`.
- `firewall-wall.glb` : mur de blocs avec une porte ; `anchor_door` (centre de la porte), `frame_door` (cadre lumineux).
- `network.glb` : switch et une machine serveur ; `anchor_switch_port`, `led_*`.
- `desk.glb` : bureau, écran, tour, clavier, souris ; `screen` (maillage de l'écran, texture posée par le code), `anchor_screen`, `anchor_tower_port`, `led_*`.

Style commun : volumes simples biseautés, peu de polygones, métal sombre bleuté proche de `#1A2B30`, seules les parties lumineuses en émissif cyan. Pas de texte modélisé. Échelle : 1 unité = 1 m.

- [ ] **Étape 1 : test du budget (doit échouer).** `models.test.ts` : les quatre fichiers existent dans `public/models/` ; leur taille totale est inférieure à 3 × 1024 × 1024 octets ; chaque fichier contient les nœuds nommés listés ci-dessus (lecture avec `@gltf-transform/core`).
- [ ] **Étape 2 :** modéliser chaque objet via Blender MCP, avec une capture Blender après chacun ; enregistrer le `.blend` et exporter le GLB brut.
- [ ] **Étape 3 :** `scripts/optimize-models.mjs` (`npm run models`) : dédoublonnage, nettoyage, soudure, quantification (`KHR_mesh_quantization`), textures en WebP ≤ 1024 px. Ni Draco ni meshopt (pas de WebAssembly, donc pas de `'wasm-unsafe-eval'`).
- [ ] **Étape 4 :** `npm run models && npm run test`. Attendu : réussite.
- [ ] **Porte puis commit :** captures des quatre modèles ; commit `feat: modèles Blender`.

### Tâche 6 : Salle serveur, globe, transitions 1 et 2 (remplacée par la révision R)

**Fichiers :**
- Créer : `src/three/scenes/serverRoom.ts`, `src/three/scenes/globe.ts`
- Modifier : `src/three/route.ts`, `src/three/Stage.ts`
- Tests : `tests/unit/route.test.ts` (complété)

**Interfaces :** consomme `loadModel('server-rack')`, `SceneModule`. Produit les ancres `serverRoom.anchors.cableOut`, `globe.anchors.cableIn`, `globe.anchors.marker` et la courbe `cableServerToGlobe: THREE.CatmullRomCurve3` exportée par `serverRoom.ts`.

Décor : salle serveur avec plusieurs baies (instances du GLB), voyants vivants, un câble lumineux qui part vers Internet. Globe : points répartis en spirale de Fibonacci, liaisons légitimes cyan avec impulsions, liaisons rouges depuis de faux serveurs dont les paquets s'arrêtent avant le globe, anneau chiffré avec cadenas, repère visible sur un point précis (utilisé en tâche 7). Transition 1 : descente de la constellation vers la salle. Transition 2 : la caméra plonge dans le câble et le suit jusqu'au globe.

- [ ] **Étape 1 :** compléter `route.test.ts` : pendant la transition 2, pour t ∈ [0.2, 0.8], la caméra est à moins du rayon du câble de la courbe `cableServerToGlobe` (elle est dedans).
- [ ] **Étape 2 :** `npm run test`. Attendu : échec. Écrire les deux scènes et les deux transitions. Attendu : réussite.
- [ ] **Étape 3 :** `npm run build && npm run e2e && npm run capture`. Attendu : réussite.
- [ ] **Porte puis commit :** captures sections 0 à 2 et transitions 0-1 et 1-2, ordinateur et mobile ; commit `feat: salle serveur, globe et transitions 1-2`.

### Tâche 7 : Pare-feu, réseau interne, transitions 3 et 4 (remplacée par la révision R)

**Fichiers :**
- Créer : `src/three/scenes/firewall.ts`, `src/three/scenes/network.ts`
- Modifier : `src/three/route.ts`
- Tests : `tests/unit/route.test.ts` (complété)

**Interfaces :** consomme `globe.anchors.marker`, `loadModel('firewall-wall')`, `loadModel('network')`. Produit `firewall.anchors.door`, `network.anchors.switchPort`, et la courbe `cableSwitchToTower: THREE.CatmullRomCurve3` exportée par `network.ts`.

Décor : pare-feu, trafic légitime en flux continu par la porte (instances), tentatives rouges qui s'écrasent sur le mur avec un bref éclat. Réseau : switch, serveurs, zones séparées par des cloisons translucides, un intrus rouge qui bute contre une cloison qui s'allume. Transition 3 : zoom sur le repère du globe, traversée avec un bref flash, arrivée face au pare-feu. Transition 4 : traversée du pare-feu par sa porte.

- [ ] **Étape 1 :** compléter `route.test.ts` : pendant la transition 3, la distance caméra–repère décroît jusqu'au flash ; `flash > 0` seulement autour de ce passage ; pendant la transition 4, la caméra traverse le plan du mur à moins d'une demi-largeur de porte de `firewall.anchors.door`.
- [ ] **Étape 2 :** `npm run test`. Attendu : échec. Écrire les deux scènes et les deux transitions. Attendu : réussite.
- [ ] **Étape 3 :** `npm run build && npm run e2e && npm run capture`. Attendu : réussite.
- [ ] **Porte puis commit :** captures sections 3-4 et transitions 2-3 et 3-4 ; commit `feat: pare-feu, réseau et transitions 3-4`.

### Tâche 8 : Bureau, transitions 5 et 6, clins d'œil (remplacée par la révision R)

**Fichiers :**
- Créer : `src/three/scenes/desk.ts`, `src/three/notes.ts`
- Modifier : `src/three/route.ts`, `src/three/Stage.ts`
- Tests : `tests/unit/notes.test.ts`, `tests/unit/route.test.ts` (complété)

**Interfaces :** consomme `cableSwitchToTower`, `loadModel('desk')`. Produit `NOTES: { scene: SectionId; text: string; offset: [number, number, number] }[]` dans `notes.ts`.

Décor : bureau, écran, tour, clavier ; l'écran affiche des contrôles validés (texture canvas : « identité vérifiée », « appareil conforme », « accès conditionnel validé », sans titre qui raconte le trajet) ; un bouclier flotte à côté. Transition 5 : on suit le câble réseau du switch jusqu'à la tour. Transition 6 : plongée dans l'écran, qui devient le fond de Contact.

Clins d'œil, en monospace, opacité ≤ 0.35, petits, jamais au-dessus du texte HTML : `tls 1.3  certificat vérifié`, `dns  réponse falsifiée rejetée`, `backup -> nas  ok`, `pass  tcp/443`, `block  tentatives répétées`, `vlan serveurs`, `vlan postes`, `inter-vlan  refusé`, `intune  conforme`, `entra id  mfa ok`. Aucun chiffre inventé présenté comme une donnée.

- [ ] **Étape 1 : tests (doivent échouer).** `notes.test.ts` : chaque texte de `NOTES` fait moins de 32 caractères, ne contient aucun chiffre hors `tls 1.3` et `tcp/443`, ni « étape », « serveur » seul, « internet » seul ; l'opacité exportée `NOTE_OPACITY` est ≤ 0.35. `route.test.ts` : pendant la transition 5, la caméra reste à moins de 1 unité de `cableSwitchToTower` pour t ∈ [0.2, 0.8] ; à p = 6, la caméra est devant `desk.anchors.screen`, à moins de 4 unités, regard vers l'écran.
- [ ] **Étape 2 :** `npm run test`. Attendu : échec. Écrire la scène, les deux transitions et les notes. Attendu : réussite.
- [ ] **Étape 3 :** `npm run build && npm run test && npm run e2e && npm run capture`. Attendu : réussite, 26 captures.
- [ ] **Porte puis commit :** les 26 captures complètes ; commit `feat: bureau, transitions 5-6 et clins d'œil`.

### Tâche 9 : Mobile, performance et passe finale

**Fichiers :** modifications ciblées selon les mesures. Tests : `tests/e2e/perf.spec.ts`.

- [ ] **Étape 1 : test de performance.** `npm run lighthouse` : Lighthouse en mode ordinateur sur `serve-dist.mjs`, avec le Chromium déjà présent. Attendu : performance ≥ 90, accessibilité ≥ 95, bonnes pratiques ≥ 95, SEO ≥ 95. `perf.spec.ts` : poids total des requêtes `/models/` < 3 Mo ; le `h1` est visible avant la fin du chargement du module 3D (le module est retardé de 3 s par `page.route`).
- [ ] **Étape 2 :** corriger ce qui échoue (découpage des scripts, chargement des modèles scène par scène, densité de pixels, nombre d'instances).
- [ ] **Étape 3 :** relire les 26 captures avec la checklist : texte net et lisible au repos, scène cadrée du côté opposé au texte, aucun rouge dans les infos, aucun texte 3D qui explique le parcours, mobile lisible à 360 px. Lancer le skill `web-design-guidelines` sur les composants.
- [ ] **Étape 4 :** `npm run build && npm run test && npm run e2e && npm run capture && npm run lighthouse`. Attendu : tout réussit.
- [ ] **Porte puis commit :** rapport Lighthouse et captures ; commit `perf: passe mobile et performance`.

### Tâche 10 : Mise en ligne sur Cloudflare Pages (avec toi, rien sans ton accord)

- [ ] **Étape 1 :** créer le dépôt GitHub (privé ou public, à ton choix) et pousser `main`.
- [ ] **Étape 2 :** tu crées le projet Cloudflare Pages relié au dépôt : commande `npm run build`, dossier `dist`, variable `NODE_VERSION=22`.
- [ ] **Étape 3 :** rattacher `maximelubrano.fr` (selon l'endroit où le DNS est géré), activer « Always Use HTTPS ».
- [ ] **Étape 4 :** vérifier sur le site en ligne : securityheaders.com et Mozilla Observatory à A ou A+, aucune violation CSP en console, les 26 captures refaites sur l'URL de production.

---

## Révision R du 12/12 au soir : décors réalistes (spec § 14)

Les tâches 5 à 8 ont été faites puis refusées sur le fond : modèles trop proches du prototype. Leur code a été jeté sur demande de Maxime (12/12 au soir) ; le moteur de transitions et le test des ancres sont réécrits à partir de R2. Ce qui reste : le chargement des modèles par scène, les outils Blender, le correctif de rotation du téléphone, le fondu du dégradé de lecture. Le budget 3D passe à 9 Mo sur ordinateur et 5 Mo sur mobile, chargés scène par scène (§ 14.2). Les contraintes globales « texte côté opposé à la scène » et « palette limitée au cyan » sont levées par le § 14.

Chaque tâche R se termine par une porte de validation avec captures, puis un commit.

### R1 : Mise en page au centre et fond atténué
Texte au milieu selon la piste choisie (§ 14.4), décor en fond à opacité réduite, palette élargie aux vraies couleurs. Tests : le texte de chaque section est centré (écart au centre < 5 % de la largeur), contraste ≥ 4.5:1 mesuré par axe sur les captures, mobile lisible à 360 px. Skill frontend-design pour le dessin.

### R2 : Serveur de face, accueil et fibre optique
Modèle Blender ultra détaillé d'un serveur en rack vu de face (disques, grilles, poignées, ports), textures cuites en WebP. Voyants multicolores animés (activité disque irrégulière, état, réseau). Accueil : gros plan flou sur les voyants, recul à la transition 1. Câble fibre réaliste qui sort du serveur ; transition 2 à l'intérieur (cœur de verre, impulsions). Tests : ancres du modèle, caméra dans le cœur de la fibre pendant la transition, poids des fichiers de la scène.

### R3 : La Terre
Sphère texturée (jour, nuit, nuages, relief) avec atmosphère en shader, textures NASA libres de droits en 2K (ordinateur) et 1K (mobile). Liaisons légitimes et faux serveurs repris en couleur. Transition 3 : zoom sur un point précis du globe, traversée, arrivée face au pare-feu. Tests : poids des textures, repère sur la Terre atteint avant le flash. Ajout du 13/12 (Maxime) : la fibre est un câble sous-marin ; à la fin de la transition 2, la caméra sort du câble au fond de l'eau, remonte à travers la mer puis recule jusqu'à voir la Terre entière.

### R4 : Pare-feu et tri des requêtes
Boîtier pare-feu en rack, générique et détaillé. Au-dessus, un tableau en hologramme : les requêtes arrivent, partent dans la voie « accepté » ou « refusé ». Transition 4 : la caméra entre dans la voie « accepté » et en ressort dans le réseau. Tests : la caméra traverse la voie « accepté » et jamais la voie « refusé ».

### R5 : Switch, ordinateurs et VLAN
Switch 48 ports détaillé avec câbles branchés, plusieurs ordinateurs détaillés à côté. Échanges animés entre eux ; ceux qui traversent les VLAN sont bloqués. Câble réseau réaliste jusqu'au poste ; transition 5 à l'intérieur (paires torsadées colorées). Tests : caméra dans la gaine pendant la transition.

### R6 : Le poste, ses fenêtres et Contact
Poste détaillé (écran, tour, clavier, souris). L'écran affiche un bureau générique avec des fenêtres ouvertes et animées. Transition 6 : zoom sur le poste. Sur Contact, les fenêtres se ferment une à une, puis une fenêtre s'ouvre : c'est la section Contact en vrai HTML, alignée sur l'écran 3D. Tests : la fenêtre Contact est du HTML accessible, cliquable et alignée sur l'écran (écart < 2 %) ; aucune fenêtre 3D ouverte une fois sur Contact.

### R7 : Mobile, performance et passe finale (ex-tâche 9)
Budgets du § 14.2 vérifiés par test, Lighthouse ordinateur ≥ 90, relecture des 26 captures.

### R8 : Mise en ligne (ex-tâche 10), inchangée.

## Questions ouvertes (à trancher avant ou pendant l'exécution)

Tranché le 12/12 : quantification sans Draco ni meshopt ; CV fourni par Maxime (il fait foi sur Kapix et la formation) ; téléphone absent du site ; mentions légales sans adresse postale ; aucun outil d'analyse ; exécution native.

1. **Domaine.** Où est géré le DNS de maximelubrano.fr ? (Nécessaire seulement en tâche 10.)
