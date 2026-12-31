import { describe, expect, it } from "vitest";
import { factionBackdropStyle, normalizeCreationConfig } from "../src/data/creation-config.js";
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
    expect(visibleSteps(normalizeCreationConfig({ factions: [{ id: "fac-1", name: "Imperio", description: "", logo: "", background: "" }] })))
      .toEqual(["faction"]);
  });

  it("uses the selected faction backdrop with shared framing and opacity", () => {
    const config = normalizeCreationConfig({
      backdrops: { faction: { path: "default.webp", y: 35, opacity: 60 } },
      factions: [
        { id: "fac-1", name: "Imperio", description: "", logo: "", background: "imperio.webp" },
        { id: "fac-2", name: "Rebels", description: "", logo: "", background: "" },
      ],
    });

    expect(factionBackdropStyle(config.factions[0], config.backdrops.faction))
      .toBe("background-image: url('imperio.webp'); background-position: center 35%; opacity: 60%;");
    expect(factionBackdropStyle(config.factions[1], config.backdrops.faction))
      .toBe("background-image: url('default.webp'); background-position: center 35%; opacity: 60%;");
  });
});
