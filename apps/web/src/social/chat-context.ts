import type { PlayerId } from "@occulis/core";
import type { Friend, Relation, SocialServerMessage } from "@occulis/protocol";

/**
 * Ce qu'une conversation demande à la page qui l'accueille — le profil comme le jeu, qui
 * tiennent chacun leur état social à leur façon (`profile/social.ts`, `app/friends.ts`).
 * La conversation ne lit jamais cet état elle-même : elle passe par ces fonctions.
 */
export interface ChatContext {
  /** Session d'emprunt : on lit, on n'écrit ni ne réagit. */
  readonly readOnly: boolean;
  /** S'abonne aux poussées du canal social ; rend de quoi se désabonner. */
  readonly listen: (listener: (message: SocialServerMessage) => void) => () => void;
  /**
   * Le canal vient de s'ouvrir, ou de se rouvrir : ce qu'il a poussé entre-temps est perdu,
   * et la liste d'amis vient d'être relue. Rend de quoi se désabonner.
   */
  readonly onOpened: (listener: () => void) => () => void;
  /**
   * Ces messages de cet ami viennent d'être vus. La page se redessine aussitôt : ne jamais
   * l'appeler pendant un rendu.
   */
  readonly markRead: (friendId: string, messageIds: readonly string[]) => void;
  /** Ce qu'est un joueur pour le lecteur, d'après sa liste d'amis. */
  readonly relation: (playerId: string) => Relation | undefined;
  readonly friends: () => readonly Friend[];
  /** Demande un joueur en ami ; rend le refus mis en mots, ou `undefined`. */
  readonly requestFriend: (playerId: string) => Promise<string | undefined>;
  /** Regarder la partie d'un ami, depuis le jeu ; absent ailleurs (un lien y mène). */
  readonly watch?: ((handle: string, matchId: string, side: PlayerId) => void) | undefined;
}
