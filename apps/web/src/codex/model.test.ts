import { describe, expect, it } from "vitest";
import { CURRENT_RULESET_VERSION, rulesetFor } from "@occulis/core";
import { messagesFor } from "@occulis/i18n";
import { DIAGRAM_RADIUS, codexPieces, codexRules, describeMove, reachOffsets } from "./model.js";

const fr = messagesFor("fr");
const ruleset = rulesetFor(CURRENT_RULESET_VERSION);
const delays = { deploymentMs: 90_000, absenceMs: 30_000 };

describe("schéma de déplacement", () => {
  it("suit les lignes d'une pièce qui glisse, bornées au schéma quand elles sont sans limite", () => {
    const rook = reachOffsets(ruleset.get("rook").movement, DIAGRAM_RADIUS);
    expect(rook).toHaveLength(4 * DIAGRAM_RADIUS);
    expect(rook).toContainEqual({ x: 0, y: 3 });
    expect(rook).not.toContainEqual({ x: 1, y: 1 });
  });

  it("dessine le roi : une case en diagonale, deux en ligne droite", () => {
    const king = reachOffsets(ruleset.get("commander").movement, DIAGRAM_RADIUS);
    expect(king).toHaveLength(12);
    expect(king).toContainEqual({ x: 2, y: 0 });
    expect(king).not.toContainEqual({ x: 2, y: 2 });
  });

  it("couvre tout le carré de ses pas pour une pièce qui marche", () => {
    expect(reachOffsets(ruleset.get("pawn").movement, DIAGRAM_RADIUS)).toHaveLength(24);
    expect(
      reachOffsets({ steps: 1, adjacency: "orthogonal", canClimb: true }, DIAGRAM_RADIUS),
    ).toHaveLength(4);
  });
});

describe("textes des pièces", () => {
  it("dit les lignes d'une pièce qui glisse, et « sans limite » pour une portée infinie", () => {
    expect(describeMove(fr.codex.move, ruleset.get("commander").movement)).toBe(
      "en ligne droite : jusqu'à 2 cases ; en diagonale : 1 case",
    );
    expect(describeMove(fr.codex.move, ruleset.get("bishop").movement)).toBe(
      "en diagonale : sans limite",
    );
  });

  it("range les pièces par rôle, avec les quotas de l'équipe", () => {
    const roles = codexPieces(fr, ruleset);
    expect(roles.map((group) => group.role)).toEqual(["commander", "special", "pawn"]);
    expect(roles[1]?.count).toBe("3 par équipe, au choix parmi celles-ci");
    expect(roles[2]?.count).toBe("2 par équipe");
    const trapper = roles[1]?.pieces.find((piece) => piece.kind === "trapper");
    expect(trapper?.ability).toBe(fr.codex.abilities.trap);
  });
});

describe("règles", () => {
  it("tire ses chiffres du ruleset et des délais", () => {
    const rules = codexRules(fr, ruleset, delays);
    const body = (id: string) => rules.find((rule) => rule.id === id)?.body ?? "";
    expect(body("deployment")).toContain("1 roi, 3 pièces à capacité et 2 pions");
    expect(body("deployment")).toContain("90 secondes");
    expect(body("draws")).toContain("revient 3 fois");
    expect(body("draws")).toContain("60 actions sans prise, 30 par camp");
    expect(body("goal")).toContain("30 secondes");
  });

  it("tait les règles qu'un ancien ruleset ne connaît pas", () => {
    const ids = codexRules(fr, rulesetFor("provisional-2"), delays).map((rule) => rule.id);
    expect(ids).not.toContain("capture");
    expect(ids).not.toContain("draws");
    expect(ids).not.toContain("trap");
  });
});
