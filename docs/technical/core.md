# La logique de jeu — `packages/core`

Les règles du jeu, en TypeScript pur. **Aucune dépendance de rendu, aucune dépendance
réseau.** C'est le seul paquet consommé à la fois par le client et par le serveur, et il
l'est sous forme de **code source** : `packages/core/package.json` déclare
`"main": "./src/index.ts"`. Client et serveur issus du même commit exécutent donc
exactement les mêmes règles.

## Deux invariants fondateurs

**1. Déterminisme strict**, énoncé dans [docs/architecture.md](../architecture.md#invariants). Le serveur s'en sert pour rejouer le log
(`MatchDO.load()`, `apps/server/src/match-do.ts`).

**2. Immuabilité.** `Board`, `GameState`, `PlayerKnowledge` et `PlayerView` ne sont jamais
mutés : `applyAction()` et `observe()` renvoient de nouvelles valeurs. Le client s'appuie
directement sur cette propriété — `Scene.render()` (`apps/web/src/render/pixi/scene.ts`) détecte les
changements par **identité de référence**.

Les erreurs sont retournées via `Result<T, E>` (`packages/core/src/result.ts`), **jamais
levées** — sauf pour les erreurs de programmation (identifiant de pièce dupliqué, type de
pièce inconnu), qui lèvent.

## Carte des modules

```
coord.ts ──► board.ts ──► los.ts ──────┐
   │            │                      │
   │            └──► movement.ts ──┐   │
   ▼                               ▼   ▼
pieces/profiles.ts ──────────► pieces/piece-type.ts ◄── pieces/roster/{commander,bishop,rook,trapper,pawn,scout}.ts
                                   │        ▲
pieces/piece.ts ──────────────► state.ts    └── pieces/configurable-piece-type.ts
pieces/ruleset.ts                  │
                                   ├──► endgame.ts ──► actions.ts
                                   └──► fog.ts
pieces/ruleset.ts ──► team.ts ──► scenarios/  (zones et équipes par défaut)
                        └──────► rulesets/   (registre des versions)
```

`los.ts` et `movement.ts` ne connaissent que la géométrie et les profils chiffrés
(`pieces/profiles.ts`), jamais la hiérarchie de classes qui les déclare — c'est ce qui
évite un graphe de dépendances circulaire.

| Fichier                                               | Rôle                                                                                                                             |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `packages/core/src/coord.ts`                          | Coordonnées, clés de hachage, adjacence, distances                                                                               |
| `packages/core/src/board.ts`                          | `Tile` et `Board` immuable                                                                                                       |
| `packages/core/src/pieces/piece.ts`                   | `Piece` : l'enregistrement de données d'une pièce en jeu                                                                         |
| `packages/core/src/pieces/profiles.ts`                | `MovementProfile`, `VisionProfile` : les caractéristiques chiffrées                                                              |
| `packages/core/src/pieces/piece-type.ts`              | `PieceType` : la classe abstraite, et elle seule                                                                                 |
| `packages/core/src/pieces/configurable-piece-type.ts` | `ConfigurablePieceType` : un type décrit par des données                                                                         |
| `packages/core/src/pieces/ruleset.ts`                 | `Ruleset` : table `kind` → `PieceType` d'une partie                                                                              |
| `packages/core/src/pieces/roster/scout.ts`            | `Scout` — **provisoire**                                                                                                         |
| `packages/core/src/pieces/roster/commander.ts`        | `Commander` — **provisoire**                                                                                                     |
| `packages/core/src/pieces/roster/pawn.ts`             | `Pawn` — **provisoire**                                                                                                          |
| `packages/core/src/pieces/roster/legacy.ts`           | Les chiffres d'avant `provisional-3`, figés en données pour les anciennes parties                                                |
| `packages/core/src/pieces/roster/index.ts`            | Assemble le roster : `provisionalRuleset()`, `provisionalRulesetV2()`, `V1()`, `V0()`, `PROVISIONAL_TEAM`(`_V1`)                 |
| `packages/core/src/team.ts`                           | Le déploiement : `TeamEntry`, `Deployment`, `validateTeam()`, `deployTeams()`, `translateTeam()`, `teamForSide()`, `parseTeam()` |
| `packages/core/src/rulesets/index.ts`                 | Le registre des rulesets par version : `rulesetFor()`, `CURRENT_RULESET_VERSION`                                                 |
| `packages/core/src/los.ts`                            | Raycast et ligne de vue — **géométrie seule**                                                                                    |
| `packages/core/src/movement.ts`                       | Cases atteignables, prise à l'arrivée comprise                                                                                   |
| `packages/core/src/state.ts`                          | État de partie et accesseurs                                                                                                     |
| `packages/core/src/endgame.ts`                        | Échec, mat, pat, nulles anti-blocage, projection d'un coup                                                                       |
| `packages/core/src/actions.ts`                        | Coups légaux, validation, application                                                                                            |
| `packages/core/src/fog.ts`                            | Mémoire du joueur et vue transmissible                                                                                           |
| `packages/core/src/journal.ts`                        | `JournalEntry`, `journalEntryFor()` : un coup tel qu'un joueur l'a vu                                                            |
| `packages/core/src/result.ts`                         | `Result<T, E>`                                                                                                                   |
| `packages/core/src/testing.ts`                        | Fabriques de scénarios — **tests uniquement, non exporté** par `index.ts`                                                        |

**Une classe concrète par fichier**, toutes dans `roster/`.
`packages/core/src/pieces/index.ts` réexporte le dossier ; `index.ts` réexporte tout sauf
`testing.ts`.

---

## `coord.ts` — coordonnées et grille

```ts
interface Coord {
  x: number;
  y: number;
}
type CoordKey = string; // format `${x},${y}`
type Adjacency = "orthogonal" | "octile";
```

| Fonction              | Rôle                                                                           |
| --------------------- | ------------------------------------------------------------------------------ |
| `coordKey()`          | `Coord` → clé, pour indexer `Map`/`Set` sans allouer d'objets                  |
| `parseCoordKey()`     | L'inverse                                                                      |
| `coordEquals()`       | Égalité de coordonnées                                                         |
| `steps()`             | Les 4 ou 8 déplacements élémentaires d'une topologie                           |
| `neighbors()`         | Voisins d'une case                                                             |
| `areAdjacent()`       | Adjacence selon la topologie ; **une case n'est jamais adjacente à elle-même** |
| `chebyshevDistance()` | `max(                                                                          | dx  | ,   | dy  | )` — sert à la portée de vision |
| `manhattanDistance()` | `                                                                              | dx  | +   | dy  | `                               |

La topologie **n'est pas une constante globale** : elle est portée par
`MovementProfile.adjacency`, donc déclarée type de pièce par type de pièce.
`docs/design.md` ne l'ayant pas tranchée, ce choix laisse le futur roster décider au cas
par cas.

---

## `board.ts` — le plateau

```ts
interface Tile {
  coord: Coord;
  height: number; // 0 = niveau sol
  passable: boolean;
}
```

Deux décisions structurantes (`docs/design.md` section 5.1) :

- **Un mur est une case haute, pas un drapeau.** C'est la hauteur seule qui bloque la
  ligne de vue. Il n'existe aucun booléen « bloque la vue ».
- **`passable` est orthogonal à la hauteur.** Un gouffre est infranchissable sans occulter
  quoi que ce soit — `passable` n'intervient **jamais** dans le calcul de LOS.
- **Une case absente est hors-carte** : ni franchissable, ni occultante. C'est un vide,
  pas un obstacle.

| Méthode                | Rôle                                                                          |
| ---------------------- | ----------------------------------------------------------------------------- |
| `Board` (constructeur) | Construit depuis des `TileSpec` ; `height` défaut 0, `passable` défaut `true` |
| `tileCount`            | Nombre de cases                                                               |
| `getTile()`            | La case, ou `undefined` hors-carte                                            |
| `contains()`           | La case existe-t-elle                                                         |
| `heightAt()`           | Hauteur, ou `undefined` hors-carte                                            |
| `isPassable()`         | `false` hors-carte                                                            |
| `allTiles()`           | Itère les cases, **en ordre d'insertion** — jamais trié                       |
| `Board.flat()`         | Plateau rectangulaire de hauteur uniforme                                     |
| `Board.fromAscii()`    | Plateau depuis une carte texte                                                |

`Board` **n'expose aucune borne** (largeur, hauteur, rectangle englobant) : seulement
`tileCount`. Un appelant qui a besoin des extrémités doit balayer `allTiles()` — c'est ce
que fait `pivotOf()` (`apps/web/src/view/camera.ts`).

### `Board.fromAscii()`

Une ligne = un `y` croissant, un caractère = un `x` croissant.

| Caractère | Signification                                                    |
| --------- | ---------------------------------------------------------------- |
| `0`–`9`   | Case franchissable de cette hauteur                              |
| `.`       | Hors-carte : aucune case                                         |
| `~`       | Case infranchissable de hauteur 0 (gouffre, eau) — n'occulte pas |

Tout autre caractère lève. Utilisé par les tests et par les cartes du registre
(`scenarios/`).

---

## `pieces/` — un type de pièce = une classe

C'est la séparation centrale du paquet : **les données d'un côté, les règles de l'autre.**

### `pieces/piece.ts` — la donnée

```ts
type PlayerId = "A" | "B";
type PieceKind = string; // le roster reste à définir (design.md point ouvert 12)

interface Piece {
  id: PieceId;
  kind: PieceKind;
  owner: PlayerId;
  coord: Coord;
}
```

`Piece` est délibérément un **enregistrement de données et non une instance de classe** :
identité, camp, position, rien d'autre. Une pièce ne porte donc jamais ses propres règles.
Deux raisons, toutes deux structurantes :

- cet objet **traverse le réseau tel quel** (`PlayerView`, `fog.ts`) et doit rester
  sérialisable en JSON sans perte ;
- l'état de partie est **reconstruit en rejouant le log d'actions** — ce qui suppose des
  données inertes d'un côté et des règles versionnées de l'autre, jamais les deux mêlées.

| Fonction       | Rôle          |
| -------------- | ------------- |
| `opponentOf()` | `"A"` ↔ `"B"` |

### `pieces/profiles.ts` — les caractéristiques chiffrées

```ts
interface MovementProfile {
  steps: number;
  adjacency: Adjacency;
  canClimb: boolean;
}
interface VisionProfile {
  range: number;
} // Chebyshev ; Infinity = limité par l'occultation seule
```

Elles vivent dans leur propre module pour que `movement.ts` et `los.ts`, qui les
consomment, n'aient pas à connaître la hiérarchie de classes qui les déclare.

`canClimb` est déclaré par type. Grimper est une capacité de toutes les pièces depuis le
2026-10-27 (`docs/design.md` point ouvert 7, tranché) : les trois types du roster provisoire déclarent
`canClimb: true`.

### `pieces/piece-type.ts` — le comportement

`PieceType` est une **classe abstraite** qui encode les règles communes à toute pièce et
les expose comme autant de points de redéfinition. **Une instance par type de pièce et par
ruleset**, jamais une par pièce en jeu.

| Membre                       | Rôle                                                                                                                                                          |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `kind`, `movement`, `vision` | Abstraits : chaque type les déclare                                                                                                                           |
| `role`                       | Accesseur : `commander`, `special` (par défaut) ou `pawn` — la place du type dans une équipe, sur laquelle portent les quotas (`TeamRules`)                   |
| `isCommander`                | Accesseur, dérivé de `role`. C'est sur le roi que portent l'échec et le mat (`endgame.ts`)                                                                    |
| `destinationsFrom()`         | Cases **libres** atteignables en un tour ; délègue à `reachableTiles()`                                                                                       |
| `capturesFrom()`             | Cases adverses où la pièce prend. Par défaut : là où son déplacement peut s'achever. **Le** point d'extension d'une pièce qui prend autrement                 |
| `threatens()`                | Menace-t-elle une case ? Dérivé de `capturesFrom()` ; c'est ce que lit la détection d'échec                                                                   |
| `canSee()`                   | Voit-elle `to` depuis `from` ? Portée d'abord, occultation ensuite                                                                                            |
| `fieldOfView()`              | Champ de vision complet, **dérivé de `canSee()`** via `collectVisible()`, plus la case de chaque pièce qui coupe un regard dans la portée (`blockingPiece()`) |
| `visionRangeCovers()`        | Protégée. Isolée pour qu'une redéfinition de `canSee()` puisse réutiliser la seule portée                                                                     |

**C'est la pièce qui définit ce qu'elle voit**, et non un appelant qui recalculerait un
champ de vision à partir d'une portée brute. Une pièce future à la vision particulière —
relais de vue, téléporteur (`docs/design.md` points ouverts 8 et 9) — redéfinit `canSee()`
et **aucun appelant ne change** : `fog.ts` demande son champ de vision à la pièce.
`fieldOfView()` étant dérivé de `canSee()`, la redéfinition se propage seule.

Le fichier ne contient **que la classe abstraite**. Toute classe concrète vit dans son
propre fichier : les deux du roster dans `roster/`, la variante pilotée par données
juste en dessous.

### `pieces/configurable-piece-type.ts` — un type sans comportement

`ConfigurablePieceType extends PieceType` est un type **configuré à la construction**, à
partir d'un `PieceProfile` (`{ kind, movement, vision, isCommander?, role? }` ; `role`
l'emporte, `isCommander: true` vaut `commander`, `special` sinon). C'est ce qui
permet à un scénario, un test ou un futur éditeur de carte de fournir ses définitions
**sans écrire de classe**.

La ligne de partage : une pièce qui n'a que des chiffres passe par ici ; une pièce qui a
un _comportement_ — voir autrement, frapper autrement — hérite de `PieceType` dans son
propre fichier.

### `pieces/ruleset.ts` — la table d'une partie

| Méthode                  | Rôle                                                                                                          |
| ------------------------ | ------------------------------------------------------------------------------------------------------------- |
| `Ruleset` (constructeur) | Indexe des `PieceType` par leur `kind`, avec la composition d'équipe (`TeamRules`) ou `null`                  |
| `team`                   | `TeamRules` — combien de pièces de chaque rôle, **exactement** — ou `null` pour un ruleset sans déploiement   |
| `rules`                  | `EngineRules` — prise, échec, nulles. `MOVE_ONLY_RULES` par défaut, `STRICT_CHESS_RULES` pour `provisional-3` |
| `get()`                  | Le type ; **lève** si le `kind` est inconnu                                                                   |
| `has()`                  | Le `kind` est-il connu ?                                                                                      |
| `typeOf()`               | Raccourci de loin le plus fréquent : d'une pièce en jeu vers ses règles                                       |
| `kinds()`                | Les types déclarés                                                                                            |
| `kindsOf()`              | Les types d'un rôle : ce qu'un joueur peut choisir pour un emplacement                                        |

Les règles sont versionnées par partie ([docs/architecture.md](../architecture.md#invariants)). Un `Ruleset` est
construit une fois au démarrage et ne change plus, ce qui suppose qu'il **ne détient aucun
état**.

**Les règles du moteur sont dans le ruleset, pas dans `actions.ts`.** `EngineRules` dit si
une pièce prend (`capture`), si un coup qui expose son roi est illégal et si l'absence de
coup termine la partie (`check`, qui exige `capture`), et les seuils des nulles (`draws` :
`repetition` 3, `withoutCapture` 60, ou `null`). Une partie se rejoue depuis son log avec
**ses** règles : les parties `provisional-0..2` se rejouent donc sans prise ni mat,
indéfiniment, sans qu'aucun log n'ait à être vidé.

### `pieces/roster/` — le roster provisoire

**Une classe par fichier**, assemblées par `roster/index.ts`.

| Fichier               | Classe      | Caractéristiques, déclarées dans la classe                                                                                     |
| --------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `roster/commander.ts` | `Commander` | Glisse d'1 case en diagonale, de 2 en ligne droite (`lines`), vision 14, grimpe ; rôle `commander` (`provisional-5`)           |
| `roster/bishop.ts`    | `Bishop`    | Glisse en diagonale sans limite, vision 10, grimpe, sans capacité (`provisional-5`)                                            |
| `roster/rook.ts`      | `Rook`      | Glisse en ligne droite sans limite, vision 10, grimpe, sans capacité (`provisional-5`)                                         |
| `roster/pawn.ts`      | `Pawn`      | 2 pas, vision 6, octile, grimpe ; rôle `pawn` (le carré de 5 × 5 autour de lui)                                                |
| `roster/trapper.ts`   | `Trapper`   | 2 pas, vision 8, octile, grimpe ; capacité `trap` (`provisional-4`)                                                            |
| `roster/scout.ts`     | `Scout`     | 3 pas, vision 20, octile, grimpe ; seulement `provisional-3` et `provisional-4`                                                |
| `roster/legacy.ts`    | —           | Roi 3 pas, éclaireur 6, pion 1 (avant `provisional-3`) ; roi et pion d'un pas (`provisional-3..4`), en `ConfigurablePieceType` |
| `roster/index.ts`     | —           | `provisionalRuleset()` (`provisional-5` : roster courant), `provisionalRulesetV4()`, `V3()`, `V2()`, `V1()`, `V0()`            |

**Les portées ont été resserrées le 2026-11-16** pour que le mat soit constructible : avec
un roi à trois pas et un éclaireur à six, le roi était en échec presque en permanence et
fuyait toute menace. Les classes portent les chiffres courants ; les anciens sont figés en
données dans `legacy.ts`, que plus rien ne doit faire évoluer, parce que les parties
`provisional-0..2` se rejouent avec eux.

**La composition 1 + 3 + 2 (depuis le 2026-10-27, avant 1 + 3 + 4) et le profil du pion sont des décisions du porteur du projet** ;
les types eux-mêmes restent provisoires. Les trois pièces à capacité se choisissent parmi
le fou, la tour et le trappeur, doublons permis (l'éclaireur, avant `provisional-5`).

**Des déplacements proches des échecs depuis le 2026-11-24** (`provisional-5`) : le roi
glisse comme celui des échecs avec une case de plus en ligne droite, le fou et la tour
remplacent l'éclaireur, le pion fait deux pas. Le roi et le pion d'un pas des parties
`provisional-3..4` sont figés dans `legacy.ts`.

**Les visions sont volontairement généreuses.** Les cartes de démonstration font au plus
une dizaine de cases de côté : à ces portées, **seule l'occultation limite la vue**. C'est
délibéré — cela rend la ligne de vue et le déplacement observables sans que des portées
serrées ne masquent le comportement qu'on cherche à vérifier. Ce n'est pas un équilibrage.

**Attention.** Aucun roster n'est acté (`docs/design.md` point ouvert 12). Ces deux classes
existent pour que le client, le serveur et les tests partagent **un seul lieu de définition
au lieu de trois copies**. Ce n'est pas du contenu de jeu et **il ne faut bâtir aucun
équilibrage dessus**.

Corollaire pour les tests : une vérification de _règle_ ne doit jamais s'appuyer sur ces
valeurs, sous peine de casser au premier réglage. `piece-type.test.ts` exerce donc le
comportement sur des types construits pour le test ; `roster/roster.test.ts` ne vérifie que
des propriétés qui tiennent quelles que soient les valeurs (l'éclaireur voit plus loin que
le roi, par exemple).

Le principe « aucun roster dans `core` » est donc infléchi, et l'arbitrage est consigné
dans `docs/implementation-notes.md` (point 12) : le comportement d'une pièce est de la
logique de jeu, et doit être partagé par le client et le serveur sinon il se duplique.

Détail d'implémentation à connaître : `kind`, `movement` et `vision` y sont annotés **au
type large** (`PieceKind`, `MovementProfile`) et non au littéral, pour qu'une sous-classe
puisse se spécialiser sans que TypeScript ne fige la valeur de la classe de base.

`Piece` ne porte pas sa hauteur : elle se dérive de `board.heightAt(piece.coord)`. Aucun
type de `pieces/` n'a de champ visuel — toute correspondance type → forme appartient au
rendu (`packages/board/src/glyphs.ts`). Conformément à `docs/design.md`, la différenciation
passe par la capacité et le mouvement, **jamais par des points de vie**.

---

## `los.ts` — la ligne de vue

Raycast 2D de type Bresenham avec comparaison de hauteur interpolée case par case. **Pas
de moteur 3D** (`docs/design.md` section 5.1).

Ce module **ne connaît que la géométrie**. Ce qu'une pièce voit réellement est défini par
son type.

| Fonction                      | Rôle                                                                                                                               |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `rasterizeLine()`             | Cases traversées par le segment, extrémités incluses                                                                               |
| `inCanonicalOrder()` (privée) | Fixe le sens de parcours du tracé                                                                                                  |
| `hasLineOfSight()`            | Y a-t-il vue entre deux cases, relief **et pièces** pris en compte                                                                 |
| `blockingPiece()`             | La pièce qui coupe la vue `from → to` : premier obstacle depuis `from`, si c'est une pièce que le relief seul n'aurait pas arrêtée |
| `collectVisible()`            | Cases visibles depuis un point, **filtrées par un test fourni par l'appelant**                                                     |
| `visibleFrom()`               | Champ de vision purement géométrique : portée de Chebyshev et occultation                                                          |

`collectVisible(board, origin, canSee)` est le point d'extension : `PieceType.fieldOfView()`
lui passe son propre critère, si bien qu'une pièce à la vision particulière n'a **rien à
réécrire du raycast**. `visibleFrom()` n'en est qu'un cas particulier — portée de Chebyshev
plus `hasLineOfSight()` — conservé pour les usages purement géométriques et les tests.

### La hauteur du regard

`EYE_HEIGHT = 1` (constante privée). Une pièce sur une case de hauteur `h` regarde depuis
`h + 1` ; un mur de hauteur `h` occupe l'espace jusqu'à `h`. L'occultation est testée avec
`>=` : **un mur exactement à hauteur du regard bloque** — raser un sommet ne laisse pas
voir derrière. Interprétation encodée faute de décision explicite, consignée dans
`docs/implementation-notes.md` (point 11).

`hasLineOfSight()` interpole linéairement la hauteur de visée entre les deux yeux le long
du tracé, et compare chaque obstacle traversé à cette hauteur. Deux exceptions
délibérées : les cases d'extrémité n'occultent jamais leur propre ligne de vue, et une
case hors-carte traversée n'occulte pas.

### L'occultation par les pièces

`hasLineOfSight(board, from, to, occupied?)` prend un ensemble de cases tenues par une
pièce. `PIECE_HEIGHT = 1` (constante privée) : une case occupée occulte comme si son relief
était plus haut d'un niveau. Même valeur que `EYE_HEIGHT`, et pour la même raison — une
pièce occupe exactement la hauteur d'où elle regarde. Conséquences directes, toutes
voulues (`docs/design.md` section 5.2) :

- deux pièces au même niveau se masquent mutuellement ce qui est derrière elles ;
- une pièce perchée voit **par-dessus** une pièce restée en contrebas ;
- la pièce qui bloque reste visible : elle est une extrémité de la ligne qui la vise, et
  les extrémités n'occultent jamais. **Cela ne suffit pas** : Bresenham n'étant pas
  transitif, le regard vers une case peut traverser une pièce que le regard vers cette
  pièce, lui, n'atteint pas — une pièce cachée éteignait alors des cases, et qui
  recalculait sa vue la localisait. `blockingPiece()` désigne donc le premier obstacle de
  chaque regard dans la portée, s'il s'agit d'une pièce, et `PieceType.fieldOfView()` l'ajoute
  aux cases vues. `memory.test.ts` vérifie la propriété sur une partie entière : la vue
  transmise se recalcule exactement depuis le relief, ses pièces et les ennemis vus.
  Coût mesuré : un coup passe d'environ 0,7 à 1,3 ms (deux balayages de rayon pour une case
  qui n'est pas vue) ; fusionner les deux le réduirait au prix d'un `los.ts` moins lisible.

Le paramètre est optionnel et vaut l'ensemble vide : appelé sans lui, le module rend la
géométrie du seul relief, ce dont les tests se servent.

### La symétrie, garantie par construction

Le tracé de Bresenham départage les diagonales selon le sens de parcours : tracer A→B et
B→A ne traverse pas toujours les mêmes cases. Laisser cette asymétrie remonter jusqu'à la
LOS donnerait des situations où A voit B sans que B ne voie A — inacceptable en 1v1 à
information cachée. `inCanonicalOrder()` fixe donc un ordre déterministe des extrémités
**avant** le tracé.

L'occultation par les pièces la préserve : `occupied` est un ensemble de clés, indifférent
au sens de parcours, et les extrémités en sont exclues par la boucle elle-même. Un test
dédié rejoue la symétrie sur un plateau **avec des pièces posées**.

**Ne pas casser cette propriété.** Le test « occulte tout type de pièce de la même façon :
le relief ne se négocie pas » (`pieces/piece-type.test.ts`) la verrouille au niveau des
types de pièces : redéfinir `canSee()` ne doit jamais permettre de traverser le relief.
C'est aussi la raison pour laquelle les pièces **alliées** occultent comme les adverses :
ne bloquer que les adverses rendrait la vue asymétrique entre les deux camps.

### Portée et hauteur

La portée est une distance de **Chebyshev horizontale**. La hauteur n'étend ni ne réduit la
portée de vision — elle ne joue que sur l'occultation (`docs/design.md` section 5.3). Une
pièce sur une tour voit _plus loin_ uniquement parce que moins d'obstacles la gênent,
jamais parce que sa portée augmente.

Le module ne consulte toujours **aucun état de partie** : l'occupation lui est passée en
paramètre, comme à `reachableTiles()`. C'est `fog.ts` qui la calcule une fois par vue
(`occupancy(state)`) et la transmet à chaque champ de vision.

---

## `movement.ts` — déplacement et portée de mêlée

```ts
type MoveKind = "walk" | "climb";
interface MoveOption {
  coord: Coord;
  cost: number;
  kind: MoveKind;
  capture: boolean;
}
```

`reachableTiles(board, from, profile, occupied, capturable)` rend les cases atteignables,
selon l'un de deux modes. **Sans `profile.lines`**, la pièce _marche_ : parcours en
largeur de `profile.steps` pas, qui contourne les obstacles. **Avec `profile.lines`**
(`MovementLine` : une direction et une portée `reach`, `Infinity` pour la tour et le fou),
elle _glisse_ comme aux échecs : dans chaque direction, case par case, elle s'arrête avant
le bord, une case infranchissable, une pièce qu'elle ne peut pas prendre ou une case qui
monte, et **sur** une pièce qu'elle prend ; grimper d'un niveau n'est possible que sur la
première case d'une ligne, comme unique mouvement. `orthogonalLines()`, `diagonalLines()`
et `lineReach()` (`pieces/profiles.ts`) construisent et résument ces lignes ; `steps` y
vaut la plus longue, pour les fiches. Dans les deux modes,
avec coût et nature du déplacement. `capturable` désigne, parmi les cases occupées, celles
où le déplacement **peut s'achever** : une prise est un déplacement (`docs/design/rules.md`
3.1), elle suit donc exactement les mêmes règles de hauteur, et on s'y arrête — une pièce
prise ne se traverse pas dans le même coup. `MoveOption.capture` le signale.

Elle est appelée à travers `PieceType.destinationsFrom()` (sans `capturable`) et
`PieceType.capturesFrom()` (avec les cases adverses). L'ancienne mêlée par adjacence
(`canMeleeReach()`, `canStrike()`) est supprimée : elle ne faisait plus foi depuis le
2026-10-27.

### Les règles de verticalité (`docs/design.md` section 5.3)

- **Descendre est libre**, sans limite de dénivelé : seul le pas horizontal coûte. Dans le
  parcours en largeur, un voisin est marchable si `tile.height <= currentHeight`.
- **Monter d'un niveau coûte le tour entier** et exige d'être déjà collé au relief au
  début du tour. C'est donc **l'unique action du tour, jamais enchaînable** après des pas
  horizontaux : les options `"climb"` sont calculées uniquement depuis la case de départ,
  après le parcours, au coût `profile.steps`. Un mur de hauteur 3 se gravit en 3 tours.
- **Un dénivelé de 2 niveaux ou plus en un pas est infranchissable** : la condition
  `tile.height === originHeight + 1` l'exclut.

Le paramètre `occupied` porte les cases tenues par une pièce : elles bloquent le passage,
et pas seulement l'arrivée.

---

## `state.ts` — l'état de partie

```ts
interface GameState {
  board: Board;
  ruleset: Ruleset;
  pieces: ReadonlyMap<PieceId, Piece>;
  traps: readonly Trap[]; // les pièges en jeu, des deux camps (abilities/trap.ts)
  activePlayer: PlayerId;
  turn: number; // incrémenté à chaque action
  outcome: Outcome | null;
  history: readonly ActionRecord[]; // les coups joués, dans l'ordre
}

interface ActionRecord {
  player: PlayerId;
  action: Action;
  captured?: Piece; // la pièce prise à l'arrivée
  trapped?: Piece; // la pièce jouée, prise par un piège adverse
}

type Outcome =
  | { kind: "victory"; winner: PlayerId; reason: "resignation" | "checkmate" | "trap" }
  | { kind: "draw"; reason: "stalemate" | "repetition" | "no-capture" };
```

L'abandon est possible sous tous les rulesets. Le mat et le pat n'existent que sous un ruleset
qui déclare `check`, les nulles sous un ruleset qui déclare `draws` (`endgame.ts`). Sous les
rulesets d'avant, un joueur dont toutes les pièces seraient murées **reste au trait**, et
l'abandon est sa seule issue. `winnerOf(outcome)` rend le vainqueur, ou `undefined` pour
une nulle.

`GameState.draw` est l'horloge des nulles (`DrawClock` : occurrences de chaque position,
actions depuis la dernière prise), tenue de façon incrémentale et reconstruite par le rejeu.
Elle tourne sous tous les rulesets ; seuls ceux qui déclarent `draws` la lisent.
`positionKey(pieces, activePlayer, traps)` identifie une position par camp, type et case — **pas par
identifiant** —, par les pièges posés et par le trait. La position de départ compte pour une occurrence.

`history` est le log d'actions, tenu **dans** l'état plutôt qu'à côté pour qu'il ne puisse
pas diverger de la position qu'il décrit. C'est ce que le serveur persiste en D1 et rejoue
(`docs/architecture.md` section 3) ; `ActionRecord` porte le camp qui a joué, que la
position seule ne dit plus, et la pièce prise (`captured`), que le rejeu et l'écran de
fin lisent sans recalculer.

| Fonction        | Rôle                                                        |
| --------------- | ----------------------------------------------------------- |
| `createGame()`  | Construit l'état initial et **valide** le placement         |
| `pieceAt()`     | La pièce sur une case, par balayage linéaire                |
| `occupancy()`   | Ensemble des cases occupées                                 |
| `piecesOf()`    | Les pièces d'un joueur                                      |
| `commanderOf()` | Le roi d'un joueur, via `ruleset.typeOf(piece).isCommander` |
| `positionKey()` | La signature d'une position, pour la répétition             |
| `winnerOf()`    | Le vainqueur d'une issue, `undefined` pour une nulle        |

`createGame()` lève sur identifiant dupliqué, sur deux pièces à la même case, ou sur une
pièce posée sur une case infranchissable. Ce sont des erreurs de programmation, pas des
coups illégaux — d'où l'exception plutôt qu'un `Result`.

**`turn` compte les actions, pas les rondes** : un tour = une action d'une seule pièce
(`docs/design.md` section 6). Il sert aussi de `seq` dans le log d'actions du serveur et
de `lastSeenTurn` pour les fantômes.

---

## `actions.ts` — coups légaux et résolution

```ts
type Action =
  | { kind: "move"; pieceId: PieceId; to: Coord }
  | { kind: "ability"; pieceId: PieceId; target: Coord }
  | { kind: "resign"; player?: PlayerId };

// Un coup proposé : l'action, plus la nature du pas (`"climb"`) pour l'affichage.
type LegalAction = (MoveAction & { step?: MoveKind }) | Exclude<Action, MoveAction>;
```

| Fonction                                | Rôle                                                                        |
| --------------------------------------- | --------------------------------------------------------------------------- |
| `occupancyWithout()` (privée)           | Occupation vue par une pièce donnée : sa propre case exclue                 |
| `capturableBy()` (privée)               | Cases adverses prenables, vide sous un ruleset sans prise                   |
| `movementOptionsFor()` (privée)         | Options de déplacement (nature du pas comprise), prises en dernier          |
| `destinationsFor()` (privée)            | Cases libres et prises d'une pièce, **sa case de départ exclue**            |
| `abilityTargetsFor()` (privée)          | Cibles de la capacité d'une pièce (`PieceType.ability`), vide sans capacité |
| `isForbidden()` (privée)                | Le coup exposerait-il son roi ? Toujours faux sans `check`                  |
| `playMove()` / `useAbility()` (privées) | Appliquent un déplacement (prise, puis piège adverse) ou une capacité       |
| `legalActions()`                        | Toutes les actions légales du joueur au trait, en `LegalAction[]`           |
| `validateAction()`                      | Valide une action ; `Result<Action, ActionError>`                           |
| `applyAction()`                         | Valide puis applique ; `Result<GameState, ActionError>`                     |
| `replay()`                              | Rejoue un log depuis un état de départ ; `Result<GameState, ReplayError>`   |

`destinationsFor()` reçoit l'occupation **en paramètre** plutôt que de la recalculer :
`legalActions()` la calcule une fois par lot et non par pièce. `occupancyWithout()` en
retire la case de la pièce examinée, qu'elle libère en partant.

**`step` n'entre jamais dans le log.** TypeScript accepte un `LegalAction` là où une `Action`
est attendue : la garantie est donc à l'exécution. `playMove()` reconstruit le coup champ par
champ avant de l'écrire dans `history`, et `parseAction()` (`@occulis/protocol`) fait de même
pour tout coup reçu du réseau, avant que le serveur ne l'écrive en base.

### Une action = le déplacement d'une pièce

`Action.move` n'a **pas de champ « prise »** : sous un ruleset avec `capture`, une pièce prend
en arrivant sur la case d'une pièce adverse, et c'est la position qui le dit. Le joueur ne
déclare rien, et la liste de ses coups légaux ne distingue pas une case libre d'une case
tenue par une pièce qu'il ne voit pas.

- une case alliée ne s'atteint jamais ; une case adverse s'atteint (et se prend) sous un
  ruleset avec prise, jamais se traverse ;
- la case de départ ne figure pas parmi les destinations : on ne passe pas son tour ;
- `applyAction()` projette le coup (`project()`, `endgame.ts`), retire la pièce prise,
  puis la pièce jouée si elle finit sur un piège adverse (victoire si c'est le roi), passe
  le trait, fait avancer l'horloge des nulles, puis demande l'issue (`outcomeOf()`).

### Une capacité au lieu d'un déplacement

`Action.ability` est la seconde façon de jouer son tour (`docs/design/rules.md` section 3) :
la pièce reste sur sa case et agit sur `target`. Un type déclare sa capacité par
`PieceType.ability` (`AbilityKind`, `null` par défaut) ; il n'en a qu'une, l'action n'a donc
pas à la nommer. `actions.ts` aiguille vers le module de la capacité. Une capacité se juge
pour l'échec comme un déplacement sur place : elle ne pare jamais un échec.

## `abilities/trap.ts` — le piège

La seule capacité à ce jour, celle du trappeur (`roster/trapper.ts`, `provisional-4`).
Règles : `docs/design/rules.md` section 4 ; interprétations : `implementation-notes.md` n° 37.

| Fonction / type   | Rôle                                                                           |
| ----------------- | ------------------------------------------------------------------------------ |
| `Trap`            | `{ owner, layer, coord }` : le camp, la pièce qui l'a posé, la case            |
| `hasActiveTrap()` | La pièce a-t-elle déjà un piège en jeu ? (un seul actif par poseur)            |
| `trapTargets()`   | Cases voisines libres, franchissables, pas plus hautes, sans piège de son camp |
| `trapSprungBy()`  | Le piège adverse qui attend une pièce de ce camp sur cette case                |

**Aucune légalité ne dépend d'un piège adverse**, sans quoi la liste des coups le
trahirait : on peut entrer sur un piège caché, il ne compte pas pour l'échec, et la pose
reste permise sur une case qui porte un piège adverse. Exclure les cases occupées des
cibles ne trahit rien : une case voisine est toujours dans la ligne de vue de la pièce.

### Échec et mat — `endgame.ts`

**Un coup qui laisse son propre roi prenable est illégal**, y compris quand la menace est hors
de la ligne de vue de son auteur (« échecs strict », `docs/design/rules.md` 7.1). Le refus
porte le code `leaves-king-exposed`.

| Fonction              | Rôle                                                                                 |
| --------------------- | ------------------------------------------------------------------------------------ |
| `project()`           | Les pièces après un déplacement, sans validation ni changement de trait, et la prise |
| `isKingThreatened()`  | Une pièce adverse menace-t-elle le roi (`PieceType.threatens()`) ?                   |
| `leavesKingExposed()` | Le coup laisserait-il le roi de son auteur prenable ?                                |
| `tickDrawClock()`     | Fait avancer l'horloge ; une prise la remet à zéro, positions comprises              |
| `outcomeOf()`         | Mat ou pat si le camp au trait n'a plus de coup, puis répétition, puis sans prise    |

`endgame.ts` ne connaît aucun type de pièce : la seule question posée à une pièce est
« menaces-tu cette case ? ». Une pièce nouvelle, qui prendrait autrement qu'elle ne se
déplace, entre dans l'échec et le mat en redéfinissant `capturesFrom()`, sans que ce module
ni `actions.ts` change. `project()` existe parce que juger la légalité d'un coup exige la
position qu'il produit : passer par `applyAction()` rappellerait `legalActions()` et
bouclerait. `outcomeOf()` reçoit donc « reste-t-il un coup ? » sous forme de fonction, que
`actions.ts` lui fournit et qui s'arrête au premier coup trouvé.

Le mat est testé **avant** les nulles : un mat reste un mat, même atteint au coup qui aurait
déclenché une nulle.

**L'abandon se joue à tout moment, au trait ou non.** `player` nomme qui abandonne : le
vainqueur est `opponentOf(player)`, l'historique consigne ce camp, et le trait ne bouge
pas. Absent — c'est le cas de tous les logs écrits avant —, c'est le joueur au trait, ce
qui rejoue ces logs à l'identique. Sans cela, un joueur qui quitte la partie pendant le
tour d'en face ne pouvait pas l'abandonner, et elle restait ouverte.

### `ActionError`

`game-over` · `unknown-piece` · `not-your-piece` · `unreachable` · `leaves-king-exposed`.

Ces codes traversent le réseau tels quels (`ServerMessage` de type `rejected`,
`packages/protocol/src/index.ts`) et sont mis en mots par `describeActionError()`
(`apps/web/src/ui/messages.ts`), dans la langue du joueur.

### Un piège de performance

Sous `check`, `legalActions()` projette **chaque coup candidat** et teste la menace sur le
roi : pour chaque pièce adverse, un parcours de `reachableTiles()`. C'est le coût dominant,
et `applyAction()` le paie encore une fois pour savoir s'il reste un coup (`hasLegalAction()`
s'arrête au premier). `visibleTilesFor()` (`fog.ts`) reste lourd de son côté : un raycast par
case et par pièce. Rien n'est mémoïsé ; c'est sans conséquence à l'échelle actuelle
(quelques dizaines de cases, six pièces par camp), mais à garder en tête avant d'ajouter une
recherche en profondeur.

---

## `fog.ts` — mémoire du joueur et vue transmissible

```ts
interface PlayerKnowledge {
  player: PlayerId;
  visible: ReadonlySet<CoordKey>;
  remembered: ReadonlyMap<PieceId, RememberedPiece>;
  journal: readonly JournalEntry[]; // les coups tels que ce joueur les a vus
}

interface PlayerView {
  player;
  activePlayer;
  turn;
  outcome;
  legalActions: readonly LegalAction[]; // ses coups, vide s'il n'est pas au trait
  visible: ReadonlySet<CoordKey>;
  ownPieces: readonly Piece[];
  visibleEnemies: readonly Piece[];
  ghosts: readonly RememberedPiece[]; // mémorisées mais hors LOS
  journal: readonly JournalEntry[];
  rosters: { own: RosterEntry[]; opponent: RosterEntry[] }; // { kind, taken }
  sinceCapture: number; // coups depuis la dernière prise
  noCaptureLimit: number | null; // seuil de la nulle sans prise, s'il y en a une
}
```

| Fonction            | Rôle                                                            |
| ------------------- | --------------------------------------------------------------- |
| `emptyKnowledge()`  | Connaissance vierge d'un joueur                                 |
| `visibleTilesFor()` | Union des champs de vision des pièces d'un joueur               |
| `observe()`         | Fait avancer la mémoire après un changement d'état              |
| `viewFor()`         | Produit l'état transmissible à un joueur                        |
| `startMemory()`     | `MatchMemory` initiale : une position et les deux connaissances |
| `advanceMemory()`   | Joue une action, fait avancer les deux mémoires et leur journal |
| `replayMemory()`    | Rejoue un log entier, mémoires comprises                        |

### `MatchMemory` — une partie et ce que chacun en sait

```ts
interface MatchMemory {
  state: GameState;
  knowledge: Record<PlayerId, PlayerKnowledge>;
}
```

C'est l'unité que tient le Durable Object, et celle que le rejeu du log reconstruit. Elle
vit ici plutôt que des deux côtés parce que **la mémoire fantôme dépend de toutes les
positions traversées, pas seulement de la dernière** : reconstruire une partie depuis son
log suppose de faire avancer la connaissance à chaque coup, et non de l'appliquer une fois
à l'arrivée. Écrire cette boucle deux fois, c'était deux occasions de diverger.

`visibleTilesFor()` **demande son champ de vision à chaque type de pièce**
(`ruleset.typeOf(piece).fieldOfView(...)`) au lieu de le calculer à partir d'une portée
brute. C'est ce qui fait qu'une pièce à la vision particulière ne demande aucune
modification ici.

### La règle de la mémoire fantôme

`observe()` (`docs/design.md` section 5.4) :

1. Un souvenir n'est effacé que lorsqu'il est **contredit** — c'est-à-dire quand la case
   mémorisée redevient visible et que la pièce n'y est plus. Sinon il persiste : le joueur
   n'a aucun moyen de savoir qu'elle a bougé.
2. Toute pièce adverse actuellement visible est (re)mémorisée à sa position, avec le
   `turn` courant en `lastSeenTurn`.

**`check` dit au joueur que son roi est en échec**, jamais celui de l'adversaire, qui
trahirait sa position. Il est calculé sur la position réelle, donc vrai aussi pour une
menace invisible (`docs/design/rules.md` 7.1), et seulement pour le camp au trait — hors de
son tour, un roi n'est jamais menacé, le coup qui l'aurait exposé étant illégal. Toujours
faux sous un ruleset sans `check`.

**Une pièce prise sort de la mémoire d'elle-même** : la pièce qui prend occupe la case, donc
la voit, et le souvenir y est contredit. Aucun traitement particulier dans `observe()`.

`legalActions` est calculé sur la position **réelle**, et seulement pour le camp au trait —
la liste de l'adversaire trahirait la position de ses pièces. Il reste transmis parce que le
client ne saurait pas le recalculer : ne voyant qu'un camp, il ignore les pièces cachées qui
barrent la route des siennes, et depuis que les pièces occultent la vue, il en ignore
davantage encore. Ce que cela révèle est assumé et documenté en section 7.1 du design doc.

`viewFor()` retire des fantômes les pièces actuellement vues, pour qu'une même pièce
n'apparaisse jamais deux fois.

### Le journal, les compositions et le compteur sans prise

Ce que l'ATH montre en partie, et que le client ne saurait pas reconstruire seul.

**Le journal** (`journal.ts`, `journalEntryFor()`) décrit chaque coup **tel que le joueur
l'a vu**. Ses propres coups sont complets. D'un coup adverse, il n'a que la case de départ
s'il la voyait avant le coup, la case d'arrivée s'il la voit après, et le type de la pièce
s'il a vu l'une ou l'autre ; un champ absent est un fait qu'il ignore. Une prise subie est
toujours connue — case et type perdu —, même hors de vue. Un piège qui se déclenche est
connu des deux camps (`trapped`) ; une capacité adverse n'est connue que si le joueur
voyait la pièce, et jamais sa cible (`ability` sans `target`). L'abandon n'y figure pas :
l'issue le dit. Le journal vit dans `PlayerKnowledge` et avance dans `advanceMemory()`,
parce qu'il dépend de ce que le joueur voyait **à chaque coup** : `replayMemory()` le
reconstruit à l'identique, et il survit ainsi à l'hibernation sans stockage propre.
`observe()` seul ne l'avance pas — il ne connaît pas le coup.

**Les pièges** (`traps`) sont ceux du joueur seulement : un piège adverse n'est jamais
transmis, il n'apparaît qu'au journal une fois déclenché.

**Les compositions** (`rosters`) sont celles de départ des deux camps — pièces en jeu et
pièces que `history` dit prises, au piège comprises —, triées par identifiant. Des types seulement, jamais une
position : la composition adverse est révélée dès le début de la partie (décision du
2026-11-20), et ses pertes sont des prises du joueur.

**`sinceCapture` et `noCaptureLimit`** reprennent `state.draw.sinceCapture` et le seuil du
ruleset : c'est le client qui décide quand montrer le compteur.

### Ce que `PlayerView` ne contient pas

**Il ne contient pas le `Board`.** Le relief est **public** : les deux joueurs connaissent
la carte, seules les _pièces_ sont masquées hors LOS (`implementation-notes.md` point 10).
Le rendu estompe le terrain non visible sans le cacher. Un consommateur de `PlayerView`
doit donc recevoir le plateau séparément — c'est ce que fait `SceneInput`
(`apps/web/src/render/pixi/scene.ts`), qui porte `board` et `view` côte à côte.

Il n'existe par conséquent **aucune notion de « case mémorisée »** : seulement
`visible` (éclairée) contre tout le reste (estompé). Le souvenir ne concerne que les
pièces.

### Le fog structurel

`viewFor()` produit un objet qui **ne contient pas** les données hors LOS (invariant 5,
[docs/architecture.md](../architecture.md#invariants)). C'est exactement ce que le serveur envoie (`encodeView()`,
`packages/protocol/src/index.ts`).

---

## Tests

158 tests : `pnpm test` (ou `pnpm --filter @occulis/core test`).

| Fichier                                          | Couvre                                                                                                                                                                                                                                |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/core/src/los.test.ts`                  | Tracé, occultation par la hauteur **et par les pièces**, symétrie, portée                                                                                                                                                             |
| `packages/core/src/endgame.test.ts`              | Prise à l'arrivée, pièce clouée, **menace invisible**, parades, mat, pat, triple répétition, compte par type et non par identifiant, nulle sans prise, prise sous le fog, rejeu avec prises, cas limites                              |
| `packages/core/src/movement.test.ts`             | Parcours, verticalité, grimpe, blocage par occupation, prise à l'arrivée et ses règles de hauteur                                                                                                                                     |
| `packages/core/src/actions.test.ts`              | Coups légaux, validation, blocage par les pièces, abandon (y compris hors tour)                                                                                                                                                       |
| `packages/core/src/fog.test.ts`                  | Visibilité, mémoire fantôme, contenu de `PlayerView`                                                                                                                                                                                  |
| `packages/core/src/memory.test.ts`               | `advanceMemory()` coup par coup et `replayMemory()` d'un bloc rendent les mêmes vues aux deux camps, mémoire fantôme comprise (120 coups sur la carte par défaut) ; **une partie `provisional-2` se rejoue sans aucune prise ni fin** |
| `packages/core/src/pieces/piece-type.test.ts`    | Vision, prise et déplacement définis par le type, **sous-classe qui prend autrement qu'elle ne bouge** ; dérivation de `fieldOfView` depuis `canSee` y compris redéfini ; extension par héritage. **Indépendant du roster**           |
| `packages/core/src/pieces/roster/roster.test.ts` | Propriétés du roster provisoire : différenciation par capacité, rôles, pion le plus myope, roi à un pas, héritage du comportement commun, portée couvrant la carte de démonstration, indexation par `kind` et par rôle, composition   |
| `packages/core/src/team.test.ts`                 | Quotas exacts par rôle, type inconnu, case hors zone, deux pièces sur une case, ruleset sans composition, **identifiants déterministes**, lecture d'une équipe venue de l'extérieur, transposition d'une zone à l'autre               |
| `packages/core/src/scenarios/ridge.test.ts`      | `ridge-1` : zones franchissables et assez larges, symétrie centrale, **aucune ligne de vue entre les zones**, équipes par défaut valides formant une position, transposition A → B                                                    |
| `packages/core/src/scenarios/breach.test.ts`     | `breach-1` : carte des nouvelles parties, zones franchissables, symétrie centrale cases manquantes comprises, **aucune ligne de vue entre les zones**, équipes par défaut valides                                                     |
| `packages/core/src/rulesets/rulesets.test.ts`    | Versions anciennes chargeables **avec leurs règles et portées**, version courante avec prise, échec et nulles, version inconnue refusée                                                                                               |

`packages/core/src/testing.ts` fournit `definePiece()` (qui renvoie un
`ConfigurablePieceType`), `testRuleset()` (sans prise), `chessRuleset()` (avec prise, échec et
nulles, ou les règles fournies) et `placePiece()`. **Il n'est pas réexporté par
`index.ts`** : c'est du support de test, pas de l'API. Le roster provisoire partagé par le
client et le serveur vit dans `pieces/roster/`, pas ici.

## Non implémenté

Tout ce qui suit est listé comme ouvert en section 10 de `docs/design.md` et **n'a
volontairement pas été codé** : piège à déclenchement différé (et la file de résolution
différée qu'il suppose ; le piège au contact, lui, est en place),
roster de pièces définitif, téléporteurs, poussée, objets bloquant la LOS. L'attaque à
distance différée, elle, est écartée depuis le 2026-10-27 (section 3.2).

La hiérarchie `PieceType` est le point d'entrée prévu pour plusieurs d'entre eux : une
vision particulière se code en redéfinissant `canSee()`, une prise particulière en
redéfinissant `capturesFrom()`. Mais **avant d'implémenter l'un d'eux**, relire la section 6
de `docs/design.md` (pistes déjà écartées) et `docs/implementation-notes.md`
(interprétations non validées).

## `scenarios/` — les positions de départ

| Fichier                 | Rôle                                                                                                                                                                                              |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scenarios/scenario.ts` | Le type `Scenario` : un nom, une fabrique de `Board`, des pièces fixes, et un `Deployment` optionnel                                                                                              |
| `scenarios/demo.ts`     | `demo-0`, la carte de démonstration à position fixe, **provisoire** — gardée pour les parties déjà jouées                                                                                         |
| `scenarios/ridge.ts`    | `ridge-1`, la carte des nouvelles parties jusqu'au 2026-11-20, à déploiement, **provisoire** — gardée pour les parties déjà jouées et le site                                                     |
| `scenarios/breach.ts`   | `breach-1`, 9 × 9, la carte des nouvelles parties le 2026-11-20 avant `breach-2`, à déploiement, **provisoire** — gardée pour les parties déjà jouées                                             |
| `scenarios/breach-2.ts` | `breach-2`, 11 × 11, la carte des nouvelles parties depuis le 2026-11-20, à déploiement, **provisoire**                                                                                           |
| `scenarios/index.ts`    | Le registre : `scenarioFor()`, `DEFAULT_SCENARIO` (`breach-2`), et `frozenScenario(name, snapshot)` — la carte figée d'une partie, ou celle du registre pour une partie d'avant les cartes figées |
| `scenarios/snapshot.ts` | `ScenarioSnapshot` (nom, cases, position fixe, déploiement — sérialisable) et `snapshotScenario()`. Une partie fige sa carte ainsi à sa création (docs/architecture.md section 1)                 |

**`ridge-1`** (14 × 10) : une arête en diagonale d'un bord à l'autre, haute de 3 avec un col
de hauteur 1 en son milieu, sépare deux zones de 4 × 4 en coins opposés. La carte est
**symétrique par rapport à son centre**, zones et équipes par défaut comprises. L'arête
coupe toute ligne de vue entre les deux zones — col compris, un obstacle à hauteur du
regard bloquant (`implementation-notes.md` point 11) : le placement de chacun reste caché à
l'autre jusqu'au premier contact, sans mécanique dédiée (`docs/design.md` section 7). Un
test le vérifie case à case.

**`breach-1`** (9 × 9, depuis le 2026-11-20) : un plateau dans l'esprit de la maquette de
l'ATH (`docs/mockups/ath/`) — coins relevés en gradins, reliefs épars, deux cases manquantes
au bord. Ses blocs de hauteur 3 dessinent au milieu une ligne brisée qui coupe toute vue
d'une zone à l'autre (choix du porteur du projet : le placement reste caché, comme sur
`ridge-1`) ; on la franchit par ses trouées, au niveau du sol. Les zones sont les deux
rangées de chaque bord (18 cases). Symétrique par rapport à son centre, zones et équipes
par défaut comprises ; `breach.test.ts` vérifie la symétrie et l'absence de vue case à
case.

**`breach-2`** (11 × 11, depuis le 2026-11-20) : `breach-1` élargie de deux cases dans
chaque sens et dénouée à la demande du porteur du projet — plus aucun bloc de hauteur 3,
des murets d'un niveau et quelques rebords de deux. Un muret d'un niveau suffit à couper la
vue entre deux pièces au sol (regard à un niveau au-dessus de la case) : la brèche, faite
de murets décalés, cache toujours chaque zone à l'autre. Les zones sont les deux rangées
planes de chaque bord (22 cases) ; l'équipe par défaut y met un trappeur au centre.
`breach.test.ts` vérifie les deux cartes.

Un scénario vit dans `core` pour la même raison que le roster
(`implementation-notes.md` point 12) : **le client dessine la carte sur laquelle le serveur
calcule**, et deux définitions séparées finiraient par diverger — le client afficherait
alors un plateau qui n'est pas celui de la partie. Ce n'est pas du contenu acté pour
autant : aucune carte ne l'est (`docs/design.md` point ouvert 5).

`board` est une fabrique et non une valeur, pour que deux parties ne dépendent jamais d'une
même instance partagée. Comme le registre de rulesets, **ne jamais en retirer une entrée**
tant qu'une partie peut la référencer : elle est figée à la création et rejouée à
l'identique lors de la reconstruction depuis le log.

## `team.ts` — le déploiement

Chaque joueur compose son équipe et la pose dans **sa zone** avant le premier tour
(`docs/design.md` section 7, point ouvert 5 tranché : un choix libre dans une zone par
camp, définie par la carte).

| Fonction                                  | Rôle                                                                                                                                                                                                       |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `validateTeam(ruleset, zone, entries)`    | `Result` : types connus, une case de la zone par pièce, quotas **exacts** de chaque rôle (`Ruleset.team`). Erreurs : `no-team-rules`, `unknown-kind`, `outside-zone`, `same-tile`, `wrong-count`           |
| `deployTeams(ruleset, deployment, teams)` | Les pièces de départ des deux camps, ou le camp fautif et son erreur. **Identifiants tirés de l'ordre des entrées** (`a-0`… `b-7`) : rien d'aléatoire, rejouer le déploiement reconstruit la même position |
| `translateTeam(entries, from, to)`        | Transpose une équipe case pour case d'une zone à l'autre (la i-ème case de `from` devient la i-ème de `to`)                                                                                                |
| `teamForSide(deployment, entries, side)`  | Une équipe écrite pour le camp A, posée pour `side` : c'est ainsi qu'un preset sert quel que soit le camp tenu                                                                                             |
| `parseTeam(value)`                        | Lit la **forme** d'une équipe venue de l'extérieur (message, requête, ligne de base) : liste d'au plus 64 `{ kind, coord: { x, y } }` à coordonnées entières ; `undefined` sinon                           |

`Deployment` (`{ zones, defaultTeams }`) est porté par la carte (`Scenario.deployment`) ;
`defaultTeams` est l'équipe posée pour qui n'a rien validé à temps. **Les zones des deux
camps se correspondent case pour case** (celle de B est l'image de celle de A), condition de
`translateTeam()`. `validateTeam()` est la seule règle : le serveur l'applique à ce que le
client envoie, le client à son brouillon, sans la redéduire.

## `rulesets/` — le registre des versions

`rulesetFor(version)` rend le ruleset d'une version, et lève si elle est inconnue ;
`CURRENT_RULESET_VERSION` est celle des nouvelles parties (`provisional-5` : composition
1 roi, 3 à capacité, 2 pions, prise, échec et nulles, trappeur, et déplacements proches des
échecs — roi étendu, fou, tour, pion de deux pas). `provisional-4` (roi et pion d'un pas,
éclaireur et trappeur), `provisional-3` (les mêmes, sans trappeur), `provisional-2`
(même composition, anciennes portées, sans prise), `provisional-1` (1, 3, 4 pions) et
`provisional-0` (sans composition) restent chargeables pour rejouer les parties qui les
référencent. Le registre vit dans `core` et non plus dans le serveur : le
client doit appliquer la version de la partie qu'il joue, qu'il lit dans `welcome`.
