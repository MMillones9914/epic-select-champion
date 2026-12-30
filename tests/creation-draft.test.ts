import { describe, expect, it } from "vitest";
import { normalizeCreationConfig } from "../src/data/creation-config.js";
import { createDraft, visibleSteps, withDraftFaction } from "../src/data/creation-draft.js";

describe("creation draft", () => {
  it("starts undecided and records a chosen faction", () => {
    const draft = createDraft();
    expect(draft.factionId).toBe("");
    const chosen = withDraftFaction(draft, "fac-123");
    expect(chosen.factionId).toBe("fac-123");
    expect(draft.factionId).toBe("");
  });

  it("shows the faction step only when factions exist", () => {
    expect(visibleSteps(normalizeCreationConfig({}))).toEqual([]);
    expect(visibleSteps(normalizeCreationConfig({ factions: [{ id: "fac-1", name: "Imperio", description: "", logo: "" }] })))
      .toEqual(["faction"]);
  });
});
