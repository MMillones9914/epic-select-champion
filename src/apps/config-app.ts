import { MODULE_ID, TEMPLATES } from "../constants.js";
import {
  addChampion,
  cleanPath,
  normalizeConfig,
  removeChampion,
  type SelectionConfig,
} from "../data/config.js";
import { ROLES } from "../data/roles.js";
import { availableActors } from "../data/roster.js";
import { getConfig, setConfig } from "../settings.js";
import { t } from "../utils/i18n.js";

const BaseApp = foundry.applications.api.HandlebarsApplicationMixin(foundry.applications.api.ApplicationV2);
const DROP_SELECTOR = ".esc-config__section--roster";

/** GM window that edits every step of the selection flow. */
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
    position: { width: 760, height: 640 },
  };

  static PARTS = {
    main: { template: TEMPLATES.config, scrollable: [".esc-config__rows"] },
  };

  /** Unsaved edits live here so add/remove never discards form changes. */
  private draft: SelectionConfig = getConfig();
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

    return {
      background: this.draft.background,
      rows,
      actors,
      roles: ROLES,
      hasRows: rows.length > 0,
      hasActors: actors.length > 0,
      dropTitle: t("EPIC_SELECT.config.dropTitle"),
      dropHint: t("EPIC_SELECT.config.dropHint"),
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
  }

  protected async _onClickAction(_event: PointerEvent, target: HTMLElement): Promise<void> {
    switch (target.dataset.action) {
      case "add": {
        const draft = this.#readForm();
        const nextId = availableActors(draft, [...game.actors])[0]?.id ?? "";
        this.draft = addChampion(draft, nextId);
        await this.render({ force: true });
        return;
      }
      case "remove": {
        const index = Number(target.closest<HTMLElement>("[data-index]")?.dataset.index);
        this.draft = removeChampion(this.#readForm(), index);
        await this.render({ force: true });
        return;
      }
      case "pickImage": {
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

    const draft = this.#readForm();
    const updated = addChampion(draft, actor.id);
    if (updated === draft) {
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

  /** Reads the current DOM state into the normalized config shape. */
  #readForm(): SelectionConfig {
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
  app ??= new SelectionConfigApp();
  await app.render({ force: true });
}

/** Used by the settings menu, which constructs its own instance. */
export { SelectionConfigApp as ConfigMenuApp };
