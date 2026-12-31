/** Player-facing hero creation wizard (faction and species steps). */
import { MODULE_ID, TEMPLATES } from "../constants.js";
import {
  creationBackdropStyle,
  factionBackdropStyle,
  normalizeCreationConfig,
  type CreationConfig,
} from "../data/creation-config.js";
import {
  createDraft,
  visibleSteps,
  withDraftFaction,
  withDraftSpecies,
  withValidDraftSpecies,
  type CreationDraft,
  type CreationStep,
} from "../data/creation-draft.js";
import { getAvailableSpecies, playerSpecies, type SpeciesOption } from "../data/factions.js";
import { speciesArtworkImage, speciesImage } from "../data/species-classes.js";
import { loadSpeciesDetails, type SpeciesDetailsView } from "../data/species-traits.js";

const EMPTY_DETAILS: SpeciesDetailsView = { description: "", traits: [], facts: { size: "", speed: "", senses: "", type: "" } };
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
  #step: CreationStep = "species";
  #species: SpeciesOption[] = [];
  #speciesDetails: SpeciesDetailsView = EMPTY_DETAILS;
  #renderToken = 0;

  readonly #onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "Escape") void this.close();
  };

  constructor() {
    super();
    this.#config = normalizeCreationConfig(getCreationConfig());
    const steps = visibleSteps(this.#config);
    this.#step = steps[0] ?? "species";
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
    this.#renderToken++;
    if (instance === this) instance = null;
  }

  protected async _prepareContext(): Promise<Record<string, unknown>> {
    const steps = visibleSteps(this.#config);
    if (!steps.includes(this.#step)) this.#step = steps[0] ?? "species";

    const faction = this.#config.factions.find((entry) => entry.id === this.#draft.factionId) ?? null;
    const factions = this.#config.factions.map((entry) => ({
      ...entry,
      selected: entry.id === this.#draft.factionId,
    }));

    const backdropStyle = this.#step === "faction"
      ? factionBackdropStyle(faction, this.#config.backdrops.faction)
      : creationBackdropStyle(this.#config.backdrops.species);

    const species = this.#step === "species"
      ? playerSpecies(this.#config, this.#species, this.#draft.factionId).map((entry) => ({
          ...entry,
          displayImage: speciesImage(this.#config, entry),
          artwork: speciesArtworkImage(this.#config, entry),
          selected: entry.uuid === this.#draft.speciesUuid,
        }))
      : [];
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
      titleKey: this.#step === "faction"
        ? "EPIC_SELECT.creation.faction.title"
        : "EPIC_SELECT.creation.species.title",
    };
  }

  protected _onClickAction(_event: PointerEvent, target: HTMLElement): void {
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
  async #loadTraits(uuid: string): Promise<void> {
    const token = ++this.#renderToken;
    const details = await loadSpeciesDetails(uuid);
    if (token !== this.#renderToken || this.#draft.speciesUuid !== uuid) return;
    this.#speciesDetails = details;
    await this.render({ force: true });
  }

  /** Refreshes compendium species and validates the draft when opened. */
  async refreshSources(): Promise<void> {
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

let instance: HeroCreationApp | null = null;

/** True while the hero-creation overlay is on screen (used to guard selection shortcuts). */
export function isHeroCreationOpen(): boolean {
  return instance !== null;
}

export async function openHeroCreation(): Promise<void> {
  const isNew = instance === null;
  instance ??= new HeroCreationApp();
  if (isNew) await instance.refreshSources();
  await instance.render({ force: true });
}
