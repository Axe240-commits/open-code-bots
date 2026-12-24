/**
 * Interface texts. The English text is the key; `locales/<id>.json` holds the translations and OpenCode
 * picks the catalog of its interface language, or English when a language has none.
 */
type I18nSource = {
  T(key: string, args?: Record<string, any>): string;
  Locale(): { id: string; tag: string };
};

let source: I18nSource | null = null;

export function useI18n(service: I18nSource): void {
  source = service;
}

export function t(key: string, args?: Record<string, string | number>): string {
  return source ? source.T(key, args) : key;
}

export function localeId(): string {
  return source ? source.Locale().id : "en";
}

export function localeTag(): string {
  return source ? source.Locale().tag : "en-US";
}
