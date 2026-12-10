import { describe, expect, it } from "vitest";
import { coordKey } from "@occulis/core";
import { MENU_VIEWER, menuPosition } from "./menu-board-model.js";

describe("menuPosition", () => {
  it("builds the opening position of the current map", () => {
    const position = menuPosition();
    expect([...position.board.allTiles()].length).toBeGreaterThan(0);
    expect(position.pieces.some((piece) => piece.owner === MENU_VIEWER)).toBe(true);
  });

  it("lights part of the board and leaves the rest under fog", () => {
    const position = menuPosition();
    const tiles = [...position.board.allTiles()].length;
    expect(position.visible.size).toBeGreaterThan(0);
    expect(position.visible.size).toBeLessThan(tiles);
  });

  it("never draws an opposing piece the viewer cannot see", () => {
    const position = menuPosition();
    for (const piece of position.pieces) {
      if (piece.owner === MENU_VIEWER) continue;
      expect(position.visible.has(coordKey(piece.coord))).toBe(true);
    }
  });
});
