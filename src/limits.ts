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
  /** End of its latest run; null when there was none. */
  ended?: number | null;
  /** A subtask of a team; it stays known until its session is deleted, so that nothing counts twice. */
  member?: boolean;
  /**
   * Set when `sync` has found this run while the end of the one before was still unseen: the totals from which on this
   * run is counted. Events still on their way tell how much of it belongs to the earlier run.
   */
  base?: RunUsage;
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
  teamSession: (teamId: string, sessionID?: string) => string | null;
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
  /** Chats that belong to no bot or team, so that the host is not asked about them again and again. */
  const strangers = new Set<string>();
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
  let gaveUp = false;
  const unanswered = new Set<() => void>();
  let closed = false;
  const timers = new Set<ReturnType<typeof setTimeout>>();

  const enqueue = <T>(work: () => Promise<T>): Promise<T> => {
    const next = queue.then(work, work);
    queue = next.catch(() => undefined);
    return next;
  };

  /** Null when the host does not answer in time. */
  function patient<T>(work: Promise<T>): Promise<T | null> {
    return new Promise((resolve) => {
      const done = (value: T | null) => {
        clearTimeout(timer);
        unanswered.delete(late);
        resolve(value);
      };
      const late = () => done(null);
      const timer = setTimeout(late, gaveUp ? 0 : (options.patience ?? PATIENCE));
      timer.unref?.();
      unanswered.add(late);
      work.then(done, late);
    });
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
    root: (owner.kind === "member" && owner.teamId && options.teamSession(owner.teamId, sessionID)) || sessionID,
  });

  /**
   * Whose limits a session counts for, confirmed by the host; null for all other chats. `session` is what the host
   * has just answered for it. Every parent is asked again: a remembered one is no proof.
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
      if (info === null) return "unknown";
      if (!info) return null;
      const parent = typeof info.parentID === "string" ? info.parentID : null;
      if (!parent) {
        if (strangers.size > 5_000) strangers.clear();
        strangers.add(sessionID);
      }
      if (!parent) return null;
      id = parent;
      info = await readSession(id);
    }
    return null;
  }

  /** Whether a known session still counts for the same bot or team. Forgets it otherwise. */
  async function isStill(sessionID: string, entry: Entry, session: Session | null | undefined): Promise<boolean> {
    // A subtask that is being cleaned up has no owner any more, but its session never gets another one.
    if (entry.member && !options.owner(sessionID)) return true;
    const place = await placeOf(sessionID, session);
    // Without an answer the own records decide.
    const owner = options.owner(sessionID) ?? options.owner(entry.root);
    const same = place === "unknown" || !session ? (session === undefined && entry.member) || (!!owner && limitKey(owner) === entry.key) : place?.key === entry.key;
    if (!same) forget(sessionID);
    return same;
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

  const isRunning = (session: Session) => {
    const busy = number(session.time?.busy);
    const idle = number(session.time?.idle);
    return busy !== null && busy >= options.processStarted && (idle === null || idle < busy);
  };

  /** The totals as they belong to a run up to `at`; null when the answer of the host already shows a later run. */
  const usageUntil = (session: Session | null | undefined, at: number): RunUsage | null => ((number(session?.time?.busy) ?? 0) > at + EVENT_DELAY ? null : usageOf(session));

  const isSameRun = (began: number, other: number) => Math.abs(began - other) <= EVENT_DELAY;

  function begin(sessionID: string, place: Place, began: number, session: Session | null | undefined, member = false, at?: number): void {
    const seen = counted.get(sessionID) ?? [];
    const known = sessions.get(sessionID);
    if (known?.active && isSameRun(known.began, began)) return;
    // `sync` or the event may come first, and either may already have seen a later run.
    const repeated = seen.some((other) => isSameRun(other, began));
    // Only a run that still goes on is watched again, for example after its limit was removed for a while.
    if (repeated && (known || !session || !isRunning(session) || !isSameRun(number(session.time?.busy)!, began))) return;
    if (counted.size > 5_000) counted.clear();
    if (!repeated) counted.set(sessionID, [...seen, began].slice(-20));
    const today = sessionID === place.root ? usedBy(place.key, began) : null;
    if (today && !repeated) today.runs++;
    if (known && known.began > began) return;
    const current = usageUntil(session, at ?? began);
    // In a new session everything belongs to this run, and every temporary subtask has a session of its own.
    const fresh = (member && sessionID !== place.root) || (!!session && number(session.time?.idle) === null && !session.fork);
    const kept = known && (!current || usageBetween(known.total, current)) ? known.total : null;
    const entry: Entry = { ...place, active: true, began, total: kept ?? (fresh ? NO_USAGE : current), ...(member ? { member } : {}) };
    const most = limits.get(place.key)?.dayRuns;
    if (today && most !== undefined && today.runs > most) entry.surplus = true;
    sessions.set(sessionID, entry);
    // Subagents work in the background and may be left over from the run before; then the count goes on.
    if (!runs.has(place.root) || (sessionID === place.root && !isWorking(sessionID, sessionID))) runs.set(place.root, { tokens: 0, cost: 0 });
    count(sessionID, current, at);
  }

  /** An event tells where the run that `sync` has found began. */
  function settle(sessionID: string, total: RunUsage | null, at: number): void {
    const entry = sessions.get(sessionID);
    if (!entry?.base) return;
    if (at >= entry.began) {
      delete entry.base;
      return;
    }
    const earlier = total && usageBetween(entry.base, total);
    const run = runs.get(entry.root);
    if (!earlier || !run || !usageBetween(total, entry.total)) return;
    run.tokens = Math.max(0, run.tokens - tokensOf(earlier));
    run.cost = Math.max(0, Number((run.cost - earlier.cost).toFixed(10)));
    entry.base = total;
  }

  function forget(sessionID: string): void {
    const entry = sessions.get(sessionID);
    sessions.delete(sessionID);
    if (entry && !isWorking(entry.root)) runs.delete(entry.root);
  }

  function end(sessionID: string, session: Session | null | undefined, at?: number): void {
    const entry = sessions.get(sessionID);
    if (!entry) return;
    count(sessionID, at === undefined ? usageOf(session) : usageUntil(session, at), at);
    // The end of an earlier run; a later one is known already.
    if (at !== undefined && at < entry.began) return;
    entry.active = false;
    entry.ended = at ?? number(session?.time?.idle);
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
    // How much of this belongs to the run before shows only with the next event; the rest is certain.
    const open = chat?.base ? usageBetween(chat.base, chat.total) : null;
    if (limit.runTokens !== undefined && run.tokens - (open ? tokensOf(open) : 0) >= limit.runTokens) return "runTokens";
    if (limit.runCost !== undefined && Number((run.cost - (open?.cost ?? 0)).toFixed(10)) >= limit.runCost) return "runCost";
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
    const places = new Map(await Promise.all([...answers].map(async ([sessionID, session]) => [sessionID, session ? await placeOf(sessionID, session) : null] as const)));
    // Subagents that had finished before the next run began come first; all others share its count.
    const rank = (sessionID: string) => {
      const place = places.get(sessionID);
      if (!place || place === "unknown") return 0;
      if (place.root === sessionID) return 1;
      const ended = number(answers.get(sessionID)?.time?.idle);
      const next = number(answers.get(place.root)?.time?.busy);
      return sessions.has(sessionID) && (ended === null || next === null || ended < next || isRunning(answers.get(sessionID)!)) ? 0 : 2;
    };
    for (const [sessionID, session] of [...answers].sort(([a], [b]) => rank(a) - rank(b))) {
      if (session === null) continue;
      if (session === undefined) {
        forget(sessionID);
        continue;
      }
      const place = places.get(sessionID)!;
      if (place === "unknown") continue;
      // The stored owner alone is no proof.
      if (!place || (sessions.has(sessionID) && sessions.get(sessionID)!.key !== place.key)) forget(sessionID);
      if (!place) continue;
      const busy = number(session.time?.busy) ?? 0;
      const running = isRunning(session);
      const member = options.owner(sessionID)?.kind === "member";
      const entry = sessions.get(sessionID);
      let base: RunUsage | null = null;
      if (entry?.active && running && !isSameRun(busy, entry.began)) {
        // The next run goes on already. What was used since counts for it, until events tell more.
        // With a shared count everything belongs together anyway.
        base = isWorking(entry.root, sessionID) ? null : entry.total;
        end(sessionID, null);
      } else if (entry?.active) {
        count(sessionID, usageOf(session));
        if (!running) end(sessionID, session);
      } else if (entry && !member) {
        const idle = number(session.time?.idle);
        const missed = entry.ended === undefined || (idle === null || entry.ended === null ? idle !== entry.ended : !isSameRun(idle, entry.ended));
        // What was used by runs nobody has seen belongs to no day for certain. Without any, all of it is from the run
        // that goes on now, and `begin` counts it.
        if (!running || missed) entry.total = usageOf(session) ?? entry.total;
        if (!running) entry.ended = idle;
      } else if (!entry && !running && sessionID === place.root) {
        // The exact base of the next run: once that has started, the session may already show a part of it.
        sessions.set(sessionID, { ...place, active: false, began: 0, ended: number(session.time?.idle), total: usageOf(session) });
      }
      if (running && !sessions.get(sessionID)?.active) begin(sessionID, place, busy, session, member);
      if (base && sessions.get(sessionID)?.active) sessions.get(sessionID)!.base = base;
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

  /** Subtasks may be cleaned up before the limits are loaded. */
  function later(work: () => Promise<void>): void {
    if (loaded) void enqueue(work);
    else early.push(work);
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
      if (!owner && !sessions.has(sessionID) && strangers.has(sessionID)) return Promise.resolve();
      const usage = event.type === "session.usage.updated";
      const created = number(event.created) ?? now();
      const read = readSession(sessionID);
      return enqueue(async () => {
        if (over.has(sessionID)) return;
        const session = await read;
        const stored = sessions.get(sessionID);
        // Confirmed before anything is counted: the chat may belong to someone else by now.
        const known = stored && (await isStill(sessionID, stored, session)) ? stored : undefined;
        settle(sessionID, usage ? usageOf(event.data as Session) : null, created);
        if (event.type.startsWith("session.execution.") && !event.type.endsWith(".started")) {
          if (!known) return;
          end(sessionID, session, created);
        } else if (usage && known) {
          count(sessionID, usageOf(event.data as Session), created);
        } else {
          // Usage without a known start: it was missed, or the session is not running at all.
          if (usage && (!session || !isRunning(session))) return;
          const confirmed = await placeOf(sessionID, session);
          // Without an answer the own records count for now; nothing is interrupted before the host has confirmed them.
          const place = confirmed === "unknown" ? (owner && limits.has(limitKey(owner)) ? placeFor(owner, sessionID) : null) : confirmed;
          if (!place) return;
          const busy = number(session?.time?.busy);
          begin(sessionID, place, busy !== null && busy <= created ? busy : created, session, owner?.kind === "member", created);
          if (usage) count(sessionID, usageOf(event.data as Session), created);
        }
        const key = (sessions.get(sessionID) ?? known)?.key;
        if (key) check(key);
        await note();
      });
    },
    /**
     * What a subtask has used, right before its session is deleted. The caller has confirmed the owner. It is still
     * watched afterwards, because the deletion may fail.
     */
    observe(sessionID: string, owner: RunOwner, session: Session): void {
      const late = !loaded;
      later(async () => {
        const key = limitKey(owner);
        if (over.has(sessionID) || !limits.has(key)) return;
        if (!sessions.has(sessionID)) {
          // From before the start: without an entry it is not known what was counted.
          if (late || counted.has(sessionID)) return;
          const place = placeFor(owner, sessionID);
          counted.set(sessionID, []);
          sessions.set(sessionID, { ...place, active: isRunning(session), began: number(session.time?.busy) ?? 0, total: NO_USAGE, member: true });
          if (!runs.has(place.root) && isWorking(place.root)) runs.set(place.root, { tokens: 0, cost: 0 });
        }
        count(sessionID, usageOf(session), number(session.time?.idle) ?? undefined);
        check(key);
        await note();
      });
    },
    /** The session of a subtask is deleted; events still on their way change nothing. */
    gone(sessionID: string): void {
      later(async () => {
        if (over.size > 1_000) over.clear();
        over.add(sessionID);
        if (!sessions.has(sessionID)) return;
        forget(sessionID);
        await note();
      });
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
        const dropped = [...sessions].filter(([, entry]) => !limits.has(entry.key)).map(([sessionID]) => sessionID);
        sessions = new Map([...sessions].filter(([, entry]) => limits.has(entry.key)));
        runs = new Map([...runs].filter(([root]) => isWorking(root)));
        try {
          await save();
        } catch (error) {
          [limits, used, sessions, runs] = before;
          throw error;
        }
        for (const sessionID of dropped) counted.delete(sessionID);
        // A run may be going on already.
        await sync();
      });
    },
    /** Answers of the host are not waited for longer than `patience`. */
    async close(patience = 3_000): Promise<void> {
      closed = true;
      for (const timer of timers) clearTimeout(timer);
      const timer = setTimeout(() => {
        gaveUp = true;
        for (const late of unanswered) late();
      }, patience);
      await enqueue(async () => undefined);
      clearTimeout(timer);
    },
  };
}
