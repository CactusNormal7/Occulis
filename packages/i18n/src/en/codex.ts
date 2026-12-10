/** The Codex, from the menu: the pieces and the rules in force for new matches. */
export const codex = {
  title: "Codex",
  lead: (version: string) => `The rules in force for new matches, ruleset ${version}.`,
  sections: { pieces: "Pieces", rules: "Rules" },
  sectionHints: { pieces: "What each piece does", rules: "How a match is played" },
  back: "Back to the menu",
  perTeam: (count: number) => `${count} per team`,
  perTeamChosen: (count: number) => `${count} per team, chosen among these`,
  facts: { move: "move", sight: "sight", climb: "climb", ability: "ability" },
  sight: (range: number) => `${range} tiles`,
  climb: "one level per turn, from the foot of the step",
  abilities: {
    trap: "a trap on a free neighbouring tile, no higher than its own; one active at a time",
  },
  move: {
    walk: (steps: number) => `${steps} steps in any direction, going around obstacles`,
    walkStraight: (steps: number) => `${steps} steps in straight lines, going around obstacles`,
    straight: (reach: string) => `in a straight line: ${reach}`,
    diagonal: (reach: string) => `diagonally: ${reach}`,
    tiles: (count: number) => (count === 1 ? "1 tile" : `up to ${count} tiles`),
    unlimited: "no limit",
  },
  diagram: (name: string) => `Where the ${name} can go from the middle tile, on open flat ground`,
  rules: {
    goal: {
      title: "Winning",
      body: (absenceSeconds: number) =>
        `Protect your king. You win when the enemy king is checkmated: threatened, with no move left to escape. A king that stops on one of your traps is taken, and that wins too. Resigning, or staying disconnected for more than ${absenceSeconds} seconds, hands the match to your opponent.`,
    },
    turn: {
      title: "Turns",
      body: "Players take turns. On your turn, one piece acts: it moves or uses its ability, never both. You cannot pass. Thinking time is not limited.",
    },
    capture: {
      title: "Capturing",
      body: "A piece captures by moving onto an enemy piece's tile, as in chess. You never move onto a tile held by one of your own pieces.",
    },
    check: {
      title: "Check",
      body: "A move that leaves your king open to capture is refused, even when the threat is out of your sight. When your king is threatened, the screen tells you.",
    },
    fog: {
      title: "Fog",
      body: "You only see what your pieces see. Each piece sees up to its range, but not past relief higher than its eyes, nor past another piece, yours or theirs. An enemy piece you lose sight of stays on your board as a ghost, where you last saw it.",
    },
    height: {
      title: "Relief",
      body: "Every tile has a height. Going down is free. A move stops before any tile that climbs, and going up one level takes a whole turn, from the foot of the step. A piece up high sees further, and over the pieces below it.",
    },
    deployment: {
      title: "Deployment",
      body: (kings: number, specials: number, pawns: number, seconds: number) =>
        `Before the match, each player builds a team: ${kings} king, ${specials} specials and ${pawns} pawns. You place them anywhere in your zone, within ${seconds} seconds. When time runs out, your placement counts if it is complete; otherwise the map's default one does. Your opponent does not see where you put them.`,
    },
    trap: {
      title: "Traps",
      body: "Instead of moving, the trapper lays a trap on a neighbouring tile that is free and no higher than its own. Each trapper has one active trap at a time. An enemy piece that stops on it is taken; if it is the king, you win. Your opponent only sees the trap when it goes off.",
    },
    draws: {
      title: "Draws",
      body: (repetition: number, actions: number, perSide: number) =>
        `The match is drawn when the side to move has no legal move while its king is safe (stalemate), when the same position comes up ${repetition} times, or after ${actions} actions without a capture, ${perSide} per side.`,
    },
  },
};
