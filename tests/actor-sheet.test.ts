import { describe, expect, it } from "vitest";
import {
  buildActorDetail,
  extractDescription,
  prettyLabel,
  toPlainText,
  translateFoundryRefs,
  type DetailTraitKind,
} from "../src/data/actor-sheet.js";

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
  tooltip: (kind: string, key: string, label: string, value: string) => `${kind}: ${label} (${value})`,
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

  it("translates Foundry @-codes into readable language", () => {
    const raw = "<p>Finds <strong>@Compendium[dnd5e.equipment24.Item.abc123]{Thieves' Tools}</strong> and reads @UUID[Compendium.dnd5e.rules.JournalEntry.z.Fireball]{Fireball}.</p>";
    expect(toPlainText(raw)).toBe("Finds Thieves' Tools and reads Fireball.");
    expect(translateFoundryRefs("@Actor[abc123]{Aegis}")).toBe("Aegis");
    expect(translateFoundryRefs("@Compendium[dnd5e.spells.Item.abc123]", () => "Fireball")).toBe("Fireball");
    expect(translateFoundryRefs("@UUID[Compendium.packs.JournalEntryPage.fireball]")).toBe("Fireball");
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

  it("uses the requested Font Awesome icons and tooltips on core abilities", () => {
    expect(detail.abilities.map((ability) => ability.icon)).toEqual([
      "fa-solid fa-hand-fist",
      "fa-solid fa-shoe-prints",
      "fa-solid fa-heart",
      "fa-solid fa-brain",
      "fa-solid fa-eye",
      "fa-solid fa-masks-theater",
    ]);
    expect(detail.abilities[0]).toMatchObject({
      key: "str",
      score: 16,
      modifier: "+3",
      save: "+5",
      proficient: true,
      description: "ability: STR (+3)",
    });
  });

  it("projects saves, skills and tools with small icons and tooltips", () => {
    expect(detail.saves[0]).toMatchObject({
      key: "str",
      value: "+5",
      proficient: true,
      iconClass: "fa-solid fa-hand-fist",
      description: "save: STR (+5)",
    });
    expect(detail.saves[1]).toMatchObject({ key: "dex", value: "+1", proficient: false });
    expect(detail.skills[0]).toMatchObject({
      key: "acrobatics",
      icon: "icons/skill/acrobatics.svg",
      description: "skill: Acrobatics (+1)",
    });
    expect(detail.skills.map((skill) => skill.label)).toEqual(["Acrobatics", "Athletics"]);
    expect(detail.tools[0]).toMatchObject({
      key: "thieves-tools",
      icon: "icons/tool/thieves-tools.svg",
      description: "tool: Thieves Tools (+4)",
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

  it("groups features by category and inventory by type, and detects magical actors", () => {
    const grouped = buildActorDetail(
      {
        ...actor,
        items: [
          { id: "r1", name: "Darkvision", type: "feat", system: { type: { value: "race" } } },
          { id: "c1", name: "Action Surge", type: "feat", system: { type: { value: "class" } } },
          { id: "b1", name: "Alert", type: "feat", system: { type: { value: "background" } } },
          { id: "s1", name: "Fire Bolt", type: "spell", system: { level: 0 } },
          { id: "w1", name: "Sword", type: "weapon", system: { quantity: 1, weight: 3, equipped: true } },
          { id: "p1", name: "Potion", type: "consumable", system: { quantity: 2, weight: 0.5 } },
        ],
      },
      options,
    );
    expect(grouped.featureGroups.map((g) => ({ label: g.label, labelKey: g.labelKey }))).toEqual([
      { label: "Elf", labelKey: "" },
      { label: "Fighter", labelKey: "" },
      { label: "Soldier", labelKey: "" },
    ]);
    expect(grouped.featureGroups[1].items[0].name).toBe("Action Surge");
    expect(grouped.inventoryGroups.map((g) => g.labelKey)).toEqual([
      "EPIC_SELECT.inventory.weapons",
      "EPIC_SELECT.inventory.consumables",
    ]);
    expect(grouped.isMagical).toBe(true);

    const martial = buildActorDetail(
      { ...actor, items: [{ id: "c1", name: "Action Surge", type: "feat", system: { type: { value: "class" } } }] },
      options,
    );
    expect(martial.isMagical).toBe(false);

    const casterByClass = buildActorDetail(
      {
        ...actor,
        items: [{ id: "cl1", name: "Wizard", type: "class", system: { spellcasting: { progression: "full" } } }],
      },
      options,
    );
    expect(casterByClass.isMagical).toBe(true);
  });

  it("shows feat provenance (origin/level/weapon mastery) under feat descriptions", () => {
    const detail = buildActorDetail(
      {
        ...actor,
        items: [
          { id: "f1", name: "Alert", type: "feat", system: { type: { value: "feat", subtype: "origin" }, description: { value: "<p>Init bonus.</p>" } } },
          { id: "f2", name: "Ability Score Improvement", type: "feat", system: { type: { value: "feat", subtype: "general" }, prerequisites: { level: 4 } } },
          { id: "f3", name: "Great Weapon Mastery", type: "feat", system: { type: { value: "feat" }, requirements: "Weapon Mastery" } },
        ],
      },
      options,
    );
    const feats = detail.featureGroups.find((g) => g.key === "feat");
    expect(feats?.items.map((i) => ({ name: i.name, subtitle: i.subtitle }))).toEqual([
      { name: "Ability Score Improvement", subtitle: "Dote general · Nivel 4" },
      { name: "Alert", subtitle: "Dote de origen" },
      { name: "Great Weapon Mastery", subtitle: "Weapon Mastery" },
    ]);
  });

  it("translates @-codes inside item descriptions", () => {
    const withRefs = buildActorDetail(
      {
        ...actor,
        items: [
          { id: "f1", name: "Second Wind", type: "feat", system: { description: { value: "<p>See @UUID[JournalEntry.rules]{the rules}.</p>" } } },
        ],
      },
      options,
      (value) => value,
    );
    expect(withRefs.features[0].description).toBe("See the rules.");
  });

  it("builds the full-width Character block with creature type, speed, senses, damage traits, proficiencies and languages", () => {
    const dnd5e = buildActorDetail(
      {
        system: {
          details: {
            type: { label: "Humanoide (Elfo)" },
          },
          attributes: {
            movement: { speeds: { walk: 30, fly: 0 }, units: "ft", special: "Swim 20 ft" },
            senses: { ranges: { darkvision: 60 }, units: "ft", special: "Keen senses" },
          },
          skills: { prc: { passive: 14 } },
          traits: {
            dr: { value: new Set(["fire", "cold"]), custom: "bludgeoning from magical weapons" },
            dv: { value: new Set(["poison"]), custom: "" },
            weaponProf: { value: new Set(["sim", "longsword"]), custom: "" },
            armorProf: { value: new Set(["lgt"]), custom: "shields" },
            languages: { value: new Set(["common"]), labels: { languages: ["Común", "Élfico"], ranged: ["Telepatía 60 ft"] } },
          },
        },
        items: [{ id: "longsword", name: "Longsword", type: "weapon", system: {} }],
      },
      {
        ...options,
        traitLabel: (kind: DetailTraitKind, key: string) => {
          const table: Record<DetailTraitKind, Record<string, string>> = {
            creatureType: {},
            movement: { walk: "Caminar" },
            sense: { darkvision: "Visión en la oscuridad" },
            damage: { fire: "Fuego", cold: "Frío", poison: "Veneno" },
            condition: {},
            weaponProf: { sim: "Simples" },
            armorProf: { lgt: "Ligeras" },
            language: {},
            passivePerception: { prc: "Percepción (pasiva)" },
          };
          return table[kind][key] ?? "";
        },
      },
    );

    expect(dnd5e.character.map((trait) => trait.labelKey)).toEqual([
      "EPIC_SELECT.character.creatureType",
      "EPIC_SELECT.character.speed",
      "EPIC_SELECT.character.senses",
      "EPIC_SELECT.character.resistances",
      "EPIC_SELECT.character.vulnerabilities",
      "EPIC_SELECT.character.weaponProf",
      "EPIC_SELECT.character.armorProf",
      "EPIC_SELECT.character.languages",
    ]);
    expect(dnd5e.character.map((trait) => trait.value)).toEqual([
      "Humanoide (Elfo)",
      "Caminar 30 ft, Swim 20 ft",
      "Visión en la oscuridad 60 ft, Percepción (pasiva) 14, Keen senses",
      "Fuego, Frío, bludgeoning from magical weapons",
      "Veneno",
      "Simples, Longsword",
      "Ligeras, shields",
      "Común, Élfico, Telepatía 60 ft",
    ]);
  });

  it("falls back to plain fields when the actor has no dnd5e traits", () => {
    const plain = buildActorDetail(
      {
        type: "humanoid",
        system: {
          attributes: { movement: { walk: 25, units: "ft" }, senses: { darkvision: 30, units: "ft" } },
          traits: { dr: "fire; acid", languages: { value: "common; elvish" } },
        },
      },
      options,
    );
    const byKey = Object.fromEntries(plain.character.map((trait) => [trait.labelKey, trait.value]));
    expect(byKey["EPIC_SELECT.character.creatureType"]).toBe("Humanoid");
    expect(byKey["EPIC_SELECT.character.speed"]).toBe("Walk 25 ft");
    expect(byKey["EPIC_SELECT.character.senses"]).toBe("Darkvision 30 ft");
    expect(byKey["EPIC_SELECT.character.resistances"]).toBe("Fire, Acid");
    expect(byKey["EPIC_SELECT.character.languages"]).toBe("Common, Elvish");
  });
});
