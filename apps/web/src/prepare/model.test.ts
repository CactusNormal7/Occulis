import { describe, expect, it } from "vitest";
import { scenarioFor } from "@occulis/core";
import type { TeamPreset } from "@occulis/protocol";
import {
  initialTeam,
  nextSubmission,
  NOT_SUBMITTED,
  remainingAt,
  secondsLeft,
  shouldAutoSend,
  type Submission,
  usablePresets,
} from "./model.js";

const deployment = scenarioFor("ridge-1").deployment;
if (deployment === undefined) throw new Error("ridge-1 sans déploiement");

const preset = (overrides: Partial<TeamPreset>): TeamPreset => ({
  id: "p",
  name: "Mur",
  scenario: "ridge-1",
  rulesetVersion: "provisional-1",
  team: deployment.defaultTeams.A,
  isDefault: true,
  valid: true,
  updatedAt: 0,
  ...overrides,
});

describe("compte à rebours", () => {
  it("décompte depuis l'arrivée du message, sur l'horloge du client", () => {
    expect(remainingAt(15_000, 1000, 1000)).toBe(15_000);
    expect(remainingAt(15_000, 1000, 6000)).toBe(10_000);
    expect(remainingAt(15_000, 1000, 99_000)).toBe(0);
    expect(secondsLeft(10_001)).toBe(11);
    expect(secondsLeft(0)).toBe(0);
  });

  it("n'envoie de lui-même qu'un brouillon valide, non verrouillé, une seule fois, juste avant l'échéance", () => {
    const due = { remaining: 1000, valid: true, locked: false, submission: NOT_SUBMITTED };
    expect(shouldAutoSend(due)).toBe(true);
    expect(shouldAutoSend({ ...due, remaining: 5000 })).toBe(false);
    expect(shouldAutoSend({ ...due, valid: false })).toBe(false);
    expect(shouldAutoSend({ ...due, locked: true })).toBe(false);
    const sent = nextSubmission(NOT_SUBMITTED, "sent");
    expect(shouldAutoSend({ ...due, submission: sent })).toBe(false);
  });
});

describe("envoi de l'équipe", () => {
  const autoSends = (submission: Submission) =>
    shouldAutoSend({ remaining: 0, valid: true, locked: false, submission });
  const rejected = nextSubmission(nextSubmission(NOT_SUBMITTED, "sent"), "rejected");

  it("rend la main après un refus, sans renvoyer de lui-même la même équipe", () => {
    expect(rejected.sent).toBe(false);
    expect(autoSends(rejected)).toBe(false);
  });

  it("réarme l'envoi automatique dès que l'équipe change", () => {
    expect(autoSends(nextSubmission(rejected, "team-changed"))).toBe(true);
  });

  it("reste suspendu quand la même équipe, renvoyée à la main, est refusée de nouveau", () => {
    const resent = nextSubmission(rejected, "sent");
    expect(resent.sent).toBe(true);
    expect(autoSends(nextSubmission(resent, "rejected"))).toBe(false);
  });

  it("ne renvoie pas une équipe déjà partie, même si le brouillon change", () => {
    const sent = nextSubmission(NOT_SUBMITTED, "sent");
    expect(autoSends(nextSubmission(sent, "team-changed"))).toBe(false);
  });
});

describe("équipe préchargée", () => {
  const forA = { zone: deployment.zones.A, opponentZone: deployment.zones.B };
  const forB = { zone: deployment.zones.B, opponentZone: deployment.zones.A };

  it("prend le preset par défaut, transposé au camp tenu", () => {
    expect(initialTeam([preset({})], "ridge-1", "provisional-1", "B", forB, [])).toEqual(
      deployment.defaultTeams.B,
    );
  });

  it("retombe sur l'équipe de la carte sans preset jouable", () => {
    const fallback = deployment.defaultTeams.A;
    expect(
      initialTeam([preset({ valid: false })], "ridge-1", "provisional-1", "A", forA, fallback),
    ).toBe(fallback);
    expect(
      initialTeam([preset({ isDefault: false })], "ridge-1", "provisional-1", "A", forA, fallback),
    ).toBe(fallback);
    expect(
      usablePresets(
        [preset({ rulesetVersion: "provisional-0" }), preset({ scenario: "demo-0" })],
        "ridge-1",
        "provisional-1",
      ),
    ).toEqual([]);
  });
});
