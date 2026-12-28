/**
 * Minimal ambient surface for the Foundry VTT v14 client APIs used here.
 * Kept local on purpose: no system-specific typings leak into the module.
 */

declare class ApplicationV2Base {
  static DEFAULT_OPTIONS: Record<string, unknown>;
  static PARTS: Record<string, { template: string; root?: boolean; scrollable?: string[] }>;
  static TABS: Record<string, unknown>;
  tabGroups: Record<string, string | null>;
  readonly element: HTMLElement;
  readonly form: HTMLFormElement | null;

  render(options?: unknown): Promise<this>;
  close(options?: unknown): Promise<this>;

  protected _prepareContext(options?: unknown): Promise<Record<string, unknown>>;
  protected _preFirstRender(context?: unknown, options?: unknown): Promise<void>;
  protected _preRender(context?: unknown, options?: unknown): Promise<void>;
  protected _onRender(context?: unknown, options?: unknown): Promise<void>;
  protected _preClose(options?: unknown): Promise<void>;
  protected _insertElement(element: HTMLElement, options?: unknown): Promise<void>;
  protected _onClickAction(event: PointerEvent, target: HTMLElement): void | Promise<void>;
  protected _canRender(options?: unknown): false | void;
}

declare namespace FoundryApi {
  interface SceneControlTool {
    name: string;
    title: string;
    icon: string;
    order: number;
    button?: boolean;
    visible?: boolean;
    onChange?: (event: Event, active: boolean) => void;
  }

  interface SceneControl {
    name: string;
    title: string;
    icon: string;
    order: number;
    visible?: boolean;
    tools?: Record<string, SceneControlTool>;
  }

  interface SettingConfig {
    name: string;
    hint: string;
    scope: "client" | "world" | "user";
    config: boolean;
    type: unknown;
    default: unknown;
  }

  interface SettingSubmenuConfig {
    name: string;
    label: string;
    hint: string;
    icon: string;
    type: unknown;
    restricted: boolean;
  }

  type DragAction = "dragstart" | "drop" | "dragover" | "dragenter" | "dragleave" | "dragend";

  interface DragDropConfig {
    dragSelector?: string | null;
    dropSelector?: string | null;
    permissions?: { dragstart?: (selector: string) => boolean; drop?: (selector: string) => boolean };
    callbacks?: Partial<Record<DragAction, (event: DragEvent) => void>>;
  }

  interface DragDropController {
    bind(html: HTMLElement): DragDropController;
  }
}

declare const foundry: {
  applications: {
    api: {
      ApplicationV2: typeof ApplicationV2Base;
      HandlebarsApplicationMixin<T extends typeof ApplicationV2Base>(base: T): T;
      DialogV2: {
        prompt(config?: Record<string, unknown>): Promise<unknown>;
        confirm(config?: Record<string, unknown>): Promise<unknown>;
      };
    };
    apps: {
      FilePicker: new (options?: Record<string, unknown>) => { render(force?: boolean): unknown };
    };
    handlebars: {
      loadTemplates(paths: string[]): Promise<unknown>;
    };
    ux: {
      DragDrop: new (config?: FoundryApi.DragDropConfig) => FoundryApi.DragDropController;
      TextEditor: {
        getDragEventData(event: DragEvent): Record<string, unknown>;
      };
    };
  };
  utils: {
    fromUuid(uuid: string): Promise<{ id?: string; name?: string; img?: string; text?: string; system?: Record<string, unknown> } | null>;
  };
};

declare const CONFIG: {
  DND5E?: {
    skills?: Record<string, { label?: string; icon?: string; reference?: string }>;
    abilities?: Record<string, { label?: string; abbreviation?: string; icon?: string; reference?: string }>;
    tools?: Record<string, { id?: string }>;
    creatureTypes?: Record<string, unknown>;
    movementTypes?: Record<string, unknown>;
    senses?: Record<string, unknown>;
    damageTypes?: Record<string, unknown>;
    conditionTypes?: Record<string, unknown>;
    weaponProficiencies?: Record<string, unknown>;
    weaponTypes?: Record<string, unknown>;
    armorProficiencies?: Record<string, unknown>;
    armorTypes?: Record<string, unknown>;
    languages?: Record<string, unknown>;
  };
};

declare const Hooks: {
  once(name: string, handler: (...args: any[]) => unknown): void;
  on(name: string, handler: (...args: any[]) => unknown): void;
  callAll(name: string, ...args: unknown[]): unknown;
};

declare const game: {
  user: { isGM: boolean };
  i18n: { localize(key: string): string };
  packs: {
    [Symbol.iterator](): IterableIterator<{
      metadata?: { id?: string; package?: string; name?: string; type?: string; label?: string };
      collection?: string;
      documentName?: string;
      title?: string;
      getIndex?(options?: { fields?: string[] }): Promise<Iterable<{
        _id?: string;
        name?: string;
        type?: string;
        img?: string;
      }>>;
      getUuid?(id: string): string;
    }>;
  };
  actors: {
    [Symbol.iterator](): IterableIterator<FoundryActor>;
    get(id: string): FoundryActor | undefined;
  };
  settings: {
    register(namespace: string, key: string, config: FoundryApi.SettingConfig): void;
    registerMenu(namespace: string, key: string, config: FoundryApi.SettingSubmenuConfig): void;
    get(namespace: string, key: string): unknown;
    set(namespace: string, key: string, value: unknown): Promise<unknown>;
  };
  modules: { get(id: string): { title?: string; api?: unknown } | undefined };
  system: { id?: string; title?: string };
};

declare const ui: {
  notifications: {
    info(message: string): void;
    warn(message: string): void;
    error(message: string): void;
  };
};

/** Shape consumed by the pure roster and sheet helpers. */
interface FoundryActor {
  id: string;
  name: string;
  img: string;
  type?: string;
  system?: Record<string, unknown>;
  items?: Iterable<FoundryItem>;
}

interface FoundryItem {
  id?: string;
  name?: string;
  img?: string;
  type?: string;
  uuid?: string;
  system?: Record<string, unknown>;
}
