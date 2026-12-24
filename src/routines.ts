import { randomUUID } from "node:crypto";
import { dataVersion, unknownFields } from "./data-format.js";
import { say } from "./server-i18n.js";
import type { Trigger } from "./types.js";

/** Whom a routine works for: a bot, or a team as a whole. */
export type RoutineOwner = { agentId: string; teamId: null } | { agentId: null; teamId: string };

export type RoutineConfig = { name: string; enabled: boolean; trigger: Trigger; prompt: string };

export type StoredRoutine = RoutineConfig &
  RoutineOwner & {
    id: string;
    created: number;
    /** Last known automation. Needed for those from before the list, which do not carry the ID of their routine. */
    automationId: string | null;
  };

export type RoutineState = {
  /** `off`: switched off. `waiting`: not compared with the host yet. `error`: does not run, see `error`. */
  status: "active" | "paused" | "done" | "off" | "waiting" | "error";
  error: string | null;
  nextDueAt: unknown;
  lastRunAt: unknown;
  lastOutcome: string | null;
};

/** The single routine of a bot as stored in agents.json before the list. */
export type LegacyRoutine = {
  agentId: string;
  agentName: string;
  /** What the bot does when its routine has no task of its own. */
  runPrompt: string;
  routine: { enabled: boolean; trigger: Trigger; prompt: string; name?: string; automationId?: string | null; automationName?: string };
};

type Removed = { id: string; automationId: string | null };
type Automation = Record<string, unknown> & { id: string };

export type RoutineOptions = {
  read: () => Promise<unknown | null>;
  write: (content: string) => Promise<void>;
  automations: {
    /** All automations of the host. Rejects when the list is not complete. */
    list: () => Promise<Automation[]>;
    create: (input: Record<string, unknown>) => Promise<unknown>;
    /** Resolves as well when the automation is gone already. */
    delete: (id: string) => Promise<void>;
  };
  /** The chat a routine writes to, with its folder; null when there is none. */
  target: (owner: RoutineOwner) => Promise<{ sessionID: string; directory: string } | null>;
  changed: () => void;
  now?: () => number;
};

/** Kept in the state of an automation, which the host stores and returns unchanged. */
const MARKER = "agentSidebarRoutine";
export const MAX_ROUTINES = 20;

const isObject = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === "string" && value.trim() !== "";
const isID = (value: unknown): value is string | null => value === null || isText(value);

function isTrigger(value: unknown): value is Trigger {
  if (!isObject(value) || (value.tz !== undefined && typeof value.tz !== "string")) return false;
  return (value.type === "cron" && isText(value.cron)) || (value.type === "every" && isText(value.every));
}

const isRoutine = (value: unknown): value is StoredRoutine =>
  isObject(value) &&
  isText(value.id) &&
  // Exactly one owner.
  isID(value.agentId) &&
  isID(value.teamId) &&
  (value.agentId === null) !== (value.teamId === null) &&
  typeof value.name === "string" &&
  typeof value.enabled === "boolean" &&
  isTrigger(value.trigger) &&
  isText(value.prompt) &&
  typeof value.created === "number" &&
  isID(value.automationId);

function parse(raw: unknown): { file: Record<string, unknown>; routines: StoredRoutine[]; removed: Removed[]; migrated: string[] } {
  dataVersion("routines.json", raw);
  const data = isObject(raw) ? raw : {};
  const { routines, removed, migrated } = data;
  const valid =
    Array.isArray(routines) &&
    routines.every(isRoutine) &&
    new Set(routines.map((item) => item.id)).size === routines.length &&
    Array.isArray(removed) &&
    removed.every((item) => isObject(item) && isText(item.id) && isID(item.automationId)) &&
    Array.isArray(migrated) &&
    migrated.every(isText);
  if (!valid) throw new Error(say("routines.json contains invalid data. Nothing was changed."));
  return { file: unknownFields(data, { version: 1, routines: 1, removed: 1, migrated: 1 }), routines: structuredClone(routines), removed: structuredClone(removed) as Removed[], migrated: [...migrated] };
}

const sameTrigger = (a: Trigger, b: unknown): boolean =>
  isTrigger(b) && a.type === b.type && (a.tz ?? "") === (b.tz ?? "") && (a.type === "cron" ? a.cron === (b as { cron?: string }).cron : a.every === (b as { every?: string }).every);

/**
 * The routines of all bots and teams. What is wanted is stored first, then the automations of the host are brought in
 * line with it. Every automation carries the ID of its routine, so after a crash or an answer that got lost the next
 * comparison finds out what is there. Nothing else has to be remembered, and automations of others are never touched.
 */
export function createRoutines(options: RoutineOptions) {
  const now = options.now ?? (() => Date.now());
  let file: Record<string, unknown> = {};
  let routines: StoredRoutine[] = [];
  let removed: Removed[] = [];
  /** Bots whose single routine has been taken over; it must not come back once it is deleted here. */
  let migrated: string[] = [];
  let broken: string | null = say("The routines are not loaded yet.");
  const states = new Map<string, RoutineState>();
  let queue: Promise<unknown> = Promise.resolve();

  const enqueue = <T>(work: () => Promise<T>): Promise<T> => {
    const next = queue.then(work, work);
    queue = next.catch(() => undefined);
    return next;
  };

  function assertUsable(): void {
    if (broken) throw new Error(broken);
  }

  /** Stores the new state first; if that fails, nothing has changed. */
  async function store(next: { routines?: StoredRoutine[]; removed?: Removed[]; migrated?: string[] }): Promise<void> {
    const all = { routines, removed, migrated, ...next };
    // Never write what the next start would refuse to read.
    if (!all.routines.every(isRoutine)) throw new Error(say("The routine contains invalid data and was not saved."));
    await options.write(JSON.stringify({ ...file, version: 1, ...all }, null, 2));
    ({ routines, removed, migrated } = all);
  }

  const markerOf = (item: Automation) => (isObject(item.state) ? item.state[MARKER] : undefined);
  const belongsTo = (item: Automation, routine: Removed) => {
    const marker = markerOf(item);
    // An ID alone only counts for automations without a marker.
    return marker === undefined ? item.id === routine.automationId : marker === routine.id;
  };

  function matches(item: Automation, routine: StoredRoutine, sessionID: string): boolean {
    const action = isObject(item.action) ? item.action : {};
    const to = isObject(action.to) ? action.to : {};
    return action.type === "prompt" && action.prompt === routine.prompt && to.session === sessionID && sameTrigger(routine.trigger, item.trigger);
  }

  const stateOf = (status: RoutineState["status"], error: string | null = null, item?: Automation): RoutineState => ({
    status,
    error,
    nextDueAt: item?.nextDueAt ?? null,
    lastRunAt: item?.lastRunAt ?? null,
    lastOutcome: typeof item?.lastOutcome === "string" ? item.lastOutcome : null,
  });

  const textOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

  /** Deletes automations and returns the list afterwards; only that proves that they are gone. */
  async function clear(items: Automation[]): Promise<Automation[]> {
    const failures: string[] = [];
    for (const item of items) await options.automations.delete(item.id).catch((error: unknown) => void failures.push(textOf(error)));
    const left = await options.automations.list();
    if (items.some((item) => left.some((other) => other.id === item.id))) {
      throw new Error(say("The old automation could not be removed: {{error}}", { error: failures[0] ?? say("The response of the host is unusable.") }));
    }
    return left;
  }

  async function bringInLine(routine: StoredRoutine, before: Automation[]): Promise<Automation[]> {
    let items = before;
    const own = items.filter((item) => belongsTo(item, routine));
    if (!routine.enabled) {
      if (own.length > 0) items = await clear(own);
      states.set(routine.id, stateOf("off"));
      return items;
    }
    const target = await options.target(routine);
    if (!target) throw new Error(say("There is no chat this routine could write to."));
    const right = own.filter((item) => matches(item, routine, target.sessionID));
    let kept = right.find((item) => item.id === routine.automationId) ?? right[0];
    const wrong = own.filter((item) => item !== kept);
    if (wrong.length > 0) {
      // A new automation would run at once, although the user has paused this routine.
      if (!kept && wrong.every((item) => item.status === "paused")) {
        await store({ routines: routines.map((item) => (item.id === routine.id ? { ...item, enabled: false } : item)) });
        items = await clear(wrong);
        states.set(routine.id, stateOf("off"));
        return items;
      }
      // Removed first: the routine must never run twice.
      items = await clear(wrong);
    }
    if (!kept) {
      let failure: unknown = null;
      await options.automations
        .create({
          sessionID: target.sessionID,
          directory: target.directory,
          name: routine.name,
          trigger: routine.trigger,
          action: { type: "prompt", prompt: routine.prompt, to: { session: target.sessionID } },
          state: { [MARKER]: routine.id },
        })
        .catch((error: unknown) => void (failure = error));
      // The list decides: an answer may get lost although the automation was created.
      items = await options.automations.list();
      const made = items.filter((item) => belongsTo(item, routine) && matches(item, routine, target.sessionID));
      if (made.length === 0) throw failure ?? new Error(say("The automation was not created."));
      kept = made[0]!;
      if (made.length > 1) items = await clear(made.slice(1));
    }
    const id = kept.id;
    if (routine.automationId !== id) await store({ routines: routines.map((item) => (item.id === routine.id ? { ...item, automationId: id } : item)) });
    states.set(routine.id, stateOf(kept.status === "paused" || kept.status === "done" ? kept.status : "active", null, kept));
    return items;
  }

  async function reconcile(): Promise<void> {
    const before = JSON.stringify([...states]);
    try {
      let items = await options.automations.list();
      const gone = items.filter((item) => removed.some((entry) => belongsTo(item, entry)));
      if (gone.length > 0) {
        // One that cannot be removed now is tried again next time; it must not hold up the others.
        items = await clear(gone).catch(() => options.automations.list());
      }
      const left = removed.filter((entry) => items.some((item) => belongsTo(item, entry)));
      if (left.length !== removed.length) await store({ removed: left });
      for (const { id } of [...routines]) {
        const routine = routines.find((item) => item.id === id)!;
        try {
          items = await bringInLine(routine, items);
        } catch (error) {
          states.set(id, stateOf("error", textOf(error)));
          items = await options.automations.list();
        }
      }
    } catch (error) {
      // Without the list nothing is certain, and nothing was changed on a guess.
      for (const { id } of routines) if (states.get(id)?.status !== "error") states.set(id, stateOf("error", say("The automations could not be compared: {{error}}", { error: textOf(error) })));
    }
    for (const id of states.keys()) if (!routines.some((item) => item.id === id)) states.delete(id);
    if (JSON.stringify([...states]) !== before) options.changed();
  }

  function check(config: RoutineConfig): RoutineConfig {
    if (!isTrigger(config.trigger)) throw new Error(say("The trigger of the routine is invalid."));
    if (!isText(config.prompt)) throw new Error(say("The routine has no task."));
    const trigger = structuredClone(config.trigger);
    return { name: config.name.trim() || say("Routine"), enabled: config.enabled, trigger, prompt: config.prompt };
  }

  const isOwnedBy = (routine: RoutineOwner, owner: RoutineOwner) => routine.agentId === owner.agentId && routine.teamId === owner.teamId;

  return {
    load: () =>
      enqueue(async () => {
        try {
          const raw = await options.read();
          ({ file, routines, removed, migrated } = raw === null ? { file: {}, routines: [], removed: [], migrated: [] } : parse(raw));
          broken = null;
        } catch (error) {
          broken = textOf(error);
        }
      }),
    error: () => broken,
    list: (owner?: RoutineOwner): Array<StoredRoutine & RoutineState> =>
      routines.filter((item) => !owner || isOwnedBy(item, owner)).map((item) => ({ ...structuredClone(item), ...(states.get(item.id) ?? stateOf("waiting")) })),
    /** Adds a routine, or changes the one with this ID. Returns its ID. */
    save: (owner: RoutineOwner, config: RoutineConfig, id?: string): Promise<string> =>
      enqueue(async () => {
        assertUsable();
        const checked = check(config);
        const known = routines.find((item) => item.id === id && isOwnedBy(item, owner));
        if (id !== undefined && !known) throw new Error(say("This routine no longer exists."));
        if (!known && routines.filter((item) => isOwnedBy(item, owner)).length >= MAX_ROUTINES) throw new Error(say("There can be no more than {{count}} routines here.", { count: MAX_ROUTINES }));
        const routine: StoredRoutine = known ? { ...known, ...checked } : { ...owner, id: `routine-${randomUUID()}`, created: now(), automationId: null, ...checked };
        await store({ routines: known ? routines.map((item) => (item.id === id ? routine : item)) : [...routines, routine] });
        await reconcile();
        return routine.id;
      }),
    remove: (owner: RoutineOwner, id?: string): Promise<void> =>
      enqueue(async () => {
        assertUsable();
        const leaving = routines.filter((item) => isOwnedBy(item, owner) && (id === undefined || item.id === id));
        if (leaving.length === 0) return;
        // Remembered until the host confirms that their automations are gone.
        await store({ routines: routines.filter((item) => !leaving.includes(item)), removed: [...removed, ...leaving.map((item) => ({ id: item.id, automationId: item.automationId }))] });
        await reconcile();
      }),
    /** Takes over the single routines from before the list, each exactly once. Their automations go on unchanged. */
    takeOver: (legacy: LegacyRoutine[]): Promise<void> =>
      enqueue(async () => {
        assertUsable();
        const fresh = legacy.filter((item) => !migrated.includes(item.agentId));
        if (fresh.length === 0) return;
        await store({
          routines: [
            ...routines,
            ...fresh.map(({ agentId, agentName, runPrompt, routine }) => ({
              id: `routine-${randomUUID()}`,
              agentId,
              teamId: null,
              name: routine.name?.trim() || routine.automationName?.trim() || `Agent-Routine: ${agentName}`,
              enabled: routine.enabled,
              trigger: structuredClone(routine.trigger),
              // The same order as when its automation was created, so that it still matches.
              prompt: [routine.prompt, runPrompt].find(isText) ?? "Führe deine Aufgabe aus.",
              created: now(),
              automationId: routine.automationId ?? null,
            })),
          ],
          migrated: [...migrated, ...fresh.map((item) => item.agentId)],
        });
      }),
    reconcile: () =>
      enqueue(async () => {
        assertUsable();
        await reconcile();
      }),
  };
}
