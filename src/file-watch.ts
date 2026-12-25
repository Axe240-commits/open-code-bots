import nodeFs from "node:fs";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { say } from "./server-i18n.js";

const MAX_PATTERNS = 20;
const MAX_PATTERN_LENGTH = 200;
/** More than anybody needs; keeps the matching fast. */
const MAX_WILDCARDS = 10;
/** Never watched: they change all the time without anybody having done something. */
const IGNORED = new Set([".git", "node_modules", ".DS_Store"]);

/** Turns `docs`, `*.md` or `src/**` + `/*.{ts,tsx}` into a test. Throws with a message for the user. */
function compile(pattern: string): RegExp {
  const invalid = () => new Error(say("The file pattern “{{pattern}}” is invalid.", { pattern }));
  if (pattern.length > MAX_PATTERN_LENGTH || (pattern.match(/\*+|\?/g)?.length ?? 0) > MAX_WILDCARDS) throw invalid();
  if (path.isAbsolute(pattern) || /^[A-Za-z]:|\\/.test(pattern) || pattern.split("/").includes("..")) {
    throw new Error(say("The file pattern “{{pattern}}” must be relative to the working folder, for example docs or **/*.md.", { pattern }));
  }
  const text = pattern.normalize("NFC").replace(/^(\.\/+)+/, "").replace(/\/+$/, "");
  let source = "";
  let isOpen = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i]!;
    if (text.startsWith("**/", i) && (i === 0 || text[i - 1] === "/")) {
      source += "(?:[^/]+/)*";
      i += 2;
    } else if (char === "*") {
      const isDeep = text[i + 1] === "*";
      while (text[i + 1] === "*") i++;
      source += isDeep ? ".*" : "[^/]*";
    } else if (char === "?") source += "[^/]";
    else if (char === "{") {
      if (isOpen) throw invalid();
      isOpen = true;
      source += "(?:";
    } else if (char === "}") {
      if (!isOpen) throw invalid();
      isOpen = false;
      source += ")";
    } else if (char === "," && isOpen) source += "|";
    else source += char.replace(/[.+^$()|[\]\\]/g, "\\$&");
  }
  if (isOpen || (text === "" && pattern !== "./")) throw invalid();
  // A folder stands for everything in it.
  return new RegExp(text === "" || text === "." ? "^" : `^${source}(?:/|$)`);
}

/** Throws with a message for the user if a pattern cannot be used. */
export function fileMatcher(patterns: string[]): (file: string) => boolean {
  if (patterns.length === 0) throw new Error(say("Please say which files the routine should watch."));
  if (patterns.length > MAX_PATTERNS) throw new Error(say("There can be no more than {{count}} file patterns.", { count: MAX_PATTERNS }));
  const tests = patterns.map(compile);
  return (file) => {
    const name = file.normalize("NFC");
    return !name.split("/").some((part) => IGNORED.has(part)) && tests.some((test) => test.test(name));
  };
}

/** Tells about every change below a folder, by its path relative to it. */
export type WatchFolder = (directory: string, changed: (file: string) => void, failed: (error: unknown) => void) => { close: () => void };

const watchFolder: WatchFolder = (directory, changed, failed) => {
  const watcher = nodeFs.watch(directory, { recursive: true, persistent: false }, (_, file) => {
    if (file) changed(String(file).split(path.sep).join("/"));
  });
  watcher.on("error", failed);
  return watcher;
};

export type FileTriggerOptions = {
  /** Starts the run. Whatever it throws is shown at the routine. */
  fire: (id: string, files: string[]) => Promise<void>;
  /** When the last run of the owner ended (0: never), or null while one is going on. */
  idleSince: (id: string) => number | null;
  /** A folder can no longer be watched; it is tried again with the next `set`. */
  failed: (id: string) => void;
  /** Something that is shown has changed. */
  changed: () => void;
  /** Files below this folder never count, such as the data of the plugin itself. */
  ignored?: string;
  watch?: WatchFolder;
  /** In ms: silence after the last change, longest wait after the first one, shortest time between two starts. */
  quiet?: number;
  patience?: number;
  gap?: number;
  /** How often the folders are checked. */
  check?: number;
};

/** Starts within an hour. Without this limit, two bots that react to each other's files would never stop. */
export const MAX_STARTS_PER_HOUR = 12;
const HOUR = 3_600_000;
/** A change that the end of a run has caused may be reported a little later. */
const AFTERMATH = 1_500;

type Entry = {
  key: string;
  directory: string;
  node: string;
  matches: (file: string) => boolean;
  watcher: { close: () => void };
  since: number;
  /** Changed files that no run knows yet, and when the first of them was noticed. */
  pending: Set<string>;
  first: number;
  timer: ReturnType<typeof setTimeout> | null;
  isFiring: boolean;
  isDead: boolean;
};

/** Watches folders for routines and starts them once things have calmed down. */
export function createFileTriggers(options: FileTriggerOptions) {
  const { quiet = 5_000, patience = 60_000, gap = 60_000, check = 60_000, watch = watchFolder } = options;
  const entries = new Map<string, Entry>();
  /** Kept although a routine is set up anew, so that this does not lift the limit. */
  const starts = new Map<string, number[]>();
  const problems = new Map<string, string>();
  let isClosed = false;

  const nodeOf = async (directory: string) => {
    const stat = await fs.stat(directory).catch(() => null);
    return stat?.isDirectory() ? `${stat.dev}:${stat.ino}` : null;
  };

  function report(id: string, problem: string | null): void {
    if ((problems.get(id) ?? null) === problem) return;
    if (problem === null) problems.delete(id);
    else problems.set(id, problem);
    options.changed();
  }

  function clear(id: string): void {
    const entry = entries.get(id);
    if (!entry) return;
    entries.delete(id);
    entry.isDead = true;
    if (entry.timer) clearTimeout(entry.timer);
    entry.watcher.close();
  }

  function schedule(id: string, entry: Entry, wait: number): void {
    if (entry.timer) clearTimeout(entry.timer);
    entry.timer = setTimeout(() => {
      entry.timer = null;
      void start(id, entry);
    }, Math.max(0, wait));
    entry.timer.unref?.();
  }

  async function start(id: string, entry: Entry): Promise<void> {
    if (entry.isDead || entry.isFiring || entry.pending.size === 0) return;
    // The chat is in use; afterwards the changes are still new to it.
    if (options.idleSince(id) === null) return schedule(id, entry, quiet);
    const now = Date.now();
    const recent = (starts.get(id) ?? []).filter((at) => now - at < HOUR);
    const last = recent.at(-1);
    if (last !== undefined && now - last < gap) return schedule(id, entry, last + gap - now);
    if (recent.length >= MAX_STARTS_PER_HOUR) {
      report(id, say("Files changed too often: {{count}} runs were started within an hour. The next one follows later.", { count: MAX_STARTS_PER_HOUR }));
      return schedule(id, entry, recent[0]! + HOUR - now);
    }
    const files = [...entry.pending].sort();
    entry.pending.clear();
    starts.set(id, [...recent, now]);
    entry.isFiring = true;
    try {
      await options.fire(id, files);
      report(id, null);
    } catch (error) {
      if (!entry.isDead) report(id, say("Files changed, but the run was not started: {{error}}", { error: error instanceof Error ? error.message : String(error) }));
    } finally {
      entry.isFiring = false;
      if (entry.pending.size > 0 && !entry.isDead) schedule(id, entry, quiet);
    }
  }

  async function noticed(id: string, entry: Entry, file: string): Promise<void> {
    if (entry.isDead || !entry.matches(file)) return;
    const full = path.join(entry.directory, file);
    if (options.ignored && !path.relative(options.ignored, full).startsWith("..")) return;
    const at = Date.now();
    const stat = await fs.lstat(full).catch(() => null);
    if (entry.isDead || stat?.isDirectory()) return;
    // The system may also report what happened shortly before; for a deleted file only the time of the report is known.
    const changed = stat ? stat.ctimeMs : at;
    if (changed < entry.since + (stat ? 0 : AFTERMATH)) return;
    // What the bot does itself is nothing new to it, and would start it over and over.
    const idle = options.idleSince(id);
    if (idle === null || changed <= idle + AFTERMATH) return;
    if (entry.pending.size === 0) entry.first = at;
    entry.pending.add(file);
    if (!entry.isFiring) schedule(id, entry, Math.min(quiet, entry.first + patience - at));
  }

  function fail(id: string, entry: Entry): void {
    if (entry.isDead) return;
    clear(id);
    options.failed(id);
  }

  // Not every system reports that a watched folder is gone.
  const checking = setInterval(() => {
    for (const [id, entry] of entries) void nodeOf(entry.directory).then((node) => node === entry.node || fail(id, entry));
  }, check);
  checking.unref?.();

  return {
    /** Watches these files for a routine; does nothing if it does so already. Throws if that is not possible. */
    async set(id: string, directory: string, patterns: string[]): Promise<void> {
      const key = JSON.stringify([directory, patterns]);
      const matches = fileMatcher(patterns);
      const node = await nodeOf(directory);
      if (isClosed) return;
      const known = entries.get(id);
      if (known && known.key === key && known.node === node) return;
      clear(id);
      if (!node) throw new Error(say("The working folder does not exist: {{normalized_directory}}", { normalized_directory: directory }));
      if (!path.relative(path.resolve(directory), os.homedir()).startsWith("..")) {
        throw new Error(say("The home folder as a whole cannot be watched. Please choose a working folder inside it."));
      }
      const entry: Entry = { key, directory, node, matches, watcher: { close: () => undefined }, since: Date.now(), pending: new Set(), first: 0, timer: null, isFiring: false, isDead: false };
      try {
        entry.watcher = watch(
          directory,
          (file) => void noticed(id, entry, file).catch(() => undefined),
          () => fail(id, entry),
        );
      } catch (error) {
        throw new Error(say("The working folder cannot be watched: {{error}}", { error: error instanceof Error ? error.message : String(error) }));
      }
      entries.set(id, entry);
    },
    /** Stops watching for all other routines. */
    keep(ids: Set<string>): void {
      for (const id of entries.keys()) if (!ids.has(id)) clear(id);
      for (const map of [problems, starts]) for (const id of map.keys()) if (!ids.has(id)) map.delete(id);
    },
    /** Why the last change did not start a run. */
    problem: (id: string): string | null => problems.get(id) ?? null,
    close(): void {
      isClosed = true;
      clearInterval(checking);
      for (const id of entries.keys()) clear(id);
    },
  };
}
export type FileTriggers = ReturnType<typeof createFileTriggers>;
