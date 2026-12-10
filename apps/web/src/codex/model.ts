/**
 * Ce que montre le Codex : les pièces et les règles **du ruleset en vigueur**, en textes
 * prêts. Pur — ni Vue ni DOM — et testé.
 *
 * Rien n'y est recopié des règles : les portées viennent des profils des pièces, les
 * quotas de l'équipe et les seuils des nulles du ruleset, les délais de leurs constantes.
 * Un ruleset qui change change le Codex sans qu'on y touche.
 */
import {
  type Coord,
  type MovementProfile,
  type PieceKind,
  type PieceRole,
  type Ruleset,
  lineReach,
} from "@occulis/core";
import type { Messages } from "@occulis/i18n";

/** Le schéma d'une pièce couvre ce rayon autour d'elle : un carré de 7 × 7 cases. */
export const DIAGRAM_RADIUS = 3;

/** L'ordre des rôles, du plus précieux au plus commun : celui de la composition. */
const ROLES: readonly PieceRole[] = ["commander", "special", "pawn"];

export interface CodexPiece {
  readonly kind: PieceKind;
  readonly name: string;
  readonly description: string;
  readonly move: string;
  readonly sight: string;
  readonly climbs: boolean;
  /** `undefined` : une pièce qui ne fait que se déplacer. */
  readonly ability: string | undefined;
  /** Les cases atteignables depuis la pièce, en décalages, dans `DIAGRAM_RADIUS`. */
  readonly reach: readonly Coord[];
}

export interface CodexRole {
  readonly role: PieceRole;
  readonly title: string;
  /** Combien une équipe en compte : « 3 par équipe, au choix parmi celles-ci ». */
  readonly count: string | undefined;
  readonly pieces: readonly CodexPiece[];
}

export interface CodexRule {
  readonly id: string;
  readonly title: string;
  readonly body: string;
}

/** Les délais que le Codex énonce, tenus ailleurs (serveur, déploiement). */
export interface CodexDelays {
  readonly deploymentMs: number;
  readonly absenceMs: number;
}

/**
 * Les cases qu'une pièce atteint en un tour sur un sol plat et dégagé, en décalages depuis
 * sa case. Une pièce qui glisse suit ses lignes ; une pièce qui marche fait ses pas dans
 * les directions de son voisinage, en contournant — sur un sol dégagé, tout ce qui est à
 * portée de pas.
 */
export function reachOffsets(movement: MovementProfile, radius: number): Coord[] {
  const offsets: Coord[] = [];
  if (movement.lines !== undefined) {
    for (const { direction, reach } of movement.lines) {
      for (let step = 1; step <= Math.min(reach, radius); step += 1) {
        offsets.push({ x: direction.x * step, y: direction.y * step });
      }
    }
    return offsets;
  }
  const limit = Math.min(movement.steps, radius);
  for (let y = -limit; y <= limit; y += 1) {
    for (let x = -limit; x <= limit; x += 1) {
      if (x === 0 && y === 0) continue;
      const distance =
        movement.adjacency === "octile"
          ? Math.max(Math.abs(x), Math.abs(y))
          : Math.abs(x) + Math.abs(y);
      if (distance <= movement.steps) offsets.push({ x, y });
    }
  }
  return offsets;
}

/** Le déplacement d'une pièce en une phrase : ses lignes, ou ses pas. */
export function describeMove(text: Messages["codex"]["move"], movement: MovementProfile): string {
  if (movement.lines === undefined) {
    return movement.adjacency === "octile"
      ? text.walk(movement.steps)
      : text.walkStraight(movement.steps);
  }
  const reach = (tiles: number) => (Number.isFinite(tiles) ? text.tiles(tiles) : text.unlimited);
  const straight = lineReach(movement.lines, "orthogonal");
  const diagonal = lineReach(movement.lines, "diagonal");
  return [
    straight > 0 ? text.straight(reach(straight)) : undefined,
    diagonal > 0 ? text.diagonal(reach(diagonal)) : undefined,
  ]
    .filter((part) => part !== undefined)
    .join(" ; ");
}

/** Les pièces du ruleset, rangées par rôle dans l'ordre de la composition. */
export function codexPieces(messages: Messages, ruleset: Ruleset): CodexRole[] {
  const { team, codex } = messages;
  return ROLES.map((role) => {
    const kinds = ruleset.kindsOf(role);
    const quota = ruleset.team?.[role];
    const count =
      quota === undefined
        ? undefined
        : kinds.length > 1
          ? codex.perTeamChosen(quota)
          : codex.perTeam(quota);
    return {
      role,
      title: team.roles[role],
      count,
      pieces: kinds.map((kind) => {
        const type = ruleset.get(kind);
        return {
          kind,
          name: team.kinds[kind as keyof typeof team.kinds] ?? team.unknownKind(kind),
          description: team.kindDescriptions[kind as keyof typeof team.kindDescriptions] ?? "",
          move: describeMove(codex.move, type.movement),
          sight: codex.sight(type.vision.range),
          climbs: type.movement.canClimb,
          ability: type.ability === null ? undefined : codex.abilities[type.ability],
          reach: reachOffsets(type.movement, DIAGRAM_RADIUS),
        };
      }),
    };
  }).filter((group) => group.pieces.length > 0);
}

/**
 * Les règles, dans l'ordre où l'on en a besoin : gagner, jouer, voir, déployer, finir. Une
 * règle que le ruleset ne connaît pas (prise, échec, nulles, composition, pièges) n'est pas
 * énoncée.
 */
export function codexRules(messages: Messages, ruleset: Ruleset, delays: CodexDelays): CodexRule[] {
  const text = messages.codex.rules;
  const seconds = (ms: number) => Math.round(ms / 1000);
  const { capture, check, draws } = ruleset.rules;
  const traps = ruleset.kinds().some((kind) => ruleset.get(kind).ability === "trap");
  const rules: (CodexRule | undefined)[] = [
    { id: "goal", title: text.goal.title, body: text.goal.body(seconds(delays.absenceMs)) },
    { id: "turn", ...text.turn },
    capture ? { id: "capture", ...text.capture } : undefined,
    check ? { id: "check", ...text.check } : undefined,
    { id: "fog", ...text.fog },
    { id: "height", ...text.height },
    ruleset.team === null
      ? undefined
      : {
          id: "deployment",
          title: text.deployment.title,
          body: text.deployment.body(
            ruleset.team.commander,
            ruleset.team.special,
            ruleset.team.pawn,
            seconds(delays.deploymentMs),
          ),
        },
    traps ? { id: "trap", ...text.trap } : undefined,
    draws === null
      ? undefined
      : {
          id: "draws",
          title: text.draws.title,
          body: text.draws.body(draws.repetition, draws.withoutCapture, draws.withoutCapture / 2),
        },
  ];
  return rules.filter((rule) => rule !== undefined);
}
