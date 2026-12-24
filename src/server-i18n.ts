import { AsyncLocalStorage } from "node:async_hooks";
import { MESSAGES_DE } from "./messages.de.js";

/**
 * Messages of the server part. The English text is the key; `messages.de.ts` holds the German one.
 * The interface sends its language with every call. Work outside a call (startup, tools, events) uses
 * the language of the latest call in this process, and before the first one that of the operating
 * system. Work that a call starts keeps the language of that call.
 */
type LocaleState = { latest: string; call: AsyncLocalStorage<string> };

// The host may evaluate this module more than once, so the state lives on globalThis.
const state: LocaleState = ((globalThis as any)[Symbol.for("open-code-bots.server-locale")] ??= {
  latest: Intl.DateTimeFormat().resolvedOptions().locale,
  call: new AsyncLocalStorage<string>(),
});

const LOCALE = /^[A-Za-z]{2,3}([-_][A-Za-z0-9]+)*$/;

export function setServerLocale(locale: string): void {
  state.latest = locale;
}

/** Runs one interface call in the language it names, or in the latest one if it names no valid language. */
export function withCallLocale<T>(locale: unknown, run: () => T): T {
  if (typeof locale === "string" && LOCALE.test(locale)) state.latest = locale;
  return state.call.run(state.latest, run);
}

export function say(key: string, args: Record<string, unknown> = {}): string {
  const locale = (state.call.getStore() ?? state.latest).toLowerCase();
  const text = /^de([-_]|$)/.test(locale) ? (MESSAGES_DE[key] ?? key) : key;
  const message = text.replace(/\{\{(\w+)\}\}/g, (_match, name: string) => String(args[name] ?? ""));
  recent.delete(message);
  recent.set(message, { key, args });
  if (recent.size > 200) recent.delete(recent.keys().next().value!);
  return message;
}

/** The parts of the latest messages, so that a message about to be stored can stay translatable. */
const recent = new Map<string, { key: string; args: Record<string, unknown> }>();

/** For a message that is stored and shown later: returns it in the language of the moment it is read. */
export function keepTranslatable(message: string): () => string {
  const parts = recent.get(message);
  if (!parts) return () => message;
  const args = Object.entries(parts.args).map(([name, value]) => [name, typeof value === "string" ? keepTranslatable(value) : () => value] as const);
  return () => say(parts.key, Object.fromEntries(args.map(([name, read]) => [name, read()])));
}

/** Errors the code reacts to carry a code, because their text depends on the language. */
export type ErrorCode = "backup-kept" | "foreign-chat" | "journal-write" | "lead-switch" | "repair-open";

export function codedError(code: ErrorCode, message: string): Error {
  return Object.assign(new Error(message), { botsCode: code });
}

export function hasErrorCode(error: unknown, code: ErrorCode): boolean {
  return error instanceof Error && (error as { botsCode?: unknown }).botsCode === code;
}
