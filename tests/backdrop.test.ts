import { describe, expect, it } from "vitest";
import { clampBackdropY, renderBackdrop } from "../src/data/backdrop.js";

const base = {
  img: "modules/heroes/art.webp",
  y: 25,
  title: "Estadísticas",
  hint: "Arrastra arriba o abajo",
  frameLabel: "Cuadrar imagen",
  doneLabel: "Listo",
  upLabel: "Arriba",
  downLabel: "Abajo",
};

describe("backdrop", () => {
  it("clamps the vertical framing to 0–100%", () => {
    expect(clampBackdropY(-10)).toBe(0);
    expect(clampBackdropY(62.4)).toBe(62);
    expect(clampBackdropY(180)).toBe(100);
    expect(clampBackdropY(Number.NaN)).toBe(25);
  });

  it("renders the image, localized title and hover framing button", () => {
    const html = renderBackdrop(base);
    expect(html).toContain("background-image: url('modules/heroes/art.webp')");
    expect(html).toContain("background-position: center 25%");
    expect(html).toContain("<h2>Estadísticas</h2>");
    expect(html).toContain('data-action="frame-backdrop"');
    expect(html).toContain('class="esc-backdrop__range"');
    expect(html).toContain("Cuadrar imagen");
  });

  it("escapes labels and rejects unsafe image paths", () => {
    const html = renderBackdrop({ ...base, img: "a' onerror='x", title: "<b>Identidad</b>" });
    expect(html).toContain("background-image: none");
    expect(html).toContain("&lt;b&gt;Identidad&lt;/b&gt;");
    expect(html).not.toContain("<b>Identidad</b>");
  });
});
