import { describe, expect, it } from "vitest";
import {
  ABILITY_ADJUSTMENTS,
  ABILITY_METHODS,
  CREATION_BACKDROP_KEYS,
  creationBackdropStyle,
  DEFAULT_CREATION_CONFIG,
  deriveManualsFromSources,
  getCreationConfigLabelKeys,
  normalizeCreationConfig,
} from "../src/data/creation-config.js";

describe("normalizeCreationConfig", () => {
  it("applies safe defaults for empty or malformed input", () => {
    expect(normalizeCreationConfig(null)).toEqual(DEFAULT_CREATION_CONFIG);
    expect(normalizeCreationConfig({ startingLevel: "oops", abilityMethod: "hack", sources: 42 }))
      .toEqual(DEFAULT_CREATION_CONFIG);
  });

  it("clamps level, validates methods and deduplicates pack names", () => {
    const result = normalizeCreationConfig({
      startingLevel: 99,
      abilityMethod: "pointBuy27",
      abilityAdjustment: "allThree",
      factionsEnabled: true,
      sources: ["dnd5e.classes24", " dnd5e.origins24 ", "dnd5e.classes24", "bad path", "../etc", 7],
    });

    expect(result.startingLevel).toBe(20);
    expect(result.abilityMethod).toBe("pointBuy27");
    expect(result.abilityAdjustment).toBe("allThree");
    expect(result.factionsEnabled).toBe(false);
    expect(result.sources).toEqual(["dnd5e.classes24", "dnd5e.origins24"]);
    expect(result.manuals).toEqual(["dnd5e"]);
  });

  it("stores whole manuals and rejects invalid or duplicate scopes", () => {
    const result = normalizeCreationConfig({
      manuals: ["dnd5e", " my-manual ", "dnd5e", "../evil", 7],
    });

    expect(result.manuals).toEqual(["dnd5e", "my-manual"]);
    expect(deriveManualsFromSources(["dnd5e.classes", "phb.spells", "bad"]))
      .toEqual(["dnd5e", "phb"]);
  });

  it("normalizes factions and prunes invalid species assignments", () => {
    const result = normalizeCreationConfig({
      factions: [
        { id: "fac-one", name: " Imperial ", description: " First ", logo: "assets/one.webp", background: "assets/imperial-bg.webp" },
        { id: "fac-two", name: "Rebels", logo: "bad'path", background: "bad'bg" },
        { id: "fac-one", name: "Duplicate" },
        { id: "../evil", name: "Bad id" },
        { id: "fac-empty", name: "  " },
      ],
      showUnassignedSpecies: true,
      speciesFactions: {
        "Compendium.dnd5e.origins24.Item.dwarf": "fac-two",
        "Compendium.dnd5e.origins24.Item.elf": "none",
        "Compendium.dnd5e.origins24.Item.orc": "unknown",
        "bad key": "fac-one",
      },
    });

    expect(result.factions).toEqual([
      { id: "fac-one", name: "Imperial", description: "First", logo: "assets/one.webp", background: "assets/imperial-bg.webp" },
      { id: "fac-two", name: "Rebels", description: "", logo: "", background: "" },
    ]);
    expect(result.factionsEnabled).toBe(true);
    expect(result.showUnassignedSpecies).toBe(true);
    expect(result.speciesFactions).toEqual({
      "Compendium.dnd5e.origins24.Item.dwarf": "fac-two",
      "Compendium.dnd5e.origins24.Item.elf": "none",
    });
  });

  it("sanitizes species links, icon/artwork overrides and disabled classes", () => {
    const dwarf = "Compendium.dnd5e.origins24.Item.dwarf";
    const bard = "Compendium.dnd5e.classes24.Item.bard";
    const wizard = "Compendium.dnd5e.classes24.Item.wizard";
    const result = normalizeCreationConfig({
      speciesClasses: {
        [dwarf]: [wizard, bard, "bad'uuid", wizard, 42],
        [dwarf + "'"]: [bard],
        "../evil": [wizard],
      },
      speciesIcons: { [dwarf]: "icons/dwarf.webp", "bad key": "x' onerror='y", [bard]: 7 },
      speciesArtwork: { [dwarf]: "art/dwarf-big.webp", "bad key": "bad'path" },
      classIcons: { [bard]: "icons/bard.webp", [wizard]: "bad\"path" },
      disabledClasses: [wizard, bard, wizard, "../evil", 9],
    });

    expect(result.speciesClasses).toEqual({ [dwarf]: [bard, wizard] });
    expect(result.speciesIcons).toEqual({ [dwarf]: "icons/dwarf.webp" });
    expect(result.speciesArtwork).toEqual({ [dwarf]: "art/dwarf-big.webp" });
    expect(result.classIcons).toEqual({ [bard]: "icons/bard.webp" });
    expect(result.disabledClasses).toEqual([bard, wizard]);
  });

  it("normalizes every full-screen backdrop with framing and opacity", () => {
    const result = normalizeCreationConfig({
      backdrops: {
        faction: { path: "assets/faction.webp", y: 200, opacity: -30 },
        species: { path: "javascript:alert(1)", y: 40, opacity: 65 },
      },
    });

    expect(Object.keys(result.backdrops)).toEqual([...CREATION_BACKDROP_KEYS]);
    expect(result.backdrops.faction).toEqual({ path: "assets/faction.webp", y: 100, opacity: 0 });
    expect(result.backdrops.species).toEqual({ path: "", y: 40, opacity: 65 });
    expect(result.backdrops.class).toEqual({ path: "", y: 25, opacity: 100 });
  });

  it("exposes label keys for every method, adjustment and backdrop", () => {
    for (const method of ABILITY_METHODS) {
      expect(method).toBeTruthy();
    }
    for (const adjustment of ABILITY_ADJUSTMENTS) {
      expect(adjustment).toBeTruthy();
    }
    for (const key of CREATION_BACKDROP_KEYS) {
      expect(getCreationConfigLabelKeys(key).labelKey).toContain("EPIC_SELECT.configCreation.backdrop.");
    }
  });

  it("builds sanitized CSS for a full-screen backdrop", () => {
    expect(creationBackdropStyle({ path: "a' onerror='x", y: 90, opacity: 35 }))
      .toBe("background-image: none; background-position: center 90%; opacity: 35%;");
  });
});
