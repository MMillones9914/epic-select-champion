/** Visual GM board: species icons, class icons and draggable species→class rope links. */
import { MODULE_ID, TEMPLATES } from "../constants.js";
import { normalizeCreationConfig, type CreationConfig } from "../data/creation-config.js";
import {
  effectiveSpeciesFaction,
  getAvailableSpecies,
  playerSpecies,
  type SpeciesOption,
} from "../data/factions.js";
import {
  allowedClassUuids,
  classImage,
  getAvailableClasses,
  speciesImage,
  withAllSpeciesClassesEnabled,
  withClassIcon,
  withSpeciesArtwork,
  withSpeciesClassEnabled,
  withSpeciesIcon,
  type ClassOption,
} from "../data/species-classes.js";
import { t } from "../utils/i18n.js";
import { pickImage } from "../utils/file-picker.js";

const BaseApp = foundry.applications.api.HandlebarsApplicationMixin(foundry.applications.api.ApplicationV2);

export class SpeciesClassConfigApp extends BaseApp {
  static DEFAULT_OPTIONS = {
    id: `${MODULE_ID}-species-class-config`,
    classes: ["epic-select", "esc-species-class-config-app"],
    tag: "div",
    window: {
      title: "EPIC_SELECT.configCreation.speciesClassMenu.title",
      icon: "fa-solid fa-link",
      resizable: true,
    },
    position: { width: 960, height: 740 },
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
  #selectedUuid = "";
  #queue: Promise<void> = Promise.resolve();
  #menu: HTMLElement | null = null;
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
        selected: entry.uuid === selectedUuid,
      };
    });

    const classes = this.#classes.map((entry) => ({
      ...entry,
      image: classImage(this.#draft, entry),
      hasIconOverride: Object.prototype.hasOwnProperty.call(this.#draft.classIcons, entry.uuid),
      enabled: allowedForSelected.has(entry.uuid),
      toggleId: `${selectedUuid}||${entry.uuid}`,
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
      hasFactions: this.#draft.factionsEnabled,
    };
  }

  protected async _onRender(context: unknown, options: unknown): Promise<void> {
    await super._onRender(context, options);
    for (const list of Array.from(this.element.querySelectorAll<HTMLElement>(".esc-species-class__list"))) {
      list.addEventListener("scroll", () => this.#closeContextMenu());
    }
    this.#bindContextMenu();
  }

  /** Serializes actions and re-renders so rapid clicks always see the previous render's DOM. */
  protected _onClickAction(_event: PointerEvent, target: HTMLElement): void {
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
          const current = isSpecies
            ? this.#draft.speciesIcons[id] ?? ""
            : this.#draft.classIcons[id] ?? "";
          pickImage(current, (value) => {
            this.#enqueue(async () => {
              this.#draft = isSpecies
                ? withSpeciesIcon(this.#draft, id, value)
                : withClassIcon(this.#draft, id, value);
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

  #enqueue(task: () => Promise<void>): void {
    this.#queue = this.#queue.then(task).catch((error) => {
      console.error(`${MODULE_ID} | Species class configuration error`, error);
    });
  }

  /** Re-renders while restoring both column scroll positions. */
  #refresh(): Promise<void> {
    const scrolls = Array.from(this.element?.querySelectorAll<HTMLElement>(".esc-species-class__list") ?? [])
      .map((list) => list.scrollTop);
    return this.render({ force: true }).then(() => {
      const lists = Array.from(this.element?.querySelectorAll<HTMLElement>(".esc-species-class__list") ?? []);
      lists.forEach((list, index) => {
        list.scrollTop = scrolls[index] ?? 0;
      });
    });
  }

  #parsePair(value: string): [string, string] {
    const index = value.indexOf("||");
    return index > 0 ? [value.slice(0, index), value.slice(index + 2)] : ["", ""];
  }

  /** Right-click on an image reveals icon actions without breaking card selection. */
  #bindContextMenu(): void {
    if (this.element.dataset.escMenuBound === "true") return;
    this.element.dataset.escMenuBound = "true";

    this.element.addEventListener("contextmenu", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const thumb = target?.closest<HTMLElement>(".esc-species-class__thumb");
      if (!thumb) {
        this.#closeContextMenu();
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      const uuid = thumb.dataset.id ?? "";
      const isSpecies = thumb.closest(".esc-species-class__species") !== null;
      const isClass = thumb.closest(".esc-species-class__class") !== null;
      if (!uuid || (!isSpecies && !isClass)) return;
      this.#openContextMenu(event, uuid, isSpecies);
    });

    document.addEventListener("pointerdown", (event) => {
      if (!this.#menu) return;
      const target = event.target instanceof Node ? event.target : null;
      if (!this.#menu.contains(target)) this.#closeContextMenu();
    });
  }

  #openContextMenu(event: MouseEvent, uuid: string, isSpecies: boolean): void {
    this.#closeContextMenu();
    const items: Array<{ action: string; label: string }> = isSpecies
      ? [{ action: "pickSpeciesIcon", label: t("EPIC_SELECT.configCreation.speciesClassMenu.changeSpeciesIcon") }]
      : [{ action: "pickClassIcon", label: t("EPIC_SELECT.configCreation.speciesClassMenu.changeClassImage") }];

    const overrides = isSpecies ? this.#draft.speciesIcons : this.#draft.classIcons;
    if (Object.prototype.hasOwnProperty.call(overrides, uuid)) {
      items.push({
        action: isSpecies ? "resetSpeciesIcon" : "resetClassIcon",
        label: t("EPIC_SELECT.configCreation.speciesClassMenu.restoreIcon"),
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

  #closeContextMenu(): void {
    this.#menu?.remove();
    this.#menu = null;
  }
}
