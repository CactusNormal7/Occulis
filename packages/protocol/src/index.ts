/**
 * Le protocole entre le client et le serveur.
 *
 * Paquet partagé, et non module de `apps/server` : `apps/web` doit parler exactement
 * le même protocole, et deux définitions séparées auraient dérivé au premier ajout.
 * Il ne contient que des types, la conversion de sérialisation et la lecture des
 * messages entrants (`parse.ts`) — aucune règle de jeu (elle vit dans `@occulis/core`),
 * aucun transport (il vit dans chaque app).
 */
import type {
  Action,
  ActionError,
  Coord,
  PlayerId,
  PlayerView,
  TeamEntry,
  TeamError,
  Tile,
} from "@occulis/core";

/**
 * Refus prononcé par le serveur et non par les règles : le siège qui a envoyé
 * l'action n'avait pas le droit de le faire. `@occulis/core` ne peut pas le
 * connaître — il ne sait pas qui parle, seulement quelle pièce bouge.
 */
export type SeatDenial =
  | { readonly code: "unknown-seat" }
  | { readonly code: "not-your-turn"; readonly activePlayer: PlayerId };

/**
 * Version du protocole, négociée à la connexion. Un client téléchargé embarque un
 * vieux `core` et un vieux format de messages : le serveur doit pouvoir le refuser
 * explicitement plutôt que le laisser diverger en silence (docs/architecture.md
 * section 1).
 */
export const PROTOCOL_VERSION = 10;

/**
 * Le battement de cœur d'une page de partie. Un mobile qui perd le réseau sans fermer sa
 * connexion laisse un socket « ouvert » que rien ne distingue d'un joueur qui réfléchit :
 * le forfait d'absence ne partirait jamais. Le client envoie `ping` à intervalle régulier ;
 * le Durable Object répond `pong` sans se réveiller (`setWebSocketAutoResponse`), et tient
 * pour mort un socket qui n'a plus répondu depuis `silentMs`.
 *
 * Ni JSON ni message du protocole : une chaîne nue, que seule la réponse automatique lit.
 */
export const HEARTBEAT = {
  ping: "ping",
  pong: "pong",
  intervalMs: 20_000,
  silentMs: 60_000,
} as const;

/**
 * Un siège resté sans connexion aussi longtemps perd la partie par forfait. Assez long
 * pour qu'un rechargement de page ou une coupure brève reconnecte avant, assez court pour
 * qu'un onglet fermé ne laisse pas la partie « en cours » à jamais (implementation-notes 31).
 * Le temps de réflexion reste illimité : seule l'absence est bornée, pas le tour. Le
 * serveur l'applique (`MatchDO`), le Codex du client l'énonce.
 */
export const ABSENCE_MS = 30_000;

/** `PlayerView` contient des `Set`/`Map`, que `JSON.stringify` sérialise en `{}`. */
export interface WireView {
  readonly player: PlayerId;
  readonly activePlayer: PlayerId;
  readonly turn: number;
  readonly outcome: PlayerView["outcome"];
  /** Coups légaux du destinataire, calculés par le serveur (`PlayerView`). */
  readonly legalActions: PlayerView["legalActions"];
  /** Le roi du destinataire est en échec (`PlayerView`). */
  readonly check: boolean;
  readonly visible: readonly string[];
  readonly ownPieces: PlayerView["ownPieces"];
  readonly visibleEnemies: PlayerView["visibleEnemies"];
  readonly ghosts: PlayerView["ghosts"];
  /** Les pièges du destinataire, jamais ceux de l'adversaire (`PlayerView`). */
  readonly traps: PlayerView["traps"];
  /** Les coups tels que le destinataire les a vus ; un champ absent est un fait qu'il ignore. */
  readonly journal: PlayerView["journal"];
  readonly rosters: PlayerView["rosters"];
  readonly sinceCapture: number;
  readonly noCaptureLimit: number | null;
}

export function encodeView(view: PlayerView): WireView {
  return { ...view, visible: [...view.visible] };
}

export function decodeView(wire: WireView): PlayerView {
  return { ...wire, visible: new Set(wire.visible) };
}

export type ClientMessage =
  | { readonly kind: "hello"; readonly protocol: number }
  | { readonly kind: "action"; readonly action: Action }
  /** L'équipe du joueur, posée dans sa zone. **Définitive** : on ne se rétracte pas. */
  | { readonly kind: "deploy"; readonly team: readonly TeamEntry[] };

/** Refus d'un geste qui n'a pas sa place dans la phase en cours, ou qui n'a pas de forme lisible. */
export type PhaseDenial =
  /** Un coup avant la fin du déploiement, ou une équipe après. */
  | { readonly code: "wrong-phase" }
  /** Une seconde équipe : la première est verrouillée. */
  | { readonly code: "already-locked" }
  /** Une équipe qui n'a pas la forme d'une liste de `{ kind, coord }` (`parseTeam()`). */
  | { readonly code: "malformed-team" };

/**
 * Un geste refusé l'est par les règles (`core` : un coup, une équipe), par le siège ou
 * par la phase de la partie (serveur).
 */
export type Rejection = ActionError | TeamError | SeatDenial | PhaseDenial;

/**
 * Ce qu'un joueur montre de lui à son adversaire, à l'annonce de la partie. Rien que de
 * public : le pseudo, l'Elo, le bilan, et les faits d'armes qu'il a choisi d'exhiber.
 */
export interface PlayerCard {
  readonly handle: string;
  readonly elo: number;
  readonly played: number;
  readonly won: number;
  /** Identifiants de faits d'armes (`apps/server/src/feats/catalog.ts`), leurs textes étant côté client. */
  readonly feats: readonly string[];
}

/** Qui a verrouillé son équipe, du point de vue du destinataire. */
export interface Locks {
  readonly self: boolean;
  readonly opponent: boolean;
}

/**
 * L'ordre dans lequel le client les reçoit, et sur lequel `apps/web/src/net/session.ts`
 * s'appuie :
 *
 * - un joueur : `hello` → `welcome` → `players` → `spectators`, puis, pendant le
 *   déploiement, `deployment` et des `deployment-update`, jusqu'à la première `view` ;
 *   ensuite des `view` après chaque coup, et un `opponent-presence` quand l'adversaire
 *   s'absente ou revient (dès le `hello` si son absence est déjà en cours) ;
 * - un spectateur : `hello` → `watching` → `players`, puis des `view` — aucune pendant le
 *   déploiement — et les `opponent-presence` de l'adversaire de son ami.
 *
 * Chaque `hello`, reconnexion comprise, renvoie sa vue au socket qui l'a dit : c'est ce
 * qui tient lieu de protocole de reprise. Une `view` peut toutefois arriver avant le
 * `welcome`, diffusée par un coup ou un départ de partie survenu entre-temps. Un refus
 * (`rejected`) ne part qu'à l'émetteur.
 */
export type ServerMessage =
  /**
   * Envoyé une fois la version acceptée. Dit au client de quel camp il tient le
   * siège — il ne le sait pas autrement, c'est le jeton qui le détermine — et sur
   * quelle carte se joue la partie : ses cases mêmes, figées à la création, et non son
   * seul nom — le client doit dessiner exactement celle sur laquelle le serveur calcule,
   * même si le registre a changé depuis.
   */
  | {
      readonly kind: "welcome";
      readonly player: PlayerId;
      readonly scenario: string;
      readonly board: readonly Tile[];
      readonly rulesetVersion: string;
    }
  /**
   * Le pendant de `welcome` pour un spectateur : il suit **un** camp, celui de son ami,
   * et ne reçoit que la vue de ce camp, coups légaux retirés.
   */
  | {
      readonly kind: "watching";
      readonly side: PlayerId;
      readonly scenario: string;
      readonly board: readonly Tile[];
      readonly rulesetVersion: string;
    }
  /**
   * La partie est en déploiement. Envoyé à chaque connexion tant qu'elle l'est : le client
   * qui revient retrouve sa zone, le temps restant et l'état des verrous. `remainingMs`
   * plutôt qu'une échéance : l'horloge du client n'est pas celle du serveur.
   */
  | {
      readonly kind: "deployment";
      readonly zone: readonly Coord[];
      /** La zone d'en face — elle fait partie de la carte, publique ; jamais les pièces qui s'y posent. */
      readonly opponentZone: readonly Coord[];
      readonly defaultTeam: readonly TeamEntry[];
      readonly remainingMs: number;
      readonly locks: Locks;
      readonly self: PlayerCard;
      readonly opponent: PlayerCard;
      readonly rated: boolean;
    }
  /**
   * Les plaques des deux camps, pour l'ATH : `self` est le destinataire, ou l'ami qu'un
   * spectateur regarde ; `opponent` est le camp d'en face. Envoyé à chaque `hello`.
   */
  | { readonly kind: "players"; readonly self: PlayerCard; readonly opponent: PlayerCard }
  /**
   * L'adversaire a quitté la partie, ou y est revenu. Absent, il perd par forfait dans
   * `forfeitInMs` s'il ne revient pas — une durée plutôt qu'une échéance, comme
   * `deployment.remainingMs`.
   */
  | {
      readonly kind: "opponent-presence";
      readonly present: boolean;
      readonly forfeitInMs?: number | undefined;
    }
  /** Un verrou a changé — le sien, ou celui d'en face. */
  | { readonly kind: "deployment-update"; readonly locks: Locks }
  | { readonly kind: "view"; readonly view: WireView }
  /** Combien d'amis regardent ce camp — envoyé au joueur, jamais au camp d'en face. */
  | { readonly kind: "spectators"; readonly count: number }
  | { readonly kind: "rejected"; readonly error: Rejection }
  | { readonly kind: "protocol-mismatch"; readonly expected: number };

/** File d'attente : protocole distinct, la partie n'existe pas encore. */

/**
 * Ce qu'un joueur demande en se connectant à la file. Les trois intentions passent
 * par le **même** canal, et non par trois routes : le salon privé et l'appariement
 * se disputent le même joueur — il ne doit pouvoir attendre qu'à un seul endroit à
 * la fois, et un seul Durable Object mono-threadé le garantit sans verrou
 * (docs/architecture.md section 2).
 */
export type QueueIntent =
  /** Appariement automatique avec le premier adversaire disponible. */
  | { readonly kind: "quick" }
  /** Ouverture d'un salon privé : le serveur répond par le code à transmettre. */
  | { readonly kind: "host" }
  /** Entrée dans le salon privé désigné par ce code. */
  | { readonly kind: "join"; readonly code: string };

export type QueueClientMessage =
  | {
      readonly kind: "hello";
      readonly protocol: number;
      readonly intent: QueueIntent;
    }
  /** Réponse à une proposition de partie (file rapide seulement). */
  | { readonly kind: "accept"; readonly proposalId: string }
  | { readonly kind: "decline"; readonly proposalId: string };

/** Pourquoi un code de salon n'a mené à aucune partie. */
export type RoomFault =
  /** Aucun salon ouvert sous ce code — faute de frappe, ou hôte reparti. */
  | { readonly code: "unknown" }
  /** Le code est celui de son propre salon : personne ne joue contre soi-même. */
  | { readonly code: "own" }
  /**
   * La partie n'a pas pu être créée (base ou Durable Object indisponible), salon privé
   * comme file rapide : les deux joueurs reviennent au menu et peuvent relancer.
   */
  | { readonly code: "unavailable" }
  /** Le joueur attend désormais depuis un autre onglet : celui-ci n'attend plus rien. */
  | { readonly code: "replaced" };

export type QueueServerMessage =
  | { readonly kind: "waiting" }
  /**
   * Salon privé ouvert. Le code est tiré par le serveur et non par le client :
   * lui seul voit tous les salons, donc lui seul peut en garantir l'unicité.
   */
  | { readonly kind: "hosting"; readonly code: string }
  | { readonly kind: "room-fault"; readonly fault: RoomFault }
  /**
   * Un adversaire est trouvé : la partie ne sera créée que si les deux acceptent avant
   * l'échéance. `remainingMs` plutôt qu'une échéance, l'horloge du client n'étant pas celle
   * du serveur.
   */
  | { readonly kind: "proposal"; readonly proposalId: string; readonly remainingMs: number }
  /** Qui a accepté, du point de vue du destinataire. */
  | {
      readonly kind: "proposal-update";
      readonly accepted: { readonly self: boolean; readonly opponent: boolean };
    }
  /**
   * La proposition est tombée. `requeued` : le destinataire avait accepté, il est remis en
   * tête de file et attend de nouveau ; sinon il est sorti de la file.
   */
  | { readonly kind: "proposal-lapsed"; readonly requeued: boolean }
  | {
      readonly kind: "matched";
      readonly matchId: string;
      readonly player: PlayerId;
      /** Jeton de siège, à repasser en clair à la connexion à la partie. */
      readonly seat: string;
    }
  | { readonly kind: "protocol-mismatch"; readonly expected: number };

export * from "./parse.js";
export type * from "./admin.js";
export type * from "./me.js";
export type * from "./social.js";
