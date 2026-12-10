# Occulis — Règles actées

C'est un document de game design : l'infrastructure est dans `docs/architecture.md`, le code dans `docs/technical/`.

> Numérotation d'origine de `docs/design.md` conservée dans les titres : « section 5.1 » désigne toujours le § 5.1, désormais dans le fichier indiqué par la [table de correspondance](../design.md).

Les points ouverts sont dans [open-points.md](open-points.md), les idées écartées dans [history.md](history.md).

## 1. Pitch

Un jeu de plateau tactique compétitif 1v1 en ligne, en vue isométrique 2D, en pixel art léger, mystique et cryptique (section 8.1 — l'intention de départ, « supra minimaliste, style traits, très chill », a été refondue à la demande du porteur du projet). Il reprend le squelette conceptuel des échecs — un roi à protéger, victoire par mat quand il n'a plus aucune parade — mais casse le plateau plat 8x8 au profit d'une carte à géométrie libre, avec hauteur, murs, ligne de vue (LOS) et fog of war façon Dofus/XCOM. Les pièces ont des capacités au-delà du simple mouvement échiquéen.

Nom du projet : Occulis (voir section 8 — nom retenu avec réserve documentée).

## 2. Piliers de design (non négociables, validés)

- Compétitif 1v1 direct, pas de leaderboard, pas de local multiplayer. (Un Elo existe — départ 1200, K = 32, parties de la file rapide seulement — pour situer un adversaire à l'annonce de la partie ; aucun classement n'en est tiré.)
- Info et calcul plutôt que réflexes : tour par tour alterné, temps de réflexion illimité pour l'instant. Seule l'absence est bornée : un joueur sans connexion pendant 30 s perd par forfait (un rechargement de page le rassoit à temps), et quitter une partie l'abandonne. Ce n'est PAS un jeu en temps réel malgré une confusion de vocabulaire en cours de discussion (voir section 6, itération sur le tour).
- Peu de règles, profondeur émergente — esprit échecs plutôt que tactics-RPG à kits de pouvoirs complexes. Chaque ajout de mécanique doit être pesé contre ce principe.
- Différenciation des pièces par capacité/mouvement, jamais par robustesse (pas de PV).
- DA minimaliste, dessin procédural en traits (pas de sprites bitmap), cohérent avec un rendu type Canvas/WebGL.
- Validation du fun prévue par beta avec vrais testeurs, pas par calibration solo.
- Vigilance sur les conflits de nom/marque (leçon tirée du rejet de "Lettris").

## 3. Règles de capture — état validé

- **Un tour, une action (décision du 2026-10-27).** À son tour, un joueur fait agir une seule pièce, qui se déplace **ou** utilise une capacité, jamais les deux. Cela vaut pour toutes les capacités.
- **On ne peut pas passer son tour (décision du 2026-10-27).** Chaque tour, une pièce se déplace ou utilise une capacité.

### 3.1 Attaque de mêlée (règle de base, toutes les pièces)

- Capture instantanée, façon échecs classiques : une pièce capture en **arrivant sur la case** d'une pièce adverse, pour toutes les pièces (précisé le 2026-10-27). Une pièce alliée bloque toujours : on n'entre jamais sur sa case.
- Choisi après avoir écarté un modèle 100% différé, jugé trop complexe (calcul de mat généralisé à chaque capture) et trop lent en rythme de jeu.
- **Implémentée le 2026-11-16** (ruleset `provisional-3`), après avoir été suspendue le temps de reconstruire la géométrie du jeu. La capture étant un déplacement, elle suit les règles de hauteur du déplacement (section 5.3), et une pièce prise ne se traverse pas. Le joueur ne déclare pas la prise : il désigne la case, et la position dit s'il y avait une pièce. Les parties créées sous les rulesets antérieurs se rejouent sans prise.

### 3.2 ~~Attaque à distance~~ — écartée le 2026-10-27

**Pas d'attaque à distance : toutes les captures se font en mêlée** (3.1). Le modèle différé et télégraphié qui la décrivait (zone déclarée, résolution au tour suivant, file par ordre de déclaration) est archivé avec la raison de son abandon dans [history.md](history.md), itération 6.

### 3.3 ~~Point ouvert non résolu~~

Sans objet depuis l'abandon de l'attaque à distance : voir [open-points.md](open-points.md) § 3.3, barrée.

## 4. Pièges

- **Première capacité de pièce, décidée par le porteur du projet le 2026-11-20** (ruleset `provisional-4`) : une nouvelle pièce à capacité, le **trappeur**, pose un piège **à la place** de se déplacer (un tour, une action — section 3).
- **Pose** : sur une case voisine (huit directions), libre, pas plus haute que la sienne. **Un seul piège actif par trappeur** : il en repose un dès que le premier s'est déclenché.
- **Effet** : la pièce adverse qui s'arrête sur le piège est **prise**, et le piège disparaît. **Le roi aussi** : la partie est alors gagnée par le camp du poseur (« victoire par piège »).
- **Visibilité** : **invisible pour l'adversaire jusqu'à son déclenchement**, où les deux camps l'apprennent (journal). L'adversaire qui voit le trappeur sait qu'il a exercé sa capacité, jamais où. Ferme le point ouvert 11 pour ce piège ; un futur piège volontairement visible reste possible.
- Conséquence du fog : aucune légalité ne dépend d'un piège adverse — sinon la liste des coups trahirait sa case. On peut donc entrer sur un piège caché, et un piège ne compte pas comme une menace pour l'échec.
- **Reste une idée** : le piège à déclenchement différé (après X tours si une pièce est dedans), qui supposerait une file de résolution différée, non implémentée. Interprétations encodées : [implementation-notes.md](../implementation-notes.md) n° 37.

## 5. Ligne de vue (LOS), hauteur, fog of war

### 5.1 Décision fondatrice

Le plateau n'est pas un simple array de valeurs (1 = mur, 2 = pièce...), mais une grille où chaque case est un objet de données incluant au minimum une hauteur. La LOS est calculée par raycast 2D classique (type Bresenham) entre l'émetteur et la cible, en comparant à chaque case traversée la hauteur de l'éventuel obstacle à la hauteur interpolée de la ligne de visée. Pas besoin de moteur 3D réel — un raycast 2D + comparaison de hauteur par case suffit à tout ce qui est décrit ci-dessous.

### 5.2 Distinction fondamentale : Visibilité ≠ Portée

- Visibilité (LOS) : détermine ce qui est affiché à l'écran du joueur. Une pièce hors LOS n'est même pas rendue (fog of war confirmé — voir 5.4).
- Portée : détermine ce qui peut être effectivement atteint/attaqué. Une pièce peut être vue sans être atteignable.
- Une pièce ne peut pas voir un élément derrière un mur, ni un élément positionné sur un mur (si elle-même n'est pas en hauteur). Si elle grimpe sur le mur, elle peut voir plus loin, mais toujours pas à travers un autre mur.
- **Une pièce occulte, comme aux échecs — tranché.** Une pièce coupe la ligne de vue _et_ la ligne de déplacement, sans distinction de camp : on ne voit pas derrière elle, on ne la traverse pas, on ne va pas sur sa case. Trois précisions actées avec la règle :
  - **Alliées comprises.** Si seules les pièces adverses occultaient, la ligne de vue cesserait d'être symétrique entre les deux camps — un joueur verrait l'autre sans être vu. C'est un invariant du moteur, il prime.
  - **Une pièce vaut un mur d'un niveau posé sur sa case.** L'occultation reste donc cohérente avec la hauteur : deux pièces au même niveau se masquent mutuellement ce qui est derrière elles, mais une pièce perchée voit par-dessus une pièce restée en contrebas. Une pièce occupe exactement la hauteur d'où elle regarde.
  - La pièce qui bloque reste, elle, parfaitement visible : elle n'occulte que ce qui est _derrière_ elle. **Précisé le 2026-10-21** : est visible toute pièce qui est le premier obstacle d'un regard porté dans la portée, même quand le regard direct vers sa propre case est coupé ailleurs (le tracé des lignes n'est pas transitif). Sans cela, l'ombre d'une pièce cachée trahissait sa place à qui recalculait sa vue.

### 5.3 Règles de hauteur (déplacement)

Réécrite le 2026-10-27, avec les décisions du porteur du projet.

- **Style de déplacement** : proche des échecs (lignes droites et diagonales), ou très courte portée.
- **Déplacements proches des échecs (porteur du projet, 2026-11-24, ruleset `provisional-5`)** : le **roi** se déplace comme aux échecs, avec une case de plus uniquement en ligne droite (1 case en diagonale, 1 ou 2 en ligne : un rond de pixels autour de lui) ; le **fou** glisse en diagonale et la **tour** en ligne droite, sans limite, comme aux échecs — ce sont des pièces basiques, sans capacité, qui remplacent l'éclaireur parmi les pièces à capacité aux côtés du trappeur ; le **pion** se déplace de deux cases en carré (deux pas dans toutes les directions). Une pièce qui glisse ne contourne rien : elle s'arrête avant le bord, une case infranchissable, une pièce qu'elle ne prend pas ou une case qui monte, et sur la pièce qu'elle prend. Elle ne grimpe d'un niveau que sur la première case d'une ligne, comme unique mouvement. Le trappeur est inchangé. Chiffres provisoires, comme le roster.
- La hauteur n'affecte jamais la portée horizontale : elle affecte la LOS et le déplacement.
- **Un déplacement long ne comporte aucune montée, même d'un niveau.** Descendre est libre et sans limite ; un chemin à plat n'arrête pas le déplacement. Dès qu'un pas du chemin monterait, le mouvement s'arrête avant lui. Exemple : depuis une case de hauteur 8, une pièce peut aller sur une case de hauteur 6 si aucune case du chemin n'est plus haute que la précédente ; le chemin 8 → 5 → 6, qui remonte, est interdit. C'est déjà le comportement de `movement.ts`.
- **Grimper est une capacité de toutes les pièces** (décision du 2026-10-27, conforme au code). Monter d'un niveau coûte un déplacement complet par niveau, et nécessite d'être préalablement collé au mur/à la pente. Exemple : une pièce à côté d'un mur de hauteur 3 doit d'abord s'y coller, puis monter de 1, puis 1, puis 1 (plusieurs tours).
- **Capture d'une pièce sur une case plus haute (décision du 2026-10-27)** : la capture est un déplacement, elle suit donc exactement les règles ci-dessus — un déplacement long ne monte pas, grimper d'un niveau reste possible aux mêmes conditions. Une capture faite par une capacité est bornée par la portée et la ligne de vue de cette capacité.
- **Retirés le 2026-10-27** : l'atteignabilité en mêlée entre cases adjacentes de hauteurs différentes, avec son asymétrie (la pièce haute atteignait la basse, pas l'inverse), et la conséquence « la hauteur protège contre les attaques à distance ». La capture se fait désormais en arrivant sur la case (3.1) et il n'y a plus d'attaque à distance (3.2) : ces deux règles n'ont plus d'objet.

### 5.4 Fog of war — confirmé

- Oui, fog of war actif : une pièce hors LOS n'est pas affichée au joueur adverse.
- Nécessite une distinction technique (pour plus tard, hors scope design) entre état réel du jeu (serveur autoritaire) et état "connu" par chaque joueur (dernière position vue, à afficher en style estompé/fantôme plutôt que simplement effacée).
- Implication straight : le serveur doit être autoritaire et ne jamais transmettre au client les données hors LOS de ce joueur (sans quoi le fog of war est contournable via les devtools navigateur).

### 5.5 Spectateurs — décision du porteur du projet

- Un ami peut regarder une partie en cours, **du côté de son ami et de ce côté seulement**, en direct : il reçoit exactement la vue du joueur suivi (sa LOS, ses fantômes), jamais la position complète ni la vue adverse. Ainsi un spectateur ne sait rien que le joueur ne sache déjà — il n'a aucun avantage à lui souffler.
- Réservé aux amis, et **désactivable** par chaque joueur (réglage du profil).
- Un joueur ne regarde jamais sa propre partie, ce qui lui montrerait la vue d'en face.
- Écartés : la vue complète en différé, et la vue complète réservée au replay.
- Limite assumée : un tiers ami **des deux** joueurs peut regarder chaque camp dans deux onglets et souffler la position de l'un à l'autre. La seule parade est le refus des spectateurs.

## 7. Déploiement et fin de partie

- Phase de déploiement : chaque joueur place ses pièces sur des cases prédéfinies avant le début de la partie.
- Le déploiement suit la règle générale de LOS : si les zones de déploiement des deux joueurs n'ont pas de ligne de vue mutuelle au départ (probable par design de carte), le déploiement est de facto caché à l'adversaire — pas de mécanique de dissimulation dédiée, ça découle naturellement du système de LOS/FOW déjà en place.
- **Tranché (porteur du projet) : un choix libre au sein d'une zone.** Chaque carte définit une zone de déploiement par camp ; chaque joueur y pose librement ses pièces, dans un temps limité (90 s — à l'échéance, son placement s'il est complet, sinon celui par défaut de la carte). Le déploiement des deux joueurs est simultané et caché par la seule LOS.
- **Composition d'équipe (porteur du projet, 2026-10-27) :** un roi, trois pièces à capacité, deux pièces de base (« pions »), soit six pièces. Elle remplace 1/3/4 pour des parties plus rapides, et reste ouverte à modification. Les quotas sont portés par le ruleset, donc versionnés par partie. Les types et capacités des trois pièces à capacité restent à définir (point ouvert 12) : il n'existe aujourd'hui qu'une pièce à capacité, l'éclaireur, que l'on peut donc prendre trois fois. **Le joueur compose lui-même son équipe** dans ces quotas, comme le fait déjà le constructeur d'équipe (décision du 2026-10-27).
- **Promotion (2026-10-27) :** seuls les pions se promeuvent, sur une case de promotion définie par la carte. La pièce obtenue sera décidée plus tard : une des pièces de l'équipe, ou une pièce spéciale plus forte encore. Ce que l'adversaire voit de la promotion n'est pas décidé (point ouvert 15).
- **Types adverses (2026-10-27) :** les types des pièces adverses sont connus avant la partie, jamais leurs positions. Le mécanisme de révélation n'est pas défini (point ouvert 16).
- **Cartes (2026-10-27) :** de taille similaire, avec moins de murs.
- **`breach-2` (2026-11-20) :** la carte des nouvelles parties passe à 11 × 11 (deux cases de plus dans chaque sens) avec un relief plus bas et plus épars, sans plus de verticalité (demande du porteur du projet). Les zones de déploiement restent cachées l'une de l'autre.
- Point ouvert, à noter pour le level design futur : chaque carte doit décider consciemment si les zones de déploiement des deux joueurs ont LOS mutuelle ou non — c'est un paramètre de conception de carte, pas une règle générale.
- Roi : gardé simple pour l'instant (mouvement/règles standards, pas de spécificité), avec possibilité d'évolution plus tard.
- Fin de partie : abandon possible, et égalité/nulle prévue "de la même manière qu'aux échecs, plus aucun coup possible sans attaque à part entière" — interprété comme un pat classique (aucun coup légal du tout, ni déplacement ni attaque). Point explicitement reporté par le porteur du projet : aucune décision prise sur une éventuelle règle anti-blocage/anti-répétition (équivalent de la règle des 50 coups aux échecs), pour éviter des parties qui tournent en rond sans jamais qu'aucun roi ne soit menacé.
- **Condition de victoire (2026-10-27, précisée le 2026-11-16) :** elle dépend du mode de jeu. Pour le mode actuel, c'est le **mat** (7.1), décidé le 2026-11-16 ; d'autres modes pourront en avoir une autre.
- **Portées resserrées pour le mat (2026-11-16) :** roi 1 pas, pion 1 pas, éclaireur 3 pas, visions inchangées (ruleset `provisional-3`). Chiffres provisoires, comme le roster ; ils existent pour qu'un mat soit constructible, pas pour équilibrer.

### 7.1 Mise en échec et mat — « échecs strict »

> **Rétablie le 2026-11-16** (ruleset `provisional-3`), confirmée telle quelle par le porteur du projet. Elle avait été retirée le 2026-09-09 : avec les portées démesurées du roster provisoire (éclaireur 6 pas, roi 3), le roi était en échec quasi permanent et le mat tombait aussitôt. Elle revient avec des portées resserrées (section 7). Les parties créées sous les rulesets antérieurs se rejouent sans elle.

Décision actée : **un coup qui laisse son propre roi capturable au tour suivant est illégal, exactement comme aux échecs — y compris quand la menace est hors de la ligne de vue de son auteur.**

Deux autres lectures avaient été posées et sont écartées :

- _Illégal seulement si la menace est visible._ Aucune fuite d'information, mais la légalité d'un coup dépendrait alors de la connaissance du joueur : `packages/core` aurait dû prendre un `PlayerKnowledge` en paramètre, et le mat serait devenu « aucune parade parmi les menaces connues » — une notion différente pour chaque camp.
- _Jamais illégal (capture du roi)._ La partie se termine à la capture effective du roi. Le plus simple, mais le pilier « victoire par mat » de la section 1 disparaît : il n'y aurait plus de mat, seulement des captures.

Conséquence assumée : le moteur peut refuser un coup à cause d'une menace que le joueur ne voit pas, ce qui lui apprend indirectement qu'elle existe. C'est le prix payé pour garder une notion de mat unique et symétrique. La vue transmise à un joueur porte donc un drapeau `check` pour son propre roi — jamais pour celui de l'adversaire, qui trahirait sa position.

Le mat en découle sans règle supplémentaire : plus aucun coup légal **et** roi menacé = mat ; plus aucun coup légal et roi hors de danger = pat.

Conséquence d'information, actée : **le serveur transmet à chaque joueur la liste de ses coups légaux.** Elle est calculée sur la position réelle, donc elle révèle d'un coup que des menaces invisibles le contraignent. C'est assumé pour deux raisons. D'abord, la même information s'obtient déjà en tâtonnant, puisqu'un coup refusé ne consomme pas de tour : la liste abaisse l'effort, pas le secret. Ensuite, sans elle l'interface est condamnée à mentir — un client qui ne voit qu'un camp ne peut ni deviner les menaces cachées, ni savoir qu'une pièce invisible barre la route d'un attaquant qu'il voit ; il proposerait donc des coups refusés et en cacherait d'acceptables.

### 7.2 Nulles anti-blocage — les deux règles

> **Rétablies le 2026-11-16** avec la capture et le mat (ruleset `provisional-3`) : triple répétition, et 60 actions sans prise (30 par camp). Elles avaient été retirées avec la capture, sans laquelle la seconde serait devenue une limite de tours déguisée.

Le point était explicitement reporté (« éviter des parties qui tournent en rond sans jamais qu'aucun roi ne soit menacé »). Décision actée : **les deux règles des échecs modernes, et toutes deux automatiques.**

- **Triple répétition** : la même position atteinte trois fois met fin à la partie. Une position, c'est la disposition des pièces _et_ le camp au trait ; les pièces y sont identifiées par leur camp et leur type, pas par leur identifiant — deux éclaireurs d'un même camp qui échangent leurs cases rendent bien la même position.
- **Coups sans capture** : au-delà d'un certain nombre d'actions sans qu'aucune pièce ne tombe, la partie est nulle. C'est cette règle qui couvre le vrai risque décrit plus haut, celui d'une partie qui tourne en rond en variant légèrement.

Automatiques et non proposées : deux joueurs obstinés pourraient sinon bloquer indéfiniment, ce qui est précisément ce qu'on cherche à empêcher.

Conséquence sous fog of war, assumée : la répétition porte sur la position **réelle**, tenue par le serveur. Un joueur peut donc voir tomber une nulle qu'il ne voyait pas venir, faute de connaître les positions adverses. L'alternative — une répétition mesurée sur ce que chaque joueur connaît — donnerait deux comptes différents et une règle non symétrique.

Le seuil de la seconde règle n'est **pas** un équilibrage : aucun roster n'est acté, donc aucune valeur ne peut l'être. La valeur encodée est un point de départ, isolé dans une constante.

## 8. Choix technique

- Stack retenue : rendu 2D isométrique via WebGL (probable PixiJS ou équivalent), en JavaScript/TypeScript. Pas Unity, pas de moteur 3D.
- Justification : la DA est un dessin procédural en traits (pas de sprites bitmap), la charge de calcul du jeu est négligeable (grille de quelques dizaines de cases, mise à jour au tour par tour, pas de temps réel), et le web offre nativement la portabilité (Steam via wrapper type Electron, desktop natif via Electron/Tauri, mobile via Capacitor) qu'un moteur bas niveau n'offre pas gratuitement.
- Rotation du plateau (isométrique, smooth) : jugée facile — c'est un recalcul de projection matricielle appliqué aux coordonnées logiques de chaque case/pièce, avec interpolation d'angle pour le smooth. Pas de rotation de sprites, du pur calcul géométrique cohérent avec un rendu procédural.
- Occlusion/fantôme de LOS (pièce partiellement cachée, ou visible en mémoire estompée) : reconnu comme un vrai morceau de développement (pattern connu en RTS/tactics — "fog of war memory"), nécessitant de séparer clairement état réel du jeu (serveur) et état "connu" par le joueur (dernière position vue). L'interaction avec la hauteur (occlusion partielle par un obstacle plus bas que la pièce) est identifiée comme le point le plus délicat, à traiter d'abord en pure logique/données avant de s'attaquer à l'habillage visuel.
- C++ : envisagé un temps pour la performance et la portabilité (Steam, mobile, app native), ces deux justifications ont été démontées (charge de calcul du jeu négligeable pour justifier du C++ ; le web est en réalité plus portable "gratuitement" que du C++ brut sur mobile/mutliplateforme). La vraie motivation identifiée était un objectif d'apprentissage du langage, assumé comme tel. Décision actée : le C++ est explicitement reporté à plus tard, sur un projet dédié plus petit et mieux adapté à l'apprentissage, découplé du développement d'Occulis. Possibilité d'un portage futur du moteur en C++ une fois le langage maîtrisé et le game design stabilisé — mais pas maintenant.
- Recommandation actée : séparer dès le début la logique de jeu (règles, calcul LOS, résolution des tours) du rendu (WebGL/PixiJS), pour faciliter un éventuel portage futur.
- **Versions des règles et du protocole** (`docs/architecture.md` section 1) : une partie se joue jusqu'au bout sous le ruleset avec lequel elle a commencé, même si un déploiement en publie un nouveau entre-temps, et sa carte est figée à sa création. Le format des messages porte, lui, un numéro de version : un client d'une autre version est refusé à la connexion et invité à se mettre à jour, plutôt que de jouer avec des règles qui divergent de celles du serveur.

### 8.1 Direction artistique et caméra — décisions provisoires

Ces points ont été arrêtés lors de l'implémentation du moteur de rendu, puis la direction
artistique a été refondue à la demande du porteur du projet. Ils restent **provisoires**,
et sont consignés ici pour que le code ne soit pas la seule trace d'une décision de DA.

- **Direction : un pixel art léger, mystique et cryptique.** Inspirations données par le
  porteur du projet : _Animal Well_, _Helix: Descent n Ascent_, _Void Stranger_ et
  _Octopath Traveler_. On en retient : des pixels **visibles mais très fins** (un pixel du
  plateau couvre deux pixels physiques, quel que soit l'écran) ; des animations
  **jamais saccadées**, à la manière d'Octopath — la matière est en pixels, le mouvement et
  la lumière restent continus (glissements interpolés à chaque image, lueurs qui respirent,
  vignettage en pleine résolution par-dessus le plateau) ; des noirs profonds et un os, avec des lueurs saturées et rares, à la manière d'Helix et de Void Stranger ; et un
  décor cryptique qui ne veut rien dire — un sceau gravé sous le plateau qui tourne très
  lentement, des poussières en suspension. Ce qui a été écarté : le pixel art « gros
  grain », et toute animation par paliers.
- **Plusieurs propositions, comparées par le porteur du projet.** Trois thèmes coexistent,
  choisis depuis le menu et en pleine partie (bouton « Design ») : _Obsidienne_ (le noir de
  Void Stranger, neutre et sévère), _Reliquaire_ (le noir chaud d'Animal Well, or ancien,
  lucioles, sceau tournant) et _Astral_ (le ciel d'Helix, constellations, étoiles filantes,
  nuées). Retours du porteur ayant motivé cette étape : le fond doit être **plus noir et
  moins bleuté** que la première refonte (violet-noir, écartée) ; **la voûte d'étoiles est
  retenue** comme marqueur du ton cryptique et poétique, présente dans les trois ; **le sceau
  qui tourne autour du plateau reste à juger** — il n'est allumé que dans Reliquaire. Le
  choix entre les trois n'est pas tranché.
- **Chaque action s'anime comme dans un jeu d'action.** Rien n'apparaît ni ne disparaît
  d'un coup : la ligne de vue se **déploie** depuis les pièces en vague, case par case, et se
  retire d'un bloc ; le plateau monte du vide à l'entrée de la partie ; une pièce
  sélectionnée s'élève sous une colonne de lumière et ses destinations s'ouvrent en
  cascade ; un déplacement est un saut en arc suivi d'images rémanentes, qui retombe dans
  une onde et des étincelles ; un adversaire qui entre dans la vue se matérialise. Tout est
  coupé sous « mouvement réduit ». Ces animations ne lisent que la vue que le serveur a
  transmise : elles mettent en scène l'information, elles n'en révèlent aucune.
- **Une fenêtre qu'un clic ouvre se déplie.** Seules les fenêtres que le joueur ouvre
  par un clic s'animent ainsi — réglages, fenêtres modales, messages qui suivent un geste.
  Un cadre d'un pixel part d'un point et s'étire jusqu'aux bords de la fenêtre en la
  dévoilant, puis s'efface ; à la fermeture, il se replie vers ce point. Le point est **la
  souris** quand la fenêtre est posée à côté de ce qu'on a cliqué (les réglages sous
  l'engrenage), **le centre de la fenêtre** sinon (une modale au milieu de l'écran, un
  message dans son coin) ou quand on l'a ouverte au clavier. Le geste est volontairement
  minimal et court (220 ms). Trois propositions l'ont précédé, écartées par le porteur du
  projet : une nuée de petits carrés blancs éclose du centre (trop chaotique), un balayage de
  carrés depuis le coin le plus proche de la souris, puis un « œil qui s'ouvre » (un trait de
  lumière qui s'écarte en deux paupières tramées) — trop chargé. **Les écrans du parcours ne
  s'ouvrent pas ainsi** — menu principal, compte, attente, ATH de partie, bandeau
  d'usurpation —, à sa demande : ce ne sont pas des fenêtres qu'on ouvre, et
  l'on y revient sans cesse. **Une exception : l'entrée dans la recherche ou la
  création d'une partie** passe sous le voile tramé du changement de thème (ci-dessous).
  Les pages entières gardent le fondu entre pages. Le design et la
  langue se règlent dans une petite fenêtre de **réglages**, ouverte par un engrenage à côté
  du lien vers le compte.
- **Le voile tramé est acté — ne pas y toucher.** Changer de thème fait passer sur l'écran un
  voile tramé (un pixel sur deux, couleur du vide) qui le balaie de gauche à droite en
  520 ms ; tout se repeint sous lui. Le porteur du projet l'a jugé **très bien : discret,
  bien que très visible**, et a demandé qu'on le garde tel quel et qu'il ne change jamais au
  détour d'une autre modification. C'est la référence des transitions : l'entrée dans la
  recherche ou la création d'une partie le reprend à l'identique (le menu bascule sur
  l'attente sous le voile). Sa feuille et ses durées sont verrouillées par un test
  (`apps/web/src/ui/veil.test.ts`) ; le changer demande son accord explicite.
- **Code couleur : le vide porte la matière, l'os porte la géométrie, les lueurs portent
  l'état de jeu.** Le terrain est fait de faces sombres et pleines, aux arêtes d'os ; le fog
  of war et la hauteur se lisent par la **valeur** (le dessus s'éclaircit avec la hauteur,
  une case hors de vue est assombrie et tramée un pixel sur deux), jamais par une teinte.
  La couleur est réservée à l'information de partie (camps, sélection, coups légaux,
  menace) : une lueur signifie toujours quelque chose. La contrainte est verrouillée
  mécaniquement — une règle ESLint interdit toute valeur de couleur hors de
  `packages/ui/src/tokens.ts`, seul détenteur du code couleur, que le rendu PixiJS
  (`packages/board/src/theme.ts`) et la charte d'interface (`@occulis/ui`) partagent.
- **Faces pleines, et non plus filaire.** Le rendu filaire des débuts a été abandonné avec
  la refonte : les faces opaques rétablissent l'occlusion par surface (une pièce derrière
  un relief est cachée par une matière, plus seulement par l'ordre des traits), et c'est
  la lumière — face de falaise éclairée à gauche, d'ombre à droite — qui restitue le volume.
- **Une police pixel pour toute l'interface** (Tiny5, licence OFL), à des tailles multiples
  de 8 pour rester nette. Elle est servie par le client et préchargée avec le HTML : c'est la
  seule ressource que le premier écran attend, et il paraît directement dans cette police.
- **Rotation libre avec aimantation.** La rotation se fait au drag (bouton droit ou milieu),
  de façon continue, et s'aimante sur le quart de tour le plus proche au relâchement ; les
  flèches gauche/droite, comme les boutons de l'ATH, conservent le quart de tour direct. Conformément à la section 8, la
  rotation reste un recalcul de projection sur les coordonnées logiques : les quatre coins
  de chaque case sont projetés individuellement, ce qui garde le pavage jointif à n'importe
  quel angle intermédiaire.
- **Un coup se joue à la souris, et seulement à la souris** (décision du 2026-11-20).
  Cliquer une de ses pièces la sélectionne et fait apparaître ses destinations légales,
  cliquer une destination l'y déplace, cliquer une pièce adverse atteignable la prend
  (3.1) ; un clic droit sur n'importe quelle pièce — la sienne, une adverse en vue, un
  fantôme — ouvre sa fiche. La saisie des coordonnées au clavier (`1,6 2,5`) a été retirée
  : elle ne servait pas (voir history.md). La partie est **toujours arbitrée par le
  serveur** : il n'existe aucun mode local, et le client ne voit jamais que sa propre vue —
  conformément au pilier « pas de local multiplayer » de la section 2.
- **L'ATH de partie : la disposition « Bandeaux »** (décision du 2026-11-20, maquette
  `docs/mockups/ath/a-bandeaux.html`, préférée à « Coins » et « Registre »). En haut, les
  deux camps de part et d'autre du numéro de coup : pseudo, Elo et composition, le camp au
  trait allumé de sa couleur. Sous la plaque adverse, les amis qui regardent, le repli de la colonne, les réglages
  et l'abandon. À droite, la fiche de la pièce choisie puis le journal ; à gauche, les
  boutons de caméra ; en bas, la légende des lueurs, tant qu'une pièce est sélectionnée.
  L'échec et le départ de l'adversaire (avec le temps avant son forfait) s'annoncent sous le
  tour. Trois règles :
  - **la composition adverse est montrée avec ses pertes** : elle est connue dès le début
    de la partie (point ouvert 16) ; l'ATH ne donne que des types, jamais une position ;
  - **le journal dit les coups tels que le joueur les a vus** : un coup adverse hors de vue
    s'écrit « coup hors de vue », un coup à moitié vu met un « ? » à la place de ce qui a
    échappé (« Éclaireur ? → 1,3 ») ; la perte d'une de ses pièces est toujours connue ;
  - **le compteur de nulle sans prise (7.2) ne paraît qu'à l'approche du seuil**, vingt
    coups avant, en ambre.

  Le plateau n'allume pas de lueur propre aux montées : la légende n'en parle donc pas.

- **Chaque type de pièce a son glyphe** (décision du 2026-11-20) : une petite figure en
  pixels pleins — roi, éclaireur, pion —, la même sur le plateau, au déploiement, au rejeu,
  sur le site et dans l'ATH. L'obélisque commun des débuts reste dans le code, derrière un
  seul réglage (`PIECE_STYLE`, `packages/board/src/theme.ts`).
- **Le déplacement est animé, jamais instantané.** La pièce glisse d'une case à l'autre,
  hauteur comprise, avec départ et arrivée adoucis. L'action est appliquée à l'état
  immédiatement : seule la position à l'écran est interpolée, et le compte rendu du tour
  attend la fin du glissement.

- **On arrive sur un menu, pas sur une partie.** Le canevas reste masqué tant que le
  serveur n'a pas assis le joueur. Trois façons d'entrer en partie, toutes provisoires
  comme le reste de l'habillage : appariement rapide, création d'une partie qui rend un
  code de cinq caractères à transmettre, et entrée par ce code. Un code se lit à voix
  haute et se recopie à la main : son alphabet exclut les caractères que l'œil confond
  (`B I L O S Z 0 1 2 5 8`).
- **Le menu occupe toute la page (décision du porteur, 2026-12-10).** Plus de panneau centré :
  les trois entrées de jeu en grandes lettres à gauche, la partie rapide marquée du repère de
  sélection ; le plateau de la carte courante en fond à droite, dans sa position de départ vue
  du camp A, son camp éclairé et le reste sous le brouillard, sans animation ; les amis dans
  le coin bas. Les entrées à venir (Codex, Problèmes, Archives) sont affichées désactivées,
  sous le ruban de chantier de la charte, et ne promettent rien de plus que leur nom. Retenu
  parmi trois pistes (plateau en fond, trois colonnes, horizon et onglets).
- **Caméra : zoom et déplacement.** Molette pour zoomer vers le curseur, drag gauche pour
  déplacer la vue. Le facteur de zoom vit dans la projection et non dans la transformation
  du conteneur de rendu, afin que l'épaisseur des traits reste constante à l'écran quel que
  soit le niveau de zoom — une arête reste large d'un seul pixel du plateau.
  - **La vue reste sur le plateau (2026-11-22)**, comme sur une carte de Dofus : dézoomé au
    plus loin, le plateau entier tient dans ce que l'ATH laisse voir et ne se déplace plus ;
    zoomé, on le parcourt, sans jamais pouvoir en écarter le bord du bord de la zone libre.
- **La colonne de droite se replie (2026-11-22).** Un bouton à côté de l'abandon masque la
  fiche et le journal, comme le mode plein écran d'un échiquier en ligne : le plateau
  glisse au milieu de la place rendue. Le choix est retenu d'une partie à l'autre.
- **Vue de dessus (2026-11-20).** Le premier bouton de caméra, ou la barre d'espace,
  bascule le plateau en plan (maquette `docs/mockups/ath/vue-plateau.html`). En un seul
  geste de 480 ms, il tourne d'un huitième de tour pour que ses rangées s'alignent sur
  l'écran, ses cases se déplient en carrés et le relief s'aplatit. Le camp qu'on voyait
  devant soi reste en bas.
  - Le relief s'y lit sans faces : un rebord d'os sur chaque côté qui domine sa voisine, et
    la hauteur en points dans le coin de la case, un par niveau.
  - Les pièces s'y centrent sur leur case, au lieu de s'y tenir debout.
  - La caméra est figée et centrée sur le plateau entier : ni déplacement, ni rotation, ni
    zoom, et les autres boutons de caméra s'éteignent. On joue de la même façon.
  - Le bouton ou la barre d'espace ramènent la vue isométrique telle qu'on l'avait
    quittée : angle, zoom et déplacement compris.

## 9. Nom du projet

Nom retenu : Occulis.

Historique de la recherche de nom : plusieurs pistes explorées et écartées consciemment —

- Mots du dictionnaire purs (Parallax, Prescience, Vantage, Zenith, Apex, Meridian) : écartés car mal référençables (collision avec l'usage existant du mot) et/ou incompréhensibles comme nom de marque.
- Contractions inventées explorées autour de plusieurs racines : vision/occlusion (Occulis, Occulate, Rooculus...), hauteur/vantage (Vantrook, Vantly...), anticipation/prescience (Prescynt, Rookseer, Augur...), référence échecs directe (Occumate, Rookline, Rookshade...).
- "Occulis" retenu par préférence explicite malgré une vérification de disponibilité qui a révélé un risque non négligeable : pas de collision directe (aucun jeu/app nommé exactement "Occulis" trouvé), mais une forte proximité phonétique et orthographique avec "Oculus" (marque Meta/VR très connue) et avec plusieurs jeux existants au nom proche (Oculux, Occulto, Occlude, Ocellus, Oculist). Risque identifié : confusion en recherche vocale/bouche-à-oreille, et dilution SEO face à des marques établies sur le même champ lexical.
- Ce risque a été signalé explicitement et le porteur du projet a choisi de conserver "Occulis" en connaissance de cause.
- Recherche de marque déposée formelle et de disponibilité de domaine (.com/.gg) non effectuée à ce stade — à faire avant tout dépôt de nom ou achat de domaine officiel.
