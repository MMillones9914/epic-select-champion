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
    const name = String(item.name ?? "").trim();
    if (!name || seen.has(name)) continue;
    const descriptionText = toPlainText(
      asText(item.system?.description?.value) || asText(item.system?.description),
    );
    seen.add(name);
    traits.push({
      name,
      description: descriptionText.length > 420 ? `${descriptionText.slice(0, 417)}…` : descriptionText,
      img: cleanPath(item.img),
    });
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
    return doc ? speciesDetailsFromDocument(doc) : { description: "", traits: [] };
  } catch {
    return { description: "", traits: [] };
  }
}
