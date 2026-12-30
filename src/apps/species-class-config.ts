/** Visual GM board: species icons, class icons and draggable species→class rope links. */
import { cleanPath } from "../data/config.js";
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
  withClassEnabled,
  withClassIcon,
  withSpeciesClassLink,
  withSpeciesIcon,
  withoutSpeciesClassLinks,
  type ClassOption,
} from "../data/species-classes.js";
import { t } from "../utils/i18n.js";

const BaseApp = foundry.applications.api.HandlebarsApplicationMixin(foundry.applications.api.ApplicationV2);

interface Point {
  x: number;
  y: number;
}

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
  #queue: Promise<void> = Promise.resolve();
  #drop: FoundryApi.DragDropController | null = null;
  #draggingUuid = "";
  #dragPoint: Point | null = null;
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

    const disabled = new Set(this.#draft.disabledClasses);
    const factionNameById = new Map(this.#draft.factions.map((entry) => [entry.id, entry.name]));
    const classCount = this.#classes.filter((entry) => !disabled.has(entry.uuid)).length;

    const species = playerSpecies(this.#draft, this.#species).map((entry) => {
      const factionId = effectiveSpeciesFaction(this.#draft, entry.uuid);
      return {
        ...entry,
        image: speciesImage(this.#draft, entry),
        hasIconOverride: Object.prototype.hasOwnProperty.call(this.#draft.speciesIcons, entry.uuid),
        factionName: this.#draft.factionsEnabled ? factionNameById.get(factionId) ?? "" : "",
        allowedCount: allowedClassUuids(this.#draft, entry.uuid, this.#classes).length,
        hasLinks: Object.prototype.hasOwnProperty.call(this.#draft.speciesClasses, entry.uuid),
      };
    });

    const classes = this.#classes.map((entry) => ({
      ...entry,
      image: classImage(this.#draft, entry),
      hasIconOverride: Object.prototype.hasOwnProperty.call(this.#draft.classIcons, entry.uuid),
      disabled: disabled.has(entry.uuid),
    }));

    return {
      species,
      speciesCount: species.length,
      classes,
      classCount,
      enabledClassCount: classCount,
      hasFactions: this.#draft.factionsEnabled,
    };
  }

  protected async _onRender(context: unknown, options: unknown): Promise<void> {
    await super._onRender(context, options);
    for (const list of Array.from(this.element.querySelectorAll<HTMLElement>(".esc-species-class__list"))) {
      list.addEventListener("scroll", () => {
        this.#closeContextMenu();
        this.#drawRopes();
      });
    }
    this.#bindDragDrop();
    this.#bindRopes();
    this.#bindContextMenu();
    this.#drawRopes();
  }

  /** Serializes actions and re-renders so rapid clicks always see the previous render's DOM. */
  protected _onClickAction(_event: PointerEvent, target: HTMLElement): void {
    const action = target.dataset.action;
    if (!action) return;
    this.#closeContextMenu();
    const id = target.dataset.id ?? "";
    this.#enqueue(async () => {
      switch (action) {
        case "pickSpeciesIcon":
        case "pickClassIcon": {
          const isSpecies = action === "pickSpeciesIcon";
          const current = isSpecies
            ? this.#draft.speciesIcons[id] ?? ""
            : this.#draft.classIcons[id] ?? "";
          new foundry.applications.apps.FilePicker({
            type: "image",
            current: current || undefined,
            callback: (path: unknown) => {
              const value = cleanPath(path);
              if (!value) return;
              this.#enqueue(async () => {
                this.#draft = isSpecies
                  ? withSpeciesIcon(this.#draft, id, value)
                  : withClassIcon(this.#draft, id, value);
                await this.#refresh();
              });
            },
          }).render(true);
          return;
        }
        case "resetSpeciesIcon":
          this.#draft = withSpeciesIcon(this.#draft, id, "");
          await this.#refresh();
          return;
        case "resetClassIcon":
          this.#draft = withClassIcon(this.#draft, id, "");
          await this.#refresh();
          return;
        case "toggleClass":
          this.#draft = withClassEnabled(this.#draft, id, this.#draft.disabledClasses.includes(id));
          await this.#refresh();
          return;
        case "resetSpeciesLinks":
        case "resetAllLinks":
          this.#draft = withoutSpeciesClassLinks(this.#draft, action === "resetSpeciesLinks" ? id : undefined);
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

  #refresh(): Promise<void> {
    return this.render({ force: true }).then(() => undefined);
  }

  /** Binds HTML5 drag-and-drop to the freshly rendered cards. */
  #bindDragDrop(): void {
    this.#drop ??= new foundry.applications.ux.DragDrop({
      dragSelector: ".esc-species-class__species",
      dropSelector: ".esc-species-class__class",
      permissions: { drop: () => game.user.isGM },
      callbacks: {
        dragstart: (event) => {
          const card = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
          const uuid = card?.dataset.uuid ?? "";
          if (!uuid) return;
          this.#draggingUuid = uuid;
          event.dataTransfer?.setData("text/plain", uuid);
          if (event.dataTransfer) event.dataTransfer.effectAllowed = "copy";
          this.#drawRopes();
        },
        dragover: (event) => {
          const card = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
          if (card?.dataset.uuid && !this.#draft.disabledClasses.includes(card.dataset.uuid)) {
            card.classList.add("is-drop-target");
          }
          this.#updateDragPoint(event);
        },
        dragleave: (event) => {
          const card = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
          card?.classList.remove("is-drop-target");
        },
        dragend: () => {
          this.#draggingUuid = "";
          this.#dragPoint = null;
          this.#clearDropTargets();
          this.#drawRopes();
        },
        drop: (event) => {
          const card = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
          const classUuid = card?.dataset.uuid ?? "";
          const speciesUuid = this.#draggingUuid;
          this.#draggingUuid = "";
          this.#dragPoint = null;
          this.#clearDropTargets();
          if (!speciesUuid || !classUuid || this.#draft.disabledClasses.includes(classUuid)) return;
          this.#enqueue(async () => {
            this.#draft = withSpeciesClassLink(this.#draft, speciesUuid, classUuid);
            await this.#refresh();
          });
        },
      },
    });
    this.#drop.bind(this.element);
  }

  /** Rope SVG listens for clicks on the transparent hit path to unlink a pair. */
  #bindRopes(): void {
    if (this.element.dataset.escRopesBound === "true") return;
    this.element.dataset.escRopesBound = "true";

    const svg = this.element.querySelector<SVGSVGElement>(".esc-species-class__ropes");
    svg?.addEventListener("click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const hit = target?.closest(".esc-species-class__rope-hit");
      if (!(hit instanceof SVGPathElement)) return;
      const speciesUuid = hit.dataset.species ?? "";
      const classUuid = hit.dataset.class ?? "";
      this.#enqueue(async () => {
        this.#draft = withSpeciesClassLink(this.#draft, speciesUuid, classUuid);
        await this.#refresh();
      });
    });

    window.addEventListener("resize", () => {
      this.#closeContextMenu();
      this.#drawRopes();
    });
  }

  /** Right-click on any card image reveals the image and class-enable actions. */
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
      ? [
          { action: "pickSpeciesIcon", label: t("EPIC_SELECT.configCreation.speciesClassMenu.changeSpeciesIcon") },
        ]
      : [
          { action: "pickClassIcon", label: t("EPIC_SELECT.configCreation.speciesClassMenu.changeClassImage") },
          {
            action: "toggleClass",
            label: t(this.#draft.disabledClasses.includes(uuid)
              ? "EPIC_SELECT.configCreation.speciesClassMenu.enableClass"
              : "EPIC_SELECT.configCreation.speciesClassMenu.disableClass"),
          },
        ];

    const overrides = isSpecies ? this.#draft.speciesIcons : this.#draft.classIcons;
    if (Object.prototype.hasOwnProperty.call(overrides, uuid)) {
      items.push({
        action: isSpecies ? "resetSpeciesIcon" : "resetClassIcon",
        label: t("EPIC_SELECT.configCreation.speciesClassMenu.restoreIcon"),
      });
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

  #clearDropTargets(): void {
    for (const card of Array.from(this.element.querySelectorAll<HTMLElement>(".is-drop-target"))) {
      card.classList.remove("is-drop-target");
    }
  }

  #updateDragPoint(event: DragEvent): void {
    const board = this.element?.querySelector<HTMLElement>(".esc-species-class__board");
    if (!board) return;
    const rect = board.getBoundingClientRect();
    this.#dragPoint = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    this.#drawRopes();
  }

  /** Draws one curved rope per species→class link, plus the live drag preview. */
  #drawRopes(): void {
    const board = this.element?.querySelector<HTMLElement>(".esc-species-class__board");
    const svg = board?.querySelector<SVGSVGElement>(".esc-species-class__ropes");
    if (!board || !svg) return;

    const rect = board.getBoundingClientRect();
    svg.setAttribute("viewBox", `0 0 ${rect.width} ${rect.height}`);
    const speciesEls = new Map<string, HTMLElement>();
    const classEls = new Map<string, HTMLElement>();
    for (const el of Array.from(board.querySelectorAll<HTMLElement>(".esc-species-class__species"))) {
      if (el.dataset.uuid) speciesEls.set(el.dataset.uuid, el);
    }
    for (const el of Array.from(board.querySelectorAll<HTMLElement>(".esc-species-class__class"))) {
      if (el.dataset.uuid) classEls.set(el.dataset.uuid, el);
    }

    const anchor = (card: HTMLElement | undefined, side: "right" | "left"): Point | null => {
      const box = card?.querySelector<HTMLElement>(".esc-species-class__thumb")?.getBoundingClientRect();
      return box
        ? { x: (side === "right" ? box.right : box.left) - rect.left, y: box.top - rect.top + box.height / 2 }
        : null;
    };

    const parts: string[] = [];
    for (const [speciesUuid, classUuids] of Object.entries(this.#draft.speciesClasses)) {
      const start = anchor(speciesEls.get(speciesUuid), "right");
      if (!start) continue;
      for (const classUuid of classUuids) {
        if (this.#draft.disabledClasses.includes(classUuid)) continue;
        const end = anchor(classEls.get(classUuid), "left");
        if (!end) continue;
        const d = this.#ropeCurve(start, end);
        parts.push(
          `<path class="esc-species-class__rope" d="${d}" />` +
          `<path class="esc-species-class__rope-core" d="${d}" />` +
          `<circle class="esc-species-class__knot" cx="${start.x.toFixed(1)}" cy="${start.y.toFixed(1)}" r="4" />` +
          `<circle class="esc-species-class__knot" cx="${end.x.toFixed(1)}" cy="${end.y.toFixed(1)}" r="4" />` +
          `<path class="esc-species-class__rope-hit" d="${d}" data-species="${speciesUuid}" data-class="${classUuid}" />`,
        );
      }
    }

    if (this.#draggingUuid && this.#dragPoint) {
      const start = anchor(speciesEls.get(this.#draggingUuid), "right");
      if (start) {
        const d = this.#ropeCurve(start, this.#dragPoint);
        parts.push(`<path class="esc-species-class__rope esc-species-class__rope--preview" d="${d}" />`);
      }
    }

    svg.innerHTML = parts.join("");
  }

  #ropeCurve(start: Point, end: Point): string {
    const bend = Math.max(50, Math.abs(end.x - start.x) * 0.4);
    return `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} C ${(start.x + bend).toFixed(1)} ${start.y.toFixed(1)}, ` +
      `${(end.x - bend).toFixed(1)} ${end.y.toFixed(1)}, ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
  }
}
