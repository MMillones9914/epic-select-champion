/**
 * System-agnostic projection of an actor sheet into the dossier shown on the
 * right side of the picker. It understands the common dnd5e shape, but falls
 * back to plain values so other systems still render something useful.
 */

type AnyRecord = Record<string, any>;

export interface TraitView {
  labelKey: string;
  value: string;
}

export interface AbilityView {
  key: string;
  label: string;
  score: number;
  modifier: string;
  save: string;
  proficient: boolean;
  isBest: boolean;
  icon: string;
  ref: string;
}

export interface ProficiencyView {
  key: string;
  label: string;
  value: string;
  proficient: boolean;
  icon: string;
  ref: string;
}

export interface ItemView {
  id: string;
  name: string;
  img: string;
  subtitle: string;
  description: string;
}

export interface InventoryView extends ItemView {
  quantity: number;
  weight: number;
  equipped: boolean;
}

export interface SpellLevelView {
  level: number;
  labelKey: string;
  spells: ItemView[];
}

export interface ActorDetailView {
  description: string;
  summary: string[];
  traits: TraitView[];
  abilities: AbilityView[];
  saves: ProficiencyView[];
  skills: ProficiencyView[];
  tools: ProficiencyView[];
  features: ItemView[];
  cantrips: ItemView[];
  spells: SpellLevelView[];
  inventory: InventoryView[];
}

export type DetailIconKind = "ability" | "save" | "skill" | "tool";

export interface DetailLabelOptions {
  abilityLabel: (key: string) => string;
  skillLabel: (key: string) => string;
  icon?: (kind: DetailIconKind, key: string) => string;
  reference?: (kind: DetailIconKind, key: string) => string;
}

const ABILITY_KEYS = ["str", "dex", "con", "int", "wis", "cha"] as const;

// Remaining physical/profile traits shown in the Profile block on the right.
// Species, class, subclass and background are rendered descriptively under the portrait.
const TRAIT_FIELDS: ReadonlyArray<readonly [string, string]> = [
  ["gender", "EPIC_SELECT.traits.gender"],
  ["age", "EPIC_SELECT.traits.age"],
  ["height", "EPIC_SELECT.traits.height"],
  ["weight", "EPIC_SELECT.traits.weight"],
  ["eyes", "EPIC_SELECT.traits.eyes"],
  ["skin", "EPIC_SELECT.traits.skin"],
  ["hair", "EPIC_SELECT.traits.hair"],
  ["size", "EPIC_SELECT.traits.size"],
  ["alignment", "EPIC_SELECT.traits.alignment"],
  ["level", "EPIC_SELECT.traits.level"],
];

const FEATURE_TYPES = new Set(["feat", "feature", "classfeature"]);
const INVENTORY_TYPES = new Set([
  "weapon",
  "armor",
  "equipment",
  "consumable",
  "tool",
  "backpack",
  "loot",
  "treasure",
]);

function record(value: unknown): AnyRecord {
  return value && typeof value === "object" ? (value as AnyRecord) : {};
}

function readPath(root: AnyRecord, path: string): unknown {
  return path.split(".").reduce<unknown>((current, key) => record(current)[key], root);
}

function asText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (value && typeof value === "object") {
    const obj = record(value);
    for (const key of ["value", "public", "name", "label"]) {
      if (typeof obj[key] === "string" && obj[key].trim()) return obj[key].trim();
    }
  }
  return "";
}

function numeric(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) return Number(value);
  return fallback;
}

function firstNumeric(...values: unknown[]): number {
  for (const value of values) {
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) return Number(value);
  }
  return 0;
}

function signed(value: number): string {
  return value >= 0 ? `+${value}` : `${value}`;
}

function modifier(score: number): number {
  return Math.floor((score - 10) / 2);
}

/** Turns a camelCase or snake_case key into a readable fallback label. */
export function prettyLabel(key: string): string {
  return key
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

/** Finds the first non-empty biography/history/description field of a sheet. */
export function extractDescription(system: unknown): string {
  const root = record(system);
  const paths = [
    "details.biography.value",
    "details.biography.public",
    "details.biography",
    "details.description.value",
    "details.description",
    "details.history",
    "details.notes",
    "details.appearance",
    "biography.value",
    "biography.public",
    "biography",
    "description.value",
    "description",
    "notes",
    "history",
  ];

  for (const path of paths) {
    const text = asText(readPath(root, path));
    if (text) return text;
  }
  return "";
}

/** Converts a Foundry rich-text field into safe, readable plain text. */
export function toPlainText(html: string): string {
  return html
    .replace(/<br\s*\/?\s*>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6])>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCharCode(Number(code)))
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function itemList(actor: unknown): FoundryItem[] {
  const raw = record(actor).items;
  if (Array.isArray(raw)) return raw as FoundryItem[];
  if (raw && typeof (raw as Iterable<FoundryItem>)[Symbol.iterator] === "function") {
    return [...(raw as Iterable<FoundryItem>)];
  }
  return [];
}

function itemView(item: FoundryItem, subtitle = ""): ItemView {
  const system = record(item.system);
  const description = toPlainText(extractDescription(system));
  return {
    id: item.id ?? item.name ?? "",
    name: item.name ?? "",
    img: item.img ?? "",
    subtitle,
    description: description.length > 180 ? `${description.slice(0, 177)}…` : description,
  };
}

function abilityScore(abilities: AnyRecord, key: string): number {
  const raw = abilities[key];
  return typeof raw === "number" ? raw : numeric(record(raw).value, 10);
}

function abilityModifier(abilities: AnyRecord, key: string): number {
  const raw = abilities[key];
  return typeof raw === "number" ? modifier(raw) : firstNumeric(record(raw).mod, modifier(abilityScore(abilities, key)));
}

function isProficient(value: unknown): boolean {
  return value === true || numeric(value) > 0;
}

function getAbilities(system: AnyRecord, options: DetailLabelOptions): AbilityView[] {
  const abilities = record(system.abilities);
  const saves = record(system.saves);
  const views = ABILITY_KEYS.map((key) => {
    const raw = abilities[key];
    const score = abilityScore(abilities, key);
    const mod = abilityModifier(abilities, key);
    const obj = record(raw);
    const saveObj = record(saves[key]);
    const save = obj.save === undefined
      ? firstNumeric(saveObj.save, saveObj.total, saveObj.value, mod)
      : numeric(obj.save, mod);
    return {
      key,
      label: options.abilityLabel(key),
      score,
      modifier: signed(mod),
      save: signed(save),
      // dnd5e stores saving-throw proficiency in system.saves, not system.abilities.
      proficient: isProficient(saveObj.proficient) || isProficient(obj.proficient),
      isBest: false,
      icon: options.icon?.("ability", key) ?? "",
      ref: options.reference?.("ability", key) ?? "",
    };
  });
  const max = Math.max(...views.map((view) => view.score));
  for (const view of views) view.isBest = max > 10 && view.score >= max - 1;
  return views;
}

function getSaves(system: AnyRecord, options: DetailLabelOptions): ProficiencyView[] {
  const abilities = record(system.abilities);
  const saves = record(system.saves);
  const keys = Object.keys(saves).length ? Object.keys(saves) : [...ABILITY_KEYS];
  const abilityLabels = Object.fromEntries(
    ABILITY_KEYS.map((key) => [key, options.abilityLabel(key)]),
  ) as Record<string, string>;

  return keys.map((key) => {
    const raw = saves[key] ?? abilities[key];
    const obj = record(raw);
    const fallback = abilityModifier(abilities, key);
    const value = typeof raw === "number" ? fallback : firstNumeric(obj.save, obj.total, obj.value, fallback);
    return {
      key,
      label: abilityLabels[key] ?? options.abilityLabel(key),
      value: signed(value),
      proficient: isProficient(obj.proficient) || isProficient(record(abilities[key]).proficient),
      icon: options.icon?.("save", key) ?? "",
      ref: options.reference?.("ability", key) ?? "",
    };
  });
}

function getSkills(system: AnyRecord, options: DetailLabelOptions): ProficiencyView[] {
  const skills = record(system.skills);
  return Object.entries(skills)
    .map(([key, raw]) => {
      const obj = record(raw);
      const total = typeof raw === "number" ? raw : firstNumeric(obj.total, obj.value);
      return {
        key,
        label: options.skillLabel(key),
        value: signed(total),
        proficient: isProficient(obj.proficient),
        icon: options.icon?.("skill", key) ?? "",
        ref: options.reference?.("skill", key) ?? "",
      };
    })
    .sort((a, b) => a.label.localeCompare(b.label));
}

function getTools(actor: unknown, options: DetailLabelOptions): ProficiencyView[] {
  const system = record(record(actor).system);
  const tools = record(system.tools);
  const views: ProficiencyView[] = Object.entries(tools).map(([key, raw]) => {
    const obj = record(raw);
    return {
      key,
      label: asText(obj.name) || options.skillLabel(key),
      value: signed(firstNumeric(obj.total, obj.value, obj.bonus)),
      proficient: isProficient(obj.proficient) || numeric(obj.value) > 0,
      icon: options.icon?.("tool", key) ?? "",
      ref: options.reference?.("tool", key) ?? "",
    };
  });

  for (const item of itemList(actor)) {
    if ((item.type ?? "").toLowerCase() !== "tool") continue;
    const obj = record(item.system);
    if (!isProficient(obj.proficient)) continue;
    views.push({
      key: item.id ?? item.name ?? "",
      label: item.name ?? "",
      value: signed(firstNumeric(obj.total, obj.bonus, numeric(obj.proficient) * 2)),
      proficient: true,
      icon: item.img ?? "",
      ref: item.uuid ?? "",
    });
  }

  const seen = new Set<string>();
  return views
    .filter((view) => view.label && !seen.has(view.label) && (seen.add(view.label), true))
    .sort((a, b) => a.label.localeCompare(b.label));
}

/** Descriptive identity line under the portrait: species, class, subclass, background. */
function getSummary(actor: unknown, resolveLabel: (value: string) => string): string[] {
  const system = record(record(actor).system);
  const details = record(system.details);
  const items = itemList(actor);
  const itemName = (type: string): string =>
    items.find((item) => (item.type ?? "").toLowerCase() === type)?.name?.trim() ?? "";

  const values = [
    asText(details.species) || asText(details.race),
    asText(details.class) || itemName("class"),
    asText(details.subclass) || itemName("subclass"),
    asText(details.background),
  ];

  const seen = new Set<string>();
  return values
    .map((value) => resolveLabel(value))
    .filter((value) => value && !seen.has(value) && (seen.add(value), true));
}

function getTraits(system: AnyRecord, resolveLabel: (value: string) => string): TraitView[] {
  const details = record(system.details);
  const traitData = record(system.traits);
  const traits: TraitView[] = [];

  for (const [key, labelKey] of TRAIT_FIELDS) {
    const raw = key === "size" ? traitData.size ?? details.size : details[key];
    let value = asText(raw);
    if (!value && raw !== undefined && raw !== null && typeof raw !== "object") value = String(raw).trim();
    if (!value) continue;
    traits.push({ labelKey, value: resolveLabel(value) });
  }
  return traits;
}

function getFeatures(actor: unknown): ItemView[] {
  return itemList(actor)
    .filter((item) => FEATURE_TYPES.has((item.type ?? "").toLowerCase()))
    .map((item) => itemView(item, prettyLabel(item.type ?? "feature")))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function getSpells(actor: unknown): { cantrips: ItemView[]; spells: SpellLevelView[] } {
  const spells = itemList(actor).filter((item) => (item.type ?? "").toLowerCase() === "spell");
  const cantrips: ItemView[] = [];
  const grouped = new Map<number, ItemView[]>();

  for (const item of spells) {
    const level = numeric(record(item.system).level);
    const view = itemView(item, level === 0 ? "Cantrip" : `Level ${level}`);
    if (level === 0) {
      cantrips.push(view);
      continue;
    }
    const bucket = grouped.get(level) ?? [];
    bucket.push(view);
    grouped.set(level, bucket);
  }

  const levels = [...grouped.entries()]
    .sort(([a], [b]) => a - b)
    .map(([level, entries]) => ({
      level,
      labelKey: "EPIC_SELECT.magic.level",
      spells: entries.sort((a, b) => a.name.localeCompare(b.name)),
    }));

  return { cantrips: cantrips.sort((a, b) => a.name.localeCompare(b.name)), spells: levels };
}

function getInventory(actor: unknown): InventoryView[] {
  return itemList(actor)
    .filter((item) => INVENTORY_TYPES.has((item.type ?? "").toLowerCase()))
    .map((item) => {
      const system = record(item.system);
      const weightRaw = system.weight;
      return {
        ...itemView(item, prettyLabel(item.type ?? "item")),
        quantity: Math.max(1, numeric(system.quantity, 1)),
        weight: firstNumeric(weightRaw, record(weightRaw).value, 0),
        equipped: Boolean(system.equipped),
      };
    })
    .sort((a, b) => Number(b.equipped) - Number(a.equipped) || a.name.localeCompare(b.name));
}

/** Builds every tab view model from a plain actor-like object. */
export function buildActorDetail(
  actor: unknown,
  options: DetailLabelOptions,
  resolveLabel: (value: string) => string = (value) => value,
): ActorDetailView {
  const system = record(record(actor).system);
  const magic = getSpells(actor);

  return {
    description: toPlainText(extractDescription(system)),
    summary: getSummary(actor, resolveLabel),
    traits: getTraits(system, resolveLabel),
    abilities: getAbilities(system, options),
    saves: getSaves(system, options),
    skills: getSkills(system, options),
    tools: getTools(actor, options),
    features: getFeatures(actor),
    cantrips: magic.cantrips,
    spells: magic.spells,
    inventory: getInventory(actor),
  };
}
