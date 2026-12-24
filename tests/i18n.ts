import fs from "node:fs";
import path from "node:path";

export function catalog(id: string): Record<string, string> {
  const file = path.resolve(import.meta.dirname, "../locales", `${id}.json`);
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
}

/** Behaves like OpenCode's `I18n` service: interface language, then English, then the key itself. */
export function hostI18n(initial = "de") {
  let id = initial;
  const listeners: Array<() => void> = [];
  const lookup = (key: string) => catalog(id)[key] ?? catalog("en")[key];
  return {
    T: (key: string, args: Record<string, any> = {}) => {
      const plural = typeof args.count === "number" ? new Intl.PluralRules(id).select(args.count) : null;
      const text = (plural && (lookup(`${key}.${plural}`) ?? lookup(`${key}.other`))) || lookup(key) || key;
      return text.replace(/\{\{(\w+)\}\}/g, (_match, name) => String(args[name] ?? ""));
    },
    Date: (ms: number, _style: "monthDayTime") =>
      new Intl.DateTimeFormat(id === "de" ? "de-DE" : "en-US", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(ms),
    Number: (value: number, format: { style?: "currency"; currency?: string; maxFraction?: number } = {}) =>
      new Intl.NumberFormat(id === "de" ? "de-DE" : "en-US", {
        ...(format.style ? { style: format.style, currency: format.currency ?? "USD" } : {}),
        maximumFractionDigits: format.maxFraction ?? (format.style ? 2 : 3),
      }).format(value),
    Locale: () => ({ id, tag: id === "de" ? "de-DE" : id === "en" ? "en-US" : id }),
    Changed: { Connect: (listener: () => void) => listeners.push(listener) },
    change: (next: string) => {
      id = next;
      for (const listener of listeners) listener();
    },
  };
}
