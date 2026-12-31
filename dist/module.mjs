const MODULE_ID = "epic-select-champion";
const TEMPLATES = {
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
  inventory: `modules/${MODULE_ID}/templates/tabs/inventory.hbs`
};
const ASSETS = {
  background: `modules/${MODULE_ID}/assets/background.svg`,
  customCharacter: `modules/${MODULE_ID}/assets/custom-character.svg`
};
const ROLE_IDS = ["tank", "melee", "ranged", "healer", "unassigned"];
const DEFAULT_ARTWORK_Y = 25;
const DEFAULT_ARTWORK_OPACITY = 100;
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
function asRecord$1(value) {
  return value && typeof value === "object" ? value : {};
}
function normalizeConfig(raw) {
  const source = asRecord$1(raw);
  const champions = [];
  const seen = /* @__PURE__ */ new Set();
  if (Array.isArray(source.champions)) {
    for (const candidate of source.champions) {
      const entry = asRecord$1(candidate);
      const actorId = typeof entry.actorId === "string" ? entry.actorId.trim() : "";
      if (!actorId || seen.has(actorId)) continue;
      seen.add(actorId);
      const y = Number(entry.artworkY);
      const opacity = entry.artworkOpacity === void 0 ? DEFAULT_ARTWORK_OPACITY : Number(entry.artworkOpacity);
      champions.push({
        actorId,
        role: isRoleId(entry.role) ? entry.role : "unassigned",
        artwork: cleanPath(entry.artwork),
        artworkY: Number.isFinite(y) ? Math.min(100, Math.max(0, Math.round(y))) : DEFAULT_ARTWORK_Y,
        artworkOpacity: Number.isFinite(opacity) ? Math.min(100, Math.max(0, Math.round(opacity))) : DEFAULT_ARTWORK_OPACITY,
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
    champions: [
      ...config.champions,
      {
        actorId: id,
        role: "unassigned",
        artwork: "",
        artworkY: DEFAULT_ARTWORK_Y,
        artworkOpacity: DEFAULT_ARTWORK_OPACITY,
        enabled: true
      }
    ]
  });
}
function removeChampion(config, index) {
  if (!Number.isInteger(index) || index < 0 || index >= config.champions.length) return config;
  return normalizeConfig({
    ...config,
    champions: config.champions.filter((_, position) => position !== index)
  });
}
function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (char) => {
    switch (char) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      default:
        return "&#39;";
    }
  });
}
function clampBackdropY(value) {
  return Number.isFinite(value) ? Math.min(100, Math.max(0, Math.round(value))) : DEFAULT_ARTWORK_Y;
}
function clampBackdropOpacity(value) {
  return Number.isFinite(value) ? Math.min(100, Math.max(0, Math.round(value))) : DEFAULT_ARTWORK_OPACITY;
}
function renderBackdrop(data) {
  const y = clampBackdropY(data.y);
  const opacity = clampBackdropOpacity(data.opacity);
  const image = cssUrl(data.img);
  const title = escapeHtml(data.title);
  const hint = escapeHtml(data.hint);
  const frameLabel = escapeHtml(data.frameLabel);
  const doneLabel = escapeHtml(data.doneLabel);
  const upLabel = escapeHtml(data.upLabel);
  const downLabel = escapeHtml(data.downLabel);
  const opacityLabel = escapeHtml(data.opacityLabel);
  return `
    <div class="esc-backdrop">
      <div
        class="esc-backdrop__image"
        style="background-image: ${image}; background-position: center ${y}%; opacity: ${opacity}%;"
      ></div>
      <h2>${title}</h2>
      <button
        type="button"
        class="esc-backdrop__frame-btn"
        data-action="frame-backdrop"
        title="${hint}"
        aria-label="${hint}"
      ><i class="fa-solid fa-arrows-up-down" aria-hidden="true"></i> ${frameLabel}</button>
      <div class="esc-backdrop__controls" aria-label="${hint}">
        <div class="esc-backdrop__control">
          <span class="esc-backdrop__axis">${upLabel}</span>
          <input
            type="range"
            class="esc-backdrop__range"
            min="0"
            max="100"
            step="1"
            value="${y}"
            data-action="backdrop-range"
            title="${hint}"
            aria-label="${hint}"
          />
          <span class="esc-backdrop__axis">${downLabel}</span>
        </div>
        <div class="esc-backdrop__control">
          <span class="esc-backdrop__axis">${opacityLabel} <output class="esc-backdrop__opacity-value">${opacity}%</output></span>
          <input
            type="range"
            class="esc-backdrop__opacity"
            min="0"
            max="100"
            step="1"
            value="${opacity}"
            data-action="backdrop-opacity"
            title="${opacityLabel}"
            aria-label="${opacityLabel}"
          />
          <button type="button" class="esc-backdrop__done" data-action="frame-backdrop-done">${doneLabel}</button>
        </div>
      </div>
    </div>
  `;
}
const ABILITY_METHODS = ["standardArray", "pointBuy27", "roll4d6"];
const ABILITY_ADJUSTMENTS = ["twoAndOne", "allThree"];
const CREATION_BACKDROP_KEYS = ["faction", "species", "class", "stats", "equipment"];
function defaultBackdrop() {
  return { path: "", y: DEFAULT_ARTWORK_Y, opacity: DEFAULT_ARTWORK_OPACITY };
}
function defaultBackdrops() {
  return {
    faction: defaultBackdrop(),
    species: defaultBackdrop(),
    class: defaultBackdrop(),
    stats: defaultBackdrop(),
    equipment: defaultBackdrop()
  };
}
const DEFAULT_CREATION_CONFIG = Object.freeze({
  startingLevel: 1,
  abilityMethod: "standardArray",
  abilityAdjustment: "twoAndOne",
  factionsEnabled: false,
  factions: [],
  speciesFactions: {},
  showUnassignedSpecies: false,
  speciesClasses: {},
  speciesIcons: {},
  speciesArtwork: {},
  classIcons: {},
  disabledClasses: [],
  manuals: [],
  sources: [],
  backdrops: defaultBackdrops()
});
const FACTION_ID = /^[A-Za-z0-9_-]{1,64}$/;
const UNASSIGNED_FACTION = "none";
const UUID_KEY = /^[A-Za-z0-9._:-]{1,256}$/;
const MANUAL_SCOPE = /^[A-Za-z0-9_-]+$/;
const PACK_NAME = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_.-]+$/;
function manualScope(packName) {
  return packName.split(".")[0] ?? "";
}
function deriveManualsFromSources(sources) {
  const scopes = /* @__PURE__ */ new Set();
  for (const name of sources) {
    if (!PACK_NAME.test(name)) continue;
    const scope = manualScope(name);
    if (MANUAL_SCOPE.test(scope)) scopes.add(scope);
  }
  return [...scopes].sort((a, b) => a.localeCompare(b));
}
function asRecord(value) {
  return value && typeof value === "object" ? value : {};
}
function getCreationConfigLabelKeys(key) {
  switch (key) {
    case "faction":
      return { labelKey: "EPIC_SELECT.configCreation.backdrop.faction", icon: "fa-solid fa-banner" };
    case "species":
      return { labelKey: "EPIC_SELECT.configCreation.backdrop.species", icon: "fa-solid fa-dna" };
    case "class":
      return { labelKey: "EPIC_SELECT.configCreation.backdrop.class", icon: "fa-solid fa-shield-halved" };
    case "stats":
      return { labelKey: "EPIC_SELECT.configCreation.backdrop.stats", icon: "fa-solid fa-dumbbell" };
    case "equipment":
      return { labelKey: "EPIC_SELECT.configCreation.backdrop.equipment", icon: "fa-solid fa-backpack" };
  }
}
function creationBackdropStyle(entry) {
  return `background-image: ${cssUrl(entry.path)}; background-position: center ${clampBackdropY(entry.y)}%; opacity: ${clampBackdropOpacity(entry.opacity)}%;`;
}
function factionBackdropStyle(selected, base) {
  return creationBackdropStyle(selected?.background ? { ...base, path: selected.background } : base);
}
function normalizeCreationConfig(raw) {
  const source = asRecord(raw);
  const level = Number(source.startingLevel);
  const sources = [];
  const seen = /* @__PURE__ */ new Set();
  const manuals = [];
  const seenManuals = /* @__PURE__ */ new Set();
  const factions = [];
  const seenFactions = /* @__PURE__ */ new Set();
  if (Array.isArray(source.sources)) {
    for (const candidate of source.sources) {
      if (typeof candidate !== "string") continue;
      const name = candidate.trim();
      if (!PACK_NAME.test(name) || seen.has(name)) continue;
      seen.add(name);
      sources.push(name);
    }
  }
  const rawManuals = source.manuals ?? deriveManualsFromSources(sources);
  if (Array.isArray(rawManuals)) {
    for (const candidate of rawManuals) {
      if (typeof candidate !== "string") continue;
      const scope = candidate.trim();
      if (!MANUAL_SCOPE.test(scope) || seenManuals.has(scope)) continue;
      seenManuals.add(scope);
      manuals.push(scope);
    }
  }
  if (Array.isArray(source.factions)) {
    for (const candidate of source.factions) {
      const entry = asRecord(candidate);
      const id = String(entry.id ?? "").trim();
      const name = String(entry.name ?? "").trim();
      if (!FACTION_ID.test(id) || !name || seenFactions.has(id)) continue;
      seenFactions.add(id);
      factions.push({
        id,
        name,
        description: String(entry.description ?? "").trim(),
        logo: cleanPath(entry.logo),
        background: cleanPath(entry.background)
      });
    }
  }
  const speciesFactions = {};
  for (const [key, value] of Object.entries(asRecord(source.speciesFactions))) {
    const factionId = String(value ?? "").trim();
    if (!UUID_KEY.test(key) || factionId !== UNASSIGNED_FACTION && !seenFactions.has(factionId)) continue;
    speciesFactions[key] = factionId;
  }
  const speciesClasses = {};
  for (const [key, value] of Object.entries(asRecord(source.speciesClasses))) {
    if (!UUID_KEY.test(key) || !Array.isArray(value)) continue;
    const classIds = /* @__PURE__ */ new Set();
    for (const candidate of value) {
      if (typeof candidate !== "string") continue;
      const uuid = candidate.trim();
      if (UUID_KEY.test(uuid)) classIds.add(uuid);
    }
    speciesClasses[key] = [...classIds].sort((a, b) => a.localeCompare(b));
  }
  const speciesIcons = {};
  for (const [key, value] of Object.entries(asRecord(source.speciesIcons))) {
    const path = cleanPath(value);
    if (UUID_KEY.test(key) && path) speciesIcons[key] = path;
  }
  const speciesArtwork = {};
  for (const [key, value] of Object.entries(asRecord(source.speciesArtwork))) {
    const path = cleanPath(value);
    if (UUID_KEY.test(key) && path) speciesArtwork[key] = path;
  }
  const classIcons = {};
  for (const [key, value] of Object.entries(asRecord(source.classIcons))) {
    const path = cleanPath(value);
    if (UUID_KEY.test(key) && path) classIcons[key] = path;
  }
  const disabledClasses = /* @__PURE__ */ new Set();
  if (Array.isArray(source.disabledClasses)) {
    for (const candidate of source.disabledClasses) {
      if (typeof candidate !== "string") continue;
      const uuid = candidate.trim();
      if (UUID_KEY.test(uuid)) disabledClasses.add(uuid);
    }
  }
  const rawBackdrops = asRecord(source.backdrops);
  const backdrops = Object.fromEntries(
    CREATION_BACKDROP_KEYS.map((key) => {
      const entry = asRecord(rawBackdrops[key]);
      return [key, {
        path: cleanPath(entry.path),
        y: clampBackdropY(Number(entry.y)),
        opacity: clampBackdropOpacity(Number(entry.opacity))
      }];
    })
  );
  return {
    startingLevel: Number.isFinite(level) ? Math.min(20, Math.max(1, Math.round(level))) : 1,
    abilityMethod: ABILITY_METHODS.includes(source.abilityMethod) ? source.abilityMethod : "standardArray",
    abilityAdjustment: ABILITY_ADJUSTMENTS.includes(source.abilityAdjustment) ? source.abilityAdjustment : "twoAndOne",
    factionsEnabled: factions.length > 0,
    factions,
    speciesFactions,
    showUnassignedSpecies: source.showUnassignedSpecies === true,
    speciesClasses,
    speciesIcons,
    speciesArtwork,
    classIcons,
    disabledClasses: [...disabledClasses].sort((a, b) => a.localeCompare(b)),
    manuals,
    sources,
    backdrops
  };
}
function installedPacks() {
  return (game.packs ? [...game.packs] : []).map((pack) => {
    const name = String(pack.metadata?.id ?? pack.collection ?? "").trim();
    return { name, scope: manualScope(name) };
  }).filter((entry) => MANUAL_SCOPE.test(entry.scope) && entry.name.includes("."));
}
function manualTitle(scope) {
  const system = game.system;
  if (system?.id === scope && typeof system.title === "string" && system.title.trim()) {
    return system.title.trim();
  }
  const mod = game.modules.get(scope);
  if (mod && typeof mod.title === "string" && mod.title.trim()) return mod.title.trim();
  return scope;
}
function getInstalledManuals(selected = []) {
  const chosen = new Set(selected);
  const scopes = new Set(installedPacks().map((entry) => entry.scope));
  return [...scopes].map((id) => ({ id, title: manualTitle(id), selected: chosen.has(id) })).sort((a, b) => a.title.localeCompare(b.title));
}
function resolveManualSources(manuals) {
  const chosen = new Set(manuals);
  const sources = /* @__PURE__ */ new Set();
  for (const pack of installedPacks()) {
    if (chosen.has(pack.scope)) sources.add(pack.name);
  }
  return [...sources].sort((a, b) => a.localeCompare(b));
}
function t(key, data) {
  const localized2 = game.i18n.localize(key);
  if (!data) return localized2;
  return localized2.replace(
    /\{(\w+)\}/g,
    (match, token) => Object.prototype.hasOwnProperty.call(data, token) ? String(data[token]) : match
  );
}
const BaseApp$5 = foundry.applications.api.HandlebarsApplicationMixin(foundry.applications.api.ApplicationV2);
class ManualPickerApp extends BaseApp$5 {
  static DEFAULT_OPTIONS = {
    id: `${MODULE_ID}-manual-picker`,
    classes: ["epic-select", "esc-manual-picker-app"],
    tag: "div",
    window: {
      title: "EPIC_SELECT.configCreation.manualPicker.title",
      icon: "fa-solid fa-book-open",
      resizable: true
    },
    position: { width: 520, height: 600 }
  };
  static PARTS = {
    main: {
      template: TEMPLATES.manualPicker,
      scrollable: [".esc-manual-picker__list"]
    }
  };
  #selected;
  #onConfirm;
  constructor(selected, onConfirm) {
    super();
    this.#selected = [...selected];
    this.#onConfirm = onConfirm;
  }
  _canRender() {
    if (!game.user.isGM) throw new Error(t("EPIC_SELECT.errors.gmOnly"));
  }
  async _prepareContext() {
    return { manuals: getInstalledManuals(this.#selected) };
  }
  async _onClickAction(_event, target) {
    switch (target.dataset.action) {
      case "saveManuals": {
        const form = this.element?.querySelector("form");
        const data = form ? new FormData(form) : null;
        const manuals = data ? this.#readCheckedManuals(data) : this.#selected;
        await this.#onConfirm(manuals);
        await this.close();
        return;
      }
      case "cancelManuals":
        await this.close();
    }
  }
  #readCheckedManuals(data) {
    const manuals = [];
    data.forEach((_value, key) => {
      if (!key.startsWith("manuals.")) return;
      const scope = key.slice("manuals.".length);
      if (MANUAL_SCOPE.test(scope)) manuals.push(scope);
    });
    return manuals;
  }
}
function pickImage(current, onPick) {
  const Base = foundry.applications.apps.FilePicker;
  const Picker = Base.implementation ?? Base;
  new Picker({
    type: "image",
    current: current || void 0,
    callback: (path) => {
      const value = cleanPath(path);
      if (value) onPick(value);
    }
  }).render(true);
}
const SPECIES_TYPES = /* @__PURE__ */ new Set(["race", "species"]);
function newFactionId() {
  return `fac-${Math.random().toString(36).slice(2, 10)}`;
}
async function getAvailableSpecies(sources) {
  const allowed = new Set(sources);
  const species = [];
  for (const pack of game.packs ? [...game.packs] : []) {
    const packName = String(pack.metadata?.id ?? pack.collection ?? "").trim();
    if (!allowed.has(packName) || typeof pack.getIndex !== "function") continue;
    if (pack.documentName && pack.documentName !== "Item") continue;
    const index = await pack.getIndex({ fields: ["type", "img"] });
    for (const entry of index) {
      if (!SPECIES_TYPES.has(String(entry.type ?? ""))) continue;
      const id = String(entry._id ?? "").trim();
      const name = String(entry.name ?? "").trim();
      if (!id || !name) continue;
      const uuid = typeof pack.getUuid === "function" ? pack.getUuid(id) : `Compendium.${packName}.Item.${id}`;
      species.push({ uuid, name, pack: packName, packTitle: pack.title || packName, img: cleanPath(entry.img) });
    }
  }
  return species.sort((a, b) => a.name.localeCompare(b.name));
}
function withFaction(config, faction) {
  return normalizeCreationConfig({ ...config, factions: [...config.factions, faction] });
}
function withoutFaction(config, id) {
  const speciesFactions = Object.fromEntries(
    Object.entries(config.speciesFactions).filter(([, factionId]) => factionId !== id)
  );
  return normalizeCreationConfig({
    ...config,
    factions: config.factions.filter((entry) => entry.id !== id),
    speciesFactions
  });
}
function effectiveSpeciesFaction(config, uuid) {
  if (Object.prototype.hasOwnProperty.call(config.speciesFactions, uuid)) {
    const assigned = config.speciesFactions[uuid];
    if (assigned === UNASSIGNED_FACTION) return "";
    return FACTION_ID.test(assigned) ? assigned : "";
  }
  return config.factions[0]?.id ?? "";
}
function playerSpecies(config, species, factionId = "") {
  if (!config.factionsEnabled) return [...species];
  if (factionId) {
    return species.filter((entry) => effectiveSpeciesFaction(config, entry.uuid) === factionId);
  }
  return species.filter((entry) => {
    const faction = effectiveSpeciesFaction(config, entry.uuid);
    return Boolean(faction) || config.showUnassignedSpecies;
  });
}
const BaseApp$4 = foundry.applications.api.HandlebarsApplicationMixin(foundry.applications.api.ApplicationV2);
class FactionConfigApp extends BaseApp$4 {
  static DEFAULT_OPTIONS = {
    id: `${MODULE_ID}-faction-config`,
    classes: ["epic-select", "esc-faction-config-app"],
    tag: "div",
    window: {
      title: "EPIC_SELECT.configCreation.factionMenu.title",
      icon: "fa-solid fa-banner",
      resizable: true
    },
    position: { width: 740, height: 680 }
  };
  static PARTS = {
    main: {
      template: TEMPLATES.factionConfig
    }
  };
  #draft;
  #species = [];
  #speciesKey = "";
  #queue = Promise.resolve();
  #onSave;
  constructor(config, onSave) {
    super();
    this.#draft = normalizeCreationConfig(config);
    this.#onSave = onSave;
  }
  _canRender() {
    if (!game.user.isGM) throw new Error(t("EPIC_SELECT.errors.gmOnly"));
  }
  async _prepareContext() {
    const key = this.#draft.sources.join("|");
    if (key !== this.#speciesKey) {
      this.#species = await getAvailableSpecies(this.#draft.sources);
      this.#speciesKey = key;
    }
    const defaultFaction = this.#draft.factions[0]?.id ?? "";
    const species = this.#species.map((entry) => {
      const assigned = Object.prototype.hasOwnProperty.call(this.#draft.speciesFactions, entry.uuid) ? this.#draft.speciesFactions[entry.uuid] : defaultFaction;
      const faction = this.#draft.factions.some((item) => item.id === assigned) ? assigned : UNASSIGNED_FACTION;
      const factionName = this.#draft.factions.find((item) => item.id === faction)?.name ?? "";
      return { ...entry, faction, factionName };
    });
    return {
      factions: this.#draft.factions,
      factionCount: this.#draft.factions.length,
      hasFactions: this.#draft.factions.length > 0,
      multipleFactions: this.#draft.factions.length > 1,
      showUnassignedSpecies: this.#draft.showUnassignedSpecies,
      species,
      speciesCount: species.length
    };
  }
  /** Serializes actions and renders so rapid clicks always see the previous render's DOM. */
  _onClickAction(_event, target) {
    const action = target.dataset.action;
    if (!action) return;
    const id = target.dataset.id ?? "";
    this.#enqueue(async () => {
      switch (action) {
        case "addFaction": {
          this.#sync();
          this.#draft = withFaction(this.#draft, {
            id: newFactionId(),
            name: t("EPIC_SELECT.configCreation.factionMenu.newFaction"),
            description: "",
            logo: "",
            background: ""
          });
          await this.#refresh();
          return;
        }
        case "removeFaction": {
          this.#sync();
          if (!id) return;
          this.#draft = withoutFaction(this.#draft, id);
          await this.#refresh();
          return;
        }
        case "pickFactionLogo":
        case "pickFactionBackground": {
          this.#sync();
          if (!id) return;
          const field = action === "pickFactionLogo" ? "logo" : "background";
          const input = this.element?.querySelector(`input[name="factions.${id}.${field}"]`);
          const current = input?.value ?? this.#draft.factions.find((entry) => entry.id === id)?.[field] ?? "";
          pickImage(current, (value) => {
            if (input) input.value = value;
            this.#enqueue(async () => {
              this.#sync();
              this.#draft = normalizeCreationConfig({
                ...this.#draft,
                factions: this.#draft.factions.map(
                  (entry) => entry.id === id ? { ...entry, [field]: value } : entry
                )
              });
              await this.#refresh();
            });
          });
          return;
        }
        case "saveFactions": {
          this.#sync();
          await this.#onSave(this.#draft);
          await this.close();
          return;
        }
        case "cancelFactions":
          await this.close();
      }
    });
  }
  #enqueue(task) {
    this.#queue = this.#queue.then(task).catch((error) => {
      console.error(`${MODULE_ID} | Faction configuration error`, error);
    });
  }
  #refresh() {
    return this.render({ force: true }).then(() => void 0);
  }
  /** Reads faction names, descriptions, image paths and species assignments. */
  #sync() {
    const form = this.element?.querySelector("form");
    if (!form) return;
    const data = new FormData(form);
    const factions = this.#draft.factions.map((faction) => {
      const name = data.get(`factions.${faction.id}.name`);
      const description = data.get(`factions.${faction.id}.description`);
      const logo = data.get(`factions.${faction.id}.logo`);
      const background = data.get(`factions.${faction.id}.background`);
      return {
        ...faction,
        name: typeof name === "string" && name.trim() ? name.trim() : faction.name,
        description: typeof description === "string" ? description.trim() : faction.description,
        logo: cleanPath(logo),
        background: cleanPath(background)
      };
    });
    const speciesFactions = { ...this.#draft.speciesFactions };
    data.forEach((value, key) => {
      if (!key.startsWith("speciesFactions.")) return;
      speciesFactions[key.slice("speciesFactions.".length)] = String(value);
    });
    this.#draft = normalizeCreationConfig({
      ...this.#draft,
      factions,
      speciesFactions,
      showUnassignedSpecies: data.has("showUnassignedSpecies")
    });
  }
}
const CLASS_TYPES = /* @__PURE__ */ new Set(["class"]);
async function getAvailableClasses(sources) {
  const allowed = new Set(sources);
  const classes = [];
  for (const pack of game.packs ? [...game.packs] : []) {
    const packName = String(pack.metadata?.id ?? pack.collection ?? "").trim();
    if (!allowed.has(packName) || typeof pack.getIndex !== "function") continue;
    if (pack.documentName && pack.documentName !== "Item") continue;
    const index = await pack.getIndex({ fields: ["type", "img"] });
    for (const entry of index) {
      if (!CLASS_TYPES.has(String(entry.type ?? ""))) continue;
      const id = String(entry._id ?? "").trim();
      const name = String(entry.name ?? "").trim();
      if (!id || !name) continue;
      const uuid = typeof pack.getUuid === "function" ? pack.getUuid(id) : `Compendium.${packName}.Item.${id}`;
      if (!UUID_KEY.test(uuid)) continue;
      classes.push({ uuid, name, pack: packName, packTitle: pack.title || packName, img: cleanPath(entry.img) });
    }
  }
  return classes.sort((a, b) => a.name.localeCompare(b.name));
}
function speciesImage(config, species) {
  return config.speciesIcons[species.uuid] || species.img;
}
function speciesArtworkImage(config, species) {
  return config.speciesArtwork[species.uuid] || speciesImage(config, species);
}
function withSpeciesArtwork(config, uuid, path) {
  if (!UUID_KEY.test(uuid)) return config;
  const speciesArtwork = { ...config.speciesArtwork };
  const value = cleanPath(path);
  if (value) speciesArtwork[uuid] = value;
  else delete speciesArtwork[uuid];
  return normalizeCreationConfig({ ...config, speciesArtwork });
}
function classImage(config, klass) {
  return config.classIcons[klass.uuid] || klass.img;
}
function allowedClassUuids(config, speciesUuid, classes) {
  const all = classes.map((entry) => entry.uuid);
  const explicit = config.speciesClasses[speciesUuid];
  if (explicit === void 0) return all;
  const chosen = new Set(explicit);
  return all.filter((uuid) => chosen.has(uuid));
}
function withSpeciesIcon(config, uuid, path) {
  if (!UUID_KEY.test(uuid)) return config;
  const speciesIcons = { ...config.speciesIcons };
  const value = cleanPath(path);
  if (value) speciesIcons[uuid] = value;
  else delete speciesIcons[uuid];
  return normalizeCreationConfig({ ...config, speciesIcons });
}
function withClassIcon(config, uuid, path) {
  if (!UUID_KEY.test(uuid)) return config;
  const classIcons = { ...config.classIcons };
  const value = cleanPath(path);
  if (value) classIcons[uuid] = value;
  else delete classIcons[uuid];
  return normalizeCreationConfig({ ...config, classIcons });
}
function withSpeciesClassEnabled(config, speciesUuid, classUuid, enabled, classes) {
  if (!UUID_KEY.test(speciesUuid) || !UUID_KEY.test(classUuid)) return config;
  const disabled = new Set(config.disabledClasses);
  const available = classes.map((entry) => entry.uuid).filter((uuid) => !disabled.has(uuid));
  const current = new Set(config.speciesClasses[speciesUuid] ?? available);
  if (enabled) current.add(classUuid);
  else current.delete(classUuid);
  const sameAsAll = available.length === current.size && available.every((uuid) => current.has(uuid));
  const speciesClasses = { ...config.speciesClasses };
  if (sameAsAll) delete speciesClasses[speciesUuid];
  else speciesClasses[speciesUuid] = available.filter((uuid) => current.has(uuid));
  return normalizeCreationConfig({ ...config, speciesClasses });
}
function withAllSpeciesClassesEnabled(config, speciesUuid) {
  if (!speciesUuid) return normalizeCreationConfig({ ...config, speciesClasses: {} });
  const speciesClasses = { ...config.speciesClasses };
  delete speciesClasses[speciesUuid];
  return normalizeCreationConfig({ ...config, speciesClasses });
}
const BaseApp$3 = foundry.applications.api.HandlebarsApplicationMixin(foundry.applications.api.ApplicationV2);
class SpeciesClassConfigApp extends BaseApp$3 {
  static DEFAULT_OPTIONS = {
    id: `${MODULE_ID}-species-class-config`,
    classes: ["epic-select", "esc-species-class-config-app"],
    tag: "div",
    window: {
      title: "EPIC_SELECT.configCreation.speciesClassMenu.title",
      icon: "fa-solid fa-link",
      resizable: true
    },
    position: { width: 960, height: 740 }
  };
  static PARTS = {
    main: {
      template: TEMPLATES.speciesClassConfig
    }
  };
  #draft;
  #species = [];
  #classes = [];
  #cacheKey = "";
  #selectedUuid = "";
  #queue = Promise.resolve();
  #menu = null;
  #onSave;
  constructor(config, onSave) {
    super();
    this.#draft = normalizeCreationConfig(config);
    this.#onSave = onSave;
  }
  _canRender() {
    if (!game.user.isGM) throw new Error(t("EPIC_SELECT.errors.gmOnly"));
  }
  async _prepareContext() {
    const key = this.#draft.sources.join("|");
    if (key !== this.#cacheKey) {
      const [species2, classes2] = await Promise.all([
        getAvailableSpecies(this.#draft.sources),
        getAvailableClasses(this.#draft.sources)
      ]);
      this.#species = species2;
      this.#classes = classes2;
      this.#cacheKey = key;
    }
    const visibleSpecies = playerSpecies(this.#draft, this.#species);
    if (!visibleSpecies.some((entry) => entry.uuid === this.#selectedUuid)) {
      this.#selectedUuid = visibleSpecies[0]?.uuid ?? "";
    }
    const selectedUuid = this.#selectedUuid;
    const factionNameById = new Map(this.#draft.factions.map((entry) => [entry.id, entry.name]));
    const allowedForSelected = new Set(allowedClassUuids(this.#draft, selectedUuid, this.#classes));
    const species = visibleSpecies.map((entry) => {
      const factionId = effectiveSpeciesFaction(this.#draft, entry.uuid);
      return {
        ...entry,
        image: speciesImage(this.#draft, entry),
        hasIconOverride: Object.prototype.hasOwnProperty.call(this.#draft.speciesIcons, entry.uuid),
        hasArtworkOverride: Object.prototype.hasOwnProperty.call(this.#draft.speciesArtwork, entry.uuid),
        factionName: this.#draft.factionsEnabled ? factionNameById.get(factionId) ?? "" : "",
        allowedCount: allowedClassUuids(this.#draft, entry.uuid, this.#classes).length,
        hasLinks: Object.prototype.hasOwnProperty.call(this.#draft.speciesClasses, entry.uuid),
        selected: entry.uuid === selectedUuid
      };
    });
    const classes = this.#classes.map((entry) => ({
      ...entry,
      image: classImage(this.#draft, entry),
      hasIconOverride: Object.prototype.hasOwnProperty.call(this.#draft.classIcons, entry.uuid),
      enabled: allowedForSelected.has(entry.uuid),
      toggleId: `${selectedUuid}||${entry.uuid}`
    }));
    const selected = species.find((entry) => entry.uuid === selectedUuid);
    return {
      species,
      speciesCount: species.length,
      classes,
      classCount: this.#classes.length,
      selectedUuid,
      selectedName: selected?.name ?? "",
      hasSelection: Boolean(selected),
      hasFactions: this.#draft.factionsEnabled
    };
  }
  async _onRender(context, options) {
    await super._onRender(context, options);
    for (const list of Array.from(this.element.querySelectorAll(".esc-species-class__list"))) {
      list.addEventListener("scroll", () => this.#closeContextMenu());
    }
    this.#bindContextMenu();
  }
  /** Serializes actions and re-renders so rapid clicks always see the previous render's DOM. */
  _onClickAction(_event, target) {
    const action = target.dataset.action;
    if (!action) return;
    this.#closeContextMenu();
    const id = target.dataset.id ?? "";
    this.#enqueue(async () => {
      switch (action) {
        case "selectSpecies":
          if (id && id !== this.#selectedUuid) {
            this.#selectedUuid = id;
            await this.#refresh();
          }
          return;
        case "pickSpeciesIcon":
        case "pickClassIcon": {
          const isSpecies = action === "pickSpeciesIcon";
          const current = isSpecies ? this.#draft.speciesIcons[id] ?? "" : this.#draft.classIcons[id] ?? "";
          pickImage(current, (value) => {
            this.#enqueue(async () => {
              this.#draft = isSpecies ? withSpeciesIcon(this.#draft, id, value) : withClassIcon(this.#draft, id, value);
              await this.#refresh();
            });
          });
          return;
        }
        case "pickSpeciesArtwork": {
          const current = this.#draft.speciesArtwork[id] ?? "";
          pickImage(current, (value) => {
            this.#enqueue(async () => {
              this.#draft = withSpeciesArtwork(this.#draft, id, value);
              await this.#refresh();
            });
          });
          return;
        }
        case "resetSpeciesIcon":
          this.#draft = withSpeciesIcon(this.#draft, id, "");
          await this.#refresh();
          return;
        case "resetSpeciesArtwork":
          this.#draft = withSpeciesArtwork(this.#draft, id, "");
          await this.#refresh();
          return;
        case "resetClassIcon":
          this.#draft = withClassIcon(this.#draft, id, "");
          await this.#refresh();
          return;
        case "toggleSpeciesClass": {
          const [speciesUuid, classUuid] = this.#parsePair(id);
          if (!speciesUuid || !classUuid) return;
          const enabled = allowedClassUuids(this.#draft, speciesUuid, this.#classes).includes(classUuid);
          this.#draft = withSpeciesClassEnabled(this.#draft, speciesUuid, classUuid, !enabled, this.#classes);
          await this.#refresh();
          return;
        }
        case "resetSpeciesLinks":
          this.#draft = withAllSpeciesClassesEnabled(this.#draft, id);
          await this.#refresh();
          return;
        case "resetAllLinks":
          this.#draft = withAllSpeciesClassesEnabled(this.#draft);
          await this.#refresh();
          return;
        case "saveSpeciesClasses":
          await this.#onSave(this.#draft);
          await this.close();
          return;
        case "cancelSpeciesClasses":
          await this.close();
      }
    });
  }
  #enqueue(task) {
    this.#queue = this.#queue.then(task).catch((error) => {
      console.error(`${MODULE_ID} | Species class configuration error`, error);
    });
  }
  /** Re-renders while restoring both column scroll positions. */
  #refresh() {
    const scrolls = Array.from(this.element?.querySelectorAll(".esc-species-class__list") ?? []).map((list) => list.scrollTop);
    return this.render({ force: true }).then(() => {
      const lists = Array.from(this.element?.querySelectorAll(".esc-species-class__list") ?? []);
      lists.forEach((list, index) => {
        list.scrollTop = scrolls[index] ?? 0;
      });
    });
  }
  #parsePair(value) {
    const index = value.indexOf("||");
    return index > 0 ? [value.slice(0, index), value.slice(index + 2)] : ["", ""];
  }
  /** Right-click on an image reveals icon actions without breaking card selection. */
  #bindContextMenu() {
    if (this.element.dataset.escMenuBound === "true") return;
    this.element.dataset.escMenuBound = "true";
    this.element.addEventListener("contextmenu", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const thumb = target?.closest(".esc-species-class__thumb");
      if (!thumb) {
        this.#closeContextMenu();
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      const uuid = thumb.dataset.id ?? "";
      const isSpecies = thumb.closest(".esc-species-class__species") !== null;
      const isClass = thumb.closest(".esc-species-class__class") !== null;
      if (!uuid || !isSpecies && !isClass) return;
      this.#openContextMenu(event, uuid, isSpecies);
    });
    document.addEventListener("pointerdown", (event) => {
      if (!this.#menu) return;
      const target = event.target instanceof Node ? event.target : null;
      if (!this.#menu.contains(target)) this.#closeContextMenu();
    });
  }
  #openContextMenu(event, uuid, isSpecies) {
    this.#closeContextMenu();
    const items = isSpecies ? [{ action: "pickSpeciesIcon", label: t("EPIC_SELECT.configCreation.speciesClassMenu.changeSpeciesIcon") }] : [{ action: "pickClassIcon", label: t("EPIC_SELECT.configCreation.speciesClassMenu.changeClassImage") }];
    const overrides = isSpecies ? this.#draft.speciesIcons : this.#draft.classIcons;
    if (Object.prototype.hasOwnProperty.call(overrides, uuid)) {
      items.push({
        action: isSpecies ? "resetSpeciesIcon" : "resetClassIcon",
        label: t("EPIC_SELECT.configCreation.speciesClassMenu.restoreIcon")
      });
    }
    if (isSpecies) {
      items.push({ action: "pickSpeciesArtwork", label: t("EPIC_SELECT.configCreation.speciesClassMenu.changeSpeciesArtwork") });
      if (Object.prototype.hasOwnProperty.call(this.#draft.speciesArtwork, uuid)) {
        items.push({ action: "resetSpeciesArtwork", label: t("EPIC_SELECT.configCreation.speciesClassMenu.restoreArtwork") });
      }
    }
    const menu = document.createElement("div");
    menu.className = "esc-species-class__menu";
    for (const item of items) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "esc-species-class__menu-item";
      button.dataset.action = item.action;
      button.dataset.id = uuid;
      button.textContent = item.label;
      menu.append(button);
    }
    const frame = this.element.getBoundingClientRect();
    menu.style.left = `${Math.max(8, Math.min(event.clientX - frame.left, frame.width - 210))}px`;
    menu.style.top = `${Math.max(8, Math.min(event.clientY - frame.top, frame.height - 120))}px`;
    this.element.append(menu);
    this.#menu = menu;
  }
  #closeContextMenu() {
    this.#menu?.remove();
    this.#menu = null;
  }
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
      artworkY: entry.artworkY,
      artworkOpacity: entry.artworkOpacity,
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
const CREATION_CONFIG_KEY = "creationConfig";
function registerSettings() {
  game.settings.register(MODULE_ID, CONFIG_KEY, {
    name: "EPIC_SELECT.settings.config.name",
    hint: "EPIC_SELECT.settings.config.hint",
    scope: "world",
    config: false,
    type: Object,
    default: DEFAULT_CONFIG
  });
  game.settings.register(MODULE_ID, CREATION_CONFIG_KEY, {
    name: "EPIC_SELECT.settings.creationConfig.name",
    hint: "EPIC_SELECT.settings.creationConfig.hint",
    scope: "world",
    config: false,
    type: Object,
    default: DEFAULT_CREATION_CONFIG
  });
}
function getConfig() {
  return normalizeConfig(game.settings.get(MODULE_ID, CONFIG_KEY));
}
async function setConfig(config) {
  await game.settings.set(MODULE_ID, CONFIG_KEY, normalizeConfig(config));
}
function getCreationConfig() {
  return normalizeCreationConfig(game.settings.get(MODULE_ID, CREATION_CONFIG_KEY));
}
async function setCreationConfig(config) {
  await game.settings.set(MODULE_ID, CREATION_CONFIG_KEY, normalizeCreationConfig(config));
}
const BaseApp$2 = foundry.applications.api.HandlebarsApplicationMixin(foundry.applications.api.ApplicationV2);
const DROP_SELECTOR = ".esc-config__section--roster";
const CONFIG_TABS = [
  { id: "selection", icon: "fa-solid fa-users" },
  { id: "creation", icon: "fa-solid fa-wand-magic-sparkles" }
];
class SelectionConfigApp extends BaseApp$2 {
  static DEFAULT_OPTIONS = {
    id: `${MODULE_ID}-config`,
    classes: ["epic-select", "epic-select-config"],
    tag: "div",
    window: {
      title: "EPIC_SELECT.config.title",
      icon: "fa-solid fa-crown",
      resizable: true
    },
    position: { width: 780, height: 680 }
  };
  static PARTS = {
    main: {
      template: TEMPLATES.config,
      scrollable: [".esc-config__rows", ".esc-config__tabpanel--creation"]
    }
  };
  /** Unsaved edits live here so add/remove never discards form changes. */
  draft = getConfig();
  creationDraft = getCreationConfig();
  activeTab = "selection";
  drop = null;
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
    const selectedScopes = this.creationDraft.manuals.length ? this.creationDraft.manuals : deriveManualsFromSources(this.creationDraft.sources);
    const manuals = selectedScopes.map((id) => ({ id, title: manualTitle(id) }));
    const creationBackdrops = CREATION_BACKDROP_KEYS.map((key) => {
      const info = getCreationConfigLabelKeys(key);
      return {
        key,
        icon: info.icon,
        label: t(info.labelKey),
        ...this.creationDraft.backdrops[key]
      };
    });
    const tabs = Object.fromEntries(
      CONFIG_TABS.map((entry) => [entry.id, {
        id: entry.id,
        label: t(`EPIC_SELECT.config.tabs.${entry.id}`),
        icon: entry.icon,
        active: this.activeTab === entry.id
      }])
    );
    return {
      tabs,
      background: this.draft.background,
      rows,
      actors,
      roles: ROLES,
      hasRows: rows.length > 0,
      hasActors: actors.length > 0,
      dropTitle: t("EPIC_SELECT.config.dropTitle"),
      dropHint: t("EPIC_SELECT.config.dropHint"),
      creation: this.creationDraft,
      abilityMethods: ABILITY_METHODS.map((id) => ({ id, label: t(`EPIC_SELECT.configCreation.method.${id}`) })),
      abilityAdjustments: ABILITY_ADJUSTMENTS.map((id) => ({ id, label: t(`EPIC_SELECT.configCreation.adjustment.${id}`) })),
      manuals,
      factionCount: this.creationDraft.factions.length,
      linkedSpeciesCount: Object.keys(this.creationDraft.speciesClasses).length,
      creationBackdrops
    };
  }
  /** Binds the actor drop zone once per rendered DOM element. */
  async _onRender(context, options) {
    await super._onRender(context, options);
    if (this.element.dataset.escDropBound === "true") return;
    this.drop ??= new foundry.applications.ux.DragDrop({
      dropSelector: DROP_SELECTOR,
      permissions: { drop: () => game.user.isGM },
      callbacks: {
        dragenter: (event) => this.#toggleDropTarget(event, true),
        dragleave: (event) => this.#toggleDropTarget(event, false),
        dragover: (event) => this.#toggleDropTarget(event, true),
        drop: (event) => {
          this.#toggleDropTarget(event, false);
          void this.#onActorDrop(event);
        }
      }
    });
    this.drop.bind(this.element);
    this.element.dataset.escDropBound = "true";
    this.#activateTab(this.activeTab);
  }
  async _onClickAction(_event, target) {
    switch (target.dataset.action) {
      case "switchConfigTab": {
        const next = target.dataset.target;
        if (next !== "selection" && next !== "creation") return;
        this.#syncDrafts();
        this.#activateTab(next);
        return;
      }
      case "add": {
        this.#syncDrafts();
        const nextId = availableActors(this.draft, [...game.actors])[0]?.id ?? "";
        this.draft = addChampion(this.draft, nextId);
        await this.render({ force: true });
        return;
      }
      case "remove": {
        this.#syncDrafts();
        const index = Number(target.closest("[data-index]")?.dataset.index);
        this.draft = removeChampion(this.draft, index);
        await this.render({ force: true });
        return;
      }
      case "pickImage": {
        this.#syncDrafts();
        const input = this.#form()?.elements.namedItem("background");
        pickImage(input?.value ?? this.draft.background, (value) => {
          if (!input) return;
          input.value = value;
          this.draft = { ...this.draft, background: value };
        });
        return;
      }
      case "openManualPicker": {
        this.#syncDrafts();
        const current = this.creationDraft.manuals.length ? this.creationDraft.manuals : deriveManualsFromSources(this.creationDraft.sources);
        new ManualPickerApp(current, async (manuals) => {
          this.creationDraft = normalizeCreationConfig({
            ...this.creationDraft,
            manuals,
            sources: resolveManualSources(manuals)
          });
          await setCreationConfig(this.creationDraft);
          await this.render({ force: true });
        }).render({ force: true });
        return;
      }
      case "openFactionMenu": {
        this.#syncDrafts();
        new FactionConfigApp(this.creationDraft, async (config) => {
          this.creationDraft = config;
          await setCreationConfig(config);
          await this.render({ force: true });
        }).render({ force: true });
        return;
      }
      case "openSpeciesClassMenu": {
        this.#syncDrafts();
        new SpeciesClassConfigApp(this.creationDraft, async (config) => {
          this.creationDraft = config;
          await setCreationConfig(config);
          await this.render({ force: true });
        }).render({ force: true });
        return;
      }
      case "pickCreationImage": {
        this.#syncDrafts();
        const key = target.dataset.key;
        if (!key || !CREATION_BACKDROP_KEYS.includes(key)) return;
        const input = this.#form()?.elements.namedItem(`backdrops.${key}.path`);
        pickImage(input?.value ?? this.creationDraft.backdrops[key].path, (value) => {
          if (!input) return;
          input.value = value;
          this.creationDraft = {
            ...this.creationDraft,
            backdrops: {
              ...this.creationDraft.backdrops,
              [key]: { ...this.creationDraft.backdrops[key], path: value }
            }
          };
        });
        return;
      }
      case "save": {
        this.#syncDrafts();
        await setConfig(this.draft);
        await setCreationConfig(this.creationDraft);
        ui.notifications.info(t("EPIC_SELECT.config.saved"));
        await this.close();
        return;
      }
      case "cancel": {
        await this.close();
      }
    }
  }
  /** Resolves a sidebar Actor drop and adds it to the draft roster. */
  async #onActorDrop(event) {
    const data = foundry.applications.ux.TextEditor.getDragEventData(event);
    const type = data.type ?? data.documentName;
    if (type !== "Actor") return;
    const uuid = typeof data.uuid === "string" ? data.uuid : "";
    const id = typeof data.id === "string" ? data.id : "";
    const resolved = uuid ? await foundry.utils.fromUuid(uuid) : null;
    const candidateId = resolved?.id ?? id;
    const actor = candidateId ? game.actors.get(candidateId) : void 0;
    if (!actor) {
      ui.notifications.warn(t("EPIC_SELECT.config.onlyWorldActors"));
      return;
    }
    this.#syncDrafts();
    const updated = addChampion(this.draft, actor.id);
    if (updated === this.draft) {
      ui.notifications.info(t("EPIC_SELECT.config.alreadyAdded", { name: actor.name }));
      return;
    }
    this.draft = updated;
    ui.notifications.info(t("EPIC_SELECT.config.dropped", { name: actor.name }));
    await this.render({ force: true });
  }
  #toggleDropTarget(event, active) {
    const fromEvent = event.currentTarget;
    const target = fromEvent instanceof HTMLElement && fromEvent.matches(DROP_SELECTOR) ? fromEvent : this.element?.querySelector(DROP_SELECTOR);
    target?.classList.toggle("is-drop-target", active);
  }
  /** Switches panels directly, without relying on Foundry's tab click internals. */
  #activateTab(tab) {
    this.activeTab = tab;
    this.element.querySelectorAll(".esc-config__tab[data-target]").forEach((button) => {
      const isActive = button.dataset.target === tab;
      button.classList.toggle("active", isActive);
      button.setAttribute("aria-pressed", String(isActive));
    });
    this.element.querySelectorAll(".esc-config__tabpanel[data-tab]").forEach((panel) => {
      panel.classList.toggle("active", panel.dataset.tab === tab);
    });
  }
  /** Reads both tab sections into the drafts before any action or save. */
  #syncDrafts() {
    this.draft = this.#readSelectionForm();
    this.creationDraft = this.#readCreationForm();
  }
  /** Reads the selection tab DOM into the normalized config shape. */
  #readSelectionForm() {
    const form = this.#form();
    if (!form) return normalizeConfig(this.draft);
    const data = new FormData(form);
    const value = (key) => data.get(key) ?? "";
    const framing = new Map(
      this.draft.champions.map((entry) => [entry.actorId, entry])
    );
    const champions = this.draft.champions.map((_, index) => {
      const actorId = String(value(`champions.${index}.actorId`)).trim();
      return {
        actorId,
        role: value(`champions.${index}.role`),
        artwork: value(`champions.${index}.artwork`),
        artworkY: framing.get(actorId)?.artworkY,
        artworkOpacity: framing.get(actorId)?.artworkOpacity,
        enabled: data.has(`champions.${index}.enabled`)
      };
    });
    return normalizeConfig({ background: value("background"), champions });
  }
  /** Reads the creation tab DOM into the normalized creation config shape. */
  #readCreationForm() {
    const form = this.#form();
    if (!form) return normalizeCreationConfig(this.creationDraft);
    const data = new FormData(form);
    const value = (key) => data.get(key) ?? "";
    const backdrops = Object.fromEntries(
      CREATION_BACKDROP_KEYS.map((key) => [key, {
        path: value(`backdrops.${key}.path`),
        y: value(`backdrops.${key}.y`),
        opacity: value(`backdrops.${key}.opacity`)
      }])
    );
    const manuals = this.creationDraft.manuals;
    const sources = resolveManualSources(manuals);
    return normalizeCreationConfig({
      ...this.creationDraft,
      startingLevel: value("startingLevel"),
      abilityMethod: value("abilityMethod"),
      abilityAdjustment: value("abilityAdjustment"),
      manuals,
      sources,
      backdrops
    });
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
  try {
    app ??= new SelectionConfigApp();
    await app.render({ force: true });
  } catch (error) {
    console.error(`${MODULE_ID} | Could not open configuration`, error);
    ui.notifications.error(t("EPIC_SELECT.errors.configOpenFailed", {
      error: error instanceof Error ? error.message : String(error)
    }));
  }
}
const ABILITY_KEYS = ["str", "dex", "con", "int", "wis", "cha"];
const ABILITY_ICONS = {
  str: "fa-solid fa-hand-fist",
  dex: "fa-solid fa-shoe-prints",
  con: "fa-solid fa-heart",
  int: "fa-solid fa-brain",
  wis: "fa-solid fa-eye",
  cha: "fa-solid fa-masks-theater"
};
const TRAIT_FIELDS = [
  ["gender", "EPIC_SELECT.traits.gender"],
  ["age", "EPIC_SELECT.traits.age"],
  ["height", "EPIC_SELECT.traits.height"],
  ["weight", "EPIC_SELECT.traits.weight"],
  ["eyes", "EPIC_SELECT.traits.eyes"],
  ["skin", "EPIC_SELECT.traits.skin"],
  ["hair", "EPIC_SELECT.traits.hair"],
  ["size", "EPIC_SELECT.traits.size"],
  ["alignment", "EPIC_SELECT.traits.alignment"],
  ["level", "EPIC_SELECT.traits.level"]
];
const FEATURE_TYPES = /* @__PURE__ */ new Set(["feat", "feature", "classfeature"]);
const INVENTORY_TYPES = /* @__PURE__ */ new Set([
  "weapon",
  "armor",
  "equipment",
  "consumable",
  "tool",
  "backpack",
  "loot",
  "treasure"
]);
function record$2(value) {
  return value && typeof value === "object" ? value : {};
}
function readPath(root, path) {
  return path.split(".").reduce((current, key) => record$2(current)[key], root);
}
function asText$1(value) {
  if (typeof value === "string") return value.trim();
  if (value && typeof value === "object") {
    const obj = record$2(value);
    for (const key of ["value", "public", "name", "label"]) {
      if (typeof obj[key] === "string" && obj[key].trim()) return obj[key].trim();
    }
  }
  return "";
}
function numeric(value, fallback = 0) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) return Number(value);
  return fallback;
}
function firstNumeric(...values) {
  for (const value of values) {
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) return Number(value);
  }
  return 0;
}
function signed(value) {
  return value >= 0 ? `+${value}` : `${value}`;
}
function modifier(score) {
  return Math.floor((score - 10) / 2);
}
function prettyLabel(key) {
  return key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim().replace(/\b\w/g, (letter) => letter.toUpperCase());
}
function extractDescription(system) {
  const root = record$2(system);
  const paths = [
    "details.biography.value",
    "details.biography.public",
    "details.biography",
    "details.description.value",
    "details.description",
    "details.history",
    "details.notes",
    "details.appearance",
    "biography.value",
    "biography.public",
    "biography",
    "description.value",
    "description",
    "notes",
    "history"
  ];
  for (const path of paths) {
    const text = asText$1(readPath(root, path));
    if (text) return text;
  }
  return "";
}
const FOUNDRY_REF_PATTERN = /@([A-Za-z]+)\[([^\]]*)\](?:\{([^}]*)\})?/g;
function stripMarkup(value) {
  return value.replace(/<[^>]*>/g, "").replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&#39;/gi, "'").trim();
}
function translateFoundryRefs(text, resolve) {
  return text.replace(FOUNDRY_REF_PATTERN, (_match, type, target, label) => {
    const explicit = label ? stripMarkup(label) : "";
    if (explicit) return explicit;
    const resolved = resolve?.(target.trim(), type)?.trim();
    if (resolved) return stripMarkup(resolved);
    const parts = target.trim().split(".");
    const tail = parts[parts.length - 1] ?? "";
    if (/^[a-z0-9]{16,}$/i.test(tail)) return prettyLabel(type);
    return prettyLabel(tail || type);
  });
}
function toPlainText(html, resolve) {
  return translateFoundryRefs(html, resolve).replace(/<br\s*\/?\s*>/gi, "\n").replace(/<\/(p|div|li|h[1-6])>/gi, "\n").replace(/<li[^>]*>/gi, "• ").replace(/<[^>]*>/g, "").replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&#39;/gi, "'").replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code))).replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
}
function itemList(actor) {
  const raw = record$2(actor).items;
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw[Symbol.iterator] === "function") {
    return [...raw];
  }
  return [];
}
function itemView(item, subtitle = "", resolve) {
  const system = record$2(item.system);
  const description = toPlainText(extractDescription(system), resolve);
  return {
    id: item.id ?? item.name ?? "",
    name: item.name ?? "",
    img: item.img ?? "",
    subtitle,
    description: description.length > 180 ? `${description.slice(0, 177)}…` : description
  };
}
function abilityScore(abilities, key) {
  const raw = abilities[key];
  return typeof raw === "number" ? raw : numeric(record$2(raw).value, 10);
}
function abilityModifier(abilities, key) {
  const raw = abilities[key];
  return typeof raw === "number" ? modifier(raw) : firstNumeric(record$2(raw).mod, modifier(abilityScore(abilities, key)));
}
function isProficient(value) {
  return value === true || numeric(value) > 0;
}
function getAbilities(system, options) {
  const abilities = record$2(system.abilities);
  const saves = record$2(system.saves);
  const views = ABILITY_KEYS.map((key) => {
    const raw = abilities[key];
    const score = abilityScore(abilities, key);
    const mod = abilityModifier(abilities, key);
    const obj = record$2(raw);
    const saveObj = record$2(saves[key]);
    const save = obj.save === void 0 ? firstNumeric(saveObj.save, saveObj.total, saveObj.value, mod) : numeric(obj.save, mod);
    const label = options.abilityLabel(key);
    const value = `${signed(mod)}`;
    return {
      key,
      label,
      score,
      modifier: signed(mod),
      save: signed(save),
      // dnd5e stores saving-throw proficiency in system.saves, not system.abilities.
      proficient: isProficient(saveObj.proficient) || isProficient(obj.proficient),
      isBest: false,
      icon: ABILITY_ICONS[key] ?? "",
      description: options.tooltip?.("ability", key, label, value) ?? ""
    };
  });
  const max = Math.max(...views.map((view) => view.score));
  for (const view of views) view.isBest = max > 10 && view.score >= max - 1;
  return views;
}
function getSaves(system, options) {
  const abilities = record$2(system.abilities);
  const saves = record$2(system.saves);
  const keys = Object.keys(saves).length ? Object.keys(saves) : [...ABILITY_KEYS];
  const abilityLabels = Object.fromEntries(
    ABILITY_KEYS.map((key) => [key, options.abilityLabel(key)])
  );
  return keys.map((key) => {
    const raw = saves[key] ?? abilities[key];
    const obj = record$2(raw);
    const fallback = abilityModifier(abilities, key);
    const value = typeof raw === "number" ? fallback : firstNumeric(obj.save, obj.total, obj.value, fallback);
    const label = abilityLabels[key] ?? options.abilityLabel(key);
    const display = signed(value);
    return {
      key,
      label,
      value: display,
      proficient: isProficient(obj.proficient) || isProficient(record$2(abilities[key]).proficient),
      icon: "",
      iconClass: ABILITY_ICONS[key] ?? "",
      description: options.tooltip?.("save", key, label, display) ?? ""
    };
  });
}
function getSkills(system, options) {
  const skills = record$2(system.skills);
  return Object.entries(skills).map(([key, raw]) => {
    const obj = record$2(raw);
    const total = typeof raw === "number" ? raw : firstNumeric(obj.total, obj.value);
    const label = options.skillLabel(key);
    const display = signed(total);
    return {
      key,
      label,
      value: display,
      proficient: isProficient(obj.proficient),
      icon: options.icon?.("skill", key) ?? "",
      iconClass: "",
      description: options.tooltip?.("skill", key, label, display) ?? ""
    };
  }).sort((a, b) => a.label.localeCompare(b.label));
}
function getTools(actor, options) {
  const system = record$2(record$2(actor).system);
  const tools = record$2(system.tools);
  const views = Object.entries(tools).map(([key, raw]) => {
    const obj = record$2(raw);
    const label = asText$1(obj.name) || options.skillLabel(key);
    const display = signed(firstNumeric(obj.total, obj.value, obj.bonus));
    return {
      key,
      label,
      value: display,
      proficient: isProficient(obj.proficient) || numeric(obj.value) > 0,
      icon: options.icon?.("tool", key) ?? "",
      iconClass: "",
      description: options.tooltip?.("tool", key, label, display) ?? ""
    };
  });
  for (const item of itemList(actor)) {
    if ((item.type ?? "").toLowerCase() !== "tool") continue;
    const obj = record$2(item.system);
    if (!isProficient(obj.proficient)) continue;
    const label = item.name ?? "";
    const display = signed(firstNumeric(obj.total, obj.bonus, numeric(obj.proficient) * 2));
    views.push({
      key: item.id ?? label,
      label,
      value: display,
      proficient: true,
      icon: item.img ?? "",
      iconClass: "",
      description: options.tooltip?.("tool", item.id ?? label, label, display) ?? ""
    });
  }
  const seen = /* @__PURE__ */ new Set();
  return views.filter((view) => view.label && !seen.has(view.label) && (seen.add(view.label), true)).sort((a, b) => a.label.localeCompare(b.label));
}
function getSummary(actor, resolveLabel) {
  const system = record$2(record$2(actor).system);
  const details = record$2(system.details);
  const items = itemList(actor);
  const itemName = (type) => items.find((item) => (item.type ?? "").toLowerCase() === type)?.name?.trim() ?? "";
  const values = [
    asText$1(details.species) || asText$1(details.race),
    asText$1(details.class) || itemName("class"),
    asText$1(details.subclass) || itemName("subclass"),
    asText$1(details.background)
  ];
  const seen = /* @__PURE__ */ new Set();
  return values.map((value) => resolveLabel(value)).filter((value) => value && !seen.has(value) && (seen.add(value), true));
}
function traitList(raw, keyLabel) {
  const obj = record$2(raw);
  const chosen = raw instanceof Set || Array.isArray(raw) ? [...raw] : typeof raw === "string" ? raw.split(/[;,]/) : obj.value instanceof Set || Array.isArray(obj.value) ? [...obj.value] : typeof obj.value === "string" ? obj.value.split(/[;,]/) : [];
  const labels = chosen.map((entry) => {
    const key = asText$1(entry) || (typeof entry === "string" ? entry.trim() : "");
    return key ? keyLabel(key) : "";
  }).filter(Boolean);
  const custom = asText$1(obj.custom);
  if (custom) labels.push(...custom.split(/[;]+/).map((part) => part.trim()).filter(Boolean));
  return unique(labels);
}
function unique(values) {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}
function joinUnique(values) {
  return unique(values).join(", ");
}
function getCreatureType(actor, options, resolveLabel) {
  const system = record$2(record$2(actor).system);
  const details = record$2(system.details);
  const raw = details.type;
  const obj = record$2(raw);
  const label = asText$1(obj.label);
  if (label) return resolveLabel(label);
  const value = asText$1(obj.value) || (typeof raw === "string" ? raw.trim() : "");
  const parts = [
    value ? options.traitLabel?.("creatureType", value) || resolveLabel(prettyLabel(value)) : "",
    asText$1(obj.subtype),
    asText$1(obj.custom)
  ].filter(Boolean);
  if (parts.length) return joinUnique(parts);
  const fallback = asText$1(details.species) || asText$1(details.race) || asText$1(record$2(actor).type);
  return fallback ? resolveLabel(prettyLabel(fallback)) : "";
}
function getSpeed(actor, options) {
  const system = record$2(record$2(actor).system);
  const movement = record$2(record$2(system.attributes).movement);
  const speeds = record$2(movement.speeds);
  const units = asText$1(movement.units) || asText$1(movement.unit);
  const labelOf = (key) => options.traitLabel?.("movement", key) || prettyLabel(key);
  const entries = [];
  for (const [key, raw] of Object.entries(speeds)) {
    const value = numeric(raw, 0);
    if (key !== "jump" && value > 0) entries.push(`${labelOf(key)} ${value}${units ? ` ${units}` : ""}`);
  }
  for (const key of ["walk", "burrow", "climb", "fly", "swim"]) {
    if (key in speeds) continue;
    const value = numeric(movement[key], 0);
    if (value > 0) entries.push(`${labelOf(key)} ${value}${units ? ` ${units}` : ""}`);
  }
  if (!entries.length) {
    const value = firstNumeric(movement.value, movement.speed, movement.base);
    if (value > 0) entries.push(`${value}${units ? ` ${units}` : ""}`);
  }
  const special = asText$1(movement.special);
  if (special) entries.push(special);
  return joinUnique(entries);
}
function getSenses(actor, options) {
  const system = record$2(record$2(actor).system);
  const attributes = record$2(system.attributes);
  const senses = record$2(attributes.senses);
  const ranges = record$2(senses.ranges);
  const units = asText$1(senses.units) || "";
  const labelOf = (key) => options.traitLabel?.("sense", key) || prettyLabel(key);
  const entries = [];
  for (const [key, raw] of Object.entries(ranges)) {
    const value = numeric(raw, 0);
    if (value > 0) entries.push(`${labelOf(key)} ${value}${units ? ` ${units}` : ""}`);
  }
  for (const key of ["darkvision", "blindsight", "tremorsense", "truesight"]) {
    if (key in ranges) continue;
    const value = numeric(senses[key], 0);
    if (value > 0) entries.push(`${labelOf(key)} ${value}${units ? ` ${units}` : ""}`);
  }
  const passive = firstNumeric(record$2(record$2(system.skills).prc).passive, attributes.passivePerception);
  if (passive > 0) {
    const label = options.traitLabel?.("passivePerception", "prc") || "Passive Perception";
    entries.push(`${label} ${passive}`);
  }
  const special = asText$1(senses.special);
  if (special) entries.push(special);
  return joinUnique(entries);
}
function getCharacter(actor, options, resolveLabel) {
  const system = record$2(record$2(actor).system);
  const traits = record$2(system.traits);
  const keyLabel = (kind) => (key) => options.traitLabel?.(kind, key) || resolveLabel(prettyLabel(key));
  const items = itemList(actor);
  const itemLabel = (key) => items.find((item) => item.id === key || item.name?.trim() === key)?.name?.trim() || "";
  const profLabel = (kind) => (key) => options.traitLabel?.(kind, key) || itemLabel(key) || resolveLabel(prettyLabel(key));
  const languages = record$2(traits.languages);
  const labels = record$2(languages.labels);
  const preparedLanguages = [
    ...Array.isArray(labels.languages) ? labels.languages : [],
    ...Array.isArray(labels.ranged) ? labels.ranged : []
  ].map((value) => resolveLabel(asText$1(value))).filter(Boolean);
  const rows = [
    ["EPIC_SELECT.character.creatureType", getCreatureType(actor, options, resolveLabel)],
    ["EPIC_SELECT.character.speed", getSpeed(actor, options)],
    ["EPIC_SELECT.character.senses", getSenses(actor, options)],
    ["EPIC_SELECT.character.resistances", joinUnique(traitList(traits.dr, keyLabel("damage")))],
    ["EPIC_SELECT.character.vulnerabilities", joinUnique(traitList(traits.dv, keyLabel("damage")))],
    ["EPIC_SELECT.character.weaponProf", joinUnique(traitList(traits.weaponProf, profLabel("weaponProf")))],
    ["EPIC_SELECT.character.armorProf", joinUnique(traitList(traits.armorProf, profLabel("armorProf")))],
    ["EPIC_SELECT.character.languages", preparedLanguages.length ? joinUnique(preparedLanguages) : joinUnique(traitList(languages, keyLabel("language")))]
  ];
  return rows.map(([labelKey, value]) => ({ labelKey, value }));
}
function getTraits(system, resolveLabel) {
  const details = record$2(system.details);
  const traitData = record$2(system.traits);
  const traits = [];
  for (const [key, labelKey] of TRAIT_FIELDS) {
    const raw = key === "size" ? traitData.size ?? details.size : details[key];
    let value = asText$1(raw);
    if (!value && raw !== void 0 && raw !== null && typeof raw !== "object") value = String(raw).trim();
    if (!value) continue;
    traits.push({ labelKey, value: resolveLabel(value) });
  }
  return traits;
}
const FEATURE_CATEGORY_ORDER = ["race", "class", "subclass", "background", "feat", "other"];
const FEATURE_CATEGORY_LABELS = {
  race: "EPIC_SELECT.features.race",
  class: "EPIC_SELECT.features.class",
  subclass: "EPIC_SELECT.features.subclass",
  background: "EPIC_SELECT.features.background",
  feat: "EPIC_SELECT.features.feat",
  other: "EPIC_SELECT.features.other"
};
function featureCategory(item) {
  const system = record$2(item.system);
  const typeValue = asText$1(record$2(system.type).value).toLowerCase();
  if (typeValue === "race" || typeValue === "species") return "race";
  if (typeValue === "class") return "class";
  if (typeValue === "subclass") return "subclass";
  if (typeValue === "background" || typeValue === "origin") return "background";
  if (typeValue === "feat") return "feat";
  const itemType = (item.type ?? "").toLowerCase();
  if (itemType === "race" || itemType === "background") return itemType === "race" ? "race" : "background";
  if (itemType === "class" || itemType === "subclass") return itemType;
  return "other";
}
function actorItemName(actor, types) {
  for (const type of types) {
    const found = itemList(actor).find((item) => (item.type ?? "").toLowerCase() === type);
    const name = found?.name?.trim();
    if (name) return name;
  }
  return "";
}
function featureGroupLabel(actor, key) {
  const system = record$2(record$2(actor).system);
  const details = record$2(system.details);
  switch (key) {
    case "race":
      return actorItemName(actor, ["race", "species"]) || asText$1(details.species) || asText$1(details.race);
    case "class":
      return actorItemName(actor, ["class"]) || asText$1(details.class);
    case "subclass":
      return actorItemName(actor, ["subclass"]) || asText$1(details.subclass);
    case "background":
      return actorItemName(actor, ["background"]) || asText$1(details.background);
    default:
      return "";
  }
}
function featProvenance(item) {
  const system = record$2(item.system);
  const type = record$2(system.type);
  const subtypeRaw = asText$1(type.subtype);
  const subtype = subtypeRaw.toLowerCase().replace(/[\s_-]+/g, "");
  const subtypeLabels = {
    origin: "Dote de origen",
    general: "Dote general",
    fightingstyle: "Estilo de combate",
    epicboon: "Don épico",
    boon: "Don épico",
    weaponmastery: "Maestría con armas"
  };
  const parts = [];
  if (subtype) {
    parts.push(subtypeLabels[subtype] ?? prettyLabel(subtypeRaw));
  }
  const requirements = asText$1(system.requirements) || asText$1(system.prerequisite);
  if (requirements) {
    parts.push(requirements);
  } else {
    const prereqLevel = numeric(record$2(system.prerequisites).level, 0);
    if (prereqLevel > 0) parts.push(`Nivel ${prereqLevel}`);
  }
  const typeValueRaw = asText$1(type.value);
  const typeValue = typeValueRaw.toLowerCase().replace(/[\s_-]+/g, "");
  if (typeValue && typeValue !== "feat" && !subtype) {
    parts.unshift(subtypeLabels[typeValue] ?? prettyLabel(typeValueRaw));
  }
  return parts.filter(Boolean).join(" · ");
}
function featureSubtitle(actor, item, category) {
  if (category === "feat") return featProvenance(item);
  const req = asText$1(record$2(item.system).requirements) || asText$1(record$2(record$2(item.system).prerequisites).level ? `Nivel ${numeric(record$2(record$2(item.system).prerequisites).level)}` : "");
  return req;
}
function getFeatures(actor, resolve) {
  const items = itemList(actor).filter((item) => FEATURE_TYPES.has((item.type ?? "").toLowerCase()));
  const features = items.map((item) => {
    const category = featureCategory(item);
    return itemView(item, featureSubtitle(actor, item, category) || prettyLabel(asText$1(record$2(record$2(item.system).type).value) || item.type || "feature"), resolve);
  }).sort((a, b) => a.name.localeCompare(b.name));
  const grouped = /* @__PURE__ */ new Map();
  for (const item of items) {
    const key = featureCategory(item);
    const view = itemView(item, featureSubtitle(actor, item, key), resolve);
    const bucket = grouped.get(key) ?? [];
    bucket.push(view);
    grouped.set(key, bucket);
  }
  const featureGroups = [];
  for (const key of FEATURE_CATEGORY_ORDER) {
    const bucket = grouped.get(key);
    if (!bucket?.length) continue;
    const named = featureGroupLabel(actor, key);
    featureGroups.push({
      key,
      labelKey: named ? "" : FEATURE_CATEGORY_LABELS[key] ?? FEATURE_CATEGORY_LABELS.other,
      label: named || "",
      items: bucket.sort((a, b) => a.name.localeCompare(b.name))
    });
  }
  for (const [key, bucket] of grouped.entries()) {
    if (FEATURE_CATEGORY_ORDER.includes(key) || !bucket.length) continue;
    featureGroups.push({
      key,
      labelKey: FEATURE_CATEGORY_LABELS.other,
      label: prettyLabel(key),
      items: bucket.sort((a, b) => a.name.localeCompare(b.name))
    });
  }
  return { features, featureGroups };
}
function getSpells(actor, resolve) {
  const spells = itemList(actor).filter((item) => (item.type ?? "").toLowerCase() === "spell");
  const cantrips = [];
  const grouped = /* @__PURE__ */ new Map();
  for (const item of spells) {
    const level = numeric(record$2(item.system).level);
    const view = itemView(item, level === 0 ? "Cantrip" : `Level ${level}`, resolve);
    if (level === 0) {
      cantrips.push(view);
      continue;
    }
    const bucket = grouped.get(level) ?? [];
    bucket.push(view);
    grouped.set(level, bucket);
  }
  const levels = [...grouped.entries()].sort(([a], [b]) => a - b).map(([level, entries]) => ({
    level,
    labelKey: "EPIC_SELECT.magic.level",
    spells: entries.sort((a, b) => a.name.localeCompare(b.name))
  }));
  return { cantrips: cantrips.sort((a, b) => a.name.localeCompare(b.name)), spells: levels };
}
const INVENTORY_CATEGORY_ORDER = [
  "weapon",
  "equipment",
  "consumable",
  "tool",
  "container",
  "loot"
];
const INVENTORY_CATEGORY_LABELS = {
  weapon: "EPIC_SELECT.inventory.weapons",
  equipment: "EPIC_SELECT.inventory.equipment",
  consumable: "EPIC_SELECT.inventory.consumables",
  tool: "EPIC_SELECT.inventory.tools",
  container: "EPIC_SELECT.inventory.containers",
  loot: "EPIC_SELECT.inventory.loot"
};
function inventoryCategory(item) {
  const type = (item.type ?? "").toLowerCase();
  if (type === "weapon") return "weapon";
  if (type === "equipment") {
    const armorType = asText$1(record$2(record$2(item.system).type).value).toLowerCase();
    if (["light", "medium", "heavy", "natural", "shield", "bonus", "trinket"].includes(armorType)) return "equipment";
    if (armorType === "armor") return "equipment";
    return "equipment";
  }
  if (type === "armor") return "equipment";
  if (type === "consumable") return "consumable";
  if (type === "tool") return "tool";
  if (type === "backpack" || type === "container") return "container";
  if (type === "loot" || type === "treasure") return "loot";
  return "loot";
}
function getInventory(actor, resolve) {
  const items = itemList(actor).filter((item) => INVENTORY_TYPES.has((item.type ?? "").toLowerCase()));
  const toView = (item) => {
    const system = record$2(item.system);
    const weightRaw = system.weight;
    return {
      ...itemView(item, prettyLabel(item.type ?? "item"), resolve),
      quantity: Math.max(1, numeric(system.quantity, 1)),
      weight: firstNumeric(weightRaw, record$2(weightRaw).value, 0),
      equipped: Boolean(system.equipped)
    };
  };
  const inventory = items.map(toView).sort((a, b) => Number(b.equipped) - Number(a.equipped) || a.name.localeCompare(b.name));
  const grouped = /* @__PURE__ */ new Map();
  for (const item of items) {
    const key = inventoryCategory(item);
    const bucket = grouped.get(key) ?? [];
    bucket.push(toView(item));
    grouped.set(key, bucket);
  }
  const inventoryGroups = [];
  for (const key of INVENTORY_CATEGORY_ORDER) {
    const bucket = grouped.get(key);
    if (!bucket?.length) continue;
    inventoryGroups.push({
      key,
      labelKey: INVENTORY_CATEGORY_LABELS[key] ?? "EPIC_SELECT.inventory.other",
      label: "",
      items: bucket.sort((a, b) => Number(b.equipped) - Number(a.equipped) || a.name.localeCompare(b.name))
    });
  }
  for (const [key, bucket] of grouped.entries()) {
    if (INVENTORY_CATEGORY_ORDER.includes(key) || !bucket.length) continue;
    inventoryGroups.push({
      key,
      labelKey: "EPIC_SELECT.inventory.other",
      label: prettyLabel(key),
      items: bucket.sort((a, b) => Number(b.equipped) - Number(a.equipped) || a.name.localeCompare(b.name))
    });
  }
  return { inventory, inventoryGroups };
}
function detectMagical(actor, cantrips, spells) {
  if (cantrips.length > 0 || spells.length > 0) return true;
  const system = record$2(record$2(actor).system);
  const spellcasting = asText$1(record$2(system.attributes).spellcasting);
  if (spellcasting) return true;
  const spellData = record$2(system.spells);
  for (const value of Object.values(spellData)) {
    const slot = record$2(value);
    if (numeric(slot.max, 0) > 0 || numeric(slot.override, 0) > 0) return true;
  }
  for (const item of itemList(actor)) {
    const type = (item.type ?? "").toLowerCase();
    if (type !== "class" && type !== "subclass") continue;
    const progression = asText$1(record$2(record$2(item.system).spellcasting).progression).toLowerCase();
    if (progression && progression !== "none") return true;
  }
  return false;
}
function buildActorDetail(actor, options, resolveLabel = (value) => value) {
  const system = record$2(record$2(actor).system);
  const resolve = options.resolveRef;
  const magic = getSpells(actor, resolve);
  const featureData = getFeatures(actor, resolve);
  const inventoryData = getInventory(actor, resolve);
  const isMagical = detectMagical(actor, magic.cantrips, magic.spells);
  return {
    description: toPlainText(extractDescription(system), resolve),
    summary: getSummary(actor, resolveLabel),
    character: getCharacter(actor, options, resolveLabel),
    traits: getTraits(system, resolveLabel),
    abilities: getAbilities(system, options),
    saves: getSaves(system, options),
    skills: getSkills(system, options),
    tools: getTools(actor, options),
    features: featureData.features,
    featureGroups: featureData.featureGroups,
    cantrips: magic.cantrips,
    spells: magic.spells,
    inventory: inventoryData.inventory,
    inventoryGroups: inventoryData.inventoryGroups,
    isMagical
  };
}
function createDraft() {
  return { factionId: "", speciesUuid: "" };
}
function visibleSteps(config) {
  return config.factions.length > 0 ? ["faction", "species"] : ["species"];
}
function withDraftFaction(draft, factionId) {
  return { ...draft, factionId };
}
function withDraftSpecies(draft, speciesUuid) {
  return { ...draft, speciesUuid };
}
function withValidDraftSpecies(draft, availableUuids) {
  return availableUuids.includes(draft.speciesUuid) ? draft : { ...draft, speciesUuid: "" };
}
function record$1(value) {
  return value && typeof value === "object" ? value : {};
}
function asText(value) {
  if (typeof value === "string") return value.trim();
  if (value && typeof value === "object") {
    const obj = value;
    if (typeof obj.value === "string") return obj.value.trim();
  }
  return "";
}
function asArray(value) {
  if (Array.isArray(value)) return value.map(record$1);
  if (value && typeof value[Symbol.iterator] === "function") {
    return [...value].map(record$1);
  }
  return [];
}
function asStringList(value) {
  if (Array.isArray(value)) {
    return value.filter((item) => typeof item === "string").map((item) => item.trim()).filter(Boolean);
  }
  if (value && typeof value === "object") {
    return Object.entries(value).filter(([, selected]) => Boolean(selected)).map(([key]) => key);
  }
  return [];
}
function itemUuid(entry) {
  if (typeof entry === "string") return entry.trim();
  const obj = record$1(entry);
  return String(obj.uuid ?? obj._id ?? "").trim();
}
function normRef(target) {
  const value = target.trim();
  return value.startsWith("Compendium.") ? value : `Compendium.${value}`;
}
function collectRefs(texts) {
  const refs = /* @__PURE__ */ new Set();
  for (const text of texts) {
    for (const match of text.matchAll(FOUNDRY_REF_PATTERN)) {
      const type = String(match[1] ?? "");
      const target = String(match[2] ?? "").trim();
      if (!target) continue;
      refs.add(target);
      if (type === "Compendium" && !target.startsWith("Compendium.")) refs.add(normRef(target));
    }
  }
  return [...refs];
}
async function resolveRefs(texts) {
  const refs = collectRefs(texts);
  const docs = /* @__PURE__ */ new Map();
  await Promise.all(refs.map(async (ref) => {
    try {
      const doc = await foundry.utils.fromUuid(ref);
      const name = String(record$1(doc).name ?? "").trim();
      if (name) {
        docs.set(ref, name);
        docs.set(normRef(ref), name);
      }
    } catch {
    }
  }));
  return (target) => docs.get(target.trim()) ?? docs.get(normRef(target)) ?? "";
}
function pretty(value) {
  return value.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim().replace(/\b\w/g, (l) => l.toUpperCase());
}
function factSize(system) {
  const size = asText(system.size) || asText(record$1(system.traits).size);
  return size ? pretty(size) : "";
}
function factSpeed(system) {
  const movement = record$1(record$1(system.attributes).movement);
  const units = asText(movement.units) || asText(movement.unit) || "ft";
  const parts = [];
  for (const [key, raw] of Object.entries(movement)) {
    const n = Number(raw);
    if (!Number.isFinite(n) || n <= 0 || key === "units" || key === "hover") continue;
    const label = key === "walk" ? "" : `${pretty(key)} `;
    parts.push(`${label}${n} ${units}`.trim());
  }
  const sensesSpeed = record$1(movement.speeds);
  for (const [key, raw] of Object.entries(sensesSpeed)) {
    const n = Number(raw);
    if (!Number.isFinite(n) || n <= 0) continue;
    const label = key === "walk" ? "" : `${pretty(key)} `;
    parts.push(`${label}${n} ${units}`.trim());
  }
  return [...new Set(parts)].join(", ");
}
function factSenses(system) {
  const senses = record$1(record$1(system.attributes).senses);
  const units = asText(senses.units) || "ft";
  const parts = [];
  for (const [key, raw] of Object.entries(senses)) {
    const n = Number(raw);
    if (!Number.isFinite(n) || n <= 0 || key === "units" || key === "special") continue;
    parts.push(`${pretty(key)} ${n} ${units}`);
  }
  const special = asText(senses.special);
  if (special) parts.push(special);
  return [...new Set(parts)].join(", ");
}
function factType(system) {
  const details = record$1(system.details);
  const type = record$1(details.type);
  return asText(type.value) || asText(type.subtype) || asText(details.type) || asText(details.race) || "";
}
function grantedTraitUuids(doc) {
  const data = record$1(doc);
  const system = record$1(data.system);
  const uuids = [];
  const seen = /* @__PURE__ */ new Set();
  for (const adv of asArray(system.advancement)) {
    const type = String(adv.type ?? "").trim();
    if (type && type !== "ItemGrant" && type !== "ItemChoice") continue;
    const config = record$1(adv.configuration);
    for (const item of [...asArray(config.items), ...asArray(adv.items)]) {
      const uuid = itemUuid(item);
      if (!uuid || seen.has(uuid)) continue;
      seen.add(uuid);
      uuids.push(uuid);
    }
  }
  return uuids;
}
function traitFromDocument(item, resolve) {
  const data = record$1(item);
  const name = String(data.name ?? "").trim();
  if (!name) return null;
  const system = record$1(data.system);
  const raw = asText(system.description?.value) || asText(system.description) || extractDescription(system);
  const descriptionText = toPlainText(raw, resolve).replace(/\s+/g, " ").trim();
  return {
    name,
    description: descriptionText.length > 600 ? `${descriptionText.slice(0, 597)}…` : descriptionText,
    img: cleanPath(data.img)
  };
}
function speciesDetailsFromDocument(doc, resolve = () => "") {
  const data = record$1(doc);
  const system = record$1(data.system);
  const rawDescription = asText(system.description?.value) || asText(system.description) || extractDescription(system);
  const description = toPlainText(rawDescription, resolve).trim();
  const traits = [];
  const seen = /* @__PURE__ */ new Set();
  for (const item of [...asArray(system.traits), ...asArray(system.features), ...asArray(data.items)]) {
    const trait = traitFromDocument(item, resolve);
    if (!trait || seen.has(trait.name)) continue;
    seen.add(trait.name);
    traits.push(trait);
  }
  for (const name of asStringList(system.traits)) {
    if (seen.has(name)) continue;
    seen.add(name);
    traits.push({ name, description: "", img: "" });
  }
  return {
    description,
    traits,
    facts: {
      size: factSize(system),
      speed: factSpeed(system),
      senses: factSenses(system),
      type: pretty(factType(system))
    }
  };
}
async function loadSpeciesDetails(uuid) {
  if (!uuid) return { description: "", traits: [], facts: { size: "", speed: "", senses: "", type: "" } };
  try {
    const doc = await foundry.utils.fromUuid(uuid);
    if (!doc) return { description: "", traits: [], facts: { size: "", speed: "", senses: "", type: "" } };
    const granted = grantedTraitUuids(doc);
    const fetched = await Promise.all(granted.map(async (ref) => {
      try {
        return await foundry.utils.fromUuid(ref);
      } catch {
        return null;
      }
    }));
    const texts = [];
    const system = record$1(record$1(doc).system);
    texts.push(asText(system.description?.value) || asText(system.description) || extractDescription(system));
    for (const item of [...asArray(system.traits), ...asArray(system.features), ...asArray(record$1(doc).items), ...fetched.filter(Boolean)]) {
      const sys = record$1(record$1(item).system);
      texts.push(asText(sys.description?.value) || asText(sys.description) || extractDescription(sys));
    }
    const resolve = await resolveRefs(texts);
    const details = speciesDetailsFromDocument(doc, resolve);
    const seen = new Set(details.traits.map((entry) => entry.name));
    for (const item of fetched) {
      const trait = traitFromDocument(item, resolve);
      if (!trait || seen.has(trait.name)) continue;
      seen.add(trait.name);
      details.traits.push(trait);
    }
    for (const item of fetched) {
      const trait = traitFromDocument(item, resolve);
      if (!trait) continue;
      const idx = details.traits.findIndex((t2) => t2.name === trait.name);
      if (idx >= 0 && !details.traits[idx].description && trait.description) details.traits[idx] = trait;
    }
    return details;
  } catch {
    return { description: "", traits: [], facts: { size: "", speed: "", senses: "", type: "" } };
  }
}
const EMPTY_DETAILS = { description: "", traits: [], facts: { size: "", speed: "", senses: "", type: "" } };
const BaseApp$1 = foundry.applications.api.HandlebarsApplicationMixin(foundry.applications.api.ApplicationV2);
class HeroCreationApp extends BaseApp$1 {
  static DEFAULT_OPTIONS = {
    id: `${MODULE_ID}-creation`,
    classes: ["epic-select", "epic-select-creation"],
    tag: "div",
    window: { frame: false, positioned: false, minimizable: false, resizable: false },
    position: { width: "100%", height: "100%" }
  };
  static PARTS = {
    main: { template: TEMPLATES.creation }
  };
  #config;
  #draft = createDraft();
  #step = "species";
  #species = [];
  #speciesDetails = EMPTY_DETAILS;
  #renderToken = 0;
  #onKeyDown = (event) => {
    if (event.key === "Escape") void this.close();
  };
  constructor() {
    super();
    this.#config = normalizeCreationConfig(getCreationConfig());
    const steps = visibleSteps(this.#config);
    this.#step = steps[0] ?? "species";
  }
  /** Insert at body level so zen-mode CSS can safely hide the normal Foundry UI. */
  async _insertElement(element) {
    document.body.appendChild(element);
  }
  async _preFirstRender() {
    document.addEventListener("keydown", this.#onKeyDown);
  }
  async _preClose() {
    document.removeEventListener("keydown", this.#onKeyDown);
    this.#renderToken++;
    if (instance$1 === this) instance$1 = null;
  }
  async _prepareContext() {
    const steps = visibleSteps(this.#config);
    if (!steps.includes(this.#step)) this.#step = steps[0] ?? "species";
    const faction = this.#config.factions.find((entry) => entry.id === this.#draft.factionId) ?? null;
    const factions = this.#config.factions.map((entry) => ({
      ...entry,
      selected: entry.id === this.#draft.factionId
    }));
    const backdropStyle = this.#step === "faction" ? factionBackdropStyle(faction, this.#config.backdrops.faction) : creationBackdropStyle(this.#config.backdrops.species);
    const species = this.#step === "species" ? playerSpecies(this.#config, this.#species, this.#draft.factionId).map((entry) => ({
      ...entry,
      displayImage: speciesImage(this.#config, entry),
      artwork: speciesArtworkImage(this.#config, entry),
      selected: entry.uuid === this.#draft.speciesUuid
    })) : [];
    const selectedSpecies = species.find((entry) => entry.selected) ?? null;
    const selectedSpeciesImage = selectedSpecies?.artwork ?? "";
    const previousStep = steps[steps.indexOf(this.#step) - 1] ?? null;
    const nextStep = steps[steps.indexOf(this.#step) + 1] ?? null;
    return {
      step: this.#step,
      isFactionStep: this.#step === "faction",
      isSpeciesStep: this.#step === "species",
      backdropStyle,
      hasFactions: steps.includes("faction"),
      factions,
      selectedFaction: faction,
      factionLogo: faction?.logo ?? "",
      hasSelection: this.#step === "faction" ? Boolean(faction) : Boolean(selectedSpecies),
      species,
      selectedSpecies,
      selectedSpeciesImage,
      speciesDescription: this.#speciesDetails.description,
      speciesTraits: this.#speciesDetails.traits,
      speciesFacts: this.#speciesDetails.facts,
      previousStep,
      nextStep,
      titleKey: this.#step === "faction" ? "EPIC_SELECT.creation.faction.title" : "EPIC_SELECT.creation.species.title"
    };
  }
  _onClickAction(_event, target) {
    switch (target.dataset.action) {
      case "selectFaction": {
        const id = target.dataset.id ?? "";
        if (!this.#config.factions.some((entry) => entry.id === id)) return;
        this.#draft = withDraftFaction(this.#draft, id);
        const available = playerSpecies(this.#config, this.#species, id).map((entry) => entry.uuid);
        this.#draft = withValidDraftSpecies(this.#draft, available);
        if (!this.#draft.speciesUuid) this.#speciesDetails = { description: "", traits: [], facts: { size: "", speed: "", senses: "", type: "" } };
        void this.render({ force: true });
        return;
      }
      case "selectSpecies": {
        const uuid = target.dataset.uuid ?? "";
        if (!this.#species.some((entry) => entry.uuid === uuid)) return;
        this.#draft = withDraftSpecies(this.#draft, uuid);
        this.#speciesDetails = EMPTY_DETAILS;
        void this.render({ force: true });
        this.#loadTraits(uuid);
        return;
      }
      case "nextStep": {
        const steps = visibleSteps(this.#config);
        const next = steps[steps.indexOf(this.#step) + 1] ?? null;
        if (!next) return;
        this.#step = next;
        void this.render({ force: true });
        return;
      }
      case "previousStep": {
        const steps = visibleSteps(this.#config);
        const previous = steps[steps.indexOf(this.#step) - 1] ?? null;
        if (!previous) return;
        this.#step = previous;
        void this.render({ force: true });
        return;
      }
    }
  }
  /** Loads trait details asynchronously so the first click paints immediately. */
  async #loadTraits(uuid) {
    const token = ++this.#renderToken;
    const details = await loadSpeciesDetails(uuid);
    if (token !== this.#renderToken || this.#draft.speciesUuid !== uuid) return;
    this.#speciesDetails = details;
    await this.render({ force: true });
  }
  /** Refreshes compendium species and validates the draft when opened. */
  async refreshSources() {
    this.#config = normalizeCreationConfig(getCreationConfig());
    this.#species = await getAvailableSpecies(this.#config.sources);
    const available = playerSpecies(this.#config, this.#species, this.#draft.factionId).map((entry) => entry.uuid);
    this.#draft = withValidDraftSpecies(this.#draft, available);
    if (this.#draft.factionId && !this.#config.factions.some((entry) => entry.id === this.#draft.factionId)) {
      this.#draft = withDraftFaction(this.#draft, "");
      this.#draft = withValidDraftSpecies(this.#draft, playerSpecies(this.#config, this.#species, "").map((entry) => entry.uuid));
    }
    const steps = visibleSteps(this.#config);
    if (!steps.includes(this.#step)) this.#step = steps[0] ?? "species";
    if (this.#draft.speciesUuid) await this.#loadTraits(this.#draft.speciesUuid);
    else await this.render({ force: true });
  }
}
let instance$1 = null;
function isHeroCreationOpen() {
  return instance$1 !== null;
}
async function openHeroCreation() {
  const isNew = instance$1 === null;
  instance$1 ??= new HeroCreationApp();
  if (isNew) await instance$1.refreshSources();
  await instance$1.render({ force: true });
}
const BaseApp = foundry.applications.api.HandlebarsApplicationMixin(foundry.applications.api.ApplicationV2);
const DETAIL_TABS = [
  { id: "identity", labelKey: "EPIC_SELECT.tabs.identity", icon: "fa-solid fa-address-card" },
  { id: "stats", labelKey: "EPIC_SELECT.tabs.stats", icon: "fa-solid fa-dumbbell" },
  { id: "features", labelKey: "EPIC_SELECT.tabs.features", icon: "fa-solid fa-star" },
  { id: "spells", labelKey: "EPIC_SELECT.tabs.spells", icon: "fa-solid fa-wand-magic-sparkles", magicalOnly: true },
  { id: "inventory", labelKey: "EPIC_SELECT.tabs.inventory", icon: "fa-solid fa-backpack" }
];
const UUID_TRAIT_KEYS = ["species", "race", "class", "subclass", "background", "alignment"];
const REF_PATTERN = /^[A-Za-z0-9_.-]{1,200}$/;
const DIAMOND_EDGE_PX = 36;
const DIAMOND_VISIBLE_MS = 3e3;
function record(value) {
  return value && typeof value === "object" ? value : {};
}
function configLabel(table, key) {
  const entry = record(table)[key];
  if (typeof entry === "string") return entry.trim();
  const obj = record(entry);
  for (const prop of ["label", "name"]) {
    if (typeof obj[prop] === "string" && obj[prop].trim()) return obj[prop].trim();
  }
  return "";
}
function languageLabel(table, key) {
  for (const [name, entry] of Object.entries(record(table))) {
    if (name === key) {
      const direct = configLabel({ [name]: entry }, name);
      if (direct) return direct;
    }
    const found = languageLabel(record(entry).children, key);
    if (found) return found;
  }
  return "";
}
function localized(key) {
  const value = game.i18n.localize(key);
  return value === key ? "" : value;
}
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
  #tab = "identity";
  #dialogOpen = false;
  #diamondTimer = null;
  #backdropDrag = null;
  /** Immediately applied framing while the world setting write is in flight. */
  #backdropFraming = /* @__PURE__ */ new Map();
  #onKeyDown = (event) => {
    if (event.key === "Escape" && !this.#dialogOpen && !isHeroCreationOpen()) void this.close();
  };
  #onPointerMove = (event) => {
    if (window.innerWidth - event.clientX <= DIAMOND_EDGE_PX) this.#revealDiamonds();
  };
  #onDiamondFocus = (event) => {
    if (event.target instanceof HTMLElement && event.target.closest(".esc-diamonds")) {
      this.#revealDiamonds();
    }
  };
  /** Starts a vertical-only drag when the pointer goes down on the backdrop. */
  #onBackdropPointerDown = (event) => {
    if (event.button !== 0 || !this.#selectedId) return;
    const target = event.target instanceof Element ? event.target : null;
    const banner = target?.closest(".esc-backdrop");
    const image = banner?.querySelector(".esc-backdrop__image");
    if (!banner || !image || target?.closest(".esc-backdrop__frame-btn, .esc-backdrop__controls")) return;
    const current = Number.parseFloat(image.style.backgroundPositionY);
    const startPosition = Number.isFinite(current) ? current : DEFAULT_ARTWORK_Y;
    event.preventDefault();
    image.setPointerCapture(event.pointerId);
    image.classList.add("is-dragging");
    this.#backdropDrag = {
      pointerId: event.pointerId,
      championId: this.#selectedId,
      startY: event.clientY,
      startPosition,
      position: startPosition,
      element: image
    };
  };
  /** Moves only the vertical framing of the dragged backdrop. */
  #onBackdropPointerMove = (event) => {
    const drag = this.#backdropDrag;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const height = drag.element.parentElement?.clientHeight || drag.element.clientHeight || 1;
    const next = drag.startPosition + (event.clientY - drag.startY) / height * 100;
    drag.position = Math.min(100, Math.max(0, Math.round(next)));
    drag.element.style.backgroundPositionY = `${drag.position}%`;
  };
  /** Persists the new vertical framing for this champion only. */
  #onBackdropPointerUp = (event) => {
    const drag = this.#backdropDrag;
    if (!drag || drag.pointerId !== event.pointerId) return;
    this.#backdropDrag = null;
    drag.element.classList.remove("is-dragging");
    if (drag.element.hasPointerCapture(event.pointerId)) {
      drag.element.releasePointerCapture(event.pointerId);
    }
    if (drag.position === drag.startPosition) return;
    this.#saveBackdropFraming({ y: drag.position }, drag.championId);
  };
  /** Updates the vertical or opacity preview and persists on release. */
  #onBackdropRange = (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) return;
    const isPosition = input.matches(".esc-backdrop__range");
    const isOpacity = input.matches(".esc-backdrop__opacity");
    if (!isPosition && !isOpacity) return;
    const banner = input.closest(".esc-backdrop");
    const image = banner?.querySelector(".esc-backdrop__image");
    if (!banner || !image) return;
    if (isPosition) {
      const y = clampBackdropY(Number(input.value));
      image.style.backgroundPositionY = `${y}%`;
      if (event.type === "change") this.#saveBackdropFraming({ y });
    } else {
      const opacity = clampBackdropOpacity(Number(input.value));
      image.style.opacity = `${opacity}%`;
      const output = banner.querySelector(".esc-backdrop__opacity-value");
      if (output) output.textContent = `${opacity}%`;
      if (event.type === "change") this.#saveBackdropFraming({ opacity });
    }
  };
  #saveBackdropFraming(change, championId = this.#selectedId) {
    if (!championId) return;
    const config = getConfig();
    const entry = config.champions.find((candidate) => candidate.actorId === championId);
    const current = this.#backdropFraming.get(championId) ?? {
      y: entry?.artworkY ?? DEFAULT_ARTWORK_Y,
      opacity: entry?.artworkOpacity ?? DEFAULT_ARTWORK_OPACITY
    };
    const next = { y: change.y ?? current.y, opacity: change.opacity ?? current.opacity };
    this.#backdropFraming.set(championId, next);
    const champions = config.champions.map(
      (candidate) => candidate.actorId === championId ? { ...candidate, artworkY: next.y, artworkOpacity: next.opacity } : candidate
    );
    void setConfig({ ...config, champions });
  }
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
    this.element?.removeEventListener("pointermove", this.#onPointerMove);
    this.element?.removeEventListener("focusin", this.#onDiamondFocus);
    this.element?.removeEventListener("pointerdown", this.#onBackdropPointerDown);
    this.element?.removeEventListener("pointermove", this.#onBackdropPointerMove);
    this.element?.removeEventListener("pointerup", this.#onBackdropPointerUp);
    this.element?.removeEventListener("pointercancel", this.#onBackdropPointerUp);
    this.element?.removeEventListener("input", this.#onBackdropRange);
    this.element?.removeEventListener("change", this.#onBackdropRange);
    delete this.element?.dataset.escDiamondsBound;
    delete this.element?.dataset.escBackdropBound;
    if (this.#diamondTimer !== null) {
      clearTimeout(this.#diamondTimer);
      this.#diamondTimer = null;
    }
    this.#dialogOpen = false;
  }
  /** Shows the fixed diamond rail and hides it again after 3 seconds. */
  #revealDiamonds() {
    const rail = this.element?.querySelector(".esc-diamonds");
    if (!rail) return;
    rail.classList.add("is-visible");
    if (this.#diamondTimer !== null) clearTimeout(this.#diamondTimer);
    this.#diamondTimer = setTimeout(() => {
      this.element?.querySelector(".esc-diamonds")?.classList.remove("is-visible");
      this.#diamondTimer = null;
    }, DIAMOND_VISIBLE_MS);
  }
  async _onRender(context, options) {
    await super._onRender(context, options);
    if (this.element.dataset.escBackdropBound !== "true") {
      this.element.addEventListener("pointerdown", this.#onBackdropPointerDown);
      this.element.addEventListener("pointermove", this.#onBackdropPointerMove);
      this.element.addEventListener("pointerup", this.#onBackdropPointerUp);
      this.element.addEventListener("pointercancel", this.#onBackdropPointerUp);
      this.element.addEventListener("input", this.#onBackdropRange);
      this.element.addEventListener("change", this.#onBackdropRange);
      this.element.dataset.escBackdropBound = "true";
    }
    if (this.element.dataset.escDiamondsBound !== "true") {
      this.element.addEventListener("pointermove", this.#onPointerMove);
      this.element.addEventListener("focusin", this.#onDiamondFocus);
      this.element.dataset.escDiamondsBound = "true";
      this.#revealDiamonds();
      return;
    }
    if (this.#diamondTimer !== null) this.#revealDiamonds();
  }
  #tabTitle() {
    switch (this.#tab) {
      case "identity":
        return t("EPIC_SELECT.tabs.identity");
      case "stats":
        return t("EPIC_SELECT.stats.title");
      case "features":
        return t("EPIC_SELECT.tabs.features");
      case "spells":
        return t("EPIC_SELECT.tabs.spells");
      case "inventory":
        return t("EPIC_SELECT.inventory.title");
    }
  }
  async _prepareContext() {
    const config = getConfig();
    const actors = [...game.actors];
    const champions = buildChampions(config, actors, this.#filter);
    if (!champions.some((champion2) => champion2.id === this.#selectedId)) {
      this.#selectedId = champions[0]?.id ?? null;
    }
    const champion = champions.find((entry) => entry.id === this.#selectedId) ?? null;
    const actor = champion ? actors.find((entry) => entry.id === champion.id) : void 0;
    const detail = champion && actor ? { ...champion, roleLabel: t(champion.roleLabelKey), sheet: await this.#prepareDetail(actor) } : null;
    const visibleTabs = DETAIL_TABS.filter((tab) => !tab.magicalOnly || detail?.sheet.isMagical);
    if (!visibleTabs.some((tab) => tab.id === this.#tab)) this.#tab = "identity";
    const framing = champion && this.#backdropFraming.get(champion.id);
    const backdrop = detail ? renderBackdrop({
      img: detail.img,
      y: framing?.y ?? champion?.artworkY ?? DEFAULT_ARTWORK_Y,
      opacity: framing?.opacity ?? champion?.artworkOpacity ?? DEFAULT_ARTWORK_OPACITY,
      title: this.#tabTitle(),
      hint: t("EPIC_SELECT.selection.backdropHint"),
      frameLabel: t("EPIC_SELECT.selection.backdropFrame"),
      doneLabel: t("EPIC_SELECT.selection.backdropDone"),
      upLabel: t("EPIC_SELECT.selection.backdropUp"),
      downLabel: t("EPIC_SELECT.selection.backdropDown"),
      opacityLabel: t("EPIC_SELECT.selection.backdropOpacity")
    }) : "";
    return {
      backgroundStyle: cssUrl(config.background || ASSETS.background),
      backdrop,
      filters: FILTERS.map((filter) => ({
        ...filter,
        label: t(filter.labelKey),
        active: this.#filter === filter.id
      })),
      champions: champions.map((entry) => ({
        ...entry,
        roleLabel: t(entry.roleLabelKey),
        active: entry.id === this.#selectedId
      })),
      tabs: visibleTabs.map((tab) => ({
        ...tab,
        label: t(tab.labelKey),
        active: this.#tab === tab.id
      })),
      tab: this.#tab,
      detail,
      custom: {
        img: ASSETS.customCharacter,
        title: t("EPIC_SELECT.selection.custom.title"),
        subtitle: t("EPIC_SELECT.selection.custom.subtitle")
      },
      labels: {
        character: t("EPIC_SELECT.character.title"),
        description: t("EPIC_SELECT.identity.description"),
        profile: t("EPIC_SELECT.identity.profile"),
        noDescription: t("EPIC_SELECT.identity.noDescription"),
        abilities: t("EPIC_SELECT.stats.abilities"),
        saves: t("EPIC_SELECT.stats.saves"),
        skills: t("EPIC_SELECT.stats.skills"),
        tools: t("EPIC_SELECT.stats.tools"),
        emptyStats: t("EPIC_SELECT.stats.empty"),
        score: t("EPIC_SELECT.stats.score"),
        modifier: t("EPIC_SELECT.stats.modifier"),
        save: t("EPIC_SELECT.stats.save"),
        features: t("EPIC_SELECT.magic.features"),
        cantrips: t("EPIC_SELECT.magic.cantrips"),
        spells: t("EPIC_SELECT.magic.spells"),
        emptyMagic: t("EPIC_SELECT.magic.empty"),
        emptyFeatures: t("EPIC_SELECT.features.empty"),
        emptySpells: t("EPIC_SELECT.spells.empty"),
        inventory: t("EPIC_SELECT.inventory.title"),
        emptyInventory: t("EPIC_SELECT.inventory.empty"),
        equipped: t("EPIC_SELECT.inventory.equipped"),
        quantity: t("EPIC_SELECT.inventory.quantity"),
        weight: t("EPIC_SELECT.inventory.weight"),
        none: t("EPIC_SELECT.common.none")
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
        await this.render({ force: true });
        return;
      }
      case "select": {
        const id = target.dataset.id ?? "";
        if (!id || id === this.#selectedId) return;
        this.#selectedId = id;
        await this.render({ force: true });
        return;
      }
      case "detail-tab": {
        const tab = target.dataset.tab;
        if (!DETAIL_TABS.some((entry) => entry.id === tab)) return;
        this.#tab = tab;
        this.#revealDiamonds();
        await this.render({ force: true });
        return;
      }
      case "frame-backdrop": {
        target.closest(".esc-backdrop")?.classList.toggle("is-framing");
        return;
      }
      case "frame-backdrop-done": {
        target.closest(".esc-backdrop")?.classList.remove("is-framing");
        return;
      }
      case "create": {
        await openHeroCreation();
        return;
      }
    }
  }
  /** Resolves UUID-based fields and @-codes, then projects the sheet. */
  async #prepareDetail(actor) {
    const system = record(actor.system);
    const details = { ...record(system.details) };
    const dnd5e = CONFIG.DND5E;
    const reference = (kind, key) => {
      if (kind === "ability" || kind === "save") return dnd5e?.abilities?.[key]?.reference ?? "";
      if (kind === "skill") return dnd5e?.skills?.[key]?.reference ?? "";
      return dnd5e?.tools?.[key]?.id ?? "";
    };
    const uuids = /* @__PURE__ */ new Set();
    const addRef = (value) => {
      if (typeof value === "string" && REF_PATTERN.test(value.trim())) uuids.add(value.trim());
    };
    for (const key of UUID_TRAIT_KEYS) addRef(details[key]);
    for (const key of Object.keys(dnd5e?.abilities ?? {})) addRef(reference("ability", key));
    for (const key of Object.keys(dnd5e?.skills ?? {})) addRef(reference("skill", key));
    for (const key of Object.keys(dnd5e?.tools ?? {})) addRef(reference("tool", key));
    for (const text of [
      extractDescription(system),
      ...[...actor.items ?? []].map((item) => extractDescription(record(item.system)))
    ]) {
      for (const match of text.matchAll(FOUNDRY_REF_PATTERN)) {
        const target = match[2].trim();
        addRef(target);
        if (match[1] === "Compendium" && !target.startsWith("Compendium.")) {
          addRef(`Compendium.${target}`);
        }
      }
    }
    const docs = /* @__PURE__ */ new Map();
    await Promise.all(
      [...uuids].map(async (uuid) => {
        try {
          const doc = await foundry.utils.fromUuid(uuid);
          if (doc) docs.set(uuid, record(doc));
        } catch {
        }
      })
    );
    const resolveRef = (target) => {
      const key = target.trim();
      for (const candidate of [key, `Compendium.${key}`]) {
        const name = docs.get(candidate)?.name;
        if (typeof name === "string") return name;
      }
      return "";
    };
    for (const key of UUID_TRAIT_KEYS) {
      const value = details[key];
      if (typeof value === "string" && docs.has(value.trim()) && resolveRef(value)) {
        details[key] = resolveRef(value);
      }
    }
    const toolIcons = {};
    for (const key of Object.keys(record(system.tools))) {
      const img = docs.get(reference("tool", key))?.img;
      if (typeof img === "string" && img) toolIcons[key] = img;
    }
    const icon = (kind, key) => kind === "skill" ? dnd5e?.skills?.[key]?.icon ?? "" : toolIcons[key] ?? "";
    const rulesText = (uuid) => {
      const doc = docs.get(uuid);
      if (!doc) return "";
      const raw = typeof doc.text === "string" && doc.text.trim() ? doc.text : extractDescription(record(doc.system));
      const plain = toPlainText(raw, resolveRef).replace(/\s+/g, " ");
      return plain.length > 220 ? `${plain.slice(0, 217)}…` : plain;
    };
    const hints = {
      ability: t("EPIC_SELECT.stats.tooltip.ability"),
      save: t("EPIC_SELECT.stats.tooltip.save"),
      skill: t("EPIC_SELECT.stats.tooltip.skill"),
      tool: t("EPIC_SELECT.stats.tooltip.tool")
    };
    const tooltip = (kind, key, label, value) => {
      const rules = rulesText(reference(kind, key));
      return `${hints[kind]}: ${label} (${value})${rules ? ` — ${rules}` : ""}`;
    };
    const traitLabel = (kind, key) => {
      switch (kind) {
        case "creatureType":
          return configLabel(dnd5e?.creatureTypes, key);
        case "movement":
          return configLabel(dnd5e?.movementTypes, key);
        case "sense":
          return configLabel(dnd5e?.senses, key);
        case "damage":
          if (key === "ALL") return localized("DND5E.DAMAGE.All") || t("EPIC_SELECT.character.all");
          return configLabel(dnd5e?.damageTypes, key) || localized(`DND5E.DAMAGE.Type.${key}`);
        case "condition":
          return configLabel(dnd5e?.conditionTypes, key) || localized(`DND5E.ConditionTypes.${key}`);
        case "weaponProf":
          return configLabel(dnd5e?.weaponProficiencies, key) || configLabel(dnd5e?.weaponTypes, key);
        case "armorProf":
          return configLabel(dnd5e?.armorProficiencies, key) || configLabel(dnd5e?.armorTypes, key);
        case "language":
          return languageLabel(dnd5e?.languages, key) || (key === "ALL" ? localized("DND5E.Language.All") : "");
        case "passivePerception": {
          const skill = configLabel(dnd5e?.skills, key);
          return skill ? `${skill} (${t("EPIC_SELECT.character.passive")})` : t("EPIC_SELECT.character.passivePerception");
        }
      }
    };
    const adapted = {
      id: actor.id,
      name: actor.name,
      img: actor.img,
      type: actor.type,
      system: { ...system, details },
      items: actor.items
    };
    return buildActorDetail(
      adapted,
      {
        abilityLabel: (key) => t(`EPIC_SELECT.abilities.${key}`),
        skillLabel: (key) => dnd5e?.skills?.[key]?.label?.trim() || prettyLabel(key),
        traitLabel,
        icon,
        tooltip,
        resolveRef
      },
      (value) => value
    );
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
