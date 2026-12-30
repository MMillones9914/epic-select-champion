/** Player-facing hero creation wizard (faction selection step). */
import { MODULE_ID, TEMPLATES } from "../constants.js";
import { creationBackdropStyle, normalizeCreationConfig, type CreationConfig } from "../data/creation-config.js";
import { createDraft, visibleSteps, withDraftFaction, type CreationDraft } from "../data/creation-draft.js";
import { getCreationConfig } from "../settings.js";

const BaseApp = foundry.applications.api.HandlebarsApplicationMixin(foundry.applications.api.ApplicationV2);

export class HeroCreationApp extends BaseApp {
  static DEFAULT_OPTIONS = {
    id: `${MODULE_ID}-creation`,
    classes: ["epic-select", "epic-select-creation"],
    tag: "div",
    window: { frame: false, positioned: false, minimizable: false, resizable: false },
    position: { width: "100%", height: "100%" },
  };

  static PARTS = {
    main: { template: TEMPLATES.creation },
  };

  #config: CreationConfig;
  #draft: CreationDraft = createDraft();

  readonly #onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "Escape") void this.close();
  };

  constructor() {
    super();
    this.#config = normalizeCreationConfig(getCreationConfig());
  }

  /** Insert at body level so zen-mode CSS can safely hide the normal Foundry UI. */
  protected async _insertElement(element: HTMLElement): Promise<void> {
    document.body.appendChild(element);
  }

  protected async _preFirstRender(): Promise<void> {
    document.addEventListener("keydown", this.#onKeyDown);
  }

  protected async _preClose(): Promise<void> {
    document.removeEventListener("keydown", this.#onKeyDown);
    if (instance === this) instance = null;
  }

  protected async _prepareContext(): Promise<Record<string, unknown>> {
    const factions = this.#config.factions.map((entry) => ({
      ...entry,
      selected: entry.id === this.#draft.factionId,
    }));
    const selectedFaction = factions.find((entry) => entry.selected) ?? null;
    const count = factions.length;
    const factionSize = count <= 1 ? 230 : count === 2 ? 200 : count <= 4 ? 165 : 135;

    return {
      backdropStyle: creationBackdropStyle(this.#config.backdrops.faction),
      hasFactions: visibleSteps(this.#config).includes("faction"),
      factions,
      hasSelection: Boolean(selectedFaction),
      selectedFaction,
      factionSize,
    };
  }

  protected _onClickAction(_event: PointerEvent, target: HTMLElement): void {
    switch (target.dataset.action) {
      case "selectFaction": {
        const id = target.dataset.id ?? "";
        if (!this.#config.factions.some((entry) => entry.id === id)) return;
        this.#draft = withDraftFaction(this.#draft, id);
        void this.render({ force: true });
        return;
      }
      case "nextStep":
        // Subsequent steps are added in the following parts.
        return;
    }
  }
}

let instance: HeroCreationApp | null = null;

/** True while the hero-creation overlay is on screen (used to guard selection shortcuts). */
export function isHeroCreationOpen(): boolean {
  return instance !== null;
}

export async function openHeroCreation(): Promise<void> {
  instance ??= new HeroCreationApp();
  await instance.render({ force: true });
}
