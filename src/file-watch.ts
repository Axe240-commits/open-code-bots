import nodeFs from "node:fs";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { say } from "./server-i18n.js";

const MAX_PATTERNS = 20;
const MAX_PATTERN_LENGTH = 200;
/** Of one pattern with braces. */
const MAX_VARIANTS = 50;
/** Never watched: they change all the time without anybody having done something. */
const IGNORED = new Set([".git", "node_modules", ".DS_Store"]);

/** What one character may be, or a loop. `folders` and `folder` together stand for any number of whole folders. */
type Token = { char: string } | "one" | "star" | "all" | "folders" | "folder";

/** All ways to write a pattern without braces. */
function expand(pattern: string, invalid: () => Error): string[] {
  let done = [""];
  for (const [part] of pattern.matchAll(/\{[^{}]*\}|[^{}]+|[{}]/g)) {
    if (part === "{" || part === "}") throw invalid();
    const options = part.startsWith("{") ? part.slice(1, -1).split(",") : [part];
    if (done.length * options.length > MAX_VARIANTS) throw invalid();
    done = done.flatMap((start) => options.map((option) => start + option));
  }
  return done;
}

function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  for (let i = 0; i < text.length; i++) {
    const char = text[i]!;
    if (text.startsWith("**/", i) && (i === 0 || text[i - 1] === "/")) {
      tokens.push("folders", "folder");
      i += 2;
    } else if (char === "*") {
      const isDeep = text[i + 1] === "*";
      while (text[i + 1] === "*") i++;
      tokens.push(isDeep ? "all" : "star");
    } else tokens.push(char === "?" ? "one" : { char });
  }
  return tokens;
}

/**
 * Follows all possibilities at once, so the time is at most the length of the pattern times that of the name. A regular
 * expression could take for ever and hold up everything else.
 */
function matchesTokens(tokens: Token[], name: string): boolean {
  let open = new Set<number>();
  const enter = (to: Set<number>, at: number): void => {
    if (to.has(at)) return;
    to.add(at);
    if (tokens[at] === "star" || tokens[at] === "all") enter(to, at + 1);
    else if (tokens[at] === "folders") enter(to, at + 2);
  };
  enter(open, 0);
  for (let i = 0; i < name.length && open.size > 0; i++) {
    const char = name[i]!;
    // A folder stands for everything in it.
    if (char === "/" && open.has(tokens.length)) return true;
    const next = new Set<number>();
    for (const at of open) {
      const token = tokens[at];
      if (token === undefined) continue;
      if (typeof token === "object") {
        if (token.char === char) enter(next, at + 1);
      } else if (token === "all") enter(next, at);
      else if (char === "/") {
        if (token === "folder") enter(next, at - 1);
      } else if (token === "one") enter(next, at + 1);
      else enter(next, token === "folders" ? at + 1 : at);
    }
    open = next;
  }
  return open.has(tokens.length);
}

/** Turns `docs`, `*.md` or `src/**` + `/*.{ts,tsx}` into a test. Throws with a message for the user. */
function compile(pattern: string): (name: string) => boolean {
  const invalid = () => new Error(say("The file pattern “{{pattern}}” is invalid.", { pattern }));
  if (pattern.length > MAX_PATTERN_LENGTH) throw invalid();
  const variants = expand(pattern.normalize("NFC"), invalid);
  if ([pattern, ...variants].some((item) => path.isAbsolute(item) || /^[A-Za-z]:|\\/.test(item) || item.split("/").includes(".."))) {
    throw new Error(say("The file pattern “{{pattern}}” must be relative to the working folder, for example docs or **/*.md.", { pattern }));
  }
  const tests = variants.map((item) => {
    const text = item.replace(/^(?:\.\/+)+/, "").replace(/\/+$/, "");
    if (text === "" && !item.startsWith(".")) throw invalid();
    // The working folder itself.
    return tokenize(text === "" || text === "." ? "**" : text);
  });
  return (name) => tests.some((tokens) => matchesTokens(tokens, name));
}

/** Throws with a message for the user if a pattern cannot be used. */
export function fileMatcher(patterns: string[]): (file: string) => boolean {
  if (patterns.length === 0) throw new Error(say("Please say which files the routine should watch."));
  if (patterns.length > MAX_PATTERNS) throw new Error(say("There can be no more than {{count}} file patterns.", { count: MAX_PATTERNS }));
  const tests = patterns.map(compile);
  return (file) => {
    const name = file.normalize("NFC");
    return !name.split("/").some((part) => IGNORED.has(part)) && tests.some((test) => test(name));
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
  /** The runs of the owner of this routine. `isBusy` as soon as one has begun, even if it is not among them yet. */
  runs: (id: string) => { isBusy: boolean; known: Array<{ started: number; ended: number | null }> };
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
/** Linux takes the time of a change from a coarser clock, which lags behind by up to one tick; in ms. */
const CLOCK_LAG = 10;
/** A change that the end of a run has caused may be reported a little later. */
const AFTERMATH = 1_500;

/** Whether `file` is this folder or something in it. */
function isInside(folder: string, file: string): boolean {
  const relative = path.relative(folder, file);
  return relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

type Entry = {
  key: string;
  directory: string;
  ignored: string | null;
  node: string;
  matches: (file: string) => boolean;
  watcher: { close: () => void };
  since: number;
  /** Files with the time of their first and last change, and when the first of them was noticed. */
  pending: Map<string, [number, number]>;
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

  /** What the bot does itself is nothing new to it, and would start it over and over. */
  const isOwn = (known: ReturnType<FileTriggerOptions["runs"]>["known"], at: number) =>
    known.some((run) => at >= run.started - CLOCK_LAG && (run.ended === null || at <= run.ended + AFTERMATH));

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
    const { isBusy, known } = options.runs(id);
    // The chat is in use; what has changed before is still new to it afterwards.
    if (isBusy) return schedule(id, entry, quiet);
    // Only now it is certain which runs there were: a change may be noticed before the run it comes from.
    for (const [file, times] of entry.pending) if (times.every((at) => isOwn(known, at))) entry.pending.delete(file);
    if (entry.pending.size === 0) return;
    const now = Date.now();
    const recent = (starts.get(id) ?? []).filter((at) => now - at < HOUR);
    const last = recent.at(-1);
    if (last !== undefined && now - last < gap) return schedule(id, entry, last + gap - now);
    if (recent.length >= MAX_STARTS_PER_HOUR) {
      report(id, say("Files changed too often: {{count}} runs were started within an hour. The next one follows later.", { count: MAX_STARTS_PER_HOUR }));
      return schedule(id, entry, recent[0]! + HOUR - now);
    }
    const files = [...entry.pending.keys()].sort();
    entry.pending.clear();
    entry.isFiring = true;
    try {
      await options.fire(id, files);
      starts.set(id, [...recent, now]);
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
    if (entry.ignored && isInside(entry.ignored, full)) return;
    const at = Date.now();
    const stat = await fs.lstat(full).catch(() => null);
    if (entry.isDead || stat?.isDirectory()) return;
    // The system may also report what happened shortly before; for a deleted file only the time of the report is known.
    const changed = stat ? stat.ctimeMs : at;
    if (changed < entry.since + (stat ? 0 : AFTERMATH)) return;
    if (isOwn(options.runs(id).known, changed)) return;
    if (entry.pending.size === 0) entry.first = at;
    entry.pending.set(file, [entry.pending.get(file)?.[0] ?? changed, changed]);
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
      // Links and another spelling lead to the same folder.
      const [folder, home, ignored] = await Promise.all([directory, os.homedir(), options.ignored ?? null].map((item) => item && fs.realpath(item).catch(() => path.resolve(item))));
      if (isClosed) return;
      if (isInside(folder!, home!)) {
        throw new Error(say("The home folder as a whole cannot be watched. Please choose a working folder inside it."));
      }
      const entry: Entry = { key, directory: folder!, ignored: ignored ?? null, node, matches, watcher: { close: () => undefined }, since: Date.now(), pending: new Map(), first: 0, timer: null, isFiring: false, isDead: false };
      try {
        entry.watcher = watch(
          entry.directory,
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
      for (const id of problems.keys()) if (!ids.has(id)) problems.delete(id);
      // Switching a routine off and on must not lift its limit.
      for (const [id, times] of starts) if (Date.now() - times.at(-1)! >= HOUR) starts.delete(id);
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
