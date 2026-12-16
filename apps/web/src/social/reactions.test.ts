import { describe, expect, it } from "vitest";
import { reactionChoices, threadReactions } from "./reactions.js";

const LABELS = {
  like: "J'aime",
  love: "J'adore",
  laugh: "Drôle",
  wow: "Surpris",
  sad: "Triste",
  fire: "Feu",
};

describe("reactionChoices", () => {
  it("propose toute la palette, dans l'ordre, libellée", () => {
    const choices = reactionChoices(LABELS);
    expect(choices.map((choice) => choice.key)).toEqual([
      "like",
      "love",
      "laugh",
      "wow",
      "sad",
      "fire",
    ]);
    expect(choices[0]).toEqual({ key: "like", symbol: "👍", label: "J'aime" });
  });
});

describe("threadReactions", () => {
  it("regroupe par réaction, compte, et marque celle du lecteur", () => {
    const shown = threadReactions(
      [
        { player: "bob", reaction: "fire" },
        { player: "me", reaction: "fire" },
      ],
      "bob",
      LABELS,
    );
    expect(shown).toEqual([{ key: "fire", symbol: "🔥", label: "Feu", count: 2, mine: true }]);
  });

  it("suit l'ordre de la palette, et ne marque pas celle de l'ami", () => {
    const shown = threadReactions(
      [
        { player: "bob", reaction: "sad" },
        { player: "me", reaction: "like" },
      ],
      "bob",
      LABELS,
    );
    expect(shown.map((reaction) => [reaction.key, reaction.mine])).toEqual([
      ["like", true],
      ["sad", false],
    ]);
  });
});
