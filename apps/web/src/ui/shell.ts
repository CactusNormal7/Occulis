import { type Identity, canPlay } from "../net/auth.js";
import type { QueueSeeking, Stage } from "./flow.js";
import { describeIdentity, describeWaiting, describeWaitingTitle } from "./messages.js";
import { messages } from "../locale/current.js";
import { sweepVeil } from "./veil.js";

/**
 * Les écrans : compte, menu, attente, partie, fin de partie. Un seul est visible à la fois.
 *
 * Ce module montre ce que `flow.ts` a décidé — il ne décide rien lui-même, et
 * n'appelle jamais le réseau : il rend les gestes du joueur à la racine de
 * composition. C'est le pendant DOM de la machine à états, et le seul endroit qui
 * connaisse les identifiants de la page avec `app/page.ts`.
 *
 * L'écran de compte n'est ici qu'un conteneur montré ou masqué : son contenu est
 * l'îlot Vue de `src/account/`, sur la charte.
 *
 * Ces écrans paraissent sans l'ouverture des fenêtres (`revealWindow`), réservée aux
 * fenêtres qu'un clic ouvre (docs/design.md 8.1). Une seule bascule s'anime : du menu vers
 * l'attente — recherche ou création d'une partie —, sous le voile tramé du changement de
 * thème (`sweepVeil`). Le menu reste à l'écran jusqu'à ce que le voile le couvre.
 */
export interface ShellElements {
  readonly boot: HTMLElement;
  readonly auth: HTMLElement;
  readonly menu: HTMLElement;
  readonly waiting: HTMLElement;
  /** Le déploiement, les équipes et l'écran de fin : des îlots Vue, ici seulement montrés ou masqués. */
  readonly deploy: HTMLElement;
  readonly teams: HTMLElement;
  readonly codex: HTMLElement;
  readonly debrief: HTMLElement;
  readonly teamsEntry: HTMLButtonElement;
  readonly codexEntry: HTMLButtonElement;
  /** Le canevas de jeu, montré seulement une fois la partie commencée. */
  readonly board: HTMLElement;
  /** L'hôte de l'ATH (`hud/`), montré avec le plateau. */
  readonly hud: HTMLElement;

  readonly identity: HTMLElement;
  /** Le lien vers `/admin/`, montré aux seuls administrateurs. */
  readonly admin: HTMLElement;
  /** Le lien vers le profil, en haut à droite, et le pseudo qu'il affiche. */
  readonly corner: HTMLElement;
  readonly cornerName: HTMLElement;
  /** Renvoie le message de vérification ; montré tant que l'adresse ne l'est pas. */
  readonly resend: HTMLButtonElement;
  readonly signOut: HTMLButtonElement;
  /** Le bandeau d'usurpation, et son bouton de retour au compte administrateur. */
  readonly impersonation: HTMLElement;
  readonly impersonated: HTMLElement;
  readonly stopImpersonating: HTMLButtonElement;
  readonly notice: HTMLElement;
  readonly quick: HTMLButtonElement;
  readonly host: HTMLButtonElement;
  readonly joinForm: HTMLFormElement;
  readonly joinCode: HTMLInputElement;
  readonly join: HTMLButtonElement;

  readonly waitingTitle: HTMLElement;
  readonly waitingNote: HTMLElement;
  readonly waitingCode: HTMLElement;
  readonly waitingElapsed: HTMLElement;
  readonly copy: HTMLButtonElement;
  readonly copyTitle: HTMLElement;
  readonly cancel: HTMLButtonElement;
}

export interface ShellOptions {
  readonly elements: ShellElements;
  /** Le joueur demande une partie ; `code` n'accompagne que « rejoindre ». */
  readonly onSeek: (seeking: QueueSeeking, code?: string) => void;
  /** Retour au menu depuis une attente. */
  readonly onCancel: () => void;
  /** L'administrateur quitte l'identité d'emprunt. */
  readonly onStopImpersonating: () => void;
  readonly onSignOut: () => void;
  readonly onResend: () => void;
  /** Le joueur ouvre ses équipes préparées. */
  readonly onTeams: () => void;
  readonly onCodex: () => void;
}

export interface Shell {
  render(stage: Stage): void;
  /** L'identité rendue par le serveur : elle ouvre ou ferme les entrées du menu. */
  setIdentity(identity: Identity): void;
  /** Un mot au joueur sur l'écran de menu — un code refusé, une partie terminée. */
  notify(message: string): void;
  /** Un mot sur l'écran d'attente, à la place de la phrase d'attente — une partie non acceptée. */
  notifyWaiting(message: string): void;
}

export function attachShell(options: ShellOptions): Shell {
  const e = options.elements;
  let playable = false;
  let signedIn = false;
  let onMenu = false;
  // Le coin n'a de sens qu'au menu : en attente, il ferait quitter la file ; en partie, il
  // ferait quitter le siège.
  const showCorner = (): void => {
    e.corner.hidden = !(signedIn && onMenu);
  };

  e.quick.addEventListener("click", () => options.onSeek("quick"));
  e.stopImpersonating.addEventListener("click", () => options.onStopImpersonating());
  e.signOut.addEventListener("click", () => options.onSignOut());
  e.resend.addEventListener("click", () => options.onResend());
  e.host.addEventListener("click", () => options.onSeek("host"));
  e.teamsEntry.addEventListener("click", () => options.onTeams());
  e.codexEntry.addEventListener("click", () => options.onCodex());

  e.joinForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const code = e.joinCode.value.trim();
    if (code.length === 0 || !playable) return;
    options.onSeek("join", code);
  });

  // Le code est fait pour être recopié à la main : la saisie est mise en capitales
  // à mesure, pour qu'elle ressemble à ce que l'hôte a sous les yeux.
  e.joinCode.addEventListener("input", () => {
    e.joinCode.value = e.joinCode.value.toUpperCase();
  });

  e.cancel.addEventListener("click", () => options.onCancel());

  e.copy.addEventListener("click", () => {
    void navigator.clipboard?.writeText(e.waitingCode.textContent ?? "").then(() => {
      e.copyTitle.textContent = messages().game.waiting.copied;
    });
  });

  /** Le temps passé à attendre, compté depuis l'entrée dans l'attente, à la seconde. */
  let waitingSince: number | undefined;
  let waitingClock: ReturnType<typeof setInterval> | undefined;
  const showElapsed = (): void => {
    if (waitingSince === undefined) return;
    const seconds = Math.floor((Date.now() - waitingSince) / 1000);
    const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
    e.waitingElapsed.textContent = messages().game.waiting.elapsed(time);
  };
  const followWaiting = (waiting: boolean): void => {
    if (waiting && waitingSince === undefined) {
      waitingSince = Date.now();
      showElapsed();
      waitingClock = setInterval(showElapsed, 1000);
    } else if (!waiting && waitingSince !== undefined) {
      waitingSince = undefined;
      clearInterval(waitingClock);
    }
  };

  /** Les écrans à montrer pour `stage` — appliqués tout de suite, ou sous le voile. */
  let shown: Stage | undefined;
  let veiled: Stage | undefined;
  const show = (stage: Stage): void => {
    shown = stage;
    e.boot.hidden = stage.kind !== "boot";
    e.auth.hidden = stage.kind !== "auth";
    e.menu.hidden = stage.kind !== "menu";
    // La fenêtre d'acceptation se pose sur l'écran d'attente, qui reste derrière elle.
    e.waiting.hidden = stage.kind !== "waiting" && stage.kind !== "proposal";
    e.deploy.hidden = stage.kind !== "deploying";
    e.teams.hidden = stage.kind !== "teams";
    e.codex.hidden = stage.kind !== "codex";
    e.debrief.hidden = stage.kind !== "debrief";
    e.board.hidden = stage.kind !== "game";
    e.hud.hidden = stage.kind !== "game";
    onMenu = stage.kind === "menu";
    showCorner();
  };

  const render = (stage: Stage): void => {
    if (veiled !== undefined) {
      // Le voile passe déjà : c'est l'étape la plus récente qu'il découvrira.
      veiled = stage;
    } else if (shown?.kind === "menu" && stage.kind === "waiting") {
      veiled = stage;
      sweepVeil(() => {
        const latest = veiled;
        veiled = undefined;
        if (latest !== undefined) show(latest);
      });
    } else {
      show(stage);
    }

    // La fenêtre d'acceptation se pose sur l'attente : le temps continue d'y courir.
    followWaiting(stage.kind === "waiting" || stage.kind === "proposal");
    if (stage.kind === "menu") {
      e.joinCode.value = "";
      return;
    }
    if (stage.kind !== "waiting") return;

    e.waitingTitle.textContent = describeWaitingTitle(stage.seeking, stage.code);
    e.waitingNote.textContent = describeWaiting(stage.seeking, stage.code, stage.friend);
    const showCode = stage.code !== undefined;
    e.waitingCode.hidden = !showCode;
    // Le presse-papiers n'existe pas hors contexte sécurisé : proposer le bouton
    // sans lui ferait cliquer dans le vide.
    e.copy.hidden = !showCode || navigator.clipboard === undefined;
    e.copyTitle.textContent = messages().game.waiting.copy;
    if (stage.code !== undefined) e.waitingCode.textContent = stage.code;
  };

  const setIdentity = (identity: Identity): void => {
    // Proposer les entrées à un compte que la file refuserait ferait cliquer sur un refus.
    playable = canPlay(identity);
    e.identity.textContent = describeIdentity(identity);
    for (const button of [e.quick, e.host, e.join]) button.disabled = !playable;
    e.teamsEntry.disabled = !identity.signedIn;
    e.joinCode.disabled = !playable;
    e.admin.hidden = identity.admin !== true;
    signedIn = identity.signedIn;
    e.cornerName.textContent = identity.handle ?? "";
    showCorner();
    e.resend.hidden = !identity.signedIn || identity.emailVerified !== false;
    e.impersonation.hidden = identity.impersonating !== true;
    e.impersonated.textContent = identity.handle ?? "";
  };

  return {
    render,
    setIdentity,
    notify: (message) => {
      e.notice.textContent = message;
    },
    notifyWaiting: (message) => {
      e.waitingNote.textContent = message;
    },
  };
}
