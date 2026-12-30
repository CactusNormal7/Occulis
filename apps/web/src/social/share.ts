import type {
  Friend,
  MeCurrentMatch,
  MeMatchSummary,
  ShareRequest,
  SharedItem,
} from "@occulis/protocol";

/**
 * Le partage dans une conversation, en logique pure : ce que le lecteur peut partager, et
 * où mène ce qu'on lui a partagé.
 */

export interface ShareOption {
  readonly key: string;
  readonly request: ShareRequest;
  /** De quoi le libeller : l'adversaire (absent s'il est introuvable) et le résultat, ou le pseudo présenté. */
  readonly name: string | undefined;
  readonly result?: MeMatchSummary["result"] | undefined;
}

export interface ShareOptions {
  readonly replay: readonly ShareOption[];
  readonly live: readonly ShareOption[];
  readonly player: readonly ShareOption[];
}

/**
 * Ses parties finies (la page la plus récente de son historique), sa partie en cours, et
 * ses autres amis — jamais celui à qui l'on écrit, qui connaît déjà sa propre fiche, ni la
 * partie en cours si c'est lui l'adversaire : il ne pourrait pas la regarder.
 */
export function shareOptions(
  matches: readonly MeMatchSummary[],
  current: MeCurrentMatch | null,
  friends: readonly Friend[],
  friendId: string,
): ShareOptions {
  const replay = matches
    .filter((match) => match.finishedAt !== null)
    .map((match) => ({
      key: `replay:${match.id}`,
      request: { kind: "replay", matchId: match.id } as const,
      name: match.opponent,
      result: match.result,
    }));
  const ongoing = matches.find((match) => match.id === current?.matchId);
  const live =
    current === null || ongoing?.opponentId === friendId
      ? []
      : [
          {
            key: `live:${current.matchId}`,
            request: { kind: "live", matchId: current.matchId } as const,
            name: ongoing?.opponent,
          },
        ];
  const player = friends
    .filter((friend) => friend.id !== friendId)
    .map((friend) => ({
      key: `player:${friend.id}`,
      request: { kind: "player", playerId: friend.id } as const,
      name: friend.handle,
    }));
  return { replay, live, player };
}

/**
 * Le replay d'une partie partagée, dans le profil : le sien par l'historique, celui d'un
 * ami par sa fiche — de son point de vue, la seule route qui l'ouvre à un ami.
 */
export function sharedReplayHref(matchId: string, owner: string, friendId: string): string {
  const id = encodeURIComponent;
  return owner === friendId
    ? `/profile/#/friends/${id(owner)}/matches/${id(matchId)}`
    : `/profile/#/matches/${id(matchId)}`;
}

/** La fiche d'un ami dans le profil. */
export function friendHref(playerId: string): string {
  return `/profile/#/friends/${encodeURIComponent(playerId)}`;
}

/** Le partage est-il celui du lecteur ? Une partie partagée est toujours celle de l'expéditeur. */
export function ownedByReader(item: SharedItem, friendId: string): boolean {
  return (item.kind === "replay" || item.kind === "live") && item.owner !== friendId;
}
