import { afterEach, describe, expect, it } from "vitest";
import { normalizeCreationConfig } from "../src/data/creation-config.js";
import {
  allowedClassUuids,
  classImage,
  getAvailableClasses,
  speciesArtworkImage,
  speciesImage,
  withAllSpeciesClassesEnabled,
  withClassIcon,
  withSpeciesArtwork,
  withSpeciesClassEnabled,
  withSpeciesIcon,
  type ClassOption,
} from "../src/data/species-classes.js";
import type { SpeciesOption } from "../src/data/factions.js";

function mockFoundry(): void {
  const packs = [
    {
      metadata: { id: "dnd5e.classes24" },
      collection: "dnd5e.classes24",
      documentName: "Item",
      title: "Character Classes",
      getIndex: async () => [
        { _id: "bard", name: "Bard", type: "class", img: "systems/dnd5e/icons/bard.svg" },
        { _id: "wizard", name: "Wizard", type: "class", img: "bad'path" },
        { _id: "spell", name: "Firebolt", type: "spell", img: "systems/dnd5e/icons/fire.svg" },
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
  {
    uuid: "Compendium.dnd5e.classes24.Item.bard",
    name: "Bard",
    pack: "dnd5e.classes24",
    packTitle: "Classes",
    img: "systems/dnd5e/icons/bard.svg",
  },
  {
    uuid: "Compendium.dnd5e.classes24.Item.wizard",
    name: "Wizard",
    pack: "dnd5e.classes24",
    packTitle: "Classes",
    img: "",
  },
  {
    uuid: "Compendium.other.classes.Item.ranger",
    name: "Ranger",
    pack: "other.classes",
    packTitle: "Other",
    img: "",
  },
];

const DWARF: SpeciesOption = {
  uuid: "Compendium.dnd5e.origins24.Item.dwarf",
  name: "Dwarf",
  pack: "dnd5e.origins24",
  packTitle: "Origins",
  img: "systems/dnd5e/icons/dwarf.svg",
};

describe("class discovery", () => {
  it("reads only class items and their sanitized images from selected manuals", async () => {
    mockFoundry();
    const classes = await getAvailableClasses(["dnd5e.classes24", "other.classes"]);

    expect(classes.map((entry) => entry.name)).toEqual(["Bard", "Ranger", "Wizard"]);
    expect(classes[0].uuid).toBe("Compendium.dnd5e.classes24.Item.bard");
    expect(classes[0].packTitle).toBe("Character Classes");
    expect(classes[0].img).toBe("systems/dnd5e/icons/bard.svg");
    expect(classes[2].img).toBe("");
    expect(await getAvailableClasses([])).toEqual([]);
  });
});

describe("icons and per-species class toggles", () => {
  const bard = ALL[0];
  const wizard = ALL[1];

  it("uses manual images by default and honors GM icon/artwork overrides", () => {
    const base = normalizeCreationConfig({});
    expect(speciesImage(base, DWARF)).toBe("systems/dnd5e/icons/dwarf.svg");
    expect(speciesArtworkImage(base, DWARF)).toBe("systems/dnd5e/icons/dwarf.svg");
    expect(classImage(base, bard)).toBe("systems/dnd5e/icons/bard.svg");

    const custom = withClassIcon(withSpeciesIcon(base, DWARF.uuid, "modules/art/dwarf.webp"), bard.uuid, "modules/art/bard.webp");
    expect(speciesImage(custom, DWARF)).toBe("modules/art/dwarf.webp");
    expect(classImage(custom, bard)).toBe("modules/art/bard.webp");

    const withArt = withSpeciesArtwork(custom, DWARF.uuid, "modules/art/dwarf-large.webp");
    expect(speciesImage(withArt, DWARF)).toBe("modules/art/dwarf.webp");
    expect(speciesArtworkImage(withArt, DWARF)).toBe("modules/art/dwarf-large.webp");
    expect(speciesArtworkImage(withSpeciesArtwork(withArt, DWARF.uuid, ""), DWARF)).toBe("modules/art/dwarf.webp");

    expect(speciesImage(withSpeciesIcon(custom, DWARF.uuid, ""), DWARF)).toBe("systems/dnd5e/icons/dwarf.svg");
  });

  it("enables every class by default and toggles classes per species", () => {
    const base = normalizeCreationConfig({});
    expect(allowedClassUuids(base, DWARF.uuid, ALL)).toEqual(ALL.map((entry) => entry.uuid));

    const restricted = withSpeciesClassEnabled(base, DWARF.uuid, wizard.uuid, false, ALL);
    expect(restricted.speciesClasses[DWARF.uuid]).toEqual([bard.uuid, ALL[2].uuid]);
    expect(allowedClassUuids(restricted, DWARF.uuid, ALL)).toEqual([bard.uuid, ALL[2].uuid]);

    const restored = withSpeciesClassEnabled(restricted, DWARF.uuid, wizard.uuid, true, ALL);
    expect(restored.speciesClasses[DWARF.uuid]).toBeUndefined();
    expect(allowedClassUuids(restored, DWARF.uuid, ALL)).toEqual(ALL.map((entry) => entry.uuid));

    const cleared = withAllSpeciesClassesEnabled(restricted, DWARF.uuid);
    expect(cleared.speciesClasses[DWARF.uuid]).toBeUndefined();
  });
});
