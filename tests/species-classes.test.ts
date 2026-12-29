import { afterEach, describe, expect, it } from "vitest";
import { normalizeCreationConfig } from "../src/data/creation-config.js";
import {
  allowedClassUuids,
  getAvailableClasses,
  withSpeciesClassChoices,
  withoutSpeciesClassChoices,
  type ClassOption,
} from "../src/data/species-classes.js";

function mockFoundry(): void {
  const packs = [
    {
      metadata: { id: "dnd5e.classes24" },
      collection: "dnd5e.classes24",
      documentName: "Item",
      title: "Character Classes",
      getIndex: async () => [
        { _id: "bard", name: "Bard", type: "class" },
        { _id: "wizard", name: "Wizard", type: "class" },
        { _id: "spell", name: "Firebolt", type: "spell" },
      ],
      getUuid: (id: string) => `Compendium.dnd5e.classes24.Item.${id}`,
    },
    {
      metadata: { id: "other.classes" },
      collection: "other.classes",
      documentName: "Item",
      getIndex: async () => [{ _id: "ranger", name: "Ranger", type: "class" }],
    },
    {
      metadata: { id: "other.journal" },
      collection: "other.journal",
      documentName: "JournalEntry",
      getIndex: async () => [{ _id: "lore", name: "Lore", type: "class" }],
    },
  ];
  (globalThis as Record<string, unknown>).game = { packs };
}

afterEach(() => {
  delete (globalThis as Record<string, unknown>).game;
});

const ALL: ClassOption[] = [
  { uuid: "Compendium.dnd5e.classes24.Item.bard", name: "Bard", pack: "dnd5e.classes24", packTitle: "Classes" },
  { uuid: "Compendium.dnd5e.classes24.Item.wizard", name: "Wizard", pack: "dnd5e.classes24", packTitle: "Classes" },
  { uuid: "Compendium.other.classes.Item.ranger", name: "Ranger", pack: "other.classes", packTitle: "Other" },
];

describe("class discovery", () => {
  it("reads only class items from packs of the selected manuals", async () => {
    mockFoundry();
    const classes = await getAvailableClasses(["dnd5e.classes24", "other.classes"]);

    expect(classes.map((entry) => entry.name)).toEqual(["Bard", "Ranger", "Wizard"]);
    expect(classes[0].uuid).toBe("Compendium.dnd5e.classes24.Item.bard");
    expect(classes[0].packTitle).toBe("Character Classes");
    expect(classes[2].uuid).toBe("Compendium.dnd5e.classes24.Item.wizard");
    expect(await getAvailableClasses([])).toEqual([]);
  });
});

describe("per-species class permissions", () => {
  const dwarf = "Compendium.dnd5e.origins24.Item.dwarf";

  it("enables every class by default and stores only exclusions", () => {
    const base = normalizeCreationConfig({});
    expect(allowedClassUuids(base, dwarf, ALL)).toEqual(ALL.map((entry) => entry.uuid));

    const restricted = withSpeciesClassChoices(base, dwarf, [ALL[0].uuid, ALL[2].uuid], ALL);
    expect(restricted.speciesClassExclusions[dwarf]).toEqual([ALL[1].uuid]);
    expect(allowedClassUuids(restricted, dwarf, ALL)).toEqual([ALL[0].uuid, ALL[2].uuid]);

    const restored = withSpeciesClassChoices(restricted, dwarf, ALL.map((entry) => entry.uuid), ALL);
    expect(restored.speciesClassExclusions[dwarf]).toBeUndefined();
    expect(allowedClassUuids(restored, dwarf, ALL)).toEqual(ALL.map((entry) => entry.uuid));
  });

  it("clears every restriction on reset", () => {
    const restricted = withSpeciesClassChoices(
      normalizeCreationConfig({}),
      dwarf,
      [ALL[0].uuid],
      ALL,
    );
    expect(Object.keys(withoutSpeciesClassChoices(restricted).speciesClassExclusions)).toEqual([]);
  });

  it("sanitizes exclusions during normalization", () => {
    const config = normalizeCreationConfig({
      speciesClassExclusions: {
        [dwarf]: [ALL[0].uuid, "bad'uuid", ALL[0].uuid, 42],
        "../evil": [ALL[1].uuid],
        [ALL[1].uuid]: "not-an-array",
      },
    });

    expect(config.speciesClassExclusions).toEqual({ [dwarf]: [ALL[0].uuid] });
  });
});
