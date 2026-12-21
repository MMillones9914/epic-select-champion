/** Package identifiers and shared resource paths. */
export const MODULE_ID = "epic-select-champion";
export const MODULE_TITLE = "Epic Select Champion";

/** Templates are loaded once at `init` and referenced by `PARTS.template`. */
export const TEMPLATES = {
  config: `modules/${MODULE_ID}/templates/config.hbs`,
  selection: `modules/${MODULE_ID}/templates/selection.hbs`,
} as const;

export const ASSETS = {
  background: `modules/${MODULE_ID}/assets/background.svg`,
  customCharacter: `modules/${MODULE_ID}/assets/custom-character.svg`,
} as const;
