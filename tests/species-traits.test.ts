import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadSpeciesDetails, speciesDetailsFromDocument } from "../src/data/species-traits.js";

describe("species traits", () => {
  beforeEach(() => {
    vi.stubGlobal("foundry", { utils: { fromUuid: vi.fn() } });
  });

  it("extracts the species description and embedded traits", () => {
    const view = speciesDetailsFromDocument({
      name: "Humano",
      system: {
        description: { value: "<p>Versátil y ambicioso.</p>" },
        traits: [
          {
            name: "Versatilidad",
            img: "icons/versatility.svg",
            system: { description: { value: "<p>+1 a todas las características.</p>" } },
          },
          { name: "Idiomas", system: { description: { value: "Común y uno más." } } },
        ],
      },
    });

    expect(view.description).toBe("Versátil y ambicioso.");
    expect(view.traits).toEqual([
      { name: "Versatilidad", description: "+1 a todas las características.", img: "icons/versatility.svg" },
      { name: "Idiomas", description: "Común y uno más.", img: "" },
    ]);
  });

  it("falls back to a plain trait list and deduplicates names", () => {
    const view = speciesDetailsFromDocument({
      system: {
        traits: ["Versatilidad", "Idiomas"],
        features: [{ name: "Versatilidad", system: { description: "<p>Detalle.</p>" } }],
      },
    });

    expect(view.traits).toEqual([
      { name: "Versatilidad", description: "Detalle.", img: "" },
      { name: "Idiomas", description: "", img: "" },
    ]);
  });

  it("loads a document by UUID and tolerates missing documents", async () => {
    const fromUuid = vi.fn()
      .mockResolvedValueOnce({ name: "Elfo", system: { description: "<p>Grácil.</p>", traits: [] } })
      .mockRejectedValueOnce(new Error("missing"));

    vi.stubGlobal("foundry", { utils: { fromUuid } });
    const ok = await loadSpeciesDetails("Compendium.dnd5e.races.Item.elf");
    expect(ok.description).toBe("Grácil.");
    expect(ok.traits).toEqual([]);
    expect(ok.facts).toEqual({ size: "", speed: "", senses: "", type: "" });
    expect(await loadSpeciesDetails("Compendium.dnd5e.races.Item.missing")).toEqual({
      description: "",
      traits: [],
      facts: { size: "", speed: "", senses: "", type: "" },
    });
    expect(await loadSpeciesDetails("")).toEqual({ description: "", traits: [], facts: { size: "", speed: "", senses: "", type: "" } });
  });

  it("loads traits granted by advancement when the species has no embedded trait list", async () => {
    const fromUuid = vi.fn()
      .mockResolvedValueOnce({
        name: "Eladrin",
        system: {
          description: { value: "<p>Feérico.</p>" },
          advancement: [
            {
              type: "ItemGrant",
              configuration: {
                items: [{ uuid: "Compendium.dnd-players-handbook.origins.Item.trance" }],
              },
            },
          ],
        },
      })
      .mockResolvedValueOnce({
        name: "Trance",
        img: "icons/trance.webp",
        system: { description: { value: "<p>No necesitas dormir.</p>" } },
      });

    vi.stubGlobal("foundry", { utils: { fromUuid } });
    const view = await loadSpeciesDetails("Compendium.dnd-players-handbook.origins.Item.eladrin");

    expect(view.description).toBe("Feérico.");
    expect(view.traits).toEqual([
      { name: "Trance", description: "No necesitas dormir.", img: "icons/trance.webp" },
    ]);
  });

  it("resolves UUID refs and exposes basic species facts", async () => {
    const fromUuid = vi.fn()
      .mockResolvedValueOnce({
        name: "Eladrin",
        system: {
          description: { value: "<p>See @UUID[Compendium.dnd5e.rules.JournalEntry.x]{Trance}.</p>" },
          attributes: { movement: { walk: 30, units: "ft" }, senses: { darkvision: 60, units: "ft" } },
          details: { type: { value: "humanoid" } },
          traits: { size: "med" },
        },
      })
      .mockResolvedValueOnce({ name: "Trance" });
    vi.stubGlobal("foundry", { utils: { fromUuid } });
    const view = await loadSpeciesDetails("Compendium.test.Item.eladrin");
    expect(view.description).toContain("Trance");
    expect(view.description).not.toContain("@UUID");
    expect(view.facts).toEqual({ size: "Med", speed: "30 ft", senses: "Darkvision 60 ft", type: "Humanoid" });
  });
});
