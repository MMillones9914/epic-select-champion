/** Reads the traits of a species document from the GM's selected manuals. */
import { extractDescription, toPlainText } from "./actor-sheet.js";
import { cleanPath } from "./config.js";

export interface SpeciesTraitView {
  name: string;
  description: string;
  img: string;
}

export interface SpeciesDetailsView {
  description: string;
  traits: SpeciesTraitView[];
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
  // Embedded Collections in Foundry v14 are iterable while not being arrays.
  if (value && typeof (value as Iterable<unknown>)[Symbol.iterator] === "function") {
    return [...(value as Iterable<unknown>)].map(record);
  }
  return [];
}

function asStringList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean);
  }
  if (value && typeof value === "object") {
    return Object.entries(value as AnyRecord)
      .filter(([, selected]) => Boolean(selected))
      .map(([key]) => key);
  }
  return [];
}

function itemUuid(entry: unknown): string {
  if (typeof entry === "string") return entry.trim();
  const obj = record(entry);
  return String(obj.uuid ?? obj._id ?? "").trim();
}

/** Item UUIDs granted by advancement (dnd5e 2024/2014 species traits). */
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

function traitFromDocument(item: unknown): SpeciesTraitView | null {
  const data = record(item);
  const name = String(data.name ?? "").trim();
  if (!name) return null;
  const system = record(data.system);
  const descriptionText = toPlainText(
    asText(system.description?.value) || asText(system.description) || extractDescription(system),
  );
  return {
    name,
    description: descriptionText.length > 420 ? `${descriptionText.slice(0, 417)}…` : descriptionText,
    img: cleanPath(data.img),
  };
}

/** Builds a readable view of the species description and its embedded traits. */
export function speciesDetailsFromDocument(doc: unknown): SpeciesDetailsView {
  const data = record(doc);
  const system = record(data.system);
  const description = toPlainText(
    asText(system.description?.value) || asText(system.description) || extractDescription(system),
  );

  const traits: SpeciesTraitView[] = [];
  const seen = new Set<string>();
  for (const item of [
    ...asArray(system.traits),
    ...asArray(system.features),
    ...asArray(data.items),
  ]) {
    const trait = traitFromDocument(item);
    if (!trait || seen.has(trait.name)) continue;
    seen.add(trait.name);
    traits.push(trait);
  }

  // dnd5e 2024 stores traits as a plain list of names or objects on the race.
  for (const name of asStringList(system.traits)) {
    if (seen.has(name)) continue;
    seen.add(name);
    traits.push({ name, description: "", img: "" });
  }

  return { description, traits };
}

/** Fetches a species document by UUID; returns an empty view when unavailable. */
export async function loadSpeciesDetails(uuid: string): Promise<SpeciesDetailsView> {
  if (!uuid) return { description: "", traits: [] };
  try {
    const doc = await foundry.utils.fromUuid(uuid);
    if (!doc) return { description: "", traits: [] };
    const details = speciesDetailsFromDocument(doc);
    const granted = grantedTraitUuids(doc);
    if (granted.length === 0) return details;

    const seen = new Set(details.traits.map((entry) => entry.name));
    const fetched = await Promise.all(granted.map(async (ref) => {
      try {
        return await foundry.utils.fromUuid(ref);
      } catch {
        return null;
      }
    }));
    for (const item of fetched) {
      const trait = traitFromDocument(item);
      if (!trait || seen.has(trait.name)) continue;
      seen.add(trait.name);
      details.traits.push(trait);
    }
    return details;
  } catch {
    return { description: "", traits: [] };
  }
}

