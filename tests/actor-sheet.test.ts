import { describe, expect, it } from "vitest";
import { buildActorDetail, extractDescription, prettyLabel, toPlainText } from "../src/data/actor-sheet.js";

const actor = {
  id: "aegis",
  name: "Aegis",
  img: "icons/aegis.webp",
  system: {
    details: {
      species: "Elf",
      class: "Fighter",
      background: "Soldier",
      gender: "Female",
      age: "32",
      height: "1.75 m",
      weight: "68 kg",
      eyes: "Green",
      biography: { value: "<p>Born in <b>water</b>.</p><p>Guardian of the gate.</p>" },
    },
    abilities: {
      str: { value: 16, mod: 3, save: 5, proficient: 1 },
      dex: { value: 12, mod: 1 },
      con: { value: 14, mod: 2 },
      int: { value: 10 },
      wis: { value: 13, mod: 1 },
      cha: { value: 8, mod: -1 },
    },
    saves: {
      str: { save: 5, proficient: 1 },
      dex: { save: 1 },
    },
    skills: {
      acrobatics: { value: 1, ability: "dex", proficient: 0 },
      athletics: { value: 7, ability: "str", proficient: 1 },
    },
    tools: {
      "thieves-tools": { value: 4, ability: "dex" },
    },
  },
  items: [
    { id: "sc1", name: "Champion", type: "subclass", system: {} },
    { id: "f1", name: "Second Wind", type: "feat", system: { description: { value: "<p>Regain hp.</p>" } } },
    { id: "s1", name: "Fire Bolt", type: "spell", system: { level: 0, description: "<p>Attack cantrip.</p>" } },
    { id: "s2", name: "Fireball", type: "spell", system: { level: 3 } },
    { id: "i1", name: "Longsword", type: "weapon", system: { quantity: 1, weight: 3, equipped: true } },
    { id: "i2", name: "Rope", type: "equipment", system: { quantity: 2, weight: 10 } },
  ],
};

const options = {
  abilityLabel: (key: string) => key.toUpperCase(),
  skillLabel: (key: string) => prettyLabel(key),
  icon: (kind: string, key: string) => `icons/${kind}/${key}.svg`,
  reference: (kind: string, key: string) => `Compendium.test.${kind}.${key}`,
};

describe("description helpers", () => {
  it("extracts the biography and turns rich text into plain text", () => {
    const raw = extractDescription(actor.system);
    expect(toPlainText(raw)).toBe("Born in water.\nGuardian of the gate.");
  });

  it("finds alternative description fields", () => {
    expect(extractDescription({ details: { history: "<p>Ancient <i>hero</i>.</p>" } })).toBe("<p>Ancient <i>hero</i>.</p>");
    expect(extractDescription({})).toBe("");
  });
});

describe("buildActorDetail", () => {
  const detail = buildActorDetail(actor, options);

  it("builds the descriptive identity line and keeps it out of the profile traits", () => {
    expect(detail.summary).toEqual(["Elf", "Fighter", "Champion", "Soldier"]);
  });

  it("orders gender first and then the physical traits", () => {
    expect(detail.traits.map((trait) => trait.labelKey)).toEqual([
      "EPIC_SELECT.traits.gender",
      "EPIC_SELECT.traits.age",
      "EPIC_SELECT.traits.height",
      "EPIC_SELECT.traits.weight",
      "EPIC_SELECT.traits.eyes",
    ]);
    expect(detail.traits[0].value).toBe("Female");
  });

  it("projects core abilities, saves, skills and tools with icons and references", () => {
    expect(detail.abilities).toHaveLength(6);
    expect(detail.abilities[0]).toMatchObject({
      key: "str",
      score: 16,
      modifier: "+3",
      save: "+5",
      proficient: true,
      icon: "icons/ability/str.svg",
      ref: "Compendium.test.ability.str",
    });
    expect(detail.abilities[5]).toMatchObject({ key: "cha", score: 8, modifier: "-1", save: "-1" });
    expect(detail.saves[0]).toMatchObject({
      key: "str",
      value: "+5",
      proficient: true,
      icon: "icons/save/str.svg",
      ref: "Compendium.test.ability.str",
    });
    expect(detail.saves[1]).toMatchObject({ key: "dex", value: "+1", proficient: false });
    expect(detail.abilities[1].proficient).toBe(false);
    expect(detail.skills[0]).toMatchObject({
      key: "acrobatics",
      icon: "icons/skill/acrobatics.svg",
      ref: "Compendium.test.skill.acrobatics",
    });
    expect(detail.skills.map((skill) => skill.label)).toEqual(["Acrobatics", "Athletics"]);
    expect(detail.tools[0]).toMatchObject({
      key: "thieves-tools",
      icon: "icons/tool/thieves-tools.svg",
      ref: "Compendium.test.tool.thieves-tools",
    });
    expect(detail.tools.map((tool) => tool.label)).toEqual(["Thieves Tools"]);
  });

  it("highlights only the strongest abilities", () => {
    expect(detail.abilities.filter((ability) => ability.isBest).map((ability) => ability.key)).toEqual(["str"]);
    const flat = buildActorDetail({ system: { abilities: { str: { value: 10 }, dex: { value: 10 } } } }, options);
    expect(flat.abilities.some((ability) => ability.isBest)).toBe(false);
  });

  it("reads dnd5e saving-throw proficiency from system.saves", () => {
    const dnd5e = buildActorDetail(
      {
        system: {
          abilities: { wis: { value: 16, mod: 3 } },
          saves: { wis: { value: 7, proficient: 1 } },
        },
      },
      options,
    );
    expect(dnd5e.abilities.find((ability) => ability.key === "wis")).toMatchObject({
      score: 16,
      modifier: "+3",
      save: "+7",
      proficient: true,
    });
    expect(dnd5e.saves).toMatchObject([{ key: "wis", label: "WIS", value: "+7", proficient: true }]);
  });

  it("splits features, cantrips, leveled spells and inventory", () => {
    expect(detail.features.map((item) => item.name)).toEqual(["Second Wind"]);
    expect(detail.features[0].description).toBe("Regain hp.");
    expect(detail.cantrips.map((item) => item.name)).toEqual(["Fire Bolt"]);
    expect(detail.spells).toHaveLength(1);
    expect(detail.spells[0].level).toBe(3);
    expect(detail.spells[0].spells[0].name).toBe("Fireball");
    expect(detail.inventory.map((item) => item.name)).toEqual(["Longsword", "Rope"]);
    expect(detail.inventory[1].quantity).toBe(2);
  });
});
