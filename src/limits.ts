import { usageBetween, usageOf, type RunEvent } from "./run-history.js";
import { say } from "./server-i18n.js";
import type { LimitKind, Limits, LimitUsage, RunOwner, RunUsage } from "./types.js";

export const LIMIT_KINDS: readonly LimitKind[] = ["runTokens", "runCost", "dayTokens", "dayCost", "dayRuns"];
/** How long the host may take for an answer before the watchdog goes on without it. */
const PATIENCE = 10_000;
const RETRY = 5_000;
const MAX_DEPTH = 10;
const NO_USAGE: RunUsage = { cost: 0, input: 0, output: 0, reasoning: 0, cacheRead: 0, cacheWrite: 0 };

type Entry = {
  key: string;
  /** The chat whose run this belongs to: for subtasks the one of the team, for subagents the one of the bot. */
  root: string;
  active: boolean;
  began: number;
  /** Totals of the session up to which everything is counted; null while they are not known. */
  total: RunUsage | null;
  /** Began although the number of runs for the day was used up. */
  surplus?: boolean;
};
/** What a chat has used since its run began, as long as it or one of its subagents is active. */
type Run = { tokens: number; cost: number };
type Session = { parentID?: unknown; fork?: unknown; cost?: unknown; tokens?: any; time?: { busy?: unknown; idle?: unknown } };

type Options = {
  /** Null when there is no file yet. Throws when it cannot be used. */
  read: () => Promise<unknown | null>;
  write: (content: string) => Promise<void>;
  /** Undefined when the session does not exist any more. */
  session: (sessionID: string) => Promise<Session | undefined>;
  owner: (sessionID: string) => RunOwner | null;
  owns: (owner: RunOwner, sessionID: string, session: unknown) => boolean;
  sessions: () => string[];
  teamSession: (teamId: string) => string | null;
  /** Checks once more that the session is the expected one. */
  interrupt: (sessionID: string) => Promise<void>;
  exists: (key: string) => boolean;
  changed: () => void;
  processStarted: number;
  now?: () => number;
  patience?: number;
  retry?: number;
};

const isObject = (value: unknown): value is Record<string, any> => !!value && typeof value === "object" && !Array.isArray(value);
const number = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);
const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));
const amount = (value: unknown) => (number(value) ?? -1) >= 0;
/** What a model has newly read and written. Text read from the cache again in every step would hide everything else. */
const tokensOf = (usage: RunUsage) => usage.input + usage.output + usage.reasoning + usage.cacheWrite;

export const limitKey = (owner: { agentId: string | null; teamId: string | null }) => (owner.teamId ? `team:${owner.teamId}` : `agent:${owner.agentId}`);

export function parseLimits(raw: unknown): Limits {
  const invalid = () => new Error(say("Limits must be positive numbers; tokens and runs without decimals."));
  if (!isObject(raw)) throw invalid();
  const limits: Limits = {};
  for (const [kind, value] of Object.entries(raw)) {
    if (value === null || value === undefined) continue;
    if (!LIMIT_KINDS.includes(kind as LimitKind) || !((number(value) ?? 0) > 0)) throw invalid();
    if (!kind.endsWith("Cost") && !Number.isSafeInteger(value)) throw invalid();
    limits[kind as LimitKind] = value;
  }
  return limits;
}

function dayOf(time: number): string {
  const date = new Date(time);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part) => String(part).padStart(2, "0")).join("-");
}

/**
 * Counts what bots and teams with a limit use and interrupts them when it is exceeded. It keeps its own count, because
 * the run history is shortened and leaves out subagents. Bots without a limit are neither read nor counted.
 */
export function createLimits(options: Options) {
  const now = options.now ?? Date.now;
  let file: Record<string, unknown> = {};
  let limits = new Map<string, Limits>();
  let day = dayOf(now());
  let used = new Map<string, LimitUsage>();
  let sessions = new Map<string, Entry>();
  let runs = new Map<string, Run>();
  /** The file exists but cannot be used: which limits apply is unknown. */
  let unreadable: string | null = null;
  let problem: string | null = null;
  let queue: Promise<unknown> = Promise.resolve();
  const parents = new Map<string, string | null>();
  /** Interrupted because of a limit, until the end of the run arrives. */
  const stopped = new Map<string, LimitKind>();
  const stopping = new Set<string>();
  let closed = false;
  const timers = new Set<ReturnType<typeof setTimeout>>();

  const enqueue = <T>(work: () => Promise<T>): Promise<T> => {
    const next = queue.then(work, work);
    queue = next.catch(() => undefined);
    return next;
  };

  /** `undefined`: the session is gone. `null`: the host did not answer. */
  async function readSession(sessionID: string): Promise<Session | null | undefined> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), options.patience ?? PATIENCE);
      timer.unref?.();
    });
    return Promise.race([options.session(sessionID).catch(() => null), late]).finally(() => clearTimeout(timer));
  }

  async function save(): Promise<void> {
    const open = Object.fromEntries(sessions);
    try {
      await options.write(
        JSON.stringify({ ...file, version: 1, limits: Object.fromEntries(limits), day, used: Object.fromEntries(used), sessions: open, runs: Object.fromEntries(runs) }, null, 2),
      );
      problem = null;
    } catch (error) {
      problem = errorText(error);
      throw error;
    } finally {
      options.changed();
    }
  }
  /** The count goes on in memory; the panel shows the problem. */
  const note = () => save().catch(() => undefined);

  function usedBy(key: string): LimitUsage {
    const today = dayOf(now());
    if (today !== day) {
      day = today;
      used = new Map();
    }
    const known = used.get(key) ?? { tokens: 0, cost: 0, runs: 0 };
    used.set(key, known);
    return known;
  }

  /** Whose limits a session counts for; null for all other chats. `session` saves a question to the host. */
  async function placeOf(sessionID: string, owner: RunOwner | null, session: Session | null | undefined): Promise<{ key: string; root: string } | null> {
    let id = sessionID;
    let info = session;
    for (let depth = 0; depth <= MAX_DEPTH; depth++) {
      if (owner) {
        const key = limitKey(owner);
        if (!limits.has(key)) return null;
        if (info === undefined && id !== sessionID) info = await readSession(id);
        if (info && !options.owns(owner, id, info)) return null;
        return { key, root: (owner.kind === "member" && owner.teamId && options.teamSession(owner.teamId)) || id };
      }
      let parent = parents.get(id);
      if (parent === undefined) {
        info ??= await readSession(id);
        if (!info) return null;
        parent = typeof info.parentID === "string" ? info.parentID : null;
        if (parents.size > 5_000) parents.clear();
        parents.set(id, parent);
      }
      if (!parent) return null;
      id = parent;
      info = undefined;
      owner = options.owner(id);
    }
    return null;
  }

  function count(sessionID: string, total: RunUsage | null): void {
    const entry = sessions.get(sessionID);
    if (entry && !entry.total) entry.total = total;
    // Less than before: an older event that the answer of the host has overtaken.
    const more = entry && total ? usageBetween(entry.total, total) : null;
    if (!entry || !total || !more) return;
    entry.total = total;
    for (const sum of [usedBy(entry.key), entry.active ? runs.get(entry.root) : undefined]) {
      if (!sum) continue;
      sum.tokens += tokensOf(more);
      sum.cost = Number((sum.cost + more.cost).toFixed(10));
    }
  }

  const isWorking = (root: string, except = "") => [...sessions].some(([id, entry]) => entry.active && entry.root === root && id !== except);

  function begin(sessionID: string, place: { key: string; root: string }, began: number, session: Session | null | undefined): void {
    const known = sessions.get(sessionID);
    if (known?.active && known.began === began) return;
    const current = usageOf(session);
    // In a new session everything belongs to this run.
    const fresh = !!session && number(session.time?.idle) === null && !session.fork;
    const kept = known && (!current || usageBetween(known.total, current)) ? known.total : null;
    const entry: Entry = { ...place, active: true, began, total: kept ?? (fresh ? NO_USAGE : current) };
    sessions.set(sessionID, entry);
    stopped.delete(sessionID);
    stopping.delete(sessionID);
    if (sessionID === place.root) {
      const today = usedBy(place.key);
      today.runs++;
      const most = limits.get(place.key)?.dayRuns;
      if (most !== undefined && today.runs > most) entry.surplus = true;
      // Subagents work in the background and may be left over from the run before; then the count goes on.
      if (!isWorking(sessionID, sessionID)) runs.set(sessionID, { tokens: 0, cost: 0 });
    }
    count(sessionID, current);
  }

  function end(sessionID: string, session: Session | null | undefined): void {
    const entry = sessions.get(sessionID);
    if (!entry) return;
    count(sessionID, usageOf(session));
    entry.active = false;
    // The totals of a chat are the base of its next run.
    if (sessionID !== entry.root) sessions.delete(sessionID);
    if (!isWorking(entry.root)) runs.delete(entry.root);
  }

  function dayReached(key: string): LimitKind | null {
    const limit = limits.get(key) ?? {};
    const today = usedBy(key);
    if (limit.dayTokens !== undefined && today.tokens >= limit.dayTokens) return "dayTokens";
    if (limit.dayCost !== undefined && today.cost >= limit.dayCost) return "dayCost";
    return null;
  }

  function runReached({ key, root, began }: Entry): LimitKind | null {
    const limit = limits.get(key) ?? {};
    const chat = sessions.get(root);
    if (chat?.surplus && began >= chat.began && limit.dayRuns !== undefined) return "dayRuns";
    const run = runs.get(root);
    if (!run) return null;
    if (limit.runTokens !== undefined && run.tokens >= limit.runTokens) return "runTokens";
    if (limit.runCost !== undefined && run.cost >= limit.runCost) return "runCost";
    return null;
  }

  /** Interrupts everything of this bot or team that has reached a limit, with its subtasks and subagents. */
  function check(key: string): void {
    if (closed) return;
    const all = dayReached(key);
    for (const [sessionID, entry] of sessions) {
      if (entry.key !== key || !entry.active || stopping.has(sessionID)) continue;
      const kind = all ?? runReached(entry);
      if (!kind) continue;
      stopping.add(sessionID);
      stopped.set(sessionID, kind);
      void options
        .interrupt(sessionID)
        .catch((error) => {
          problem = say("A run could not be stopped at its limit: {{error}}", { error: errorText(error) });
          options.changed();
        })
        .finally(() => {
          if (closed) return;
          // Asked again until its end has arrived.
          const timer = setTimeout(() => {
            timers.delete(timer);
            stopping.delete(sessionID);
            void enqueue(async () => check(key));
          }, options.retry ?? RETRY);
          timer.unref?.();
          timers.add(timer);
        });
    }
  }

  async function sync(): Promise<void> {
    if (limits.size === 0) return;
    for (const sessionID of new Set([...sessions.keys(), ...options.sessions()])) {
      const owner = options.owner(sessionID);
      if (!sessions.has(sessionID) && (!owner || !limits.has(limitKey(owner)))) continue;
      const session = await readSession(sessionID);
      if (session === null) continue;
      const entry = sessions.get(sessionID);
      if (session === undefined) {
        sessions.delete(sessionID);
        if (entry && !isWorking(entry.root)) runs.delete(entry.root);
        continue;
      }
      const busy = number(session.time?.busy);
      const idle = number(session.time?.idle);
      const running = busy !== null && busy >= options.processStarted && (idle === null || idle < busy);
      if (entry?.active) {
        count(sessionID, usageOf(session));
        if (!running || busy !== entry.began) end(sessionID, session);
      } else if (entry) {
        // Whatever was used without a run that was seen belongs to no day for certain.
        entry.total = usageOf(session) ?? entry.total;
      } else if (owner && !running && owner.kind !== "member" && options.owns(owner, sessionID, session)) {
        // The exact base of the next run: once that has started, the session may already show a part of it.
        sessions.set(sessionID, { key: limitKey(owner), root: sessionID, active: false, began: 0, total: usageOf(session) });
      }
      if (running && !sessions.get(sessionID)?.active) {
        const place = await placeOf(sessionID, owner, session);
        if (place) begin(sessionID, place, busy, session);
        else sessions.delete(sessionID);
      }
    }
    for (const key of limits.keys()) check(key);
    await note();
  }

  function parseFile(raw: unknown): void {
    const invalid = () => new Error(say("an entry is not a valid limit"));
    if (!isObject(raw) || ![raw.limits, raw.used, raw.sessions, raw.runs].every(isObject) || typeof raw.day !== "string") throw invalid();
    const parsed = new Map(Object.entries(raw.limits).map(([key, value]) => [key, parseLimits(value)]));
    const isSum = (value: any) => isObject(value) && amount(value.tokens) && amount(value.cost);
    if (!Object.values(raw.used).every((value: any) => isSum(value) && amount(value.runs)) || !Object.values(raw.runs).every(isSum)) throw invalid();
    const isEntry = (value: any) =>
      isObject(value) && typeof value.key === "string" && typeof value.root === "string" && typeof value.active === "boolean" && amount(value.began) &&
      (value.total === null || (isObject(value.total) && Object.keys(NO_USAGE).every((key) => amount(value.total[key]))));
    if (!Object.values(raw.sessions).every(isEntry)) throw invalid();
    file = raw;
    limits = parsed;
    day = raw.day;
    used = new Map(Object.entries(raw.used));
    sessions = new Map(Object.entries(raw.sessions));
    runs = new Map(Object.entries(raw.runs));
  }

  return {
    load: () =>
      enqueue(async () => {
        try {
          const raw = await options.read();
          if (raw !== null) parseFile(raw);
        } catch (error) {
          unreadable = errorText(error);
        }
      }),
    /** To be called for every new connection to the event stream. */
    sync: () => enqueue(sync),
    /** Names the limit as the reason of an interruption that it has caused. */
    explain(event: RunEvent): RunEvent {
      const sessionID = event.data?.sessionID ?? "";
      if (!event.type.startsWith("session.execution.") || event.type.endsWith(".started")) return event;
      const kind = stopped.get(sessionID);
      stopped.delete(sessionID);
      return kind && event.type.endsWith(".interrupted") ? { ...event, data: { ...event.data, reason: `limit-${kind}` } } : event;
    },
    handle(event: RunEvent): Promise<void> {
      const sessionID = event.data?.sessionID;
      if (!sessionID || limits.size === 0) return Promise.resolve();
      // Asked right away: a subtask may be over and deleted before its turn in the queue.
      const owner = options.owner(sessionID);
      if (owner && !limits.has(limitKey(owner)) && !sessions.has(sessionID)) return Promise.resolve();
      if (!owner && !sessions.has(sessionID) && parents.get(sessionID) === null) return Promise.resolve();
      const usage = event.type === "session.usage.updated";
      const read = usage && sessions.has(sessionID) ? null : readSession(sessionID);
      return enqueue(async () => {
        const known = sessions.get(sessionID);
        if (event.type.startsWith("session.execution.") && !event.type.endsWith(".started")) {
          if (!known) return;
          end(sessionID, await read);
        } else if (usage && known) {
          count(sessionID, usageOf(event.data as Session));
        } else {
          const session = await read;
          const busy = number(session?.time?.busy);
          const idle = number(session?.time?.idle);
          // Usage without a known start: it was missed, or the session is not running at all.
          if (usage && (busy === null || (idle !== null && idle >= busy))) return;
          const place = await placeOf(sessionID, owner, session);
          if (!place) return;
          const created = number(event.created) ?? now();
          begin(sessionID, place, busy !== null && busy <= created ? busy : created, session);
          if (usage) count(sessionID, usageOf(event.data as Session));
        }
        const key = (sessions.get(sessionID) ?? known)?.key;
        if (key) check(key);
        await note();
      });
    },
    /** Rejects when no further run may be started in this chat today. */
    allow: (key: string, sessionID: string) =>
      enqueue(async () => {
        if (unreadable) throw new Error(say("The limits cannot be read, so no run was started: {{error}}", { error: unreadable }));
        const limit = limits.get(key);
        // With an active run the prompt only joins that one, which is watched already.
        if (!limit || sessions.get(sessionID)?.active) return;
        const kind = dayReached(key) ?? (limit.dayRuns !== undefined && usedBy(key).runs >= limit.dayRuns ? "dayRuns" : null);
        if (kind === "dayTokens") throw new Error(say("Today's token limit is reached; no run was started. You can change the limit in the settings of the bot or team."));
        if (kind === "dayCost") throw new Error(say("Today's cost limit is reached; no run was started. You can change the limit in the settings of the bot or team."));
        if (kind) throw new Error(say("Today's number of runs is reached; no run was started. You can change the limit in the settings of the bot or team."));
      }),
    get: (key: string) =>
      enqueue(async () => ({ limits: limits.get(key) ?? {}, used: limits.has(key) ? { ...usedBy(key) } : null, error: unreadable ?? problem })),
    set: (key: string, raw: unknown) =>
      enqueue(async () => {
        if (unreadable) throw new Error(say("The limits cannot be read: {{error}}", { error: unreadable }));
        const next = parseLimits(raw);
        const before = [limits, used, sessions, runs] as const;
        limits = new Map([...limits].filter(([other]) => other !== key && options.exists(other)));
        if (Object.keys(next).length > 0) limits.set(key, next);
        // Without a limit nothing is counted, so an old count would be wrong later.
        used = new Map([...used].filter(([other]) => limits.has(other)));
        sessions = new Map([...sessions].filter(([, entry]) => limits.has(entry.key)));
        runs = new Map([...runs].filter(([root]) => sessions.has(root)));
        try {
          await save();
        } catch (error) {
          [limits, used, sessions, runs] = before;
          throw error;
        }
        // A run may be going on already.
        await sync();
      }),
    async close(): Promise<void> {
      closed = true;
      for (const timer of timers) clearTimeout(timer);
      await enqueue(async () => undefined);
    },
  };
}
