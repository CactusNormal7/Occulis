import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  type Action,
  Board,
  type Outcome,
  createGame,
  rulesetFor,
  startMemory,
  viewFor,
} from "@occulis/core";
import type { TeamPreset } from "@occulis/protocol";
import type { MatchChannel, MatchHandlers } from "../net/match-channel.js";
import type { DeploymentState } from "../net/session.js";
import type { FlowEvent, Stage } from "../ui/flow.js";
import { MatchController, type MatchEffects } from "./match-controller.js";

const VERSION = "provisional-1";

/** Un plateau ouvert de 14 × 14 : un éclaireur et un chef de chaque côté suffisent. */
const OPEN = Array.from({ length: 14 }, () => "0".repeat(14));

function position() {
  const board = Board.fromAscii(OPEN);
  const ruleset = rulesetFor(VERSION);
  const { state, knowledge } = startMemory(
    createGame(board, ruleset, [
      { id: "a-scout", kind: "scout", owner: "A", coord: { x: 0, y: 0 } },
      { id: "a-cmd", kind: "commander", owner: "A", coord: { x: 0, y: 13 } },
      { id: "b-cmd", kind: "commander", owner: "B", coord: { x: 13, y: 13 } },
    ]),
  );
  return { board, view: viewFor(state, knowledge.A) };
}

interface FakeChannel extends MatchChannel {
  readonly handlers: MatchHandlers;
  readonly submitted: Action[];
  closed: boolean;
}

function harness(overrides: Partial<MatchEffects> = {}) {
  const channels: FakeChannel[] = [];
  const open = (handlers: MatchHandlers): FakeChannel => {
    const channel: FakeChannel = {
      handlers,
      submitted: [],
      closed: false,
      submit: (action) => void channel.submitted.push(action),
      deploy: () => undefined,
      close: () => void (channel.closed = true),
    };
    channels.push(channel);
    return channel;
  };

  let stage: Stage["kind"] = "menu";
  const events: FlowEvent[] = [];
  const log = { islands: 0, cleared: 0 };
  const notices: string[] = [];
  let leaves = 0;
  let lost = 0;
  const finished: string[] = [];
  const presetReads: ((presets: readonly TeamPreset[]) => void)[] = [];

  const controller = new MatchController({
    connect: (_id, _seat, handlers) => open(handlers),
    spectate: (_id, _side, handlers) => open(handlers),
    presets: {
      cached: () => [],
      reload: () => new Promise((resolve) => void presetReads.push(resolve)),
    },
    stillSeated: () => Promise.resolve("gone"),
    stage: () => stage,
    go: (event) => void events.push(event),
    showIslands: () => void (log.islands += 1),
    ensureBoard: () => undefined,
    clearBoard: () => void (log.cleared += 1),
    seated: () => undefined,
    notify: (message) => void notices.push(message),
    leave: () => void (leaves += 1),
    connectionLost: () => Promise.resolve().then(() => void (lost += 1)),
    finished: (matchId) => void finished.push(matchId),
    ...overrides,
  });

  /** Assied le joueur et lui donne sa première vue, comme le fait le serveur. */
  const seat = (spectating = false): FakeChannel => {
    const channel = channels[channels.length - 1]!;
    const { board, view } = position();
    channel.handlers.onSeated({
      player: "A",
      scenario: "open",
      board,
      rulesetVersion: VERSION,
      view,
      spectating,
    });
    return channel;
  };

  return {
    controller,
    channels,
    events,
    log,
    notices,
    setStage: (next: Stage["kind"]) => void (stage = next),
    presetReads,
    leaves: () => leaves,
    lost: () => lost,
    finished,
    seat,
  };
}

const STEP: Action = { kind: "move", pieceId: "a-scout", to: { x: 1, y: 0 } };
const RESIGNED_A: Outcome = { kind: "victory", winner: "B", reason: "resignation" };
const RESIGNED_B: Outcome = { kind: "victory", winner: "A", reason: "resignation" };

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("MatchController", () => {
  describe("un seul canal à la fois", () => {
    it("referme le canal précédent avant d'en ouvrir un autre", () => {
      const { controller, channels } = harness();

      controller.sit("m1", "seat-1");
      controller.sit("m2", "seat-2");

      expect(channels).toHaveLength(2);
      expect(channels[0]!.closed).toBe(true);
      expect(channels[1]!.closed).toBe(false);
    });

    it("referme aussi celui d'une partie regardée quand on s'assied", () => {
      const { controller, channels } = harness();

      controller.watch("Ada", "m1", "A");
      controller.sit("m2", "seat-2");

      expect(channels[0]!.closed).toBe(true);
      expect(controller.watching).toBeUndefined();
    });

    it("referme le canal précédent quand on regarde une partie", () => {
      const { controller, channels } = harness();

      controller.sit("m1", "seat-1");
      controller.watch("Ada", "m2", "B");

      expect(channels[0]!.closed).toBe(true);
      expect(controller.watching).toBe("Ada");
    });
  });

  describe("close", () => {
    it("remet la table à zéro", () => {
      const { controller, channels, seat, log } = harness();
      controller.sit("m1", "seat-1");
      seat();
      controller.play(STEP);
      controller.hover({ x: 1, y: 1 });
      channels[0]!.handlers.onSpectators?.(2);
      expect(controller.match).toBeDefined();
      expect(controller.pending).toBe(true);
      expect(controller.spectators).toBe(2);

      const cleared = log.cleared;
      controller.close();

      expect(channels[0]!.closed).toBe(true);
      expect(controller.hasChannel).toBe(false);
      expect(controller.match).toBeUndefined();
      expect(controller.pending).toBe(false);
      expect(controller.selection).toBeUndefined();
      expect(controller.animation).toBeUndefined();
      expect(controller.hovered).toBeUndefined();
      expect(controller.deploying).toBeUndefined();
      expect(controller.spectators).toBe(0);
      expect(log.cleared).toBe(cleared + 1);
    });
  });

  describe("jouer", () => {
    it("refuse tant que le serveur n'a pas assis le joueur", () => {
      const { controller } = harness();

      expect(controller.play(STEP)).toEqual({ ok: false, error: { code: "game-over" } });
      expect(controller.pending).toBe(false);
    });

    it("envoie le coup, attend la réponse, et ne déplace rien", () => {
      const { controller, seat } = harness();
      controller.sit("m1", "seat-1");
      const channel = seat();
      const before = controller.match!.state;

      expect(controller.play(STEP).ok).toBe(true);

      expect(channel.submitted).toEqual([STEP]);
      expect(controller.pending).toBe(true);
      expect(controller.match!.state).toBe(before);
    });

    it("rouvre le jeu quand le serveur refuse le coup", () => {
      const { controller, seat } = harness();
      controller.sit("m1", "seat-1");
      const channel = seat();
      controller.play(STEP);

      channel.handlers.onRejected({ code: "not-your-turn", activePlayer: "B" });

      expect(controller.pending).toBe(false);
      expect(controller.notice?.tone).toBe("refused");
    });

    it("n'envoie rien en spectateur", () => {
      const { controller, seat } = harness();
      controller.watch("Ada", "m1", "A");
      const channel = seat(true);

      controller.play(STEP);

      expect(channel.submitted).toEqual([]);
    });
  });

  describe("regarder la partie d'un ami", () => {
    it("quitte et prévient quand aucune vue n'arrive à l'échéance", () => {
      const { controller, leaves, notices } = harness();

      controller.watch("Ada", "m1", "A");
      vi.advanceTimersByTime(6000);

      expect(leaves()).toBe(1);
      expect(notices.at(-1)).toContain("Ada");
    });

    it("garde la partie quand le serveur accepte le spectateur", () => {
      const { controller, channels, leaves } = harness();

      controller.watch("Ada", "m1", "A");
      channels[0]!.handlers.onWatching?.();
      vi.advanceTimersByTime(6000);

      expect(leaves()).toBe(0);
    });

    it("garde la partie quand la première vue est arrivée", () => {
      const { controller, seat, leaves } = harness();

      controller.watch("Ada", "m1", "A");
      seat(true);
      vi.advanceTimersByTime(6000);

      expect(leaves()).toBe(0);
    });

    it("n'attend plus rien d'une partie refermée avant l'échéance", () => {
      const { controller, leaves } = harness();

      controller.watch("Ada", "m1", "A");
      controller.close();
      vi.advanceTimersByTime(6000);

      expect(leaves()).toBe(0);
    });
  });

  describe("quitter une partie", () => {
    it("demande confirmation pour une partie vivante", () => {
      const { controller, seat } = harness();
      controller.sit("m1", "seat-1");
      seat();

      expect(controller.requestLeave()).toBe(true);
      expect(controller.leaving).toBe(true);
    });

    it("ne demande rien sans partie", () => {
      const { controller } = harness();

      expect(controller.requestLeave()).toBe(false);
      expect(controller.leaving).toBe(false);
    });

    it("ne demande rien à un spectateur", () => {
      const { controller, seat } = harness();
      controller.watch("Ada", "m1", "A");
      seat(true);

      expect(controller.requestLeave()).toBe(false);
    });

    it("abandonne sur le canal à la confirmation", () => {
      const { controller, seat } = harness();
      controller.sit("m1", "seat-1");
      const channel = seat();
      controller.requestLeave();

      controller.confirmLeave();

      expect(channel.submitted).toEqual([{ kind: "resign" }]);
      expect(controller.leaving).toBe(false);
    });

    it("reste à table après l'abandon, jusqu'à la vue qui clôt la partie", () => {
      const { controller, channels, seat, leaves, finished } = harness();
      controller.sit("m1", "seat-1");
      seat();
      controller.requestLeave();
      controller.confirmLeave();

      expect(controller.requestLeave()).toBe(false);
      channels[0]!.handlers.onView({ ...position().view, outcome: RESIGNED_A });
      vi.advanceTimersByTime(60_000);

      expect(leaves()).toBe(0);
      expect(finished).toEqual(["m1"]);
    });

    it("demande l'écran de fin, jamais le menu, si l'abandon reste sans vue finale", () => {
      const { controller, seat, leaves, finished } = harness();
      controller.sit("m1", "seat-1");
      seat();
      controller.requestLeave();
      controller.confirmLeave();
      expect(controller.resigning).toBe(true);

      vi.advanceTimersByTime(6000);

      expect(finished).toEqual(["m1"]);
      expect(leaves()).toBe(0);
    });

    it("mène aussi à l'écran de fin un abandon tapé dans la console", () => {
      const { controller, channels, seat, finished } = harness();
      controller.sit("m1", "seat-1");
      seat();

      controller.play({ kind: "resign" });

      expect(channels[0]!.submitted).toEqual([{ kind: "resign" }]);
      expect(controller.resigning).toBe(true);
      vi.advanceTimersByTime(6000);
      expect(finished).toEqual(["m1"]);
    });

    it("oublie l'abandon en attente quand la partie se referme", () => {
      const { controller, seat, finished } = harness();
      controller.sit("m1", "seat-1");
      seat();
      controller.requestLeave();
      controller.confirmLeave();

      controller.close();
      vi.advanceTimersByTime(6000);

      expect(controller.resigning).toBe(false);
      expect(finished).toEqual([]);
    });

    it("n'abandonne pas quand le joueur se ravise", () => {
      const { controller, seat } = harness();
      controller.sit("m1", "seat-1");
      const channel = seat();
      controller.requestLeave();

      controller.cancelLeave();

      expect(channel.submitted).toEqual([]);
      expect(controller.leaving).toBe(false);
    });
  });

  describe("connexion perdue", () => {
    it("quitte quand le serveur ne tient plus le joueur assis", async () => {
      const { controller, channels, leaves, lost } = harness();
      controller.sit("m1", "seat-1");

      channels[0]!.handlers.onStatus("unreachable");
      await vi.runAllTimersAsync();

      expect(leaves()).toBe(1);
      expect(lost()).toBe(1);
    });

    it("laisse le canal réessayer quand le réseau est simplement coupé", async () => {
      const { controller, channels, leaves } = harness({
        stillSeated: () => Promise.resolve("unknown"),
      });
      controller.sit("m1", "seat-1");

      channels[0]!.handlers.onStatus("unreachable");
      await vi.runAllTimersAsync();

      expect(leaves()).toBe(0);
    });

    it("ignore une réponse qui arrive après la fermeture de la partie", async () => {
      let answer: (value: "gone") => void = () => undefined;
      const { controller, channels, leaves } = harness({
        stillSeated: () => new Promise((resolve) => (answer = resolve)),
      });
      controller.sit("m1", "seat-1");
      channels[0]!.handlers.onStatus("unreachable");

      controller.close();
      answer("gone");
      await vi.runAllTimersAsync();

      expect(leaves()).toBe(0);
    });
  });

  describe("vues du serveur", () => {
    /** La même position, l'éclaireur d'une case plus loin. */
    const moved = () => {
      const { view } = position();
      return {
        ...view,
        ownPieces: view.ownPieces.map((piece) =>
          piece.id === "a-scout" ? { ...piece, coord: { x: 1, y: 0 } } : piece,
        ),
      };
    };

    it("lève le coup en attente, anime le déplacement et redessine l'ATH", () => {
      const { controller, channels, seat, log } = harness();
      controller.sit("m1", "seat-1");
      seat();
      controller.play(STEP);
      const islands = log.islands;

      channels[0]!.handlers.onView(moved());

      expect(controller.pending).toBe(false);
      expect(controller.animation).toBeDefined();
      expect(log.islands).toBe(islands + 1);
    });

    it("mène l'animation à son terme", () => {
      const { controller, channels, seat } = harness();
      controller.sit("m1", "seat-1");
      seat();
      channels[0]!.handlers.onView(moved());

      controller.advance(1);
      expect(controller.animation).toBeDefined();
      controller.advance(60_000);
      expect(controller.animation).toBeUndefined();
    });

    it("efface le message de l'ATH à la vue suivante", () => {
      const { controller, channels, seat } = harness();
      controller.sit("m1", "seat-1");
      seat();
      channels[0]!.handlers.onRejected({ code: "not-your-turn", activePlayer: "B" });

      channels[0]!.handlers.onView(moved());

      expect(controller.notice).toBeUndefined();
    });

    it("passe à l'écran de fin de la partie jouée dès que la vue porte une issue", () => {
      const { controller, channels, seat, finished } = harness();
      controller.sit("m1", "seat-1");
      seat();

      channels[0]!.handlers.onView({ ...position().view, outcome: RESIGNED_B });

      expect(finished).toEqual(["m1"]);
      // La fenêtre de fin est celle du spectateur : le joueur a son écran.
      expect(controller.ended).toBeUndefined();
    });

    it("montre au spectateur la fin de la partie de son ami, sans écran de fin", () => {
      const { controller, channels, seat, log, finished } = harness();
      controller.watch("Ada", "m1", "A");
      seat(true);
      const islands = log.islands;

      channels[0]!.handlers.onView({ ...position().view, outcome: RESIGNED_B });

      expect(controller.ended).toEqual({ outcome: RESIGNED_B, side: "A", friend: "Ada" });
      expect(log.islands).toBe(islands + 1);
      expect(finished).toEqual([]);
    });

    it("laisse le spectateur écarter la fin, jusqu'à la partie suivante", () => {
      const { controller, channels, seat } = harness();
      controller.watch("Ada", "m1", "A");
      seat(true);
      channels[0]!.handlers.onView({ ...position().view, outcome: RESIGNED_B });

      controller.dismissEnd();
      expect(controller.ended).toBeUndefined();

      controller.watch("Ada", "m2", "A");
      controller.dismissEnd();
      seat(true);
      channels[1]!.handlers.onView({ ...position().view, outcome: RESIGNED_A });
      expect(controller.ended).toBeDefined();
    });

    it("signale une version périmée et une reconnexion, sans rien quitter", () => {
      const { controller, channels, seat, leaves } = harness();
      controller.sit("m1", "seat-1");
      seat();

      channels[0]!.handlers.onOutdated(7);
      channels[0]!.handlers.onStatus("reconnecting");

      expect(controller.notice).toEqual({ text: expect.any(String), tone: "info" });
      expect(leaves()).toBe(0);
    });

    it("ne signale pas une reconnexion avant que la partie existe", () => {
      const { controller, channels } = harness();
      controller.sit("m1", "seat-1");

      channels[0]!.handlers.onStatus("reconnecting");

      expect(controller.notice).toBeUndefined();
    });
  });

  describe("clic sur le plateau", () => {
    it("sélectionne sa pièce, puis joue vers une case permise", () => {
      const { controller, channels, seat } = harness();
      controller.sit("m1", "seat-1");
      seat();

      controller.pick({ x: 0, y: 0 });
      expect(controller.selection?.piece.id).toBe("a-scout");

      controller.pick({ x: 1, y: 0 });
      expect(channels[0]!.submitted).toEqual([STEP]);
      expect(controller.pending).toBe(true);
    });

    it("n'envoie pas un second coup tant que le premier attend sa réponse", () => {
      const { controller, channels, seat } = harness();
      controller.sit("m1", "seat-1");
      seat();
      controller.play(STEP);

      controller.pick({ x: 0, y: 0 });
      controller.pick({ x: 1, y: 0 });

      expect(channels[0]!.submitted).toEqual([STEP]);
    });

    it("ne joue rien pour un spectateur", () => {
      const { controller, channels, seat } = harness();
      controller.watch("Ada", "m1", "A");
      seat(true);

      controller.pick({ x: 0, y: 0 });
      controller.pick({ x: 1, y: 0 });

      expect(channels[0]!.submitted).toEqual([]);
    });

    it("désélectionne en recliquant, et en cliquant hors plateau", () => {
      const { controller, seat } = harness();
      controller.sit("m1", "seat-1");
      seat();

      controller.pick({ x: 0, y: 0 });
      controller.pick({ x: 0, y: 0 });
      expect(controller.selection).toBeUndefined();

      controller.pick({ x: 0, y: 0 });
      controller.pick(undefined);
      expect(controller.selection).toBeUndefined();
    });

    it("ne fait rien sans partie", () => {
      const { controller } = harness();

      controller.pick({ x: 0, y: 0 });

      expect(controller.selection).toBeUndefined();
    });

    it("efface la sélection quand le coup part", () => {
      const { controller, seat } = harness();
      controller.sit("m1", "seat-1");
      seat();
      controller.pick({ x: 0, y: 0 });

      controller.play(STEP);

      expect(controller.selection).toBeUndefined();
    });
  });

  describe("déploiement", () => {
    const announce = (channel: FakeChannel, remainingMs: number) => {
      const { board } = position();
      channel.handlers.onDeployment({
        player: "A",
        scenario: "open",
        board,
        rulesetVersion: VERSION,
        deployment: { remainingMs } as DeploymentState,
      });
    };

    it("montre l'annonce, puis l'efface à la première vue", () => {
      const { controller, channels, events, seat } = harness();
      controller.sit("m1", "seat-1");

      announce(channels[0]!, 30_000);
      expect(controller.deploying?.deployment.remainingMs).toBe(30_000);
      expect(events.at(-1)).toEqual({ kind: "deploying" });

      seat();
      expect(controller.deploying).toBeUndefined();
    });

    it("n'écrase pas l'instant d'arrivée tant que le temps restant ne change pas", () => {
      const { controller, channels } = harness();
      controller.sit("m1", "seat-1");
      announce(channels[0]!, 30_000);
      const first = controller.deploying!.receivedAt;

      vi.advanceTimersByTime(500);
      announce(channels[0]!, 30_000);

      expect(controller.deploying!.receivedAt).toBe(first);
    });

    it("garde un refus du serveur pour l'écran de déploiement, sans rouvrir le jeu", () => {
      const { controller, channels, setStage } = harness();
      controller.sit("m1", "seat-1");
      announce(channels[0]!, 30_000);
      setStage("deploying");

      channels[0]!.handlers.onRejected({ code: "already-locked" });

      expect(controller.deploying?.rejection).toBeTypeOf("string");
      expect(controller.notice).toBeUndefined();
    });

    it("efface le refus à l'écran dès le renvoi, pour qu'un refus identique s'y voie", () => {
      const shown: (string | undefined)[] = [];
      const { controller, channels, setStage } = harness({
        showIslands: () => void shown.push(controller.deploying?.rejection),
      });
      controller.sit("m1", "seat-1");
      announce(channels[0]!, 30_000);
      setStage("deploying");
      const reject = () => channels[0]!.handlers.onRejected({ code: "already-locked" });

      reject();
      const refusal = controller.deploying?.rejection;
      shown.length = 0;
      controller.deploying!.onDeploy([]);
      reject();

      expect(refusal).toBeTypeOf("string");
      expect(shown).toEqual([undefined, refusal]);
    });

    it("ignore la relecture des équipes d'une partie refermée", async () => {
      const { controller, channels, presetReads } = harness();
      controller.sit("m1", "seat-1");
      controller.sit("m2", "seat-2");
      announce(channels[1]!, 30_000);

      // La relecture lancée pour m1 répond après que m2 a pris la table.
      const late: TeamPreset[] = [{ id: "late" } as unknown as TeamPreset];
      presetReads[0]!(late);
      await vi.runAllTimersAsync();
      expect(controller.deploying?.presets).toEqual([]);

      // Celle de la partie courante, en revanche, est reprise.
      const current: TeamPreset[] = [{ id: "current" } as unknown as TeamPreset];
      presetReads[1]!(current);
      await vi.runAllTimersAsync();
      expect(controller.deploying?.presets).toBe(current);
    });
  });

  describe("ATH", () => {
    const card = (handle: string) => ({ handle, elo: 1200, played: 0, won: 0, feats: [] });

    it("décrit la pièce d'un clic droit, puis la pièce cliquée à sa place", () => {
      const { controller, seat } = harness();
      controller.sit("m1", "seat-1");
      seat();

      controller.inspect({ x: 0, y: 13 });
      expect(controller.sheet?.piece.id).toBe("a-cmd");

      controller.pick({ x: 0, y: 0 });
      expect(controller.sheet?.piece.id).toBe("a-scout");
    });

    it("ferme la fiche d'un clic droit dans le vide", () => {
      const { controller, seat } = harness();
      controller.sit("m1", "seat-1");
      seat();
      controller.inspect({ x: 0, y: 13 });

      controller.inspect({ x: 5, y: 5 });

      expect(controller.sheet).toBeUndefined();
    });

    it("retient les plaques et l'absence de l'adversaire, jusqu'à son retour", () => {
      const { controller, channels, seat } = harness();
      controller.sit("m1", "seat-1");
      seat();
      const handlers = channels[0]!.handlers;

      handlers.onPlayers?.({ self: card("anne"), opponent: card("nyx") });
      handlers.onOpponentPresence?.({ forfeitInMs: 25_000 });
      expect(controller.players?.opponent.handle).toBe("nyx");
      expect(controller.opponentAway?.forfeitInMs).toBe(25_000);

      handlers.onOpponentPresence?.(undefined);
      expect(controller.opponentAway).toBeUndefined();
    });

    it("oublie tout cela en quittant la partie", () => {
      const { controller, channels, seat } = harness();
      controller.sit("m1", "seat-1");
      seat();
      channels[0]!.handlers.onPlayers?.({ self: card("anne"), opponent: card("nyx") });

      controller.close();

      expect(controller.players).toBeUndefined();
      expect(controller.sheet).toBeUndefined();
    });
  });
});
