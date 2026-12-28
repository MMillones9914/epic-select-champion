import { afterEach, describe, expect, it } from "vitest";
import { getInstalledManuals, resolveManualSources } from "../src/data/manuals.js";

function mockFoundry(packs: string[], titles: Record<string, string> = {}): void {
  (globalThis as Record<string, unknown>).game = {
    system: { id: "dnd5e", title: titles.dnd5e ?? "dnd5e" },
    modules: {
      get: (id: string) => (titles[id] ? { title: titles[id] } : undefined),
    },
    packs: packs.map((id) => ({ metadata: { id } })),
  };
}

afterEach(() => {
  delete (globalThis as Record<string, unknown>).game;
});

describe("manual-level content sources", () => {
  it("lists each installed manual once by its main package name", () => {
    mockFoundry(
      ["dnd5e.classes24", "dnd5e.spells", "phb2024.races", "phb2024.classes", "broken"],
      { dnd5e: "Dungeons & Dragons 5th Edition", phb2024: "Player's Handbook 2024" },
    );

    expect(getInstalledManuals(["phb2024"])).toEqual([
      { id: "dnd5e", title: "Dungeons & Dragons 5th Edition", selected: false },
      { id: "phb2024", title: "Player's Handbook 2024", selected: true },
    ]);
  });

  it("grabs every compendium of the selected manuals without segmentation", () => {
    mockFoundry(["dnd5e.classes24", "dnd5e.spells", "phb2024.races", "phb2024.classes"]);

    expect(resolveManualSources(["phb2024"])).toEqual(["phb2024.classes", "phb2024.races"]);
    expect(resolveManualSources(["dnd5e", "phb2024"])).toEqual([
      "dnd5e.classes24",
      "dnd5e.spells",
      "phb2024.classes",
      "phb2024.races",
    ]);
    expect(resolveManualSources([])).toEqual([]);
  });
});
