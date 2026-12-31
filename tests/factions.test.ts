import { afterEach, describe, expect, it } from "vitest";
import { normalizeCreationConfig, UNASSIGNED_FACTION } from "../src/data/creation-config.js";
import {
  effectiveSpeciesFaction,
  getAvailableSpecies,
  playerSpecies,
  withoutFaction,
  withFaction,
  withSpeciesAssignment,
} from "../src/data/factions.js";

function mockFoundry(): void {
  const packs = [
    {
      metadata: { id: "dnd5e.origins24" },
      collection: "dnd5e.origins24",
      documentName: "Item",
      title: "Character Origins",
      getIndex: async () => [
        { _id: "dwarf", name: "Dwarf", type: "race", img: "icons/dwarf.svg" },
        { _id: "elf", name: "Elf, High", type: "race" },
        { _id: "feat1", name: "Alert", type: "feat" },
      ],
      getUuid: (id: string) => `Compendium.dnd5e.origins24.Item.${id}`,
    },
    {
      metadata: { id: "other.species" },
      collection: "other.species",
      documentName: "Item",
      getIndex: async () => [{ _id: "tiefling", name: "Tiefling", type: "species" }],
    },
    {
      metadata: { id: "other.journal" },
      collection: "other.journal",
      documentName: "JournalEntry",
      getIndex: async () => [{ _id: "lore", name: "Lore", type: "race" }],
    },
  ];
  (globalThis as Record<string, unknown>).game = { packs };
}

afterEach(() => {
  delete (globalThis as Record<string, unknown>).game;
});

describe("faction species discovery", () => {
  it("reads only race/species items from packs of the selected manuals", async () => {
    mockFoundry();
    const species = await getAvailableSpecies(["dnd5e.origins24", "other.species"]);

    expect(species.map((entry) => entry.name)).toEqual(["Dwarf", "Elf, High", "Tiefling"]);
    expect(species[0].uuid).toBe("Compendium.dnd5e.origins24.Item.dwarf");
    expect(species[0].packTitle).toBe("Character Origins");
    expect(species[0].img).toBe("icons/dwarf.svg");
    expect(species[1].img).toBe("");
    expect(species[2].uuid).toBe("Compendium.other.species.Item.tiefling");
    expect(await getAvailableSpecies([])).toEqual([]);
  });
});

describe("faction assignments", () => {
  const base = normalizeCreationConfig({});

  it("adds/removes factions and prunes orphan species assignments", () => {
    const withTwo = withFaction(withFaction(base, { id: "fac-a", name: "A", description: "", logo: "", background: "" }), {
      id: "fac-b",
      name: "B",
      description: "",
      logo: "",
      background: "",
    });
    const assigned = withSpeciesAssignment(withTwo, "Compendium.dnd5e.origins24.Item.dwarf", "fac-b");
    expect(assigned.factionsEnabled).toBe(true);
    expect(effectiveSpeciesFaction(assigned, "Compendium.dnd5e.origins24.Item.dwarf")).toBe("fac-b");
    expect(effectiveSpeciesFaction(assigned, "Compendium.dnd5e.origins24.Item.elf")).toBe("fac-a");

    const excluded = withSpeciesAssignment(assigned, "Compendium.dnd5e.origins24.Item.elf", UNASSIGNED_FACTION);
    expect(effectiveSpeciesFaction(excluded, "Compendium.dnd5e.origins24.Item.elf")).toBe("");

    const afterRemove = withoutFaction(excluded, "fac-b");
    expect(afterRemove.factions.map((entry) => entry.id)).toEqual(["fac-a"]);
    expect(afterRemove.speciesFactions["Compendium.dnd5e.origins24.Item.dwarf"]).toBeUndefined();
  });

  it("filters the species offered to players by faction and the unassigned toggle", async () => {
    mockFoundry();
    const species = await getAvailableSpecies(["dnd5e.origins24", "other.species"]);
    expect(playerSpecies(base, species).map((entry) => entry.name)).toEqual(["Dwarf", "Elf, High", "Tiefling"]);

    const withTwo = withFaction(withFaction(base, { id: "fac-a", name: "A", description: "", logo: "", background: "" }), {
      id: "fac-b",
      name: "B",
      description: "",
      logo: "",
      background: "",
    });
    const hidden = withSpeciesAssignment(withTwo, "Compendium.dnd5e.origins24.Item.dwarf", UNASSIGNED_FACTION);
    expect(playerSpecies(hidden, species).map((entry) => entry.name)).toEqual(["Elf, High", "Tiefling"]);

    const shown = normalizeCreationConfig({ ...hidden, showUnassignedSpecies: true });
    expect(playerSpecies(shown, species).map((entry) => entry.name)).toEqual(["Dwarf", "Elf, High", "Tiefling"]);

    // When a faction is explicitly chosen in the wizard, show only that faction's species.
    const onlyA = normalizeCreationConfig({ ...shown, speciesFactions: {
      ...shown.speciesFactions,
      "Compendium.dnd5e.origins24.Item.elf": "fac-b",
    }});
    expect(playerSpecies(onlyA, species, "fac-a").map((entry) => entry.name)).toEqual(["Tiefling"]);
    expect(playerSpecies(onlyA, species, "fac-b").map((entry) => entry.name)).toEqual(["Elf, High"]);
  });
});
