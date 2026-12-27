import { ASSETS, MODULE_ID, TEMPLATES } from "../constants.js";
import {
  buildActorDetail,
  extractDescription,
  FOUNDRY_REF_PATTERN,
  prettyLabel,
  toPlainText,
  type ActorDetailView,
  type DetailIconKind,
  type DetailTraitKind,
} from "../data/actor-sheet.js";
import { clampBackdropOpacity, clampBackdropY, renderBackdrop } from "../data/backdrop.js";
import { cssUrl, DEFAULT_ARTWORK_OPACITY, DEFAULT_ARTWORK_Y } from "../data/config.js";
import { FILTERS, type RoleFilter } from "../data/roles.js";
import { buildChampions } from "../data/roster.js";
import { getConfig, setConfig } from "../settings.js";
import { t } from "../utils/i18n.js";

const BaseApp = foundry.applications.api.HandlebarsApplicationMixin(foundry.applications.api.ApplicationV2);

type DetailTab = "identity" | "stats" | "features" | "spells" | "inventory";

interface DetailTabDef { id: DetailTab; labelKey: string; icon: string; magicalOnly?: boolean; }

const DETAIL_TABS: ReadonlyArray<DetailTabDef> = [
  { id: "identity", labelKey: "EPIC_SELECT.tabs.identity", icon: "fa-solid fa-address-card" },
  { id: "stats", labelKey: "EPIC_SELECT.tabs.stats", icon: "fa-solid fa-dumbbell" },
  { id: "features", labelKey: "EPIC_SELECT.tabs.features", icon: "fa-solid fa-star" },
  { id: "spells", labelKey: "EPIC_SELECT.tabs.spells", icon: "fa-solid fa-wand-magic-sparkles", magicalOnly: true },
  { id: "inventory", labelKey: "EPIC_SELECT.tabs.inventory", icon: "fa-solid fa-backpack" },
];

const UUID_TRAIT_KEYS = ["species", "race", "class", "subclass", "background", "alignment"] as const;
const UUID_PATTERN = /^[A-Za-z][A-Za-z0-9]*\.[A-Za-z0-9_-]+$/;
const REF_PATTERN = /^[A-Za-z0-9_.-]{1,200}$/;
const DIAMOND_EDGE_PX = 36;
const DIAMOND_VISIBLE_MS = 3000;

/** Active vertical-only drag of a champion's backdrop. */
interface BackdropDrag {
  pointerId: number;
  championId: string;
  startY: number;
  startPosition: number;
  position: number;
  element: HTMLElement;
}

function record(value: unknown): Record<string, any> {
  return value && typeof value === "object" ? (value as Record<string, any>) : {};
}

/** Reads a pre-localized label from a CONFIG.DND5E table (string or {label}/{name}). */
function configLabel(table: unknown, key: string): string {
  const entry = record(table)[key];
  if (typeof entry === "string") return entry.trim();
  const obj = record(entry);
  for (const prop of ["label", "name"]) {
    if (typeof obj[prop] === "string" && obj[prop].trim()) return obj[prop].trim();
  }
  return "";
}

/** Looks up a language key in the nested CONFIG.DND5E.languages tree. */
function languageLabel(table: unknown, key: string): string {
  for (const [name, entry] of Object.entries(record(table))) {
    if (name === key) {
      const direct = configLabel({ [name]: entry }, name);
      if (direct) return direct;
    }
    const found = languageLabel(record(entry).children, key);
    if (found) return found;
  }
  return "";
}

function localized(key: string): string {
  const value = game.i18n.localize(key);
  return value === key ? "" : value;
}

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
  #tab: DetailTab = "identity";
  #dialogOpen = false;
  #diamondTimer: ReturnType<typeof setTimeout> | null = null;
  #backdropDrag: BackdropDrag | null = null;
  /** Immediately applied framing while the world setting write is in flight. */
  #backdropFraming = new Map<string, { y: number; opacity: number }>();

  readonly #onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "Escape" && !this.#dialogOpen) void this.close();
  };

  readonly #onPointerMove = (event: PointerEvent): void => {
    if (window.innerWidth - event.clientX <= DIAMOND_EDGE_PX) this.#revealDiamonds();
  };

  readonly #onDiamondFocus = (event: FocusEvent): void => {
    if (event.target instanceof HTMLElement && event.target.closest(".esc-diamonds")) {
      this.#revealDiamonds();
    }
  };

  /** Starts a vertical-only drag when the pointer goes down on the backdrop. */
  readonly #onBackdropPointerDown = (event: PointerEvent): void => {
    if (event.button !== 0 || !this.#selectedId) return;
    const target = event.target instanceof Element ? event.target : null;
    const banner = target?.closest<HTMLElement>(".esc-backdrop");
    const image = banner?.querySelector<HTMLElement>(".esc-backdrop__image");
    if (!banner || !image || target?.closest(".esc-backdrop__frame-btn, .esc-backdrop__controls")) return;
    const current = Number.parseFloat(image.style.backgroundPositionY);
    const startPosition = Number.isFinite(current) ? current : DEFAULT_ARTWORK_Y;
    event.preventDefault();
    image.setPointerCapture(event.pointerId);
    image.classList.add("is-dragging");
    this.#backdropDrag = {
      pointerId: event.pointerId,
      championId: this.#selectedId,
      startY: event.clientY,
      startPosition,
      position: startPosition,
      element: image,
    };
  };

  /** Moves only the vertical framing of the dragged backdrop. */
  readonly #onBackdropPointerMove = (event: PointerEvent): void => {
    const drag = this.#backdropDrag;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const height = drag.element.parentElement?.clientHeight || drag.element.clientHeight || 1;
    const next = drag.startPosition + ((event.clientY - drag.startY) / height) * 100;
    drag.position = Math.min(100, Math.max(0, Math.round(next)));
    drag.element.style.backgroundPositionY = `${drag.position}%`;
  };

  /** Persists the new vertical framing for this champion only. */
  readonly #onBackdropPointerUp = (event: PointerEvent): void => {
    const drag = this.#backdropDrag;
    if (!drag || drag.pointerId !== event.pointerId) return;
    this.#backdropDrag = null;
    drag.element.classList.remove("is-dragging");
    if (drag.element.hasPointerCapture(event.pointerId)) {
      drag.element.releasePointerCapture(event.pointerId);
    }
    if (drag.position === drag.startPosition) return;
    this.#saveBackdropFraming({ y: drag.position }, drag.championId);
  };

  /** Updates the vertical or opacity preview and persists on release. */
  readonly #onBackdropRange = (event: Event): void => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) return;
    const isPosition = input.matches(".esc-backdrop__range");
    const isOpacity = input.matches(".esc-backdrop__opacity");
    if (!isPosition && !isOpacity) return;
    const banner = input.closest<HTMLElement>(".esc-backdrop");
    const image = banner?.querySelector<HTMLElement>(".esc-backdrop__image");
    if (!banner || !image) return;

    if (isPosition) {
      const y = clampBackdropY(Number(input.value));
      image.style.backgroundPositionY = `${y}%`;
      if (event.type === "change") this.#saveBackdropFraming({ y });
    } else {
      const opacity = clampBackdropOpacity(Number(input.value));
      image.style.opacity = `${opacity}%`;
      const output = banner.querySelector(".esc-backdrop__opacity-value");
      if (output) output.textContent = `${opacity}%`;
      if (event.type === "change") this.#saveBackdropFraming({ opacity });
    }
  };

  #saveBackdropFraming(change: { y?: number; opacity?: number }, championId = this.#selectedId): void {
    if (!championId) return;
    const config = getConfig();
    const entry = config.champions.find((candidate) => candidate.actorId === championId);
    const current = this.#backdropFraming.get(championId) ?? {
      y: entry?.artworkY ?? DEFAULT_ARTWORK_Y,
      opacity: entry?.artworkOpacity ?? DEFAULT_ARTWORK_OPACITY,
    };
    const next = { y: change.y ?? current.y, opacity: change.opacity ?? current.opacity };
    this.#backdropFraming.set(championId, next);
    const champions = config.champions.map((candidate) =>
      candidate.actorId === championId
        ? { ...candidate, artworkY: next.y, artworkOpacity: next.opacity }
        : candidate,
    );
    void setConfig({ ...config, champions });
  }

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
    this.element?.removeEventListener("pointermove", this.#onPointerMove);
    this.element?.removeEventListener("focusin", this.#onDiamondFocus);
    this.element?.removeEventListener("pointerdown", this.#onBackdropPointerDown);
    this.element?.removeEventListener("pointermove", this.#onBackdropPointerMove);
    this.element?.removeEventListener("pointerup", this.#onBackdropPointerUp);
    this.element?.removeEventListener("pointercancel", this.#onBackdropPointerUp);
    this.element?.removeEventListener("input", this.#onBackdropRange);
    this.element?.removeEventListener("change", this.#onBackdropRange);
    delete this.element?.dataset.escDiamondsBound;
    delete this.element?.dataset.escBackdropBound;
    if (this.#diamondTimer !== null) {
      clearTimeout(this.#diamondTimer);
      this.#diamondTimer = null;
    }
    this.#dialogOpen = false;
  }

  /** Shows the fixed diamond rail and hides it again after 3 seconds. */
  #revealDiamonds(): void {
    const rail = this.element?.querySelector<HTMLElement>(".esc-diamonds");
    if (!rail) return;
    rail.classList.add("is-visible");
    if (this.#diamondTimer !== null) clearTimeout(this.#diamondTimer);
    this.#diamondTimer = setTimeout(() => {
      // A render may have replaced the rail element in the meantime.
      this.element?.querySelector<HTMLElement>(".esc-diamonds")?.classList.remove("is-visible");
      this.#diamondTimer = null;
    }, DIAMOND_VISIBLE_MS);
  }

  protected async _onRender(context: unknown, options: unknown): Promise<void> {
    await super._onRender(context, options);
    if (this.element.dataset.escBackdropBound !== "true") {
      this.element.addEventListener("pointerdown", this.#onBackdropPointerDown);
      this.element.addEventListener("pointermove", this.#onBackdropPointerMove);
      this.element.addEventListener("pointerup", this.#onBackdropPointerUp);
      this.element.addEventListener("pointercancel", this.#onBackdropPointerUp);
      this.element.addEventListener("input", this.#onBackdropRange);
      this.element.addEventListener("change", this.#onBackdropRange);
      this.element.dataset.escBackdropBound = "true";
    }
    if (this.element.dataset.escDiamondsBound !== "true") {
      this.element.addEventListener("pointermove", this.#onPointerMove);
      this.element.addEventListener("focusin", this.#onDiamondFocus);
      this.element.dataset.escDiamondsBound = "true";
      this.#revealDiamonds();
      return;
    }
    // Re-apply visibility to the freshly rendered rail.
    if (this.#diamondTimer !== null) this.#revealDiamonds();
  }

  #tabTitle(): string {
    switch (this.#tab) {
      case "identity": return t("EPIC_SELECT.tabs.identity");
      case "stats": return t("EPIC_SELECT.stats.title");
      case "features": return t("EPIC_SELECT.tabs.features");
      case "spells": return t("EPIC_SELECT.tabs.spells");
      case "inventory": return t("EPIC_SELECT.inventory.title");
    }
  }

  protected async _prepareContext(): Promise<Record<string, unknown>> {
    const config = getConfig();
    const actors = [...game.actors];
    const champions = buildChampions(config, actors, this.#filter);

    if (!champions.some((champion) => champion.id === this.#selectedId)) {
      this.#selectedId = champions[0]?.id ?? null;
    }
    const champion = champions.find((entry) => entry.id === this.#selectedId) ?? null;
    const actor = champion ? actors.find((entry) => entry.id === champion.id) : undefined;
    const detail = champion && actor
      ? { ...champion, roleLabel: t(champion.roleLabelKey), sheet: await this.#prepareDetail(actor) }
      : null;

    const visibleTabs = DETAIL_TABS.filter((tab) => !tab.magicalOnly || detail?.sheet.isMagical);
    if (!visibleTabs.some((tab) => tab.id === this.#tab)) this.#tab = "identity";

    const framing = champion && this.#backdropFraming.get(champion.id);
    const backdrop = detail
      ? renderBackdrop({
          img: detail.img,
          y: framing?.y ?? champion?.artworkY ?? DEFAULT_ARTWORK_Y,
          opacity: framing?.opacity ?? champion?.artworkOpacity ?? DEFAULT_ARTWORK_OPACITY,
          title: this.#tabTitle(),
          hint: t("EPIC_SELECT.selection.backdropHint"),
          frameLabel: t("EPIC_SELECT.selection.backdropFrame"),
          doneLabel: t("EPIC_SELECT.selection.backdropDone"),
          upLabel: t("EPIC_SELECT.selection.backdropUp"),
          downLabel: t("EPIC_SELECT.selection.backdropDown"),
          opacityLabel: t("EPIC_SELECT.selection.backdropOpacity"),
        })
      : "";

    return {
      backgroundStyle: cssUrl(config.background || ASSETS.background),
      backdrop,
      filters: FILTERS.map((filter) => ({
        ...filter,
        label: t(filter.labelKey),
        active: this.#filter === filter.id,
      })),
      champions: champions.map((entry) => ({
        ...entry,
        roleLabel: t(entry.roleLabelKey),
        active: entry.id === this.#selectedId,
      })),
      tabs: visibleTabs.map((tab) => ({
        ...tab,
        label: t(tab.labelKey),
        active: this.#tab === tab.id,
      })),
      tab: this.#tab,
      detail,
      custom: {
        img: ASSETS.customCharacter,
        title: t("EPIC_SELECT.selection.custom.title"),
        subtitle: t("EPIC_SELECT.selection.custom.subtitle"),
      },
      labels: {
        character: t("EPIC_SELECT.character.title"),
        description: t("EPIC_SELECT.identity.description"),
        profile: t("EPIC_SELECT.identity.profile"),
        noDescription: t("EPIC_SELECT.identity.noDescription"),
        abilities: t("EPIC_SELECT.stats.abilities"),
        saves: t("EPIC_SELECT.stats.saves"),
        skills: t("EPIC_SELECT.stats.skills"),
        tools: t("EPIC_SELECT.stats.tools"),
        emptyStats: t("EPIC_SELECT.stats.empty"),
        score: t("EPIC_SELECT.stats.score"),
        modifier: t("EPIC_SELECT.stats.modifier"),
        save: t("EPIC_SELECT.stats.save"),
        features: t("EPIC_SELECT.magic.features"),
        cantrips: t("EPIC_SELECT.magic.cantrips"),
        spells: t("EPIC_SELECT.magic.spells"),
        emptyMagic: t("EPIC_SELECT.magic.empty"),
        emptyFeatures: t("EPIC_SELECT.features.empty"),
        emptySpells: t("EPIC_SELECT.spells.empty"),
        inventory: t("EPIC_SELECT.inventory.title"),
        emptyInventory: t("EPIC_SELECT.inventory.empty"),
        equipped: t("EPIC_SELECT.inventory.equipped"),
        quantity: t("EPIC_SELECT.inventory.quantity"),
        weight: t("EPIC_SELECT.inventory.weight"),
        none: t("EPIC_SELECT.common.none"),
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
        await this.render({ force: true });
        return;
      }
      case "select": {
        const id = target.dataset.id ?? "";
        if (!id || id === this.#selectedId) return;
        this.#selectedId = id;
        await this.render({ force: true });
        return;
      }
      case "detail-tab": {
        const tab = target.dataset.tab;
        if (!DETAIL_TABS.some((entry) => entry.id === tab)) return;
        this.#tab = tab as DetailTab;
        this.#revealDiamonds();
        await this.render({ force: true });
        return;
      }
      case "frame-backdrop": {
        target.closest<HTMLElement>(".esc-backdrop")?.classList.toggle("is-framing");
        return;
      }
      case "frame-backdrop-done": {
        target.closest<HTMLElement>(".esc-backdrop")?.classList.remove("is-framing");
        return;
      }
      case "create": {
        // Let Foundry bring the dialog to the front while the zen overlay is open.
        const root = this.element;
        root.style.setProperty("z-index", "1", "important");
        this.#dialogOpen = true;
        try {
          await foundry.applications.api.DialogV2.prompt({
            window: { title: t("EPIC_SELECT.selection.custom.dialogTitle") },
            content: `<p>${t("EPIC_SELECT.selection.custom.dialogContent")}</p>`,
            modal: true,
            ok: { label: t("EPIC_SELECT.selection.custom.ok") },
          });
        } finally {
          this.#dialogOpen = false;
          root.style.removeProperty("z-index");
        }
        return;
      }
    }
  }

  /** Resolves UUID-based fields and @-codes, then projects the sheet. */
  async #prepareDetail(actor: FoundryActor): Promise<ActorDetailView> {
    const system = record(actor.system);
    const details = { ...record(system.details) };
    const dnd5e = CONFIG.DND5E;
    const reference = (kind: DetailIconKind, key: string): string => {
      if (kind === "ability" || kind === "save") return dnd5e?.abilities?.[key]?.reference ?? "";
      if (kind === "skill") return dnd5e?.skills?.[key]?.reference ?? "";
      return dnd5e?.tools?.[key]?.id ?? "";
    };

    const uuids = new Set<string>();
    const addRef = (value: unknown): void => {
      if (typeof value === "string" && REF_PATTERN.test(value.trim())) uuids.add(value.trim());
    };
    for (const key of UUID_TRAIT_KEYS) addRef(details[key]);
    for (const key of Object.keys(dnd5e?.abilities ?? {})) addRef(reference("ability", key));
    for (const key of Object.keys(dnd5e?.skills ?? {})) addRef(reference("skill", key));
    for (const key of Object.keys(dnd5e?.tools ?? {})) addRef(reference("tool", key));
    for (const text of [
      extractDescription(system),
      ...[...(actor.items ?? [])].map((item) => extractDescription(record(item.system))),
    ]) {
      for (const match of text.matchAll(FOUNDRY_REF_PATTERN)) {
        const target = match[2].trim();
        addRef(target);
        if (match[1] === "Compendium" && !target.startsWith("Compendium.")) {
          addRef(`Compendium.${target}`);
        }
      }
    }

    const docs = new Map<string, Record<string, any>>();
    await Promise.all(
      [...uuids].map(async (uuid) => {
        try {
          const doc = await foundry.utils.fromUuid(uuid);
          if (doc) docs.set(uuid, record(doc));
        } catch {
          // Keep the original text when a referenced document is unavailable.
        }
      }),
    );
    const resolveRef = (target: string): string => {
      const key = target.trim();
      for (const candidate of [key, `Compendium.${key}`]) {
        const name = docs.get(candidate)?.name;
        if (typeof name === "string") return name;
      }
      return "";
    };
    for (const key of UUID_TRAIT_KEYS) {
      const value = details[key];
      if (typeof value === "string" && docs.has(value.trim()) && resolveRef(value)) {
        details[key] = resolveRef(value);
      }
    }

    const toolIcons: Record<string, string> = {};
    for (const key of Object.keys(record(system.tools))) {
      const img = docs.get(reference("tool", key))?.img;
      if (typeof img === "string" && img) toolIcons[key] = img;
    }
    const icon = (kind: DetailIconKind, key: string): string =>
      kind === "skill" ? dnd5e?.skills?.[key]?.icon ?? "" : toolIcons[key] ?? "";
    const rulesText = (uuid: string): string => {
      const doc = docs.get(uuid);
      if (!doc) return "";
      const raw = typeof doc.text === "string" && doc.text.trim()
        ? doc.text
        : extractDescription(record(doc.system));
      const plain = toPlainText(raw, resolveRef).replace(/\s+/g, " ");
      return plain.length > 220 ? `${plain.slice(0, 217)}…` : plain;
    };
    const hints: Record<DetailIconKind, string> = {
      ability: t("EPIC_SELECT.stats.tooltip.ability"),
      save: t("EPIC_SELECT.stats.tooltip.save"),
      skill: t("EPIC_SELECT.stats.tooltip.skill"),
      tool: t("EPIC_SELECT.stats.tooltip.tool"),
    };
    const tooltip = (kind: DetailIconKind, key: string, label: string, value: string): string => {
      const rules = rulesText(reference(kind, key));
      return `${hints[kind]}: ${label} (${value})${rules ? ` — ${rules}` : ""}`;
    };
    const traitLabel = (kind: DetailTraitKind, key: string): string => {
      switch (kind) {
        case "creatureType": return configLabel(dnd5e?.creatureTypes, key);
        case "movement": return configLabel(dnd5e?.movementTypes, key);
        case "sense": return configLabel(dnd5e?.senses, key);
        case "damage":
          if (key === "ALL") return localized("DND5E.DAMAGE.All") || t("EPIC_SELECT.character.all");
          return configLabel(dnd5e?.damageTypes, key) || localized(`DND5E.DAMAGE.Type.${key}`);
        case "condition":
          return configLabel(dnd5e?.conditionTypes, key) || localized(`DND5E.ConditionTypes.${key}`);
        case "weaponProf":
          return configLabel(dnd5e?.weaponProficiencies, key) || configLabel(dnd5e?.weaponTypes, key);
        case "armorProf":
          return configLabel(dnd5e?.armorProficiencies, key) || configLabel(dnd5e?.armorTypes, key);
        case "language":
          return languageLabel(dnd5e?.languages, key)
            || (key === "ALL" ? localized("DND5E.Language.All") : "");
        case "passivePerception": {
          const skill = configLabel(dnd5e?.skills, key);
          return skill ? `${skill} (${t("EPIC_SELECT.character.passive")})` : t("EPIC_SELECT.character.passivePerception");
        }
      }
    };

    const adapted: FoundryActor = {
      id: actor.id,
      name: actor.name,
      img: actor.img,
      type: actor.type,
      system: { ...system, details },
      items: actor.items,
    };

    return buildActorDetail(
      adapted,
      {
        abilityLabel: (key) => t(`EPIC_SELECT.abilities.${key}`),
        skillLabel: (key) => dnd5e?.skills?.[key]?.label?.trim() || prettyLabel(key),
        traitLabel,
        icon,
        tooltip,
        resolveRef,
      },
      (value) => value,
    );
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
