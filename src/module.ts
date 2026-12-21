import { MODULE_ID, TEMPLATES } from "./constants.js";
import { registerSceneControls } from "./hooks/scene-controls.js";
import { openConfig, SelectionConfigApp } from "./apps/config-app.js";
import { closeSelection, openSelection, SelectionApp } from "./apps/selection-app.js";
import { registerSettings } from "./settings.js";

Hooks.once("init", () => {
  registerSettings();

  game.settings.registerMenu(MODULE_ID, "configMenu", {
    name: "EPIC_SELECT.settings.menu.name",
    label: "EPIC_SELECT.settings.menu.label",
    hint: "EPIC_SELECT.settings.menu.hint",
    icon: "fa-solid fa-crown",
    type: SelectionConfigApp,
    restricted: true,
  });

  // Scene controls must be registered during `init`; the hook fires later.
  Hooks.on("getSceneControlButtons", registerSceneControls);

  void foundry.applications.handlebars
    .loadTemplates(Object.values(TEMPLATES))
    .catch((error: unknown) => console.error(`${MODULE_ID} | Template load failed`, error));
});

Hooks.once("ready", () => {
  const api = { openSelection, closeSelection, openConfig, SelectionApp, SelectionConfigApp };
  const module = game.modules.get(MODULE_ID);
  if (module) module.api = api;
  Hooks.callAll(`${MODULE_ID}.ready`, api);
});
