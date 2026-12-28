/** Dedicated GM menu to pick whole manuals (packages) as creation content sources. */
import { MODULE_ID, TEMPLATES } from "../constants.js";
import { MANUAL_SCOPE } from "../data/creation-config.js";
import { getInstalledManuals } from "../data/manuals.js";
import { t } from "../utils/i18n.js";

const BaseApp = foundry.applications.api.HandlebarsApplicationMixin(foundry.applications.api.ApplicationV2);

export class ManualPickerApp extends BaseApp {
  static DEFAULT_OPTIONS = {
    id: `${MODULE_ID}-manual-picker`,
    classes: ["epic-select", "esc-manual-picker-app"],
    tag: "div",
    window: {
      title: "EPIC_SELECT.configCreation.manualPicker.title",
      icon: "fa-solid fa-book-open",
      resizable: true,
    },
    position: { width: 520, height: 600 },
  };

  static PARTS = {
    main: {
      template: TEMPLATES.manualPicker,
      scrollable: [".esc-manual-picker__list"],
    },
  };

  #selected: string[];
  #onConfirm: (manuals: string[]) => void | Promise<void>;

  constructor(selected: readonly string[], onConfirm: (manuals: string[]) => void | Promise<void>) {
    super();
    this.#selected = [...selected];
    this.#onConfirm = onConfirm;
  }

  protected _canRender(): false | void {
    if (!game.user.isGM) throw new Error(t("EPIC_SELECT.errors.gmOnly"));
  }

  protected async _prepareContext(): Promise<Record<string, unknown>> {
    return { manuals: getInstalledManuals(this.#selected) };
  }

  protected async _onClickAction(_event: PointerEvent, target: HTMLElement): Promise<void> {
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

  #readCheckedManuals(data: FormData): string[] {
    const manuals: string[] = [];
    data.forEach((_value, key) => {
      if (!key.startsWith("manuals.")) return;
      const scope = key.slice("manuals.".length);
      if (MANUAL_SCOPE.test(scope)) manuals.push(scope);
    });
    return manuals;
  }
}
