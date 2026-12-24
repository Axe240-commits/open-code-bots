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
    /** All automations of the host, those of this folder for certain. Rejects when that cannot be told. */
    list: (directory?: string) => Promise<Automation[]>;
    create: (input: Record<string, unknown>) => Promise<unknown>;
    /** Resolves as well when the automation is gone already. */
    delete: (id: string) => Promise<void>;
  };
  /** The chat a routine writes to, with its folder; null when there is none. */
  target: (owner: RoutineOwner) => Promise<{ sessionID: string; directory: string } | null>;
  /** The folder of that chat, without creating or changing anything. */
  directory: (owner: RoutineOwner) => string | undefined;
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
  /** The chat each routine was last set up for. */
  const targets = new Map<string, string>();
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

  /** Deletes automations. Only what the host confirms and no longer lists counts as gone. */
  async function clear(items: Array<{ id: string }>, directory?: string): Promise<Automation[]> {
    let failure: unknown = null;
    for (const item of items) await options.automations.delete(item.id).catch((error: unknown) => void (failure ??= error));
    const left = await options.automations.list(directory);
    if (failure || items.some((item) => left.some((other) => other.id === item.id))) {
      throw new Error(say("The old automation could not be removed: {{error}}", { error: failure ? textOf(failure) : say("The response of the host is unusable.") }));
    }
    return left;
  }

  const change = (id: string, next: { automationId: string | null; enabled?: boolean }): StoredRoutine[] => routines.map((item) => (item.id === id ? { ...item, ...next } : item));

  async function bringInLine(id: string): Promise<void> {
    const routine = routines.find((item) => item.id === id)!;
    if (!routine.enabled) {
      const own = (await options.automations.list()).filter((item) => belongsTo(item, routine));
      const known = routine.automationId;
      // The list leaves out folders that are switched off, so a known ID is deleted in any case.
      const all = known && !own.some((item) => item.id === known) ? [...own, { id: known }] : own;
      if (all.length > 0) await clear(all);
      if (known) await store({ routines: change(id, { automationId: null }) });
      targets.delete(id);
      states.set(id, stateOf("off"));
      return;
    }
    const target = await options.target(routine);
    if (!target) throw new Error(say("There is no chat this routine could write to."));
    targets.set(id, target.sessionID);
    const own = (await options.automations.list(target.directory)).filter((item) => belongsTo(item, routine));
    if (own.length === 0 && routine.automationId) {
      // Deleted by the user, or not known to the host any more. It comes back only when the routine is saved.
      states.set(id, stateOf("missing"));
      return;
    }
    const right = own.filter((item) => matches(item, routine, target.sessionID));
    let kept = right.find((item) => item.id === routine.automationId) ?? right[0];
    const wrong = own.filter((item) => item !== kept);
    if (wrong.length > 0) {
      // A new automation would run at once, although the user has paused this routine.
      const paused = !kept && wrong.every((item) => item.status === "paused");
      // Automations without a marker are only known by their ID, so it is kept until they are gone.
      const unmarked = wrong.filter((item) => markerOf(item) === undefined).map((item) => ({ id: item.id, automationId: item.id }));
      await store({ routines: change(id, { automationId: kept?.id ?? null, ...(paused ? { enabled: false } : {}) }), removed: [...removed, ...unmarked] });
      // Removed first: the routine must never run twice.
      await clear(wrong, target.directory);
      if (unmarked.length > 0) await store({ removed: removed.filter((entry) => !unmarked.some((item) => item.id === entry.id)) });
      if (paused) {
        targets.delete(id);
        states.set(id, stateOf("off"));
        return;
      }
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
          state: { [MARKER]: id },
        })
        .catch((error: unknown) => void (failure = error));
      // The list decides: an answer may get lost although the automation was created.
      const made = (await options.automations.list(target.directory)).filter((item) => belongsTo(item, routine) && matches(item, routine, target.sessionID));
      if (made.length === 0) throw failure ?? new Error(say("The automation was not created."));
      kept = made[0]!;
      if (made.length > 1) await clear(made.slice(1), target.directory);
    }
    if (routines.find((item) => item.id === id)!.automationId !== kept.id) await store({ routines: change(id, { automationId: kept.id }) });
    states.set(id, stateFrom(kept));
  }

  const stateFrom = (item: Automation) => stateOf(item.status === "paused" || item.status === "done" ? item.status : "active", null, item);

  /** Runs `work` and tells when the states have changed. */
  async function watched(work: () => Promise<void>): Promise<void> {
    const before = JSON.stringify([...states]);
    await work();
    for (const map of [states, targets]) for (const id of map.keys()) if (!routines.some((item) => item.id === id)) map.delete(id);
    if (JSON.stringify([...states]) !== before) options.changed();
  }

  const reconcile = (owner?: RoutineOwner) =>
    watched(async () => {
      for (const entry of removed) {
        try {
          const own = (await options.automations.list()).filter((item) => belongsTo(item, entry));
          const known = entry.automationId;
          const all = known && !own.some((item) => item.id === known) ? [...own, { id: known }] : own;
          if (all.length > 0) await clear(all);
          await store({ removed: removed.filter((item) => item !== entry) });
        } catch {
          // Tried again next time; it must not hold up the others.
        }
      }
      for (const { id } of routines.filter((item) => !owner || isOwnedBy(item, owner))) {
        try {
          await bringInLine(id);
        } catch (error) {
          states.set(id, stateOf("error", textOf(error)));
        }
      }
    });

  const isOwnedBy = (routine: RoutineOwner, owner: RoutineOwner) => routine.agentId === owner.agentId && routine.teamId === owner.teamId;

  function check(config: RoutineConfig): RoutineConfig {
    if (!isTrigger(config.trigger)) throw new Error(say("The trigger of the routine is invalid."));
    if (!isText(config.prompt)) throw new Error(say("The routine has no task."));
    const trigger = structuredClone(config.trigger);
    return { name: config.name.trim() || say("Routine"), enabled: config.enabled, trigger, prompt: config.prompt };
  }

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
        const again = known && states.get(known.id)?.status === "missing";
        const routine: StoredRoutine = known ? { ...known, ...checked, ...(again ? { automationId: null } : {}) } : { ...owner, id: `routine-${randomUUID()}`, created: now(), automationId: null, ...checked };
        await store({
          routines: known ? routines.map((item) => (item.id === id ? routine : item)) : [...routines, routine],
          // Should the missing one turn up again, there would be two.
          ...(again ? { removed: [...removed, { id: known.automationId!, automationId: known.automationId }] } : {}),
        });
        await reconcile(owner);
        return routine.id;
      }),
    remove: (owner: RoutineOwner, id?: string): Promise<void> =>
      enqueue(async () => {
        assertUsable();
        const leaving = routines.filter((item) => isOwnedBy(item, owner) && (id === undefined || item.id === id));
        if (leaving.length === 0) return;
        // Remembered until the host confirms that their automations are gone.
        await store({ routines: routines.filter((item) => !leaving.includes(item)), removed: [...removed, ...leaving.map((item) => ({ id: item.id, automationId: item.automationId }))] });
        await reconcile(owner);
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
    reconcile: (owner?: RoutineOwner) =>
      enqueue(async () => {
        assertUsable();
        await reconcile(owner);
      }),
    /** Whether another comparison may help. */
    isUnfinished: () => !broken && (removed.length > 0 || [...states.values()].some((item) => item.status === "error")),
    /** Owners whose routines still write to another chat than the current one. */
    moved: (current: (owner: RoutineOwner) => string | null): RoutineOwner[] => {
      const owners = new Map<string, RoutineOwner>();
      for (const item of routines) {
        const target = targets.get(item.id);
        if (target && target !== current(item)) owners.set(`${item.agentId}/${item.teamId}`, { agentId: item.agentId, teamId: item.teamId } as RoutineOwner);
      }
      return [...owners.values()];
    },
    /** Reads what became of the automations, for example when the user has paused one. Changes nothing. */
    refresh: () =>
      enqueue(() =>
        watched(async () => {
          if (broken || !routines.some((item) => item.enabled)) return;
          const items = await options.automations.list().catch(() => null);
          for (const routine of items ? routines : []) {
            const status = states.get(routine.id)?.status;
            if (!routine.enabled || !routine.automationId || !status || status === "error" || status === "waiting") continue;
            const item = items!.find((other) => other.id === routine.automationId);
            if (item) states.set(routine.id, stateFrom(item));
            else if (status !== "missing") {
              const directory = await options.directory(routine);
              // Only a complete list proves that it is gone.
              const complete = await options.automations.list(directory).catch(() => null);
              if (complete && !complete.some((other) => belongsTo(other, routine))) states.set(routine.id, stateOf("missing"));
            }
          }
        }),
      ),
  };
}
