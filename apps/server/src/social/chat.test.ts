import { describe, expect, it } from "vitest";
import { MAX_MESSAGE_LENGTH, checkMessage, checkOutgoing, readShare } from "./chat.js";
import { prefixRange } from "./search.js";

describe("checkMessage", () => {
  it("garde le texte et les retours à la ligne, sans les blancs autour", () => {
    expect(checkMessage("  salut\nça va ?  ")).toEqual({ ok: true, body: "salut\nça va ?" });
  });

  it("retire les caractères de contrôle et resserre les lignes vides", () => {
    expect(checkMessage("a\u0007b\r\n\n\n\nc")).toEqual({ ok: true, body: "ab\n\nc" });
  });

  it("refuse un message vide ou trop long", () => {
    expect(checkMessage("   ")).toEqual({ ok: false, code: "MESSAGE_EMPTY" });
    expect(checkMessage(42)).toEqual({ ok: false, code: "MESSAGE_EMPTY" });
    expect(checkMessage("x".repeat(MAX_MESSAGE_LENGTH + 1))).toEqual({
      ok: false,
      code: "MESSAGE_TOO_LONG",
    });
    expect(checkMessage("é".repeat(MAX_MESSAGE_LENGTH)).ok).toBe(true);
  });
});

describe("readShare", () => {
  it("lit un replay, une partie en cours ou un joueur", () => {
    expect(readShare({ kind: "replay", matchId: "m-1" })).toEqual({
      kind: "replay",
      matchId: "m-1",
    });
    expect(readShare({ kind: "live", matchId: "m-2" })).toEqual({ kind: "live", matchId: "m-2" });
    expect(readShare({ kind: "player", playerId: "p_3" })).toEqual({
      kind: "player",
      playerId: "p_3",
    });
  });

  it("refuse une forme inconnue ou un identifiant douteux", () => {
    expect(readShare({ kind: "replay" })).toBeUndefined();
    expect(readShare({ kind: "player", matchId: "m" })).toBeUndefined();
    expect(readShare({ kind: "replay", matchId: "../admin" })).toBeUndefined();
    expect(readShare({ kind: "secret", matchId: "m" })).toBeUndefined();
    expect(readShare("replay")).toBeUndefined();
  });
});

describe("checkOutgoing", () => {
  it("laisse partir un partage sans texte", () => {
    expect(checkOutgoing(undefined, { kind: "live", matchId: "m" })).toEqual({
      ok: true,
      body: "",
      share: { kind: "live", matchId: "m" },
    });
    expect(checkOutgoing("  ", { kind: "replay", matchId: "m" }).ok).toBe(true);
  });

  it("garde le texte qui accompagne un partage, borné comme un message", () => {
    expect(checkOutgoing(" regarde ", { kind: "replay", matchId: "m" })).toEqual({
      ok: true,
      body: "regarde",
      share: { kind: "replay", matchId: "m" },
    });
    expect(
      checkOutgoing("x".repeat(MAX_MESSAGE_LENGTH + 1), { kind: "replay", matchId: "m" }),
    ).toEqual({
      ok: false,
      code: "MESSAGE_TOO_LONG",
    });
  });

  it("refuse un message vide sans partage, et un partage mal formé", () => {
    expect(checkOutgoing("", undefined)).toEqual({ ok: false, code: "MESSAGE_EMPTY" });
    expect(checkOutgoing("salut", { kind: "replay" })).toEqual({ ok: false, code: "BAD_SHARE" });
  });
});

describe("prefixRange", () => {
  it("borne la recherche au-dessus du préfixe normalisé", () => {
    expect(prefixRange("  ju ")).toEqual({ from: "ju", to: "ju\u{10FFFF}" });
  });

  it("cherche sans casse ni accents : « Él » trouve « élodie » comme « Elodie »", () => {
    expect(prefixRange("Él")).toEqual({ from: "el", to: "el\u{10FFFF}" });
  });

  it("refuse un préfixe trop court", () => {
    expect(prefixRange("j")).toBeUndefined();
    expect(prefixRange(null)).toBeUndefined();
  });
});
