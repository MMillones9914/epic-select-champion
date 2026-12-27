import { describe, expect, it } from "vitest";
import {
  addChampion,
  cleanPath,
  cssUrl,
  DEFAULT_ARTWORK_OPACITY,
  DEFAULT_ARTWORK_Y,
  normalizeConfig,
  removeChampion,
} from "../src/data/config.js";

describe("normalizeConfig", () => {
  it("drops duplicates, invalid roles and unsafe paths", () => {
    const result = normalizeConfig({
      background: 'url("javascript:alert(1)")',
      champions: [
        { actorId: "a", role: "tank", artwork: "icons/a.webp", enabled: false },
        { actorId: "a", role: "healer" },
        { actorId: " b ", role: "not-a-role" },
        { actorId: "", role: "tank" },
        null,
      ],
    });

    expect(result.background).toBe("");
    expect(result.champions).toEqual([
      {
        actorId: "a",
        role: "tank",
        artwork: "icons/a.webp",
        artworkY: DEFAULT_ARTWORK_Y,
        artworkOpacity: DEFAULT_ARTWORK_OPACITY,
        enabled: false,
      },
      {
        actorId: "b",
        role: "unassigned",
        artwork: "",
        artworkY: DEFAULT_ARTWORK_Y,
        artworkOpacity: DEFAULT_ARTWORK_OPACITY,
        enabled: true,
      },
    ]);
  });

  it("preserves and clamps the per-champion vertical backdrop framing and opacity", () => {
    const result = normalizeConfig({
      champions: [
        { actorId: "a", artworkY: 62.4, artworkOpacity: 70.2 },
        { actorId: "b", artworkY: -15, artworkOpacity: -1 },
        { actorId: "c", artworkY: 250, artworkOpacity: 999 },
        { actorId: "d", artworkY: "bad", artworkOpacity: "bad" },
      ],
    });
    expect(result.champions.map((entry) => entry.artworkY)).toEqual([62, 0, 100, DEFAULT_ARTWORK_Y]);
    expect(result.champions.map((entry) => entry.artworkOpacity)).toEqual([70, 0, 100, DEFAULT_ARTWORK_OPACITY]);
  });
});

describe("config mutations", () => {
  const base = normalizeConfig({ champions: [{ actorId: "a", role: "tank" }] });

  it("adds a champion once and removes by index", () => {
    const withB = addChampion(base, "b");
    expect(withB.champions.map((entry) => entry.actorId)).toEqual(["a", "b"]);
    expect(addChampion(withB, "b")).toBe(withB);
    expect(removeChampion(withB, 0).champions.map((entry) => entry.actorId)).toEqual(["b"]);
    expect(removeChampion(withB, 9)).toBe(withB);
  });
});

describe("path helpers", () => {
  it("keeps ordinary paths and rejects attribute-breaking characters", () => {
    expect(cleanPath("  images/my hero.webp ")).toBe("images/my hero.webp");
    expect(cleanPath("images/a' onerror='x")).toBe("");
    expect(cssUrl("images/bg.webp")).toBe("url('images/bg.webp')");
    expect(cssUrl("")).toBe("none");
  });
});
