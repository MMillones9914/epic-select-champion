import { MODULE_ID } from "./constants.js";
import { DEFAULT_CONFIG, normalizeConfig, type SelectionConfig } from "./data/config.js";

const CONFIG_KEY = "config";

/** Registers the world setting that holds the whole selection configuration. */
export function registerSettings(): void {
  game.settings.register(MODULE_ID, CONFIG_KEY, {
    name: "EPIC_SELECT.settings.config.name",
    hint: "EPIC_SELECT.settings.config.hint",
    scope: "world",
    config: false,
    type: Object,
    default: DEFAULT_CONFIG,
  });
}

export function getConfig(): SelectionConfig {
  return normalizeConfig(game.settings.get(MODULE_ID, CONFIG_KEY));
}

export async function setConfig(config: SelectionConfig): Promise<void> {
  await game.settings.set(MODULE_ID, CONFIG_KEY, normalizeConfig(config));
}
