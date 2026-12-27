/** Persisted configuration model and its normalization rules. */

export const ROLE_IDS = ["tank", "melee", "ranged", "healer", "unassigned"] as const;
export type RoleId = (typeof ROLE_IDS)[number];

/** Default vertical framing of a champion's backdrop (percentage). */
export const DEFAULT_ARTWORK_Y = 25;
/** Default opacity of a champion's backdrop (percentage). */
export const DEFAULT_ARTWORK_OPACITY = 100;

export interface ChampionEntry {
  actorId: string;
  role: RoleId;
  /** Optional artwork override. Empty means "use actor.img". */
  artwork: string;
  /** Per-champion vertical framing of the backdrop, 0–100%. */
  artworkY: number;
  /** Per-champion opacity of the backdrop artwork, 0–100%. */
  artworkOpacity: number;
  enabled: boolean;
}

export interface SelectionConfig {
  background: string;
  champions: ChampionEntry[];
}

export const DEFAULT_CONFIG: SelectionConfig = Object.freeze({
  background: "",
  champions: [],
});

/** Blocks characters that could break a quoted CSS `url()` or an HTML attribute. */
const UNSAFE_PATH = /[<>"'()\\{}\r\n;]/;

/** Returns a trimmed path, or an empty string when it contains unsafe characters. */
export function cleanPath(value: unknown): string {
  if (typeof value !== "string") return "";
  const path = value.trim();
  return path && !UNSAFE_PATH.test(path) ? path : "";
}

/** Builds a CSS url() value using single quotes so it can live in a double-quoted HTML attribute. */
export function cssUrl(value: string): string {
  const path = cleanPath(value);
  return path ? `url('${path}')` : "none";
}

export function isRoleId(value: unknown): value is RoleId {
  return typeof value === "string" && (ROLE_IDS as readonly string[]).includes(value);
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

/**
 * Normalizes anything coming from a setting into the exact shape used by the UI.
 * Duplicate and empty actor IDs are dropped; ordering is preserved.
 */
export function normalizeConfig(raw: unknown): SelectionConfig {
  const source = asRecord(raw);
  const champions: ChampionEntry[] = [];
  const seen = new Set<string>();

  if (Array.isArray(source.champions)) {
    for (const candidate of source.champions) {
      const entry = asRecord(candidate);
      const actorId = typeof entry.actorId === "string" ? entry.actorId.trim() : "";
      if (!actorId || seen.has(actorId)) continue;
      seen.add(actorId);

      const y = Number(entry.artworkY);
      const opacity = entry.artworkOpacity === undefined ? DEFAULT_ARTWORK_OPACITY : Number(entry.artworkOpacity);
      champions.push({
        actorId,
        role: isRoleId(entry.role) ? entry.role : "unassigned",
        artwork: cleanPath(entry.artwork),
        artworkY: Number.isFinite(y) ? Math.min(100, Math.max(0, Math.round(y))) : DEFAULT_ARTWORK_Y,
        artworkOpacity: Number.isFinite(opacity) ? Math.min(100, Math.max(0, Math.round(opacity))) : DEFAULT_ARTWORK_OPACITY,
        enabled: entry.enabled !== false,
      });
    }
  }

  return { background: cleanPath(source.background), champions };
}

export function addChampion(config: SelectionConfig, actorId: string): SelectionConfig {
  const id = typeof actorId === "string" ? actorId.trim() : "";
  if (!id || config.champions.some((entry) => entry.actorId === id)) return config;
  return normalizeConfig({
    ...config,
    champions: [
      ...config.champions,
      {
        actorId: id,
        role: "unassigned",
        artwork: "",
        artworkY: DEFAULT_ARTWORK_Y,
        artworkOpacity: DEFAULT_ARTWORK_OPACITY,
        enabled: true,
      },
    ],
  });
}

export function removeChampion(config: SelectionConfig, index: number): SelectionConfig {
  if (!Number.isInteger(index) || index < 0 || index >= config.champions.length) return config;
  return normalizeConfig({
    ...config,
    champions: config.champions.filter((_, position) => position !== index),
  });
}
