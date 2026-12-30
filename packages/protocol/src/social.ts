/**
 * Le système d'amis : les réponses des routes `/api/friends/*`, `/api/players/search`
 * et `/api/blocks/*`, et les messages du canal social (`/api/social`).
 *
 * Comme pour le profil, rien ici ne dépasse ce qu'un joueur a le droit de savoir : la
 * fiche d'un ami ne montre que ses parties rejouées **de son point de vue**, et un ami
 * qui regarde une partie ne reçoit que la vue du camp qu'il suit. Un blocage ne se
 * signale jamais à celui qui le subit. Les horodatages sont en millisecondes.
 */
import type { PlayerId } from "@occulis/core";
import type { MeRecord, MeResult } from "./me.js";

/** Ce que je suis pour un autre joueur, vu de mon côté. */
export type Relation =
  | "friend"
  /** Il m'a demandé en ami. */
  | "incoming"
  /** Je l'ai demandé en ami. */
  | "outgoing"
  /** Je l'ai bloqué. */
  | "blocked"
  | "none";

export interface SocialPlayer {
  readonly id: string;
  readonly handle: string;
}

/** Une partie en cours d'un ami, telle que la liste d'amis la montre. */
export interface LiveMatch {
  readonly id: string;
  /** Le camp que tient l'ami : c'est sa vue qu'un spectateur recevra. */
  readonly side: PlayerId;
  readonly opponent: string;
  readonly startedAt: number;
  /** L'ami accepte les spectateurs, et je ne suis pas son adversaire. */
  readonly watchable: boolean;
}

export interface Friend extends SocialPlayer {
  readonly online: boolean;
  readonly since: number;
  readonly allowSpectators: boolean;
  /** Messages reçus de lui et pas encore lus. */
  readonly unread: number;
  readonly matches: readonly LiveMatch[];
}

export interface FriendRequest extends SocialPlayer {
  readonly createdAt: number;
}

export interface FriendsOverview {
  readonly friends: readonly Friend[];
  readonly incoming: readonly FriendRequest[];
  readonly outgoing: readonly FriendRequest[];
  readonly blocked: readonly SocialPlayer[];
}

export interface PlayerSearchResult extends SocialPlayer {
  readonly relation: Relation;
}

export interface FriendProfile extends SocialPlayer {
  readonly online: boolean;
  readonly since: number;
  readonly allowSpectators: boolean;
  readonly record: MeRecord;
  readonly elo: number;
}

/**
 * La palette fixe des réactions à un message. Ce sont des clés : le symbole affiché et son
 * libellé vivent côté client. Un joueur pose au plus une réaction par message.
 */
export const REACTIONS = ["like", "love", "laugh", "wow", "sad", "fire"] as const;
export type Reaction = (typeof REACTIONS)[number];

export function isReaction(value: unknown): value is Reaction {
  return typeof value === "string" && (REACTIONS as readonly string[]).includes(value);
}

export interface MessageReaction {
  readonly player: string;
  readonly reaction: Reaction;
}

/** Ce qu'un message partage, tel que l'expéditeur le demande. */
export type ShareRequest =
  /** Une de ses parties finies, rejouée de son point de vue. */
  | { readonly kind: "replay"; readonly matchId: string }
  /** Sa partie en cours, que l'ami peut regarder s'il l'y autorise. */
  | { readonly kind: "live"; readonly matchId: string }
  /** La fiche d'un joueur, pour le présenter. */
  | { readonly kind: "player"; readonly playerId: string };

/**
 * Ce qu'un message partage, tel que le fil le montre : relu à chaque lecture, jamais figé
 * à l'envoi. Une partie partagée est toujours **une partie de l'expéditeur** (`owner`), et
 * sa fiche n'en dit que ce que la liste d'amis en dit déjà.
 */
export type SharedItem =
  | {
      readonly kind: "replay";
      readonly matchId: string;
      readonly owner: string;
      /** `null` quand le profil de l'adversaire est introuvable : le client le met en mots. */
      readonly opponent: string | null;
      readonly scenario: string;
      /** Du point de vue de l'expéditeur. */
      readonly result: MeResult;
    }
  | {
      readonly kind: "live";
      readonly matchId: string;
      readonly owner: string;
      /** Le camp de l'expéditeur : c'est sa vue qu'un spectateur recevra. */
      readonly side: PlayerId;
      readonly opponent: string | null;
      readonly scenario: string;
      /** Finie depuis le partage : elle ne se regarde plus, elle se rejoue. */
      readonly finished: boolean;
      /** L'expéditeur accepte les spectateurs. */
      readonly spectators: boolean;
    }
  | { readonly kind: "player"; readonly playerId: string; readonly handle: string }
  /** La chose partagée n'existe plus (compte supprimé, partie effacée). */
  | { readonly kind: "gone" };

export interface ChatMessage {
  readonly id: string;
  /** Identifiant de joueur de l'expéditeur. */
  readonly sender: string;
  readonly recipient: string;
  /** Vide pour un partage sans texte. */
  readonly body: string;
  readonly createdAt: number;
  readonly readAt: number | null;
  readonly share: SharedItem | null;
  /** Au plus une par joueur : l'expéditeur, le destinataire, ou les deux. */
  readonly reactions: readonly MessageReaction[];
}

export interface ChatPage {
  /** Du plus ancien au plus récent. */
  readonly messages: readonly ChatMessage[];
  /** D'autres messages plus anciens restent à charger (`?before=`). */
  readonly hasMore: boolean;
}

/** La réponse à `POST /api/friends/:id/messages/read` (`{ messageIds }`). */
export interface MessagesRead {
  /** Ceux que cette demande a marqués. */
  readonly read: number;
  /** Ceux de cet ami qui restent non lus. */
  readonly unread: number;
}

/** Une invitation à jouer, vivante tant que son auteur garde le jeu ouvert. */
export interface Challenge {
  readonly from: SocialPlayer;
  readonly to: SocialPlayer;
  readonly createdAt: number;
}

/**
 * Où s'ouvre le canal social. Seul le jeu peut s'asseoir à une partie : un défi exige
 * que son auteur ait le jeu ouvert, et l'annonce `matched` ne part que vers le jeu.
 */
export type SocialSurface = "game" | "profile";

export type SocialClientMessage = { readonly kind: "hello"; readonly protocol: number };

export type SocialServerMessage =
  | { readonly kind: "friend-request"; readonly from: SocialPlayer }
  | { readonly kind: "friend-accepted"; readonly friend: SocialPlayer }
  /** Une relation a changé (retrait, refus, annulation) : relire la liste. */
  | { readonly kind: "friends-changed" }
  | { readonly kind: "presence"; readonly playerId: string; readonly online: boolean }
  | { readonly kind: "message"; readonly message: ChatMessage }
  /** Les réactions d'un message ont changé ; `sender` et `recipient` désignent son fil. */
  | {
      readonly kind: "reaction";
      readonly messageId: string;
      readonly sender: string;
      readonly recipient: string;
      readonly reactions: readonly MessageReaction[];
    }
  | { readonly kind: "challenge"; readonly challenge: Challenge }
  | { readonly kind: "challenge-cancelled"; readonly from: string; readonly to: string }
  | {
      readonly kind: "matched";
      readonly matchId: string;
      readonly player: PlayerId;
      /** Jeton de siège, comme celui de la file d'attente. */
      readonly seat: string;
    }
  | { readonly kind: "protocol-mismatch"; readonly expected: number };
