import { MODULE_ID, TEMPLATES } from "../constants.js";
import {
  addChampion,
  cleanPath,
  normalizeConfig,
  removeChampion,
  type SelectionConfig,
} from "../data/config.js";
import {
  ABILITY_ADJUSTMENTS,
  ABILITY_METHODS,
  CREATION_BACKDROP_KEYS,
  getCreationConfigLabelKeys,
  normalizeCreationConfig,
  type CreationBackdropKey,
  type CreationConfig,
} from "../data/creation-config.js";
import { ROLES } from "../data/roles.js";
import { availableActors } from "../data/roster.js";
import { getConfig, getCreationConfig, setConfig, setCreationConfig } from "../settings.js";
import { t } from "../utils/i18n.js";

const BaseApp = foundry.applications.api.HandlebarsApplicationMixin(foundry.applications.api.ApplicationV2);
const DROP_SELECTOR = ".esc-config__section--roster";
const PACK_NAME = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_.-]+$/;
type ConfigTab = "selection" | "creation";
const CONFIG_TABS: ReadonlyArray<{ id: ConfigTab; icon: string }> = [
  { id: "selection", icon: "fa-solid fa-users" },
  { id: "creation", icon: "fa-solid fa-wand-magic-sparkles" },
];

/** GM window with two tabs: champion selection and hero-creation rules. */
export class SelectionConfigApp extends BaseApp {
  static DEFAULT_OPTIONS = {
    id: `${MODULE_ID}-config`,
    classes: ["epic-select", "epic-select-config"],
    tag: "div",
    window: {
      title: "EPIC_SELECT.config.title",
      icon: "fa-solid fa-crown",
      resizable: true,
    },
    position: { width: 780, height: 680 },
  };

  static PARTS = {
    main: {
      template: TEMPLATES.config,
      scrollable: [".esc-config__rows", ".esc-config__tabpanel--creation"],
    },
  };

  /** Unsaved edits live here so add/remove never discards form changes. */
  private draft: SelectionConfig = getConfig();
  private creationDraft: CreationConfig = getCreationConfig();
  private activeTab: ConfigTab = "selection";
  private drop: FoundryApi.DragDropController | null = null;

  protected _canRender(): false | void {
    if (!game.user.isGM) throw new Error(t("EPIC_SELECT.errors.gmOnly"));
  }

  protected async _prepareContext(): Promise<Record<string, unknown>> {
    const actors = [...game.actors];
    const rows = this.draft.champions.map((entry, index) => {
      const actor = actors.find((candidate) => candidate.id === entry.actorId);
      return {
        ...entry,
        index,
        name: actor?.name ?? t("EPIC_SELECT.config.missingActor", { id: entry.actorId }),
        missing: !actor,
      };
    });

    const sources = new Set(this.creationDraft.sources);
    const availablePacks = (game.packs ? [...game.packs] : [])
      .map((pack) => String(pack.metadata?.id ?? pack.collection ?? "").trim())
      .filter((name) => PACK_NAME.test(name) && !sources.has(name))
      .sort((a, b) => a.localeCompare(b));

    const creationBackdrops = CREATION_BACKDROP_KEYS.map((key) => {
      const info = getCreationConfigLabelKeys(key);
      return {
        key,
        icon: info.icon,
        label: t(info.labelKey),
        ...this.creationDraft.backdrops[key],
      };
    });

    const tabs = Object.fromEntries(
      CONFIG_TABS.map((entry) => [entry.id, {
        id: entry.id,
        label: t(`EPIC_SELECT.config.tabs.${entry.id}`),
        icon: entry.icon,
        active: this.activeTab === entry.id,
      }]),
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
      availablePacks,
      creationBackdrops,
    };
  }

  /** Binds the actor drop zone once per rendered DOM element. */
  protected async _onRender(context: unknown, options: unknown): Promise<void> {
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
        },
      },
    });
    this.drop.bind(this.element);
    this.element.dataset.escDropBound = "true";
    this.#activateTab(this.activeTab);
  }

  protected async _onClickAction(_event: PointerEvent, target: HTMLElement): Promise<void> {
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
        const index = Number(target.closest<HTMLElement>("[data-index]")?.dataset.index);
        this.draft = removeChampion(this.draft, index);
        await this.render({ force: true });
        return;
      }
      case "pickImage": {
        this.#syncDrafts();
        const input = this.#form()?.elements.namedItem("background") as HTMLInputElement | null;
        new foundry.applications.apps.FilePicker({
          type: "image",
          callback: (path: unknown) => {
            const value = cleanPath(path);
            if (!value || !input) return;
            input.value = value;
            this.draft = { ...this.draft, background: value };
          },
        }).render(true);
        return;
      }
      case "addSource": {
        this.#syncDrafts();
        const form = this.#form();
        const data = form ? new FormData(form) : null;
        const custom = typeof data?.get("newSourceCustom") === "string"
          ? String(data.get("newSourceCustom")).trim()
          : "";
        const selected = typeof data?.get("newSourcePack") === "string"
          ? String(data.get("newSourcePack")).trim()
          : "";
        const candidate = custom || selected;
        if (!PACK_NAME.test(candidate)) {
          ui.notifications.warn(t("EPIC_SELECT.configCreation.invalidSource"));
          return;
        }
        if (this.creationDraft.sources.includes(candidate)) {
          ui.notifications.info(t("EPIC_SELECT.configCreation.sourceExists", { name: candidate }));
          return;
        }
        this.creationDraft = {
          ...this.creationDraft,
          sources: [...this.creationDraft.sources, candidate].sort((a, b) => a.localeCompare(b)),
        };
        await this.render({ force: true });
        return;
      }
      case "removeSource": {
        this.#syncDrafts();
        const source = target.dataset.source ?? "";
        this.creationDraft = {
          ...this.creationDraft,
          sources: this.creationDraft.sources.filter((candidate) => candidate !== source),
        };
        await this.render({ force: true });
        return;
      }
      case "pickCreationImage": {
        this.#syncDrafts();
        const key = target.dataset.key as CreationBackdropKey | undefined;
        if (!key || !CREATION_BACKDROP_KEYS.includes(key)) return;
        const input = this.#form()?.elements.namedItem(`backdrops.${key}.path`) as HTMLInputElement | null;
        new foundry.applications.apps.FilePicker({
          type: "image",
          callback: (path: unknown) => {
            const value = cleanPath(path);
            if (!value || !input) return;
            input.value = value;
            this.creationDraft = {
              ...this.creationDraft,
              backdrops: {
                ...this.creationDraft.backdrops,
                [key]: { ...this.creationDraft.backdrops[key], path: value },
              },
            };
          },
        }).render(true);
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
  async #onActorDrop(event: DragEvent): Promise<void> {
    const data = foundry.applications.ux.TextEditor.getDragEventData(event);
    const type = data.type ?? data.documentName;
    if (type !== "Actor") return;

    const uuid = typeof data.uuid === "string" ? data.uuid : "";
    const id = typeof data.id === "string" ? data.id : "";
    const resolved = uuid ? await foundry.utils.fromUuid(uuid) : null;
    const candidateId = resolved?.id ?? id;
    const actor = candidateId ? game.actors.get(candidateId) : undefined;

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

  #toggleDropTarget(event: DragEvent, active: boolean): void {
    const fromEvent = event.currentTarget;
    const target = fromEvent instanceof HTMLElement && fromEvent.matches(DROP_SELECTOR)
      ? fromEvent
      : this.element?.querySelector<HTMLElement>(DROP_SELECTOR);
    target?.classList.toggle("is-drop-target", active);
  }

  /** Switches panels directly, without relying on Foundry's tab click internals. */
  #activateTab(tab: ConfigTab): void {
    this.activeTab = tab;
    this.element.querySelectorAll<HTMLElement>(".esc-config__tab[data-target]").forEach((button) => {
      const isActive = button.dataset.target === tab;
      button.classList.toggle("active", isActive);
      button.setAttribute("aria-pressed", String(isActive));
    });
    this.element.querySelectorAll<HTMLElement>(".esc-config__tabpanel[data-tab]").forEach((panel) => {
      panel.classList.toggle("active", panel.dataset.tab === tab);
    });
  }

  /** Reads both tab sections into the drafts before any action or save. */
  #syncDrafts(): void {
    this.draft = this.#readSelectionForm();
    this.creationDraft = this.#readCreationForm();
  }

  /** Reads the selection tab DOM into the normalized config shape. */
  #readSelectionForm(): SelectionConfig {
    const form = this.#form();
    if (!form) return normalizeConfig(this.draft);
    const data = new FormData(form);
    const value = (key: string): unknown => data.get(key) ?? "";

    // Keep the per-champion framing adjusted in the picker (position and opacity).
    const framing = new Map(
      this.draft.champions.map((entry) => [entry.actorId, entry]),
    );
    const champions = this.draft.champions.map((_, index) => {
      const actorId = String(value(`champions.${index}.actorId`)).trim();
      return {
        actorId,
        role: value(`champions.${index}.role`),
        artwork: value(`champions.${index}.artwork`),
        artworkY: framing.get(actorId)?.artworkY,
        artworkOpacity: framing.get(actorId)?.artworkOpacity,
        enabled: data.has(`champions.${index}.enabled`),
      };
    });

    return normalizeConfig({ background: value("background"), champions });
  }

  /** Reads the creation tab DOM into the normalized creation config shape. */
  #readCreationForm(): CreationConfig {
    const form = this.#form();
    if (!form) return normalizeCreationConfig(this.creationDraft);
    const data = new FormData(form);
    const value = (key: string): unknown => data.get(key) ?? "";
    const backdrops = Object.fromEntries(
      CREATION_BACKDROP_KEYS.map((key) => [key, {
        path: value(`backdrops.${key}.path`),
        y: value(`backdrops.${key}.y`),
        opacity: value(`backdrops.${key}.opacity`),
      }]),
    );

    return normalizeCreationConfig({
      ...this.creationDraft,
      startingLevel: value("startingLevel"),
      abilityMethod: value("abilityMethod"),
      abilityAdjustment: value("abilityAdjustment"),
      factionsEnabled: data.has("factionsEnabled"),
      backdrops,
    });
  }

  #form(): HTMLFormElement | null {
    return this.element?.querySelector("form") ?? null;
  }
}

let app: SelectionConfigApp | null = null;

/** Opens (or refreshes) the single configuration window. */
export async function openConfig(): Promise<void> {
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
      error: error instanceof Error ? error.message : String(error),
    }));
  }
}

/** Used by the settings menu, which constructs its own instance. */
export { SelectionConfigApp as ConfigMenuApp };
