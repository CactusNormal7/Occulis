import type { Friend, MeMatchSummary } from "@occulis/protocol";
import { describe, expect, it } from "vitest";
import { ownedByReader, sharedReplayHref, shareOptions } from "./share.js";

function match(id: string, finishedAt: number | null, opponent = "Chloe"): MeMatchSummary {
  return {
    id,
    seat: "A",
    opponent,
    opponentId: "chloe",
    scenario: "duel",
    rulesetVersion: "1",
    startedAt: 1,
    finishedAt,
    outcome: null,
    result: finishedAt === null ? "ongoing" : "won",
    actions: 3,
    rated: false,
    ratingChange: null,
  };
}

function friend(id: string): Friend {
  return {
    id,
    handle: id.toUpperCase(),
    online: true,
    since: 0,
    allowSpectators: true,
    unread: 0,
    matches: [],
  };
}

describe("shareOptions", () => {
  it("propose les parties finies, la partie en cours et les autres amis", () => {
    const options = shareOptions(
      [match("live", null, "Dan"), match("old", 5)],
      { matchId: "live", player: "A", seat: "s" },
      [friend("bob"), friend("carla")],
      "bob",
    );
    expect(options.replay.map((option) => option.request)).toEqual([
      { kind: "replay", matchId: "old" },
    ]);
    expect(options.live).toEqual([
      { key: "live:live", request: { kind: "live", matchId: "live" }, name: "Dan" },
    ]);
    expect(options.player.map((option) => option.name)).toEqual(["CARLA"]);
  });

  it("laisse sans nom l'adversaire d'une partie en cours absente de l'historique", () => {
    const current = { matchId: "live", player: "A", seat: "s" } as const;
    expect(shareOptions([], current, [], "bob").live[0]?.name).toBeUndefined();
  });

  it("ne propose pas sa partie en cours à son propre adversaire", () => {
    const current = { matchId: "live", player: "A", seat: "s" } as const;
    expect(shareOptions([match("live", null)], current, [], "chloe").live).toEqual([]);
  });

  it("ne propose rien de vivant sans partie en cours", () => {
    expect(shareOptions([], null, [], "bob").live).toEqual([]);
  });
});

describe("sharedReplayHref", () => {
  it("ouvre le replay d'un ami par sa fiche, le sien par l'historique", () => {
    expect(sharedReplayHref("m1", "bob", "bob")).toBe("/profile/#/friends/bob/matches/m1");
    expect(sharedReplayHref("m1", "me", "bob")).toBe("/profile/#/matches/m1");
  });
});

describe("ownedByReader", () => {
  it("reconnaît une partie du lecteur, pas une fiche de joueur", () => {
    const replay = {
      kind: "replay",
      matchId: "m",
      owner: "me",
      opponent: "x",
      scenario: "duel",
      result: "won",
    } as const;
    expect(ownedByReader(replay, "bob")).toBe(true);
    expect(ownedByReader({ ...replay, owner: "bob" }, "bob")).toBe(false);
    expect(ownedByReader({ kind: "player", playerId: "c", handle: "C" }, "bob")).toBe(false);
  });
});
