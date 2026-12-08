import { describe, expect, it } from "vitest";
import { anonymousHandle, handleKey } from "./handle.js";
import { anonymizePlayerBatch } from "./anonymize-player.js";

describe("anonymizePlayerBatch", () => {
  it("anonymise le pseudo et supprime relations et presets", () => {
    const playerId = "0d6c1e7a-1234-4b2c-9f00-aa11bb22cc33";
    const db = {
      prepare(sql: string) {
        return {
          sql,
          bind(...args: unknown[]) {
            return { sql, args };
          },
        };
      },
    } as unknown as D1Database;

    const statements = anonymizePlayerBatch(db, playerId);
    const handle = anonymousHandle(playerId);

    expect(statements.length).toBeGreaterThan(2);
    const update = statements[0] as { sql: string; args: unknown[] };
    expect(update.sql).toContain("UPDATE players");
    expect(update.args[0]).toBe(handle);
    expect(update.args[1]).toBe(handleKey(handle));
    expect(update.args[3]).toBe(playerId);
    expect(
      statements.some(
        (s) =>
          (s as { sql: string }).sql.includes("DELETE FROM team_presets") &&
          (s as { args: unknown[] }).args[0] === playerId,
      ),
    ).toBe(true);
  });
});