import { usageBetween, usageOf, type RunEvent } from "./run-history.js";
import { say } from "./server-i18n.js";
import type { LimitKind, Limits, LimitUsage, RunOwner, RunUsage } from "./types.js";

export const LIMIT_KINDS: readonly LimitKind[] = ["runTokens", "runCost", "dayTokens", "dayCost", "dayRuns"];
/** How long the host may take for an answer before the watchdog goes on without it. */
const PATIENCE = 10_000;
const RETRY = 5_000;
const MAX_DEPTH = 10;
/** Only when the host has not told the start of a run: how much later its event may be. The next run begins later than that. */
const EVENT_DELAY = 1;
const NO_USAGE: RunUsage = { cost: 0, input: 0, output: 0, reasoning: 0, cacheRead: 0, cacheWrite: 0 };

type Entry = {
  key: string;
  /** The chat whose run this belongs to: for subtasks the one of the team, for subagents the one of the bot. */
  root: string;
  active: boolean;
  began: number;
  /** Totals of the session up to which everything is counted; null while they are not known. */
  total: RunUsage | null;
  /** A subtask of a team; it stays known until its session is deleted, so that nothing counts twice. */
  member?: boolean;
  /** Began although the number of runs for the day was used up. */
  surplus?: boolean;
};
/** What a chat has used since its run began, as long as it or one of its subagents is active. */
type Run = { tokens: number; cost: number };
type Place = { key: string; root: string };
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
  /** Sessions of the subagents that this session has started. */
  children: (sessionID: string) => Promise<Array<Session & { id: string }>>;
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
  /** Interrupted because of a limit: which run, until its end arrives. */
  const stopped = new Map<string, { kind: LimitKind; began: number }>();
  const stopping = new WeakSet<Entry>();
  /** Per session the latest runs that are counted, by their start. */
  const counted = new Map<string, number[]>();
  /** Deleted subtasks whose usage is complete; events still on their way change nothing. */
  const over = new Set<string>();
  const early: Array<() => Promise<void>> = [];
  let loaded = false;
  let isReady: () => void;
  /** Until then the limits are unknown and must not be replaced. */
  const ready = new Promise<void>((resolve) => (isReady = resolve));
  let giveUp: () => void;
  const gaveUp = new Promise<null>((resolve) => (giveUp = () => resolve(null)));
  let closed = false;
  const timers = new Set<ReturnType<typeof setTimeout>>();

  const enqueue = <T>(work: () => Promise<T>): Promise<T> => {
    const next = queue.then(work, work);
    queue = next.catch(() => undefined);
    return next;
  };

  /** Null when the host does not answer in time. */
  async function patient<T>(work: Promise<T>): Promise<T | null> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), options.patience ?? PATIENCE);
      timer.unref?.();
    });
    return Promise.race([work.catch(() => null), late, gaveUp]).finally(() => clearTimeout(timer));
  }
  /** `undefined`: the session is gone. `null`: the host did not answer. */
  const readSession = (sessionID: string) => patient(options.session(sessionID));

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

  /** Null for something from an earlier day, whose count is closed. */
  function usedBy(key: string, at = now()): LimitUsage | null {
    const today = dayOf(now());
    if (dayOf(at) < today) return null;
    // A clock that was set back does not begin a new day, but the limits keep working.
    if (today > day) {
      day = today;
      used = new Map();
    }
    const known = used.get(key) ?? { tokens: 0, cost: 0, runs: 0 };
    used.set(key, known);
    return known;
  }

  const placeFor = (owner: RunOwner, sessionID: string): Place => ({
    key: limitKey(owner),
    root: (owner.kind === "member" && owner.teamId && options.teamSession(owner.teamId)) || sessionID,
  });

  /**
   * Whose limits a session counts for, confirmed by the host; null for all other chats. `session` is what the host
   * has just answered for it.
   */
  async function placeOf(sessionID: string, session: Session | null | undefined): Promise<Place | "unknown" | null> {
    let id = sessionID;
    let info = session;
    for (let depth = 0; depth <= MAX_DEPTH; depth++) {
      const owner = options.owner(id);
      if (owner) {
        if (!limits.has(limitKey(owner))) return null;
        if (info === null) return "unknown";
        return info && options.owns(owner, id, info) ? placeFor(owner, id) : null;
      }
      let parent = parents.get(id);
      if (parent === undefined) {
        if (info === null) return "unknown";
        if (!info) return null;
        parent = typeof info.parentID === "string" ? info.parentID : null;
        if (parents.size > 5_000) parents.clear();
        parents.set(id, parent);
      }
      if (!parent) return null;
      id = parent;
      // Only needed to confirm an owner or to find the next parent.
      info = options.owner(id) || parents.get(id) === undefined ? await readSession(id) : null;
    }
    return null;
  }

  function count(sessionID: string, total: RunUsage | null, at?: number): void {
    const entry = sessions.get(sessionID);
    if (entry && !entry.total) entry.total = total;
    // Less than before: an older event that the answer of the host has overtaken.
    const more = entry && total ? usageBetween(entry.total, total) : null;
    if (!entry || !total || !more) return;
    entry.total = total;
    for (const sum of [usedBy(entry.key, at), entry.active || entry.member ? runs.get(entry.root) : undefined]) {
      if (!sum) continue;
      sum.tokens += tokensOf(more);
      sum.cost = Number((sum.cost + more.cost).toFixed(10));
    }
  }

  const isWorking = (root: string, except = "") => [...sessions].some(([id, entry]) => entry.active && entry.root === root && id !== except);

  const isSameRun = (began: number, other: number) => Math.abs(began - other) <= EVENT_DELAY;

  function begin(sessionID: string, place: Place, began: number, session: Session | null | undefined, member = false): void {
    const seen = counted.get(sessionID) ?? [];
    const known = sessions.get(sessionID);
    // `sync` or the event may come first, and either may already have seen a later run.
    if ((known?.active && isSameRun(known.began, began)) || seen.some((other) => isSameRun(other, began))) return;
    if (counted.size > 5_000) counted.clear();
    counted.set(sessionID, [...seen, began].slice(-20));
    const today = sessionID === place.root ? usedBy(place.key, began) : null;
    if (today) today.runs++;
    if (known && known.began > began) return;
    const current = usageOf(session);
    // In a new session everything belongs to this run, and every subtask has a session of its own.
    const fresh = member || (!!session && number(session.time?.idle) === null && !session.fork);
    const kept = known && (!current || usageBetween(known.total, current)) ? known.total : null;
    const entry: Entry = { ...place, active: true, began, total: kept ?? (fresh ? NO_USAGE : current), ...(member ? { member } : {}) };
    const most = limits.get(place.key)?.dayRuns;
    if (today && most !== undefined && today.runs > most) entry.surplus = true;
    sessions.set(sessionID, entry);
    // Subagents work in the background and may be left over from the run before; then the count goes on.
    if (!runs.has(place.root) || (sessionID === place.root && !isWorking(sessionID, sessionID))) runs.set(place.root, { tokens: 0, cost: 0 });
    count(sessionID, current);
  }

  function forget(sessionID: string): void {
    const entry = sessions.get(sessionID);
    sessions.delete(sessionID);
    if (entry && !isWorking(entry.root)) runs.delete(entry.root);
  }

  function end(sessionID: string, session: Session | null | undefined, at?: number): void {
    const entry = sessions.get(sessionID);
    if (!entry) return;
    count(sessionID, usageOf(session), at);
    // The end of an earlier run; a later one is known already.
    if (at !== undefined && at < entry.began) return;
    entry.active = false;
    // The totals of a chat are the base of its next run.
    if (sessionID !== entry.root && !entry.member) forget(sessionID);
    else if (!isWorking(entry.root)) runs.delete(entry.root);
  }

  function dayReached(key: string): LimitKind | null {
    const limit = limits.get(key) ?? {};
    const today = usedBy(key);
    if (!today) return null;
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

  /**
   * Interrupts exactly this run, and only after the host has confirmed that the chat still belongs to the same bot or
   * team. Everything else may have changed since the limit was noticed.
   */
  async function stop(sessionID: string, entry: Entry, kind: LimitKind): Promise<void> {
    const unanswered = () => new Error(say("The host does not answer."));
    const place = await placeOf(sessionID, await readSession(sessionID));
    if (place === "unknown") throw unanswered();
    if (place?.key !== entry.key) {
      await enqueue(async () => {
        if (sessions.get(sessionID) === entry) forget(sessionID);
      });
      return;
    }
    // Asked last, right before the interruption.
    const session = await readSession(sessionID);
    if (session === null) throw unanswered();
    const busy = number(session?.time?.busy);
    const idle = number(session?.time?.idle);
    const owner = options.owner(sessionID);
    if (!session || busy === null || !isSameRun(busy, entry.began) || (idle !== null && idle >= busy)) return;
    if (closed || sessions.get(sessionID) !== entry || !entry.active || !limits.has(entry.key)) return;
    if (owner && (limitKey(owner) !== entry.key || !options.owns(owner, sessionID, session))) return;
    stopped.set(sessionID, { kind, began: entry.began });
    try {
      await options.interrupt(sessionID);
    } catch (error) {
      if (stopped.get(sessionID)?.began === entry.began) stopped.delete(sessionID);
      throw error;
    }
  }

  /** Interrupts everything of this bot or team that has reached a limit, with its subtasks and subagents. */
  function check(key: string): void {
    if (closed) return;
    const all = dayReached(key);
    for (const [sessionID, entry] of sessions) {
      if (entry.key !== key || !entry.active || stopping.has(entry)) continue;
      const kind = all ?? runReached(entry);
      if (!kind) continue;
      stopping.add(entry);
      void stop(sessionID, entry, kind)
        .catch((error) => {
          problem = say("A run could not be stopped at its limit: {{error}}", { error: errorText(error) });
          options.changed();
        })
        .finally(() => {
          if (closed) return;
          // Asked again until its end has arrived.
          const timer = setTimeout(() => {
            timers.delete(timer);
            stopping.delete(entry);
            void enqueue(async () => check(key));
          }, options.retry ?? RETRY);
          timer.unref?.();
          timers.add(timer);
        });
    }
  }

  const isRunning = (session: Session) => {
    const busy = number(session.time?.busy);
    const idle = number(session.time?.idle);
    return busy !== null && busy >= options.processStarted && (idle === null || idle < busy);
  };

  async function sync(): Promise<void> {
    if (limits.size === 0) return;
    const isLimited = (sessionID: string) => {
      const owner = options.owner(sessionID);
      return !!owner && limits.has(limitKey(owner));
    };
    const answers = new Map<string, Session | null | undefined>();
    let level = [...new Set([...sessions.keys(), ...options.sessions().filter(isLimited)])];
    // Subagents may work although their bot has finished. They were started by a run of this process.
    for (let depth = 0; level.length > 0 && depth <= MAX_DEPTH; depth++) {
      const read = await Promise.all(level.map(async (sessionID) => [sessionID, await readSession(sessionID)] as const));
      for (const [sessionID, session] of read) answers.set(sessionID, session);
      const recent = read.filter(([, session]) => (number(session?.time?.busy) ?? -1) >= options.processStarted);
      const found = await Promise.all(recent.map(async ([sessionID]) => (await patient(options.children(sessionID))) ?? []));
      level = [...new Set(found.flat().filter((item) => (number(item.time?.busy) ?? Infinity) >= options.processStarted).map((item) => item.id))].filter((id) => !answers.has(id));
    }
    for (const [sessionID, session] of answers) {
      if (session === null) continue;
      if (session === undefined) {
        forget(sessionID);
        continue;
      }
      const place = await placeOf(sessionID, session);
      if (place === "unknown") continue;
      // The stored owner alone is no proof.
      if (!place || (sessions.has(sessionID) && sessions.get(sessionID)!.key !== place.key)) forget(sessionID);
      if (!place) continue;
      const busy = number(session.time?.busy) ?? 0;
      const running = isRunning(session);
      const member = options.owner(sessionID)?.kind === "member";
      const entry = sessions.get(sessionID);
      if (entry?.active) {
        count(sessionID, usageOf(session));
        if (!running || !isSameRun(busy, entry.began)) end(sessionID, session);
      } else if (entry && !member) {
        // Whatever was used without a run that was seen belongs to no day for certain.
        entry.total = usageOf(session) ?? entry.total;
      } else if (!entry && !running && sessionID === place.root) {
        // The exact base of the next run: once that has started, the session may already show a part of it.
        sessions.set(sessionID, { ...place, active: false, began: 0, total: usageOf(session) });
      }
      if (running && !sessions.get(sessionID)?.active) begin(sessionID, place, busy, session, member);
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
        loaded = true;
        isReady();
        for (const work of early.splice(0)) await work();
      }),
    /** To be called for every new connection to the event stream. */
    sync: () => enqueue(sync),
    /** Names the limit as the reason of an interruption that it has caused. To be called in the order of arrival. */
    explain(event: RunEvent): RunEvent {
      const sessionID = event.data?.sessionID ?? "";
      const mark = stopped.get(sessionID);
      if (!mark || !event.type.startsWith("session.execution.")) return event;
      const created = number(event.created) ?? now();
      if (event.type.endsWith(".started")) {
        if (created > mark.began + EVENT_DELAY) stopped.delete(sessionID);
        return event;
      }
      if (created < mark.began) return event;
      stopped.delete(sessionID);
      return event.type.endsWith(".interrupted") ? { ...event, data: { ...event.data, reason: `limit-${mark.kind}` } } : event;
    },
    handle(event: RunEvent): Promise<void> {
      const sessionID = event.data?.sessionID;
      if (!sessionID || limits.size === 0 || over.has(sessionID)) return Promise.resolve();
      // Asked right away: a subtask may be over and deleted before its turn in the queue.
      const owner = options.owner(sessionID);
      if (owner && !limits.has(limitKey(owner)) && !sessions.has(sessionID)) return Promise.resolve();
      if (!owner && !sessions.has(sessionID) && parents.get(sessionID) === null) return Promise.resolve();
      const usage = event.type === "session.usage.updated";
      const created = number(event.created) ?? now();
      const read = usage && sessions.has(sessionID) ? null : readSession(sessionID);
      return enqueue(async () => {
        if (over.has(sessionID)) return;
        const known = sessions.get(sessionID);
        if (event.type.startsWith("session.execution.") && !event.type.endsWith(".started")) {
          if (!known) return;
          end(sessionID, await read, created);
        } else if (usage && known) {
          count(sessionID, usageOf(event.data as Session), created);
        } else {
          const session = await read;
          // Usage without a known start: it was missed, or the session is not running at all.
          if (usage && (!session || !isRunning(session))) return;
          const confirmed = await placeOf(sessionID, session);
          // Without an answer the own records count for now; nothing is interrupted before the host has confirmed them.
          const place = confirmed === "unknown" ? (owner && limits.has(limitKey(owner)) ? placeFor(owner, sessionID) : null) : confirmed;
          if (!place) return;
          const busy = number(session?.time?.busy);
          begin(sessionID, place, busy !== null && busy <= created ? busy : created, session, owner?.kind === "member");
          if (usage) count(sessionID, usageOf(event.data as Session), created);
        }
        const key = (sessions.get(sessionID) ?? known)?.key;
        if (key) check(key);
        await note();
      });
    },
    /** What a subtask has used in the end, right before its session is deleted. The caller has confirmed the owner. */
    observe(sessionID: string, owner: RunOwner, session: Session): void {
      const total = usageOf(session);
      const late = !loaded;
      const work = async () => {
        const key = limitKey(owner);
        if (over.has(sessionID) || !limits.has(key)) return;
        // From before the start: without an entry it is not known what was counted.
        if (!sessions.has(sessionID) && late) return;
        if (!sessions.has(sessionID)) {
          const place = placeFor(owner, sessionID);
          sessions.set(sessionID, { ...place, active: false, began: 0, total: NO_USAGE, member: true });
        }
        if (over.size > 1_000) over.clear();
        over.add(sessionID);
        count(sessionID, total);
        forget(sessionID);
        check(key);
        await note();
      };
      if (late) early.push(work);
      else void enqueue(work);
    },
    /** Rejects when no further run may be started in this chat today. */
    allow: async (key: string, sessionID: string) => {
      await ready;
      await enqueue(async () => {
        if (unreadable) throw new Error(say("The limits cannot be read, so no run was started: {{error}}", { error: unreadable }));
        const limit = limits.get(key);
        // With an active run the prompt only joins that one, which is watched already.
        if (!limit || sessions.get(sessionID)?.active) return;
        const kind = dayReached(key) ?? (limit.dayRuns !== undefined && (usedBy(key)?.runs ?? 0) >= limit.dayRuns ? "dayRuns" : null);
        if (kind === "dayTokens") throw new Error(say("Today's token limit is reached; no run was started. You can change the limit in the settings of the bot or team."));
        if (kind === "dayCost") throw new Error(say("Today's cost limit is reached; no run was started. You can change the limit in the settings of the bot or team."));
        if (kind) throw new Error(say("Today's number of runs is reached; no run was started. You can change the limit in the settings of the bot or team."));
      });
    },
    get: async (key: string) => {
      await ready;
      return enqueue(async () => {
        const today = limits.has(key) ? usedBy(key) : null;
        return { limits: limits.get(key) ?? {}, used: today && { ...today }, error: unreadable ?? problem };
      });
    },
    set: async (key: string, raw: unknown) => {
      await ready;
      await enqueue(async () => {
        if (unreadable) throw new Error(say("The limits cannot be read: {{error}}", { error: unreadable }));
        const next = parseLimits(raw);
        const before = [limits, used, sessions, runs] as const;
        limits = new Map([...limits].filter(([other]) => other !== key && options.exists(other)));
        if (Object.keys(next).length > 0) limits.set(key, next);
        // Without a limit nothing is counted, so an old count would be wrong later.
        used = new Map([...used].filter(([other]) => limits.has(other)));
        sessions = new Map([...sessions].filter(([, entry]) => limits.has(entry.key)));
        runs = new Map([...runs].filter(([root]) => isWorking(root)));
        try {
          await save();
        } catch (error) {
          [limits, used, sessions, runs] = before;
          throw error;
        }
        // A run may be going on already.
        await sync();
      });
    },
    /** Answers of the host are not waited for longer than `patience`. */
    async close(patience = 3_000): Promise<void> {
      closed = true;
      for (const timer of timers) clearTimeout(timer);
      const timer = setTimeout(giveUp, patience);
      await enqueue(async () => undefined);
      clearTimeout(timer);
    },
  };
}
