/** GM menu for faction definitions and per-species faction assignment. */
import { MODULE_ID, TEMPLATES } from "../constants.js";
import { normalizeCreationConfig, UNASSIGNED_FACTION, type CreationConfig } from "../data/creation-config.js";
import { getAvailableSpecies, newFactionId, withoutFaction, withFaction, type SpeciesOption } from "../data/factions.js";
import { t } from "../utils/i18n.js";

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
    position: { width: 700, height: 680 },
  };

  static PARTS = {
    main: {
      template: TEMPLATES.factionConfig,
    },
  };

  #draft: CreationConfig;
  #species: SpeciesOption[] = [];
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
    this.#species = await getAvailableSpecies(this.#draft.sources);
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
      species,
      speciesCount: species.length,
    };
  }

  protected async _onClickAction(_event: PointerEvent, target: HTMLElement): Promise<void> {
    switch (target.dataset.action) {
      case "addFaction": {
        this.#sync();
        this.#draft = withFaction(this.#draft, {
          id: newFactionId(),
          name: t("EPIC_SELECT.configCreation.factionMenu.newFaction"),
          description: "",
        });
        await this.render({ force: true });
        return;
      }
      case "removeFaction": {
        this.#sync();
        const id = target.dataset.id ?? "";
        if (!id) return;
        this.#draft = withoutFaction(this.#draft, id);
        await this.render({ force: true });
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
  }

  /** Reads faction names/descriptions and species assignments before any action or save. */
  #sync(): void {
    const form = this.element?.querySelector("form");
    if (!form) return;
    const data = new FormData(form);
    const factions = this.#draft.factions.map((faction) => {
      const name = data.get(`factions.${faction.id}.name`);
      const description = data.get(`factions.${faction.id}.description`);
      return {
        ...faction,
        name: typeof name === "string" && name.trim() ? name.trim() : faction.name,
        description: typeof description === "string" ? description.trim() : faction.description,
      };
    });

    const speciesFactions: Record<string, string> = { ...this.#draft.speciesFactions };
    data.forEach((value, key) => {
      if (!key.startsWith("speciesFactions.")) return;
      speciesFactions[key.slice("speciesFactions.".length)] = String(value);
    });

    this.#draft = normalizeCreationConfig({ ...this.#draft, factions, speciesFactions });
  }
}
