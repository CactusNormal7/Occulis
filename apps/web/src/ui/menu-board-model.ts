import {
  type Board,
  CURRENT_RULESET_VERSION,
  type CoordKey,
  DEFAULT_SCENARIO,
  type Piece,
  type PlayerId,
  coordKey,
  createGame,
  deployTeams,
  emptyKnowledge,
  observe,
  rulesetFor,
  scenarioFor,
} from "@occulis/core";

/**
 * La position dessinée en fond du menu : la carte des nouvelles parties, les équipes par
 * défaut à leur place de départ, vue depuis le camp A. Ce n'est pas une partie : rien ne s'y
 * joue, c'est le plateau tel qu'un joueur le découvre en entrant, son camp éclairé et le
 * reste sous le brouillard.
 *
 * Module pur, ni DOM ni canevas : le test vérifie que la position reste constructible
 * quand la carte, le ruleset ou les équipes par défaut changent dans `core`.
 */

/** Le camp dont le menu montre la vue. */
export const MENU_VIEWER: PlayerId = "A";

export interface MenuPosition {
  readonly board: Board;
  /** Les pièces à dessiner : celles du camp regardé, et les adverses qu'il voit. */
  readonly pieces: readonly Piece[];
  /** Les cases que le camp regardé voit ; les autres sont sous le brouillard. */
  readonly visible: ReadonlySet<CoordKey>;
}

export function menuPosition(): MenuPosition {
  const scenario = scenarioFor(DEFAULT_SCENARIO);
  const ruleset = rulesetFor(CURRENT_RULESET_VERSION);
  if (scenario.deployment === undefined) {
    throw new Error(`La carte ${DEFAULT_SCENARIO} n'a pas de déploiement.`);
  }
  const deployed = deployTeams(ruleset, scenario.deployment, scenario.deployment.defaultTeams);
  if (!deployed.ok) {
    throw new Error(`Équipes par défaut refusées : ${deployed.error.error.code}`);
  }

  const state = createGame(scenario.board(), ruleset, deployed.value);
  const { visible } = observe(emptyKnowledge(MENU_VIEWER), state);
  // Le fog vaut aussi pour un décor : une pièce adverse hors de vue n'existe pas à l'écran.
  const pieces = [...state.pieces.values()].filter(
    (piece) => piece.owner === MENU_VIEWER || visible.has(coordKey(piece.coord)),
  );
  return { board: state.board, pieces, visible };
}
