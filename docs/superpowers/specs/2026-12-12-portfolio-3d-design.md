# Portfolio 3D de Maxime Lubrano : document de conception

Date : 12 décembre 2026
Statut : validé par Maxime, à planifier puis construire dans Claude Code.
Fichier compagnon : `prototype-reference.html`. C'est un prototype jetable, qui montre une **direction** et rien d'autre (voir « Le prototype » plus bas).

---

## 1. Intention

Maxime refait de zéro son portfolio (maximelubrano.fr). L'ancien site est jugé trop basique et trop orienté « hacker offensif » : thème terminal Kali, barres de compétences en pourcentage, longue liste d'outils d'attaque.

Le nouveau site doit :
- **faire comprendre vite qui il est et ce qu'il sait faire**, pour son prochain poste. C'est la priorité absolue ;
- **marquer les esprits** en sortant des portfolios habituels, par une expérience 3D vivante pilotée par le scroll, dans l'esprit de fojcikdominik.com (sans copier son style) ;
- donner l'image d'**un professionnel impliqué et passionné**, généraliste en sécurité et infrastructure, et non celle d'un hacker de film.

La règle d'arbitrage est un **compromis** : pas d'originalité qui gêne la lecture, pas de lisibilité qui rend le site banal.

## 2. Public

- **Recruteurs techniques** (RSSI, responsables infra, DSI) : ils doivent voir la profondeur technique.
- **RH non techniques** : ils doivent trouver les infos sans rien comprendre à l'informatique.
- Les deux lisent souvent sur téléphone.

## 3. Objectifs, non-objectifs, anti-objectifs

**Objectifs**
- Les infos (poste, expériences, formation, compétences, contact, CV) sont lisibles et accessibles en un clic depuis le menu.
- Le décor 3D raconte, en arrière-plan, le trajet d'une donnée à travers une infrastructure. Le **sens technique** du décor est un clin d'œil pour les informaticiens : il n'est jamais expliqué.
- Une note A ou A+ sur les en-têtes de sécurité (securityheaders.com et Mozilla Observatory). C'est un portfolio cyber : son propre durcissement fait partie de la démonstration.

**Non-objectifs**
- Pas de blog, pas d'articles, pas de CMS.
- Pas de version anglaise : le site est en français uniquement. Les visiteurs étrangers utiliseront la traduction automatique de leur navigateur. Il faut donc `lang="fr"` sur la page, et aucune info importante écrite dans la 3D ou dans des images, où elle ne serait pas traduite.
- Pas de photo de Maxime.
- Pas de données du visiteur affichées (temps de chargement, navigateur…) : testé, puis rejeté, parce que les visiteurs y verraient de la spéculation.

**Anti-objectifs : ce qui ferait échouer le site même s'il fonctionne**
- Des infos difficiles à trouver ou à lire à cause des animations.
- Un discours qui sonne comme la vente d'un service cyber (« le pare-feu de **votre** entreprise », « menace / défense »…). C'est un portfolio.
- Un parcours expliqué au visiteur (« Étape 3 sur 6 », « cette page a fait tout un trajet », « le paquet est arrivé », sommaire Serveur/Internet/…) : refusé explicitement.
- Les clichés hacker : vert néon sur noir, terminal Kali, pluie de caractères, tête de mort.
- Un site lourd qui rame sur un portable moyen ou sur mobile.

## 4. Contenu (faits vérifiés, à reprendre tels quels)

Ne rien inventer au-delà. Les chiffres d'ambiance du prototype (« uptime 214 j », « 23 tentatives / min ») ne sont pas réels : voir § 6.

**Identité**
- Maxime Lubrano.
- Responsable des systèmes et de la sécurité informatique chez **Akelion**, en alternance.
- Étudiant en **Master Cybersécurité, Ynov Toulouse**, en alternance chez Akelion.
- Langues : français (langue maternelle), anglais (niveau B2).

**Akelion (alternance, poste actuel)**
- Responsable des systèmes informatiques et responsable de la sécurité informatique.
- A monté l'infrastructure de A à Z avec un pare-feu **OPNsense** et du stockage/serveur **Synology**, et a segmenté le réseau.
- A configuré **Entra ID** de zéro et relié **tous les PC** de l'entreprise à **Intune**.
- A décidé et mis en place **toutes les règles de sécurité Intune**.
- Développe actuellement l'**ERP propriétaire** d'Akelion en tant qu'**architecte logiciel, chef de projet et développeur full stack**.
- Dates de début : non communiquées, ne pas en afficher.

**Kapix : stage d'ingénieur cybersécurité, été 2024, 6 semaines** (start-up d'outils no-code)
- Reverse proxy Nginx avec répartition de charge multi-backend, CORS et protection DDoS.
- Certificats HTTPS, GeoIP et règles de sécurité sur les serveurs de préproduction.
- Intégration de Keycloak (IAM).
- Clusters Kubernetes prêts pour la production sur DigitalOcean et Scaleway.
- Répartition de charge de base de données avec Pgpool-II.
- Livrables : un tutoriel, une vidéo sur Nginx, un rapport de recommandations.

**Formation**
- Master Cybersécurité, Ynov Toulouse, en cours, en alternance : sécurité des systèmes, pentest, cryptographie, gouvernance SMSI, DevSecOps. Pas de date de fin affichée.
- Licence Informatique, 2021 à 2024 : développement, réseaux, systèmes d'exploitation, initiation à la cybersécurité.

**Compétences et outils** (à répartir dans les sections, **sans pourcentages**)
- Systèmes et infra : Linux, Docker, Nginx, Kubernetes, Active Directory, Synology.
- Sécurité réseau : OPNsense, pfSense, Suricata, Fail2ban, ufw, segmentation VLAN.
- Identités et postes : Entra ID, Intune, Active Directory, Keycloak.
- Supervision et analyse : Wazuh, Wireshark, Splunk, Nessus, OpenVAS.
- Développement : Bash, Go, JavaScript, C, full stack (ERP).
- Les outils offensifs de l'ancien site (Metasploit, Mimikatz, BloodHound…) ne sont **pas mis en avant**, conformément au repositionnement généraliste.

**Contact**
- E-mail : maxime.lubrano@hotmail.fr (à protéger contre les robots, voir § 8).
- LinkedIn : https://www.linkedin.com/in/maxime-lubrano-66b828263
- GitHub : https://github.com/Lura0XF0
- CV : PDF servi par le site (`/cv.pdf`).

## 5. Structure du site

Une seule page, avec un menu fixe en haut qui mène directement à chaque section. Chaque section est une **rubrique d'infos** (pour les humains) posée sur une **scène 3D** (le décor).

| # | Section (menu)                 | Contenu principal                                              | Scène 3D en fond                          |
|---|--------------------------------|----------------------------------------------------------------|-------------------------------------------|
| 0 | Accueil                        | Nom en grand, poste, Master, 4 domaines forts, CV, contact     | Constellation de points reliés (« beau fond ») |
| 1 | Akelion                        | Rôle, responsabilités, ERP (architecte, chef de projet, full stack) | Salle serveur                          |
| 2 | Formation                      | Master, Licence, langues                                       | Globe Internet                            |
| 3 | Sécurité réseau                | OPNsense, segmentation (Akelion)                               | Pare-feu                                  |
| 4 | Infrastructure et serveurs     | Synology et serveurs (Akelion), stage Kapix                    | Réseau interne                            |
| 5 | Postes et identités            | Entra ID, Intune, règles de sécurité (Akelion)                 | Ordinateur de bureau                      |
| 6 | Contact                        | E-mail, LinkedIn, GitHub, CV                                   | Plongée dans l'écran de l'ordinateur      |

Ajouts décidés par Claude (à confirmer en relisant) :
- Une page **Mentions légales**, courte et liée depuis le pied de page. Elle est exigée en France même pour un site personnel, et indique l'éditeur et l'hébergeur.
- Une balise de fermeture claire en bas de page (copyright, liens).

## 6. Le concept 3D : le trajet d'une donnée

Le décor raconte, sans jamais l'expliquer, le trajet d'une donnée (« le paquet », une petite lumière) depuis un serveur jusqu'à un ordinateur. La caméra suit ce paquet au scroll. Chaque scène fait **ressentir** la sécurité au lieu de la décrire.

**Scènes**
- **Accueil** : constellation 3D de points et de liaisons qui tourne lentement. Le paquet naît en son centre.
- **Salle serveur** : des baies avec des voyants vivants et un câble qui part vers Internet.
- **Internet** : un globe de points, des liaisons légitimes (cyan) et des liaisons venant de **faux serveurs** (rouge), dont les paquets sont stoppés avant d'atteindre le globe. Un anneau chiffré avec un cadenas tourne autour.
- **Pare-feu** : un mur de blocs avec une porte. Le **trafic légitime** passe en flux continu ; les **tentatives** (rouge) s'écrasent sur le mur.
- **Réseau interne** : un switch, des serveurs, des zones séparées par des cloisons translucides. Un **intrus** rouge bute contre une cloison qui s'allume (segmentation).
- **Ordinateur de bureau** : écran, tour, clavier. L'écran affiche des contrôles validés (identité vérifiée, appareil conforme…). Un bouclier flotte à côté.

**Transitions (demandées explicitement)**
1. Accueil vers serveur : descente de la constellation vers la salle serveur.
2. Serveur vers Internet : la caméra **plonge dans le câble** et file à l'intérieur jusqu'au globe.
3. Internet vers pare-feu : **zoom sur un point précis du globe** (repère visible), passage à travers, arrivée face au pare-feu.
4. Pare-feu vers réseau : on **traverse le pare-feu par sa porte**.
5. Réseau vers ordinateur : on **suit un câble réseau** du switch jusqu'à la tour. Proposition de Claude, validée : « je te fais confiance ».
6. Ordinateur vers contact : **plongée dans l'écran**.

**Les clins d'œil techniques**
- De petits textes techniques, très discrets, flottent dans le décor (exemples du prototype : `tls 1.3 certificat vérifié`, `block 23 tentatives / min`, `inter-vlan refusé`, `intune conforme`, `entra id mfa ok`).
- Ils doivent rester **peu visibles** : un informaticien les remarque, un RH passe à côté sans être gêné.
- Les chiffres sont fictifs. Soit on garde des formulations sans chiffres, soit on choisit des valeurs vraisemblables : c'est un décor, pas une donnée.
- Jamais de grands titres 3D « Serveur », « Internet »… : testé, puis refusé, car ça explique le parcours.

**Séparer clairement décor et infos**
- Le décor 3D occupe **tout l'écran, en fond**. Les infos sont du **texte HTML posé par-dessus**, sans encadré de carte, avec un léger dégradé sombre côté texte pour la lisibilité.
- Le texte des infos est de taille normale et compact (pas de titres géants). Le seul grand titre du site est le nom sur l'accueil.
- Pendant la lecture d'une section, la caméra est **à l'arrêt** et le texte parfaitement net. La transition se joue entre deux sections, et le texte s'efface avant qu'elle commence.
- Le texte peut alterner de côté d'une section à l'autre, la scène se cadrant à l'opposé (proposition du prototype, à affiner).

## 7. Direction visuelle (provisoire, à affiner pendant la construction)

- **Ambiance** : sombre, nocturne, premium. Pas de thème clair (refusé).
- **Palette du prototype** : fond bleu pétrole très sombre `#061316`, texte glacier `#DCEFF2`, texte secondaire `#8FB3B8`, accent cyan `#3FE0FF` (le paquet, le légitime), rouge `#FF5A66` (les tentatives, les faux serveurs). Le rouge est réservé au décor, jamais aux infos.
- **Typo du prototype** : Sora pour les titres, Inter pour le texte, une monospace pour les clins d'œil du décor. Elle peut être revue avec le plugin frontend-design, à condition de rester lisible et sérieuse.
- **Lumière** : un halo (bloom) sur les éléments lumineux, du brouillard pour la profondeur et les transitions.
- Les trois pistes visuelles du canevas de design (A clair, B couches, C ligne) ont été **rejetées**. Seul le prototype 3D sert de référence.

## 8. Choix techniques (décidés)

**Base** : **Astro** (site statique) + **Three.js** (sans React Three Fiber) + **GSAP ScrollTrigger** (transitions liées au scroll) + **Lenis** (défilement fluide, synchronisé avec le ticker de GSAP).
- Les infos sont du vrai HTML rendu par Astro : visibles immédiatement, bien référencées par Google, lisibles même si la 3D ne se charge pas.
- La 3D vit dans un seul `<canvas>` plein écran, piloté par un module isolé. Il expose une progression de scroll (de 0 à 6) et ne touche pas au contenu.
- Les dépendances passent par npm et sont **empaquetées par le build**. Aucun script chargé depuis un CDN, pour garder une CSP stricte.

**Modèles 3D : un mélange des deux méthodes**
- Les objets principaux (baies serveur, mur du pare-feu, switch et machines, bureau, écran, tour, clavier) sont modélisés dans **Blender**, que Claude pilote via **Blender MCP**. Ils sont exportés en **glTF/GLB compressé** (Draco ou meshopt) et dans un style cohérent entre toutes les scènes. Les textures viennent de Poly Haven si besoin (gratuit). Les générateurs IA payants (Hyper3D, Hunyuan3D) ne sont pas utilisés.
- Les effets restent **générés par le code** : constellation, globe de points, liaisons, paquets, particules, câbles et leurs anneaux, cloisons, clins d'œil textuels.
- Blender et Blender MCP sont gratuits. Blender doit être installé sur le PC de Maxime.

**Hébergement** : **Cloudflare Pages** (offre gratuite, requêtes statiques gratuites et illimitées), déployé automatiquement depuis un dépôt GitHub. Le domaine `maximelubrano.fr` y sera rattaché.
- Les en-têtes de sécurité sont définis dans un fichier `_headers` : `Content-Security-Policy` stricte (`default-src 'self'`, pas d'`unsafe-inline` pour les scripts, `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`), `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`.
- Les polices sont **auto-hébergées** (pas de Google Fonts distant), pour la CSP et le RGPD.
- GitHub Pages a été écarté parce qu'il ne permet pas de définir d'en-têtes HTTP.

**Outils dans Claude Code**
- **superpowers** (déjà installé) : plan et exécution.
- **frontend-design** (plugin officiel d'Anthropic) : qualité visuelle.
- **Blender MCP** : modélisation (`claude mcp add blender uvx blender-mcp`, plus l'addon Blender).
- **Playwright** (déjà installé) : captures de chaque section et de chaque milieu de transition pour vérifier le rendu.
- Tout skill tiers doit être **lu avant installation**.

## 9. Contraintes de qualité

- **Mobile** : scène allégée (moins de particules, densité de pixels plafonnée, halo réduit ou coupé) et texte en bas d'écran. Tout doit rester lisible sur un écran de 360 px de large.
- **Animations réduites** (`prefers-reduced-motion`) : pas de caméra liée au scroll. On affiche un fond 3D fixe ou une image, et les sections défilent normalement.
- **Sans WebGL** ou en cas d'erreur 3D : le site reste entièrement lisible, avec un fond de repli.
- **Performance** : objectif Lighthouse de 90 ou plus en performance sur ordinateur. Les modèles et textures se chargent progressivement, avec un écran de chargement léger qui n'empêche pas de lire l'accueil. Budget indicatif : moins de 3 Mo de 3D au total.
- **Accessibilité** : navigation au clavier, focus visible, contrastes suffisants (4.5:1), le canvas est masqué aux lecteurs d'écran (`aria-hidden`), et tout le contenu existe en HTML.
- **Référencement** : titre, description et balises Open Graph, plus une image de partage.
- **Vie privée** : pas d'outil d'analyse ni de traceur (décision de Claude, à confirmer). S'il en faut un plus tard, préférer Cloudflare Web Analytics, sans cookie.
- **E-mail** : ne pas l'écrire en clair dans le HTML. On l'assemble en JavaScript au clic ou à l'affichage, ou on utilise la protection d'e-mail de Cloudflare.

## 10. Approches envisagées

| Sujet             | Options étudiées                                                    | Choix et raison |
|-------------------|---------------------------------------------------------------------|-----------------|
| Base technique    | A. Astro + Three.js + GSAP + Lenis. B. Vite + React Three Fiber. C. Next.js | **A** : infos en HTML statique (rapide, lisible, référencé), 3D isolée. B est plus lourd et le contenu dépend du JS. C est surdimensionné. |
| Source des modèles | Blender via MCP. Modèles téléchargés (Sketchfab). 100 % code. Mélange | **Mélange Blender + code** : objets sur mesure et cohérents, effets légers et vivants. Les modèles téléchargés donnent des styles disparates et des licences à vérifier. |
| Hébergement       | GitHub Pages. OVH. Cloudflare Pages                                 | **Cloudflare Pages** : en-têtes de sécurité configurables, gratuit, déploiement Git. GitHub Pages ne permet pas les en-têtes. |
| Mise en page      | Encadrés à côté de la 3D. Texte intégré par-dessus la 3D            | **Par-dessus**, demandé par Maxime. |

## 11. Le prototype (`prototype-reference.html`)

C'est un fichier HTML autonome (Three.js depuis un CDN, modèles faits de formes simples). Il montre :
- la structure en 7 sections et le contenu à jour ;
- la logique « caméra à l'arrêt pendant la lecture, transition entre les sections » ;
- les six transitions, dans une version grossière ;
- les idées de décor (faux serveurs, trafic légitime et tentatives, intrus bloqué, clins d'œil textuels).

**Ce n'est pas une spécification.** Maxime l'a dit explicitement : le texte, sa position, les animations et les modèles sont grossiers et ne sont pas définitifs. Il faut reprendre les idées et refaire l'exécution proprement, en mieux. Ne pas copier son code tel quel : sa structure (tout dans un fichier, CDN, styles en ligne) n'est pas celle du vrai projet.

## 12. Laissé au constructeur

- L'organisation du projet Astro (composants, module 3D, chargement des modèles).
- Les détails de chaque modèle et de chaque animation, dans le respect des §§ 6 et 7.
- Le réglage fin des courbes de caméra, des durées et du lissage.
- Les rédactions de texte, à partir des faits du § 4 uniquement, au ton sobre et professionnel, sans formule commerciale.

## 13. Points en attente

- **CV PDF** : récupérer le fichier actuel de `maximelubrano.fr/cv.pdf` et vérifier qu'il mentionne bien le poste chez Akelion.
- **Domaine** : identifier où est géré le DNS de `maximelubrano.fr` pour le rattacher à Cloudflare Pages.

## 14. Révision du 12/12 au soir : des décors réalistes (prime sur les §§ 6, 7, 10 et 11 là où ils diffèrent)

Maxime a vu le premier passage complet. Verdict : les modèles reprennent trop le prototype, qui n'était qu'un fil directeur. **Tous les décors sont à refaire**, beaucoup plus détaillés et plus propres. Ce qui reste valable : le vrai HTML, le moteur de scroll (caméra à l'arrêt pendant la lecture, transition entre les sections), la sécurité (CSP, rien depuis un CDN), le repli sans WebGL, les faits du § 4 corrigés par le CV.

**Mise en page**
- Le texte est **au milieu**, en général. Fini l'alternance gauche / droite.
- La 3D est **en fond, à opacité réduite** (assombrie, légèrement adoucie derrière le texte) : le texte passe toujours devant et reste parfaitement lisible.
- La présentation du texte doit être **plus recherchée et plus originale** qu'une colonne posée sur un dégradé (pistes en § 14.4).
- **En couleurs** : la palette pétrole et cyan reste la base de l'ambiance, mais les décors prennent leurs vraies couleurs (Terre, voyants vert / orange / bleu / rouge, gaines de câbles, écrans).

**Scènes (chaque modèle ultra détaillé)**
- **Serveur** : un seul serveur vu de face, très détaillé (baies de disques, grilles, poignées, ports), animé avec des voyants de différentes couleurs qui clignotent comme sur un vrai serveur.
- **Câbles** : de vrais câbles (gaine, connecteur). Quand la caméra rentre dedans, on voit l'intérieur : fibre optique (cœur de verre et impulsions de lumière) vers Internet, paires torsadées colorées pour le câble réseau.
- **Internet** : la **vraie planète Terre** (textures de la NASA, libres de droits : jour, lumières des villes la nuit, nuages, atmosphère).
- **Pare-feu** : un vrai boîtier de pare-feu (appareil réseau en rack, ports, voyants, sans marque). Au-dessus, une représentation qui **accepte ou refuse** les requêtes. Pendant la transition vers Réseau, la caméra **entre dans la voie « accepté »**.
- **Réseau** : un vrai switch détaillé, avec à côté des ordinateurs détaillés qui échangent des informations ; certains échanges sont refusés (VLAN).
- **Postes et identités** : la transition se fait en **zoomant sur un poste**. L'écran contient des **fenêtres ouvertes comme un vrai ordinateur**.
- **Contact** : les fenêtres se ferment toutes, et **une fenêtre s'ouvre avec les contacts**. Cette fenêtre est du vrai HTML (lien e-mail, LinkedIn, GitHub, CV), posé exactement sur l'écran 3D.
- **Accueil** (proposition de Claude) : le prototype est abandonné, constellation comprise. Proposition : un très gros plan flou sur les voyants du serveur (effet de profondeur de champ), puis la caméra recule et révèle le serveur pendant la première transition.

### 14.1 Référence : fojcikdominik.com (analysé le 12/12)
- Le site pèse environ **1,5 Mo** au premier affichage : 0,67 Mo de JavaScript (dont Three.js), 0,82 Mo d'images AVIF, aucun modèle 3D lourd, aucune vidéo.
- Une bonne partie de la richesse vient d'**images détaillées affichées dans la 3D avec des effets de shader** (écran incurvé, grain, glitch), plus un nuage de points pour le visage. C'est la clé pour paraître très détaillé sans être lourd.

### 14.2 Poids et faisabilité dans un navigateur
- **Faisable**, à condition de charger **scène par scène** (seule la scène suivante se télécharge pendant la lecture) et de garder deux niveaux de qualité (ordinateur et mobile).
- Méthode : modèles Blender détaillés mais optimisés (biseaux, détails fins dans les textures plutôt qu'en polygones), textures WebP cuites dans Blender (ombres de contact, émissions), instanciation des éléments répétés (disques, ports, touches).
- Estimation : environ **2 Mo** avant que l'accueil s'anime, **7 à 9 Mo** pour tout le parcours sur ordinateur, **4 à 5 Mo** sur mobile (textures réduites). L'ancien budget de 3 Mo est remplacé par ces valeurs.
- Le texte HTML s'affiche toujours en premier : l'objectif Lighthouse ≥ 90 sur ordinateur reste tenable, car la 3D se charge après.
- Les compressions Draco et meshopt restent écartées (elles exigent WebAssembly, donc d'assouplir la CSP). On les réenvisage seulement si le budget est dépassé, avec l'accord de Maxime.

### 14.3 Toujours interdit
Les grands titres 3D qui expliquent le parcours. Les marques reconnaissables sur les appareils (boîtiers génériques). Les faux chiffres présentés comme des données. Les logos ou interfaces copiés d'un vrai système d'exploitation : le bureau est générique.

### 14.4 Pistes pour le texte au milieu (à choisir par Maxime)
- **A. Fenêtres** : chaque section s'ouvre comme une fenêtre translucide au centre (barre de titre discrète, verre dépoli au-dessus du décor). Le récit trouve sa fin sur Contact, où les fenêtres du vrai poste se ferment et la dernière s'ouvre. Recommandée : elle relie la mise en page au décor.
- **B. Colonne éditoriale** : texte centré sans cadre, grand titre de section qui se compose lettre par lettre à l'arrivée, fond assombri en vignette au centre. Plus sobre.
- **C. Fiche technique** : texte centré sur une grille fine, avec des repères de mesure discrets autour (coins, traits), comme une fiche d'équipement. Plus « ingénieur ».
