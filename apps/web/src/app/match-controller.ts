import {
  type Action,
  type ActionError,
  type Board,
  type Coord,
  type Outcome,
  type PlayerId,
  type Result,
  rulesetFor,
} from "@occulis/core";
import type { TeamPreset } from "@occulis/protocol";
import { type PieceSheet, sameSheet } from "../game/inspection.js";
import type { Movement } from "../game/movement-diff.js";
import { OnlineMatch } from "../game/online-match.js";
import { type Selection, aimAbility, resolveClick } from "../game/selection.js";
import { trapEventsBetween } from "../game/trap-events.js";
import { trapNotice } from "../hud/model.js";
import { messages } from "../locale/current.js";
import type { MatchChannel, MatchHandlers } from "../net/match-channel.js";
import type { MatchPlayers } from "../net/session.js";
import type { DeploymentAnnouncement } from "./islands.js";
import type { FlowEvent, Stage } from "../ui/flow.js";
import { describeActionError, describeRejection } from "../ui/messages.js";
import { type MoveAnimation, advance as step, startMove } from "../view/animation.js";

/**
 * La partie en cours côté client : le canal, la partie arbitrée par le serveur, et tout
 * ce qui n'a de sens que pendant elle — coup en attente, sélection, animation, annonce
 * de déploiement, ami regardé.
 *
 * Il n'existe qu'**un canal de partie à la fois** : `sit()` et `watch()` referment le
 * précédent avant d'en ouvrir un autre, et `close()` remet tout à zéro. Les effets sur
 * le reste de la page (écrans, ATH, plateau) sont fournis par la racine de
 * composition (`MatchEffects`), si bien que ce module ne touche ni le DOM ni le réseau et
 * s'éprouve sans eux.
 */

/** Au-delà, une partie qui n'a envoyé aucune vue au spectateur lui est refusée. */
const WATCH_TIMEOUT_MS = 6000;

/**
 * Au-delà, un abandon resté sans vue finale va chercher l'écran de fin lui-même : le
 * serveur a pu clore la partie sans que la vue arrive. S'il la tient encore ouverte, la
 * racine revient au menu en le disant ; il la clora de toute façon, au pire par forfait.
 */
const RESIGN_TIMEOUT_MS = 6000;

/** La fin d'une partie regardée, du camp de l'ami suivi. */
export interface MatchEnd {
  readonly outcome: Outcome;
  readonly side: PlayerId;
  readonly friend: string;
}

/**
 * Un message bref de l'ATH, sous le tour : un coup refusé, une connexion qui se reprend.
 * Il s'efface à la vue suivante.
 */
export interface MatchNotice {
  readonly text: string;
  readonly tone: "refused" | "info";
}

/** L'adversaire est parti : il perd par forfait dans `forfeitInMs` comptés depuis `receivedAt`. */
export interface OpponentAway {
  readonly forfeitInMs: number;
  /** L'instant d'arrivée du message, sur `performance.now()`. */
  readonly receivedAt: number;
}

/** Les équipes préparées du joueur, lues dans le cache de chargement. */
export interface PresetSource {
  /** Celles déjà lues, vides sinon. */
  cached(): readonly TeamPreset[];
  /** Les relit ; `undefined` si la lecture échoue. */
  reload(): Promise<readonly TeamPreset[] | undefined>;
}

export interface MatchEffects {
  /** Ouvre le canal d'un joueur assis. */
  readonly connect: (matchId: string, seat: string, handlers: MatchHandlers) => MatchChannel;
  /** Ouvre le canal d'un spectateur. */
  readonly spectate: (matchId: string, side: PlayerId, handlers: MatchHandlers) => MatchChannel;
  readonly presets: PresetSource;
  /** Dit si le serveur tient encore ce joueur assis à cette partie. */
  readonly stillSeated: (matchId: string) => Promise<"seated" | "gone" | "unknown">;
  /** L'écran courant. */
  readonly stage: () => Stage["kind"];
  readonly go: (event: FlowEvent) => void;
  /** Rend les îlots, que la partie alimente (ATH, `deploying`, `leaving`). */
  readonly showIslands: () => void;
  /** Lance le chargement du plateau, sans l'attendre. */
  readonly ensureBoard: () => void;
  readonly clearBoard: () => void;
  /** La partie vient d'être assise : la caméra se recentre sur sa carte. */
  readonly seated: (board: Board) => void;
  readonly notify: (message: string) => void;
  /** Quitte la table et revient au menu ; composée par la racine, qui tient aussi la file. */
  readonly leave: () => void;
  /** Rend compte d'une partie perdue : relit l'identité, puis le dit au joueur. */
  readonly connectionLost: () => Promise<void>;
  /** La partie jouée vient de se clore : la racine ouvre son écran de fin (`debrief/`). */
  readonly finished: (matchId: string) => void;
}

export class MatchController {
  private matchOnTable: OnlineMatch | undefined;
  private channel: MatchChannel | undefined;
  /** Change à chaque partie refermée : une réponse tardive reconnaît qu'elle arrive trop tard. */
  private generation = 0;
  private friend: string | undefined;
  private spectatorCount = 0;
  private watchDeadline: ReturnType<typeof setTimeout> | undefined;
  private awaitingReply = false;
  private picked: Selection | undefined;
  private moving: MoveAnimation | undefined;
  private overTile: Coord | undefined;
  private announcement: DeploymentAnnouncement | undefined;
  private confirmingLeave = false;
  private resignDeadline: ReturnType<typeof setTimeout> | undefined;
  /** La partie où le joueur est assis ; absente pour un spectateur. */
  private seatedMatch: string | undefined;
  private endDismissed = false;
  private cards: MatchPlayers | undefined;
  private away: OpponentAway | undefined;
  /** La fiche ouverte d'un clic droit ; à défaut, l'ATH décrit la pièce sélectionnée. */
  private inspected: PieceSheet | undefined;
  private lastNotice: MatchNotice | undefined;

  constructor(private readonly effects: MatchEffects) {}

  /** La partie arbitrée, absente tant que le serveur n'a pas assis le joueur. */
  get match(): OnlineMatch | undefined {
    return this.matchOnTable;
  }

  get hasChannel(): boolean {
    return this.channel !== undefined;
  }

  /** Sa propre partie, en déploiement ou en cours : ni regardée, ni finie. */
  get ownMatchRunning(): boolean {
    return (
      this.channel !== undefined && this.friend === undefined && this.matchOnTable?.isOver !== true
    );
  }

  /**
   * Un coup envoyé dont le serveur n'a pas encore répondu. Le client n'applique plus
   * rien lui-même : entre l'envoi et la vue, le plateau est celui d'avant, et il ne
   * doit accepter aucun second coup pour le même tour.
   */
  get pending(): boolean {
    return this.awaitingReply;
  }

  /** Le pseudo de l'ami regardé : présent, on est spectateur. */
  get watching(): string | undefined {
    return this.friend;
  }

  get spectators(): number {
    return this.spectatorCount;
  }

  get selection(): Selection | undefined {
    return this.picked;
  }

  get animation(): MoveAnimation | undefined {
    return this.moving;
  }

  get hovered(): Coord | undefined {
    return this.overTile;
  }

  /** Les plaques des deux camps, telles que le serveur les a annoncées. */
  get players(): MatchPlayers | undefined {
    return this.cards;
  }

  /** L'absence en cours de l'adversaire, ou `undefined` s'il est là. */
  get opponentAway(): OpponentAway | undefined {
    return this.away;
  }

  /** La pièce que l'ATH décrit : celle d'un clic droit, sinon la pièce sélectionnée. */
  get sheet(): PieceSheet | undefined {
    if (this.inspected !== undefined) return this.inspected;
    const selected = this.picked?.piece;
    return selected === undefined ? undefined : this.matchOnTable?.inspect(selected.coord);
  }

  get notice(): MatchNotice | undefined {
    return this.lastNotice;
  }

  /** L'annonce de déploiement à montrer, tant que la partie se prépare. */
  get deploying(): DeploymentAnnouncement | undefined {
    return this.announcement;
  }

  /**
   * L'abandon est parti, la vue qui clôt la partie pas encore arrivée. Rien ne doit alors
   * ramener au menu : celui qui abandonne aboutit à l'écran de fin, comme son adversaire.
   */
  get resigning(): boolean {
    return this.resignDeadline !== undefined;
  }

  /** Vrai pendant que la fenêtre « abandonner ? » attend la réponse du joueur. */
  get leaving(): boolean {
    return this.confirmingLeave;
  }

  /**
   * La fin d'une partie **regardée**, que le spectateur n'a pas encore écartée pour revoir
   * le plateau. Un joueur, lui, passe à l'écran de fin de sa partie (`finished`).
   */
  get ended(): MatchEnd | undefined {
    const match = this.matchOnTable;
    if (match === undefined || match.state.outcome === null || this.endDismissed) return undefined;
    if (this.friend === undefined) return undefined;
    return { outcome: match.state.outcome, side: match.player, friend: this.friend };
  }

  /** Le spectateur écarte la fin et reste devant le plateau final. */
  dismissEnd(): void {
    // Une fermeture qui arrive après le retour au menu ne doit pas masquer la fin suivante.
    if (this.matchOnTable?.isOver === true) this.endDismissed = true;
  }

  hover(coord: Coord | undefined): void {
    this.overTile = coord;
  }

  /** Assied le joueur à sa partie, après avoir refermé celle qu'il quitte. */
  sit(matchId: string, seat: string): void {
    this.close();
    this.effects.ensureBoard();
    this.seatedMatch = matchId;
    this.channel = this.effects.connect(matchId, seat, this.handlersFor(false, matchId));
  }

  /**
   * Regarder la partie d'un ami. Un refus du serveur ne se voit qu'à l'absence de vue —
   * le socket est refusé avant d'exister — d'où l'échéance.
   */
  watch(friend: string, matchId: string, side: PlayerId): void {
    this.close();
    this.effects.notify("");
    this.friend = friend;
    this.effects.go({ kind: "seek", seeking: "watch", friend });
    this.effects.ensureBoard();
    this.channel = this.effects.spectate(matchId, side, this.handlersFor(true, matchId));
    this.watchDeadline = setTimeout(() => {
      if (this.matchOnTable !== undefined) return;
      this.effects.leave();
      this.effects.notify(messages().social.menu.cannotWatch(friend));
    }, WATCH_TIMEOUT_MS);
  }

  /**
   * Referme le canal de partie et oublie tout ce qui en dépend. Au plus un canal est
   * ouvert à la fois : un second écrirait dans le même état que le premier.
   */
  close(): void {
    this.generation += 1;
    this.confirmingLeave = false;
    clearTimeout(this.resignDeadline);
    this.resignDeadline = undefined;
    this.seatedMatch = undefined;
    this.endDismissed = false;
    this.channel?.close();
    this.channel = undefined;
    this.friend = undefined;
    this.spectatorCount = 0;
    clearTimeout(this.watchDeadline);
    this.matchOnTable = undefined;
    this.awaitingReply = false;
    this.picked = undefined;
    this.moving = undefined;
    this.overTile = undefined;
    this.announcement = undefined;
    this.cards = undefined;
    this.away = undefined;
    this.inspected = undefined;
    this.lastNotice = undefined;
    this.effects.clearBoard();
  }

  /**
   * Envoie le coup, et **ne déplace rien** : c'est la vue suivante qui fera bouger la
   * pièce et lancera l'animation. Anticiper localement laissait le plateau désynchronisé
   * dès qu'un coup était refusé — le serveur ne rediffuse pas de vue dans ce cas.
   */
  play(action: Action): Result<Action, ActionError> {
    if (this.matchOnTable === undefined) return { ok: false, error: { code: "game-over" } };

    const sent = this.matchOnTable.play(action);
    if (!sent.ok) return sent;

    this.awaitingReply = true;
    this.picked = undefined;
    // Abandonner par la console mène, comme par la fenêtre, à l'écran de fin.
    if (action.kind === "resign") this.awaitEnd();
    return sent;
  }

  /**
   * Un clic sur le plateau, ou à côté (`undefined`) : sélectionne, désélectionne, ou joue le
   * coup désigné. La fiche d'un clic droit cède la place à la pièce cliquée.
   */
  pick(coord: Coord | undefined): void {
    if (this.matchOnTable === undefined) return;

    const outcome = resolveClick(
      this.matchOnTable.legalActions,
      this.matchOnTable.state,
      this.picked,
      coord,
    );
    this.inspected = undefined;
    if (outcome.kind === "select") this.picked = outcome.selection;
    else if (outcome.kind === "clear") this.picked = undefined;
    else this.submit(outcome.action);
    this.effects.showIslands();
  }

  /**
   * Le bouton de la fiche : arme la capacité de la pièce sélectionnée — le prochain clic
   * sur une de ses cibles l'exerce —, ou revient à ses déplacements.
   */
  toggleAbility(): void {
    if (this.picked === undefined) return;
    this.picked = aimAbility(this.picked, !this.picked.aiming);
    this.effects.showIslands();
  }

  /** Un clic droit : la fiche de la pièce désignée dans la colonne, ou rien s'il n'y en a pas. */
  inspect(coord: Coord | undefined): void {
    this.inspected = coord === undefined ? undefined : this.matchOnTable?.inspect(coord);
    this.effects.showIslands();
  }

  /**
   * Envoie un coup venu du plateau. Un spectateur ne joue rien, et un seul coup est en vol
   * à la fois : deux clics rapides enverraient deux coups pour le même tour, dont le second
   * serait refusé sans que rien ne l'explique.
   */
  private submit(action: Action): void {
    if (this.friend !== undefined) return;
    if (this.awaitingReply) {
      this.lastNotice = { text: messages().game.console.pending, tone: "refused" };
      return;
    }
    const sent = this.play(action);
    this.lastNotice = sent.ok
      ? undefined
      : { text: describeActionError(sent.error), tone: "refused" };
  }

  /** Fait avancer l'animation du dernier coup. */
  advance(deltaMS: number): void {
    if (this.moving === undefined) return;
    this.moving = step(this.moving, deltaMS);
  }

  /**
   * Partir d'une partie vivante sans abandonner la laisserait « en cours » à jamais dans
   * les deux historiques : la fenêtre `leave/` le demande. Rend vrai quand elle doit
   * s'ouvrir ; partir d'une partie regardée, finie ou déjà abandonnée n'a rien à confirmer.
   */
  requestLeave(): boolean {
    if (
      this.friend !== undefined ||
      this.matchOnTable === undefined ||
      this.matchOnTable.isOver ||
      this.resignDeadline !== undefined
    ) {
      return false;
    }
    this.confirmingLeave = true;
    return true;
  }

  /**
   * Le joueur confirme : l'abandon part, et la table reste mise jusqu'à la vue qui clôt
   * la partie, pour que l'écran de fin s'ouvre chez lui comme chez l'adversaire.
   */
  confirmLeave(): void {
    this.confirmingLeave = false;
    this.channel?.submit({ kind: "resign" });
    this.awaitEnd();
  }

  cancelLeave(): void {
    this.confirmingLeave = false;
  }

  /** Arme l'échéance de l'abandon : sans vue finale, l'écran de fin est demandé quand même. */
  private awaitEnd(): void {
    clearTimeout(this.resignDeadline);
    this.resignDeadline = setTimeout(() => {
      const matchId = this.seatedMatch;
      if (this.matchOnTable?.isOver !== true && matchId !== undefined) {
        this.effects.finished(matchId);
      }
    }, RESIGN_TIMEOUT_MS);
  }

  /**
   * Une vue reçue du serveur fait autorité. Elle referme le coup en attente et efface
   * la sélection, qui décrivait une position que le serveur vient de remplacer.
   *
   * `movement` est ce que la vue a fait bouger — son propre coup comme celui de
   * l'adversaire, qui s'anime donc désormais lui aussi.
   */
  private adopt(movement?: Movement): void {
    this.awaitingReply = false;
    this.picked = undefined;
    this.lastNotice = undefined;
    this.moving =
      movement === undefined || this.matchOnTable === undefined
        ? undefined
        : startMove(movement.pieceId, movement.from, movement.to, this.matchOnTable.board);
    // La pièce a bougé, a été prise ou est sortie de vue : sa fiche ne la décrit plus.
    if (this.inspected !== undefined) {
      const now = this.matchOnTable?.inspect(this.inspected.piece.coord);
      if (!sameSheet(this.inspected, now)) this.inspected = undefined;
    }
    this.effects.showIslands();
  }

  /**
   * Les gestionnaires d'une partie, assis ou spectateur. Un spectateur ne reçoit ni
   * annonce de déploiement ni coups légaux : seule la vue du camp qu'il suit.
   */
  private handlersFor(spectating: boolean, matchId: string): MatchHandlers {
    // Les équipes préparées déjà lues (l'écran des équipes les a peut-être chargées) servent
    // aussitôt ; elles se relisent pendant l'annonce, et l'écran reprend la réponse.
    let presets = this.effects.presets.cached();
    let lastRemaining: number | undefined;
    if (!spectating) {
      const generation = this.generation;
      void this.effects.presets.reload().then((reloaded) => {
        if (reloaded === undefined || generation !== this.generation) return;
        presets = reloaded;
        if (this.announcement !== undefined) {
          this.announcement = { ...this.announcement, presets };
          this.effects.showIslands();
        }
      });
    }
    return {
      onSeated: ({ player, board, rulesetVersion, view }) => {
        clearTimeout(this.watchDeadline);
        this.matchOnTable = new OnlineMatch(
          board,
          rulesetFor(rulesetVersion),
          player,
          // Un spectateur n'envoie rien : le serveur refuserait de toute façon.
          (action) => (spectating ? undefined : this.channel?.submit(action)),
          view,
        );
        this.effects.seated(this.matchOnTable.board);
        this.announcement = undefined;
        this.effects.showIslands();
        this.effects.go({ kind: "seated", spectating });
        this.adopt();
      },
      onDeployment: ({ player, scenario, board, rulesetVersion, deployment }) => {
        // Le compte à rebours repart de chaque annonce (une reconnexion en renvoie une),
        // pas d'un simple changement de verrou, qui ne dit rien du temps.
        const receivedAt =
          this.announcement === undefined || deployment.remainingMs !== lastRemaining
            ? performance.now()
            : this.announcement.receivedAt;
        lastRemaining = deployment.remainingMs;
        this.announcement = {
          player,
          scenario,
          board,
          rulesetVersion,
          deployment,
          receivedAt,
          presets,
          rejection: this.announcement?.rejection,
          onDeploy: (team) => {
            if (this.announcement !== undefined) {
              this.announcement = { ...this.announcement, rejection: undefined };
              // L'écran doit voir le refus s'effacer : un second refus au texte identique ne
              // changerait sinon rien pour lui, et il resterait figé sur « envoyé ».
              this.effects.showIslands();
            }
            this.channel?.deploy(team);
          },
        };
        this.effects.showIslands();
        this.effects.go({ kind: "deploying" });
      },
      onView: (incoming) => {
        const before = this.matchOnTable?.viewFor(this.matchOnTable.player);
        this.adopt(this.matchOnTable?.receive(incoming));
        // Une pièce prise au piège disparaît du plateau : le bandeau dit pourquoi.
        const caught =
          before === undefined
            ? undefined
            : trapNotice(messages(), trapEventsBetween(before, incoming), incoming.player);
        if (caught !== undefined) this.tell({ text: caught, tone: "info" });
        // L'échec se dit dans l'ATH (`hud/model.ts`) : il peut venir d'une pièce que le
        // joueur ne voit pas, et sans alerte des coups disparaîtraient de ses choix.
        if (incoming.outcome !== null) {
          clearTimeout(this.resignDeadline);
          if (!spectating) this.effects.finished(matchId);
        }
      },
      onRejected: (rejection) => {
        if (this.effects.stage() === "deploying" && this.announcement !== undefined) {
          this.announcement = { ...this.announcement, rejection: describeRejection(rejection) };
          this.effects.showIslands();
          return;
        }
        // Rien à annuler : le coup n'avait pas été appliqué. Il reste au joueur d'en
        // jouer un autre, et c'est toujours son tour.
        this.awaitingReply = false;
        this.tell({ text: describeRejection(rejection), tone: "refused" });
      },
      onOutdated: (expected) => {
        this.tell({ text: messages().game.outdated(expected), tone: "refused" });
      },
      onStatus: (state) => {
        if (state === "reconnecting" && this.matchOnTable !== undefined) {
          this.tell({ text: messages().game.reconnecting, tone: "info" });
        }
        if (state === "unreachable" && !spectating) void this.leaveIfUnseated(matchId);
      },
      onSpectators: (count) => {
        this.spectatorCount = count;
        this.effects.showIslands();
      },
      onPlayers: (players) => {
        this.cards = players;
        this.effects.showIslands();
      },
      onOpponentPresence: (absence) => {
        this.away =
          absence === undefined
            ? undefined
            : { forfeitInMs: absence.forfeitInMs, receivedAt: performance.now() };
        this.effects.showIslands();
      },
      // Accepté par le serveur : la première vue peut attendre la fin du déploiement.
      onWatching: () => clearTimeout(this.watchDeadline),
    };
  }

  /** Montre un message bref dans l'ATH. */
  private tell(notice: MatchNotice): void {
    this.lastNotice = notice;
    this.effects.showIslands();
  }

  /**
   * Les reconnexions échouent : si la partie n'est plus celle de ce client (session
   * expirée, partie close), on la quitte, et l'identité relue dit où revenir. Un réseau
   * coupé, lui, laisse le canal réessayer.
   */
  private async leaveIfUnseated(matchId: string): Promise<void> {
    const generation = this.generation;
    if ((await this.effects.stillSeated(matchId)) !== "gone" || generation !== this.generation) {
      return;
    }
    this.effects.leave();
    await this.effects.connectionLost();
  }
}
