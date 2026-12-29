import { randomUUID } from "node:crypto";
import { dataVersion, unknownFields } from "./data-format.js";
import { fileMatcher, type FileTriggers } from "./file-watch.js";
import { scheduleProblem } from "./schedule.js";
import { say } from "./server-i18n.js";
import { MAX_ROUTINES, type RemovingRoutine, type Trigger } from "./types.js";

/** Whom a routine works for: a bot, or a team as a whole. */
export type RoutineOwner = { agentId: string; teamId: null } | { agentId: null; teamId: string };

export type RoutineConfig = { name: string; enabled: boolean; trigger: Trigger; prompt: string };

/** An automation that may exist for a routine. */
export type KnownAutomation = {
  /** `null`: its creation was started, the answer is not known yet. */
  id: string | null;
  /** Chats it may write to. One without the ID of its routine counts only if it does so. */
  sessions: string[];
  /** Its folder. The global list of the host leaves out folders that are switched off. */
  directory: string;
  /** Seen at the host and recognised. Only then its ID alone is enough to delete it. */
  verified: boolean;
  /** Turned out to be something else. Never deleted by its ID. */
  foreign: boolean;
};

export type StoredRoutine = RoutineConfig &
  RoutineOwner & {
    id: string;
    created: number;
    /** All automations that may exist for it. A new one is created only when none of them is left. */
    known: KnownAutomation[];
    /** The user wants an automation as configured here. Without it, one that is gone stays gone. */
    pending: boolean;
    /** When changed files or a button have started it last. For the others OpenCode knows that. */
    lastStart?: number;
  };

export type RoutineState = {
  /** `off`: switched off. `waiting`: not compared with the host yet. `missing`: its automation was deleted elsewhere. */
  status: "active" | "paused" | "done" | "off" | "waiting" | "missing" | "error";
  error: string | null;
  nextDueAt: unknown;
  lastRunAt: unknown;
  lastOutcome: string | null;
};

/** The single routine of a bot as stored in agents.json before the list. */
export type LegacyRoutine = {
  agentId: string;
  agentName: string;
  /** All chats of the bot, and the folder of the current one. */
  sessions: string[];
  directory: string;
  /** What the bot does when its routine has no task of its own. */
  runPrompt: string;
  routine: { enabled: boolean; trigger: Trigger; prompt: string; name?: string; automationId?: string | null; automationName?: string };
};

/** `shown`: whose routine it was and how it looked, as long as its automation may still run. */
type Shown = RoutineOwner & { name: string; trigger: Trigger };
type Removed = { id: string; known: KnownAutomation[]; shown?: Shown };
type Automation = Record<string, unknown> & { id: string };

export type RoutineOptions = {
  read: () => Promise<unknown | null>;
  write: (content: string) => Promise<void>;
  automations: {
    /** Without a folder: what the host lists globally. With one: all of this folder, or a rejection. */
    list: (directory?: string) => Promise<Automation[]>;
    create: (input: Record<string, unknown>) => Promise<unknown>;
    /** Whether it was deleted by this call; `false` when it was gone already. */
    delete: (id: string) => Promise<boolean>;
  };
  /** How long the host may take for one answer. */
  answerWithin?: number;
  /** The chat a routine writes to, with its folder; null when there is none. Calls `assertOpen` before it changes anything. */
  target: (owner: RoutineOwner, assertOpen: () => void) => Promise<{ sessionID: string; directory: string } | null>;
  /** Watches files for routines that wait for changes. */
  files: Pick<FileTriggers, "set" | "keep" | "problem" | "close">;
  /** Starts a run of a routine that has no automation. */
  send: (owner: RoutineOwner, sessionID: string, routine: RoutineConfig & { id: string }, files: string[]) => Promise<void>;
  changed: () => void;
  now?: () => number;
};

/** Thrown by `target`: a run in this chat would work with outdated settings. */
export class UnpreparedError extends Error {}

/** Thrown by `automations.create`: OpenCode does not accept it as it is, so trying again is no use. */
export class RefusedError extends Error {}

const ANSWER_WITHIN = 10_000;
/** Kept in the state of an automation, which the host stores and returns unchanged. */
const MARKER = "agentSidebarRoutine";

/**
 * Routines whose automation the host is still creating, although nobody waits for the answer any more. Such a call ends
 * with the process at the latest, so this holds for all instances of the plugin in it.
 */
const CREATING = Symbol.for("agent-sidebar.creating");
const creating = ((globalThis as { [CREATING]?: Set<string> })[CREATING] ??= new Set<string>());

const isObject = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === "string" && value.trim() !== "";
const isID = (value: unknown): value is string | null => value === null || isText(value);

function isTrigger(value: unknown): value is Trigger {
  if (!isObject(value) || (value.tz !== undefined && typeof value.tz !== "string")) return false;
  if (value.type === "files") return Array.isArray(value.patterns) && value.patterns.length > 0 && value.patterns.every(isText);
  return (value.type === "cron" && isText(value.cron)) || (value.type === "every" && isText(value.every));
}

const isKnown = (value: unknown): value is KnownAutomation[] =>
  Array.isArray(value) &&
  value.every((item) => isObject(item) && isID(item.id) && Array.isArray(item.sessions) && item.sessions.every(isText) && isText(item.directory) && typeof item.verified === "boolean" && typeof item.foreign === "boolean");

/** Exactly one owner. */
const isOwner = (value: unknown): value is RoutineOwner =>
  isObject(value) && isID(value.agentId) && isID(value.teamId) && (value.agentId === null) !== (value.teamId === null);

const isShown = (value: unknown): boolean => value === undefined || (isObject(value) && typeof value.name === "string" && isTrigger(value.trigger) && isOwner(value));

const isRoutine = (value: unknown): value is StoredRoutine =>
  isObject(value) &&
  isText(value.id) &&
  typeof value.name === "string" &&
  typeof value.enabled === "boolean" &&
  isTrigger(value.trigger) &&
  isText(value.prompt) &&
  typeof value.created === "number" &&
  isKnown(value.known) &&
  typeof value.pending === "boolean" &&
  (value.lastStart === undefined || typeof value.lastStart === "number") &&
  isOwner(value);

type Stored = {
  routines: StoredRoutine[];
  /** Deleted routines whose automations may still exist. */
  removed: Removed[];
  /** Bots whose single routine has been taken over; it must not come back once it is deleted here. */
  migrated: string[];
  /** Owners whose deletion has begun. Only this proves that routines without an owner may go. */
  leaving: RoutineOwner[];
};
const EMPTY: Stored = { routines: [], removed: [], migrated: [], leaving: [] };

const isStored = (value: Record<string, unknown>): boolean =>
  Array.isArray(value.routines) &&
  value.routines.every(isRoutine) &&
  new Set(value.routines.map((item) => item.id)).size === value.routines.length &&
  Array.isArray(value.removed) &&
  value.removed.every((item) => isObject(item) && isText(item.id) && isKnown(item.known) && isShown(item.shown)) &&
  Array.isArray(value.migrated) &&
  value.migrated.every(isText) &&
  Array.isArray(value.leaving) &&
  value.leaving.every(isOwner);

function parse(raw: unknown): { file: Record<string, unknown>; data: Stored } {
  dataVersion("routines.json", raw);
  if (!isObject(raw) || !isStored(raw)) throw new Error(say("routines.json contains invalid data. Nothing was changed."));
  const { routines, removed, migrated, leaving } = structuredClone(raw) as unknown as Stored;
  return { file: unknownFields(raw, { version: 1, ...EMPTY }), data: { routines, removed, migrated, leaving } };
}

const sameTrigger = (a: Trigger, b: unknown): boolean =>
  isTrigger(b) &&
  (a.tz ?? "") === (b.tz ?? "") &&
  (a.type === "cron" ? b.type === "cron" && a.cron === b.cron : a.type === "every" ? b.type === "every" && a.every === b.every : b.type === "files" && JSON.stringify(a.patterns) === JSON.stringify(b.patterns));

const sameConfig = (a: RoutineConfig, b: RoutineConfig): boolean =>
  a.name === b.name && a.enabled === b.enabled && a.prompt === b.prompt && sameTrigger(a.trigger, b.trigger);

const sameOwner = (a: RoutineOwner, b: RoutineOwner) => a.agentId === b.agentId && a.teamId === b.teamId;

/**
 * The routines of all bots and teams. What is wanted is stored first, then the automations of the host are brought in
 * line with it. Every automation carries the ID of its routine, and its folder is stored before it is created. So after
 * a crash or an answer that got lost, the next comparison finds out what is there. Automations of others are never
 * touched: whatever cannot be told apart for certain stays, and is reported.
 */
export function createRoutines(options: RoutineOptions) {
  const now = options.now ?? (() => Date.now());
  let file: Record<string, unknown> = {};
  let data: Stored = EMPTY;
  let broken: string | null = say("The routines are not loaded yet.");
  let closing = false;
  /** Something was seen that only a comparison can settle, such as two automations of the same routine. */
  let unsettled = false;
  /** `data` holds something that could not be written. */
  let unsaved = false;
  const states = new Map<string, RoutineState>();
  /** Why the automations of deleted routines are still there. */
  const removals = new Map<string, string>();
  /** Why OpenCode does not accept a routine as it is, and whether one that was running had to go for it. */
  const refused = new Map<string, { reason: string; wasRunning: boolean }>();
  /** The chat each routine was last set up for. */
  const targets = new Map<string, string>();
  let queue: Promise<unknown> = Promise.resolve();

  const enqueue = <T>(work: () => Promise<T>): Promise<T> => {
    const next = queue.then(work, work);
    queue = next.catch(() => undefined);
    return next;
  };

  function assertOpen(): void {
    if (closing) throw new Error(say("The bots are not active in this folder. Please restart OpenCode completely."));
  }

  function assertUsable(): void {
    if (broken) throw new Error(broken);
    assertOpen();
  }

  /** Stores the new state first; if that fails, nothing has changed. */
  async function store(next: Partial<Stored>): Promise<void> {
    assertOpen();
    const all = { ...data, ...next };
    // Never write what the next start would refuse to read.
    if (!isStored(all)) throw new Error(say("The routine contains invalid data and was not saved."));
    await options.write(JSON.stringify({ ...file, version: 1, ...all }, null, 2));
    data = all;
    unsaved = false;
  }
  const change = (id: string, next: Partial<Pick<StoredRoutine, "known" | "pending" | "enabled" | "lastStart">>) =>
    store({ routines: data.routines.map((item) => (item.id === id ? { ...item, ...next } : item)) });

  /** Asks the host. Nothing is asked any more once the plugin is closing, and no answer is waited for forever. */
  function ask<T>(question: () => Promise<T>): Promise<T> {
    assertOpen();
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(say("OpenCode gives no answer."))), options.answerWithin ?? ANSWER_WITHIN);
      timer.unref?.();
      void question()
        .then(resolve, reject)
        .finally(() => clearTimeout(timer));
    });
  }

  const markerOf = (item: Automation) => (isObject(item.state) ? item.state[MARKER] : undefined);
  const chatOf = (item: Automation) => {
    const to = isObject(item.action) && item.action.type === "prompt" && isObject(item.action.to) ? item.action.to : {};
    return typeof to.session === "string" ? to.session : null;
  };

  function matches(item: Automation, routine: StoredRoutine, sessionID: string): boolean {
    return (
      chatOf(item) === sessionID &&
      (item.action as { prompt?: unknown }).prompt === routine.prompt &&
      sameTrigger(routine.trigger, item.trigger) &&
      // The name alone is no reason to replace an automation that the user did not ask to change.
      (item.name === routine.name || !routine.pending)
    );
  }

  const stateOf = (status: RoutineState["status"], error: string | null = null, item?: Automation): RoutineState => ({
    status,
    error,
    nextDueAt: item?.nextDueAt ?? null,
    lastRunAt: item?.lastRunAt ?? null,
    lastOutcome: typeof item?.lastOutcome === "string" ? item.lastOutcome : null,
  });
  const stateFrom = (item: Automation) => stateOf(item.status === "paused" || item.status === "done" ? item.status : "active", null, item);

  const isConfirmed = ({ status }: RoutineState) => status === "active" || status === "paused" || status === "done";

  const textOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

  function isOwn(id: string, known: KnownAutomation[], item: Automation): boolean {
    const marker = markerOf(item);
    const chat = chatOf(item);
    if (chat === null || (marker !== undefined && marker !== id)) return false;
    // Whoever has pointed it at another chat has made it something else.
    return known.some((entry) => (marker === id || entry.id === item.id) && entry.sessions.includes(chat));
  }

  const isForeign = (id: string, known: KnownAutomation[], entry: KnownAutomation, items: Map<string, Automation>) =>
    entry.id !== null && items.has(entry.id) && !isOwn(id, known, items.get(entry.id)!);

  /**
   * The only way to list automations. Whatever an answer shows to be something else is noted before anything else happens,
   * for all routines alike: once it is out of sight, its ID alone must not be enough to delete it. That holds at once,
   * even if it cannot be stored yet.
   */
  async function look(directory?: string): Promise<Map<string, Automation>> {
    const items = new Map((await ask(() => options.automations.list(directory))).map((item) => [item.id, item]));
    const note = <T extends Removed>(item: T): T => {
      if (!item.known.some((entry) => !entry.foreign && isForeign(item.id, item.known, entry, items))) return item;
      unsaved = true;
      return { ...item, known: item.known.map((entry) => (isForeign(item.id, item.known, entry, items) ? { ...entry, foreign: true } : entry)) };
    };
    data = { ...data, routines: data.routines.map(note), removed: data.removed.map(note) };
    if (unsaved) await store({});
    return items;
  }

  const knownOf = (id: string) => [...data.routines, ...data.removed].find((item) => item.id === id)?.known ?? [];

  /** What the host knows about the automations of a routine. */
  async function survey(id: string, directory?: string) {
    const items = await look();
    const unseen = new Set<string>();
    for (const folder of new Set([...knownOf(id).map((item) => item.directory), ...(directory ? [directory] : [])])) {
      try {
        for (const [key, item] of await look(folder)) items.set(key, item);
      } catch (error) {
        assertOpen();
        // Without the folder of the new automation nothing can be done; others may be gone for good.
        if (folder === directory || unsaved) throw error;
        unseen.add(folder);
      }
    }
    const known = knownOf(id);
    /** Noted for another routine as well, so the ID proves nothing. */
    const isShared = (automationID: string) =>
      [...data.routines, ...data.removed].some((other) => other.id !== id && other.known.some((entry) => entry.id === automationID && !entry.foreign));
    return {
      own: [...items.values()].filter((item) => isOwn(id, known, item)),
      /** Stored for this routine, but in fact something else. */
      foreign: known.filter((entry) => isForeign(id, known, entry, items)),
      /** They may exist, but the host does not show their folder. */
      hidden: known.filter((entry) => !entry.foreign && unseen.has(entry.directory) && (entry.id === null || !items.has(entry.id))),
      /** Not listed although its folder is shown or it was recognised before. */
      unlisted: known.flatMap((entry) =>
        entry.id !== null && !entry.foreign && !items.has(entry.id) && (entry.verified || !unseen.has(entry.directory)) ? [{ id: entry.id, shared: isShared(entry.id) }] : [],
      ),
    };
  }

  const foreignError = (id: string) => new Error(say("Automation {{id}} belongs to something else and was left alone. Save the routine to create a new one.", { id }));

  /** Deletes all automations of a routine except `kept`. Returns only when it is certain that none is left. `taken` collects those deleted here, with their last known state. */
  async function vacate(id: string, kept?: Automation, taken = new Map<string, unknown>()): Promise<void> {
    // It may still turn up, and then there would be two, or one that nobody knows.
    if (!kept && creating.has(id)) throw new Error(say("OpenCode is still creating the automation of this routine."));
    const { own, hidden, unlisted } = await survey(id);
    const uncertain = hidden.find((entry) => !entry.verified || entry.id === null);
    if (uncertain) throw new Error(say("The folder {{directory}} cannot be checked for an old automation of this routine.", { directory: uncertain.directory }));
    const failed = (error: unknown) => new Error(say("The old automation could not be removed: {{error}}", { error: textOf(error) }));
    const shared = unlisted.find((item) => item.shared);
    // When a routine is deleted, the other one still knows the automation.
    if (shared && data.routines.some((item) => item.id === id)) {
      throw new Error(say("Automation {{id}} is noted for two routines, and OpenCode does not show it. Delete one of the two routines first.", { id: shared.id }));
    }
    // The host may leave out an automation that still runs, so those are deleted by their ID as well.
    for (const item of [...own, ...unlisted.filter((entry) => !entry.shared)]) {
      if (item.id === kept?.id) continue;
      const isTaken = await ask(() => options.automations.delete(item.id)).catch((error: unknown) => {
        throw failed(error);
      });
      if (isTaken) taken.set(item.id, "status" in item ? item.status : undefined);
    }
    // An answer alone is no proof.
    const after = await survey(id);
    for (const item of after.own) taken.delete(item.id);
    if (after.own.some((item) => item.id !== kept?.id)) throw failed(say("The response of the host is unusable."));
    // Meanwhile it may have become something else, or be gone.
    if (kept && !after.own.some((item) => item.id === kept.id)) throw foreignError(kept.id);
  }

  /** Takes the automation of a routine away until its chat is ready again. One that is paused does not run and stays. */
  async function suspend(id: string): Promise<void> {
    const { own } = await survey(id);
    if (own.length > 0 && own.every((item) => item.status === "paused")) return;
    const taken = new Map<string, unknown>();
    /**
     * It comes back only if it was running and was taken away here, not if the user has deleted it or made it something
     * else, even just now. One that was paused, or that is not listed and may have been, counts as missing instead, also
     * when the user has just saved the routine.
     */
    const settle = async (gone: Partial<StoredRoutine>) => {
      if ([...taken.values()].includes("active")) await change(id, { ...gone, pending: true });
      else if (taken.size > 0) await change(id, { pending: false });
    };
    try {
      // Also without one in the list: the host may leave out one that still runs.
      await vacate(id, undefined, taken);
    } catch (error) {
      // Only the proof may be missing.
      await settle({});
      throw error;
    }
    await settle({ known: [] });
  }

  type Target = Awaited<ReturnType<RoutineOptions["target"]>>;
  /** Asks only once per comparison and owner: each answer may take long while everything else waits. */
  function askTargets(): (owner: RoutineOwner) => Promise<Target> {
    const answers = new Map<string, Promise<Target>>();
    return ({ agentId, teamId }) => {
      const key = JSON.stringify([agentId, teamId]);
      const answer = answers.get(key) ?? options.target({ agentId, teamId } as RoutineOwner, assertOpen);
      answers.set(key, answer);
      return answer;
    };
  }

  async function bringInLine(id: string, targetFor: ReturnType<typeof askTargets>): Promise<void> {
    const get = () => data.routines.find((item) => item.id === id)!;
    if (!get().enabled) {
      await vacate(id);
      if (get().known.length > 0 || get().pending) await change(id, { known: [], pending: false });
      targets.delete(id);
      states.set(id, stateOf("off"));
      return;
    }
    const target = await targetFor(get()).catch(async (error: unknown) => {
      if (error instanceof UnpreparedError) {
        await suspend(id).catch((failure: unknown) => {
          throw new Error(say("{{error}} The routine may still run with the old settings: {{failure}}", { error: textOf(error), failure: textOf(failure) }));
        });
      }
      throw error;
    });
    if (!target) throw new Error(say("There is no chat this routine could write to."));
    targets.set(id, target.sessionID);
    const { trigger: wanted } = get();
    if (wanted.type === "files") {
      // It may have run on a schedule before.
      await vacate(id);
      if (get().known.length > 0 || get().pending) await change(id, { known: [], pending: false });
      await options.files.set(id, target.directory, wanted.patterns);
      states.set(id, stateOf("active"));
      return;
    }
    const seen = await survey(id, target.directory);
    const isKnownID = (item: Automation) => get().known.some((entry) => entry.id === item.id);
    const right = seen.own.filter((item) => matches(item, get(), target.sessionID));
    let kept: Automation | undefined = right.find(isKnownID) ?? right[0];
    if (!kept) {
      if (seen.own.length > 0) {
        // A new automation would run at once, although the user has paused this routine.
        if (seen.own.every((item) => item.status === "paused")) {
          await change(id, { enabled: false, pending: false });
          return bringInLine(id, targetFor);
        }
        await change(id, { pending: true });
      } else if (!get().pending && get().known.length > 0) {
        if (seen.foreign.length > 0) throw foreignError(seen.foreign[0]!.id!);
        if (seen.hidden.length > 0) throw new Error(say("The folder {{directory}} cannot be checked for an old automation of this routine.", { directory: seen.hidden[0]!.directory }));
        // Deleted by the user. It comes back only when the routine is saved.
        states.set(id, stateOf("missing"));
        return;
      }
      // Removed first: the routine must never run twice.
      const taken = new Map<string, unknown>();
      // Paused just now, see above.
      const isPaused = () => taken.size > 0 && [...taken.values()].every((status) => status === "paused");
      try {
        await vacate(id, undefined, taken);
      } catch (error) {
        // Only the proof may be missing; what is known stays noted for the next comparison.
        if (isPaused()) await change(id, { enabled: false, pending: false });
        throw error;
      }
      if (isPaused()) {
        await change(id, { enabled: false, known: [], pending: false });
        return bringInLine(id, targetFor);
      }
      await change(id, { known: [{ id: null, sessions: [target.sessionID], directory: target.directory, verified: false, foreign: false }], pending: true });
      const { name, trigger, prompt } = get();
      let failure: unknown = null;
      refused.delete(id);
      await ask(() => {
        creating.add(id);
        return Promise.resolve()
          .then(() => options.automations.create({
          sessionID: target.sessionID,
          directory: target.directory,
          name,
          trigger,
          action: { type: "prompt", prompt, to: { session: target.sessionID } },
          state: { [MARKER]: id },
        }))
          .finally(() => creating.delete(id));
      }).catch((error: unknown) => void (failure = error));
      // The list decides: an answer may get lost although the automation was created.
      kept = (await survey(id, target.directory)).own.find((item) => matches(item, get(), target.sessionID));
      if (!kept && failure instanceof RefusedError) refused.set(id, { reason: failure.message, wasRunning: [...taken.values()].includes("active") });
      if (!kept) throw failure ?? new Error(say("The automation was not created."));
    }
    const { id: automationID } = kept;
    const only: KnownAutomation[] = [{ id: automationID, sessions: [target.sessionID], directory: target.directory, verified: true, foreign: false }];
    if (get().known.length !== 1 || get().known[0]!.id !== automationID || seen.own.length > 1) await vacate(id, kept);
    if (get().pending || JSON.stringify(get().known) !== JSON.stringify(only)) await change(id, { known: only, pending: false });
    states.set(id, stateFrom(kept));
  }

  /** Runs `work` and tells when the states have changed. */
  async function watched(work: () => Promise<void>): Promise<void> {
    const seen = () => JSON.stringify([[...states], data.removed.map((item) => item.id), [...removals]]);
    const before = seen();
    await work();
    for (const map of [states, targets, refused]) for (const id of map.keys()) if (!data.routines.some((item) => item.id === id)) map.delete(id);
    options.files.keep(new Set(data.routines.filter((item) => item.enabled && item.trigger.type === "files").map((item) => item.id)));
    for (const id of removals.keys()) if (!data.removed.some((item) => item.id === id)) removals.delete(id);
    if (seen() !== before) options.changed();
  }

  const reconcile = (owner?: RoutineOwner) =>
    watched(async () => {
      unsettled = false;
      const targetFor = askTargets();
      for (const entry of data.removed) {
        try {
          await vacate(entry.id);
          await store({ removed: data.removed.filter((item) => item.id !== entry.id) });
        } catch (error) {
          // Tried again next time; it must not hold up the others.
          removals.set(entry.id, textOf(error));
        }
      }
      for (const { id } of data.routines.filter((item) => !owner || sameOwner(item, owner))) {
        if (closing) return;
        try {
          await bringInLine(id, targetFor);
        } catch (error) {
          states.set(id, stateOf("error", textOf(error)));
        }
      }
    });

  function check(config: RoutineConfig): RoutineConfig {
    if (!isTrigger(config.trigger)) throw new Error(say("The trigger of the routine is invalid."));
    if (config.trigger.type === "files") fileMatcher(config.trigger.patterns);
    // One that is switched off may be as it is, or it could not be switched off.
    const problem = config.enabled ? scheduleProblem(config.trigger) : null;
    if (problem) throw new Error(problem);
    if (!isText(config.prompt)) throw new Error(say("The routine has no task."));
    const trigger = structuredClone(config.trigger);
    return { name: config.name.trim() || say("Routine"), enabled: config.enabled, trigger, prompt: config.prompt };
  }

  /** The routine to be changed, if it is still as the user has seen it. */
  function current(owner: RoutineOwner, id: string, base?: RoutineConfig): StoredRoutine {
    const known = data.routines.find((item) => item.id === id && sameOwner(item, owner));
    if (!known) throw new Error(say("This routine no longer exists."));
    if (base && !sameConfig(known, base)) throw new Error(say("The routine has been changed in the meantime. Reload it before you save – your older version was not applied."));
    return known;
  }

  /** Forgets routines, but not their automations: those are remembered until the host confirms that they are gone. */
  async function drop(gone: StoredRoutine[], next: Partial<Stored> = {}): Promise<void> {
    await store({
      ...next,
      routines: data.routines.filter((item) => !gone.includes(item)),
      removed: [...data.removed, ...gone.map(({ id, known, agentId, teamId, name, trigger }) => ({ id, known, shown: { agentId, teamId, name, trigger } as Shown }))],
    });
  }

  return {
    load: () =>
      enqueue(async () => {
        try {
          const raw = await options.read();
          ({ file, data } = raw === null ? { file: {}, data: EMPTY } : parse(raw));
          broken = null;
        } catch (error) {
          broken = textOf(error);
        }
      }),
    error: () => broken,
    list: (owner?: RoutineOwner): Array<StoredRoutine & RoutineState & { automationId: string | null }> =>
      data.routines
        .filter((item) => !owner || sameOwner(item, owner))
        .map((item) => {
          const last = item.known.at(-1);
          let state = states.get(item.id) ?? stateOf("waiting");
          // Already while that is still being stored.
          if (last?.foreign && isConfirmed(state)) state = stateOf("error", foreignError(last.id!).message);
          if (item.trigger.type === "files") {
            state = { ...state, lastRunAt: item.lastStart ?? null, error: state.error ?? options.files.problem(item.id) };
          }
          // Only a confirmed one may be offered for pausing and the like.
          return { ...structuredClone(item), automationId: isConfirmed(state) ? (last?.id ?? null) : null, ...state };
        }),
    /** Deleted routines whose automations may still run. */
    removing: (owner: RoutineOwner): RemovingRoutine[] =>
      data.removed.flatMap(({ id, shown }) => (shown && sameOwner(shown, owner) ? [{ id, name: shown.name, trigger: structuredClone(shown.trigger), error: removals.get(id) ?? null }] : [])),
    /**
     * Asks the host whether this automation still belongs to the routine and is in the state the user has seen. Throws if
     * not, or if that cannot be told.
     */
    confirm: (owner: RoutineOwner, id: string, automationID: string, status: string): Promise<void> =>
      enqueue(() =>
        watched(async () => {
          assertUsable();
          const { own } = await survey(id);
          const routine = current(owner, id);
          const item = routine.known.at(-1)?.id === automationID ? own.find((other) => other.id === automationID) : undefined;
          // An error stays until a comparison has settled it; the automation may be left over from before a change.
          const isSettled = routine.enabled && !routine.pending && isConfirmed(states.get(id) ?? stateOf("waiting"));
          if (item && isSettled) states.set(id, stateFrom(item));
          // Taken literally: a state that is not known here is no reason to go on.
          if (!item || !isSettled || (status !== "active" && status !== "paused") || item.status !== status) throw new Error(say("The routine has changed in the meantime. Please check it and try again."));
        }),
      ),
    /** Throws if the routine is gone or no longer as the user has seen it. */
    check: (owner: RoutineOwner, id: string, base?: RoutineConfig): void => {
      assertUsable();
      current(owner, id, base);
    },
    /** Adds routines, all or none. */
    add: (owner: RoutineOwner, configs: RoutineConfig[]): Promise<string[]> =>
      enqueue(async () => {
        assertUsable();
        const added = configs.map((config): StoredRoutine => ({ ...owner, id: `routine-${randomUUID()}`, created: now(), known: [], pending: config.enabled, ...check(config) }));
        if (added.length === 0) return [];
        if (data.routines.filter((item) => sameOwner(item, owner)).length + added.length > MAX_ROUTINES) {
          throw new Error(say("There can be no more than {{count}} routines here.", { count: MAX_ROUTINES }));
        }
        await store({ routines: [...data.routines, ...added] });
        await reconcile(owner);
        return added.map((item) => item.id);
      }),
    /** Changes a routine; `base` is how the user has seen it. */
    save: (owner: RoutineOwner, id: string, config: RoutineConfig, base?: RoutineConfig): Promise<void> =>
      enqueue(async () => {
        assertUsable();
        const known = current(owner, id, base);
        const next = { ...known, ...check(config) };
        const status = states.get(id)?.status;
        next.pending = next.enabled && (known.pending || !sameConfig(known, next) || status === "missing" || status === "error");
        await store({ routines: data.routines.map((item) => (item === known ? next : item)) });
        refused.delete(id);
        await reconcile(owner);
        const refusal = refused.get(id);
        // An error does not mean that nothing was running.
        if (refusal && known.enabled && (status === "active" || refusal.wasRunning)) {
          // The one that worked had to go first, so it is set up again.
          const { name, trigger, prompt } = known;
          await store({ routines: data.routines.map((item) => (item.id === id ? { ...item, name, trigger, prompt, enabled: true, pending: true } : item)) });
          await reconcile(owner);
          throw new Error(say("OpenCode does not accept this routine, so nothing was changed: {{error}}", { error: refusal.reason }));
        }
      }),
    /** Starts a routine that waits for changed files, because of `files` or, without any, because the user wants it. */
    start: (id: string, files: string[] = [], owner?: RoutineOwner, base?: RoutineConfig): Promise<void> =>
      enqueue(async () => {
        assertUsable();
        const routine = owner ? current(owner, id, base) : data.routines.find((item) => item.id === id);
        // Switched off or changed while its start was waiting.
        if (!routine || !routine.enabled || routine.trigger.type !== "files") throw new Error(say("The routine has changed in the meantime. Please check it and try again."));
        const target = await options.target({ agentId: routine.agentId, teamId: routine.teamId } as RoutineOwner, assertOpen);
        if (!target) throw new Error(say("There is no chat this routine could write to."));
        assertOpen();
        targets.set(id, target.sessionID);
        // Its run begins before the answer arrives.
        const at = now();
        await options.send(routine, target.sessionID, routine, files);
        // The run has begun, whatever becomes of this note.
        await change(id, { lastStart: at }).catch(() => undefined);
        options.changed();
      }),
    remove: (owner: RoutineOwner, id: string, base?: RoutineConfig): Promise<void> =>
      enqueue(async () => {
        assertUsable();
        await drop([current(owner, id, base)]);
        await reconcile(owner);
      }),
    /** Notes that the deletion of these owners begins. Must succeed before anything of them is deleted. */
    leave: (owners: RoutineOwner[]): Promise<void> =>
      enqueue(async () => {
        assertUsable();
        const fresh = owners.filter((owner) => data.routines.some((item) => sameOwner(item, owner)) && !data.leaving.some((item) => sameOwner(item, owner)));
        if (fresh.length > 0) await store({ leaving: [...data.leaving, ...fresh] });
      }),
    /** Removes the routines of those that are really gone; the deletion of the others was not carried out. */
    settleLeaving: (exists: (owner: RoutineOwner) => boolean): Promise<void> =>
      enqueue(async () => {
        assertUsable();
        if (data.leaving.length === 0) return;
        const gone = data.leaving.filter((owner) => !exists(owner));
        await drop(
          data.routines.filter((item) => gone.some((owner) => sameOwner(item, owner))),
          { leaving: [] },
        );
        if (gone.length > 0) await reconcile(gone[0]);
      }),
    /** Takes over the single routines from before the list, each exactly once. Their automations go on unchanged. */
    takeOver: (legacy: LegacyRoutine[]): Promise<void> =>
      enqueue(async () => {
        assertUsable();
        const fresh = legacy.filter((item) => !data.migrated.includes(item.agentId));
        if (fresh.length === 0) return;
        await store({
          routines: [
            ...data.routines,
            ...fresh.map(({ agentId, agentName, runPrompt, sessions, directory, routine }): StoredRoutine => ({
              id: `routine-${randomUUID()}`,
              agentId,
              teamId: null,
              name: routine.name?.trim() || routine.automationName?.trim() || `Agent-Routine: ${agentName}`,
              enabled: routine.enabled,
              trigger: structuredClone(routine.trigger),
              // The same order as when its automation was created, so that it still matches.
              prompt: [routine.prompt, runPrompt].find(isText) ?? say("Carry out your task."),
              created: now(),
              known: routine.automationId ? [{ id: routine.automationId, sessions, directory, verified: false, foreign: false }] : [],
              pending: false,
            })),
          ],
          migrated: [...data.migrated, ...fresh.map((item) => item.agentId)],
        });
      }),
    reconcile: (owner?: RoutineOwner) =>
      enqueue(async () => {
        assertUsable();
        await reconcile(owner);
      }),
    /** Whether another comparison may help. */
    isUnfinished: () => !broken && !closing && (unsettled || unsaved || data.removed.length > 0 || [...states.values()].some((item) => item.status === "error")),
    /** Owners whose routines still write to another chat than the current one. */
    moved: (chat: (owner: RoutineOwner) => string | null): RoutineOwner[] => {
      const owners = new Map<string, RoutineOwner>();
      for (const item of data.routines) {
        const target = targets.get(item.id);
        // After an error it is tried again later anyway, and not with every request.
        if (states.get(item.id)?.status === "error") continue;
        if (target && target !== chat(item)) owners.set(`${item.agentId}/${item.teamId}`, { agentId: item.agentId, teamId: item.teamId } as RoutineOwner);
      }
      return [...owners.values()];
    },
    /** Reads what became of the automations, for example when the user has paused one. Changes nothing at the host. */
    refresh: () =>
      enqueue(() =>
        watched(async () => {
          if (broken || closing || ![...data.routines, ...data.removed].some((item) => item.known.length > 0)) return;
          const items = await look()
            .then((found) => [...found.values()])
            .catch(() => null);
          for (const routine of items ? data.routines : []) {
            const status = states.get(routine.id)?.status;
            const known = routine.known.at(-1);
            const own = items!.filter((item) => isOwn(routine.id, routine.known, item));
            // Two of them, or one that the user has pointed back at its chat.
            if (own.length > 1 || own.some((item) => routine.known.some((entry) => entry.foreign && entry.id === item.id))) unsettled = true;
            if (!routine.enabled || !known?.id || !status || status === "error" || status === "waiting") continue;
            const item = items!.find((other) => other.id === known.id);
            // At once, so that nobody pauses what belongs to something else.
            if (known.foreign) states.set(routine.id, stateOf("error", foreignError(known.id).message));
            else if (item) states.set(routine.id, stateFrom(item));
            else if (status !== "missing") {
              const seen = await survey(routine.id).catch(() => null);
              if (seen && seen.own.length === 0 && seen.hidden.length === 0) states.set(routine.id, stateOf("missing"));
            }
          }
        }),
      ),
    /** From now on nothing is asked or written; waits a little for what is under way. */
    async close(patience: number): Promise<void> {
      closing = true;
      options.files.close();
      await Promise.race([
        queue,
        new Promise((resolve) => {
          setTimeout(resolve, patience).unref?.();
        }),
      ]);
    },
  };
}
