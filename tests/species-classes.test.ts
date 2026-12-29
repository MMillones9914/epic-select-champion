import { afterEach, describe, expect, it } from "vitest";
import { normalizeCreationConfig } from "../src/data/creation-config.js";
import {
  allowedClassUuids,
  classImage,
  getAvailableClasses,
  speciesImage,
  withClassEnabled,
  withClassIcon,
  withSpeciesClassLink,
  withSpeciesIcon,
  withoutSpeciesClassLinks,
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

describe("icons and rope links", () => {
  const bard = ALL[0];
  const wizard = ALL[1];

  it("uses manual images by default and honors GM icon overrides", () => {
    const base = normalizeCreationConfig({});
    expect(speciesImage(base, DWARF)).toBe("systems/dnd5e/icons/dwarf.svg");
    expect(classImage(base, bard)).toBe("systems/dnd5e/icons/bard.svg");

    const custom = withClassIcon(withSpeciesIcon(base, DWARF.uuid, "modules/art/dwarf.webp"), bard.uuid, "modules/art/bard.webp");
    expect(speciesImage(custom, DWARF)).toBe("modules/art/dwarf.webp");
    expect(classImage(custom, bard)).toBe("modules/art/bard.webp");

    expect(speciesImage(withSpeciesIcon(custom, DWARF.uuid, ""), DWARF)).toBe("systems/dnd5e/icons/dwarf.svg");
  });

  it("enables every class by default and toggles rope links per species", () => {
    const base = normalizeCreationConfig({});
    expect(allowedClassUuids(base, DWARF.uuid, ALL)).toEqual(ALL.map((entry) => entry.uuid));

    const linked = withSpeciesClassLink(base, DWARF.uuid, bard.uuid);
    expect(linked.speciesClasses[DWARF.uuid]).toEqual([bard.uuid]);
    expect(allowedClassUuids(linked, DWARF.uuid, ALL)).toEqual([bard.uuid]);

    const withTwo = withSpeciesClassLink(linked, DWARF.uuid, wizard.uuid);
    expect(allowedClassUuids(withTwo, DWARF.uuid, ALL)).toEqual([bard.uuid, wizard.uuid]);

    expect(allowedClassUuids(withSpeciesClassLink(withTwo, DWARF.uuid, bard.uuid), DWARF.uuid, ALL))
      .toEqual([wizard.uuid]);
    expect(allowedClassUuids(withoutSpeciesClassLinks(withTwo, DWARF.uuid), DWARF.uuid, ALL))
      .toEqual(ALL.map((entry) => entry.uuid));
  });

  it("excludes disabled classes from every species and blocks new links to them", () => {
    const disabled = withClassEnabled(normalizeCreationConfig({}), wizard.uuid, false);
    expect(allowedClassUuids(disabled, DWARF.uuid, ALL)).toEqual([bard.uuid, ALL[2].uuid]);
    expect(withSpeciesClassLink(disabled, DWARF.uuid, wizard.uuid)).toBe(disabled);

    const reenabled = withClassEnabled(disabled, wizard.uuid, true);
    expect(allowedClassUuids(reenabled, DWARF.uuid, ALL)).toEqual(ALL.map((entry) => entry.uuid));
  });
});
