const MODULE_ID = "epic-select-champion";
const TEMPLATES = {
  config: `modules/${MODULE_ID}/templates/config.hbs`,
  selection: `modules/${MODULE_ID}/templates/selection.hbs`
};
const ASSETS = {
  background: `modules/${MODULE_ID}/assets/background.svg`,
  customCharacter: `modules/${MODULE_ID}/assets/custom-character.svg`
};
const ROLE_IDS = ["tank", "melee", "ranged", "healer", "unassigned"];
const DEFAULT_CONFIG = Object.freeze({
  background: "",
  champions: []
});
const UNSAFE_PATH = /[<>"'()\\{}\r\n;]/;
function cleanPath(value) {
  if (typeof value !== "string") return "";
  const path = value.trim();
  return path && !UNSAFE_PATH.test(path) ? path : "";
}
function cssUrl(value) {
  const path = cleanPath(value);
  return path ? `url('${path}')` : "none";
}
function isRoleId(value) {
  return typeof value === "string" && ROLE_IDS.includes(value);
}
function asRecord(value) {
  return value && typeof value === "object" ? value : {};
}
function normalizeConfig(raw) {
  const source = asRecord(raw);
  const champions = [];
  const seen = /* @__PURE__ */ new Set();
  if (Array.isArray(source.champions)) {
    for (const candidate of source.champions) {
      const entry = asRecord(candidate);
      const actorId = typeof entry.actorId === "string" ? entry.actorId.trim() : "";
      if (!actorId || seen.has(actorId)) continue;
      seen.add(actorId);
      champions.push({
        actorId,
        role: isRoleId(entry.role) ? entry.role : "unassigned",
        artwork: cleanPath(entry.artwork),
        enabled: entry.enabled !== false
      });
    }
  }
  return { background: cleanPath(source.background), champions };
}
function addChampion(config, actorId) {
  const id = typeof actorId === "string" ? actorId.trim() : "";
  if (!id || config.champions.some((entry) => entry.actorId === id)) return config;
  return normalizeConfig({
    ...config,
    champions: [...config.champions, { actorId: id, role: "unassigned", artwork: "", enabled: true }]
  });
}
function removeChampion(config, index) {
  if (!Number.isInteger(index) || index < 0 || index >= config.champions.length) return config;
  return normalizeConfig({
    ...config,
    champions: config.champions.filter((_, position) => position !== index)
  });
}
const ROLES = [
  { id: "tank", labelKey: "EPIC_SELECT.roles.tank", icon: "fa-solid fa-shield-halved" },
  { id: "melee", labelKey: "EPIC_SELECT.roles.melee", icon: "fa-solid fa-sword" },
  { id: "ranged", labelKey: "EPIC_SELECT.roles.ranged", icon: "fa-solid fa-bow-arrow" },
  { id: "healer", labelKey: "EPIC_SELECT.roles.healer", icon: "fa-solid fa-cross" },
  { id: "unassigned", labelKey: "EPIC_SELECT.roles.unassigned", icon: "fa-solid fa-circle-question" }
];
const ROLE_MAP = Object.fromEntries(
  ROLES.map((role) => [role.id, role])
);
const FILTERS = [
  { id: "all", labelKey: "EPIC_SELECT.roles.all", icon: "fa-solid fa-layer-group" },
  ...ROLES.filter((role) => role.id !== "unassigned")
];
function buildChampions(config, actors, filter) {
  const byId = new Map(actors.map((actor) => [actor.id, actor]));
  const seen = /* @__PURE__ */ new Set();
  const views = [];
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
      roleLabelKey: meta.labelKey,
      roleIcon: meta.icon
    });
  }
  return views;
}
function availableActors(config, actors) {
  const used = new Set(config.champions.map((entry) => entry.actorId));
  return actors.filter((actor) => !used.has(actor.id));
}
const CONFIG_KEY = "config";
function registerSettings() {
  game.settings.register(MODULE_ID, CONFIG_KEY, {
    name: "EPIC_SELECT.settings.config.name",
    hint: "EPIC_SELECT.settings.config.hint",
    scope: "world",
    config: false,
    type: Object,
    default: DEFAULT_CONFIG
  });
}
function getConfig() {
  return normalizeConfig(game.settings.get(MODULE_ID, CONFIG_KEY));
}
async function setConfig(config) {
  await game.settings.set(MODULE_ID, CONFIG_KEY, normalizeConfig(config));
}
function t(key, data) {
  const localized = game.i18n.localize(key);
  if (!data) return localized;
  return localized.replace(
    /\{(\w+)\}/g,
    (match, token) => Object.prototype.hasOwnProperty.call(data, token) ? String(data[token]) : match
  );
}
const BaseApp$1 = foundry.applications.api.HandlebarsApplicationMixin(foundry.applications.api.ApplicationV2);
class SelectionConfigApp extends BaseApp$1 {
  static DEFAULT_OPTIONS = {
    id: `${MODULE_ID}-config`,
    classes: ["epic-select", "epic-select-config"],
    tag: "div",
    window: {
      title: "EPIC_SELECT.config.title",
      icon: "fa-solid fa-crown",
      resizable: true
    },
    position: { width: 760, height: 640 }
  };
  static PARTS = {
    main: { template: TEMPLATES.config, scrollable: [".esc-config__body"] }
  };
  /** Unsaved edits live here so add/remove never discards form changes. */
  draft = getConfig();
  _canRender() {
    if (!game.user.isGM) throw new Error(t("EPIC_SELECT.errors.gmOnly"));
  }
  async _prepareContext() {
    const actors = [...game.actors];
    const rows = this.draft.champions.map((entry, index) => {
      const actor = actors.find((candidate) => candidate.id === entry.actorId);
      return {
        ...entry,
        index,
        name: actor?.name ?? t("EPIC_SELECT.config.missingActor", { id: entry.actorId }),
        missing: !actor
      };
    });
    return {
      background: this.draft.background,
      rows,
      actors,
      roles: ROLES,
      hasRows: rows.length > 0,
      hasActors: actors.length > 0
    };
  }
  async _onClickAction(_event, target) {
    switch (target.dataset.action) {
      case "add": {
        const draft = this.#readForm();
        const nextId = availableActors(draft, [...game.actors])[0]?.id ?? "";
        this.draft = addChampion(draft, nextId);
        await this.render();
        return;
      }
      case "remove": {
        const index = Number(target.closest("[data-index]")?.dataset.index);
        this.draft = removeChampion(this.#readForm(), index);
        await this.render();
        return;
      }
      case "pickImage": {
        const input = this.#form()?.elements.namedItem("background");
        new foundry.applications.apps.FilePicker({
          type: "image",
          callback: (path) => {
            const value = cleanPath(path);
            if (!value || !input) return;
            input.value = value;
            this.draft = { ...this.draft, background: value };
          }
        }).render(true);
        return;
      }
      case "save": {
        await setConfig(this.#readForm());
        ui.notifications.info(t("EPIC_SELECT.config.saved"));
        await this.close();
        return;
      }
      case "cancel": {
        await this.close();
      }
    }
  }
  /** Reads the current DOM state into the normalized config shape. */
  #readForm() {
    const form = this.#form();
    if (!form) return normalizeConfig(this.draft);
    const data = new FormData(form);
    const value = (key) => data.get(key) ?? "";
    const champions = this.draft.champions.map((_, index) => ({
      actorId: String(value(`champions.${index}.actorId`)).trim(),
      role: value(`champions.${index}.role`),
      artwork: value(`champions.${index}.artwork`),
      enabled: data.has(`champions.${index}.enabled`)
    }));
    return normalizeConfig({ background: value("background"), champions });
  }
  #form() {
    return this.element?.querySelector("form") ?? null;
  }
}
let app = null;
async function openConfig() {
  if (!game.user.isGM) {
    ui.notifications.warn(t("EPIC_SELECT.errors.gmOnly"));
    return;
  }
  app ??= new SelectionConfigApp();
  await app.render({ force: true });
}
const BaseApp = foundry.applications.api.HandlebarsApplicationMixin(foundry.applications.api.ApplicationV2);
class SelectionApp extends BaseApp {
  static DEFAULT_OPTIONS = {
    id: `${MODULE_ID}-selection`,
    classes: ["epic-select", "epic-select-selection"],
    tag: "div",
    window: { frame: false, positioned: false, minimizable: false, resizable: false },
    position: { width: "100%", height: "100%" }
  };
  static PARTS = {
    main: { template: TEMPLATES.selection, scrollable: [".esc-selection__roster"] }
  };
  #filter = "all";
  #selectedId = null;
  #onKeyDown = (event) => {
    if (event.key === "Escape") void this.close();
  };
  _canRender() {
    if (!game.user.isGM) throw new Error(t("EPIC_SELECT.errors.gmOnly"));
  }
  /** Insert at body level so the zen-mode CSS can safely hide the normal Foundry UI. */
  async _insertElement(element) {
    document.body.appendChild(element);
  }
  async _preFirstRender() {
    document.body.classList.add("epic-select-active");
    document.addEventListener("keydown", this.#onKeyDown);
  }
  async _preClose() {
    document.body.classList.remove("epic-select-active");
    document.removeEventListener("keydown", this.#onKeyDown);
  }
  async _prepareContext() {
    const config = getConfig();
    const actors = [...game.actors];
    const champions = buildChampions(config, actors, this.#filter);
    if (!champions.some((champion) => champion.id === this.#selectedId)) {
      this.#selectedId = champions[0]?.id ?? null;
    }
    const detail = champions.find((champion) => champion.id === this.#selectedId) ?? null;
    return {
      backgroundStyle: cssUrl(config.background || ASSETS.background),
      filters: FILTERS.map((filter) => ({
        ...filter,
        label: t(filter.labelKey),
        active: this.#filter === filter.id
      })),
      champions: champions.map((champion) => ({
        ...champion,
        roleLabel: t(champion.roleLabelKey),
        active: champion.id === this.#selectedId
      })),
      detail: detail ? { ...detail, roleLabel: t(detail.roleLabelKey) } : null,
      custom: {
        img: ASSETS.customCharacter,
        title: t("EPIC_SELECT.selection.custom.title"),
        subtitle: t("EPIC_SELECT.selection.custom.subtitle")
      },
      title: t("EPIC_SELECT.selection.title"),
      subtitle: t("EPIC_SELECT.selection.subtitle"),
      closeLabel: t("EPIC_SELECT.selection.close"),
      placeholder: t("EPIC_SELECT.selection.detailPlaceholder"),
      emptyRoster: t("EPIC_SELECT.selection.emptyRoster")
    };
  }
  async _onClickAction(_event, target) {
    switch (target.dataset.action) {
      case "close": {
        await this.close();
        return;
      }
      case "filter": {
        const role = target.dataset.role;
        if (!FILTERS.some((filter) => filter.id === role)) return;
        this.#filter = role;
        this.#selectedId = null;
        await this.render();
        return;
      }
      case "select": {
        const id = target.dataset.id ?? "";
        if (!id || id === this.#selectedId) return;
        this.#selectedId = id;
        await this.render();
        return;
      }
      case "create": {
        const root = this.element;
        root.style.setProperty("z-index", "1", "important");
        try {
          await foundry.applications.api.DialogV2.prompt({
            window: { title: t("EPIC_SELECT.selection.custom.dialogTitle") },
            content: `<p>${t("EPIC_SELECT.selection.custom.dialogContent")}</p>`,
            modal: true,
            ok: { label: t("EPIC_SELECT.selection.custom.ok") }
          });
        } finally {
          root.style.removeProperty("z-index");
        }
        return;
      }
    }
  }
}
let instance = null;
async function openSelection() {
  if (!game.user.isGM) {
    ui.notifications.warn(t("EPIC_SELECT.errors.gmOnly"));
    return;
  }
  if (buildChampions(getConfig(), [...game.actors], "all").length === 0) {
    ui.notifications.warn(t("EPIC_SELECT.errors.noChampions"));
    return;
  }
  instance ??= new SelectionApp();
  await instance.render({ force: true });
}
async function closeSelection() {
  await instance?.close();
}
function registerSceneControls(controls) {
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
        onChange: () => openSelection()
      },
      configure: {
        name: "configure",
        title: "EPIC_SELECT.controls.configure",
        icon: "fa-solid fa-sliders",
        order: 1,
        button: true,
        visible: true,
        onChange: () => openConfig()
      }
    }
  };
}
Hooks.once("init", () => {
  registerSettings();
  game.settings.registerMenu(MODULE_ID, "configMenu", {
    name: "EPIC_SELECT.settings.menu.name",
    label: "EPIC_SELECT.settings.menu.label",
    hint: "EPIC_SELECT.settings.menu.hint",
    icon: "fa-solid fa-crown",
    type: SelectionConfigApp,
    restricted: true
  });
  Hooks.on("getSceneControlButtons", registerSceneControls);
  void foundry.applications.handlebars.loadTemplates(Object.values(TEMPLATES)).catch((error) => console.error(`${MODULE_ID} | Template load failed`, error));
});
Hooks.once("ready", () => {
  const api = { openSelection, closeSelection, openConfig, SelectionApp, SelectionConfigApp };
  const module = game.modules.get(MODULE_ID);
  if (module) module.api = api;
  Hooks.callAll(`${MODULE_ID}.ready`, api);
});
