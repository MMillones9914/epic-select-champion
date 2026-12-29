/** GM menu for per-species class permissions using Foundry's core <multi-select> element. */
import { MODULE_ID, TEMPLATES } from "../constants.js";
import { normalizeCreationConfig, type CreationConfig } from "../data/creation-config.js";
import { effectiveSpeciesFaction, getAvailableSpecies, playerSpecies, type SpeciesOption } from "../data/factions.js";
import {
  allowedClassUuids,
  getAvailableClasses,
  withSpeciesClassChoices,
  withoutSpeciesClassChoices,
  type ClassOption,
} from "../data/species-classes.js";
import { t } from "../utils/i18n.js";

const BaseApp = foundry.applications.api.HandlebarsApplicationMixin(foundry.applications.api.ApplicationV2);
const MULTI_SELECT = 'multi-select[name^="speciesClasses."]';

interface MultiSelectElement extends HTMLElement {
  readonly name: string;
  readonly value: unknown;
}

export class SpeciesClassConfigApp extends BaseApp {
  static DEFAULT_OPTIONS = {
    id: `${MODULE_ID}-species-class-config`,
    classes: ["epic-select", "esc-species-class-config-app"],
    tag: "div",
    window: {
      title: "EPIC_SELECT.configCreation.speciesClassMenu.title",
      icon: "fa-solid fa-dna",
      resizable: true,
    },
    position: { width: 840, height: 700 },
  };

  static PARTS = {
    main: {
      template: TEMPLATES.speciesClassConfig,
    },
  };

  #draft: CreationConfig;
  #species: SpeciesOption[] = [];
  #classes: ClassOption[] = [];
  #cacheKey = "";
  #queue: Promise<void> = Promise.resolve();
  #onSave: (config: CreationConfig) => void | Promise<void>;

  constructor(config: CreationConfig, onSave: (config: CreationConfig) => void | Promise<void>) {
    super();
    this.#draft = normalizeCreationConfig(config);
    this.#onSave = onSave;
  }

  protected _canRender(): false | void {
    if (!game.user.isGM) throw new Error(t("EPIC_SELECT.errors.gmOnly"));
  }

  protected async _prepareContext(): Promise<Record<string, unknown>> {
    const key = this.#draft.sources.join("|");
    if (key !== this.#cacheKey) {
      const [species, classes] = await Promise.all([
        getAvailableSpecies(this.#draft.sources),
        getAvailableClasses(this.#draft.sources),
      ]);
      this.#species = species;
      this.#classes = classes;
      this.#cacheKey = key;
    }

    const factionNameById = new Map(this.#draft.factions.map((entry) => [entry.id, entry.name]));
    const species = playerSpecies(this.#draft, this.#species).map((entry) => {
      const allowed = new Set(allowedClassUuids(this.#draft, entry.uuid, this.#classes));
      const factionId = effectiveSpeciesFaction(this.#draft, entry.uuid);
      return {
        ...entry,
        factionName: this.#draft.factionsEnabled ? factionNameById.get(factionId) ?? "" : "",
        allowedCount: allowed.size,
        classes: this.#classes.map((klass) => ({
          uuid: klass.uuid,
          label: klass.packTitle ? `${klass.name} (${klass.packTitle})` : klass.name,
          selected: allowed.has(klass.uuid),
        })),
      };
    });

    return {
      species,
      speciesCount: species.length,
      classCount: this.#classes.length,
      hasFactions: this.#draft.factionsEnabled,
    };
  }

  protected async _onRender(context: unknown, options: unknown): Promise<void> {
    await super._onRender(context, options);

    // Core renders one tag per chosen class; make the entire tag removable (as dnd5e does).
    for (const select of Array.from(this.element.querySelectorAll<MultiSelectElement>(MULTI_SELECT))) {
      for (const tag of Array.from(select.querySelectorAll<HTMLElement>(".tag"))) {
        tag.classList.add("remove");
        tag.querySelector(":scope > span")?.classList.add("remove");
      }
      const counter = select.closest<HTMLElement>(".esc-species-class__row")
        ?.querySelector<HTMLElement>(".esc-species-class__count");
      if (counter) {
        select.addEventListener("change", () => {
          const value = Array.isArray(select.value) ? select.value.length : 0;
          counter.textContent = `${value}/${this.#classes.length}`;
        });
      }
    }
  }

  /** Serializes actions and re-renders so rapid clicks always see the previous render's DOM. */
  protected _onClickAction(_event: PointerEvent, target: HTMLElement): void {
    const action = target.dataset.action;
    if (!action) return;
    const id = target.dataset.id ?? "";
    this.#enqueue(async () => {
      switch (action) {
        case "enableAllSpecies": {
          this.#sync();
          this.#draft = withoutSpeciesClassChoices(this.#draft);
          await this.#refresh();
          return;
        }
        case "enableSpecies": {
          this.#sync();
          if (!id) return;
          this.#draft = normalizeCreationConfig({
            ...this.#draft,
            speciesClassExclusions: Object.fromEntries(
              Object.entries(this.#draft.speciesClassExclusions).filter(([key]) => key !== id),
            ),
          });
          await this.#refresh();
          return;
        }
        case "saveSpeciesClasses": {
          this.#sync();
          await this.#onSave(this.#draft);
          await this.close();
          return;
        }
        case "cancelSpeciesClasses":
          await this.close();
      }
    });
  }

  #enqueue(task: () => Promise<void>): void {
    this.#queue = this.#queue.then(task).catch((error) => {
      console.error(`${MODULE_ID} | Species class configuration error`, error);
    });
  }

  #refresh(): Promise<void> {
    return this.render({ force: true }).then(() => undefined);
  }

  /** Reads <multi-select> values directly: Foundry's custom elements are not in native FormData. */
  #sync(): void {
    const visible = new Set(playerSpecies(this.#draft, this.#species).map((entry) => entry.uuid));
    let draft = this.#draft;
    const selects = this.element ? Array.from(this.element.querySelectorAll<MultiSelectElement>(MULTI_SELECT)) : [];
    for (const select of selects) {
      const uuid = select.name.slice("speciesClasses.".length);
      if (!visible.has(uuid)) continue;
      const value = Array.isArray(select.value) ? select.value.map(String) : [];
      draft = withSpeciesClassChoices(draft, uuid, value, this.#classes);
    }
    this.#draft = draft;
  }
}
