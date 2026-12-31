import type { ShareRequest } from "@occulis/protocol";

/**
 * Les messages privés entre amis, en logique pure : ce qu'un message peut contenir, ce
 * qu'il peut partager, et à quel rythme on peut en envoyer.
 */

export const MAX_MESSAGE_LENGTH = 500;

/** Fenêtre glissante de la limite d'envoi. */
export const MESSAGE_WINDOW_MS = 60 * 1000;
export const MESSAGES_PER_WINDOW = 20;

/** Les messages plus anciens sont purgés par le cron nocturne. */
export const MESSAGE_RETENTION_MS = 90 * 24 * 60 * 60 * 1000;

export const CHAT_PAGE_SIZE = 50;

export type MessageError = "MESSAGE_EMPTY" | "MESSAGE_TOO_LONG" | "BAD_SHARE";

export type MessageCheck =
  | { readonly ok: true; readonly body: string }
  | { readonly ok: false; readonly code: MessageError };

/**
 * NFKC, comme les pseudos : deux messages identiques à l'œil le sont aussi en base.
 * Les retours à la ligne survivent, mais pas en rafale, et les caractères de contrôle
 * disparaissent — ils ne servent qu'à casser l'affichage de l'autre.
 */
export function checkMessage(raw: unknown): MessageCheck {
  if (typeof raw !== "string") return { ok: false, code: "MESSAGE_EMPTY" };
  const body = raw
    .normalize("NFKC")
    .replace(/\r\n?/gu, "\n")
    .replace(/[^\P{Cc}\n]/gu, "")
    .replace(/\n{3,}/gu, "\n\n")
    .trim();
  if (body.length === 0) return { ok: false, code: "MESSAGE_EMPTY" };
  if ([...body].length > MAX_MESSAGE_LENGTH) return { ok: false, code: "MESSAGE_TOO_LONG" };
  return { ok: true, body };
}

/** Un identifiant venu du client : celui d'une partie, d'un joueur ou d'un message. */
const ID = /^[\w-]{1,64}$/u;

/**
 * La forme d'un partage demandé, sans rien lire en base : que la partie soit bien celle de
 * l'expéditeur, ou le joueur bien réel, la route le vérifie ensuite.
 */
export function readShare(raw: unknown): ShareRequest | undefined {
  if (typeof raw !== "object" || raw === null) return undefined;
  const { kind, matchId, playerId } = raw as Record<string, unknown>;
  if ((kind === "replay" || kind === "live") && typeof matchId === "string" && ID.test(matchId))
    return { kind, matchId };
  if (kind === "player" && typeof playerId === "string" && ID.test(playerId))
    return { kind, playerId };
  return undefined;
}

/**
 * Les messages que le lecteur dit avoir vus : un par un, et non « tout le fil », car un
 * message que son écran a manqué doit rester non lu. `undefined` si la liste est mal formée.
 */
export function readMessageIds(raw: unknown): readonly string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const ids: readonly unknown[] = raw;
  return ids.every((id): id is string => typeof id === "string" && ID.test(id)) ? ids : undefined;
}

export type OutgoingCheck =
  | { readonly ok: true; readonly body: string; readonly share: ShareRequest | undefined }
  | { readonly ok: false; readonly code: MessageError };

/**
 * Ce qu'un envoi peut porter : du texte, un partage, ou les deux. Un partage seul part
 * sans texte ; un partage mal formé refuse tout l'envoi plutôt que de partir sans lui.
 * Présenter à un ami sa propre fiche, ou la sienne, ne lui apprend rien : refusé aussi.
 */
export function checkOutgoing(
  rawBody: unknown,
  rawShare: unknown,
  sender: string,
  recipient: string,
): OutgoingCheck {
  const share = rawShare === undefined || rawShare === null ? undefined : readShare(rawShare);
  if (rawShare !== undefined && rawShare !== null && share === undefined)
    return { ok: false, code: "BAD_SHARE" };
  if (share?.kind === "player" && (share.playerId === sender || share.playerId === recipient))
    return { ok: false, code: "BAD_SHARE" };
  const blank = rawBody === undefined || (typeof rawBody === "string" && rawBody.trim() === "");
  if (share !== undefined && blank) return { ok: true, body: "", share };
  const checked = checkMessage(rawBody);
  return checked.ok ? { ok: true, body: checked.body, share } : checked;
}
