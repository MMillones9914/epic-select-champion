import { cleanPath } from "../data/config.js";

/**
 * Opens Foundry's configured image file picker.
 * Uses the configured implementation so hosting integrations (e.g. Forge/Sqyre asset libraries) are available.
 */
export function pickImage(current: string, onPick: (value: string) => void): void {
  const Base = foundry.applications.apps.FilePicker as unknown as {
    implementation?: new (options?: Record<string, unknown>) => { render(force?: boolean): unknown };
    new (options?: Record<string, unknown>): { render(force?: boolean): unknown };
  };
  const Picker = Base.implementation ?? Base;
  new Picker({
    type: "image",
    current: current || undefined,
    callback: (path: unknown) => {
      const value = cleanPath(path);
      if (value) onPick(value);
    },
  }).render(true);
}
