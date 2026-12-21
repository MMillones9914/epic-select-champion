/** Thin wrapper so templates and handlers share one localization entry point. */
export function t(key: string, data?: Record<string, string | number>): string {
  const localized = game.i18n.localize(key);
  if (!data) return localized;
  return localized.replace(/\{(\w+)\}/g, (match, token: string) =>
    Object.prototype.hasOwnProperty.call(data, token) ? String(data[token]) : match,
  );
}
