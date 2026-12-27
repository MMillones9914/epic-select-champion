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

export interface FeatureGroupView {
  key: string;
  labelKey: string;
  label: string;
  items: ItemView[];
}

export interface InventoryGroupView {
  key: string;
  labelKey: string;
  label: string;
  items: InventoryView[];
}

export interface ActorDetailView {
  description: string;
  summary: string[];
  /** Character sheet facts (creature type, speed, senses, damage traits, proficiencies, languages). */
  character: TraitView[];
  traits: TraitView[];
  abilities: AbilityView[];
  saves: ProficiencyView[];
  skills: ProficiencyView[];
  tools: ProficiencyView[];
  features: ItemView[];
  featureGroups: FeatureGroupView[];
  cantrips: ItemView[];
  spells: SpellLevelView[];
  inventory: InventoryView[];
  inventoryGroups: InventoryGroupView[];
  /** True when the actor has spellcasting (shows the Spells tab). */
  isMagical: boolean;
}

export type DetailIconKind = "ability" | "save" | "skill" | "tool";
export type DetailTraitKind =
  | "creatureType"
  | "movement"
  | "sense"
  | "damage"
  | "condition"
  | "weaponProf"
  | "armorProf"
  | "language"
  | "passivePerception";

export interface DetailLabelOptions {
  abilityLabel: (key: string) => string;
  skillLabel: (key: string) => string;
  /** System-specific label for a configuration key (dnd5e CONFIG lookups). */
  traitLabel?: (kind: DetailTraitKind, key: string) => string;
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

/** Splits a dnd5e-style trait (Set/string `value` plus `custom` text) into readable entries. */
function traitList(raw: unknown, keyLabel: (key: string) => string): string[] {
  const obj = record(raw);
  const chosen = raw instanceof Set || Array.isArray(raw)
    ? [...raw]
    : typeof raw === "string"
      ? raw.split(/[;,]/)
      : obj.value instanceof Set || Array.isArray(obj.value)
        ? [...obj.value]
        : typeof obj.value === "string"
          ? obj.value.split(/[;,]/)
          : [];
  const labels = chosen
    .map((entry) => {
      const key = asText(entry) || (typeof entry === "string" ? entry.trim() : "");
      return key ? keyLabel(key) : "";
    })
    .filter(Boolean);
  const custom = asText(obj.custom);
  if (custom) labels.push(...custom.split(/[;]+/).map((part) => part.trim()).filter(Boolean));
  return unique(labels);
}

function unique(values: string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

function joinUnique(values: string[]): string {
  return unique(values).join(", ");
}

function getCreatureType(
  actor: unknown,
  options: DetailLabelOptions,
  resolveLabel: (value: string) => string,
): string {
  const system = record(record(actor).system);
  const details = record(system.details);
  const raw = details.type;
  const obj = record(raw);
  // Prepared dnd5e actors expose a localized `label` getter on details.type.
  const label = asText(obj.label);
  if (label) return resolveLabel(label);

  const value = asText(obj.value) || (typeof raw === "string" ? raw.trim() : "");
  const parts = [
    value ? options.traitLabel?.("creatureType", value) || resolveLabel(prettyLabel(value)) : "",
    asText(obj.subtype),
    asText(obj.custom),
  ].filter(Boolean);
  if (parts.length) return joinUnique(parts);
  const fallback = asText(details.species) || asText(details.race) || asText(record(actor).type);
  return fallback ? resolveLabel(prettyLabel(fallback)) : "";
}

function getSpeed(actor: unknown, options: DetailLabelOptions): string {
  const system = record(record(actor).system);
  const movement = record(record(system.attributes).movement);
  const speeds = record(movement.speeds);
  const units = asText(movement.units) || asText(movement.unit);
  const labelOf = (key: string): string => options.traitLabel?.("movement", key) || prettyLabel(key);
  const entries: string[] = [];

  for (const [key, raw] of Object.entries(speeds)) {
    const value = numeric(raw, 0);
    if (key !== "jump" && value > 0) entries.push(`${labelOf(key)} ${value}${units ? ` ${units}` : ""}`);
  }
  for (const key of ["walk", "burrow", "climb", "fly", "swim"]) {
    if (key in speeds) continue;
    const value = numeric(movement[key], 0);
    if (value > 0) entries.push(`${labelOf(key)} ${value}${units ? ` ${units}` : ""}`);
  }
  if (!entries.length) {
    const value = firstNumeric(movement.value, movement.speed, movement.base);
    if (value > 0) entries.push(`${value}${units ? ` ${units}` : ""}`);
  }
  const special = asText(movement.special);
  if (special) entries.push(special);
  return joinUnique(entries);
}

function getSenses(actor: unknown, options: DetailLabelOptions): string {
  const system = record(record(actor).system);
  const attributes = record(system.attributes);
  const senses = record(attributes.senses);
  const ranges = record(senses.ranges);
  const units = asText(senses.units) || "";
  const labelOf = (key: string): string => options.traitLabel?.("sense", key) || prettyLabel(key);
  const entries: string[] = [];

  for (const [key, raw] of Object.entries(ranges)) {
    const value = numeric(raw, 0);
    if (value > 0) entries.push(`${labelOf(key)} ${value}${units ? ` ${units}` : ""}`);
  }
  for (const key of ["darkvision", "blindsight", "tremorsense", "truesight"]) {
    if (key in ranges) continue;
    const value = numeric(senses[key], 0);
    if (value > 0) entries.push(`${labelOf(key)} ${value}${units ? ` ${units}` : ""}`);
  }
  const passive = firstNumeric(record(record(system.skills).prc).passive, attributes.passivePerception);
  if (passive > 0) {
    const label = options.traitLabel?.("passivePerception", "prc") || "Passive Perception";
    entries.push(`${label} ${passive}`);
  }
  const special = asText(senses.special);
  if (special) entries.push(special);
  return joinUnique(entries);
}

/** Character facts shown above Profile in the Identity tab, in the order requested. */
function getCharacter(
  actor: unknown,
  options: DetailLabelOptions,
  resolveLabel: (value: string) => string,
): TraitView[] {
  const system = record(record(actor).system);
  const traits = record(system.traits);
  const keyLabel = (kind: DetailTraitKind) => (key: string): string =>
    options.traitLabel?.(kind, key) || resolveLabel(prettyLabel(key));
  const items = itemList(actor);
  const itemLabel = (key: string): string =>
    items.find((item) => item.id === key || item.name?.trim() === key)?.name?.trim() || "";
  const profLabel = (kind: "weaponProf" | "armorProf") => (key: string): string =>
    options.traitLabel?.(kind, key) || itemLabel(key) || resolveLabel(prettyLabel(key));

  const languages = record(traits.languages);
  const labels = record(languages.labels);
  const preparedLanguages = [...(Array.isArray(labels.languages) ? labels.languages : []),
    ...(Array.isArray(labels.ranged) ? labels.ranged : [])]
    .map((value) => resolveLabel(asText(value)))
    .filter(Boolean);

  const rows: ReadonlyArray<readonly [string, string]> = [
    ["EPIC_SELECT.character.creatureType", getCreatureType(actor, options, resolveLabel)],
    ["EPIC_SELECT.character.speed", getSpeed(actor, options)],
    ["EPIC_SELECT.character.senses", getSenses(actor, options)],
    ["EPIC_SELECT.character.resistances", joinUnique(traitList(traits.dr, keyLabel("damage")))],
    ["EPIC_SELECT.character.vulnerabilities", joinUnique(traitList(traits.dv, keyLabel("damage")))],
    ["EPIC_SELECT.character.weaponProf", joinUnique(traitList(traits.weaponProf, profLabel("weaponProf")))],
    ["EPIC_SELECT.character.armorProf", joinUnique(traitList(traits.armorProf, profLabel("armorProf")))],
    ["EPIC_SELECT.character.languages", preparedLanguages.length
      ? joinUnique(preparedLanguages)
      : joinUnique(traitList(languages, keyLabel("language")))],
  ];
  return rows.map(([labelKey, value]) => ({ labelKey, value }));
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

const FEATURE_CATEGORY_ORDER = ["race", "class", "subclass", "background", "feat", "other"] as const;
const FEATURE_CATEGORY_LABELS: Record<string, string> = {
  race: "EPIC_SELECT.features.race",
  class: "EPIC_SELECT.features.class",
  subclass: "EPIC_SELECT.features.subclass",
  background: "EPIC_SELECT.features.background",
  feat: "EPIC_SELECT.features.feat",
  other: "EPIC_SELECT.features.other",
};

function featureCategory(item: FoundryItem): string {
  const system = record(item.system);
  const typeValue = asText(record(system.type).value).toLowerCase();
  if (typeValue === "race" || typeValue === "species") return "race";
  if (typeValue === "class") return "class";
  if (typeValue === "subclass") return "subclass";
  if (typeValue === "background" || typeValue === "origin") return "background";
  if (typeValue === "feat") return "feat";
  // Fall back to item type when subtype is missing.
  const itemType = (item.type ?? "").toLowerCase();
  if (itemType === "race" || itemType === "background") return itemType === "race" ? "race" : "background";
  if (itemType === "class" || itemType === "subclass") return itemType;
  return "other";
}

function actorItemName(actor: unknown, types: string[]): string {
  for (const type of types) {
    const found = itemList(actor).find((item) => (item.type ?? "").toLowerCase() === type);
    const name = found?.name?.trim();
    if (name) return name;
  }
  return "";
}

function featureGroupLabel(actor: unknown, key: string): string {
  const system = record(record(actor).system);
  const details = record(system.details);
  switch (key) {
    case "race":
      return actorItemName(actor, ["race", "species"]) || asText(details.species) || asText(details.race);
    case "class":
      return actorItemName(actor, ["class"]) || asText(details.class);
    case "subclass":
      return actorItemName(actor, ["subclass"]) || asText(details.subclass);
    case "background":
      return actorItemName(actor, ["background"]) || asText(details.background);
    default:
      return "";
  }
}

function featProvenance(item: FoundryItem): string {
  const system = record(item.system);
  const type = record(system.type);
  const subtypeRaw = asText(type.subtype);
  const subtype = subtypeRaw.toLowerCase().replace(/[\s_-]+/g, "");
  const subtypeLabels: Record<string, string> = {
    origin: "Dote de origen",
    general: "Dote general",
    fightingstyle: "Estilo de combate",
    epicboon: "Don épico",
    boon: "Don épico",
    weaponmastery: "Maestría con armas",
  };
  const parts: string[] = [];
  if (subtype) {
    parts.push(subtypeLabels[subtype] ?? prettyLabel(subtypeRaw));
  }
  // Requirements / level (dnd5e stores in requirements or prerequisites.level).
  const requirements = asText(system.requirements) || asText(system.prerequisite);
  if (requirements) {
    parts.push(requirements);
  } else {
    const prereqLevel = numeric(record(system.prerequisites).level, 0);
    if (prereqLevel > 0) parts.push(`Nivel ${prereqLevel}`);
  }
  // Weapon mastery / other source hints from type.value if present.
  const typeValueRaw = asText(type.value);
  const typeValue = typeValueRaw.toLowerCase().replace(/[\s_-]+/g, "");
  if (typeValue && typeValue !== "feat" && !subtype) {
    parts.unshift(subtypeLabels[typeValue] ?? prettyLabel(typeValueRaw));
  }
  return parts.filter(Boolean).join(" · ");
}

function featureSubtitle(actor: unknown, item: FoundryItem, category: string): string {
  if (category === "feat") return featProvenance(item);
  // For non-feat features show requirements when present (group header already names the origin).
  const req = asText(record(item.system).requirements) || asText(record(record(item.system).prerequisites).level ? `Nivel ${numeric(record(record(item.system).prerequisites).level)}` : "");
  return req;
}

function getFeatures(
  actor: unknown,
  resolve?: (target: string, type: string) => string,
): { features: ItemView[]; featureGroups: FeatureGroupView[] } {
  const items = itemList(actor).filter((item) => FEATURE_TYPES.has((item.type ?? "").toLowerCase()));
  const features = items
    .map((item) => {
      const category = featureCategory(item);
      return itemView(item, featureSubtitle(actor, item, category) || prettyLabel(asText(record(record(item.system).type).value) || item.type || "feature"), resolve);
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  const grouped = new Map<string, ItemView[]>();
  for (const item of items) {
    const key = featureCategory(item);
    const view = itemView(item, featureSubtitle(actor, item, key), resolve);
    const bucket = grouped.get(key) ?? [];
    bucket.push(view);
    grouped.set(key, bucket);
  }

  const featureGroups: FeatureGroupView[] = [];
  for (const key of FEATURE_CATEGORY_ORDER) {
    const bucket = grouped.get(key);
    if (!bucket?.length) continue;
    const named = featureGroupLabel(actor, key);
    featureGroups.push({
      key,
      labelKey: named ? "" : (FEATURE_CATEGORY_LABELS[key] ?? FEATURE_CATEGORY_LABELS.other),
      label: named || "",
      items: bucket.sort((a, b) => a.name.localeCompare(b.name)),
    });
  }
  // Any unknown category keys.
  for (const [key, bucket] of grouped.entries()) {
    if ((FEATURE_CATEGORY_ORDER as readonly string[]).includes(key) || !bucket.length) continue;
    featureGroups.push({
      key,
      labelKey: FEATURE_CATEGORY_LABELS.other,
      label: prettyLabel(key),
      items: bucket.sort((a, b) => a.name.localeCompare(b.name)),
    });
  }

  return { features, featureGroups };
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

const INVENTORY_CATEGORY_ORDER = [
  "weapon",
  "equipment",
  "consumable",
  "tool",
  "container",
  "loot",
] as const;
const INVENTORY_CATEGORY_LABELS: Record<string, string> = {
  weapon: "EPIC_SELECT.inventory.weapons",
  equipment: "EPIC_SELECT.inventory.equipment",
  consumable: "EPIC_SELECT.inventory.consumables",
  tool: "EPIC_SELECT.inventory.tools",
  container: "EPIC_SELECT.inventory.containers",
  loot: "EPIC_SELECT.inventory.loot",
};

function inventoryCategory(item: FoundryItem): string {
  const type = (item.type ?? "").toLowerCase();
  if (type === "weapon") return "weapon";
  // dnd5e uses "equipment" for armor/shields/gear; distinguish armor by subtype.
  if (type === "equipment") {
    const armorType = asText(record(record(item.system).type).value).toLowerCase();
    if (["light", "medium", "heavy", "natural", "shield", "bonus", "trinket"].includes(armorType)) return "equipment";
    // treat armor-like type field 'armor' too
    if (armorType === "armor") return "equipment";
    return "equipment";
  }
  if (type === "armor") return "equipment";
  if (type === "consumable") return "consumable";
  if (type === "tool") return "tool";
  if (type === "backpack" || type === "container") return "container";
  if (type === "loot" || type === "treasure") return "loot";
  return "loot";
}

function getInventory(
  actor: unknown,
  resolve?: (target: string, type: string) => string,
): { inventory: InventoryView[]; inventoryGroups: InventoryGroupView[] } {
  const items = itemList(actor).filter((item) => INVENTORY_TYPES.has((item.type ?? "").toLowerCase()));
  const toView = (item: FoundryItem): InventoryView => {
    const system = record(item.system);
    const weightRaw = system.weight;
    return {
      ...itemView(item, prettyLabel(item.type ?? "item"), resolve),
      quantity: Math.max(1, numeric(system.quantity, 1)),
      weight: firstNumeric(weightRaw, record(weightRaw).value, 0),
      equipped: Boolean(system.equipped),
    };
  };

  const inventory = items
    .map(toView)
    .sort((a, b) => Number(b.equipped) - Number(a.equipped) || a.name.localeCompare(b.name));

  const grouped = new Map<string, InventoryView[]>();
  for (const item of items) {
    const key = inventoryCategory(item);
    const bucket = grouped.get(key) ?? [];
    bucket.push(toView(item));
    grouped.set(key, bucket);
  }

  const inventoryGroups: InventoryGroupView[] = [];
  for (const key of INVENTORY_CATEGORY_ORDER) {
    const bucket = grouped.get(key);
    if (!bucket?.length) continue;
    inventoryGroups.push({
      key,
      labelKey: INVENTORY_CATEGORY_LABELS[key] ?? "EPIC_SELECT.inventory.other",
      label: "",
      items: bucket.sort((a, b) => Number(b.equipped) - Number(a.equipped) || a.name.localeCompare(b.name)),
    });
  }
  for (const [key, bucket] of grouped.entries()) {
    if ((INVENTORY_CATEGORY_ORDER as readonly string[]).includes(key) || !bucket.length) continue;
    inventoryGroups.push({
      key,
      labelKey: "EPIC_SELECT.inventory.other",
      label: prettyLabel(key),
      items: bucket.sort((a, b) => Number(b.equipped) - Number(a.equipped) || a.name.localeCompare(b.name)),
    });
  }

  return { inventory, inventoryGroups };
}

/** Detects spellcasting from items or common system spellcasting fields. */
function detectMagical(actor: unknown, cantrips: ItemView[], spells: SpellLevelView[]): boolean {
  if (cantrips.length > 0 || spells.length > 0) return true;
  const system = record(record(actor).system);
  const spellcasting = asText(record(system.attributes).spellcasting);
  if (spellcasting) return true;
  const spellData = record(system.spells);
  for (const value of Object.values(spellData)) {
    const slot = record(value);
    if (numeric(slot.max, 0) > 0 || numeric(slot.override, 0) > 0) return true;
  }
  // Detect spellcasting from class/subclass items (covers classes that are magical
  // even before spells are added).
  for (const item of itemList(actor)) {
    const type = (item.type ?? "").toLowerCase();
    if (type !== "class" && type !== "subclass") continue;
    const progression = asText(record(record(item.system).spellcasting).progression).toLowerCase();
    if (progression && progression !== "none") return true;
  }
  return false;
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
  const featureData = getFeatures(actor, resolve);
  const inventoryData = getInventory(actor, resolve);
  const isMagical = detectMagical(actor, magic.cantrips, magic.spells);

  return {
    description: toPlainText(extractDescription(system), resolve),
    summary: getSummary(actor, resolveLabel),
    character: getCharacter(actor, options, resolveLabel),
    traits: getTraits(system, resolveLabel),
    abilities: getAbilities(system, options),
    saves: getSaves(system, options),
    skills: getSkills(system, options),
    tools: getTools(actor, options),
    features: featureData.features,
    featureGroups: featureData.featureGroups,
    cantrips: magic.cantrips,
    spells: magic.spells,
    inventory: inventoryData.inventory,
    inventoryGroups: inventoryData.inventoryGroups,
    isMagical,
  };
}
