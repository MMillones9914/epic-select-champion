import { MODULE_ID } from "../constants.js";
import { openConfig } from "../apps/config-app.js";
import { openSelection } from "../apps/selection-app.js";

/** Appends a dedicated GM-only control set at the very end of the scene toolbar. */
export function registerSceneControls(controls: Record<string, FoundryApi.SceneControl>): void {
  if (!game.user.isGM) return;

  const lastOrder = Object.values(controls).reduce((max, control) => Math.max(max, control.order), -1);

  controls[MODULE_ID] = {
    name: MODULE_ID,
    title: "EPIC_SELECT.controls.group",
    icon: "fa-solid fa-crown",
    order: lastOrder + 1,
    visible: true,
    tools: {
      start: {
        name: "start",
        title: "EPIC_SELECT.controls.start",
        icon: "fa-solid fa-play",
        order: 0,
        button: true,
        visible: true,
        onChange: () => openSelection(),
      },
      configure: {
        name: "configure",
        title: "EPIC_SELECT.controls.configure",
        icon: "fa-solid fa-sliders",
        order: 1,
        button: true,
        visible: true,
        onChange: () => openConfig(),
      },
    },
  };
}
