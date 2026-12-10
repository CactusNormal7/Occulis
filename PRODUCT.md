# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Joueurs de jeux tactiques (Dofus, XCOM, Into the Breach et voisins) qui veulent du 1v1
compétitif court, au tour par tour, où l'on gagne par l'information et le calcul plutôt que
par les réflexes. Ils jouent sur ordinateur, à la souris, contre un adversaire en ligne : un
inconnu de la file rapide, ou un ami par code de salon ou par défi direct.

Autres publics confirmés par le dépôt : les testeurs de la beta, recrutés par le site
vitrine ; les administrateurs, qui suivent comptes et parties dans le back-office.

## Product Purpose

Occulis est un jeu de plateau tactique compétitif 1v1 en ligne. Il reprend le squelette des
échecs (un roi à protéger, victoire par mat) sur une carte à géométrie libre, avec relief,
murs, ligne de vue et brouillard de guerre.

Succès à ce stade : **valider le fun en beta**. De vrais testeurs jouent, reviennent, et
leurs retours tranchent les règles encore provisoires (roster, cartes, capacités). Le fun ne
se calibre pas en solo.

## Positioning

Le calcul des échecs, mais sans information complète : on ne voit que ce que ses pièces
voient, le relief cache et révèle, et une pièce adverse hors de vue n'existe pas à l'écran.
Le serveur applique le brouillard à la source, jamais le client : ce qu'on ne voit pas, on
ne peut pas le lire non plus.

## Operating Context

- Navigateur sur ordinateur ; un coup se joue à la souris seulement.
- Tour par tour alterné, temps de réflexion illimité. Seule l'absence est bornée : 30 s
  sans connexion font perdre par forfait, et quitter une partie l'abandonne.
- Entrées en partie : file rapide (avec Elo, sans classement affiché), salon privé par code
  de cinq caractères, défi d'un ami, et partie d'un ami regardée en spectateur.
- Avant la partie : composition de l'équipe dans les quotas, puis placement (90 s).
- Hors partie : profil, amis et messages, équipes préparées, rejeu des parties.
- Site vitrine séparé, dont l'unique objectif est l'inscription à la beta.

## Capabilities and Constraints

- Monorepo TypeScript : règles pures et déterministes (`packages/core`), serveur Cloudflare
  autoritaire (Durable Objects, D1), client Vite + PixiJS, charte Vue (`packages/ui`), site
  Astro.
- Tout texte affiché existe en anglais et en français.
- Règles, roster et cartes sont **provisoires** : rien ne s'équilibre dessus, et rien ne
  doit être présenté comme définitif. Les décisions vivent dans `docs/design/rules.md`, les
  questions ouvertes dans `docs/design/open-points.md`.
- Piliers non négociables : 1v1 direct, **pas de classement affiché**, pas de jeu local ;
  différenciation des pièces par capacité et mouvement, jamais par des points de vie ; peu
  de règles, profondeur émergente.
- Non décidé : roster définitif, modes de jeu au-delà du mat, tutoriel, date, prix.

## Brand Commitments

- Nom : Occulis, retenu avec une réserve de marque documentée (`docs/design/rules.md` § 9).
- Ton des textes : simple, factuel, sans slogan ni rythme publicitaire. Pas de points
  d'exclamation, pas d'emoji.
- Direction artistique en vigueur, provisoire : `docs/design/rules.md` § 8.1 et la charte
  `packages/ui` ; trois thèmes coexistent sans être tranchés. Le voile tramé du changement de
  thème est verrouillé.

## Evidence on Hand

- Un moteur de règles testé, des parties réelles rejouables, un scénario de démonstration
  joué par le vrai moteur sur le site (`apps/site/src/island/`).
- Aucun témoignage, aucun chiffre d'audience, aucune date de sortie ni prix : rien de tout
  cela ne doit être inventé.

## Product Principles

1. L'information est la ressource : tout ce qui est montré doit respecter le brouillard.
2. Le calcul plutôt que les réflexes : rien ne presse le joueur hors de l'absence.
3. Peu de règles visibles, profondeur émergente : chaque ajout se pèse contre ce principe.
4. Rien ne promet ce qui n'est pas décidé : ce qui n'existe pas encore est annoncé comme tel.
5. Les testeurs tranchent : le produit sert d'abord à faire jouer et à écouter.

## Accessibility & Inclusion

Chantier ouvert (tâche OCC-148) : daltonisme, contrastes, navigation des menus au clavier,
réduction des animations. `prefers-reduced-motion` est déjà respecté.
