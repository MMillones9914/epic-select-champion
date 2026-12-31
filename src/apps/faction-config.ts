/** GM menu for faction definitions, icons and per-species faction assignment. */
import { MODULE_ID, TEMPLATES } from "../constants.js";
import { cleanPath } from "../data/config.js";
import { normalizeCreationConfig, UNASSIGNED_FACTION, type CreationConfig } from "../data/creation-config.js";
import { getAvailableSpecies, newFactionId, withoutFaction, withFaction, type SpeciesOption } from "../data/factions.js";
import { t } from "../utils/i18n.js";
import { pickImage } from "../utils/file-picker.js";

const BaseApp = foundry.applications.api.HandlebarsApplicationMixin(foundry.applications.api.ApplicationV2);

export class FactionConfigApp extends BaseApp {
  static DEFAULT_OPTIONS = {
    id: `${MODULE_ID}-faction-config`,
    classes: ["epic-select", "esc-faction-config-app"],
    tag: "div",
    window: {
      title: "EPIC_SELECT.configCreation.factionMenu.title",
      icon: "fa-solid fa-banner",
      resizable: true,
    },
    position: { width: 740, height: 680 },
  };

  static PARTS = {
    main: {
      template: TEMPLATES.factionConfig,
    },
  };

  #draft: CreationConfig;
  #species: SpeciesOption[] = [];
  #speciesKey = "";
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
    // Cache by source set so adding/removing factions never waits on compendium indexes.
    const key = this.#draft.sources.join("|");
    if (key !== this.#speciesKey) {
      this.#species = await getAvailableSpecies(this.#draft.sources);
      this.#speciesKey = key;
    }

    const defaultFaction = this.#draft.factions[0]?.id ?? "";
    const species = this.#species.map((entry) => {
      const assigned = Object.prototype.hasOwnProperty.call(this.#draft.speciesFactions, entry.uuid)
        ? this.#draft.speciesFactions[entry.uuid]
        : defaultFaction;
      const faction = this.#draft.factions.some((item) => item.id === assigned)
        ? assigned
        : UNASSIGNED_FACTION;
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
      speciesCount: species.length,
    };
  }

  /** Serializes actions and renders so rapid clicks always see the previous render's DOM. */
  protected _onClickAction(_event: PointerEvent, target: HTMLElement): void {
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
            background: "",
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
          const input = this.element?.querySelector<HTMLInputElement>(`input[name="factions.${id}.${field}"]`);
          const current = input?.value ?? this.#draft.factions.find((entry) => entry.id === id)?.[field] ?? "";
          pickImage(current, (value) => {
            if (input) input.value = value;
            this.#enqueue(async () => {
              this.#sync();
              this.#draft = normalizeCreationConfig({
                ...this.#draft,
                factions: this.#draft.factions.map((entry) =>
                  entry.id === id ? { ...entry, [field]: value } : entry
                ),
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

  #enqueue(task: () => Promise<void>): void {
    this.#queue = this.#queue.then(task).catch((error) => {
      console.error(`${MODULE_ID} | Faction configuration error`, error);
    });
  }

  #refresh(): Promise<void> {
    return this.render({ force: true }).then(() => undefined);
  }

  /** Reads faction names, descriptions, image paths and species assignments. */
  #sync(): void {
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
        background: cleanPath(background),
      };
    });

    const speciesFactions: Record<string, string> = { ...this.#draft.speciesFactions };
    data.forEach((value, key) => {
      if (!key.startsWith("speciesFactions.")) return;
      speciesFactions[key.slice("speciesFactions.".length)] = String(value);
    });

    this.#draft = normalizeCreationConfig({
      ...this.#draft,
      factions,
      speciesFactions,
      showUnassignedSpecies: data.has("showUnassignedSpecies"),
    });
  }
}
