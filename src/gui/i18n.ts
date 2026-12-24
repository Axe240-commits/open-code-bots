/**
 * Interface texts. The English text is the key; `locales/<id>.json` holds the translations and OpenCode
 * picks the catalog of its interface language, or English when a language has none.
 */
type I18nSource = {
  T(key: string, args?: Record<string, any>): string;
  Locale(): { id: string; tag: string };
  Date(ms: number, style: "monthDayTime"): string;
  Number(value: number, format?: { style?: "currency"; currency?: string; maxFraction?: number; localePattern?: boolean }): string;
};

let source: I18nSource | null = null;

export function useI18n(service: I18nSource): void {
  source = service;
}

export function t(key: string, args?: Record<string, string | number>): string {
  return source ? source.T(key, args) : key;
}

/** Written by OpenCode: the plugin runtime of the desktop app has no `Intl`. */
export function formatDate(ms: number): string {
  return source ? source.Date(ms, "monthDayTime") : new Date(ms).toISOString();
}

export function formatNumber(value: number): string {
  return source ? source.Number(value) : String(value);
}

/** US dollars; small amounts keep enough digits not to read as zero. */
export function formatCost(value: number): string {
  if (!source) return `$${value}`;
  const maxFraction = value >= 0.01 ? 2 : Math.min(10, Math.ceil(-Math.log10(value)) + 1);
  return source.Number(value, { style: "currency", currency: "USD", maxFraction, localePattern: true });
}

export function localeId(): string {
  return source ? source.Locale().id : "en";
}
