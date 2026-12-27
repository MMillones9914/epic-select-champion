import { describe, expect, it } from "vitest";
import { normalizeConfig } from "../src/data/config.js";
import { availableActors, buildChampions } from "../src/data/roster.js";

const actors: FoundryActor[] = [
  { id: "a", name: "Aegis", img: "icons/a.webp" },
  { id: "b", name: "Bow", img: "icons/b.webp" },
  { id: "c", name: "Cure", img: "icons/c.webp" },
];

const config = normalizeConfig({
  champions: [
    { actorId: "a", role: "tank", artwork: "custom/a.webp" },
    { actorId: "b", role: "ranged", enabled: false },
    { actorId: "c", role: "healer" },
    { actorId: "missing", role: "melee" },
  ],
});

describe("buildChampions", () => {
  it("uses the artwork override and skips disabled, missing and duplicate entries", () => {
    const framed = normalizeConfig({
      champions: [{ actorId: "a", role: "tank", artwork: "custom/a.webp", artworkY: 40, artworkOpacity: 70 }],
    });
    const cards = buildChampions(config, actors, "all");
    expect(cards.map((card) => card.id)).toEqual(["a", "c"]);
    expect(cards[0].img).toBe("custom/a.webp");
    expect(cards[1].img).toBe("icons/c.webp");
    expect(buildChampions(framed, actors, "all")[0]).toMatchObject({ artworkY: 40, artworkOpacity: 70 });
  });

  it("filters by role without mutating the configuration", () => {
    expect(buildChampions(config, actors, "healer").map((card) => card.id)).toEqual(["c"]);
    expect(buildChampions(config, actors, "melee")).toEqual([]);
    expect(config.champions).toHaveLength(4);
  });
});

describe("availableActors", () => {
  it("keeps disabled entries reserved and offers actors absent from the roster", () => {
    expect(availableActors(config, actors)).toEqual([]);
    const smaller = normalizeConfig({ champions: [{ actorId: "a", role: "tank" }] });
    expect(availableActors(smaller, actors).map((actor) => actor.id)).toEqual(["b", "c"]);
  });
});
