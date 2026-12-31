/** Faction definitions and species discovery from the GM's selected manuals. */
import { cleanPath } from "./config.js";
import {
  FACTION_ID,
  normalizeCreationConfig,
  UNASSIGNED_FACTION,
  type CreationConfig,
  type FactionDefinition,
} from "./creation-config.js";

/** dnd5e uses `race` for both legacy races and 2024 species; other modules may use `species`. */
const SPECIES_TYPES = new Set(["race", "species"]);

export interface SpeciesOption {
  uuid: string;
  name: string;
  pack: string;
  packTitle: string;
  /** Sanitized compendium image, used by default unless the GM sets an override. */
  img: string;
}

/** Generates a short, safe, unique faction id. */
export function newFactionId(): string {
  return `fac-${Math.random().toString(36).slice(2, 10)}`;
}

/** All Item entries of type race/species inside the packs of the chosen manuals. */
export async function getAvailableSpecies(sources: readonly string[]): Promise<SpeciesOption[]> {
  const allowed = new Set(sources);
  const species: SpeciesOption[] = [];

  for (const pack of (game.packs ? [...game.packs] : [])) {
    const packName = String(pack.metadata?.id ?? pack.collection ?? "").trim();
    if (!allowed.has(packName) || typeof pack.getIndex !== "function") continue;
    if (pack.documentName && pack.documentName !== "Item") continue;

    const index = await pack.getIndex({ fields: ["type", "img"] });
    for (const entry of index) {
      if (!SPECIES_TYPES.has(String(entry.type ?? ""))) continue;
      const id = String(entry._id ?? "").trim();
      const name = String(entry.name ?? "").trim();
      if (!id || !name) continue;
      const uuid = typeof pack.getUuid === "function"
        ? pack.getUuid(id)
        : `Compendium.${packName}.Item.${id}`;
      species.push({ uuid, name, pack: packName, packTitle: pack.title || packName, img: cleanPath(entry.img) });
    }
  }

  return species.sort((a, b) => a.name.localeCompare(b.name));
}

/** Appends a new faction and returns a normalized copy of the configuration. */
export function withFaction(config: CreationConfig, faction: FactionDefinition): CreationConfig {
  return normalizeCreationConfig({ ...config, factions: [...config.factions, faction] });
}

/** Removes a faction and its species assignments. */
export function withoutFaction(config: CreationConfig, id: string): CreationConfig {
  const speciesFactions = Object.fromEntries(
    Object.entries(config.speciesFactions).filter(([, factionId]) => factionId !== id),
  );
  return normalizeCreationConfig({
    ...config,
    factions: config.factions.filter((entry) => entry.id !== id),
    speciesFactions,
  });
}

/** Assigns a species UUID to a faction id (`UNASSIGNED_FACTION` excludes it). */
export function withSpeciesAssignment(config: CreationConfig, uuid: string, factionId: string): CreationConfig {
  return normalizeCreationConfig({
    ...config,
    speciesFactions: {
      ...config.speciesFactions,
      [uuid]: factionId,
    },
  });
}

/** Returns the effective faction for a species: explicit choice or the first faction by default. */
export function effectiveSpeciesFaction(config: CreationConfig, uuid: string): string {
  if (Object.prototype.hasOwnProperty.call(config.speciesFactions, uuid)) {
    const assigned = config.speciesFactions[uuid];
    if (assigned === UNASSIGNED_FACTION) return "";
    return FACTION_ID.test(assigned) ? assigned : "";
  }
  return config.factions[0]?.id ?? "";
}

/** Species offered to players, honoring faction assignments and the unassigned-species toggle. */
export function playerSpecies(
  config: CreationConfig,
  species: readonly SpeciesOption[],
  factionId = "",
): SpeciesOption[] {
  if (!config.factionsEnabled) return [...species];
  if (factionId) {
    return species.filter((entry) => effectiveSpeciesFaction(config, entry.uuid) === factionId);
  }
  return species.filter((entry) => {
    const faction = effectiveSpeciesFaction(config, entry.uuid);
    return Boolean(faction) || config.showUnassignedSpecies;
  });
}
