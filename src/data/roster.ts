import { cleanPath, type SelectionConfig } from "./config.js";
import { ROLE_MAP, type RoleFilter } from "./roles.js";

export interface ChampionView {
  id: string;
  name: string;
  img: string;
  artworkY: number;
  artworkOpacity: number;
  roleLabelKey: string;
  roleIcon: string;
}

/** Pure projection: config + world actors -> cards shown in the picker. */
export function buildChampions(
  config: SelectionConfig,
  actors: readonly FoundryActor[],
  filter: RoleFilter,
): ChampionView[] {
  const byId = new Map(actors.map((actor) => [actor.id, actor]));
  const seen = new Set<string>();
  const views: ChampionView[] = [];

  for (const entry of config.champions) {
    if (!entry.enabled || seen.has(entry.actorId)) continue;
    const actor = byId.get(entry.actorId);
    if (!actor) continue;

    seen.add(entry.actorId);
    if (filter !== "all" && entry.role !== filter) continue;

    const meta = ROLE_MAP[entry.role];
    views.push({
      id: actor.id,
      name: actor.name,
      img: cleanPath(entry.artwork) || actor.img,
      artworkY: entry.artworkY,
      artworkOpacity: entry.artworkOpacity,
      roleLabelKey: meta.labelKey,
      roleIcon: meta.icon,
    });
  }

  return views;
}

/** Actors that can still be added to the GM roster, in world order. */
export function availableActors(config: SelectionConfig, actors: readonly FoundryActor[]): FoundryActor[] {
  const used = new Set(config.champions.map((entry) => entry.actorId));
  return actors.filter((actor) => !used.has(actor.id));
}
