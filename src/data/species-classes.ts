/** Class discovery, icons and species→class links configured on the visual board. */
import { cleanPath } from "./config.js";
import { normalizeCreationConfig, UUID_KEY, type CreationConfig } from "./creation-config.js";
import type { SpeciesOption } from "./factions.js";

/** dnd5e 2014 and 2024 classes both use Item type `class`. */
const CLASS_TYPES = new Set(["class"]);

export interface ClassOption {
  uuid: string;
  name: string;
  pack: string;
  packTitle: string;
  /** Sanitized compendium image, used by default unless the GM sets an override. */
  img: string;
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
      classes.push({ uuid, name, pack: packName, packTitle: pack.title || packName, img: cleanPath(entry.img) });
    }
  }

  return classes.sort((a, b) => a.name.localeCompare(b.name));
}

/** GM override or, failing that, the image shipped by the manual. */
export function speciesImage(config: CreationConfig, species: SpeciesOption): string {
  return config.speciesIcons[species.uuid] || species.img;
}

/** GM override for the large creation artwork, falling back to the species image. */
export function speciesArtworkImage(config: CreationConfig, species: SpeciesOption): string {
  return config.speciesArtwork[species.uuid] || speciesImage(config, species);
}

/** Sets or clears the GM artwork override shown in the player species screen. */
export function withSpeciesArtwork(config: CreationConfig, uuid: string, path: string): CreationConfig {
  if (!UUID_KEY.test(uuid)) return config;
  const speciesArtwork = { ...config.speciesArtwork };
  const value = cleanPath(path);
  if (value) speciesArtwork[uuid] = value;
  else delete speciesArtwork[uuid];
  return normalizeCreationConfig({ ...config, speciesArtwork });
}

/** GM override or, failing that, the image shipped by the manual. */
export function classImage(config: CreationConfig, klass: ClassOption): string {
  return config.classIcons[klass.uuid] || klass.img;
}

/** Enabled classes for a species; an absent link entry means every class is allowed. */
export function allowedClassUuids(
  config: CreationConfig,
  speciesUuid: string,
  classes: readonly ClassOption[],
): string[] {
  const all = classes.map((entry) => entry.uuid);
  const explicit = config.speciesClasses[speciesUuid];
  if (explicit === undefined) return all;
  const chosen = new Set(explicit);
  return all.filter((uuid) => chosen.has(uuid));
}

/** Toggles a species→class link; the first drop restricts that species to the chosen classes. */
export function withSpeciesClassLink(
  config: CreationConfig,
  speciesUuid: string,
  classUuid: string,
): CreationConfig {
  if (!UUID_KEY.test(speciesUuid) || !UUID_KEY.test(classUuid)) return config;
  if (config.disabledClasses.includes(classUuid)) return config;
  const current = new Set(config.speciesClasses[speciesUuid] ?? []);
  if (current.has(classUuid)) current.delete(classUuid);
  else current.add(classUuid);
  return normalizeCreationConfig({
    ...config,
    speciesClasses: {
      ...config.speciesClasses,
      [speciesUuid]: [...current],
    },
  });
}

/** Restores the default "all enabled classes" for one species, or for all of them. */
export function withoutSpeciesClassLinks(config: CreationConfig, speciesUuid?: string): CreationConfig {
  if (!speciesUuid) return normalizeCreationConfig({ ...config, speciesClasses: {} });
  const speciesClasses = { ...config.speciesClasses };
  delete speciesClasses[speciesUuid];
  return normalizeCreationConfig({ ...config, speciesClasses });
}

/** Sets or clears the GM icon override for a species. */
export function withSpeciesIcon(config: CreationConfig, uuid: string, path: string): CreationConfig {
  if (!UUID_KEY.test(uuid)) return config;
  const speciesIcons = { ...config.speciesIcons };
  const value = cleanPath(path);
  if (value) speciesIcons[uuid] = value;
  else delete speciesIcons[uuid];
  return normalizeCreationConfig({ ...config, speciesIcons });
}

/** Sets or clears the GM image override for a class. */
export function withClassIcon(config: CreationConfig, uuid: string, path: string): CreationConfig {
  if (!UUID_KEY.test(uuid)) return config;
  const classIcons = { ...config.classIcons };
  const value = cleanPath(path);
  if (value) classIcons[uuid] = value;
  else delete classIcons[uuid];
  return normalizeCreationConfig({ ...config, classIcons });
}

/** Enables or disables one class for a specific species. */
export function withSpeciesClassEnabled(
  config: CreationConfig,
  speciesUuid: string,
  classUuid: string,
  enabled: boolean,
  classes: readonly ClassOption[],
): CreationConfig {
  if (!UUID_KEY.test(speciesUuid) || !UUID_KEY.test(classUuid)) return config;
  const disabled = new Set(config.disabledClasses);
  const available = classes.map((entry) => entry.uuid).filter((uuid) => !disabled.has(uuid));
  const current = new Set(config.speciesClasses[speciesUuid] ?? available);
  if (enabled) current.add(classUuid);
  else current.delete(classUuid);

  // Keep the default "all enabled" compact when every available class is allowed.
  const sameAsAll = available.length === current.size && available.every((uuid) => current.has(uuid));
  const speciesClasses = { ...config.speciesClasses };
  if (sameAsAll) delete speciesClasses[speciesUuid];
  else speciesClasses[speciesUuid] = available.filter((uuid) => current.has(uuid));

  return normalizeCreationConfig({ ...config, speciesClasses });
}

/** Enables every class for one species (or all species when no UUID is provided). */
export function withAllSpeciesClassesEnabled(config: CreationConfig, speciesUuid?: string): CreationConfig {
  if (!speciesUuid) return normalizeCreationConfig({ ...config, speciesClasses: {} });
  const speciesClasses = { ...config.speciesClasses };
  delete speciesClasses[speciesUuid];
  return normalizeCreationConfig({ ...config, speciesClasses });
}
