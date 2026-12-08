import { REACTIONS, type MessageReaction, type Reaction } from "@occulis/protocol";
import type { ReactionChoice, ThreadReaction } from "@occulis/ui";

/**
 * Les réactions telles que le fil les montre. Pur : la palette vient du protocole, les
 * symboles d'ici (des émojis, identiques dans toutes les langues), les libellés du
 * dictionnaire, passés par l'appelant.
 */
export const REACTION_SYMBOLS: Readonly<Record<Reaction, string>> = {
  like: "👍",
  love: "❤️",
  laugh: "😂",
  wow: "😮",
  sad: "😢",
  fire: "🔥",
};

export type ReactionLabels = Readonly<Record<Reaction, string>>;

/** La palette proposée sous un message, dans l'ordre du protocole. */
export function reactionChoices(labels: ReactionLabels): ReactionChoice[] {
  return REACTIONS.map((key) => ({ key, symbol: REACTION_SYMBOLS[key], label: labels[key] }));
}

/**
 * Une pastille par réaction distincte, dans l'ordre de la palette, comptée ; `mine` si le
 * lecteur — celui qui n'est pas `friendId` — l'a posée.
 */
export function threadReactions(
  reactions: readonly MessageReaction[],
  friendId: string,
  labels: ReactionLabels,
): ThreadReaction[] {
  return REACTIONS.flatMap((key) => {
    const posed = reactions.filter((reaction) => reaction.reaction === key);
    if (posed.length === 0) return [];
    return [
      {
        key,
        symbol: REACTION_SYMBOLS[key],
        label: labels[key],
        count: posed.length,
        mine: posed.some((reaction) => reaction.player !== friendId),
      },
    ];
  });
}
