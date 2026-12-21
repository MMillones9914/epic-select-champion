import { ASSETS, MODULE_ID, TEMPLATES } from "../constants.js";
import { cssUrl } from "../data/config.js";
import { FILTERS, type RoleFilter } from "../data/roles.js";
import { buildChampions } from "../data/roster.js";
import { getConfig } from "../settings.js";
import { t } from "../utils/i18n.js";

const BaseApp = foundry.applications.api.HandlebarsApplicationMixin(foundry.applications.api.ApplicationV2);

/** Frameless, viewport-wide champion picker: nothing else of Foundry stays visible. */
export class SelectionApp extends BaseApp {
  static DEFAULT_OPTIONS = {
    id: `${MODULE_ID}-selection`,
    classes: ["epic-select", "epic-select-selection"],
    tag: "div",
    window: { frame: false, positioned: false, minimizable: false, resizable: false },
    position: { width: "100%", height: "100%" },
  };

  static PARTS = {
    main: { template: TEMPLATES.selection, scrollable: [".esc-selection__roster"] },
  };

  #filter: RoleFilter = "all";
  #selectedId: string | null = null;
  readonly #onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "Escape") void this.close();
  };

  protected _canRender(): false | void {
    if (!game.user.isGM) throw new Error(t("EPIC_SELECT.errors.gmOnly"));
  }

  /** Insert at body level so the zen-mode CSS can safely hide the normal Foundry UI. */
  protected async _insertElement(element: HTMLElement): Promise<void> {
    document.body.appendChild(element);
  }

  protected async _preFirstRender(): Promise<void> {
    document.body.classList.add("epic-select-active");
    document.addEventListener("keydown", this.#onKeyDown);
  }

  protected async _preClose(): Promise<void> {
    document.body.classList.remove("epic-select-active");
    document.removeEventListener("keydown", this.#onKeyDown);
  }

  protected async _prepareContext(): Promise<Record<string, unknown>> {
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
        active: this.#filter === filter.id,
      })),
      champions: champions.map((champion) => ({
        ...champion,
        roleLabel: t(champion.roleLabelKey),
        active: champion.id === this.#selectedId,
      })),
      detail: detail ? { ...detail, roleLabel: t(detail.roleLabelKey) } : null,
      custom: {
        img: ASSETS.customCharacter,
        title: t("EPIC_SELECT.selection.custom.title"),
        subtitle: t("EPIC_SELECT.selection.custom.subtitle"),
      },
      title: t("EPIC_SELECT.selection.title"),
      subtitle: t("EPIC_SELECT.selection.subtitle"),
      closeLabel: t("EPIC_SELECT.selection.close"),
      placeholder: t("EPIC_SELECT.selection.detailPlaceholder"),
      emptyRoster: t("EPIC_SELECT.selection.emptyRoster"),
    };
  }

  protected async _onClickAction(_event: PointerEvent, target: HTMLElement): Promise<void> {
    switch (target.dataset.action) {
      case "close": {
        await this.close();
        return;
      }
      case "filter": {
        const role = target.dataset.role;
        if (!FILTERS.some((filter) => filter.id === role)) return;
        this.#filter = role as RoleFilter;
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
        // Let Foundry bring the dialog to the front while the zen overlay is open.
        const root = this.element;
        root.style.setProperty("z-index", "1", "important");
        try {
          await foundry.applications.api.DialogV2.prompt({
            window: { title: t("EPIC_SELECT.selection.custom.dialogTitle") },
            content: `<p>${t("EPIC_SELECT.selection.custom.dialogContent")}</p>`,
            modal: true,
            ok: { label: t("EPIC_SELECT.selection.custom.ok") },
          });
        } finally {
          root.style.removeProperty("z-index");
        }
        return;
      }
    }
  }
}

let instance: SelectionApp | null = null;

/** Guards and opens the zen-mode picker. */
export async function openSelection(): Promise<void> {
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

export async function closeSelection(): Promise<void> {
  await instance?.close();
}
