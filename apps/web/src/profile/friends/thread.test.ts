import type { ChatMessage } from "@occulis/protocol";
import { describe, expect, it } from "vitest";
import { merged, nextReaction, unreadIds, withMessage, withReactions, withRead } from "./thread.js";

function message(id: string, createdAt: number, body = id): ChatMessage {
  return {
    id,
    sender: "anne",
    recipient: "bruno",
    body,
    createdAt,
    readAt: null,
    share: null,
    reactions: [],
  };
}

describe("withMessage", () => {
  it("ajoute un message nouveau à la fin du fil", () => {
    const thread = [message("1", 10)];
    expect(withMessage(thread, message("2", 20)).map((m) => m.id)).toEqual(["1", "2"]);
  });

  it("ignore un message déjà reçu, par l'envoi comme par le canal", () => {
    const thread = [message("1", 10)];
    expect(withMessage(thread, message("1", 10))).toBe(thread);
  });
});

describe("merged", () => {
  it("réunit deux morceaux du fil dans l'ordre d'envoi, sans doublon", () => {
    const older = [message("1", 10), message("2", 20)];
    const current = [message("2", 20), message("3", 30)];
    expect(merged(older, current).map((m) => m.id)).toEqual(["1", "2", "3"]);
  });

  it("garde la version la plus récente d'un message relu", () => {
    const read = { ...message("1", 10), readAt: 15 };
    expect(merged([read], [message("1", 10)])[0]?.readAt).toBe(15);
  });
});

describe("messages non lus", () => {
  const thread = [message("1", 10), { ...message("2", 20), readAt: 25 }, message("3", 30)];

  it("ne retient que les messages reçus de l'ami et pas encore lus", () => {
    expect(unreadIds(thread, "anne")).toEqual(["1", "3"]);
    expect(unreadIds(thread, "bruno")).toEqual([]);
  });

  it("marque lus les seuls messages nommés", () => {
    expect(unreadIds(withRead(thread, ["1"], 40), "anne")).toEqual(["3"]);
  });
});

describe("withReactions", () => {
  it("remplace les réactions du seul message visé", () => {
    const thread = [message("1", 10), message("2", 20)];
    const next = withReactions(thread, "2", [{ player: "anne", reaction: "like" }]);
    expect(next[0]).toBe(thread[0]);
    expect(next[1]?.reactions).toEqual([{ player: "anne", reaction: "like" }]);
  });

  it("laisse le fil tel quel pour un message inconnu", () => {
    const thread = [message("1", 10)];
    expect(withReactions(thread, "x", [])).toBe(thread);
  });
});

describe("nextReaction", () => {
  const reacted = {
    ...message("1", 10),
    reactions: [
      { player: "anne", reaction: "sad" as const },
      { player: "bruno", reaction: "like" as const },
    ],
  };

  it("retire la réaction déjà posée par le lecteur", () => {
    // Le lecteur est bruno : son ami est anne.
    expect(nextReaction(reacted, "anne", "like")).toBeNull();
  });

  it("pose ou remplace sinon, sans tenir compte de celle de l'ami", () => {
    expect(nextReaction(reacted, "anne", "fire")).toBe("fire");
    // Lectrice anne : la réaction « like » de bruno ne compte pas comme la sienne.
    expect(nextReaction(reacted, "bruno", "like")).toBe("like");
  });
});
