/** Reads the traits of a species document from the GM's selected manuals. */
import { extractDescription, FOUNDRY_REF_PATTERN, toPlainText } from "./actor-sheet.js";
import { cleanPath } from "./config.js";

export interface SpeciesTraitView {
  name: string;
  description: string;
  img: string;
}

export interface SpeciesFactsView {
  size: string;
  speed: string;
  senses: string;
  type: string;
}

export interface SpeciesDetailsView {
  description: string;
  traits: SpeciesTraitView[];
  facts: SpeciesFactsView;
}

type AnyRecord = Record<string, any>;

function record(value: unknown): AnyRecord {
  return value && typeof value === "object" ? (value as AnyRecord) : {};
}

function asText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (value && typeof value === "object") {
    const obj = value as AnyRecord;
    if (typeof obj.value === "string") return obj.value.trim();
  }
  return "";
}

function asArray(value: unknown): AnyRecord[] {
  if (Array.isArray(value)) return value.map(record);
  if (value && typeof (value as Iterable<unknown>)[Symbol.iterator] === "function") {
    return [...(value as Iterable<unknown>)].map(record);
  }
  return [];
}

function asStringList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === "string").map((item) => item.trim()).filter(Boolean);
  }
  if (value && typeof value === "object") {
    return Object.entries(value as AnyRecord).filter(([, selected]) => Boolean(selected)).map(([key]) => key);
  }
  return [];
}

function itemUuid(entry: unknown): string {
  if (typeof entry === "string") return entry.trim();
  const obj = record(entry);
  return String(obj.uuid ?? obj._id ?? "").trim();
}

function normRef(target: string): string {
  const value = target.trim();
  return value.startsWith("Compendium.") ? value : `Compendium.${value}`;
}

function collectRefs(texts: readonly string[]): string[] {
  const refs = new Set<string>();
  for (const text of texts) {
    for (const match of text.matchAll(FOUNDRY_REF_PATTERN)) {
      const type = String(match[1] ?? "");
      const target = String(match[2] ?? "").trim();
      if (!target) continue;
      refs.add(target);
      if (type === "Compendium" && !target.startsWith("Compendium.")) refs.add(normRef(target));
    }
  }
  return [...refs];
}

async function resolveRefs(texts: readonly string[]): Promise<(target: string) => string> {
  const refs = collectRefs(texts);
  const docs = new Map<string, string>();
  await Promise.all(refs.map(async (ref) => {
    try {
      const doc = await foundry.utils.fromUuid(ref);
      const name = String(record(doc).name ?? "").trim();
      if (name) {
        docs.set(ref, name);
        docs.set(normRef(ref), name);
      }
    } catch {
      // ignore missing refs
    }
  }));
  return (target: string) => docs.get(target.trim()) ?? docs.get(normRef(target)) ?? "";
}

function pretty(value: string): string {
  return value.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim().replace(/\b\w/g, (l) => l.toUpperCase());
}

function factSize(system: AnyRecord): string {
  const size = asText(system.size) || asText(record(system.traits).size);
  return size ? pretty(size) : "";
}

function factSpeed(system: AnyRecord): string {
  const movement = record(record(system.attributes).movement);
  const units = asText(movement.units) || asText(movement.unit) || "ft";
  const parts: string[] = [];
  for (const [key, raw] of Object.entries(movement)) {
    const n = Number(raw);
    if (!Number.isFinite(n) || n <= 0 || key === "units" || key === "hover") continue;
    const label = key === "walk" ? "" : `${pretty(key)} `;
    parts.push(`${label}${n} ${units}`.trim());
  }
  const sensesSpeed = record(movement.speeds);
  for (const [key, raw] of Object.entries(sensesSpeed)) {
    const n = Number(raw);
    if (!Number.isFinite(n) || n <= 0) continue;
    const label = key === "walk" ? "" : `${pretty(key)} `;
    parts.push(`${label}${n} ${units}`.trim());
  }
  return [...new Set(parts)].join(", ");
}

function factSenses(system: AnyRecord): string {
  const senses = record(record(system.attributes).senses);
  const units = asText(senses.units) || "ft";
  const parts: string[] = [];
  for (const [key, raw] of Object.entries(senses)) {
    const n = Number(raw);
    if (!Number.isFinite(n) || n <= 0 || key === "units" || key === "special") continue;
    parts.push(`${pretty(key)} ${n} ${units}`);
  }
  const special = asText(senses.special);
  if (special) parts.push(special);
  return [...new Set(parts)].join(", ");
}

function factType(system: AnyRecord): string {
  const details = record(system.details);
  const type = record(details.type);
  return asText(type.value) || asText(type.subtype) || asText(details.type) || asText(details.race) || "";
}

export function grantedTraitUuids(doc: unknown): string[] {
  const data = record(doc);
  const system = record(data.system);
  const uuids: string[] = [];
  const seen = new Set<string>();
  for (const adv of asArray(system.advancement)) {
    const type = String(adv.type ?? "").trim();
    if (type && type !== "ItemGrant" && type !== "ItemChoice") continue;
    const config = record(adv.configuration);
    for (const item of [...asArray(config.items), ...asArray(adv.items)]) {
      const uuid = itemUuid(item);
      if (!uuid || seen.has(uuid)) continue;
      seen.add(uuid);
      uuids.push(uuid);
    }
  }
  return uuids;
}

function traitFromDocument(item: unknown, resolve: (target: string) => string): SpeciesTraitView | null {
  const data = record(item);
  const name = String(data.name ?? "").trim();
  if (!name) return null;
  const system = record(data.system);
  const raw = asText(system.description?.value) || asText(system.description) || extractDescription(system);
  const descriptionText = toPlainText(raw, resolve).replace(/\s+/g, " ").trim();
  return {
    name,
    description: descriptionText.length > 600 ? `${descriptionText.slice(0, 597)}…` : descriptionText,
    img: cleanPath(data.img),
  };
}

/** Builds a readable view of the species description and its embedded traits. */
export function speciesDetailsFromDocument(
  doc: unknown,
  resolve: (target: string) => string = () => "",
): SpeciesDetailsView {
  const data = record(doc);
  const system = record(data.system);
  const rawDescription = asText(system.description?.value) || asText(system.description) || extractDescription(system);
  const description = toPlainText(rawDescription, resolve).trim();

  const traits: SpeciesTraitView[] = [];
  const seen = new Set<string>();
  for (const item of [...asArray(system.traits), ...asArray(system.features), ...asArray(data.items)]) {
    const trait = traitFromDocument(item, resolve);
    if (!trait || seen.has(trait.name)) continue;
    seen.add(trait.name);
    traits.push(trait);
  }
  for (const name of asStringList(system.traits)) {
    if (seen.has(name)) continue;
    seen.add(name);
    traits.push({ name, description: "", img: "" });
  }

  return {
    description,
    traits,
    facts: {
      size: factSize(system),
      speed: factSpeed(system),
      senses: factSenses(system),
      type: pretty(factType(system)),
    },
  };
}

export async function loadSpeciesDetails(uuid: string): Promise<SpeciesDetailsView> {
  if (!uuid) return { description: "", traits: [], facts: { size: "", speed: "", senses: "", type: "" } };
  try {
    const doc = await foundry.utils.fromUuid(uuid);
    if (!doc) return { description: "", traits: [], facts: { size: "", speed: "", senses: "", type: "" } };

    const granted = grantedTraitUuids(doc);
    const fetched = await Promise.all(granted.map(async (ref) => {
      try { return await foundry.utils.fromUuid(ref); } catch { return null; }
    }));

    const texts: string[] = [];
    const system = record(record(doc).system);
    texts.push(asText(system.description?.value) || asText(system.description) || extractDescription(system));
    for (const item of [...asArray(system.traits), ...asArray(system.features), ...asArray(record(doc).items), ...fetched.filter(Boolean)]) {
      const sys = record(record(item).system);
      texts.push(asText(sys.description?.value) || asText(sys.description) || extractDescription(sys));
    }
    const resolve = await resolveRefs(texts);
    const details = speciesDetailsFromDocument(doc, resolve);

    const seen = new Set(details.traits.map((entry) => entry.name));
    for (const item of fetched) {
      const trait = traitFromDocument(item, resolve);
      if (!trait || seen.has(trait.name)) continue;
      seen.add(trait.name);
      details.traits.push(trait);
    }
    // Prefer actual item names from granted docs when we only had plain labels.
    for (const item of fetched) {
      const trait = traitFromDocument(item, resolve);
      if (!trait) continue;
      const idx = details.traits.findIndex((t) => t.name === trait.name);
      if (idx >= 0 && !details.traits[idx].description && trait.description) details.traits[idx] = trait;
    }
    return details;
  } catch {
    return { description: "", traits: [], facts: { size: "", speed: "", senses: "", type: "" } };
  }
}


