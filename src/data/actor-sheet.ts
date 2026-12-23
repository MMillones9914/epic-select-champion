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
  /** Font Awesome class for the ability (fist, foot, heart, brain, eye, theater masks). */
  icon: string;
  /** Tooltip text explaining what the ability is. */
  description: string;
}

export interface ProficiencyView {
  key: string;
  label: string;
  value: string;
  proficient: boolean;
  /** Optional small manual image (skills/tools). */
  icon: string;
  /** Optional small Font Awesome class (saves / image fallback). */
  iconClass: string;
  /** Tooltip text explaining what the save, skill or tool is. */
  description: string;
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
  tooltip?: (kind: DetailIconKind, key: string, label: string, value: string) => string;
  resolveRef?: (target: string, type: string) => string;
}

const ABILITY_KEYS = ["str", "dex", "con", "int", "wis", "cha"] as const;

// Fist, foot, heart, brain, eye and theater masks for the six core abilities.
const ABILITY_ICONS: Readonly<Record<string, string>> = {
  str: "fa-solid fa-hand-fist",
  dex: "fa-solid fa-shoe-prints",
  con: "fa-solid fa-heart",
  int: "fa-solid fa-brain",
  wis: "fa-solid fa-eye",
  cha: "fa-solid fa-masks-theater",
};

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

/** Matches Foundry rich-text references: @UUID[path]{Label}, @Compendium[pack.id]{Label}, @Actor[id], ... */
export const FOUNDRY_REF_PATTERN = /@([A-Za-z]+)\[([^\]]*)\](?:\{([^}]*)\})?/g;

function stripMarkup(value: string): string {
  return value
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .trim();
}

/** Turns Foundry @-codes into readable names instead of raw UUID syntax. */
export function translateFoundryRefs(
  text: string,
  resolve?: (target: string, type: string) => string,
): string {
  return text.replace(FOUNDRY_REF_PATTERN, (_match, type: string, target: string, label?: string) => {
    const explicit = label ? stripMarkup(label) : "";
    if (explicit) return explicit;
    const resolved = resolve?.(target.trim(), type)?.trim();
    if (resolved) return stripMarkup(resolved);
    // Compendium paths look like "dnd5e.spells.Item.abc123": drop pack and type.
    const parts = target.trim().split(".");
    const tail = parts[parts.length - 1] ?? "";
    if (/^[a-z0-9]{16,}$/i.test(tail)) return prettyLabel(type);
    return prettyLabel(tail || type);
  });
}

/** Converts a Foundry rich-text field into safe, readable plain text. */
export function toPlainText(
  html: string,
  resolve?: (target: string, type: string) => string,
): string {
  return translateFoundryRefs(html, resolve)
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

function itemView(
  item: FoundryItem,
  subtitle = "",
  resolve?: (target: string, type: string) => string,
): ItemView {
  const system = record(item.system);
  const description = toPlainText(extractDescription(system), resolve);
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
    const label = options.abilityLabel(key);
    const value = `${signed(mod)}`;
    return {
      key,
      label,
      score,
      modifier: signed(mod),
      save: signed(save),
      // dnd5e stores saving-throw proficiency in system.saves, not system.abilities.
      proficient: isProficient(saveObj.proficient) || isProficient(obj.proficient),
      isBest: false,
      icon: ABILITY_ICONS[key] ?? "",
      description: options.tooltip?.("ability", key, label, value) ?? "",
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
    const label = abilityLabels[key] ?? options.abilityLabel(key);
    const display = signed(value);
    return {
      key,
      label,
      value: display,
      proficient: isProficient(obj.proficient) || isProficient(record(abilities[key]).proficient),
      icon: "",
      iconClass: ABILITY_ICONS[key] ?? "",
      description: options.tooltip?.("save", key, label, display) ?? "",
    };
  });
}

function getSkills(system: AnyRecord, options: DetailLabelOptions): ProficiencyView[] {
  const skills = record(system.skills);
  return Object.entries(skills)
    .map(([key, raw]) => {
      const obj = record(raw);
      const total = typeof raw === "number" ? raw : firstNumeric(obj.total, obj.value);
      const label = options.skillLabel(key);
      const display = signed(total);
      return {
        key,
        label,
        value: display,
        proficient: isProficient(obj.proficient),
        icon: options.icon?.("skill", key) ?? "",
        iconClass: "",
        description: options.tooltip?.("skill", key, label, display) ?? "",
      };
    })
    .sort((a, b) => a.label.localeCompare(b.label));
}

function getTools(actor: unknown, options: DetailLabelOptions): ProficiencyView[] {
  const system = record(record(actor).system);
  const tools = record(system.tools);
  const views: ProficiencyView[] = Object.entries(tools).map(([key, raw]) => {
    const obj = record(raw);
    const label = asText(obj.name) || options.skillLabel(key);
    const display = signed(firstNumeric(obj.total, obj.value, obj.bonus));
    return {
      key,
      label,
      value: display,
      proficient: isProficient(obj.proficient) || numeric(obj.value) > 0,
      icon: options.icon?.("tool", key) ?? "",
      iconClass: "",
      description: options.tooltip?.("tool", key, label, display) ?? "",
    };
  });

  for (const item of itemList(actor)) {
    if ((item.type ?? "").toLowerCase() !== "tool") continue;
    const obj = record(item.system);
    if (!isProficient(obj.proficient)) continue;
    const label = item.name ?? "";
    const display = signed(firstNumeric(obj.total, obj.bonus, numeric(obj.proficient) * 2));
    views.push({
      key: item.id ?? label,
      label,
      value: display,
      proficient: true,
      icon: item.img ?? "",
      iconClass: "",
      description: options.tooltip?.("tool", item.id ?? label, label, display) ?? "",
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

function getFeatures(
  actor: unknown,
  resolve?: (target: string, type: string) => string,
): ItemView[] {
  return itemList(actor)
    .filter((item) => FEATURE_TYPES.has((item.type ?? "").toLowerCase()))
    .map((item) => itemView(item, prettyLabel(item.type ?? "feature"), resolve))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function getSpells(
  actor: unknown,
  resolve?: (target: string, type: string) => string,
): { cantrips: ItemView[]; spells: SpellLevelView[] } {
  const spells = itemList(actor).filter((item) => (item.type ?? "").toLowerCase() === "spell");
  const cantrips: ItemView[] = [];
  const grouped = new Map<number, ItemView[]>();

  for (const item of spells) {
    const level = numeric(record(item.system).level);
    const view = itemView(item, level === 0 ? "Cantrip" : `Level ${level}`, resolve);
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

function getInventory(
  actor: unknown,
  resolve?: (target: string, type: string) => string,
): InventoryView[] {
  return itemList(actor)
    .filter((item) => INVENTORY_TYPES.has((item.type ?? "").toLowerCase()))
    .map((item) => {
      const system = record(item.system);
      const weightRaw = system.weight;
      return {
        ...itemView(item, prettyLabel(item.type ?? "item"), resolve),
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
  const resolve = options.resolveRef;
  const magic = getSpells(actor, resolve);

  return {
    description: toPlainText(extractDescription(system), resolve),
    summary: getSummary(actor, resolveLabel),
    traits: getTraits(system, resolveLabel),
    abilities: getAbilities(system, options),
    saves: getSaves(system, options),
    skills: getSkills(system, options),
    tools: getTools(actor, options),
    features: getFeatures(actor, resolve),
    cantrips: magic.cantrips,
    spells: magic.spells,
    inventory: getInventory(actor, resolve),
  };
}
