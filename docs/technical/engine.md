# Le moteur de rendu et le client — `apps/web`

Rendu isométrique en pixel art léger, en dessin procédural : aucun sprite, aucune image,
aucun moteur 3D. Tout est tracé par `Graphics` de PixiJS 8, à partir des coordonnées
logiques de `packages/core`, dans un tampon plus petit que l'écran puis agrandi au plus
proche voisin — le pixel se voit, fin, et le mouvement reste continu (`@occulis/board/pixel`). Toute partie est arbitrée par le serveur : le client porte les
écrans de compte et de menu, l'entrée en partie, puis le plateau — à la souris ou au
clavier.

## Ce que le client fait, et ne fait pas

**Fait** : les écrans de compte et de menu, l'entrée en partie (appariement rapide,
salon privé, entrée par code), puis la partie elle-même — projection isométrique avec
hauteur, rotation libre du plateau, zoom et déplacement de la caméra, survol, **sélection
d'une pièce au clic et déplacement animé**, l'ATH de partie, occlusion du relief et des
pièces, fog of war et fantômes. Un coup se joue à la souris seulement : la saisie au
clavier a été retirée le 2026-11-20 (`docs/design/rules.md` § 8.1).

**Ne fait pas** : **aucune partie locale**. Il n'existe pas de mode hot-seat ni de
démonstration hors ligne : tant que le serveur n'a pas assis le joueur, il n'y a rien à
jouer et le canevas reste masqué (`docs/design.md` section 2, « pas de local
multiplayer »). Sous `provisional-3`, **une pièce adverse à portée est une destination** : y aller, c'est
la prendre, et la case est cernée comme une prise (`Selection.captures`). Seules les pièces
adverses **visibles** y sont marquées ; une case tenue par une pièce cachée apparaît comme
une case libre, comme le serveur la décrit.

## L'organisation des dossiers

Le dossier dit la **classe de dépendance** du module, pas seulement son sujet. C'est ce
qui permet de savoir d'un coup d'œil ce qui est testable sans navigateur.

| Dossier          | Contenu                                                                                                                                                                       | Dépendances                                                                   |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `view/`          | Projection, caméra, désignation, animation                                                                                                                                    | **Aucune** — ni PixiJS, ni DOM                                                |
| `game/`          | La partie côté client, la sélection, le scénario                                                                                                                              | **Aucune** — ni PixiJS, ni DOM                                                |
| `net/`           | La lecture des messages du serveur                                                                                                                                            | **Aucune** sauf `channel.ts` (WebSocket)                                      |
| `render/pixi/`   | Le dessin ; `board.ts`, chargé à part, monte le plateau                                                                                                                       | PixiJS                                                                        |
| `input/`         | Les gestes sur le canevas                                                                                                                                                     | DOM                                                                           |
| `ui/`            | Les écrans hors partie (menu, attente)                                                                                                                                        | DOM sauf `flow.ts`, `messages.ts`, `piece-info-model.ts`                      |
| `hud/`           | L'ATH de partie, îlot Vue sur la charte : sa traduction pure (`model.ts`), ses composants, sa feuille (`hud.css`)                                                             | Vue, DOM sauf `model.ts`                                                      |
| `account/`       | L'écran de compte, îlot Vue sur `@occulis/ui` dans la page du jeu                                                                                                             | Vue, DOM et réseau sauf `model.ts`                                            |
| `profile/`       | La page de profil, page à part sous `/profile/`, en Vue sur `@occulis/ui`                                                                                                     | Vue, DOM et réseau sauf `model.ts`                                            |
| `locale/`        | La langue courante (`current.ts`) et son choix dans le navigateur (`browser.ts`)                                                                                              | Aucune sauf `browser.ts` (DOM, stockage, cookie)                              |
| `team-builder/`  | Le brouillon d'équipe (`model.ts`), le constructeur (`TeamBuilder.vue`) et son plateau (`placement-canvas.ts`)                                                                | Vue, DOM sauf `model.ts`                                                      |
| `prepare/`       | Les îlots d'avant-partie : fenêtre d'acceptation et déploiement (annonce de l'adversaire comprise)                                                                            | Vue, DOM sauf `model.ts`                                                      |
| `leave/`         | L'îlot « quitter la partie » : la bulle qui demande d'abandonner, accrochée sous le bouton de l'ATH (`<dialog>` en teinte de refus)                                           | Vue, DOM                                                                      |
| `end/`           | La fenêtre de fin d'une partie regardée, chez le spectateur                                                                                                                   | Vue, DOM sauf `model.ts`                                                      |
| `debrief/`       | L'écran de fin d'une partie jouée (`/debrief/:id`) : résultat, Elo, statistiques, faits d'armes (factices) et replay                                                          | Vue, DOM et réseau sauf `model.ts`                                            |
| `presets/`       | Les équipes préparées, depuis le menu                                                                                                                                         | Vue, DOM et réseau                                                            |
| `codex/`         | Le Codex, depuis le menu : les pièces et les règles du ruleset en vigueur                                                                                                     | Vue, DOM sauf `model.ts`                                                      |
| `@occulis/board` | Projection, grain, thèmes du rendu et primitives Canvas 2D, extraits dans `packages/board` pour le site vitrine                                                               | DOM (canevas)                                                                 |
| `admin/`         | Le back-office, page à part sous `/admin/`, en Vue sur `@occulis/ui`, design system compris (`design/`)                                                                       | Vue, DOM et réseau sauf `model.ts`, `design/catalog.ts` et `design/tweaks.ts` |
| `replay/`        | Le rejeu d'une partie, partagé par le back-office et le profil : coups entre deux images (`replay.ts`), plateau Canvas 2D (`replay-canvas.ts`), composant (`ReplayBoard.vue`) | DOM (canevas) et Vue sauf `replay.ts`                                         |
| `theme/`         | Tokens de DA du plateau (`theme.ts`), thème choisi (`theme-choice.ts`), code couleur passé au CSS (`palette.ts`)                                                              | Aucune sauf `theme-choice.ts` et `palette.ts` (DOM)                           |
| `load/`          | La lecture des données des vues Vue : cache, `useLoad`, `<Ready>`, `useHashRoute`                                                                                             | Vue sauf `cache.ts`                                                           |
| `app/`           | La page du jeu découpée par responsabilité : partie en cours, file, amis, compte, plateau, îlots, écran courant, réglages, identifiants de la page                            | DOM et réseau sauf `match-controller.ts`                                      |
| racine           | `main.ts` (composition)                                                                                                                                                       | —                                                                             |

Les modules de `view/`, `game/` et `net/session.ts` sont purs : c'est là que vivent tous
les tests, avec `ui/flow.ts`, `ui/piece-info-model.ts`, `hud/model.ts`, `account/model.ts`,
`profile/model.ts`, `admin/model.ts`, `admin/design/catalog.ts`, `admin/design/tweaks.ts` et `load/cache.ts`. `net/channel.ts` est la
seule exception de son dossier — il ouvre le socket, et rien d'autre.

## Le pipeline, de bout en bout

Rien de tout cela n'existe avant qu'une partie ne commence : les écrans passent d'abord
par `ui/flow.ts`.

```
  ── ENTRÉE EN PARTIE ────────────────────────────────────────────────
  app/account.ts ── whoAmI() ─────────────► identity  (account/ si personne)
  ui/shell.ts    ── clic sur une entrée ──► seek
        │  ui/flow.ts        ── advance() : boot → auth | menu → waiting → game
        └─► net/queue-channel.ts ── joinQueue(intent)
                 └─ matched ─► net/match-channel.ts ── connectToMatch()
                                    └─ welcome + view ─► game/online-match.ts
```

Une fois assis, les gestes mènent à l'application d'une action, puis au rendu ; l'ATH se
redessine à chaque changement.

```
  ── GESTES ──────────────────────────────────────────────────────────
  souris / flèches / boutons de caméra de l'ATH
        │  input/controls.ts   ── seul module qui écoute le canevas
        ├─► view/camera.ts     ── zoomAt / panBy / rotateBy / snapRotation / turn
        ├─► view/picking.ts    ── tileAt() : quelle case est sous le curseur ?
        ├─► onPick()           ── au clic, MatchController.pick() consulte :
        │        game/selection.ts ── resolveClick() → select | play | clear
        └─► onInspect()        ── au clic droit, MatchController.inspect() : la fiche

  ── APPLICATION (app/match-controller.ts) ───────────────────────────
        play(action)
        ├─► game/online-match.ts ── envoie l'action, applique l'anticipation locale
        ├─► view/animation.ts    ── startMove() si la pièce change de case
        └─► showIslands()        ── l'ATH se redessine (hud/model.ts traduit l'état)

  ── RENDU (chaque frame) ────────────────────────────────────────────
        ├─► settle()           ── avance l'aimantation de la rotation
        ├─► advance()          ── avance l'animation, handOver() à son terme
        │
        └─► Scene.render()     ── scene/scene.ts
                 ├── board.position ← origin       (pan : translation, arrondie au pixel)
                 ├── track()                       (retient les instants : vue, sélection, survol, retombée)
                 └── sky, ground, world, overlay, ambient — redessinés à chaque image
```

Le point structurant : **le pan ne reconstruit aucune géométrie** (translation du
conteneur), et toute animation est une fonction de l'horloge de la scène et d'instants
retenus — jamais un état qu'on fait évoluer image par image.

## Chargement et premier rendu

**La convention de tout le client : un écran paraît d'un seul tenant.** Aucune partie d'un
écran ne s'affiche avant les autres — ni cadre vide, ni bloc qui arrive une seconde plus tard
en poussant le reste. **Une seule exception, la navigation à l'intérieur d'une page Vue**
(décision du porteur du projet, 2026-10-29) : un clic doit répondre tout de suite, et
l'écran suivant, s'il n'est pas encore arrivé, montre **son squelette entier** plutôt que de
laisser l'écran qu'on quitte en place (règle 4). Le premier rendu d'une page, lui, reste
d'un seul tenant. Elle vaut pour tout écran à venir ; ses règles et ce qui les porte :

1. **Peinture immédiate du fond.** Chaque page HTML porte en tête de `<head>`, juste après
   l'encodage, le bloc de `criticalHead()` (`packages/ui/src/critical.ts`), injecté au build
   par le greffon `occulis-critical-paint` de `vite.config.ts` : `color-scheme: dark`,
   `theme-color`, le fond en ligne (depuis `BACKGROUND`), la police pixel déclarée en
   `font-display: block` et préchargée — un écran ne paraît jamais dans la police de
   secours pour basculer ensuite —, l'icône d'onglet (`favicon()`, un SVG `data:` aux couleurs
   des tokens), le fondu entre pages et les règles de spéculation. **Aucune couleur n'est écrite dans un `index.html`** ; une nouvelle page
   Vite reçoit le bloc d'office.
2. **Tout ce qu'un écran lit part en même temps.** Chaque page déclare, par route, les
   ressources de son écran (`profile/resources.ts`, `admin/resources.ts` : `resourcesOf(route)`)
   et les **précharge** avant même son premier rendu (`main.ts`), puis à chaque changement de
   route. Une ressource est une clé et sa lecture (`resource(key, load)`) ; le cache
   (`loadCache`) n'en lance qu'une lecture à la fois, quel que soit le nombre de vues qui la
   demandent.
3. **Rien ne paraît avant que tout soit là.** Une vue lit par
   `await useLoad(() => resource)` en tête de son `<script setup>` (`load/use-load.ts`) : tant
   que la ressource n'est jamais arrivée, la vue est **en attente**. La page a
   **une seule frontière `<Suspense>`**, autour de tout l'écran — barre du haut comprise : la page
   reste sur son fond jusqu'à ce que toutes ses vues aient leurs données, puis paraît en une
   fois. Pendant l'attente, seule la `ProgressBar` de la charte, qui n'apparaît qu'après
   0,4 s : une attente courte ne montre rien du tout.
4. **Une navigation est immédiate.** `useHashRoute(parse, resourcesOf, screenOf)` rend la
   route affichée (`route`), la route visée (`target`) et `switching`. Au clic, la barre du
   haut passe à `target` sans attendre. Si tout ce que l'écran suivant lit est déjà dans le
   cache, il remplace l'écran courant dans la même image ; sinon `route` attend que tout soit
   arrivé (`load/hash-route.ts`) et, pendant l'attente, `switching` fait montrer
   `SkeletonScreen` (charte) dans la forme de l'écran visé (`skeletonOf(route)`, `hero`,
   `list` ou `detail`), sous la barre du haut et le bandeau d'usurpation, qui ne bougent
   pas. Il paraît en fondu depuis le transparent (`--occ-base`) : une réponse rapide le
   remplace avant qu'il se voie. **Entre deux états d'un même écran** (`screenOf()` égal :
   une autre page d'une table, une recherche au fil de la frappe, un filtre), pas de
   squelette : l'écran affiché reste jusqu'à ce que l'autre état soit complet. Un écran déjà
   vu revient aussitôt depuis le cache, puis se relit s'il a plus de `FRESH_MS` (3 s) —
   _stale-while-revalidate_. `reload()` relit après une écriture en gardant l'écran.
   **Les liens d'un fragment se préchargent** : `useHashRoute` lit les ressources de la
   route d'un lien `href="#…"` (`load/prefetch-links.ts`) après 60 ms de survol (`HOVER_PREFETCH_MS` : traverser une
   liste ne lance pas une lecture par ligne), dès le focus et dès l'appui — le plus souvent,
   l'écran est arrivé avant le relâchement du clic et le squelette n'a pas lieu.
5. **Pas d'entrée en cascade.** `occ-enter` (charte) est un fondu du bloc entier, jamais de
   ses parties l'une après l'autre ; les écrans du profil et du back-office se remplacent sans
   animation. Un îlot Vue de la page du jeu est rendu **de façon synchrone** (`render()` de Vue,
   `app/island.ts`) avant que `shell.ts` montre son écran : un panneau n'est jamais montré vide
   le temps que Vue dessine son contenu.
6. **Navigation douce entre pages.** `@view-transition { navigation: auto }` fond une page dans
   la suivante (coupé sous `prefers-reduced-motion`) ; les liens internes sont **préchargés au
   survol** (règles de spéculation `prefetch`, `eagerness: moderate`, hors `/api/*`, `/match/*`
   et `/mockups/*`).
   **Le profil et le back-office sont pré-rendus** (`prerender`, même survol). Le fondu part de
   la **première image** de la page d'arrivée, prête ou non : avec la latence du réseau, il
   fondait le jeu vers un écran encore vide (les données pas arrivées), puis l'écran entier
   surgissait — un clignotement. Pré-rendue, la page est complète au clic. Son script a
   tourné en arrière-plan, mais `net/channel.ts` n'ouvre aucun WebSocket tant que
   `document.prerendering` est vrai : la connexion attend `prerenderingchange`, pour ne pas
   annoncer le joueur sur une page qu'il n'a pas ouverte. Quand la page n'a pas été
   pré-rendue (clic sans survol, pré-rendu refusé), `guardPageReveal()` (`load/page.ts`)
   **annule le fondu** si l'écran n'est pas complet à la première image — `markScreenShown()`,
   appelé par la frontière (`<Suspense @resolve>`), ne marque l'écran qu'une fois monté, et la police doit
   être chargée : une coupure franche plutôt qu'un fondu vers le vide. Pour entendre
   `pagereveal` à temps, le script d'entrée de ces deux pages bloque le rendu
   (`blocking="render"`), attribut que Vite retire au build et que `keepRenderBlocking()`
   (`vite.config.ts`) repose. Le jeu n'est que préchargé : sa page ouvre bien plus qu'un canal.
   Les fichiers hachés de `/assets/` se gardent un an (`public/_headers`,
   lu par les assets de Cloudflare — un fichier existant est servi **avant** le Worker, qui ne
   peut donc pas poser ces en-têtes lui-même).

Le cache est **en mémoire seulement**, par décision : rien de ce qu'un joueur a lu n'est écrit
sur le poste, et il meurt avec la page.

**La page du jeu**, en DOM natif, applique la même règle à la main. L'identité (`whoAmI()`), la
liste d'amis du menu (`friendsOverview`) et la partie à reprendre (`currentMatch()`) partent
**ensemble** au démarrage de `main()`, sans attendre le canal social. L'**amorce**
(`#screen-boot`, étape `boot` de `ui/flow.ts`) ne montre que la barre de chargement ; le menu ne
paraît qu'une fois l'identité **et** la liste d'amis arrivées (`friendsBeforeMenu()`), le
panneau Amis compris. Au-delà de `MENU_DEADLINE_MS` (2,5 s), le menu paraît sans la liste,
plutôt que de ne pas paraître. Le formulaire de compte est dessiné avant que son écran soit
montré. Le **plateau** est chargé à part (`render/pixi/board.ts`) : PixiJS n'est ni téléchargé ni
analysé avant d'afficher le menu ; il se charge au repos une fois le menu affiché, avec les
équipes préparées, pour que l'écran des équipes s'ouvre complet.

| Module                                                                                  | Rôle                                                                                                                                                                                                      |
| --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `load/cache.ts` — `resource()`                                                          | Une lecture nommée : une clé et sa fonction de lecture                                                                                                                                                    |
| `load/cache.ts` — `LoadCache.request()`                                                 | Lit une ressource : reprend la lecture en cours, rend une réponse fraîche (`FRESH_MS`) sans relire sauf `force`, ne rejette jamais (un échec est une réponse)                                             |
| `load/cache.ts` — `LoadCache.preload()`                                                 | Lance plusieurs lectures à la fois, sans attendre                                                                                                                                                         |
| `load/cache.ts` — `LoadCache.peek()`, `value()`, `set()`, `invalidate()`, `subscribe()` | État d'une clé (même objet tant qu'il n'a pas changé), dernière valeur réussie, valeur obtenue autrement, oubli, abonnement                                                                               |
| `load/cache.ts` — `loadedOf()`                                                          | L'état d'une clé arrivée, vu par une vue : `failed` ou `ready` (`refreshing` pendant une relecture)                                                                                                       |
| `load/cache.ts` — `PendingCount`                                                        | Le nombre de lectures en cours ; ses abonnés sont prévenus après coup (microtâche), une lecture pouvant démarrer pendant un rendu                                                                         |
| `load/cache.ts` — `loadCache`, `pendingLoads`                                           | Les instances de la page                                                                                                                                                                                  |
| `load/use-load.ts` — `useLoad()`                                                        | S'attend (`await`) en tête d'une vue : la vue reste **en attente** tant que la ressource n'est jamais arrivée, se relit si elle n'est plus fraîche ou si sa source change ; `reload()` force la relecture |
| `load/use-load.ts` — `usePending()`                                                     | Vrai tant qu'une lecture est en cours : la `ProgressBar` le suit                                                                                                                                          |
| `load/Ready.vue`                                                                        | Le refus (`EmptyState`) ou le rendu d'une ressource arrivée, par son emplacement `#default="{ value }"`                                                                                                   |
| `load/hash-route.ts` — `useHashRoute()`                                                 | La route affichée et la route visée ; un changement est immédiat si l'écran est en cache, attend avec squelette sinon ; précharge les liens au survol (`prefetch-links.ts`)                               |

Le fil d'un ami (`ChatView`) lit sa première page par `useLoad(chat(id))`, puis y fond ce que
le canal pousse, ce qu'on envoie et les messages plus anciens (`merged()`, sans doublon, dans
l'ordre d'envoi, `friends/thread.ts`). La liste d'amis du profil (`provideSocial()`,
`profile/social.ts`) part de la valeur du cache — la page l'a attendue avant de paraître
(`ProfilePage.vue`, pour un compte vérifié) — et se relit à chaque ouverture du canal social.

## Carte des modules

| Fichier                                                                                      | Rôle                                                                                                                                                                                                                    | Pur ?                                           |
| -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| `apps/web/src/app/match-controller.ts`                                                       | La partie en cours : canal, partie, coup en attente, sélection, animation, déploiement, spectateur                                                                                                                      | oui                                             |
| `apps/web/src/app/matchmaking.ts`                                                            | La file d'attente : `seek()`, `close()`, la partie proposée (`proposal`) et son compte à rebours                                                                                                                        | non                                             |
| `apps/web/src/app/friends.ts`                                                                | Le panneau d'amis, le canal social et le défi en attente ; la liste attendue avant le menu, au plus `MENU_DEADLINE_MS`                                                                                                  | non                                             |
| `apps/web/src/app/account.ts`                                                                | L'identité rendue par le serveur (`refresh()`), l'îlot de compte, les retours par l'URL, déconnexion et fin d'usurpation                                                                                                | non                                             |
| `apps/web/src/app/board-view.ts`                                                             | Charge `render/pixi/board.ts` une seule fois (`ensure()`, `prewarm()`), tient la caméra, rend clics et images à `MatchController`                                                                                       | non                                             |
| `apps/web/src/app/islands.ts`                                                                | Le contrat de chaque îlot de la page du jeu ; les monte et les redessine ensemble, leurs propriétés lues chez leurs modules                                                                                             |
| `apps/web/src/app/island.ts`                                                                 | `mountIsland()` : un composant de la charte posé sous `UiRoot` dans un élément de la page, rendu de façon synchrone                                                                                                     | non                                             |
| `apps/web/src/app/navigation.ts`                                                             | L'écran courant : `go()` fait avancer `ui/flow.ts`, réaffiche les écrans et montre ou cache l'engrenage                                                                                                                 | non                                             |
| `apps/web/src/app/preferences.ts`                                                            | Thème et langue retenus au démarrage, engrenage des réglages (`chooseTheme` sous le voile)                                                                                                                              | non                                             |
| `apps/web/src/app/page.ts`                                                                   | `element()` et les identifiants de `index.html`, regroupés par module qui les reçoit                                                                                                                                    | non                                             |
| `apps/web/src/main.ts`                                                                       | Racine de composition : crée les modules de `app/` et les relie                                                                                                                                                         | non                                             |
| `apps/web/src/load/cache.ts`                                                                 | Cache des lectures, état d'une lecture, compteur des lectures en cours                                                                                                                                                  | oui                                             |
| `apps/web/src/load/use-load.ts`, `Ready.vue`, `hash-route.ts`, `page.ts`                     | `useLoad()`, `usePending()`, `<Ready>`, `useHashRoute()`, `guardPageReveal()`                                                                                                                                           | non                                             |
| `apps/web/public/_headers`                                                                   | En-têtes de sécurité de toutes les pages ; cache d'un an des fichiers hachés de `/assets/`, d'une semaine de la police                                                                                                  | —                                               |
| `apps/web/public/fonts/`                                                                     | La police pixel Tiny5 (sous-ensemble latin) et sa licence OFL, à adresse fixe                                                                                                                                           | —                                               |
| `packages/board/src/theme.ts`                                                                | Couleurs reprises de `tokens.ts`, métriques, alphas et épaisseurs du rendu                                                                                                                                              | oui                                             |
| `packages/board/src/iso.ts`                                                                  | Projection isométrique et géométrie des cases                                                                                                                                                                           | oui                                             |
| `apps/web/src/view/camera.ts`                                                                | État de caméra et ses transitions                                                                                                                                                                                       | oui                                             |
| `apps/web/src/view/picking.ts`                                                               | Point à l'écran → case du plateau                                                                                                                                                                                       | oui                                             |
| `apps/web/src/view/animation.ts`                                                             | Interpolation d'un déplacement de pièce                                                                                                                                                                                 | oui                                             |
| `packages/board/src/pixel.ts`                                                                | Le grain du plateau (`pixelResolution()`), arrondi à la grille, mélange de couleurs, respiration                                                                                                                        | oui                                             |
| `apps/web/src/view/easing.ts`                                                                | Les courbes d'animation                                                                                                                                                                                                 | oui                                             |
| `apps/web/src/view/reveal.ts`                                                                | La lumière de chaque case, animée : vague de ligne de vue                                                                                                                                                               | oui                                             |
| `apps/web/src/view/effects.ts`                                                               | Entrée du plateau, cascade, retombée, matérialisation                                                                                                                                                                   | oui                                             |
| `packages/board/src/matter.ts`                                                               | La teinte du dessus d'une case, selon sa hauteur et sa visibilité                                                                                                                                                       | oui                                             |
| `apps/web/src/view/ambient.ts`                                                               | Poussières, lucioles, étoiles, constellations, étoiles filantes : à graine, fonctions du temps                                                                                                                          | oui                                             |
| `apps/web/src/game/online-match.ts`                                                          | La partie arbitrée par le serveur, vue du client                                                                                                                                                                        | oui                                             |
| `apps/web/src/game/hypothesis.ts`                                                            | `PlayerView` → position telle que le joueur peut la croire                                                                                                                                                              | oui                                             |
| `apps/web/src/game/movement-diff.ts`                                                         | Ce que deux vues successives ont fait bouger                                                                                                                                                                            | oui                                             |
| `apps/web/src/game/trap-events.ts`                                                           | Ce que deux vues successives disent des pièges : posé, aperçu, déclenché                                                                                                                                                | oui                                             |
| `apps/web/src/game/selection.ts`                                                             | Sélection d'une pièce et résolution d'un clic                                                                                                                                                                           | oui                                             |
| `apps/web/src/game/scenario.ts`                                                              | Résout la carte annoncée par le serveur                                                                                                                                                                                 | oui                                             |
| `apps/web/src/net/session.ts`                                                                | Réduction des messages serveur en état de session                                                                                                                                                                       | oui                                             |
| `apps/web/src/net/queue-channel.ts`                                                          | Le canal de la file : appariement, salon, entrée par code                                                                                                                                                               | non                                             |
| `apps/web/src/net/match-channel.ts`                                                          | Le canal d'une partie, assis (`connectToMatch`) ou spectateur (`watchMatch`)                                                                                                                                            | non                                             |
| `apps/web/src/net/social-channel.ts`                                                         | Le canal social de la page (`/api/social`)                                                                                                                                                                              | non                                             |
| `apps/web/src/social/model.ts`                                                               | État social : liste d'amis retouchée par les poussées, défis, non-lus, relation à un joueur (`relationTo()`), refus traduits (`social.errors`)                                                                          | oui                                             |
| `apps/web/src/net/http.ts`                                                                   | `request()` : un appel JSON qui ne rejette jamais, échec mis en mots par la famille d'appels (`ErrorWording`) ; `jsonInit()`                                                                                            | non                                             |
| `apps/web/src/social/api.ts`                                                                 | Appels des routes d'amis, partagés par le menu et le profil ; comme `profile/api.ts` et `admin/api.ts`, sur `net/http.ts`                                                                                               | non                                             |
| `apps/web/src/ui/menu-board-model.ts`                                                        | La position peinte en fond du menu : carte courante, équipes par défaut, vue et fog du camp A                                                                                                                           | oui                                             |
| `apps/web/src/ui/menu-board.ts`                                                              | Le plateau en fond du menu, de l'attente et de « partie trouvée », peint en Canvas 2D ; repeint au redimensionnement et au changement de thème ; `mountMenuBoard()` rend de quoi le démonter                            | non                                             |
| `apps/web/src/ui/friends-panel.ts`                                                           | Le panneau « Amis » du menu : défis reçus, présence, défier, regarder                                                                                                                                                   | non                                             |
| `apps/web/src/net/channel.ts`                                                                | Transport WebSocket et reconnexion                                                                                                                                                                                      | non                                             |
| `apps/web/src/net/backoff.ts`                                                                | Délai avant la n-ième tentative de reconnexion                                                                                                                                                                          | oui                                             |
| `apps/web/src/ui/flow.ts`                                                                    | Quel écran a lieu d'être : amorce, compte, menu, attente, partie                                                                                                                                                        | oui                                             |
| `apps/web/src/ui/shell.ts`                                                                   | Les écrans hors partie : affichage et gestes ; ils paraissent sans l'ouverture des fenêtres, réservée à celles qu'un clic ouvre, et le passage du menu à l'attente se fait sous le voile tramé                          | non                                             |
| `apps/web/src/ui/veil.ts`                                                                    | Le voile tramé qui balaie l'écran pendant une bascule : changement de thème, entrée dans la recherche ou la création d'une partie ; sa feuille est `ui/veil.css`                                                        | non                                             |
| `apps/web/src/ui/settings.ts`                                                                | Les réglages d'affichage (design, langue) derrière l'engrenage                                                                                                                                                          | non                                             |
| `apps/web/src/account/AccountApp.vue`                                                        | Écran de compte : le parcours de l'URL, l'adresse partagée entre formulaires, l'avis en tête ; la navigation par `history`                                                                                              | non                                             |
| `apps/web/src/account/SignInForm.vue`, `RegisterForm.vue`, `ForgotForm.vue`, `ResetForm.vue` | Un formulaire et une URL par parcours : connexion, inscription, oubli, réinitialisation                                                                                                                                 | non                                             |
| `apps/web/src/account/flow.ts`                                                               | `provideAccountFlow()` / `useAccountFlow()` (ce que partagent les formulaires) et `useSubmission()` (envoi, refus général ou par champ, focus)                                                                          | non                                             |
| `apps/web/src/account/GoogleEntry.vue`, `NoticeLine.vue`, `RouteLink.vue`                    | L'entrée par Google, l'avis et son geste de réparation, le lien vers un autre parcours                                                                                                                                  | non                                             |
| `apps/web/src/account/model.ts`                                                              | Parcours ↔ URL, messages de retour, refus rattachés à leur champ, indication de longueur                                                                                                                                | oui                                             |
| `apps/web/src/net/auth.ts`                                                                   | Appels d'authentification et traduction des refus                                                                                                                                                                       | non (sauf `authMessage()`, `redirectMessage()`) |
| `apps/web/src/locale/current.ts`                                                             | La langue courante et son dictionnaire, sans DOM                                                                                                                                                                        | oui                                             |
| `apps/web/src/locale/browser.ts`                                                             | Choix de langue (stockage, cookie, `<html lang>`) et remplissage du HTML statique (`data-i18n`)                                                                                                                         | non                                             |
| `apps/web/src/team-builder/model.ts`                                                         | Le brouillon d'une équipe : emplacements, clic sur une case, échange, remplissage ; verdict délégué à `validateTeam()`                                                                                                  | oui                                             |
| `apps/web/src/team-builder/TeamBuilder.vue`                                                  | Le constructeur d'équipe (`v-model` du brouillon) : emplacements (`SlotRow.vue`), plateau (`PlacementBoard.vue`), actions                                                                                               | non                                             |
| `apps/web/src/team-builder/placement-canvas.ts`                                              | Le plateau de placement en Canvas 2D : zones, pièces posées, survol, clic                                                                                                                                               | non                                             |
| `packages/board/src/paint.ts`                                                                | Relief, cases et pièces en Canvas 2D, avec la géométrie du jeu                                                                                                                                                          | non                                             |
| `packages/board/src/glyphs.ts`                                                               | Les glyphes en pixels de chaque type de pièce, partagés par le plateau et l'ATH                                                                                                                                         | non                                             |
| `packages/board/src/glyph-layout.ts`                                                         | Place et taille d'un glyphe sur sa case, identiques en PixiJS et en Canvas                                                                                                                                              | non                                             |
| `packages/board/src/paint-glyph.ts`, `paint-obelisk.ts`                                      | Les deux silhouettes de pièce en Canvas 2D, choisies par `drawPiece()`                                                                                                                                                  | non                                             |
| `apps/web/src/prepare/model.ts`                                                              | Temps restant, envoi automatique, presets jouables, équipe préchargée                                                                                                                                                   | oui                                             |
| `apps/web/src/prepare/MatchFound.vue`                                                        | L'état « partie trouvée » : la page entière, au gabarit du menu, par-dessus l'attente                                                                                                                                   | non                                             |
| `apps/web/src/prepare/Deployment.vue`                                                        | L'écran de déploiement : annonce de l'adversaire, compte à rebours, constructeur, verrou                                                                                                                                | non                                             |
| `apps/web/src/prepare/deploy.css`                                                            | La mise en page du déploiement (bandeau, composition, plateau, Verrouiller, annonce), **tokens `--occ-*` seulement**                                                                                                    | non                                             |
| `apps/web/src/prepare/clock.ts`                                                              | `useRemaining()`, le seul minuteur des écrans d'avant-partie                                                                                                                                                            | non                                             |
| `apps/web/src/leave/LeaveMatch.vue`                                                          | La bulle « quitter la partie », montée dans `#leave-root`, accrochée sous « Abandonner » (styles dans `hud/hud.css`)                                                                                                    | non                                             |
| `apps/web/src/end/EndScreen.vue`                                                             | La fin d'une partie regardée, montée dans `#end-root` : un `<dialog>` au gabarit du menu sur le plateau final assombri (`end.css`) ; « Retour au menu » (`leave()`) ou « Voir le plateau » (`dismissEnd()`)             | non                                             |
| `apps/web/src/end/model.ts`                                                                  | `endTexts()` : titre et raison du point de vue de l'ami regardé                                                                                                                                                         | non                                             |
| `apps/web/src/debrief/DebriefScreen.vue`, `DebriefView.vue`                                  | L'écran de fin d'une partie jouée, monté dans `#debrief-root`, au gabarit du menu : résultat, Elo, entrées, statistiques, faits d'armes, fiche de la partie ; le replay dessous (`MatchReplay.vue` de `profile/parts/`) | non                                             |
| `apps/web/src/debrief/MatchFeats.vue`, `debrief.css`                                         | Les faits d'armes de la partie, factices ; la mise en page de l'écran, **tokens `--occ-*` seulement**                                                                                                                   | non                                             |
| `apps/web/src/debrief/model.ts`                                                              | `debriefStats()` (coups, pièces déplacées, cases vues par camp ; durée ; coup final), `eloBefore()`, `formatDuration()`, et `PLACEHOLDER`, les chiffres **factices** montrés sous `WorkInProgress`                      | non                                             |
| `apps/web/src/debrief/api.ts`                                                                | La ressource `debrief(id)` et `leave(id)` ; un `410` se dit `game.debrief.closed`                                                                                                                                       | non                                             |
| `apps/web/src/app/debrief.ts`                                                                | `Debrief` : ouvre l'écran une fois lu, sous son lien, et dit au serveur que le joueur l'a quitté                                                                                                                        | oui                                             |
| `apps/web/src/presets/TeamsScreen.vue`                                                       | L'îlot des équipes préparées, monté dans `#teams-root` : la liste (`TeamsList.vue`) ou l'éditeur (`PresetEditor.vue`, `editing.ts`)                                                                                     | non                                             |
| `apps/web/src/codex/model.ts`                                                                | Pur : les pièces par rôle (déplacement, vue, capacité, schéma des cases atteintes) et les règles, tirés du ruleset, de `DEPLOYMENT_TOTAL_MS` et d'`ABSENCE_MS`                                                          | oui                                             |
| `apps/web/src/codex/CodexScreen.vue`                                                         | L'îlot du Codex, monté dans `#codex-root` : sections « Pièces » et « Règles » au gabarit du menu (`codex.css`)                                                                                                          | non                                             |
| `apps/web/profile/index.html`                                                                | Page de profil, troisième entrée Vite                                                                                                                                                                                   | —                                               |
| `apps/web/src/profile/main.ts`                                                               | Point d'entrée du profil : monte `ProfileApp.vue` (charte, messages, frontière d'attente)                                                                                                                               | non                                             |
| `apps/web/src/profile/ProfilePage.vue`, `ProfileScreen.vue`                                  | La page : profil et amis attendus, route du fragment, barre du haut ; l'écran de la route, son squelette pendant un changement                                                                                          | non                                             |
| `apps/web/src/profile/account/`                                                              | Compte, sécurité, spectateurs, sessions, suppression : `AccountView.vue` et un éditeur par réglage (`editor.ts`)                                                                                                        | non                                             |
| `apps/web/src/profile/matches/`                                                              | Ses parties et le replay d'une partie (liste des coups, point de vue A / B / tout)                                                                                                                                      | non                                             |
| `apps/web/src/profile/social.ts`                                                             | L'état social partagé par les vues (`provideSocial()`, `useSocial()`) et les gestes sur un ami (`useFriendAct()`)                                                                                                       | non                                             |
| `apps/web/src/profile/friends/`                                                              | Onglet Amis : liste, recherche, demandes, bloqués, fiche, replay d'un ami, messages (`ChatView.vue`, `thread.ts`)                                                                                                       | non                                             |
| `apps/web/src/profile/parts/`                                                                | Bilan, table d'historique et replay, communs à ses parties et à celles d'un ami ; repris par l'écran de fin                                                                                                             | non                                             |
| `apps/web/src/profile/resources.ts`                                                          | Ce que lit chaque écran du profil (liste d'amis et équipes préparées comprises, partagées avec la page du jeu), et `resourcesOf(route)` pour le précharger                                                              | non                                             |
| `apps/web/src/profile/api.ts`                                                                | Appels `/api/me/*` et routes de compte de Better Auth                                                                                                                                                                   | non                                             |
| `apps/web/src/profile/model.ts`                                                              | Routes du profil, messages d'arrivée, délai de pseudo, liaison retirable, images du replay                                                                                                                              | oui                                             |
| `apps/web/src/render/pixi/board.ts`                                                          | `mountBoard()` : application Pixi, scène, gestes, boucle d'images — chargé par `import()`                                                                                                                               | non                                             |
| `apps/web/src/render/pixi/scene.ts`                                                          | Couches PixiJS, trames et détection de changement                                                                                                                                                                       | non                                             |
| `apps/web/src/render/pixi/ground.ts`                                                         | Le sceau gravé sous le plateau                                                                                                                                                                                          | non                                             |
| `apps/web/src/render/pixi/sky.ts`                                                            | La voûte derrière le plateau et les particules devant                                                                                                                                                                   | non                                             |
| `apps/web/src/theme/theme-choice.ts`                                                         | Le thème choisi : stockage, document, rendu                                                                                                                                                                             | non                                             |
| `apps/web/src/render/pixi/terrain.ts`                                                        | Faces et arêtes d'une case                                                                                                                                                                                              | non                                             |
| `apps/web/src/render/pixi/pieces.ts`                                                         | Aiguillage vers la silhouette en vigueur (`look().pieces.style`)                                                                                                                                                        | non                                             |
| `apps/web/src/render/pixi/piece-glyph.ts`, `piece-obelisk.ts`, `piece-paint.ts`              | Le glyphe par type, l'obélisque d'avant, et ce qu'elles partagent (`PiecePaint`, colonne de lumière)                                                                                                                    | non                                             |
| `apps/web/src/render/pixi/overlay.ts`                                                        | Marques de case (survol, sélection, destinations, cibles et pièges posés) et retombées                                                                                                                                  | non                                             |
| `apps/web/src/render/pixi/trap-fx.ts`                                                        | Effets du piège : sceau qui tombe à la pose, ondes du geste adverse, mâchoires qui se referment au déclenchement                                                                                                        | non                                             |
| `apps/web/src/input/controls.ts`                                                             | Gestes du canevas → intentions                                                                                                                                                                                          | non                                             |
| `apps/web/src/ui/messages.ts`                                                                | Tous les textes de l'interface                                                                                                                                                                                          | oui                                             |
| `apps/web/src/theme/palette.ts`                                                              | Passe le code couleur au CSS                                                                                                                                                                                            | non                                             |
| `apps/web/src/ui/ui.css`                                                                     | Mise en page des écrans — **aucune couleur en dur**                                                                                                                                                                     | —                                               |
| `apps/web/admin/index.html`                                                                  | Page du back-office, seconde entrée Vite                                                                                                                                                                                | —                                               |
| `apps/web/src/admin/main.ts`                                                                 | Point d'entrée du back-office : monte `AdminApp.vue` par le rendu qui sait chiffrer les textes (`mountDressableApp`)                                                                                                    | non                                             |
| `apps/web/src/admin/AdminPage.vue`, `AdminGate.vue`, `AdminView.vue`                         | Barre du haut et squelette, garde d'affichage (connexion, usurpation, administrateurs seuls), aiguillage des vues                                                                                                       | non                                             |
| `apps/web/src/admin/views/`                                                                  | Une vue par route : vue d'ensemble, comptes, fiche, profil, parties, détail d'une partie, design system                                                                                                                 | non                                             |
| `apps/web/src/replay/ReplayBoard.vue`                                                        | Le canevas du rejeu, en composant Vue                                                                                                                                                                                   | non                                             |
| `apps/web/src/admin/actions/`                                                                | Actions rapides d'un compte (`QuickActions.vue`, `act.ts`) et leurs fenêtres                                                                                                                                            | non                                             |
| `apps/web/src/admin/parts/`                                                                  | Pastilles d'état, résultat, table des parties, cartes de la fiche, rejeu d'une partie                                                                                                                                   | non                                             |
| `apps/web/src/admin/resources.ts`                                                            | Ce que lit chaque écran du back-office, et `resourcesOf(route)` pour le précharger                                                                                                                                      | non                                             |
| `apps/web/src/admin/model.ts`                                                                | Routes du back-office et mise en mots des données                                                                                                                                                                       | oui                                             |
| `apps/web/src/admin/api.ts`                                                                  | Appels `/api/admin/*` et `/api/auth/admin/*`                                                                                                                                                                            | non                                             |
| `apps/web/src/replay/replay.ts`                                                              | Rejeu : coups lus entre deux images, libellés, cadrage du plateau                                                                                                                                                       | oui                                             |
| `apps/web/src/replay/replay-canvas.ts`                                                       | Rejeu : le plateau dessiné en Canvas 2D, avec la géométrie du jeu                                                                                                                                                       | non                                             |
| `apps/web/src/replay/trap-paint.ts`                                                          | Rejeu : pièges posés, pose et déclenchement animés, en Canvas 2D                                                                                                                                                        | non                                             |
| `apps/web/src/view/trap-shapes.ts`                                                           | Géométrie du piège à l'écran (sceau, mâchoires), partagée par le jeu et le rejeu                                                                                                                                        | oui                                             |
| `apps/web/src/admin/design/DesignSystem.vue`                                                 | Le design system : sous-navigation, retouches (thème, palette, vitesse) posées sur le document (`document-effects.ts`)                                                                                                  | non                                             |
| `apps/web/src/admin/design/foundations/`                                                     | Tokens : palette retouchable, os par alpha, typographie, écarts, mouvement, propriétés CSS                                                                                                                              | non                                             |
| `apps/web/src/admin/design/components/`                                                      | Catalogue des composants : aperçus montés en vrai, code, commentaire, contrat (props, modèle, événements, emplacements)                                                                                                 | non                                             |
| `apps/web/src/admin/design/motion/`                                                          | Animations rejouables et ralenties, durées du plateau, animations CSS déclarées                                                                                                                                         | non                                             |
| `apps/web/src/admin/design/conventions/`                                                     | Conventions de l'agent de design et section 8.1 du design doc, rendues depuis le Markdown                                                                                                                               | non                                             |
| `apps/web/src/admin/design/sources.ts`                                                       | Les sources lues au build (`import.meta.glob`, `?raw`) et assemblées en catalogue                                                                                                                                       | non                                             |
| `apps/web/src/admin/design/catalog.ts`                                                       | Lecture des sources : catégorie, exemples, commentaires et props, animations CSS, notes d'une table, Markdown                                                                                                           | oui                                             |
| `apps/web/src/admin/design/tweaks.ts`                                                        | Palette retouchée : couleurs par chemin, remplacement, écart, format de `tokens.ts`                                                                                                                                     | oui                                             |
| `apps/web/src/admin/design/tweaks-context.ts`                                                | Les retouches partagées par les pages (`provideTweaks()`, `useTweaks()`)                                                                                                                                                | non                                             |

---

## `@occulis/board/iso` — projection et géométrie

Conformément à `docs/design.md` section 8, **rien n'est jamais pivoté au niveau du
rendu** : la rotation est un recalcul appliqué aux coordonnées logiques avant projection.

```ts
interface IsoProjection {
  tileWidth: number; // largeur d'une case à l'écran, avant zoom
  tileHeight: number; // hauteur du losange (moitié de tileWidth : projection 2:1)
  heightUnit: number; // décalage vertical à l'écran d'un niveau de hauteur
  scale: number; // zoom
  rotation: number; // radians
  pivot: Coord; // centre de rotation, en coordonnées logiques
}
```

`scale` vit **dans la projection** et non dans la transformation du conteneur PixiJS :
avec `root.scale`, les traits s'épaissiraient avec le zoom, alors qu'une arête doit rester
large d'un seul pixel du plateau. Le coût est une réémission de géométrie pendant l'animation de zoom —
négligeable à cette échelle.

| Fonction               | Rôle                                                                          |
| ---------------------- | ----------------------------------------------------------------------------- |
| `rotate()` (privée)    | Rotation d'un point logique autour de `pivot`, avant projection               |
| `projectXY()` (privée) | Cœur de la projection : logique → écran, hauteur comprise                     |
| `project()`            | Centre projeté d'une case (ou d'un point fractionnaire, en cours d'animation) |
| `tileQuad()`           | Les 4 coins projetés de la face supérieure                                    |
| `cliffQuads()`         | Les faces verticales, une par arête dominant un voisin plus bas               |
| `depthOf()`            | Clé de tri du peintre : `{ plane, height }`                                   |
| `compareDepth()`       | Comparateur, du plus lointain au plus proche                                  |
| `lerpAngle()`          | Interpolation d'angle par le plus court chemin                                |
| `snapAngle()`          | Quart de tour le plus proche                                                  |
| `flattenQuad()`        | `Quad` → tableau plat pour `Graphics.poly`                                    |

### La projection elle-même

```
écran.x = (rx - ry) × (tileWidth  × scale) / 2
écran.y = (rx + ry) × (tileHeight × scale) / 2  −  height × heightUnit × scale
```

La hauteur est une pure translation verticale : elle ne déforme jamais la case. Les
coordonnées passées peuvent être **fractionnaires** — c'est ce qui permet de dessiner une
pièce entre deux cases pendant une animation.

### `tileQuad()` — pourquoi les quatre coins sont projetés séparément

Le point le plus important du module. Une implémentation naïve dessine chaque case comme
un losange à décalages fixes autour de son centre projeté. Cela ne fonctionne **qu'aux
multiples de 90°** : seuls les centres tournent, la forme reste figée, et le pavage se
déchire dès qu'on s'écarte d'un angle droit.

`tileQuad()` projette individuellement les quatre coins logiques (`x ± 0,5`, `y ± 0,5`) à
travers la même chaîne `rotate` → projection. La grille étant l'image affine d'un
quadrillage carré, elle reste **jointive à n'importe quel angle**.

L'ordre des coins fait contrat avec `cliffQuads()` :

| Indice | Coin             | Arête sortante | Voisin de l'autre côté |
| ------ | ---------------- | -------------- | ---------------------- |
| 0      | `(x−0,5, y−0,5)` | 0 → 1          | `(x, y−1)`             |
| 1      | `(x+0,5, y−0,5)` | 1 → 2          | `(x+1, y)`             |
| 2      | `(x+0,5, y+0,5)` | 2 → 3          | `(x, y+1)`             |
| 3      | `(x−0,5, y+0,5)` | 3 → 0          | `(x−1, y)`             |

Porté par les constantes privées `CORNERS` et `EDGE_NEIGHBOURS`, volontairement dans le
même fichier : c'est là le vrai risque de désynchronisation.

### `cliffQuads()` et l'ordre du peintre

`cliffQuads()` n'émet une face verticale que si la case **domine** son voisin : deux cases
de même hauteur ne produisent aucune arête interne, et le relief garde une silhouette
nette au lieu de devenir un maillage.

`depthOf()` renvoie `{ plane, height }` où `plane = rx + ry` après rotation.
`compareDepth()` trie d'abord par `plane`, puis par `height` : à profondeur égale, les
cases basses se dessinent avant les hautes.

---

## `view/camera.ts` — état de caméra

```ts
interface Camera {
  scale: number;
  pan: ScreenPoint; // décalage utilisateur par rapport au centre du canevas
  rotation: number;
  targetRotation: number; // angle visé par l'aimantation
  viewport: ScreenPoint;
  pivot: Coord;
  home: Framing; // le cadrage où ramène le recentrage
  footprint: Footprint | undefined; // emprise du plateau (largeur, profondeur, relief) ; absente : pas de bornes
  planView: boolean; // la vue de dessus est visée
  planProgress: number; // l'avancée de la bascule, 0 → 1, linéaire dans le temps
}
```

| Fonction              | Rôle                                                                                                         |
| --------------------- | ------------------------------------------------------------------------------------------------------------ |
| `pivotOf()`           | Centre logique du plateau, par balayage de `board.allTiles()`                                                |
| `footprintOf()`       | Emprise du plateau en cases et sa plus haute colonne : bornes de la vue libre, cadrage de la vue de dessus   |
| `togglePlanView()`    | Entre dans la vue de dessus ou en sort ; l'angle se cale sur un quart de tour                                |
| `flatnessOf()`        | Aplatissement lu par la projection et la scène, 0 → 1, la courbe appliquée à `planProgress`                  |
| `isLocked()`          | Caméra figée : en vue de dessus, ou en route vers elle ou depuis elle                                        |
| `createCamera()`      | Caméra initiale, rotation nulle, au cadrage `home` donné (par défaut : échelle 1, centre du canevas)         |
| `originOf()`          | Origine écran de la projection = centre du canevas + pan                                                     |
| `toProjectionSpace()` | Point écran → espace de projection (retire l'origine)                                                        |
| `toProjection()`      | Caméra → `IsoProjection`, en y injectant `METRICS`                                                           |
| `withViewport()`      | Nouvelle taille de canevas ou nouveau cadrage (colonne repliée) : le plateau suit le milieu de la zone libre |
| `zoomAt()`            | Zoom vers un point écran, borné : jamais plus loin que le plateau entier dans la zone libre                  |
| `panBy()`             | Déplacement de la vue, borné au plateau                                                                      |
| `rotateBy()`          | Rotation libre ; la cible suit l'angle courant                                                               |
| `snapRotation()`      | Vise le quart de tour le plus proche                                                                         |
| `turn()`              | Vise le quart de tour voisin (flèches)                                                                       |
| `commandCamera()`     | Les boutons de l'ATH : vue de dessus, quarts de tour, zoom sur le milieu de la zone libre, recentrage        |
| `settle()`            | Avance la bascule de vue, puis l'interpolation vers `targetRotation`                                         |

### `zoomAt()` — pourquoi le point sous le curseur ne bouge pas

L'espace de projection est linéaire en `scale`. Si le point sous le curseur est à `p` et
que l'échelle passe de `s` à `s'`, le pan absorbe exactement la différence :

```
pan' = pan + p × (1 − s'/s)
```

`zoomAt()` renvoie **la même caméra par identité** quand la borne est atteinte.

### Le cadrage de départ — `home`

Une caméra garde son cadrage de départ (`Framing` : une échelle et les bords de l'écran
couverts, `ScreenInsets`), où ramène le bouton de recentrage. En partie, c'est
`hudFraming()` (`hud/layout.ts`) : échelle `HUD_SCALE` (1,25) et les bords que l'ATH
couvre — la colonne de droite, les plaques en haut, les boutons à gauche, la légende en
bas, ou la fiche repliée en bas sous 900 px. `BoardView` le recalcule à chaque
redimensionnement. Les mesures de `hud/layout.ts` suivent `hud.css` : à changer ensemble.

Le pan de départ (`homePan()`) cumule deux décalages : le milieu de la zone libre par
rapport au centre du canevas, et **la projection du pivot**. `project()` pose la case
logique (0, 0) sur l'origine, pas le pivot : sans cette correction, le centre d'un
plateau de 9 × 9 tomberait de `(x + y) × tileHeight / 2` — plus de 150 px — sous le
milieu de l'écran. La rotation tourne autour du pivot, qui ne bouge donc pas d'un angle
à l'autre.

### Les bornes de la vue libre

La vue libre reste sur le plateau, comme une carte qu'on fait glisser sous une fenêtre
(docs/design/rules.md § 8.1). Toute transformation — `createCamera()`, `zoomAt()`,
`panBy()`, `rotateBy()`, la rotation qui s'aimante dans `settle()`, `withViewport()`, le
recentrage — passe par `constrain()`, qui borne l'origine axe par axe :

- `boardBounds()` mesure le plateau dans l'espace de projection, à l'angle courant : les
  quatre coins de son emprise, au sol et au sommet du relief (`footprint.relief`) ;
- s'il tient dans la zone libre (`freeArea()`, l'écran moins les bords de `home`), il en
  occupe le milieu et ne bouge plus ;
- sinon, on le parcourt jusqu'à ce qu'un de ses bords touche le bord de la zone libre.

`minScaleOf()` est le plancher du zoom : l'échelle où le plateau entier tient dans la zone
libre, sans dépasser celle du cadrage de départ. Dézoomé au plus loin, le plateau est donc
toujours entier et immobile. Une caméra sans `footprint` (le replay, le placement des
équipes, qui ne se déplacent pas) n'est pas bornée.

`BoardView.toggleColumn()` replie ou déplie la colonne de droite de l'ATH (retenu dans le
navigateur par `hud/column-choice.ts`) : `hudFraming(screen, columnOpen)` rend sa place au
plateau, et `withViewport()` le fait glisser d'autant que le milieu de la zone libre.

### La vue de dessus

`togglePlanView()` ne change que la vue visée ; `settle()` fait avancer `planProgress`
d'une image à l'autre, sur `PLAN_VIEW_MS` (480 ms), dans un sens ou dans l'autre — une
bascule interrompue repart d'où elle en était. `flatnessOf()` y applique la courbe
(`easeInOutSine`).

La caméra garde `scale`, `pan` et `rotation` de la vue libre pendant toute la vue de
dessus : c'est la **lecture** qui mélange les deux vues. `toProjection()` et `originOf()`
interpolent selon l'aplatissement :

- `tileHeight` rejoint `tileWidth` : les losanges se déplient en carrés ;
- `heightUnit` tombe à 0 : le relief s'aplatit, et les falaises de `cliffQuads()` se
  réduisent à leur arête haute ;
- l'angle prend un huitième de tour de moins (`PLAN_TURN`) : la rangée qui descendait en
  biais vers la gauche s'aligne sur le bas de l'écran ;
- l'échelle et le pan rejoignent ceux qui cadrent le plateau entier dans la zone libre
  (`planScale()`, `planPan()`) — une case y est un carré de `tileWidth / √2`.

Quitter la vue de dessus ramène donc exactement à la vue quittée. Tant que `isLocked()`,
`zoomAt()`, `panBy()`, `rotateBy()`, `turn()` et les boutons autres que la bascule
renvoient la caméra **par identité**.

La scène reçoit l'aplatissement (`SceneInput.flatness`). Les pièces y glissent de debout
à centrées (`layoutGlyph(…, seat)`, `@occulis/board/glyph-layout` : la silhouette allumée,
non la grille du glyphe, se pose sur le centre de la case) ; leur élévation et leur
colonne de lumière s'éteignent. `drawTile()` y ajoute le relief vu d'en haut
(`look().geometry.plan`) : un rebord épais par falaise et la hauteur en points. La barre
d'espace est lue par `input/controls.ts`, seulement en partie et jamais quand elle
actionne déjà un bouton ou un lien qui a le focus ; `BoardView` prévient l'ATH
(`onViewChange`) pour qu'il allume son bouton.

### `settle()`

Interpole vers `targetRotation` sur `SETTLE_MS` (120 ms), puis **cale exactement** l'angle
sous `SETTLE_EPSILON` (1e-4) — sans quoi l'interpolation, asymptotique, réémettrait la
géométrie indéfiniment pour un écart invisible.

Constantes : `MIN_SCALE` 0,35 · `MAX_SCALE` 3 · `ZOOM_STEP` 1,12 ·
`RADIANS_PER_PIXEL` 0,008 · `SETTLE_MS` 120 · `SETTLE_EPSILON` 1e-4 ·
`PLAN_VIEW_MS` 480 · `PLAN_TURN` π/4 · `PLAN_FILL` 0,92.

---

## `view/picking.ts` — quelle case est sous le curseur

| Fonction                   | Rôle                                                                                                                                    |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `containsPoint()` (privée) | Point dans un quadrilatère convexe, par signe des produits vectoriels                                                                   |
| `tileAt()`                 | Point en espace de projection → `Coord` ou `undefined`                                                                                  |
| `sameCoord()`              | Deux cases désignées (ou aucune) sont-elles la même — partagé par les gestes (`input/controls.ts`) et la scène (`render/pixi/scene.ts`) |

**Pas de projection inverse analytique.** Inverser la matrice isométrique donnerait la
case du _sol_ sous le curseur, ce qui est faux dès qu'un relief se dresse devant.
`tileAt()` parcourt donc les cases **de la plus proche à la plus lointaine** — l'ordre du
peintre inversé — et teste la face supérieure puis les falaises. La première touchée
gagne. Sert au survol comme au clic.

---

## `view/animation.ts` — le déplacement interpolé

Module pur. **L'action est appliquée à l'état immédiatement** ; seule la position à
l'écran est interpolée. L'animation n'est donc jamais une source de vérité, et
l'interrompre ne peut pas désynchroniser la partie.

```ts
interface MoveAnimation {
  pieceId: PieceId;
  from: Coord;
  to: Coord;
  fromHeight: number;
  toHeight: number;
  duration: number;
  elapsed: number;
}
```

| Fonction                    | Rôle                                                                     |
| --------------------------- | ------------------------------------------------------------------------ |
| `startMove()`               | Construit l'animation ; relève les hauteurs de départ et d'arrivée       |
| `advance()`                 | Avance le temps écoulé ; **`undefined` une fois terminée**               |
| `easeInOutCubic()` (privée) | Départ et arrivée adoucis                                                |
| `positionOf()`              | Position intermédiaire : `coord` **fractionnaire** et hauteur interpolée |

La durée croît avec la distance mais **pas proportionnellement** :
`min(420, 90 + 55 × distance)` — au-delà de quelques cases, l'attente deviendrait pénible.

La hauteur est interpolée en même temps que la position : une pièce qui grimpe monte
pendant qu'elle avance, au lieu de sauter à l'arrivée.

---

## `ui/flow.ts` et `ui/shell.ts` — les écrans

Il n'existe **aucune partie locale**. À l'arrivée sur la page, le canevas est masqué et
c'est le formulaire de compte qui occupe l'écran ; le jeu commence quand le serveur assied
le joueur, jamais avant (`docs/design.md` section 2).

`flow.ts` est **pur** : il dit quel écran a lieu d'être, pas à quoi il ressemble.

| Étape       | Quand                                                   | Ce qu'on y voit                                                                                                                                          |
| ----------- | ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `auth`      | Personne n'est connecté                                 | L'îlot de compte : connexion, inscription, mot de passe oublié, réinitialisation                                                                         |
| `menu`      | Connecté                                                | Partie rapide, créer une partie, rejoindre avec un code, **équipes** ; le panneau « Amis »                                                               |
| `teams`     | Entrée « Équipes » du menu                              | L'îlot des équipes préparées (`presets/`)                                                                                                                |
| `codex`     | Entrée « Codex » du menu                                | L'îlot du Codex (`codex/`) : les pièces et les règles                                                                                                    |
| `waiting`   | Une demande est partie                                  | Le code du salon, l'attente d'un adversaire, la réponse d'un ami défié (`challenge`), ou l'ouverture de la partie d'un ami (`watch`) — `friend` le nomme |
| `proposal`  | File rapide : `proposal` reçu                           | La fenêtre « partie trouvée » par-dessus l'attente (`prepare/MatchFound.vue`)                                                                            |
| `deploying` | Assis, `deployment` reçu                                | L'annonce de l'adversaire et le constructeur d'équipe (`prepare/Deployment.vue`)                                                                         |
| `game`      | Le serveur a répondu `welcome` (ou `watching`) + `view` | Le plateau et l'ATH ; `spectating: true` pour un ami qui regarde                                                                                         |
| `debrief`   | Sa partie s'est close, ou arrivée par `/debrief/:id`    | L'écran de fin de la partie `matchId` (`debrief/`) ; jamais depuis `auth` ni l'amorce                                                                    |

Les transitions ajoutées : `proposed` n'ouvre la fenêtre que depuis une attente **rapide** ;
`lapsed` remet en attente qui avait accepté (`requeued`), au menu les autres ; `deploying`
vient de l'attente ou de la fenêtre, jamais d'une partie commencée (une reconnexion qui
réannoncerait le déploiement n'en fait pas sortir) ; `teams` ne s'ouvre que depuis le menu.

`Seeking` couvre les trois entrées de la file (`QueueSeeking` : `quick`, `host`, `join`) et
les deux attentes du système d'amis (`challenge`, `watch`), qui ne passent pas par la file.
Un défi accepté passe ensuite par `deploying` comme un salon privé ; un spectateur, lui, n'en
voit rien et reste sur l'attente jusqu'à la première vue.

`advance(stage, event)` encode quatre précautions qui ne se voient pas sur le schéma :

- **Une déconnexion ramène au formulaire d'où que l'on soit**, partie comprise : sans
  session, ni la file ni le Durable Object n'accepteraient plus rien de ce client.
- **Une identité reconfirmée n'arrache personne à sa partie.** `whoAmI()` est rappelé après
  chaque action de compte, donc aussi en pleine partie ; seul un passage depuis `auth`
  (ou l'amorce) ouvre le menu.
- **L'amorce (`boot`) ne se quitte que par l'identité.** Le menu, le déploiement ou les
  équipes n'y ont pas de sens avant de savoir qui est là ; `START` est `boot`, et
  `identity` y mène au formulaire ou au menu.
- **Un `hosting` arrivé après l'appariement est ignoré.** C'est un message en retard, et
  l'afficher ferait revenir un joueur déjà assis à l'écran d'attente.

`shell.ts` est le pendant DOM : il montre ce que `flow.ts` a décidé, désactive les entrées
du menu tant que l'adresse n'est pas vérifiée, met la saisie du code en capitales, et rend
les gestes du joueur à `main.ts`. Il ne décide rien et n'appelle jamais le réseau.

**Le conteneur des écrans couvre la page mais ne l'intercepte pas** (`pointer-events:
none`, rendu aux écrans eux-mêmes) : pendant une partie il est vide, et un clic doit
atteindre le canevas qui est dessous.

---

## `game/hypothesis.ts` — la position telle que le joueur peut la croire

En ligne, le client **n'a pas** la position : le serveur ne lui envoie que son
`PlayerView`, et c'est tout l'intérêt du fog of war. Or désigner une case au clic demande
un `GameState`. `hypothesisFrom()` en fabrique un depuis la seule vue : ses propres
pièces, les adverses réellement visibles, rien d'autre.

**Elle ne sert qu'à la géométrie** — quelle pièce occupe telle case, à qui appartient-elle.
Aucune décision n'en est tirée, parce qu'elle est fausse dans les deux sens : ignorant les
pièces hors LOS, elle croit libres des cases occupées et ne voit pas les menaces cachées,
mais elle croit aussi libre de passer un attaquant qu'une pièce invisible bloque. La
légalité arrive du serveur, dans `PlayerView.legalActions`.

Les fantômes en sont exclus : un souvenir peut être périmé, et l'ériger en obstacle
masquerait des coups réellement jouables (`implementation-notes.md` point 16).

---

## `game/movement-diff.ts` — ce que la vue a fait bouger

`movementBetween(before, after)` rend le déplacement décrit par deux vues successives.
C'est ce qui remplace l'anticipation locale : le client n'applique plus les coups, donc il
lit ce qui a bougé dans ce que le serveur lui envoie — et **les coups de l'adversaire
s'animent enfin**, alors qu'ils apparaissaient d'un coup.

Seules les pièces **présentes dans les deux vues** sont comparées. Sous fog, une pièce qui
entre ou sort de la ligne de vue n'a pas bougé pour autant : l'animer dessinerait un trajet
qui n'a pas eu lieu, et trahirait une position que le joueur n'est pas censé connaître.

## `game/trap-events.ts` — ce que la vue apprend des pièges

`trapEventsBetween(before, after)` lit, de la même façon, ce que deux vues successives
disent des pièges : `laid` (un piège du joueur est apparu dans `PlayerView.traps`),
`glimpsed` (le journal dit que l'adversaire a exercé sa capacité sous ses yeux — la case de
la pièce, jamais celle du piège) et `sprung` (le journal dit une pièce prise au piège). Pour
`sprung`, la victime est retrouvée dans la vue d'avant, avec sa case de départ quand le
joueur la voyait : la scène la fait **marcher jusqu'au piège** avant de la faire happer,
au lieu de la faire disparaître sans raison. Rien n'y est déduit au-delà des vues.

La scène en tire ses effets (`render/pixi/trap-fx.ts`) ; le contrôleur, un bandeau `info`
dans l'ATH (`trapNotice()`, `hud/model.ts`) : « Pris au piège en 3,1 : Pion ».

---

## `game/online-match.ts` — la partie arbitrée par le serveur

**Jouer n'écrit rien.** `play()` valide localement — de quoi répondre tout de suite sur ce
que le client peut juger seul, pièce hors de portée ou pas au trait — puis envoie, et
s'arrête là. Seule la vue suivante déplace une pièce. `receive()` est donc le **seul**
chemin par lequel l'état entre, ce qui rend toute divergence impossible par construction ;
il rend au passage le déplacement à animer (`movement-diff.ts`).

Le client anticipait autrefois le coup, pour ne pas figer le plateau pendant l'aller-retour
réseau. Il en résultait un blocage complet à chaque refus : le coup était appliqué et le
trait passé à l'adversaire, le serveur refusait **sans rediffuser de vue** (les deux
branches de refus de `MatchDO.play` sortent avant `broadcastViews`), et plus rien n'était
sélectionnable — le client se croyait hors trait alors que le serveur attendait toujours
son coup, donc l'adversaire ne jouait pas et aucune vue ne venait. Seule une reconnexion
du WebSocket débloquait la partie. Un aller-retour est sans conséquence dans un jeu au tour
par tour sans limite de temps de réflexion (`docs/design.md` section 2) ; une
désynchronisation, elle, casse la partie.

`MatchController` (`app/match-controller.ts`) tient un **coup en attente** entre l'envoi et la réponse : tant qu'il est en vol,
clic et clavier sont inertes, sans quoi deux clics enverraient deux coups pour le même
tour. L'attente se lève sur une vue **comme** sur un refus — un refus ne consomme rien, le
joueur enchaîne aussitôt sur un autre coup.

`viewFor()` rend toujours la même vue, quel que soit le joueur demandé : il n'en existe
qu'une côté client, celle du siège. Regarder le plateau avec les yeux d'en face n'a pas de
sens en ligne, et la bascule de point de vue est désactivée dans ce mode.

---

## Le compte

L'écran de compte est un **îlot Vue sur la charte** (`account/`), monté par
`mountAccount()` dans `#account-root`, à l'intérieur de `#screen-auth` que `shell.ts` montre
ou masque comme les autres écrans. C'est le premier écran du jeu à avoir migré sur
`@occulis/ui` ; le menu, l'attente et la partie restent en DOM natif. Il est posé comme le
menu (`.screen--menu.screen--auth`) : le `FormPanel` occupe la colonne de gauche sur toute
la hauteur, sa marque en tête, et le plateau (`#auth-board`, `backdropBoardElements()`) en
fond à droite.

`net/auth.ts` appelle `/api/auth/*`. **Le jeton de session n'apparaît nulle part dans ce
code** : il vit dans un cookie `HttpOnly`, que le navigateur joint seul et qu'aucun script de
la page ne peut lire — un jeton lisible en JavaScript est un jeton exfiltrable.

### Écrit pour les gestionnaires de mots de passe

C'est par eux que passe un mot de passe solide, et l'ancien écran — un formulaire unique dont
on masquait des champs selon un onglet — ne leur permettait pas de distinguer une connexion
d'une inscription. Les règles :

- **un `<form>` par parcours, chacun à son URL** : `/sign-in` (et `/`), `/sign-up`,
  `/forgot-password`, `/reset-password` (`ROUTE_PATHS`, `routeOf()`, `pathOf()`). On passe
  de l'un à l'autre par `history.pushState`, sans recharger ; le Worker sert la page du jeu
  sur chacune ;
- des `autocomplete` exacts : l'adresse en `username` (avec `type="email"`), le mot de passe
  en `current-password` à la connexion, `new-password` ailleurs, avec `minlength`,
  `maxlength` et `passwordrules` (lu par Safari et 1Password pour générer un mot de passe
  conforme) ; le pseudo en `nickname`, **après** l'adresse, pour qu'il ne soit pas pris pour
  l'identifiant ;
- un vrai `<form method="post" action="/api/auth/…">`, intercepté en JS, puis **une
  navigation au succès** (`history.pushState("/")`) : c'est à elle que les gestionnaires
  reconnaissent une connexion réussie et proposent d'enregistrer ;
- la réinitialisation porte un champ `username` prérempli avec l'adresse saisie à la demande
  (`rememberResetEmail()`, en `sessionStorage`, propre à l'onglet) : sans lui, le
  gestionnaire ne saurait pas à quelle entrée rattacher le nouveau mot de passe ;
- l'adresse saisie suit d'un parcours à l'autre, et un bouton (`PasswordField`) affiche le
  mot de passe sans jamais changer le type du champ tant qu'on ne le demande pas.

Un refus du serveur s'affiche **sous le champ qu'il concerne** (`fieldOf()` : `HANDLE_*` sous
le pseudo, `PASSWORD_*` sous le mot de passe, adresse prise sous l'adresse), qui reçoit le
focus ; les autres en tête du formulaire (`FormMessage`). « Adresse ou mot de passe
incorrect » n'est rattaché à aucun champ : le serveur ne dit pas lequel.

**Google** : le bouton « Continuer avec Google » n'apparaît que si `/api/auth/me` liste
`google` dans `providers`. `signInWithGoogle()` demande l'adresse de consentement au serveur
et y part dans la page même. Un compte créé par ce chemin arrive sur `/profile/?welcome=1`,
pour voir et changer le pseudo dérivé de son nom Google ; une erreur revient sur
`/sign-in?error=…`.

### Les retours par l'URL

Le serveur ne parle au retour d'un lien ou de Google qu'en paramètres d'URL : `?verified=1`
(adresse confirmée), `?deleted=1` (compte supprimé), `?error=…` (lien expiré, liaison
refusée…), `?token=…` (réinitialisation). `Account` (`app/account.ts`) lit le parcours (`routeOf()`) et le
message (`arrivalNotice()`) **avant** de retirer ces paramètres (`cleanedSearch()`,
`history.replaceState`) : le jeton de réinitialisation ne doit rester ni dans la barre
d'adresse ni dans l'historique. Le message s'affiche dans l'îlot si personne n'est connecté,
sous le menu sinon. Un lien expiré propose d'en redemander un (`retry`).

**L'état affiché n'est jamais déduit de ce qu'on vient d'envoyer** : après chaque action,
`Account.refresh()` (`app/account.ts`) redemande l'identité au serveur. Lui seul sait si l'adresse est
vérifiée, et c'est ce qui ouvre ou ferme le jeu en ligne. Connecté sur une URL de parcours,
la page revient à `/`.

### Le menu

Le menu occupe toute la page (`.screen--menu`, une grille et non le panneau centré des
autres écrans) : la marque en haut à gauche, les entrées de jeu en grand à gauche, les
gestes de compte au pied, le panneau Amis dans le coin bas droit. En fond à droite,
`#menu-board` montre le plateau : `ui/menu-board-model.ts` (pur) construit la position de
départ de la carte courante (`DEFAULT_SCENARIO`, équipes par défaut, ruleset courant) vue du
camp A, fog compris ; `ui/menu-board.ts` la peint une fois en Canvas 2D avec
`@occulis/board/paint`, comme le rejeu — PixiJS reste hors du menu. Le canevas est peint
avant que le menu paraisse, et se repeint au redimensionnement et au changement de thème
(attribut `data-theme` de `<html>`). Il commence après la colonne des entrées (au moins
520 px du bord gauche) et le plateau, agrandi, déborde du bord droit de l'écran ; le camp
éclairé reste visible. Sous 960 px, le plateau disparaît et tout s'empile ; sous 760 px de
haut, les grandes entrées passent à 32 px pour tenir sans défiler. Le titre « Jouer » n'est
lu que par les lecteurs d'écran.

Les boutons de la page ont un dessin générique de touche (`ui/ui.css`), posé sous
`:where()` : de spécificité nulle, il cède à tout bouton qui a le sien (entrées du menu,
outils de l'ATH, bulle d'abandon), survol compris. Le repère jaune reste sur l'entrée de
tête tant qu'aucune autre n'est visée, même la souris entre deux entrées.

L'attente (`#screen-waiting`) et l'état « partie trouvée » (`prepare/MatchFound.vue`)
reprennent ce gabarit et son plateau (`backdropBoardElements()` de `app/page.ts` donne les
canevas ; `MatchFound.vue` monte le sien et le démonte avec le disposeur que rend
`mountMenuBoard()`) : ce qui se passe en titre (`describeWaitingTitle()`), le code du salon
en très grand, les gestes en grandes entrées, et le temps d'attente au pied
(`followWaiting()` de `ui/shell.ts`, une fois par seconde, tant que dure l'attente ou la
proposition).

Les entrées **Codex**, **Problèmes** et **Archives** n'existent pas encore : désactivées,
elles portent le ruban de chantier de la charte (`.occ-wip`, `@occulis/ui/wip.css`), dont
l'étiquette « WIP » est dans le bouton, pour être annoncée avec lui.

**Pendant une usurpation** (`/api/auth/me` rend `impersonating: true`), un bandeau
`#impersonation` reste affiché au-dessus de tous les écrans, partie comprise, avec le pseudo
incarné et un bouton **Revenir à mon compte** : `stopImpersonating()` (`net/auth.ts`) rend sa
session à l'administrateur, et la page repart vers `/admin/`. Sous emprunt, on ne joue pas :
`canPlay()` (`net/auth.ts`) — adresse vérifiée, session à soi — grise les entrées du menu et
retient le canal social, que le serveur refuserait (403 `IMPERSONATION_READONLY`). C'est la
même règle partout où le client décide s'il peut jouer : menu (`ui/shell.ts`), panneau
d'amis et canal social (`app/friends.ts`).

Le **coin du compte** (`#account-corner`), en haut à droite hors des entrées de jeu, affiche le
pseudo et mène au profil : ce n'est pas un geste de jeu, il n'a pas sa place parmi les
entrées du menu. `shell.ts` ne le montre **qu'au menu** — en attente il ferait quitter la
file, en partie le siège. Le menu porte en pied un lien
**Back-office** pour les administrateurs (`#menu-admin` : `/api/auth/me` rend `admin: true`,
et `shell.setIdentity()` démasque le lien — le serveur revérifie le rôle à chaque appel), et
**Se déconnecter**. Tant que l'adresse n'est pas vérifiée, **Renvoyer le message de
vérification** (`#account-resend`) l'expédie à `identity.email`, l'adresse que rend
`/api/auth/me` — et non plus un champ du formulaire de connexion, vide une fois connecté.

Les trois entrées du menu restent désactivées tant que personne n'est connecté **ou tant
que l'adresse n'est pas vérifiée** : la file répondrait 401 dans le premier cas, 403 dans
le second. `describeIdentity()` (`ui/messages.ts`) dit laquelle des deux raisons s'applique —
sans quoi des boutons désactivés n'auraient aucune explication à l'écran.
Une fois l'adresse vérifiée, elle rend une chaîne vide : le pseudo est déjà dans le coin du
compte, et `#menu-identity` vide est masqué.

### Les amis

Le panneau `#menu-friends` (`ui/friends-panel.ts`) liste les **défis reçus** (Accepter /
Refuser), puis les amis avec leur présence (« en ligne », « en partie », « absent », non-lus)
et leurs gestes : **Défier** un ami en ligne, **Regarder** chacune de ses parties en cours
que le serveur dit `watchable`. La gestion de la liste et les messages vivent dans le
profil, vers lequel il renvoie.

`Friends` (`app/friends.ts`) ouvre le **canal social** (`net/social-channel.ts`, `surface=game`) dès que
l'identité est vérifiée, relit la liste (`GET /api/friends`) à chaque (re)connexion, et
réduit chaque poussée par `social/model.ts` — une poussée qui périme la liste
(`friend-request`, `friend-accepted`, `friends-changed`) la fait relire.

- **Défier** envoie `POST /api/friends/:id/challenge`, puis attend à l'écran `waiting`
  (`seeking: "challenge"`). Annuler retire le défi ; un `challenge-cancelled` venu de l'ami
  ramène au menu avec un mot.
- **Accepter** appelle `/challenge/accept` ; c'est le message `matched` du canal social —
  le même que celui de la file — qui assied les deux joueurs (`sit()`), sauf pendant sa
  propre partie, en déploiement ou en cours ; une partie d'ami regardée ou une partie finie
  cède la place.
- **Regarder** ouvre `watchMatch(matchId, side)` : le serveur refuse avant tout socket un
  regard non permis, donc seul le silence le signale — après `WATCH_TIMEOUT_MS` (6 s) sans
  `watching`, le joueur revient au menu avec une explication. Une fois `watching` reçu
  (`onWatching`), l'échéance tombe : pendant le déploiement, la première vue peut attendre
  90 s. En spectateur, la
  partie (`OnlineMatch`) n'envoie rien, et l'ATH dit qui l'on regarde à la place de
  l'abandon (`hud/MatchTools.vue`). Le joueur regardé voit le nombre d'amis qui le
  regardent sous la plaque adverse (`onSpectators`).

### La traduction des refus

`authMessage()` s'accroche au **code** renvoyé par le serveur, jamais à la phrase : le
message d'une bibliothèque change sans prévenir, son code est un contrat. Deux refus
restent volontairement indiscernables, parce que le serveur les rend indiscernables :
adresse inconnue et mot de passe faux d'un côté, adresse inscrite ou non à la demande de
réinitialisation de l'autre. Les distinguer à l'écran annulerait la précaution serveur.
Un 429 annonce la limitation de débit, sauf `HANDLE_COOLDOWN` (le délai de pseudo).

`redirectMessage()` traduit les erreurs portées par l'URL : en majuscules pour les liens de
Better Auth (`INVALID_TOKEN`), en minuscules pour l'OAuth (`account_not_linked`,
`access_denied`…). `account_not_linked` explique la règle de liaison : un compte dont
l'adresse n'a jamais été confirmée ne se lie pas à Google, sans quoi inscrire une adresse
d'avance suffirait à capter le futur compte Google de son propriétaire.

## `profile/` — la page de profil

Une **page à part**, `apps/web/profile/index.html`, servie sous `/profile/`, en Vue sur
`@occulis/ui` comme le back-office, sans PixiJS ni classe propre. Elle charge `/api/me` ;
un 401 affiche un lien vers `/sign-in`. Chaque route précharge ce qu'elle lit (`resources.ts`) et
paraît en une fois, barre du haut comprise (« Chargement et premier rendu »).

| Vue             | Fragment                                                                          | Contenu                                                                                                                                                                                                          |
| --------------- | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Compte          | `#/` (et `#security`, l'ancre des courriers et de `/.well-known/change-password`) | Compte (pseudo, adresse), bilan, connexion et sécurité (mot de passe, Google), sessions, zone sensible                                                                                                           |
| Parties         | `#/matches?offset=`                                                               | Ses parties, son camp, l'adversaire, le résultat de son point de vue ; l'ajout de l'adversaire en ami, selon la relation (`relationTo()`) : absent pour un ami ou un bloqué, grisé si la demande est déjà partie |
| Partie          | `#/matches/<id>`                                                                  | Le replay, **les deux camps** (liste des coups, A / B / tout)                                                                                                                                                    |
| Amis            | `#/friends`                                                                       | Recherche par préfixe au fil de la frappe, amis (présence, non-lus), défis reçus (à relever depuis le jeu), demandes reçues et envoyées, bloqués                                                                 |
| Ami             | `#/friends/<id>?offset=`                                                          | Sa fiche : présence, bilan et Elo, historique ; messages, retrait, blocage                                                                                                                                       |
| Partie d'un ami | `#/friends/<id>/matches/<matchId>`                                                | Le replay, **les deux camps**, au départ celui de l'ami                                                                                                                                                          |
| Messages        | `#/friends/<id>/messages`                                                         | Le fil avec cet ami (`MessageThread`, `MessageComposer`), tenu à jour en direct                                                                                                                                  |

- **Tout est en lecture d'abord** (`SettingRow`) : chaque réglage montre sa valeur et un
  bouton (« Modifier », « Changer », « Définir »), qui déplie son éditeur dans la ligne
  (`SettingEditor`). **Un seul éditeur ouvert à la fois** (`Editing`), Échap annule, le refus
  du serveur reste dans l'éditeur, un succès le referme avec un message et relit le compte.
  Le bouton du pseudo est grisé pendant le délai, dont la date s'affiche à sa place.
- **Mot de passe** : l'éditeur est un vrai formulaire avec un champ `username` caché égal à
  l'adresse, pour que le gestionnaire mette à jour la bonne entrée. Un compte Google sans
  mot de passe reçoit à la place **Définir**, qui envoie le lien de réinitialisation après
  confirmation.
- **Google** : lier (`linkGoogle()`, retour sur `?linked=google#security`) ou retirer ; retirer
  est grisé quand Google est la seule méthode de connexion (`canUnlink()`).
- **Sessions** : la liste de `/api/me/sessions`, l'appareil courant marqué, chaque autre
  fermable, ou toutes d'un geste.
- **Suppression** : une fenêtre de confirmation, puis un lien par courrier ; rien n'est
  supprimé avant son ouverture.
- **Replay** : `asBoardFrames()` adapte les images du serveur au plateau rejoué du
  back-office (`replay/ReplayBoard.vue`, réutilisé tel quel), avec la seule ligne de vue de
  son camp et le point de vue fixé sur lui.
- **Amis** : `provideSocial()` (`social.ts`) ouvre le canal social (`surface=profile`) et
  tient l'état social, partagé par l'onglet et le compteur de non-lus de la barre du haut.
  Ouvrir un fil le marque lu (`/messages/read`), sauf sous usurpation. **Ajouter** un
  adversaire se fait aussi depuis « Mes parties » (`opponentId`). Le réglage
  **Spectateurs** (carte « Amis » du compte) ouvre ou ferme ses parties aux amis.
- **Pendant une usurpation**, un bandeau signale la lecture seule, aucun réglage n'a de
  bouton d'édition et chaque geste est grisé — le serveur les refuse de toute façon.

Comme pour le back-office, **la page ne décide d'aucun accès** : tout ce qu'elle grise, le
serveur le refuse (`docs/technical/server.md`, « `me/` »).

## `net/` — la session en ligne

| Fichier            | Rôle                                                                                                                                 |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| `session.ts`       | **Pur.** Réduit `QueueServerMessage` et `ServerMessage` en un état affichable                                                        |
| `backoff.ts`       | **Pur.** Délai exponentiel borné avant la n-ième reconnexion                                                                         |
| `queue-channel.ts` | Ouvre le canal de la file — appariement, salon privé, entrée par code ; `accept()` / `decline()` répondent à la proposition en cours |
| `match-channel.ts` | Ouvre le canal d'une partie et traduit l'état de session en appels ; `deploy()` envoie l'équipe                                      |
| `channel.ts`       | Le WebSocket lui-même et sa reconnexion                                                                                              |

**Le battement de cœur.** Le canal d'une partie (`heartbeat: true`, `match-channel.ts`)
envoie `HEARTBEAT.ping` toutes les 20 s ; le Durable Object répond `pong` sans se réveiller,
et ferme un socket resté muet plus de 60 s (voir [server.md](server.md)). La file et le
canal social n'en envoient pas : leur Durable Object se réveillerait à chaque battement.
`channel.ts` écarte le `pong` avant la lecture JSON.

**Une coupure n'est pas une fin de partie.** Le temps de réflexion est illimité
(`docs/design.md` section 2), donc un socket peut tomber en cours de route. Aucun protocole
de reprise n'est nécessaire : le Durable Object reconstruit l'état depuis le log et
renvoie sa vue à chaque `hello`, donc **se reconnecter suffit**. Seul le code de
fermeture 4001 (protocole incompatible) arrête les tentatives — les répéter ne ferait que
répéter le refus.

**Une montée refusée ressemble à un réseau coupé.** Vu du WebSocket, une session expirée
(401) ou une partie close (403, 404) ferment le socket comme une coupure. Après
`FAILURES_BEFORE_UNREACHABLE` (3) échecs d'affilée, `channel.ts` signale `unreachable` sans
cesser d'essayer ; pour un joueur assis, `MatchController.leaveIfUnseated()` demande alors à
`stillSeated()` (`net/auth.ts`, `GET /api/me/current-match`) si la partie est encore la
sienne. Non : le client la quitte, relit l'identité (écran de compte si la session est
perdue) et l'annonce (`game.connectionLost`). Pas de réponse du serveur : c'est le réseau,
le canal continue.

Le découpage a une raison : la lecture des messages est la partie qui mérite des tests, et
elle n'a besoin d'aucun socket. `session.ts` ne décide de rien non plus — le client ne
connaît son camp qu'à réception de `welcome`, et la position que par les vues reçues.

Un **spectateur** (un ami qui regarde, voir [server.md](server.md), « Les spectateurs »)
part de `watchingAt(matchId)` : la phase `seated` porte `spectating: true` et un jeton vide,
et c'est `watching { side }` qui joue le rôle de `welcome`. Côté joueur, `spectators
{ count }` met à jour `spectators`, le nombre d'amis qui le regardent.

**`welcome` et la première `view` ne sont pas ordonnés.** Une vue diffusée par un coup ou
par l'ouverture de la partie peut croiser un `hello` : un client peut donc recevoir une vue
avant son propre `welcome`. `match-channel.ts` attend d'avoir camp, carte **et** vue avant de construire la
partie, plutôt que de supposer un ordre (vérifié en conditions réelles). La carte arrive
**avec ses cases** (`welcome.board`) : `match-channel.ts` en fait un `Board`, passé à
`onSeated` et `onDeployment`, sans consulter le registre de `core` — la partie a pu la
figer avant qu'il change. `game/scenario.ts` (`boardForScenario`) ne sert plus qu'à
l'éditeur d'équipes préparées, qui prépare la carte des prochaines parties.

**Les trois façons d'entrer en partie passent par un seul canal.** L'intention voyage dans
le `hello` (`quick`, `host`, `join`) et non dans l'URL : le serveur ne doit pouvoir faire
attendre un joueur qu'à un seul endroit (voir [server.md](server.md), `QueueDO`). Changer
d'intention, c'est donc refermer ce canal et en rouvrir un — ce que fait `Matchmaking` (`app/matchmaking.ts`) à chaque
entrée de menu. Le canal se referme aussi de lui-même sur `matched` (la suite se joue sur
celui de la partie) et sur `room-fault` (ce code n'amènera jamais d'adversaire).

Le `hello` étant renvoyé à chaque reconnexion, un hôte qui perd son socket **retrouve le
code de son salon** plutôt qu'un nouveau : c'est le serveur qui le garantit, mais c'est le
renvoi de l'intention qui le déclenche.

**La file rapide passe par une proposition.** `session.ts` en tient deux phases de plus :
`proposed` (identifiant, temps restant, qui a accepté) et `lapsed` (`requeued`).
`queue-channel.ts` rend `onProposal` à chaque proposition et acceptation, `onLapsed` à la
chute — et se referme si le joueur est sorti de la file.

**Le déploiement est une phase de la session assise** : `deployment` en garde l'annonce
(`DeploymentState`), `deployment-update` y met à jour les verrous, et la première `view`
l'efface. `match-channel.ts` rend `onDeployment` tant qu'aucune vue n'est arrivée — à
l'annonce, à chaque verrou, et à chaque reconnexion, le serveur réannonçant la phase au
`hello`.

Les URL sont **relatives** : le client est servi par le Worker lui-même, donc de même
origine (`docs/architecture.md` section 4). Seule la future distribution Electron demandera
une URL absolue.

---

## `game/selection.ts` — sélection et clic

Module pur. **Rien n'y est recalculé** : les possibilités sont filtrées depuis la liste de
coups légaux que le serveur a jointe à la vue, jamais redéduites. Un coup affiché est donc
un coup que le serveur acceptera, et aucun coup jouable n'est escamoté.

La liste est passée en paramètre (`selectionFor(legal, piece)`, `resolveClick(legal,
state, …)`) plutôt que recalculée sur place : le client ne saurait pas la produire juste,
il ne voit qu'un camp — et depuis que les pièces occultent la vue, il en voit moins encore.

```ts
interface Selection {
  piece: Piece;
  moves: ReadonlyMap<CoordKey, Coord>; // cases où se rendre
  captures: ReadonlySet<CoordKey>; // parmi elles, celles d'une pièce adverse vue
  abilityTargets: ReadonlyMap<CoordKey, Coord>; // cibles de la capacité (piège)
  aiming: boolean; // capacité armée : un clic sur une cible l'exerce
}

type ClickOutcome =
  { kind: "select"; selection: Selection } | { kind: "play"; action: Action } | { kind: "clear" };
```

| Fonction         | Rôle                                                                      |
| ---------------- | ------------------------------------------------------------------------- |
| `selectionFor()` | Ce qu'une pièce peut faire ce tour-ci, filtré depuis la liste du serveur  |
| `resolveClick()` | Ce qu'un clic doit produire. **Fonction totale et sans effet**            |
| `aimAbility()`   | Arme ou désarme la capacité ; sans cible, la sélection reste telle quelle |

Une case voisine peut être à la fois une destination et une cible de piège : la capacité
s'arme donc par un bouton de la fiche (`MatchController.toggleAbility()`), et une fois
armée elle masque les déplacements.

### La machine à états, telle que `resolveClick()` l'encode

| Situation                                     | Résultat                            |
| --------------------------------------------- | ----------------------------------- |
| Clic hors plateau, ou partie terminée         | `clear`                             |
| Sélection active, clic sur la pièce elle-même | `clear` — recliquer désélectionne   |
| Capacité armée, clic sur une de ses cibles    | `play` d'une capacité               |
| Sélection active, clic sur une destination    | `play` d'un déplacement (non armée) |
| Clic sur une de ses pièces, à son tour        | `select`                            |
| Tout le reste                                 | `clear`                             |

Une limite assumée : on ne sélectionne que ses propres pièces **et seulement à son tour**.
Une pièce adverse, adjacente ou non, retombe donc sur `clear` — il n'y a plus rien à lui
faire depuis le retrait de la capture, et `Selection` ne porte plus de `strikes`.

---

## `locale/` — la langue

**Aucun texte affiché n'existe en français seul** : tous vivent dans `@occulis/i18n`
(`packages/i18n`), en anglais — la langue par défaut et la langue source — et en français.
Le dictionnaire français est typé sur la forme de l'anglais (`Messages`) : une clé oubliée,
ajoutée ou un message dont les paramètres changent ne compile pas. Un message paramétré est
une fonction (`m.game.outdated(4)`), jamais une chaîne à trous : pas d'interpolation à
l'exécution, et les pluriels s'écrivent dans la fonction.

- `locale/current.ts` porte **la langue courante**, sans DOM : `messages()` rend son
  dictionnaire, `setLocale()` la change et prévient les abonnés de `onLocaleChange()`. Les
  modules purs (`ui/messages.ts`, `account/model.ts`, `profile/model.ts`, `admin/model.ts`,
  `replay/replay.ts`, `net/auth.ts`) y lisent leurs phrases et restent testables — les tests
  dont les attentes sont en français appellent `setLocale("fr")` en tête de fichier.
- `locale/browser.ts` choisit la langue au chargement (`initLocale()` : choix enregistré, puis
  `navigator.languages`, puis l'anglais — `resolveLocale()`), l'enregistre au changement
  (`chooseLocale()` : stockage local **et** cookie `occulis-locale`, que le serveur lit pour
  ses courriers), tient `<html lang>` à jour, et remplit le HTML statique :
  `translateDom()` donne son texte à chaque `data-i18n`, son indication à chaque
  `data-i18n-placeholder`, son `aria-label` à chaque `data-i18n-label`.
- Les composants Vue lisent la langue par `useMessages()` (`@occulis/ui`), que fixe
  `UiRoot locale={…}`. Chaque page la passe : l'îlot de compte la reçoit en propriété
  (`AccountAppProps.locale`), le profil et le back-office la tiennent dans un état et
  offrent un `LocaleSwitch` dans leur barre du haut.
- Dans la page du jeu, la langue se change dans les réglages (`ui/settings.ts`, engrenage en
  haut à droite) ;
  `main.ts` réécrit alors tout ce qui est affiché — HTML statique, écran courant, identité,
  îlot de compte. Un message déjà affiché (`notify`) garde sa langue d'origine.

## `team-builder/` — le constructeur d'équipe

`team-builder/model.ts` est **pur** : un `TeamDraft` est la liste des emplacements fixés par la
composition du ruleset (`emptyDraft()` : roi, trois à capacité, deux pions sous `provisional-3`, le
roi en main), chacun avec son type et sa case, et l'emplacement « en main ».

| Fonction                                                     | Rôle                                                                                                                                                                                               |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `emptyDraft()`, `fromEntries()`                              | Un brouillon vide, ou rempli depuis une équipe (preset, équipe de la carte) — chaque entrée prend le premier emplacement libre de son rôle                                                         |
| `clickTile()`                                                | Le clic sur une case : prendre une pièce posée ; poser la pièce en main sur une case de la zone, **en échangeant** avec celle qui s'y trouvait ; puis prendre en main le prochain emplacement vide |
| `select()`, `setKind()`, `remove()`, `clear()`, `autoFill()` | Choisir un emplacement, changer de type **dans son rôle seulement**, reprendre, tout retirer, poser le reste sur les cases libres                                                                  |
| `toEntries()`, `isComplete()`, `placedCount()`               | Ce qui part au serveur, et où l'on en est                                                                                                                                                          |
| `verdict()`                                                  | `validateTeam()` de `core` sur le brouillon — **la validité n'est jamais redéduite ici**, comme `game/selection.ts` ne redéduit pas la légalité                                                    |

`TeamBuilder.vue` montre le brouillon : la liste des emplacements (`ChoiceList`, le type
d'une pièce à capacité au choix parmi ceux de son rôle), et le plateau. Il ne tient aucun
état — `draft` et `onChange` viennent de l'appelant, le déploiement ou les équipes. Deux
dispositions : en cartes (les équipes) et en scène (`layout="stage"`, le déploiement), où la
liste (`.builder-slots`) et le plateau (`.builder-board`, `PlacementBoard` en `fill`) sont
deux blocs nus que la page place dans sa grille.

`placement-canvas.ts` dessine le plateau en Canvas 2D, comme le rejeu et avec les
primitives de `@occulis/board/paint` : la page n'a pas encore de partie à confier à PixiJS, et
le même plateau sert hors partie. La zone du joueur est dans la teinte de son camp, celle
d'en face en pointillé dans la sienne, la pièce en main dans la teinte de la sélection — de
l'information de partie, donc en couleur. Les pièces portent **l'initiale de leur type**,
le seul endroit où elles se distinguent. Le camp B voit la carte retournée d'un demi-tour,
pour que sa zone se présente comme celle du camp A. Le clic passe par `tileAt()`
(`view/picking.ts`), ramené dans l'espace de la projection.

## `prepare/` — de l'appariement au premier tour

- **`MatchFound.vue`** : l'état « partie trouvée », un `<dialog>` modal **non refermable**
  (Échap ignoré) qui couvre la page au gabarit du menu — ne pas répondre revient à refuser.
  Accepter le laisse ouvert sur l'attente de l'autre ; « Refuser » envoie `decline`. Le
  temps restant en cases (une par seconde) et un titre d'onglet clignotant signalent la
  partie à qui fait autre chose.
- **`Deployment.vue`** : l'annonce (les deux joueurs face à face, en très grand dans la
  couleur de leur camp : pseudo, Elo, bilan, faits exhibés par leur nom) couvre la page
  2,6 s puis s'efface sur l'écran de déploiement, monté dessous dès le départ
  (`deploy.css`) : en haut le bandeau des joueurs et le temps (`clockText()`, en cases sous
  le chiffre), à gauche le titre, l'état, le choix d'un preset et les emplacements, à droite
  le plateau en grand, et **Verrouiller** en grande entrée en bas à droite.
  L'équipe préchargée est le preset par défaut s'il est jouable ici, sinon celle de la
  carte (`initialTeam()`) — remplacée à l'arrivée des presets tant que le joueur n'a touché
  à rien. **Juste avant l'échéance** (`AUTO_SEND_MS`, 1,5 s), un brouillon complet et
  valide part de lui-même (`shouldAutoSend()`). Un refus du serveur s'affiche et rend la
  main.
- **Le temps** : le serveur envoie un temps restant et non une échéance ;
  `remainingAt()` le décompte depuis l'arrivée du message sur l'horloge du client
  (`performance.now()`), et `useRemaining()` le réévalue quatre fois par seconde. Les
  durées totales de `constants.ts` ne servent qu'à proportionner les anneaux : les
  échéances restent tenues par le serveur.

`Islands` (`app/islands.ts`) monte les îlots et les rend tous à chaque `render()`, après chaque
message comme après un changement de langue. Il ne tient aucune propriété : chacune est lue chez
le module qui la fait vivre — `found` chez `Matchmaking`, `deploying`, `leaving` et `ended` chez
`MatchController`, l'écran de fin chez `Debrief`, l'écran des équipes dans `main.ts`.

## `presets/` — les équipes préparées

L'entrée **Équipes** du menu ouvre l'îlot : la liste (par défaut, caduque, dupliquer,
supprimer après confirmation, choisir celle par défaut) et l'éditeur, qui reprend
`TeamBuilder` **dans la zone du camp A** de la carte courante — un preset s'y écrit, et se
transpose au camp tenu au déploiement (`presetTeam()`), selon les zones **de la partie**
que porte le message `deployment` (`MatchZones`) et non celles du registre. Les appels passent par
`profile/api.ts` (`/api/me/presets`), les mêmes que lit le déploiement. Le serveur valide
chaque équipe ; un preset que de nouvelles règles rendent caduc reste listé, grisé.

La liste est posée comme le menu (`teams.css`) : le titre et les entrées « Nouvelle équipe »
et « Retour au menu » à gauche, les équipes en lignes nues à droite. L'éditeur reprend la
scène du déploiement (`prepare/deploy.css`, `TeamBuilder` en `layout="stage"`), sans le
bandeau des joueurs, « Enregistrer » en grande entrée.

## `codex/` — les pièces et les règles

L'entrée **Codex** du menu ouvre l'îlot. Il ne recopie aucune règle : `model.ts` lit le
ruleset en vigueur (`rulesetFor(CURRENT_RULESET_VERSION)`) — profils de déplacement, vue,
capacité, quotas de l'équipe, seuils des nulles — et les délais de leurs constantes :
`DEPLOYMENT_TOTAL_MS` (`prepare/constants.ts`) et `ABSENCE_MS`, le forfait d'absence, que
`@occulis/protocol` partage avec le `MatchDO`. Une règle que le ruleset ne connaît pas (la
prise, l'échec et les nulles d'un ancien ruleset, les pièges sans trappeur) n'est pas
énoncée. Les phrases sont dans `@occulis/i18n` (`codex`).

Chaque pièce a son schéma : les cases qu'elle atteint en un tour depuis le milieu d'un carré
de 7 × 7, sur un sol plat et dégagé (`reachOffsets()`) — ses lignes bornées au carré pour
une pièce qui glisse, tout ce qui est à portée de pas pour une pièce qui marche. La page est
posée comme la liste des équipes : titre et entrées à gauche, collés en haut pendant que le
contenu défile à droite (`codex.css`).

## `@occulis/board/paint` — le plateau en Canvas 2D

Les primitives communes au rejeu (`replay/replay-canvas.ts`) et au placement :
`fitPixelCanvas()` (dimensionne le tampon au grain du plateau, `pixelResolution()`, et pose
`image-rendering: pixelated`), `terrainDrawables()` (faces pleines, trame du fog et
atténuation en profondeur du jeu, avec un crochet pour peindre une zone ou un survol **dans
l'ordre du peintre**), `drawPiece()` (la silhouette en vigueur, glyphe du type ou obélisque,
comme `render/pixi/pieces.ts` ; une pièce sous `look().pieces.alphaVisible` y est un fantôme),
`strokeQuad()` (épaisseur en pixels
du plateau), `fillQuad()`. La trame du fog est un `CanvasPattern` de deux pixels sur deux,
mis à l'échelle d'un pixel du tampon et gardé par contexte.

## `ui/messages.ts` — tous les textes

Les phrases sont dans `@occulis/i18n` (domaine `game`) ; ce module choisit laquelle dire.

| Fonction                  | Rôle                                                          |
| ------------------------- | ------------------------------------------------------------- |
| `formatCoord()` (interne) | `Coord` → `"(x,y)"`                                           |
| `describeActionError()`   | `ActionError` de `core` → phrase                              |
| `describeRejection()`     | Un refus du serveur : règle de coup, d'équipe, siège ou phase |
| `describeTeamError()`     | Pourquoi une équipe n'est pas déployable                      |

---

## `theme/palette.ts`

`applyPalette()` pose sur la racine du document toutes les propriétés `--occ-*` de la
charte pour le thème en vigueur (`cssVariables(look().name)`), puis convertit ses tokens en propriétés
personnalisées CSS (`--ink`, `--ink-soft`, `--ink-dim`, `--ink-faint`, `--panel`,
`--accepted`, `--refused`) pour les écrans du jeu ; la conversion est `cssColor()` de `@occulis/ui/tokens`. Le back-office
n'en dépend pas : il lit les `--occ-*` de la feuille de `@occulis/ui`, posées sur la racine du document. **Aucune couleur n'est réécrite en dur dans
`ui.css`.**

---

## L'ATH de partie — `hud/`

L'ATH est un îlot Vue sur la charte (`app/islands.ts`, `#hud-root`), disposition
« Bandeaux » (`docs/mockups/ath/a-bandeaux.html`, `docs/design/rules.md` § 8.1). Il ne lit
rien lui-même et ne joue rien : `main.ts` (`matchHud()`) lui passe à chaque rendu un
`HudModel` déjà traduit, l'absence de l'adversaire, le message bref du moment et le nombre
de spectateurs ; il rend l'abandon (`onLeave`) et les boutons de caméra (`onCamera`).

| Module               | Rôle                                                                                                                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `model.ts`           | `hudModel(messages, input)` : plaques, tour, fiche, journal, compteur de nulle et légende, en textes prêts. Pur, testé                                                    |
| `MatchHud.vue`       | La mise en page ; seuls les panneaux reçoivent la souris, le reste la laisse au plateau. Les plaques, le tour et le journal sont posés sans cadre                         |
| `PlayerBand.vue`     | Pseudo, Elo (ou « hors ligne »), composition (`PieceRoster.vue`) ; le camp au trait s'allume                                                                              |
| `TurnPlate.vue`      | Le numéro du coup à jouer et qui le joue                                                                                                                                  |
| `MatchAlerts.vue`    | L'échec, le départ de l'adversaire et son compte à rebours (`useRemaining`), le message bref d'un refus                                                                   |
| `MatchTools.vue`     | Les amis qui regardent, abandonner ou quitter ; l'engrenage des réglages est celui de la page, rangé là par `hud.css`                                                     |
| `PieceSheet.vue`     | La fiche de la pièce choisie (`describeSheet()`), ou ce qui se fait à la souris ; pour une pièce à capacité, le bouton qui l'arme (`ability`)                             |
| `MatchJournal.vue`   | Le journal tel que vu (`PlayerView.journal`), dernier coup en clair, coup à venir en pointillés ; `DrawMeter.vue`                                                         |
| `CameraControls.vue` | Les boutons de caméra → `CameraCommand` → `commandCamera()` (`view/camera.ts`), par `BoardView.command()` ; en tête la bascule de la vue de dessus, qui éteint les autres |
| `GlowLegend.vue`     | La légende des lueurs, tant qu'une pièce est sélectionnée : sélection, déplacement, prise, piège (`--occ-trap`)                                                           |
| `PieceGlyph.vue`     | Le glyphe d'un type en SVG, tiré de `@occulis/board/glyphs` : la forme exacte du plateau                                                                                  |
| `icons.ts`           | Les icônes en pixels pleins, sur une grille de 8 × 8                                                                                                                      |
| `hud.css`            | La feuille de l'ATH, **tokens `--occ-*` seulement**                                                                                                                       |

Trois règles d'affichage vivent dans `model.ts`, et ses tests les verrouillent :

- **le journal dit ce que le joueur a vu** : `describeEntry()` met « ? » à la place d'une case
  qu'il n'a pas vue, et écrit « coup hors de vue » quand il n'a rien vu ;
- **le compteur de nulle sans prise ne paraît qu'à `DRAW_WARNING_MARGIN` (20) coups du
  seuil**, et jamais sous un ruleset sans cette nulle ;
- **le numéro du tour est celui du coup à jouer** (`view.turn + 1`) tant que la partie
  court, celui du dernier coup une fois finie.

Le contrôleur garde la fiche ouverte d'un clic droit (`inspect()`) et l'efface quand la
pièce n'est plus celle qu'elle décrit (`sameSheet()`) ; un coup refusé, localement ou par le
serveur, devient un `MatchNotice`, effacé par la vue suivante.

---

## La fiche d'une pièce — `game/inspection.ts`, `ui/piece-info-model.ts`

Un clic droit sur une pièce (appui droit relâché sans avoir tourné le plateau) montre sa
fiche dans la colonne de l'ATH ; la pièce sélectionnée y paraît aussi, avec le nombre de
ses coups. Deux modules purs, que `hud/PieceSheet.vue` affiche :

| Module                   | Rôle                                                                                                      | Dépendances |
| ------------------------ | --------------------------------------------------------------------------------------------------------- | ----------- |
| `game/inspection.ts`     | `inspectPiece(view, ruleset, coord)` : la `PieceSheet` de sa pièce, d'une adverse visible ou d'un fantôme | pur         |
| `ui/piece-info-model.ts` | `describeSheet()` : les textes de la fiche                                                                | pur         |

La fiche ne lit que la vue du joueur et le ruleset de la partie : les caractéristiques d'un
type sont publiques (`docs/design/rules.md` § 7), donc elle ne révèle rien. Le contrôleur
l'efface quand la pièce n'est plus là (`sameSheet()`), à un clic gauche et à la sortie de
la partie.

## `input/controls.ts` — les gestes du canevas

Seul module du client qui écoute le canevas. Il ne dessine rien et ne détient aucun état
de rendu.

| Geste                       | Effet                                                                                                                 |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Molette                     | `zoomAt()` vers le curseur. Seul le **signe** de `deltaY` est lu — sa valeur dépend de `deltaMode` et du périphérique |
| Drag bouton gauche          | `panBy()`                                                                                                             |
| **Clic bouton gauche**      | `pickTile()` → `onPick()` : sélection, déplacement, ou lecture de case                                                |
| Drag bouton droit ou milieu | `rotateBy()`, puis `snapRotation()` au relâchement                                                                    |
| **Clic bouton droit**       | Un appui droit relâché sous `CLICK_SLOP` : `onInspect()`, la fiche de la pièce dans l'ATH                             |
| Mouvement de souris         | Survol. **Ne notifie que si la case change**                                                                          |
| Sortie du curseur           | Efface le survol                                                                                                      |
| Flèches ← →                 | `turn()` : quart de tour                                                                                              |

| Fonction                | Rôle                                                |
| ----------------------- | --------------------------------------------------- |
| `attachControls()`      | Installe tous les écouteurs                         |
| `dragKindOf()` (privée) | Bouton → `"pan"` \| `"rotate"` \| rien              |
| `isTyping()` (privée)   | La cible de l'événement est-elle un champ de saisie |
| `sameCoord()` (privée)  | Comparaison de survol tolérante à `undefined`       |

### Clic contre glissé

Un pan et un clic partent du **même bouton**. `Drag` accumule donc le déplacement dans
`travelled`, et `endDrag()` ne déclenche `onPick()` que si ce total reste sous
`CLICK_SLOP` (4 px). Sans ce seuil, la moindre tremblote annulerait la désignation ; sans
l'accumulation, un aller-retour de 200 px reviendrait au point de départ et passerait pour
un clic.

### Les raccourcis clavier

Les raccourcis sont posés sur `window` pour rester actifs hors du canevas. `isTyping()`
les efface devant une saisie en cours — sans quoi une flèche tapée dans un champ (un
message à un ami, par exemple) ferait pivoter le plateau. Les boutons de caméra de l'ATH
font les mêmes gestes (`commandCamera()`).

---

## `render/pixi/board.ts` et `render/pixi/scene.ts` — couches, tri et animation

`mountBoard()` initialise PixiJS **sans anticrénelage**, à la résolution
`pixelResolution(devicePixelRatio)` (`@occulis/board/pixel`) avec `autoDensity`, et pose
`image-rendering: pixelated` sur le canevas : le tampon fait la moitié de l'écran en pixels
physiques, et le navigateur l'agrandit au plus proche voisin. Un pixel du plateau couvre
donc toujours **deux pixels physiques** (`ART_PIXEL`). À chaque image, il passe la taille de
l'écran et `prefers-reduced-motion`, et recale le fond du canevas sur le vide du thème en
vigueur (`look().palette.background`) : changer de thème en pleine partie ne demande rien
d'autre.

**Cinq couches, toutes redessinées à chaque image** — presque tout y est animé, et un
plateau de quelques dizaines de cases se redessine en une fraction de milliseconde :

- **`sky`** (coordonnées d'écran) : la voûte du thème (`render/pixi/sky.ts`) ;
- **`ground`** (dans `board`) : le sceau (`render/pixi/ground.ts`), pour les thèmes qui l'allument ;
- **`world`** (dans `board`) : terrain, pièces et **marques de case** (survol, case de la
  pièce sélectionnée, destinations), qui partagent un **unique ordre du peintre** : une
  pièce ou une destination derrière un relief est réellement masquée. Chaque marque se
  peint juste après sa case (`drawTileMarks()`) ; peinte par-dessus tout le plateau, une
  destination au pied d'un bloc semblait posée sur son sommet ;
- **`overlay`** (dans `board`) : les retombées, des éclats par-dessus le monde ;
- **`ambient`** (coordonnées d'écran) : les particules en suspension (`render/pixi/sky.ts`).

La scène tient `px`, la taille d'un pixel du plateau en unités logiques (`1 / resolution`) :
toutes les épaisseurs en sont des multiples. Elle tient aussi son horloge (`time`), qui
n'avance pas sous mouvement réduit, et une trame un-sur-deux par couleur (`dither()`,
`ditherPattern()`).

**Toute l'animation est une fonction de `time` et de quelques instants retenus** par
`Scene.track()`, que les modules purs de `view/` (`reveal.ts`, `effects.ts`, `easing.ts`)
convertissent en état d'effet :

| Déclencheur                          | Ce que `track()` retient                                                      | Effet                                                                                                                                     |
| ------------------------------------ | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Nouveau `Board` (début de partie)    | `introStart` ; lumière, apparitions et retombées remises à zéro               | Les cases montent du vide en vague du fond vers l'avant (`introOf()`), le sceau se trace, les pièces se matérialisent sur leur case posée |
| Nouvelle `PlayerView`                | `light` ← `relight()` ; les pièces adverses nouvellement vues dans `appeared` | La ligne de vue se déploie depuis les pièces, case par case ; un adversaire qui entre dans la vue se matérialise (`materializeAt()`)      |
| Nouvelle pièce sélectionnée          | `selectedAt`                                                                  | La pièce s'élève, une colonne de lumière la désigne, ses destinations s'ouvrent en cascade (`cascadeOf()`)                                |
| Nouvelle case survolée               | `hoveredAt`                                                                   | Le réticule se referme sur la case                                                                                                        |
| Fin d'un déplacement                 | une `Landing` (case, hauteur, couleur du camp, instant)                       | Onde au sol et étincelles (`landingAt()`, `sparksOf()`)                                                                                   |
| Un adversaire sort de la vue         | sa dernière image dans `vanished`                                             | Elle se dissout en montant sur son fantôme (`MOTION_FX.vanishMs`)                                                                         |
| Le trait revient au joueur           | `turnAt`                                                                      | L'œil de ses pièces bat une fois, en vague du fond vers l'avant (`turnPulse()`)                                                           |
| La partie est finie (`view.outcome`) | `light` ← `relight()` vers une vue vide                                       | Le plateau s'éteint ; la position finale reste lisible dans l'ombre                                                                       |

Pendant un déplacement, la pièce suit un arc (`liftOf()`), son œil s'illumine, et
`MOTION_FX.trail` images rémanentes la suivent (`lagging()`), dessinées en fantômes tramés.

Sous `prefers-reduced-motion`, `track()` et le dessin passent des durées nulles
(`INSTANT`) : tout effet est immédiatement à son terme, rien ne bouge.

| Fonction                       | Rôle                                                                                   |
| ------------------------------ | -------------------------------------------------------------------------------------- |
| `mountBoard()`                 | Application Pixi au grain du plateau, scène, gestes, boucle d'images, fond du thème    |
| `Scene.render()`               | Avance l'horloge, positionne `board`, appelle `track()`, puis dessine les cinq couches |
| `Scene.track()` (privée)       | Retient les instants qui déclenchent un effet (tableau ci-dessus)                      |
| `Scene.drawWorld()` (privée)   | Terrain, pièces et images rémanentes triés ensemble par profondeur                     |
| `Scene.drawOverlay()` (privée) | Sélection, survol, retombées                                                           |
| `Scene.dither()` (privée)      | La trame d'une couleur, créée une fois                                                 |
| `ditherPattern()` (privée)     | Texture de trame → `FillPattern`                                                       |
| `occupantsOf()` (privée)       | `PlayerView` → identité, case, couleur, fantôme ou non, adverse ou non, par occupant   |
| `isTile()` (privée)            | Discrimine les deux formes de `Drawable`                                               |
| `turnPulse()` (privée)         | L'éclat d'un œil quand le trait revient, selon le temps écoulé                         |

Le pan n'affecte que `board.position`, arrondie à la grille des pixels du plateau (`snap()`)
pour que la trame ne scintille pas en glissant.

### La liste unique de `Drawable`

Cases, pièces et images rémanentes sont poussées dans **un seul tableau**, puis triées
ensemble par `compareDepth()`. Les cases sont poussées en premier : le tri de JavaScript étant
stable, à profondeur égale une pièce se dessine donc toujours **après** la case qui la porte.

**La profondeur d'une pièce est celle de la case sur laquelle elle se tient**
(`standingDepth()`, `@occulis/board/iso`) : la case la plus proche de sa position, fractionnaire en
cours de déplacement, un demi-niveau au-dessus. Calculée depuis la position exacte, une pièce
qui glissait vers l'avant passait derrière la case qu'elle allait atteindre — dessinée après
elle — et semblait s'enfoncer sous le sol. Rattachée à sa case, elle bascule dans l'ordre du
peintre au moment où elle en change, et passe correctement derrière puis devant les reliefs
qu'elle croise. L'arc d'un saut est un décalage d'affichage seulement.

`occupantsOf()` insère les fantômes **avant** les pièces réellement vues, pour qu'une
pièce présente l'emporte sur un souvenir situé sur la même case.

---

## `render/pixi/terrain.ts`, `render/pixi/pieces.ts`, `render/pixi/overlay.ts`, `render/pixi/ground.ts`, `render/pixi/sky.ts`

Ce sont des **fonctions**, pas des classes : elles écrivent dans un `Graphics` qu'on leur
passe. Toutes lisent le thème en vigueur par `look()`.

| Fonction                                                                          | Emplacement                    | Rôle                                                                                                                                                                                                                                                                                                                                 |
| --------------------------------------------------------------------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `drawTile()`                                                                      | `render/pixi/terrain.ts`       | Falaises **tournées vers la caméra** (face éclairée à gauche, d'ombre à droite), dessus plein, trame selon l'éclairage, arête qui luit au passage de la vague ; décalée et estompée pendant l'entrée                                                                                                                                 |
| `facesCamera()` (privée)                                                          | `render/pixi/terrain.ts`       | Une falaise dont l'arête haute est dans la moitié basse du dessus ; une face arrière, pleine, déborderait sous le relief                                                                                                                                                                                                             |
| `depthAlpha()` (privée)                                                           | `render/pixi/terrain.ts`       | Proximité normalisée → opacité des arêtes                                                                                                                                                                                                                                                                                            |
| `drawPiece()`                                                                     | `render/pixi/pieces.ts`        | Aiguille vers le glyphe ou l'obélisque selon `look().pieces.style`                                                                                                                                                                                                                                                                   |
| `drawGlyph()`                                                                     | `render/pixi/piece-glyph.ts`   | Colonne de lumière, ombre au sol, halo, glyphe décalé dans le vide puis glyphe (corps du camp, socle d'ombre), qui s'élève et blanchit sous un éclat ; fantôme : trame du glyphe                                                                                                                                                     |
| `drawObelisk()`                                                                   | `render/pixi/piece-obelisk.ts` | Colonne de lumière, ombre, obélisque à deux faces, halo et œil (qui s'élève et s'illumine) ; fantôme : contour et trame                                                                                                                                                                                                              |
| `drawBeam()`                                                                      | `render/pixi/piece-paint.ts`   | La colonne de lumière, en bandes d'un pixel qui s'effacent vers le haut                                                                                                                                                                                                                                                              |
| `drawTileMarks()`                                                                 | `render/pixi/overlay.ts`       | Les marques d'une case, peintes juste après elle dans `world` : destination ou prise (aplat qui respire, gemme qui jaillit, en cascade), case de la pièce sélectionnée, survol (voile et réticule)                                                                                                                                   |
| `drawLanding()`                                                                   | `render/pixi/overlay.ts`       | Deux ondes au sol et une couronne d'étincelles                                                                                                                                                                                                                                                                                       |
| `drawTrapLaying()`, `drawTrapGlimpse()`, `drawTrapAwaiting()`, `drawTrapSpring()` | `render/pixi/trap-fx.ts`       | Pose (sceau qui tombe, éclats qui convergent), geste adverse (deux ondes autour de la pièce), son piège qui attend la pièce en marche, déclenchement (case qui s'embrase, mâchoires dentées, onde, éclats, cicatrice) ; tout est peint au sol dans `world`, juste après la case, et la pièce happée tremble et se dissout par-dessus |
| `drawSigil()`                                                                     | `render/pixi/ground.ts`        | Trois cercles tracés progressivement (`drawn`), graduations et glyphes, projetés dans le plan du sol                                                                                                                                                                                                                                 |
| `boardRadius()`                                                                   | `render/pixi/ground.ts`        | Rayon du plateau autour du pivot, en cases                                                                                                                                                                                                                                                                                           |
| `drawSky()`                                                                       | `render/pixi/sky.ts`           | Nuées tramées, constellations, étoiles qui scintillent, étoile filante — selon l'atmosphère du thème                                                                                                                                                                                                                                 |
| `drawMotes()`                                                                     | `render/pixi/sky.ts`           | Poussière d'os qui monte, ou lucioles qui errent et luisent                                                                                                                                                                                                                                                                          |

L'opacité des **arêtes** d'une case, dans `drawTile()` :

```
alpha = (alphaFogged + (alphaVisible − alphaFogged) × lumière + front × 0.45)
      × (passable ? 1 : impassableFactor)
      × depthAlpha(proximité) × opacité d'entrée
```

`lumière` (0 → 1) et `front` viennent de `view/reveal.ts`. Le relief se lit **par la
valeur** : le dessus s'éclaircit avec la hauteur (`topColor()`), et une case hors de vue
est assombrie et tramée — le relief reste lisible (implementation-notes 10).

Aucun type de `packages/core/src/pieces/` ne porte de champ visuel : la correspondance
`kind` → forme appartient au rendu, dans `@occulis/board/glyphs` — une grille de pixels par
type, avec un glyphe de repli pour un type qui n'en a pas. Les pixels d'un même ton sont
tracés **en un seul chemin** : posés un par un, deux carrés voisins laisseraient un liseré
d'anticrénelage.

**Revenir à l'obélisque** commun à tous les types, la silhouette d'avant l'ATH « Bandeaux » :
passer `PIECE_STYLE` à `"obelisk"` dans `packages/board/src/theme.ts`. C'est le seul
changement à faire ; la partie, le déploiement, le rejeu et le site suivent.

## `view/` — les modules purs du rendu animé

| Fonction                                                                     | Emplacement             | Rôle                                                                                                                                                                                                                      |
| ---------------------------------------------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pixelResolution()`                                                          | `@occulis/board/pixel`  | `devicePixelRatio / ART_PIXEL` : la résolution qui fait d'un pixel du plateau deux pixels physiques                                                                                                                       |
| `snap()`, `mixColor()`, `breath()`                                           | `@occulis/board/pixel`  | Arrondi à la grille, mélange de couleurs, pulsation en cosinus                                                                                                                                                            |
| `topColor(height, light)`                                                    | `@occulis/board/matter` | Teinte du dessus, continue entre hors de vue (0) et en vue (1)                                                                                                                                                            |
| `clamp01()`, `easeOutCubic()`, `easeInOutSine()`, `easeOutBack()`, `phase()` | `view/easing.ts`        | Les courbes ; `easeOutBack` dépasse sa cible avant de s'y poser                                                                                                                                                           |
| `relight()`                                                                  | `view/reveal.ts`        | Nouvel éclairage après un changement de vue : chaque case part de son éclairage courant, avec un retard par case de distance à la plus proche pièce qui voit (vague qui se déploie ; extinction plus rapide et d'un bloc) |
| `lightAt()`, `crestAt()`, `settling()`                                       | `view/reveal.ts`        | Éclairage d'une case à un instant, front de la vague, transition en cours                                                                                                                                                 |
| `litTiles()`, `awaitsMove()`                                                 | `view/reveal.ts`        | Cases qu'une vue éclaire (aucune une fois la partie finie, `outcome` n'étant `null` que pendant la partie) ; trait au joueur dans une partie qui dure, ce qui déclenche `turnAt`                                          |
| `introOf()`, `introLength()`                                                 | `view/effects.ts`       | Entrée d'une case selon son rang de profondeur                                                                                                                                                                            |
| `cascadeOf()`                                                                | `view/effects.ts`       | Ouverture d'une destination selon sa distance à la pièce sélectionnée                                                                                                                                                     |
| `sparksOf()`, `landingAt()`                                                  | `view/effects.ts`       | Étincelles d'une retombée et état de la retombée                                                                                                                                                                          |
| `trapLayingAt()`, `trapSpringAt()`                                           | `view/effects.ts`       | Pose d'un piège (`MOTION_FX.trapLayMs`) ; déclenchement en trois temps, mâchoires, dissolution, cicatrice (`trapSnapMs`)                                                                                                  |
| `materializeAt()`                                                            | `view/effects.ts`       | Matérialisation : opacité, chute de quelques pixels, éclat de l'œil                                                                                                                                                       |
| `liftOf()`, `lagging()`                                                      | `view/animation.ts`     | Arc d'un déplacement ; la même animation en retard (image rémanente)                                                                                                                                                      |
| `standingDepth()`                                                            | `@occulis/board/iso`    | Profondeur d'une pièce : celle de la case qui la porte                                                                                                                                                                    |
| `createMotes()`, `moteAt()`, `fireflyAt()`                                   | `view/ambient.ts`       | Nuée à graine ; poussière qui monte, luciole qui erre                                                                                                                                                                     |
| `createStars()`, `starAlpha()`, `constellationsOf()`, `shootingStarAt()`     | `view/ambient.ts`       | La voûte, son scintillement, ses segments, une étoile filante par période                                                                                                                                                 |

La vague de lumière ne lit que la vue transmise : elle anime ce que le serveur a envoyé,
elle ne révèle rien d'autre.

---

## `theme.ts` — le code couleur et les thèmes

Code couleur acté dans `docs/design.md` section 8.1, **provisoire**. Les **valeurs** de couleur
viennent de `@occulis/ui/tokens` (`THEMES`, une `Palette` par thème) ; `theme.ts` y ajoute ce
qui n'appartient qu'au rendu.

> Le vide porte la matière, l'os porte la géométrie, les lueurs portent l'état de jeu.

| Export          | Contenu                                                                                                                                            |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `look()`        | Le thème en vigueur, calculé une fois par thème : `palette`, `atmosphere`, `geometry`, `hover`, `players`, `state`, `selection`, `pieces`, `sigil` |
| `setLook(name)` | Change de thème ; le rendu le lit à l'image suivante                                                                                               |
| `Look`          | Le type de `look()`                                                                                                                                |
| `METRICS`       | `tileWidth` 72, `tileHeight` 36, `heightUnit` 22                                                                                                   |
| `MOTION_FX`     | Durées et amplitudes de toutes les animations du plateau                                                                                           |

L'**atmosphère** d'un thème (`ATMOSPHERES`) dit ce qu'il allume au-delà de sa palette : le
sceau (`sigil`), les particules (`motes` : poussière, lucioles ou rien), la densité de la
voûte (`stars`), les constellations, les étoiles filantes, les nuées.

| Thème               | Palette                                                         | Atmosphère                                           |
| ------------------- | --------------------------------------------------------------- | ---------------------------------------------------- |
| `obsidian` (défaut) | Noir neutre, matière grise, os froid, camps glace et rouge      | Voûte moyenne, étoiles filantes, poussière           |
| `reliquary`         | Noir brun, matière brune, os doré, camps vert luciole et braise | Sceau tournant, lucioles, voûte clairsemée           |
| `astral`            | Noir à peine prune, matière violette, camps cyan et magenta     | Voûte dense, constellations, étoiles filantes, nuées |

`STATE.legalMove` est **délibérément distinct des deux couleurs de camp** dans chaque thème.
Les épaisseurs sont en **pixels du plateau** (`@occulis/board/pixel`), jamais en pixels CSS.

## `theme/theme-choice.ts` — le choix du joueur

| Fonction        | Rôle                                                                 |
| --------------- | -------------------------------------------------------------------- |
| `storedTheme()` | Le thème relu du stockage (`THEME_STORAGE_KEY`), ou celui par défaut |
| `applyTheme()`  | Stockage, `<html data-theme>`, `setLook()`                           |

Le bloc critique (`criticalHead()`) a déjà posé `data-theme` avant la première image, ce
qui fait paraître toute page dans le bon thème. `app/preferences.ts` applique le thème au démarrage ;
le choix se fait dans les réglages (`ui/settings.ts`) : un clic fait passer le voile tramé
(`sweepVeil()`, `ui/veil.ts`), sous lequel le thème est appliqué et la palette CSS réécrite
(`applyPalette()`).

## `ui/veil.ts` — le voile tramé

Un damier d'un pixel sur deux, couleur du vide, balaie l'écran de gauche à droite en 520 ms
(`.theme-veil` dans `ui/veil.css`, importée par `veil.ts` : le design system du back-office
la rejoue sans charger la feuille du jeu) : il entre, couvre tout, puis sort à droite. Ce qui doit
changer change sous lui, à 200 ms, quand l'écran est couvert.

| Export                    | Rôle                                                                                                                                        |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `sweepVeil(swap)`         | Pose le voile, appelle `swap` à `VEIL_SWAP_MS`, retire le voile après `VEIL_MS`. Sous mouvement réduit : pas de voile, `swap` tout de suite |
| `VEIL_MS`, `VEIL_SWAP_MS` | 520 ms, 200 ms                                                                                                                              |

Deux usages : le changement de thème (`app/preferences.ts`, `chooseTheme`) et l'entrée dans l'attente
depuis le menu — recherche rapide, création, code rejoint, ami défié (`shell.ts`). Dans ce
second cas, `render()` ne montre pas tout de suite le nouvel écran : le menu reste affiché
jusqu'à ce que le voile le couvre, puis `show()` applique **la dernière étape reçue** entre-
temps (un code qui arrive, une proposition), pour que le voile ne découvre jamais un écran
périmé. Toute autre bascule d'écran reste immédiate.

**Ce geste est acté tel quel par le porteur du projet** (docs/design.md 8.1). `veil.test.ts`
compare la règle `.theme-veil` et ses keyframes, au caractère près, à une copie figée, et
vérifie les deux durées : une retouche, même de passage, fait échouer la suite. Une autre
transition qui voudrait s'en écarter prend sa propre classe.

## `ui/settings.ts` — les réglages d'affichage

Une fenêtre flottante non modale (`#settings`), ouverte par l'engrenage `#settings-toggle`
en haut à droite (`#corner-tools`, à côté du lien vers le compte). Elle porte le **design**
(trois choix, chacun avec son échantillon, son nom et une ligne de ton) et la **langue**.
L'engrenage est montré partout sauf à l'amorce et sur les écrans pleine page (déploiement,
équipes), **partie comprise** — c'est sur le plateau qu'un design se juge.

| Fonction                       | Rôle                                                                                                                                                                                                             |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `attachSettings()`             | Branche l'engrenage et la fenêtre ; rend un `Settings`                                                                                                                                                           |
| `open()`, `close()` (internes) | Montre la fenêtre et joue l'ouverture depuis la souris (`revealWindow(panel, "open", "pointer")`) ; joue la fermeture vers la souris puis la masque. Échap, l'engrenage ou un clic hors de la fenêtre la ferment |
| `refresh()`                    | Marque le design et la langue en vigueur (`aria-current`), pose l'indication de chaque design                                                                                                                    |
| `setAvailable()`               | Montre ou cache l'engrenage ; le cacher referme la fenêtre sans animation                                                                                                                                        |

Le choix lui-même est délégué à `app/preferences.ts` (`chooseTheme`, `chooseLocale`) : ce module ne
connaît ni le stockage ni le rendu. Le profil et le back-office appliquent le thème stocké au démarrage,
pour que leurs rejeux en Canvas 2D en suivent les couleurs.

### La règle est mécanique, pas conventionnelle

`eslint.config.js` interdit tout littéral de couleur dans `apps/web/src/**` et
`packages/ui/src/**` (`.ts` et `.vue`), avec une exception unique : `packages/ui/src/tokens.ts`.
Ses sélecteurs `no-restricted-syntax` couvrent `0xffffff` (par le `raw`), `"#ffffff"` (par la
valeur), et une couleur glissée dans une chaîne ou un gabarit (`"1px solid #fff"`,
`` `rgb(${r} …)` ``). Le CSS échappe à ESLint : `theme/palette.ts` y soumet les écrans du jeu,
les tests de `@occulis/ui` gardent sa feuille, et `theme/colors.test.ts` garde `ui/ui.css`,
`ui/veil.css` et les quatre `index.html` (ni couleur, ni `var(--occ-bg)`, posé par
`criticalHead()`).

---

## `app/match-controller.ts` — la partie en cours

`MatchController` possède tout ce qui n'a de sens que pendant une partie : le canal
(`MatchChannel`), l'`OnlineMatch`, le coup en attente (`pending`), la sélection, l'animation du
dernier coup, la case survolée, l'annonce de déploiement, l'ami regardé, le nombre de
spectateurs, les cartes des deux joueurs, l'absence de l'adversaire, la fiche ouverte d'un
clic droit et le message bref d'un refus (`MatchNotice`). Les autres modules ne les lisent que par ses accesseurs.

| Méthode                                               | Rôle                                                                                                                                                                                                                                                                                                                                                   |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `sit(matchId, seat)`                                  | `close()`, charge le plateau, ouvre le canal d'un joueur assis                                                                                                                                                                                                                                                                                         |
| `watch(friend, matchId, side)`                        | `close()`, ouvre le canal d'un spectateur et arme l'échéance `WATCH_TIMEOUT_MS` (6 s) : sans vue, `leave()` puis l'annonce `cannotWatch`                                                                                                                                                                                                               |
| `close()`                                             | Referme le canal et remet tout à zéro ; incrémente la génération qu'une réponse tardive (équipes préparées, `stillSeated`) compare avant d'écrire                                                                                                                                                                                                      |
| `play(action)`                                        | Envoie le coup sans rien déplacer et lève `pending` ; sans partie, `game-over`                                                                                                                                                                                                                                                                         |
| `toggleAbility()`                                     | Le bouton de la fiche : arme ou désarme la capacité de la pièce sélectionnée (`aimAbility`)                                                                                                                                                                                                                                                            |
| `pick(coord)` / `inspect(coord)`                      | Un clic : sélectionne, désélectionne ou envoie le coup (`resolveClick`) ; un droit : la fiche                                                                                                                                                                                                                                                          |
| `advance(deltaMS)`                                    | Fait avancer l'animation du dernier coup                                                                                                                                                                                                                                                                                                               |
| `requestLeave()` / `confirmLeave()` / `cancelLeave()` | La fenêtre d'abandon : vraie pour une partie vivante, jamais pour un spectateur, une partie finie ni un abandon déjà envoyé. `confirmLeave()` envoie `resign` et garde la table jusqu'à la vue finale ; sans elle après `RESIGN_TIMEOUT_MS` (6 s), `finished()` demande l'écran de fin quand même. Un `resign` joué par `play()` arme la même échéance |
| `resigning`                                           | L'abandon est parti, la vue finale pas encore arrivée : `#leave-match` n'y fait plus rien, celui qui abandonne aboutit à l'écran de fin comme son adversaire                                                                                                                                                                                           |
| `ended` / `dismissEnd()`                              | La fin d'une partie **regardée** (`MatchEnd` : issue, camp, ami), présente dès qu'une vue porte une issue, jusqu'à ce que le spectateur l'écarte pour revoir le plateau ; un joueur passe, lui, par `MatchEffects.finished`                                                                                                                            |

Les gestionnaires du canal (`handlersFor`, interne) : `onSeated` construit l'`OnlineMatch` et
recentre la caméra, `onDeployment` garde l'annonce (le compte à rebours ne repart que si
`remainingMs` change), `onView` adopte la vue qui fait autorité — elle lève `pending`, efface la
sélection et lance l'animation ; porteuse d'une issue, elle ouvre la fin chez le
spectateur ou appelle `finished(matchId)` chez un joueur —, `onRejected` rend la main au joueur
avec un `MatchNotice`, ou garde le refus pour l'écran de déploiement, `onPlayers` et
`onOpponentPresence` gardent les cartes et l'absence adverse pour l'ATH, `onStatus` quitte
une partie que le serveur ne tient plus.

Le contrôleur ne touche ni le DOM ni le réseau : ses dépendances lui sont données (`MatchEffects`
— ouverture des canaux, écran courant, îlots, plateau, `leave()`), si bien que
`match-controller.test.ts` l'éprouve avec de faux canaux : un seul canal ouvert à la fois,
`close()` remet tout à zéro, l'échéance du spectateur, la fenêtre d'abandon, la fin de partie
(abandonneur gardé à table, `finished` chez le joueur, fenêtre chez le spectateur, écartée puis
rendue à la partie suivante), les réponses tardives. Il reçoit `leave()` en effet (`MatchEffects.leave`) : quitter touche aussi la file
et les défis, et c'est `main.ts` qui les tient ensemble.

---

## `app/debrief.ts` — l'écran de fin d'une partie jouée

À la clôture d'une partie jouée (`MatchEffects.finished`), ou en arrivant par son lien
`/debrief/:id` (que le Worker sert comme la page du jeu), `Debrief.open()` lit l'écran
(`GET /api/me/matches/:id/debrief`, sans cache) et ne le montre **qu'une fois lu** : l'adresse
devient son lien (`history.replaceState`, sans entrée d'historique), puis l'étape `debrief`.
Il rend `opened`, `refused` (fermé ou illisible, avec le message) ou `stale` (une fermeture ou
une autre partie l'a devancé ; une vue finale répétée ne le redemande pas).

`close()` le quitte, quel qu'en soit le chemin — menu, « Rejouer », défi accepté, déconnexion :
`POST /api/me/matches/:id/debrief/leave`, puis l'adresse revient à `/`. **Le serveur seul
décide de l'accès** : il ferme l'écran, lien compris (`410 DEBRIEF_CLOSED`), une fois que
les deux joueurs l'ont quitté ; un spectateur n'y a jamais accès et garde la fenêtre `end/`.
Fermer l'onglet ou recharger n'est pas un départ.

Ce qui n'est pas encore calculé par partie — temps de réflexion, faits d'armes — est montré
factice (`PLACEHOLDER`, `debrief/model.ts`) sous le ruban `WorkInProgress` de la charte.

---

## `main.ts` — la racine de composition

`main.ts` lance les lectures du premier écran (`whoAmI()`, liste d'amis, partie à reprendre),
crée les modules de `app/` et les relie par leurs effets. Il ne garde en propre que l'ouverture
de l'écran des équipes (`teamsOpen`) et les parcours qui traversent plusieurs modules :

| Fonction (interne à `main()`)  | Rôle                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `leave()`                      | Quitte l'écran de fin (`Debrief.close()`), referme la file (`Matchmaking.close()`), retire un défi en attente, `MatchController.close()`, puis rend la main au menu ; passée en effet à `MatchController`                                                                                                                                                                 |
| `sit()`                        | Quitte l'écran de fin, referme la file et oublie le défi, puis `MatchController.sit()`, qui referme **tout canal de partie déjà ouvert** avant d'ouvrir le sien                                                                                                                                                                                                           |
| `finished()`                   | `MatchEffects.finished` : ouvre l'écran de fin (`Debrief.open()`) et, une fois lu, referme la partie ; refusé, `leave()` et le message du refus                                                                                                                                                                                                                           |
| `arrive()`                     | À l'arrivée au menu connecté : par le lien `/debrief/:id`, ouvre l'écran de fin s'il est encore ouvert (sinon dit pourquoi) ; puis `resume()`                                                                                                                                                                                                                             |
| `sitAfterChallenge()`          | Un `matched` du canal social : `sit()`, sauf pendant sa propre partie (`ownMatchRunning`)                                                                                                                                                                                                                                                                                 |
| `resume()`                     | À l'arrivée au menu connecté, demande `/api/me/current-match` (`currentMatch()`, `profile/api.ts`) et rassoit le joueur à sa partie en cours : le jeton de siège ne vit que dans la page, et un rechargement le perd. Rien s'il attend déjà une partie ou en joue une (`idleOnMenu()`)                                                                                    |
| `leaveMatch()`                 | `#leave-match` : `requestLeave()` ouvre la fenêtre `leave/` pour une partie vivante, dont la confirmation (`confirmLeave()`) envoie `resign` puis attend la vue finale, qui ouvre l'écran de fin `debrief/` — aucun chemin ne ramène à un siège quitté, ni au menu : pendant l'attente (`resigning`), le bouton ne fait rien ; spectateur ou partie finie, `leave()` seul |
| `endScreen()`                  | Les propriétés de l'îlot `end/` (spectateur) : `MatchController.ended`, « Retour au menu » vers `leave()`, « Voir le plateau » vers `dismissEnd()`                                                                                                                                                                                                                        |
| `debriefScreen()`              | Les propriétés de l'îlot `debrief/` : la partie de `Debrief.matchId`, « Retour au menu » vers `leave()`, « Rejouer » vers `leave()` puis la file rapide                                                                                                                                                                                                                   |
| `openTeams()` / `closeTeams()` | L'écran des équipes préparées, depuis le menu                                                                                                                                                                                                                                                                                                                             |
| `rewriteTexts()`               | Après un changement de langue, réécrit le HTML statique, l'écran courant, l'identité et les îlots, ATH compris                                                                                                                                                                                                                                                            |

### `play()` et le passage de main différé

`play()` lit la pièce et la destination **avant** d'appliquer — ensuite la pièce n'est plus
à sa place de départ — puis :

- si la pièce change de case, démarre l'animation et diffère le compte rendu ;
- sinon (abandon), rafraîchit la ligne d'état immédiatement.

Le rafraîchissement est différé jusqu'à la fin de l'animation, dans la boucle d'images (`frame` de `mountBoard()`) : l'état du
tour ne doit pas annoncer un coup encore en cours de dessin.

**Il n'y a qu'un point de vue, celui du siège.** Le serveur n'envoie jamais la vue d'en
face — c'est tout l'objet du fog of war — donc aucun basculement de vue n'existe côté
client, et `input/controls.ts` n'a plus de raccourci pour cela.

`MatchController.play()` est aussi le seul endroit à interroger `match`, qui peut être absent : au
menu, il n'y a rien à jouer.

---

## `index.html` et `ui/ui.css`

Les écrans et la saisie sont **en HTML et non dessinés dans le canevas** : des champs natifs
donnent gratuitement le focus, la saisie, l'autocomplétion et l'accessibilité. L'écran de
compte est en Vue sur la charte ; les autres restent en DOM natif, habillés par
`ui/ui.css`, dont les règles génériques (`button`, `form`) sont circonscrites pour ne pas
atteindre les composants `occ-*`.

| Élément                          | Rôle                                                                                                                                                                                                                                                                                                                                                                                                                             |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `#app`                           | Hôte du canevas PixiJS — **masqué hors partie**                                                                                                                                                                                                                                                                                                                                                                                  |
| `#shell`                         | Conteneur des écrans, transparent aux clics                                                                                                                                                                                                                                                                                                                                                                                      |
| `#screen-boot`                   | L'amorce : la barre de chargement, visible dès le HTML (après 0,4 s) jusqu'à ce que le premier écran soit complet                                                                                                                                                                                                                                                                                                                |
| `#screen-auth` / `#account-root` | Compte : l'hôte de l'îlot Vue (`account/`)                                                                                                                                                                                                                                                                                                                                                                                       |
| `#impersonation`                 | Bandeau de session d'emprunt, au-dessus de tous les écrans — masqué hors usurpation                                                                                                                                                                                                                                                                                                                                              |
| `#account-corner`                | Pseudo et lien vers le profil, en haut à droite — montré au seul menu                                                                                                                                                                                                                                                                                                                                                            |
| `#screen-menu`                   | Trois sections séparées par un filet : **Jouer** (partie rapide, création, entrée par code — trois cartes `.primary` au même gabarit, la partie rapide seule au trait plein — puis la carte en retrait des équipes), **Amis**, et un pied de liens (`.menu-link` : back-office pour les administrateurs, déconnexion). Sous le titre, `#menu-identity` n'apparaît que si l'adresse n'est pas vérifiée, avec le renvoi du message |
| `#menu-friends`                  | Le panneau « Amis » : `#friends-challenges`, `#friends-list`, `#friends-empty` — masqué tant que la liste n'est pas lue                                                                                                                                                                                                                                                                                                          |
| `#screen-waiting`                | Le code du salon, sa copie, l'attente (adversaire, ami défié, partie d'un ami) et son annulation                                                                                                                                                                                                                                                                                                                                 |
| `#hud-root`                      | L'hôte de l'îlot ATH (`hud/`), montré avec le plateau                                                                                                                                                                                                                                                                                                                                                                            |

`applyPalette()` porte les variables de couleur, posées sur la racine du document. La règle
`[hidden] { display: none !important }` est nécessaire : les `display: flex` de la feuille
l'emporteraient sinon sur l'attribut, et un écran masqué resterait visible.

---

## `admin/` — le back-office

Une **page à part**, `apps/web/admin/index.html`, servie sous `/admin/`, **en Vue sur les
composants de `@occulis/ui`** (`docs/technical/ui.md`). Elle ne charge ni PixiJS ni le moteur
de jeu, et le jeu n'embarque rien d'elle. Elle n'a **ni classe ni feuille propres** : tout ce
qui manquait à une vue (`Toolbar`, `Versus`…) a été ajouté à la charte, pas à la page.

**La garde réelle est côté serveur.** `App` interroge `whoAmI()` (la ressource `identity`) et
n'affiche ni onglets ni vue à qui n'est pas connecté ou pas administrateur, mais ce n'est
qu'une politesse : chaque appel d'`api.ts`
est revérifié par `handleAdmin()` ou par le greffon Better Auth (`docs/technical/server.md`,
« `admin/` »). Pendant une usurpation, la page n'affiche que le bouton de retour.

**Le routage tient dans le fragment** (`#/users/<id>`, `#/matches?status=ongoing`…) : la page
reste un seul fichier statique, et une fiche se partage par son lien. `parseRoute()` et
`routeHash()` (`model.ts`) sont inverses l'un de l'autre, ce que les tests vérifient ;
`useHashRoute(parseRoute, resourcesOf, screenOf)` suit `hashchange` : l'onglet change au clic,
et un écran pas encore arrivé montre son squelette (`skeletonOf()`). `AdminGate.vue` rend la vue sous
une clé égale à son écran (`screenOf()`) : l'écran suivant remplace le précédent d'un bloc,
mais une recherche ou une page de table garde l'écran monté, son champ et son focus.

**Les données passent par les ressources de `resources.ts`, `useLoad()` et `<Ready>`**
(`load/`, voir « Chargement et premier rendu ») : tout ce qu'une route lit est préchargé
ensemble, la page paraît ou change d'écran une fois tout arrivé, une vue déjà vue revient
aussitôt depuis le cache, et `reload()` relit depuis le serveur après chaque geste, pour que
l'écran montre ce que la base contient et non ce qu'on vient d'envoyer.

| Route                                                                              | Vue (`views/`)             | Contenu                                                                                                                                                                               |
| ---------------------------------------------------------------------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `#/`                                                                               | `Overview`                 | Les huit compteurs de `/api/admin/stats`, les dernières parties, les derniers inscrits                                                                                                |
| `#/users?q=&offset=`                                                               | `UserList`                 | Recherche (par adresse si la saisie contient `@`, par pseudo sinon), table paginée avec les **actions rapides** de chaque compte, création en fenêtre modale                          |
| `#/users/<id>`                                                                     | `UserDetail`               | `Hero` (insigne, pastilles, actions rapides), bandeau de suspension ; en deux colonnes : profil de jeu et dernières parties, puis édition (pseudo, adresse, mot de passe) et sessions |
| `#/players/<id>`                                                                   | `PlayerDetail`             | Profil de jeu — y compris ceux **sans compte**, laissés par un compte supprimé — et tout son historique                                                                               |
| `#/matches?status=&offset=`                                                        | `MatchList`                | Toutes, en cours ou terminées (`Segmented` en liens), paginées                                                                                                                        |
| `#/matches/<id>`                                                                   | `MatchDetail`              | `Versus`, `FactStrip` ; la liste des coups, et sous elle **le plateau rejoué**                                                                                                        |
| `#/design`, `#/design/components/<Nom>`, `#/design/motion`, `#/design/conventions` | `DesignSystem` (`design/`) | **Le design system** : fondations, composants, animations, conventions — voir plus bas                                                                                                |

**Les actions rapides** (`QuickActions`, `actions/`) sont une rangée d'`IconButton`, la même
dans la liste et sur la fiche : vérification de l'adresse, rôle, suspension ou levée,
usurpation, fermeture des sessions, suppression. `quickActions()` (`model.ts`, pur et testé)
dit lesquelles sont fermées et pourquoi — `disabledReason` met la raison dans l'infobulle. Sont
fermés : se suspendre, se supprimer, s'usurper ou se retirer soi-même le rôle (le seul moyen de
s'enfermer dehors), usurper un administrateur ou un compte suspendu. Les gestes lourds passent
par un `Dialog` : suspension (durées en `ChipGroup`, `banDuration()` refuse une valeur
illisible plutôt que de la lire comme définitive), suppression (le pseudo est à retaper),
usurpation, nomination, création d'un compte. Un `Dialog` ne se ferme que si le serveur a
accepté ; sur un refus il reste ouvert et le message s'affiche. `useAct()` annonce chaque
résultat par `useToast()` et relit la vue ; `useGo()` change de route en gardant le message.

**Le pseudo se change par `/api/admin/players/:id/handle`**, jamais par `update-user` : le
serveur refuse ce dernier, qui n'écrirait qu'une des deux tables portant le pseudo.

**L'usurpation** ouvre une session au nom du joueur et renvoie sur le jeu (`/`), où le bandeau
`#impersonation` permet de revenir.

### Le rejeu d'une partie

`MatchReplay` (`parts/MatchReplay.vue`) montre la `MoveList` — numéro, camp, coup noté `Sb3-c4`
(`replay/notation.ts`, implementation-notes 38) et expliqué en infobulle au survol, chaque ligne
dans la couleur du camp, comme l'historique de la maquette de partie — et sous elle une
`Toolbar` (lecture, libellé de l'image, point de vue, rotation) puis le plateau. **Survoler** un
coup montre la position qui le suit ; **cliquer** l'épingle, et le plateau y revient quand la
souris quitte la liste. Les flèches du clavier parcourent la partie (et `Début` / `Fin` dans le
replay du profil), sauf dans un champ de saisie ; la lecture la déroule. Le
point de vue **tout / vue de A / vue de B** estompe les cases hors de la ligne de vue du camp
choisi et passe en fantôme (`PIECES.alphaGhost`) les pièces adverses qu'il ne voyait pas.

`ReplayBoard` enveloppe le canevas impératif de `replay-canvas.ts` : Vue ne lui transmet que
l'image, le point de vue et le nombre de quarts de tour ; le dessin et ses animations restent
hors du cycle de rendu, et `destroy()` cesse d'observer le canevas au démontage. Le plateau est
dessiné en **Canvas 2D**, pas en PixiJS, mais avec la géométrie du jeu à l'identique —
`@occulis/board/iso` pour la projection et l'ordre du peintre (relief et pièces dans une seule
liste), `view/camera.ts` pour le quart de tour amorti, `view/animation.ts` pour le glissement
des pièces, `theme.ts` pour les métriques et les couleurs — et la carte vient du serveur
(`board` du détail de la partie, les cases qu'elle a figées à sa création). Le dernier coup est marqué : départ en pointillé, trajet dans la
couleur du camp, arrivée dans la teinte de la sélection.

**Les pièges** sont dessinés à chaque image (`traps` de `AdminFrame`), au sol dans l'ordre du
peintre — sous la pièce qui s'y tient — et en fantôme quand le camp regardé ne les connaissait
pas. `trapEventsBetween()` (`replay.ts`) lit entre deux images la pose d'un piège et la pièce qui
s'y est arrêtée : celle-ci a disparu de l'image d'après, et c'est le log (`ReplayBoard` le reçoit
avec les images) qui dit où elle allait. En avançant jusqu'à un tel coup, le rejeu l'anime comme
la partie — sceau qui tombe, ou pièce qui marche jusqu'au piège, mâchoires qui se referment,
dissolution (`replay/trap-paint.ts`, mêmes courbes que `view/effects.ts` et même géométrie que
`view/trap-shapes.ts`, partagée avec `render/pixi/trap-fx.ts`). Figée (survol en arrière,
mouvements réduits), l'image garde la case de la pose éclairée, ou la case du piège rougie,
mâchoires fermées. L'historique les note `Tf3^g3` (piège posé) et `Pe4-f3^` (pièce prise au piège). `fitScale()` (`replay.ts`) calcule une
échelle qui tient **aux quatre quarts de tour**, pour que le plateau ne change pas de taille en
tournant. Les positions viennent du serveur (`frames`) : le client ne rejoue rien, il n'a pas
les rulesets versionnés.

### Le design system

Un onglet du back-office, **réservé aux administrateurs comme le reste** (`AdminGate.vue`) : la charte
montrée par ses propres sources, avec des retouches à chaud. Il **ne lit pas le projet Claude
Design** mais ce dont la synchronisation le tire — `.design-sync/previews/` (les aperçus),
`.design-sync/docs/` (la catégorie de chaque composant), `.design-sync/conventions.md`,
`packages/ui/src/components/` (commentaires et contrats) — plus la section 8.1 du design doc, les
deux feuilles (`ui/ui.css`, `packages/ui/src/styles.css`) et la table `MOTION_FX` de
`theme.ts`. La page montre donc ce qui est construit, au commit près, sans re-synchronisation.

**Un aperçu est un composant monofichier**, `.design-sync/previews/<Composant>/<Aperçu>.vue` ;
l'ordre des aperçus d'un composant est celui de la ligne `stories:` de sa fiche
(`.design-sync/docs/<Composant>.md`, `orderStories()`), à défaut l'ordre alphabétique. Un
composant d'appoint qu'un aperçu importe vit dans un sous-dossier (`ToastProvider/parts/`) : il
n'est pas pris pour un aperçu.

**Chargement.** `sources.ts` rassemble ces fichiers au build : les aperçus sont **montés**
(`import.meta.glob`, `eager`) et lus en texte (`?raw`), si bien que le code affiché est celui
qui rend l'aperçu d'à côté. Le tout forme un morceau à part, `DesignSystem` : la ressource
`designSystem` (`resources.ts`) l'importe, et `resourcesOf()` la précharge avec l'identité —
l'onglet paraît d'un seul tenant, comme les autres, et le reste du back-office ne télécharge
pas les aperçus. Les copies d'iCloud (`Variants 2.vue`) sont écartées (`isCopy()`).

**Les aperçus vivent hors de tout paquet** : `vite.config.ts` résout pour eux `@occulis/ui`
(`alias`) et Vue (`dedupe`) depuis l'application — une seconde copie de Vue casserait
l'injection entre la charte et ses aperçus — et `tsconfig.json` les vérifie avec le client
(`paths`). Un aperçu doit donc se rendre seul, sous `UiRoot` et
`ToastProvider` — c'est déjà la règle de la synchronisation.

| Page        | Contenu                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fondations  | La palette du thème montré, **chaque couleur modifiable** (`Swatch` avec `onChange`) ; l'os par alpha ; la typographie ; les écarts ; les durées de la charte sur un point qui traverse sa piste ; toutes les propriétés CSS, recalculées par `paletteVariables()`                                                                                                                                                                                                                                                                        |
| Composants  | Navigation par catégorie (`NavList`) ; pour le composant choisi, son commentaire et son fichier, chacun de ses aperçus dans un `Stage` avec son code, et son contrat — propriétés, modèle, événements, emplacements — lu dans les macros du composant (`componentDoc()`). Un aperçu qui lève est remplacé par son message (`ContainedPreview.vue`, `onErrorCaptured`). Une fenêtre modale ne se monte qu'à la demande, et Échap ou un clic sur son voile la démonte (`OverlayHost.vue`) : son événement `close` d'aperçu n'est pas écouté |
| Animations  | L'ouverture des fenêtres (centre, souris, message, modale) ; **le voile tramé**, rejoué avec sa vraie feuille (`ui/veil.css`) et montré verrouillé ; l'entrée d'un bloc ; le compte à rebours et l'annonce de l'adversaire ; les durées du plateau (`fieldNotes()` sur `MOTION_FX`) et ses courbes (`view/easing.ts`, tracées avec un point qui les parcourt) ; les animations CSS déclarées par les deux feuilles (`cssAnimations()`)                                                                                                    |
| Conventions | `conventions.md` — **le brand book du projet « Occulis UI »** (matières, thèmes, typographie, forme, mouvement, composition ; son miroir dans Claude Design est le `README.md` du projet, à garder identique) — et la section 8.1 du design doc, rendus par `markdownBlocks()` — le sous-ensemble de Markdown que ces fichiers emploient                                                                                                                                                                                                  |

**Le lien vers le labo.** Sous l'introduction, une note renvoie à `/lab/` quand la page existe
(`LAB_ONLINE` : `pnpm dev` ou `--mode mockups`, donc recette et branches, jamais production) ; le
labo renvoie en retour à `/admin/#/design`. Le design system dit ce qui est décidé, le labo ce qui
est encore proposé.

**Les retouches** (`DesignSystem`, partagées par `useTweaks()`) ne s'écrivent nulle part : le
thème montré (changé sous le voile tramé, comme dans le jeu) et la palette retouchée sont posés
sur `<html>` — `data-theme` et les propriétés de `paletteVariables()` en style en ligne — puis
rendus tels qu'ils étaient en quittant la section. « Copier pour tokens.ts » met dans le
presse-papiers l'entrée de `THEMES` correspondante (`paletteSource()`), à coller à la main :
`tokens.ts` reste la seule source des couleurs. La **vitesse** ralentit toutes les animations
CSS de la page (`playbackRate`, posé sur celles qui tournent et sur chacune qui démarre) ;
`revealWindow` (`speed`), le compte à rebours et les courbes la lisent eux-mêmes.

## `vite.config.ts` — le service des maquettes

**Trois pages d'entrée** (`PAGES`, `build.rollupOptions.input`) : `index.html`, le jeu,
`admin/index.html`, le back-office, et `profile/index.html`, le profil. `pnpm dev` sert les
deux dernières sous `/admin/` et `/profile/` sans configuration de plus, et son repli SPA
sert le jeu sur les URL de parcours de compte.

Les maquettes d'écrans de [`docs/mockups/`](../mockups/README.md) sont exposées sous
`/mockups`. Elles restent de la documentation : le client ne les importe jamais, et elles
ne doivent jamais partir en production.

Un troisième greffon, `occulis-critical-paint`, sert toutes les pages et tous les modes : il
place le bloc de `criticalHead()` en tête de chaque `<head>` (voir « Chargement et premier
rendu »). Il l'importe **par chemin relatif** (`../../packages/ui/src/critical.js`) et non par
`@occulis/ui/critical` : Vite laisse les imports nus de sa configuration à Node, qui ne lit pas
le TypeScript du paquet, alors qu'un chemin relatif est empaqueté avec elle.

Les deux greffons des maquettes sont volontairement disjoints, parce que les deux chemins n'ont
pas les mêmes contraintes :

| Greffon                 | `apply` | Ce qu'il fait                                                                      |
| ----------------------- | ------- | ---------------------------------------------------------------------------------- |
| `occulis-mockups-serve` | `serve` | Middleware sur `/mockups` qui lit les fichiers **dans `docs/`**, sans rien copier  |
| `occulis-mockups-embed` | `build` | Copie `docs/mockups/` vers `dist/mockups/` — **uniquement sous le mode `mockups`** |

`pnpm dev` sert donc les maquettes depuis la source : les modifier se voit au rafraîchissement,
sans build. Le serveur local wrangler, lui, ne sait servir que `apps/web/dist` (binding
`ASSETS`) : il faut donc `pnpm --filter @occulis/web build:local`, qui pose `--mode mockups`.

Trois points qui se sont révélés à l'usage et qu'il ne faut pas défaire :

- **Le middleware est posé dans le corps de `configureServer`**, pas dans la fonction qu'il
  retourne. Dans la fonction de retour il passerait _après_ les middlewares internes de Vite,
  et le repli SPA capterait `/mockups/` avant lui.
- **`resolveWithin()` vérifie que le chemin résolu ne sort pas du dossier.** Sans ce contrôle,
  `/mockups/../../../etc/passwd` servirait n'importe quel fichier du poste. Les deux formes,
  brute et pourcent-encodée, sont refusées et repassent la main à Vite.
- **Le mode ne peut pas s'appeler `local`** : Vite rejette ce nom, en collision avec le suffixe
  des fichiers `.env.local`. Il ne s'appelle pas non plus `development`, qui basculerait
  `NODE_ENV` et produirait un bundle différent de celui qui est déployé — or le serveur local
  sert précisément à tester celui-là. Sous `--mode mockups`, le bundle est identique au bundle
  de production, au dossier `mockups/` et à la page du labo près. C'est aussi ce que la CI
  construit pour tout environnement hébergé autre que la production (recette, branches),
  d'où `/lab/` et `/mockups/` sur `occulis-staging.0kl.fr` — voir `infra.md`, « `deploy` ».

**Le labo de la refonte graphique** (`lab/index.html`, `LAB_PAGE`) suit la même règle que les
maquettes : `pnpm dev` le sert sous `/lab/` (Vite sert toute page HTML de sa racine), le build
ne l'ajoute à ses entrées que sous `--mode mockups`. Le greffon `occulis-lab-redirect`
(`serve`) renvoie `/lab` vers `/lab/` : sans la barre finale, le repli SPA servirait la page du
jeu, noire sans serveur derrière. La page ne fait que monter
`packages/ui/previews/main.ts` (`lab/main.ts`) ; le client ne l'importe jamais. Elle **appelle**
`mountLab()` au lieu d'importer le module pour son effet : `@occulis/ui` se déclare sans effet
de bord hors CSS (`sideEffects`), et Rollup élaguait l'import — la page construite, servie par
wrangler, restait noire quand `pnpm dev`, qui n'élague rien, l'affichait. Voir
`ui.md`, « Le labo de la refonte ».

Sous wrangler, Cloudflare applique son `html_handling` par défaut : `/mockups` redirige en 307
vers `/mockups/`, et `/mockups/partie.html` vers `/mockups/partie`. Les liens relatifs des
maquettes continuent de résoudre, la redirection étant transparente pour le navigateur.

---

## Invariants à ne pas casser

1. **Rien n'est pivoté au niveau du rendu.** Faire tourner un `Container` PixiJS
   produirait des traits crénelés et casserait la cohérence du dessin procédural.
2. **`tileQuad()` projette les quatre coins.** Revenir à un losange à décalages fixes
   ferait réapparaître la déchirure du pavage hors des multiples de 90°.
3. **L'ordre de `CORNERS` et `EDGE_NEIGHBOURS` fait contrat.**
4. **Terrain et pièces sont triés ensemble**, dans une seule liste et une seule couche.
   Les séparer réintroduit les pièces dessinées par-dessus les murs et rend l'animation
   impossible à ordonner correctement.
5. **`scale` reste dans la projection**, jamais dans `root.scale`.
6. **`theme.ts` reste le seul détenteur des couleurs**, CSS compris — via `palette.ts`.
7. **La vue rendue doit rester stable** entre deux actions : `Scene.render()` ne redessine
   que si elle a changé d'identité de référence.
8. **L'animation n'est jamais une source de vérité.** L'état est appliqué immédiatement ;
   l'interrompre ou la sauter doit rester sans conséquence sur la partie.
9. **Le compte rendu du tour attend la fin de l'animation.**
10. **La sélection filtre la liste du serveur, elle ne redéduit rien.** Recalculer la légalité
    dans l'interface la ferait diverger de `applyAction()`.
11. **Rien de ce qui est hors LOS ne doit apparaître dans l'interface.**
12. **`view/` et `game/` restent purs**, ainsi que `net/session.ts`, `ui/flow.ts`,
    `ui/messages.ts`, `ui/piece-info-model.ts` et `hud/model.ts`. Y importer PixiJS ou le DOM rendrait leurs tests
    impossibles sans navigateur.
13. **L'hypothèse locale ne doit jamais escamoter un coup légal.** Elle peut en proposer
    trop — le serveur refuse — jamais trop peu.
14. **`OnlineMatch.receive()` fait autorité.** Toute autre écriture de l'état en ligne
    serait une seconde source de vérité, en contradiction avec le serveur autoritaire.
15. **Aucune partie ne se joue sans le serveur.** Réintroduire une partie locale rendrait
    le fog contournable — le client aurait la position entière — et contredirait le pilier
    « pas de local multiplayer » (`docs/design.md` section 2).
16. **Les maquettes ne partent jamais en production.** `pnpm build` tourne en mode
    `production` et ne copie rien ; seul le mode `mockups` embarque `docs/mockups/`. Les
    servir inconditionnellement mettrait la documentation de conception dans le site
    déployé, et demain dans le binaire Electron distribué.
17. **Le back-office et le profil ne décident d'aucun accès.** Masquer un bouton n'est pas une garde :
    toute permission se vérifie côté serveur, et la page se contente d'afficher ce que les
    routes d'administration acceptent de lui rendre.
18. **Le back-office, le profil et l'îlot de compte n'ont ni classe ni couleur propres.**
    Ce qui manque à une vue s'ajoute à `@occulis/ui`, pour que la charte synchronisée vers
    Claude Design reste celle du produit.
19. **Un parcours de compte = un formulaire = une URL.** Fusionner deux parcours dans un
    formulaire, ou retirer un `autocomplete`, rend l'écran illisible aux gestionnaires de
    mots de passe.
20. **Le jeton de réinitialisation est retiré de l'URL dès sa lecture.**

## Tests

339 tests, sous Node, sans navigateur : `pnpm test` (ou `pnpm --filter @occulis/web test`).

| Fichier                                     | Ce qui est verrouillé                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web/src/view/iso.test.ts`             | Pavage jointif à angle quelconque, hauteur sans déformation, falaises émises seulement sur rupture, ordre du peintre, chemin court d'angle, aimantation                                                                                                                                                                                                                                                                                              |
| `apps/web/src/view/camera.test.ts`          | Le point sous le curseur reste immobile au zoom, bornes d'échelle, convergence exacte de l'aimantation                                                                                                                                                                                                                                                                                                                                               |
| `apps/web/src/view/picking.test.ts`         | Chaque case retrouvée depuis son centre à plusieurs angles et échelles, priorité au relief au premier plan, désignation par la falaise                                                                                                                                                                                                                                                                                                               |
| `apps/web/src/view/animation.test.ts`       | Hauteurs relevées au départ, durée croissante mais bornée, interpolation conjointe position/hauteur, progression monotone, terminaison                                                                                                                                                                                                                                                                                                               |
| `apps/web/src/ui/veil.test.ts`              | **Le voile tramé inchangé** : règle `.theme-veil` et keyframes de `veil.css` identiques à la copie figée, durées de 520 et 200 ms                                                                                                                                                                                                                                                                                                                    |
| `apps/web/src/ui/flow.test.ts`              | Départ sur le formulaire, menu ouvert à la connexion, retour au formulaire à la déconnexion **même en partie**, identité reconfirmée sans effet, code affiché dans l'attente, `hosting` en retard ignoré, **fenêtre d'acceptation ouverte depuis la seule attente rapide**, retour en attente ou au menu à sa chute, déploiement avant la partie et jamais après, équipes depuis le menu, attente d'un ami défié nommée, entrée en spectateur        |
| `apps/web/src/social/model.test.ts`         | Présence allumée et éteinte, inconnu ignoré, **non-lus comptés pour les messages reçus seulement**, relecture demandée sur un changement de relation, un défi reçu par ami et retiré à l'annulation, défi envoyé oublié au refus, **défis d'un ancien ami écartés à la relecture**, libellé de présence, traduction des refus, **relation à un joueur lue dans la liste**                                                                            |
| `apps/web/src/game/selection.test.ts`       | **Toute destination affichée est applicable par `core`**, exclusion des cases occupées, frappe sur place, machine à états complète de `resolveClick`                                                                                                                                                                                                                                                                                                 |
| `apps/web/src/hud/model.test.ts`            | Plaques, tour (« À vous », échec, coup envoyé, partie finie), fiche et portée, **journal tel que vu** (« ? », « coup hors de vue », perte), compteur de nulle **seulement près du seuil**                                                                                                                                                                                                                                                            |
| `apps/web/src/game/hypothesis.test.ts`      | L'hypothèse ne contient que le visible et reporte la fin de partie annoncée par la vue                                                                                                                                                                                                                                                                                                                                                               |
| `apps/web/src/game/online-match.test.ts`    | **`play()` n'écrit rien** — ni position, ni trait —, n'envoie pas un coup refusé localement, laisse rejouer après un refus, et n'avance qu'à réception de la vue                                                                                                                                                                                                                                                                                     |
| `apps/web/src/game/movement-diff.test.ts`   | Le déplacement lu entre deux vues, y compris celui de l'adversaire ; une pièce qui entre ou sort de la LOS n'est pas animée                                                                                                                                                                                                                                                                                                                          |
| `apps/web/src/net/session.test.ts`          | Enchaînement file → siège → vues, code de salon retenu, code refusé sans siège, reconstruction du `Set` de cases visibles, refus retenu puis effacé, message hors partie ignoré, **déploiement annoncé puis verrous suivis, effacé à la première vue**, proposition ouverte, acceptations suivies, chute rapportée, compteur de spectateurs, spectateur assis sur le camp suivi sans jeton                                                           |
| `apps/web/src/net/backoff.test.ts`          | Croissance exponentielle, plafond, robustesse à une tentative absurde                                                                                                                                                                                                                                                                                                                                                                                |
| `apps/web/src/admin/model.test.ts`          | Routes du back-office lues et réécrites à l'identique, pages du design system et repli sur ses fondations, fiche rangée sous sa liste, résultat nommé par le siège, coups, dates ISO et millisecondes, pagination, **durée de suspension illisible refusée plutôt que lue comme définitive**, actions rapides fermées sur soi-même, sur un administrateur et sur un compte suspendu, initiales, taux de victoire, résumé du navigateur d'une session |
| `apps/web/src/admin/design/catalog.test.ts` | Copies d'iCloud écartées, catégorie lue dans l'en-tête, exemples découpés par export, commentaire et props d'un composant (interface, type en ligne, **`forwardRef`**), constantes non composants ignorées, animations CSS avec leur commentaire mais sans titre de section ni règle qui les éteint, notes d'une table groupées sous leur commentaire, section du design doc isolée, Markdown découpé en titres, paragraphes, listes et code         |
| `apps/web/src/admin/design/tweaks.test.ts`  | Couleurs énumérées dans l'ordre de la palette, remplacement sans toucher l'original, aller-retour du format du sélecteur, **palette écrite comme une entrée de `THEMES`**                                                                                                                                                                                                                                                                            |
| `apps/web/src/replay/replay.test.ts`        | Pièce déplacée retrouvée entre deux images et elle seule, coup écrit comme l'historique de la maquette, libellé d'image avec camp et joueur, navigation bornée, **plateau centré et contenu dans son cadre aux quatre quarts de tour**                                                                                                                                                                                                               |
| `apps/web/src/net/auth.test.ts`             | Traduction sur le code et non sur la phrase, compte suspendu, **refus indiscernables laissés indiscernables**, limitation de débit annoncée sur le statut et distinguée du délai de pseudo, retours de Google et des liens expirés, mot de passe ayant fuité                                                                                                                                                                                         |
| `apps/web/src/account/model.test.ts`        | Parcours ↔ URL dans les deux sens, connexion par défaut, jeton lu, **jeton et erreurs retirés de l'URL**, adresse confirmée, compte supprimé, lien expiré du bon type, refus de liaison Google expliqué, **refus rattaché au bon champ, jamais pour des identifiants faux**, indication de longueur, **anciens noms de paramètres encore reconnus**                                                                                                  |
| `apps/web/src/team-builder/model.test.ts`   | Emplacements de la composition, pose dans la zone seulement, **reprise puis échange de deux pièces**, type changé dans son rôle seulement, brouillon rempli depuis une équipe et rendu à l'identique, **verdict de la règle de `core`**, remplissage, retrait                                                                                                                                                                                        |
| `apps/web/src/prepare/model.test.ts`        | Décompte sur l'horloge du client, **envoi automatique d'un seul brouillon valide juste avant l'échéance**, preset par défaut transposé au camp tenu, repli sur l'équipe de la carte                                                                                                                                                                                                                                                                  |
| `apps/web/src/profile/model.test.ts`        | Routes du profil dans les deux sens (amis, fiche, replay d'un ami, messages compris), onglet de chaque vue, **identifiant d'ami suspect ramené à la liste**, ancre de sécurité, **identifiant de partie suspect refusé**, messages d'arrivée, délai de pseudo, **dernière méthode de connexion non retirable**, résultat de son point de vue, **ligne de vue de son seul camp prêtée au plateau**, ancienneté d'une session                          |

## Non implémenté

- **Aucun signal de déconnexion de l'adversaire** : rien ne distingue à l'écran un
  adversaire qui réfléchit d'un adversaire parti.
- **Aucun marquage des montées.** `MoveOption.kind` distingue `walk` de `climb` — grimper
  consomme le tour entier — et `STATE.climb` est déjà un token, mais `selectionFor()`
  filtre `legalActions()`, qui ne porte pas cette distinction. La légende de l'ATH ne
  parle donc pas de montée.
- **Aucune animation de prise** : la pièce prise disparaît de la vue suivante sans effet
  propre. La case de prise est cernée, l'échec annoncé dans l'ATH, mais le roi en
  échec n'est pas encore marqué sur le plateau.
- **Aucune reprise de partie depuis le menu.** Quitter une partie referme le canal ; rien
  ne propose d'y revenir, alors que le Durable Object la tient toujours.
- **Aucun partage du code autrement qu'à la main** : ni lien joignable, ni invitation.
