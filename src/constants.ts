/** Package identifiers and shared resource paths. */
export const MODULE_ID = "epic-select-champion";
export const MODULE_TITLE = "Epic Select Champion";

/** Templates are loaded once at `init` and referenced by `PARTS.template` or as partials. */
export const TEMPLATES = {
  config: `modules/${MODULE_ID}/templates/config.hbs`,
  configSelection: `modules/${MODULE_ID}/templates/config-selection.hbs`,
  configCreation: `modules/${MODULE_ID}/templates/config-creation.hbs`,
  manualPicker: `modules/${MODULE_ID}/templates/manual-picker.hbs`,
  factionConfig: `modules/${MODULE_ID}/templates/faction-config.hbs`,
  speciesClassConfig: `modules/${MODULE_ID}/templates/species-class-config.hbs`,
  selection: `modules/${MODULE_ID}/templates/selection.hbs`,
  creation: `modules/${MODULE_ID}/templates/creation.hbs`,
  identity: `modules/${MODULE_ID}/templates/tabs/identity.hbs`,
  stats: `modules/${MODULE_ID}/templates/tabs/stats.hbs`,
  features: `modules/${MODULE_ID}/templates/tabs/features.hbs`,
  spells: `modules/${MODULE_ID}/templates/tabs/spells.hbs`,
  inventory: `modules/${MODULE_ID}/templates/tabs/inventory.hbs`,
} as const;

export const ASSETS = {
  background: `modules/${MODULE_ID}/assets/background.svg`,
  customCharacter: `modules/${MODULE_ID}/assets/custom-character.svg`,
} as const;
