import type { ChatMessage, MessageReaction, Reaction } from "@occulis/protocol";

/**
 * Le fil d'une conversation, tel que l'écran le tient : pur, d'où ses tests. Un message peut
 * arriver par l'envoi et par le canal, une page peut se relire : rien n'y est en double.
 */

/** Ajoute un message au fil, une seule fois. */
export function withMessage(
  current: readonly ChatMessage[],
  message: ChatMessage,
): readonly ChatMessage[] {
  return current.some((known) => known.id === message.id) ? current : [...current, message];
}

/** Deux morceaux du même fil, sans doublon, dans l'ordre d'envoi. */
export function merged(
  incoming: readonly ChatMessage[],
  current: readonly ChatMessage[],
): readonly ChatMessage[] {
  const byId = new Map(current.map((message) => [message.id, message]));
  for (const message of incoming) byId.set(message.id, message);
  return [...byId.values()].sort((a, b) => a.createdAt - b.createdAt);
}

/** Les messages reçus de cet ami que le fil sait non lus. */
export function unreadIds(current: readonly ChatMessage[], friendId: string): readonly string[] {
  return current
    .filter((message) => message.sender === friendId && message.readAt === null)
    .map((message) => message.id);
}

/** Le fil, ces messages-là marqués lus : ils ne seront pas annoncés deux fois. */
export function withRead(
  current: readonly ChatMessage[],
  messageIds: readonly string[],
  readAt: number,
): readonly ChatMessage[] {
  return current.map((message) =>
    messageIds.includes(message.id) ? { ...message, readAt } : message,
  );
}

/** Les réactions d'un message du fil ont changé ; un message inconnu laisse le fil tel quel. */
export function withReactions(
  current: readonly ChatMessage[],
  messageId: string,
  reactions: readonly MessageReaction[],
): readonly ChatMessage[] {
  if (!current.some((message) => message.id === messageId)) return current;
  return current.map((message) => (message.id === messageId ? { ...message, reactions } : message));
}

/**
 * La réaction à envoyer quand le lecteur choisit `chosen` : la même qu'il a déjà posée se
 * retire (`null`), une autre la remplace. Le lecteur est celui qui n'est pas `friendId`.
 */
export function nextReaction(
  message: ChatMessage,
  friendId: string,
  chosen: Reaction,
): Reaction | null {
  const mine = message.reactions.find((reaction) => reaction.player !== friendId);
  return mine?.reaction === chosen ? null : chosen;
}
