import type { Messages } from "../messages.js";

export const codex: Messages["codex"] = {
  title: "Codex",
  lead: (version) => `Les règles en vigueur pour les nouvelles parties, ruleset ${version}.`,
  sections: { pieces: "Pièces", rules: "Règles" },
  sectionHints: { pieces: "Ce que fait chaque pièce", rules: "Comment se joue une partie" },
  back: "Retour au menu",
  perTeam: (count) => `${count} par équipe`,
  perTeamChosen: (count) => `${count} par équipe, au choix parmi celles-ci`,
  facts: { move: "déplacement", sight: "vue", climb: "grimpe", ability: "capacité" },
  sight: (range) => `${range} cases`,
  climb: "d'un niveau par tour, collée à la marche",
  abilities: {
    trap: "un piège sur une case voisine libre, pas plus haute que la sienne ; un seul actif à la fois",
  },
  move: {
    walk: (steps) => `${steps} pas dans toutes les directions, en contournant les obstacles`,
    walkStraight: (steps) => `${steps} pas en ligne droite, en contournant les obstacles`,
    straight: (reach) => `en ligne droite : ${reach}`,
    diagonal: (reach) => `en diagonale : ${reach}`,
    tiles: (count) => (count === 1 ? "1 case" : `jusqu'à ${count} cases`),
    unlimited: "sans limite",
  },
  diagram: (name) =>
    `Où peut aller la pièce « ${name} » depuis la case du milieu, sur un sol plat et dégagé`,
  rules: {
    goal: {
      title: "Gagner",
      body: (absenceSeconds) =>
        `Protégez votre roi. Vous gagnez quand le roi adverse est mat : menacé, sans plus aucun coup pour s'en sortir. Un roi qui s'arrête sur l'un de vos pièges est pris, et cela gagne aussi. Abandonner, ou rester déconnecté plus de ${absenceSeconds} secondes, donne la partie à l'adversaire.`,
    },
    turn: {
      title: "Le tour",
      body: "Chacun son tour. À votre tour, une seule pièce agit : elle se déplace ou utilise sa capacité, jamais les deux. On ne peut pas passer. Le temps de réflexion n'est pas limité.",
    },
    capture: {
      title: "La prise",
      body: "Une pièce prend en arrivant sur la case d'une pièce adverse, comme aux échecs. On n'entre jamais sur la case d'une de ses propres pièces.",
    },
    check: {
      title: "L'échec",
      body: "Un coup qui laisse votre roi prenable est refusé, même quand la menace est hors de votre vue. Quand votre roi est menacé, l'écran vous le dit.",
    },
    fog: {
      title: "Le brouillard",
      body: "Vous ne voyez que ce que vos pièces voient. Chaque pièce voit jusqu'à sa portée, mais pas au-delà d'un relief plus haut que son regard, ni derrière une autre pièce, alliée ou adverse. Une pièce adverse sortie de votre vue reste sur votre plateau en fantôme, là où vous l'avez vue en dernier.",
    },
    height: {
      title: "Le relief",
      body: "Chaque case a une hauteur. Descendre est libre. Un déplacement s'arrête avant toute case qui monte, et monter d'un niveau prend un tour entier, depuis le pied de la marche. Une pièce perchée voit plus loin, et par-dessus les pièces en contrebas.",
    },
    deployment: {
      title: "Le déploiement",
      body: (kings, specials, pawns, seconds) =>
        `Avant la partie, chacun compose son équipe : ${kings} roi, ${specials} pièces à capacité et ${pawns} pions. Vous les posez où vous voulez dans votre zone, en ${seconds} secondes. À l'échéance, votre placement compte s'il est complet ; sinon, c'est celui par défaut de la carte. Votre adversaire ne voit pas où vous les avez mises.`,
    },
    trap: {
      title: "Les pièges",
      body: "Au lieu de se déplacer, le trappeur pose un piège sur une case voisine, libre et pas plus haute que la sienne. Chaque trappeur n'a qu'un piège actif à la fois. La pièce adverse qui s'y arrête est prise ; si c'est le roi, vous gagnez. Votre adversaire ne voit le piège qu'au moment où il se déclenche.",
    },
    draws: {
      title: "Les nulles",
      body: (repetition, actions, perSide) =>
        `La partie est nulle quand le camp au trait n'a plus aucun coup légal alors que son roi est hors de danger (pat), quand la même position revient ${repetition} fois, ou après ${actions} actions sans prise, ${perSide} par camp.`,
    },
  },
};
