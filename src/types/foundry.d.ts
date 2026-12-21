/**
 * Minimal ambient surface for the Foundry VTT v14 client APIs used here.
 * Kept local on purpose: no system-specific typings leak into the module.
 */

declare class ApplicationV2Base {
  static DEFAULT_OPTIONS: Record<string, unknown>;
  static PARTS: Record<string, { template: string; root?: boolean; scrollable?: string[] }>;
  readonly element: HTMLElement;
  readonly form: HTMLFormElement | null;

  render(options?: unknown): Promise<this>;
  close(options?: unknown): Promise<this>;

  protected _prepareContext(options?: unknown): Promise<Record<string, unknown>>;
  protected _preFirstRender(context?: unknown, options?: unknown): Promise<void>;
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
  actors: { [Symbol.iterator](): IterableIterator<FoundryActor> };
  settings: {
    register(namespace: string, key: string, config: FoundryApi.SettingConfig): void;
    registerMenu(namespace: string, key: string, config: FoundryApi.SettingSubmenuConfig): void;
    get(namespace: string, key: string): unknown;
    set(namespace: string, key: string, value: unknown): Promise<unknown>;
  };
  modules: { get(id: string): { api?: unknown } | undefined };
};

declare const ui: {
  notifications: {
    info(message: string): void;
    warn(message: string): void;
    error(message: string): void;
  };
};

/** Shape consumed by the pure roster helpers. */
interface FoundryActor {
  id: string;
  name: string;
  img: string;
  type?: string;
}
