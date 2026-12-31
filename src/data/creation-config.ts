/** Persisted hero-creation configuration and its normalization rules. */
import { clampBackdropOpacity, clampBackdropY } from "./backdrop.js";
import { cleanPath, cssUrl, DEFAULT_ARTWORK_OPACITY, DEFAULT_ARTWORK_Y } from "./config.js";

export const ABILITY_METHODS = ["standardArray", "pointBuy27", "roll4d6"] as const;
export type AbilityMethod = (typeof ABILITY_METHODS)[number];

export const ABILITY_ADJUSTMENTS = ["twoAndOne", "allThree"] as const;
export type AbilityAdjustment = (typeof ABILITY_ADJUSTMENTS)[number];

/** Full-screen backdrops configured for the main creation steps. */
export const CREATION_BACKDROP_KEYS = ["faction", "species", "class", "stats", "equipment"] as const;
export type CreationBackdropKey = (typeof CREATION_BACKDROP_KEYS)[number];

export interface CreationBackdrop {
  path: string;
  y: number;
  opacity: number;
}

export interface FactionDefinition {
  id: string;
  name: string;
  description: string;
  /** Sanitized path to the faction icon image. */
  logo: string;
  /** Sanitized full-screen backdrop path used when this faction is selected. */
  background: string;
}

export interface CreationConfig {
  /** Starting character level chosen by the GM (1–20). */
  startingLevel: number;
  /** Ability score generation method allowed by the GM. */
  abilityMethod: AbilityMethod;
  /** How background ability score adjustments are distributed. */
  abilityAdjustment: AbilityAdjustment;
  /** Whether the faction step is active (true whenever at least one faction exists). */
  factionsEnabled: boolean;
  /** Factions configured by the GM (0 by default). */
  factions: FactionDefinition[];
  /** Species UUID → faction id assignment, for filtering species by faction. */
  speciesFactions: Record<string, string>;
  /** When true, species explicitly marked as "no faction" remain available in the player list. */
  showUnassignedSpecies: boolean;
  /** Species UUID → allowed class UUIDs (absent means every enabled class is allowed; [] means none). */
  speciesClasses: Record<string, string[]>;
  /** Species UUID → GM-chosen icon override (falls back to the compendium image). */
  speciesIcons: Record<string, string>;
  /** Species UUID → GM-chosen large artwork shown in the creation wizard. */
  speciesArtwork: Record<string, string>;
  /** Class UUID → GM-chosen image override (falls back to the compendium image). */
  classIcons: Record<string, string>;
  /** Class UUIDs disabled by the GM, unavailable to every species. */
  disabledClasses: string[];
  /** Manual/package scopes selected by the GM (e.g. "dnd5e"). */
  manuals: string[];
  /** Compendium pack names resolved from the selected manuals (e.g. "dnd5e.classes24"). */
  sources: string[];
  /** Full-screen backdrop path, vertical framing and opacity per step. */
  backdrops: Record<CreationBackdropKey, CreationBackdrop>;
}

function defaultBackdrop(): CreationBackdrop {
  return { path: "", y: DEFAULT_ARTWORK_Y, opacity: DEFAULT_ARTWORK_OPACITY };
}

function defaultBackdrops(): Record<CreationBackdropKey, CreationBackdrop> {
  return {
    faction: defaultBackdrop(),
    species: defaultBackdrop(),
    class: defaultBackdrop(),
    stats: defaultBackdrop(),
    equipment: defaultBackdrop(),
  };
}

export const DEFAULT_CREATION_CONFIG: CreationConfig = Object.freeze({
  startingLevel: 1,
  abilityMethod: "standardArray",
  abilityAdjustment: "twoAndOne",
  factionsEnabled: false,
  factions: [],
  speciesFactions: {},
  showUnassignedSpecies: false,
  speciesClasses: {},
  speciesIcons: {},
  speciesArtwork: {},
  classIcons: {},
  disabledClasses: [],
  manuals: [],
  sources: [],
  backdrops: defaultBackdrops(),
});

/** Safe identifiers for GM-created factions. */
export const FACTION_ID = /^[A-Za-z0-9_-]{1,64}$/;
/** Sentinel used when a species is explicitly excluded from every faction. */
export const UNASSIGNED_FACTION = "none";
/** Safe keys for compendium document UUIDs stored in the assignment and class maps. */
export const UUID_KEY = /^[A-Za-z0-9._:-]{1,256}$/;
/** Foundry package scope: `dnd5e`, `my-module`, … */
export const MANUAL_SCOPE = /^[A-Za-z0-9_-]+$/;
/** Foundry compendium identifier: `scope.pack`. */
const PACK_NAME = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_.-]+$/;

/** Returns the manual/package scope that owns a compendium pack. */
export function manualScope(packName: string): string {
  return packName.split(".")[0] ?? "";
}

/** Infers selected manuals from legacy pack-based configurations. */
export function deriveManualsFromSources(sources: readonly string[]): string[] {
  const scopes = new Set<string>();
  for (const name of sources) {
    if (!PACK_NAME.test(name)) continue;
    const scope = manualScope(name);
    if (MANUAL_SCOPE.test(scope)) scopes.add(scope);
  }
  return [...scopes].sort((a, b) => a.localeCompare(b));
}

function asRecord(value: unknown): Record<string, any> {
  return value && typeof value === "object" ? (value as Record<string, any>) : {};
}

/** Localization keys and icons for the full-screen step backdrops. */
export function getCreationConfigLabelKeys(key: CreationBackdropKey): { labelKey: string; icon: string } {
  switch (key) {
    case "faction": return { labelKey: "EPIC_SELECT.configCreation.backdrop.faction", icon: "fa-solid fa-banner" };
    case "species": return { labelKey: "EPIC_SELECT.configCreation.backdrop.species", icon: "fa-solid fa-dna" };
    case "class": return { labelKey: "EPIC_SELECT.configCreation.backdrop.class", icon: "fa-solid fa-shield-halved" };
    case "stats": return { labelKey: "EPIC_SELECT.configCreation.backdrop.stats", icon: "fa-solid fa-dumbbell" };
    case "equipment": return { labelKey: "EPIC_SELECT.configCreation.backdrop.equipment", icon: "fa-solid fa-backpack" };
  }
}

/** Inline CSS for a full-screen backdrop built only from sanitized values. */
export function creationBackdropStyle(entry: CreationBackdrop): string {
  return `background-image: ${cssUrl(entry.path)}; background-position: center ${clampBackdropY(entry.y)}%; opacity: ${clampBackdropOpacity(entry.opacity)}%;`;
}

/** Per-faction backdrop using the shared vertical framing and opacity of the faction step. */
export function factionBackdropStyle(selected: FactionDefinition | null, base: CreationBackdrop): string {
  return creationBackdropStyle(selected?.background ? { ...base, path: selected.background } : base);
}

/**
 * Normalizes anything coming from a setting into the exact shape used by the UI.
 * Duplicate and malformed pack names are dropped; framing is clamped to 0–100%.
 */
export function normalizeCreationConfig(raw: unknown): CreationConfig {
  const source = asRecord(raw);
  const level = Number(source.startingLevel);
  const sources: string[] = [];
  const seen = new Set<string>();
  const manuals: string[] = [];
  const seenManuals = new Set<string>();
  const factions: FactionDefinition[] = [];
  const seenFactions = new Set<string>();

  if (Array.isArray(source.sources)) {
    for (const candidate of source.sources) {
      if (typeof candidate !== "string") continue;
      const name = candidate.trim();
      if (!PACK_NAME.test(name) || seen.has(name)) continue;
      seen.add(name);
      sources.push(name);
    }
  }

  const rawManuals = source.manuals ?? deriveManualsFromSources(sources);
  if (Array.isArray(rawManuals)) {
    for (const candidate of rawManuals) {
      if (typeof candidate !== "string") continue;
      const scope = candidate.trim();
      if (!MANUAL_SCOPE.test(scope) || seenManuals.has(scope)) continue;
      seenManuals.add(scope);
      manuals.push(scope);
    }
  }

  if (Array.isArray(source.factions)) {
    for (const candidate of source.factions) {
      const entry = asRecord(candidate);
      const id = String(entry.id ?? "").trim();
      const name = String(entry.name ?? "").trim();
      if (!FACTION_ID.test(id) || !name || seenFactions.has(id)) continue;
      seenFactions.add(id);
      factions.push({
        id,
        name,
        description: String(entry.description ?? "").trim(),
        logo: cleanPath(entry.logo),
        background: cleanPath(entry.background),
      });
    }
  }

  const speciesFactions: Record<string, string> = {};
  for (const [key, value] of Object.entries(asRecord(source.speciesFactions))) {
    const factionId = String(value ?? "").trim();
    if (!UUID_KEY.test(key) || (factionId !== UNASSIGNED_FACTION && !seenFactions.has(factionId))) continue;
    speciesFactions[key] = factionId;
  }

  const speciesClasses: Record<string, string[]> = {};
  for (const [key, value] of Object.entries(asRecord(source.speciesClasses))) {
    if (!UUID_KEY.test(key) || !Array.isArray(value)) continue;
    const classIds = new Set<string>();
    for (const candidate of value) {
      if (typeof candidate !== "string") continue;
      const uuid = candidate.trim();
      if (UUID_KEY.test(uuid)) classIds.add(uuid);
    }
    speciesClasses[key] = [...classIds].sort((a, b) => a.localeCompare(b));
  }

  const speciesIcons: Record<string, string> = {};
  for (const [key, value] of Object.entries(asRecord(source.speciesIcons))) {
    const path = cleanPath(value);
    if (UUID_KEY.test(key) && path) speciesIcons[key] = path;
  }

  const speciesArtwork: Record<string, string> = {};
  for (const [key, value] of Object.entries(asRecord(source.speciesArtwork))) {
    const path = cleanPath(value);
    if (UUID_KEY.test(key) && path) speciesArtwork[key] = path;
  }

  const classIcons: Record<string, string> = {};
  for (const [key, value] of Object.entries(asRecord(source.classIcons))) {
    const path = cleanPath(value);
    if (UUID_KEY.test(key) && path) classIcons[key] = path;
  }

  const disabledClasses = new Set<string>();
  if (Array.isArray(source.disabledClasses)) {
    for (const candidate of source.disabledClasses) {
      if (typeof candidate !== "string") continue;
      const uuid = candidate.trim();
      if (UUID_KEY.test(uuid)) disabledClasses.add(uuid);
    }
  }

  const rawBackdrops = asRecord(source.backdrops);
  const backdrops = Object.fromEntries(
    CREATION_BACKDROP_KEYS.map((key) => {
      const entry = asRecord(rawBackdrops[key]);
      return [key, {
        path: cleanPath(entry.path),
        y: clampBackdropY(Number(entry.y)),
        opacity: clampBackdropOpacity(Number(entry.opacity)),
      }];
    }),
  ) as Record<CreationBackdropKey, CreationBackdrop>;

  return {
    startingLevel: Number.isFinite(level) ? Math.min(20, Math.max(1, Math.round(level))) : 1,
    abilityMethod: (ABILITY_METHODS as readonly string[]).includes(source.abilityMethod)
      ? source.abilityMethod as AbilityMethod
      : "standardArray",
    abilityAdjustment: (ABILITY_ADJUSTMENTS as readonly string[]).includes(source.abilityAdjustment)
      ? source.abilityAdjustment as AbilityAdjustment
      : "twoAndOne",
    factionsEnabled: factions.length > 0,
    factions,
    speciesFactions,
    showUnassignedSpecies: source.showUnassignedSpecies === true,
    speciesClasses,
    speciesIcons,
    speciesArtwork,
    classIcons,
    disabledClasses: [...disabledClasses].sort((a, b) => a.localeCompare(b)),
    manuals,
    sources,
    backdrops,
  };
}
