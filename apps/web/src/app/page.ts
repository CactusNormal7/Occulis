import type { FriendsPanelElements } from "../ui/friends-panel.js";
import type { SettingsElements } from "../ui/settings.js";
import type { ShellElements } from "../ui/shell.js";

/**
 * Les identifiants de la page du jeu (`index.html`), regroupés par module qui les
 * reçoit. Avec `ui/shell.ts`, c'est le seul endroit qui les connaisse.
 */

/** Résout un `id` de la page, ou lève : un identifiant absent est une erreur de la page. */
export function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (found === null) throw new Error(`element #${id} not found`);
  return found as T;
}

/** L'hôte du canevas PixiJS. */
export function boardElement(): HTMLDivElement {
  return element<HTMLDivElement>("app");
}

/** Les canevas du plateau en fond : celui du menu, puis celui de l'attente. */
export function backdropBoardElements(): readonly HTMLCanvasElement[] {
  return ["menu-board", "waiting-board", "auth-board"].map((id) => element<HTMLCanvasElement>(id));
}

export function settingsElements(): SettingsElements {
  return {
    toggle: element<HTMLButtonElement>("settings-toggle"),
    panel: element<HTMLElement>("settings"),
  };
}

export function shellElements(board: HTMLElement): ShellElements {
  return {
    boot: element<HTMLElement>("screen-boot"),
    auth: element<HTMLElement>("screen-auth"),
    menu: element<HTMLElement>("screen-menu"),
    waiting: element<HTMLElement>("screen-waiting"),
    deploy: element<HTMLElement>("screen-deploy"),
    teams: element<HTMLElement>("screen-teams"),
    codex: element<HTMLElement>("screen-codex"),
    debrief: element<HTMLElement>("screen-debrief"),
    teamsEntry: element<HTMLButtonElement>("menu-teams"),
    codexEntry: element<HTMLButtonElement>("menu-codex"),
    board,
    hud: element<HTMLElement>("hud-root"),
    identity: element<HTMLElement>("menu-identity"),
    admin: element<HTMLElement>("menu-admin"),
    corner: element<HTMLElement>("account-corner"),
    cornerName: element<HTMLElement>("account-corner-name"),
    resend: element<HTMLButtonElement>("account-resend"),
    signOut: element<HTMLButtonElement>("account-signout"),
    impersonation: element<HTMLElement>("impersonation"),
    impersonated: element<HTMLElement>("impersonated"),
    stopImpersonating: element<HTMLButtonElement>("stop-impersonating"),
    notice: element<HTMLElement>("menu-notice"),
    quick: element<HTMLButtonElement>("play-quick"),
    host: element<HTMLButtonElement>("play-host"),
    joinForm: element<HTMLFormElement>("join-form"),
    joinCode: element<HTMLInputElement>("join-code"),
    join: element<HTMLButtonElement>("play-join"),
    waitingTitle: element<HTMLElement>("waiting-title"),
    waitingNote: element<HTMLElement>("waiting-note"),
    waitingCode: element<HTMLElement>("waiting-code"),
    waitingElapsed: element<HTMLElement>("waiting-elapsed"),
    copy: element<HTMLButtonElement>("waiting-copy"),
    copyTitle: element<HTMLElement>("waiting-copy-title"),
    cancel: element<HTMLButtonElement>("waiting-cancel"),
  };
}

export function friendsPanelElements(): FriendsPanelElements {
  return {
    root: element<HTMLElement>("menu-friends"),
    challenges: element<HTMLElement>("friends-challenges"),
    list: element<HTMLElement>("friends-list"),
    empty: element<HTMLElement>("friends-empty"),
  };
}
