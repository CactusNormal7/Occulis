import {
  type Action,
  type Coord,
  type CoordKey,
  type GameState,
  type LegalAction,
  type Piece,
  coordEquals,
  coordKey,
  pieceAt,
} from "@occulis/core";

/**
 * Sélection d'une pièce et résolution d'un clic. Module pur : ni PixiJS, ni DOM.
 *
 * Rien n'est recalculé ici : les possibilités sont **filtrées depuis la liste de
 * coups légaux fournie par le serveur**, jamais redéduites. Un coup affiché est donc
 * un coup que le serveur acceptera, et aucun coup jouable n'est escamoté.
 */

export interface Selection {
  readonly piece: Piece;
  /** Cases où la pièce peut se rendre, indexées par leur clé. */
  readonly moves: ReadonlyMap<CoordKey, Coord>;
  /**
   * Parmi elles, celles où se tient une pièce adverse **que le joueur voit** : y aller,
   * c'est la prendre. Une case tenue par une pièce cachée n'y figure pas — le serveur ne
   * la distingue pas d'une case libre, et le client n'a pas à le deviner.
   */
  readonly captures: ReadonlySet<CoordKey>;
  /** Parmi les destinations, celles où le coup est une montée (`step: "climb"`). */
  readonly climbs: ReadonlySet<CoordKey>;
  /** Cases où la pièce peut exercer sa capacité (poser un piège), indexées par leur clé. */
  readonly abilityTargets: ReadonlyMap<CoordKey, Coord>;
  /**
   * La capacité est armée : un clic sur une de ses cibles l'exerce, et les déplacements
   * sont masqués. Une case voisine peut être à la fois une destination et une cible : il
   * faut donc un mode, choisi dans la fiche de la pièce (`aimAbility`).
   */
  readonly aiming: boolean;
}

export type ClickOutcome =
  | { readonly kind: "select"; readonly selection: Selection }
  | { readonly kind: "play"; readonly action: Action }
  | { readonly kind: "clear" };

/**
 * `legal` est la liste que le serveur a calculée sur la position réelle
 * (`PlayerView.legalActions`), et non ce que le client déduirait de sa vue : sous fog
 * il ignore les pièces cachées qui occupent une case ou barrent une route, donc il
 * proposerait des coups refusés.
 */
export function selectionFor(
  legal: readonly LegalAction[],
  piece: Piece,
  enemies: Iterable<Piece> = [],
): Selection {
  const moves = new Map<CoordKey, Coord>();
  const climbs = new Set<CoordKey>();
  const abilityTargets = new Map<CoordKey, Coord>();

  for (const action of legal) {
    if (action.kind === "resign" || action.pieceId !== piece.id) continue;
    if (action.kind === "move") {
      const key = coordKey(action.to);
      moves.set(key, action.to);
      if (action.step === "climb") climbs.add(key);
    } else abilityTargets.set(coordKey(action.target), action.target);
  }

  const captures = new Set<CoordKey>();
  for (const enemy of enemies) {
    const key = coordKey(enemy.coord);
    if (enemy.owner !== piece.owner && moves.has(key)) captures.add(key);
  }
  return { piece, moves, captures, climbs, abilityTargets, aiming: false };
}

/**
 * Arme ou désarme la capacité de la pièce sélectionnée. Sans cible, elle ne s'arme pas :
 * la sélection reste telle quelle.
 */
export function aimAbility(selection: Selection, aiming: boolean): Selection {
  if (aiming && selection.abilityTargets.size === 0) return selection;
  return { ...selection, aiming };
}

/**
 * Ce qu'un clic sur `coord` doit produire, compte tenu de la sélection courante.
 * Fonction totale et sans effet : l'appelant applique le résultat.
 */
export function resolveClick(
  legal: readonly LegalAction[],
  state: GameState,
  selection: Selection | undefined,
  coord: Coord | undefined,
): ClickOutcome {
  if (coord === undefined || state.outcome !== null) return { kind: "clear" };

  if (selection !== undefined) {
    // Recliquer la pièce sélectionnée la désélectionne.
    if (coordEquals(coord, selection.piece.coord)) return { kind: "clear" };

    if (selection.aiming) {
      const target = selection.abilityTargets.get(coordKey(coord));
      if (target !== undefined) {
        return { kind: "play", action: { kind: "ability", pieceId: selection.piece.id, target } };
      }
    }

    const destination = selection.aiming ? undefined : selection.moves.get(coordKey(coord));
    if (destination !== undefined) {
      return {
        kind: "play",
        action: { kind: "move", pieceId: selection.piece.id, to: destination },
      };
    }
  }

  // Testé après les destinations : cliquer une pièce adverse à portée la prend.
  const piece = pieceAt(state, coord);
  // On ne sélectionne que ses propres pièces, et seulement à son tour.
  if (piece === undefined || piece.owner !== state.activePlayer) return { kind: "clear" };
  return { kind: "select", selection: selectionFor(legal, piece, state.pieces.values()) };
}
