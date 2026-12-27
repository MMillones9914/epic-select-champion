/** Shared header markup for Identity and Statistics, generated once from safe values. */
import { cssUrl, DEFAULT_ARTWORK_OPACITY, DEFAULT_ARTWORK_Y } from "./config.js";

export interface BackdropData {
  img: string;
  y: number;
  opacity: number;
  title: string;
  hint: string;
  frameLabel: string;
  doneLabel: string;
  upLabel: string;
  downLabel: string;
  opacityLabel: string;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => {
    switch (char) {
      case "&": return "&amp;";
      case "<": return "&lt;";
      case ">": return "&gt;";
      case '"': return "&quot;";
      default: return "&#39;";
    }
  });
}

/** Clamps a vertical background-position percentage to 0–100. */
export function clampBackdropY(value: number): number {
  return Number.isFinite(value) ? Math.min(100, Math.max(0, Math.round(value))) : DEFAULT_ARTWORK_Y;
}

/** Clamps the artwork opacity percentage to 0–100. */
export function clampBackdropOpacity(value: number): number {
  return Number.isFinite(value) ? Math.min(100, Math.max(0, Math.round(value))) : DEFAULT_ARTWORK_OPACITY;
}

/** Builds the opaque, fading champion banner with its on-hover framing control. */
export function renderBackdrop(data: BackdropData): string {
  const y = clampBackdropY(data.y);
  const opacity = clampBackdropOpacity(data.opacity);
  const image = cssUrl(data.img);
  const title = escapeHtml(data.title);
  const hint = escapeHtml(data.hint);
  const frameLabel = escapeHtml(data.frameLabel);
  const doneLabel = escapeHtml(data.doneLabel);
  const upLabel = escapeHtml(data.upLabel);
  const downLabel = escapeHtml(data.downLabel);
  const opacityLabel = escapeHtml(data.opacityLabel);

  return `
    <div class="esc-backdrop">
      <div
        class="esc-backdrop__image"
        style="background-image: ${image}; background-position: center ${y}%; opacity: ${opacity}%;"
      ></div>
      <h2>${title}</h2>
      <button
        type="button"
        class="esc-backdrop__frame-btn"
        data-action="frame-backdrop"
        title="${hint}"
        aria-label="${hint}"
      ><i class="fa-solid fa-arrows-up-down" aria-hidden="true"></i> ${frameLabel}</button>
      <div class="esc-backdrop__controls" aria-label="${hint}">
        <div class="esc-backdrop__control">
          <span class="esc-backdrop__axis">${upLabel}</span>
          <input
            type="range"
            class="esc-backdrop__range"
            min="0"
            max="100"
            step="1"
            value="${y}"
            data-action="backdrop-range"
            title="${hint}"
            aria-label="${hint}"
          />
          <span class="esc-backdrop__axis">${downLabel}</span>
        </div>
        <div class="esc-backdrop__control">
          <span class="esc-backdrop__axis">${opacityLabel} <output class="esc-backdrop__opacity-value">${opacity}%</output></span>
          <input
            type="range"
            class="esc-backdrop__opacity"
            min="0"
            max="100"
            step="1"
            value="${opacity}"
            data-action="backdrop-opacity"
            title="${opacityLabel}"
            aria-label="${opacityLabel}"
          />
          <button type="button" class="esc-backdrop__done" data-action="frame-backdrop-done">${doneLabel}</button>
        </div>
      </div>
    </div>
  `;
}
