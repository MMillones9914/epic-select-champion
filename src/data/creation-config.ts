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

export interface CreationConfig {
  /** Starting character level chosen by the GM (1–20). */
  startingLevel: number;
  /** Ability score generation method allowed by the GM. */
  abilityMethod: AbilityMethod;
  /** How background ability score adjustments are distributed. */
  abilityAdjustment: AbilityAdjustment;
  /** Whether the GM enabled factions as the first creation step. */
  factionsEnabled: boolean;
  /** Compendium pack names authorized as content sources (e.g. "dnd5e.classes24"). */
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
  sources: [],
  backdrops: defaultBackdrops(),
});

/** Foundry compendium identifier: `scope.pack`. */
const PACK_NAME = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_.-]+$/;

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

/**
 * Normalizes anything coming from a setting into the exact shape used by the UI.
 * Duplicate and malformed pack names are dropped; framing is clamped to 0–100%.
 */
export function normalizeCreationConfig(raw: unknown): CreationConfig {
  const source = asRecord(raw);
  const level = Number(source.startingLevel);
  const sources: string[] = [];
  const seen = new Set<string>();

  if (Array.isArray(source.sources)) {
    for (const candidate of source.sources) {
      if (typeof candidate !== "string") continue;
      const name = candidate.trim();
      if (!PACK_NAME.test(name) || seen.has(name)) continue;
      seen.add(name);
      sources.push(name);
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
    factionsEnabled: source.factionsEnabled === true,
    sources,
    backdrops,
  };
}
