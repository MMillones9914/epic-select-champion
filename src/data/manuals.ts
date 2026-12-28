/** Manual-level content sources: one entry per installed package, all its compendiums included. */
import { MANUAL_SCOPE, manualScope } from "./creation-config.js";

export interface ManualOption {
  id: string;
  title: string;
  selected: boolean;
}

interface InstalledPack {
  name: string;
  scope: string;
}

/** Every compendium pack currently available to this world. */
function installedPacks(): InstalledPack[] {
  return (game.packs ? [...game.packs] : [])
    .map((pack) => {
      const name = String(pack.metadata?.id ?? pack.collection ?? "").trim();
      return { name, scope: manualScope(name) };
    })
    .filter((entry) => MANUAL_SCOPE.test(entry.scope) && entry.name.includes("."));
}

/** Human-readable name of the package that owns a manual. */
export function manualTitle(scope: string): string {
  const system = game.system;
  if (system?.id === scope && typeof system.title === "string" && system.title.trim()) {
    return system.title.trim();
  }
  const mod = game.modules.get(scope);
  if (mod && typeof mod.title === "string" && mod.title.trim()) return mod.title.trim();
  return scope;
}

/** Lists installed manuals once each by their main package name. */
export function getInstalledManuals(selected: readonly string[] = []): ManualOption[] {
  const chosen = new Set(selected);
  const scopes = new Set(installedPacks().map((entry) => entry.scope));
  return [...scopes]
    .map((id) => ({ id, title: manualTitle(id), selected: chosen.has(id) }))
    .sort((a, b) => a.title.localeCompare(b.title));
}

/** Resolves every compendium owned by the chosen manuals; no manual segmentation. */
export function resolveManualSources(manuals: readonly string[]): string[] {
  const chosen = new Set(manuals);
  const sources = new Set<string>();
  for (const pack of installedPacks()) {
    if (chosen.has(pack.scope)) sources.add(pack.name);
  }
  return [...sources].sort((a, b) => a.localeCompare(b));
}
