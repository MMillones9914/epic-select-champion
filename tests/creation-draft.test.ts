import { describe, expect, it } from "vitest";
import { creationBackdropStyle, factionBackdropStyle, normalizeCreationConfig } from "../src/data/creation-config.js";
import {
  createDraft,
  visibleSteps,
  withDraftFaction,
  withDraftSpecies,
  withValidDraftSpecies,
} from "../src/data/creation-draft.js";

describe("creation draft", () => {
  it("starts undecided and records a chosen faction and species", () => {
    const draft = createDraft();
    expect(draft.factionId).toBe("");
    expect(draft.speciesUuid).toBe("");
    const chosen = withDraftSpecies(withDraftFaction(draft, "fac-123"), "Compendium.dnd5e.races.Item.human");
    expect(chosen.factionId).toBe("fac-123");
    expect(chosen.speciesUuid).toBe("Compendium.dnd5e.races.Item.human");
    expect(draft.factionId).toBe("");
    expect(draft.speciesUuid).toBe("");
  });

  it("drops a species that is no longer available", () => {
    const draft = withDraftSpecies(createDraft(), "Compendium.dnd5e.races.Item.human");
    expect(withValidDraftSpecies(draft, ["Compendium.dnd5e.races.Item.human"])).toBe(draft);
    expect(withValidDraftSpecies(draft, ["Compendium.dnd5e.races.Item.elf"]).speciesUuid).toBe("");
  });

  it("shows the faction step only when factions exist, followed by species", () => {
    expect(visibleSteps(normalizeCreationConfig({}))).toEqual(["species"]);
    expect(visibleSteps(normalizeCreationConfig({ factions: [{ id: "fac-1", name: "Imperio", description: "", logo: "", background: "" }] })))
      .toEqual(["faction", "species"]);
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

  it("uses the species step backdrop with its shared framing and opacity", () => {
    const config = normalizeCreationConfig({
      backdrops: { species: { path: "species-bg.webp", y: 20, opacity: 45 } },
    });
    expect(creationBackdropStyle(config.backdrops.species))
      .toBe("background-image: url('species-bg.webp'); background-position: center 20%; opacity: 45%;");
  });
});
