/** Class discovery from enabled manuals and per-species class permissions. */
import { normalizeCreationConfig, UUID_KEY, type CreationConfig } from "./creation-config.js";

/** dnd5e 2014 and 2024 classes both use Item type `class`. */
const CLASS_TYPES = new Set(["class"]);

export interface ClassOption {
  uuid: string;
  name: string;
  pack: string;
  packTitle: string;
}

/** All Item entries of type class inside the packs of the chosen manuals. */
export async function getAvailableClasses(sources: readonly string[]): Promise<ClassOption[]> {
  const allowed = new Set(sources);
  const classes: ClassOption[] = [];

  for (const pack of (game.packs ? [...game.packs] : [])) {
    const packName = String(pack.metadata?.id ?? pack.collection ?? "").trim();
    if (!allowed.has(packName) || typeof pack.getIndex !== "function") continue;
    if (pack.documentName && pack.documentName !== "Item") continue;

    const index = await pack.getIndex({ fields: ["type", "img"] });
    for (const entry of index) {
      if (!CLASS_TYPES.has(String(entry.type ?? ""))) continue;
      const id = String(entry._id ?? "").trim();
      const name = String(entry.name ?? "").trim();
      if (!id || !name) continue;
      const uuid = typeof pack.getUuid === "function"
        ? pack.getUuid(id)
        : `Compendium.${packName}.Item.${id}`;
      if (!UUID_KEY.test(uuid)) continue;
      classes.push({ uuid, name, pack: packName, packTitle: pack.title || packName });
    }
  }

  return classes.sort((a, b) => a.name.localeCompare(b.name));
}

/** Class UUIDs enabled for a species; an absent exclusion entry means every class is allowed. */
export function allowedClassUuids(
  config: CreationConfig,
  speciesUuid: string,
  classes: readonly ClassOption[],
): string[] {
  const excluded = new Set(config.speciesClassExclusions[speciesUuid] ?? []);
  return classes.map((entry) => entry.uuid).filter((uuid) => !excluded.has(uuid));
}

/** Stores the allowed classes for one species as the complement over the currently available classes. */
export function withSpeciesClassChoices(
  config: CreationConfig,
  speciesUuid: string,
  allowedUuids: readonly string[],
  classes: readonly ClassOption[],
): CreationConfig {
  if (!UUID_KEY.test(speciesUuid)) return config;
  const allowed = new Set(allowedUuids);
  const exclusions = classes
    .map((entry) => entry.uuid)
    .filter((uuid) => !allowed.has(uuid))
    .sort((a, b) => a.localeCompare(b));
  const speciesClassExclusions = { ...config.speciesClassExclusions };
  if (exclusions.length) speciesClassExclusions[speciesUuid] = exclusions;
  else delete speciesClassExclusions[speciesUuid];
  return normalizeCreationConfig({ ...config, speciesClassExclusions });
}

/** Clears every restriction so all classes are enabled for all species again. */
export function withoutSpeciesClassChoices(config: CreationConfig): CreationConfig {
  return normalizeCreationConfig({ ...config, speciesClassExclusions: {} });
}
