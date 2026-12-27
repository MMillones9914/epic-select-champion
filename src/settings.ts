import { MODULE_ID } from "./constants.js";
import { DEFAULT_CONFIG, normalizeConfig, type SelectionConfig } from "./data/config.js";
import { DEFAULT_CREATION_CONFIG, normalizeCreationConfig, type CreationConfig } from "./data/creation-config.js";

const CONFIG_KEY = "config";
const CREATION_CONFIG_KEY = "creationConfig";

/** Registers the world settings for selection and hero creation. */
export function registerSettings(): void {
  game.settings.register(MODULE_ID, CONFIG_KEY, {
    name: "EPIC_SELECT.settings.config.name",
    hint: "EPIC_SELECT.settings.config.hint",
    scope: "world",
    config: false,
    type: Object,
    default: DEFAULT_CONFIG,
  });

  game.settings.register(MODULE_ID, CREATION_CONFIG_KEY, {
    name: "EPIC_SELECT.settings.creationConfig.name",
    hint: "EPIC_SELECT.settings.creationConfig.hint",
    scope: "world",
    config: false,
    type: Object,
    default: DEFAULT_CREATION_CONFIG,
  });
}

export function getConfig(): SelectionConfig {
  return normalizeConfig(game.settings.get(MODULE_ID, CONFIG_KEY));
}

export async function setConfig(config: SelectionConfig): Promise<void> {
  await game.settings.set(MODULE_ID, CONFIG_KEY, normalizeConfig(config));
}

export function getCreationConfig(): CreationConfig {
  return normalizeCreationConfig(game.settings.get(MODULE_ID, CREATION_CONFIG_KEY));
}

export async function setCreationConfig(config: CreationConfig): Promise<void> {
  await game.settings.set(MODULE_ID, CREATION_CONFIG_KEY, normalizeCreationConfig(config));
}
