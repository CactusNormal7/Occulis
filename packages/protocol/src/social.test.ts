import { describe, expect, it } from "vitest";
import { REACTIONS, isReaction } from "./social.js";

describe("isReaction", () => {
  it("reconnaît chaque réaction de la palette", () => {
    for (const reaction of REACTIONS) expect(isReaction(reaction)).toBe(true);
  });

  it("refuse le reste : une autre chaîne, un émoji, une autre forme", () => {
    expect(isReaction("angry")).toBe(false);
    expect(isReaction("👍")).toBe(false);
    expect(isReaction(undefined)).toBe(false);
    expect(isReaction(["like"])).toBe(false);
  });
});
