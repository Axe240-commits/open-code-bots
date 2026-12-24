import { randomUUID } from "node:crypto";
import { say } from "./server-i18n.js";
import type { RunInfo, RunOwner, RunTrigger, RunUsage } from "./types.js";

export const MAX_RUNS_PER_OWNER = 100;
export const MAX_RUNS = 500;
/** A prompt sent by the plugin starts its run right away, unless it joins one that is still active. */
const EXPECTED_WITHIN = 10_000;
/** Host time and event time of the same start differ by a few milliseconds. */
const SAME_START = 1_000;

type StoredRun = RunInfo & {
  /** Session totals at the start, only while the run is open. */
  base?: RunUsage | null;
};
type Session = { cost?: unknown; tokens?: any; outcome?: unknown; fork?: unknown; time?: { busy?: unknown; idle?: unknown; updated?: unknown } };
export type RunEvent = { type: string; created?: number; data: { sessionID?: string; [key: string]: any } };

export const RUN_EVENTS = [
  "session.execution.started",
  "session.execution.succeeded",
  "session.execution.failed",
  "session.execution.interrupted",
  "session.usage.updated",
] as const;

type Options = {
  /** Null when there is no file yet. Throws when it cannot be used. */
  read: () => Promise<unknown | null>;
  write: (content: string) => Promise<void>;
  /** Undefined when the session does not exist any more. */
  session: (sessionID: string) => Promise<Session | undefined>;
  /** Whether the latest prompt of the session came from an automation. */
  startedByRoutine: (sessionID: string, owner: RunOwner) => Promise<boolean>;
  owner: (sessionID: string) => RunOwner | null;
  /** Sessions whose runs are recorded. */
  sessions: () => string[];
  changed: () => void;
  /** Runs from before this moment cannot be active any more. */
  processStarted: number;
  now?: () => number;
};

const number = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);
const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));
const isObject = (value: unknown): value is Record<string, any> => !!value && typeof value === "object" && !Array.isArray(value);

export function usageOf(value: { cost?: unknown; tokens?: any } | null | undefined): RunUsage | null {
  const tokens = value?.tokens;
  const parts = [value?.cost, tokens?.input, tokens?.output, tokens?.reasoning, tokens?.cache?.read, tokens?.cache?.write].map(number);
  if (parts.some((part) => part === null)) return null;
  const [cost, input, output, reasoning, cacheRead, cacheWrite] = parts as number[];
  return { cost, input, output, reasoning, cacheRead, cacheWrite };
}

/** Null when a value is missing or went down, for example after a session was reset. */
export function usageBetween(base: RunUsage | null | undefined, total: RunUsage | null): RunUsage | null {
  if (!base || !total) return null;
  const result = {} as RunUsage;
  for (const key of Object.keys(total) as Array<keyof RunUsage>) {
    const value = total[key] - base[key];
    if (!(value >= -1e-9)) return null;
    // Costs are sums of fractions; without rounding they show 0.42000000000000004.
    result[key] = key === "cost" ? Math.max(0, Number(value.toFixed(10))) : value;
  }
  return result;
}

const NO_USAGE: RunUsage = { cost: 0, input: 0, output: 0, reasoning: 0, cacheRead: 0, cacheWrite: 0 };

/** Totals at the start of a run, from a session that was read shortly afterwards. */
function baseOf(session: Session | null | undefined): RunUsage | null {
  if (!session) return null;
  const busy = number(session.time?.busy);
  const idle = number(session.time?.idle);
  // Nothing has ever finished here, so everything belongs to this run.
  if (idle === null && !session.fork) return usageOf(session) && NO_USAGE;
  // Read too late: the run is over and its usage already included.
  if (busy !== null && idle !== null && idle >= busy) return null;
  return usageOf(session);
}

const ownerKey = (run: RunOwner) => (run.kind === "team" ? `team:${run.teamId}` : `agent:${run.agentId}`);

/** Keeps the newest runs; open ones always stay. `runs` is sorted from old to new. */
export function limitRuns<T extends RunInfo>(runs: T[], perOwner = MAX_RUNS_PER_OWNER, total = MAX_RUNS): T[] {
  const counts = new Map<string, number>();
  let kept = 0;
  return runs
    .slice()
    .reverse()
    .filter((run) => {
      const key = ownerKey(run);
      const count = counts.get(key) ?? 0;
      if (run.outcome !== "running" && (count >= perOwner || kept >= total)) return false;
      counts.set(key, count + 1);
      kept++;
      return true;
    })
    .reverse();
}

const OUTCOMES = ["running", "succeeded", "failed", "interrupted", "unknown"];
function parseRuns(raw: unknown): { file: Record<string, unknown>; runs: StoredRun[]; since: number | null } {
  if (!isObject(raw) || !Array.isArray(raw.runs)) throw new Error(say("the run list is missing"));
  const ids = new Set<string>();
  for (const run of raw.runs) {
    if (
      !isObject(run) ||
      typeof run.id !== "string" ||
      ids.has(run.id) ||
      typeof run.sessionID !== "string" ||
      !["agent", "team", "member"].includes(run.kind) ||
      number(run.started) === null ||
      !OUTCOMES.includes(run.outcome)
    ) {
      throw new Error(say("an entry is not a valid run"));
    }
    ids.add(run.id);
  }
  return { file: raw, runs: raw.runs as StoredRun[], since: number(raw.since) };
}

/**
 * Records the runs of all bots and teams in runs.json. Events are the source while the stream is connected;
 * `sync` compares with the host afterwards, because events get lost while it is not.
 */
export function createRunHistory(options: Options) {
  const now = options.now ?? Date.now;
  let runs: StoredRun[] = [];
  /** Fields of the file that this version does not know. */
  let file: Record<string, unknown> = {};
  let since = now();
  /** The file cannot be used; it is left alone until the next start. */
  let broken: string | null = null;
  let writeError: string | null = null;
  let queue: Promise<unknown> = Promise.resolve();
  const expected = new Map<string, number>();
  /** Latest totals of sessions with an open run; the only source once a session is deleted. */
  const totals = new Map<string, RunUsage>();

  const enqueue = <T>(work: () => Promise<T>): Promise<T> => {
    const next = queue.then(work, work);
    queue = next.catch(() => undefined);
    return next;
  };
  const openRun = (sessionID: string) => runs.find((run) => run.sessionID === sessionID && run.outcome === "running");

  async function save(): Promise<void> {
    runs = limitRuns(runs.slice().sort((a, b) => a.started - b.started));
    if (!broken) {
      try {
        await options.write(JSON.stringify({ ...file, version: 1, since, runs }, null, 2));
        writeError = null;
      } catch (error) {
        writeError = errorText(error);
      }
    }
    options.changed();
  }

  /** `undefined`: the session is gone. `null`: the host did not answer. */
  const readSession = (sessionID: string) => options.session(sessionID).catch(() => null);

  function finish(run: StoredRun, result: Pick<RunInfo, "outcome" | "ended"> & { reason?: string; error?: string }, total: RunUsage | null): void {
    const { base, ...rest } = run;
    const done: StoredRun = { ...rest, ...result, usage: usageBetween(base, total ?? totals.get(run.sessionID) ?? null) };
    runs = runs.map((item) => (item.id === run.id ? done : item));
    totals.delete(run.sessionID);
  }

  function takeExpected(sessionID: string, at: number): RunTrigger | null {
    const time = expected.get(sessionID);
    expected.delete(sessionID);
    return time !== undefined && Math.abs(at - time) <= EXPECTED_WITHIN ? "manual" : null;
  }

  async function findTrigger(sessionID: string, owner: RunOwner, at: number): Promise<RunTrigger | null> {
    if (owner.kind === "member") return "delegation";
    const manual = takeExpected(sessionID, at);
    if (manual) return manual;
    try {
      return (await options.startedByRoutine(sessionID, owner)) ? "routine" : "chat";
    } catch {
      return null;
    }
  }

  async function add(sessionID: string, owner: RunOwner, started: number, base: RunUsage | null): Promise<StoredRun> {
    const run: StoredRun = {
      id: randomUUID(),
      sessionID,
      ...owner,
      trigger: await findTrigger(sessionID, owner, started),
      started,
      ended: null,
      outcome: "running",
      usage: null,
      base,
    };
    runs.push(run);
    return run;
  }

  async function onStarted(sessionID: string, owner: RunOwner, created: number): Promise<void> {
    const session = await readSession(sessionID);
    const busy = number(session?.time?.busy);
    const started = busy !== null && Math.abs(busy - created) <= SAME_START ? busy : created;
    const open = openRun(sessionID);
    // `sync` was faster.
    if (open && Math.abs(open.started - started) <= SAME_START) return;
    // The end of the previous run was missed; nothing has been used since.
    if (open) finish(open, { outcome: "unknown", ended: null }, usageOf(session));
    await add(sessionID, owner, started, baseOf(session));
    await save();
  }

  async function onEnded(sessionID: string, owner: RunOwner | null, event: RunEvent, created: number): Promise<void> {
    const session = await readSession(sessionID);
    let run = openRun(sessionID);
    if (!run) {
      const busy = number(session?.time?.busy);
      // Already recorded by `sync`, or the start was missed: then the usage stays unknown.
      if (!owner || busy === null || runs.some((item) => item.sessionID === sessionID && Math.abs(item.started - busy) <= SAME_START)) return;
      run = await add(sessionID, owner, busy, null);
    }
    const outcome = event.type.slice("session.execution.".length) as "succeeded" | "failed" | "interrupted";
    const message = event.data.error?.message;
    finish(
      run,
      {
        outcome,
        ended: Math.max(created, run.started),
        ...(typeof event.data.reason === "string" ? { reason: event.data.reason } : {}),
        ...(typeof message === "string" ? { error: message.slice(0, 500) } : {}),
      },
      usageOf(session),
    );
    await save();
  }

  /** Compares one session with the host. Returns whether something changed. */
  async function syncSession(sessionID: string): Promise<boolean> {
    const open = openRun(sessionID);
    const session = await readSession(sessionID);
    if (session === null) return false;
    if (session === undefined) {
      if (!open) return false;
      finish(open, { outcome: "unknown", ended: null }, null);
      return true;
    }
    const busy = number(session.time?.busy);
    const idle = number(session.time?.idle);
    if (busy === null) return false;
    const active = idle === null || idle < busy;
    // After a crash the host still shows the session as busy, although nothing runs any more.
    const dead = active && busy < options.processStarted;
    const settle = (run: StoredRun) => {
      const outcome = ["succeeded", "failed", "interrupted"].includes(session.outcome as string) ? (session.outcome as RunInfo["outcome"]) : "unknown";
      if (dead) finish(run, { outcome: "interrupted", ended: null, reason: "shutdown" }, usageOf(session));
      else if (!active) finish(run, { outcome, ended: idle }, usageOf(session));
    };
    if (open && Math.abs(open.started - busy) <= SAME_START) {
      if (active && !dead) return false;
      settle(open);
      return true;
    }
    let changed = false;
    if (open) {
      // Another run has begun since; the totals of this one can no longer be told apart.
      finish(open, { outcome: "unknown", ended: null }, null);
      changed = true;
    }
    const owner = options.owner(sessionID);
    const latest = runs.reduce((max, run) => (run.sessionID === sessionID ? Math.max(max, run.started) : max), since);
    if (owner && busy > latest + SAME_START) {
      settle(await add(sessionID, owner, busy, null));
      changed = true;
    }
    return changed;
  }

  return {
    load: () =>
      enqueue(async () => {
        runs = [];
        file = {};
        since = now();
        broken = null;
        writeError = null;
        totals.clear();
        try {
          const raw = await options.read();
          if (raw === null) return;
          const parsed = parseRuns(raw);
          file = parsed.file;
          runs = parsed.runs;
          since = parsed.since ?? since;
        } catch (error) {
          broken = errorText(error);
        }
      }),
    /** The plugin is about to send a prompt for a run the user has started. */
    expect: (sessionID: string) => void expected.set(sessionID, now()),
    /** Remembers the totals of a session that is about to be deleted. */
    observe(sessionID: string, session: unknown): void {
      const total = usageOf(session as Session);
      if (total) totals.set(sessionID, total);
    },
    handle(event: RunEvent): Promise<void> {
      const sessionID = event.data?.sessionID;
      if (!sessionID) return Promise.resolve();
      // Asked right away: a delegation may be over before its turn in the queue.
      const owner = options.owner(sessionID);
      const created = number(event.created) ?? now();
      return enqueue(async () => {
        if (event.type === "session.usage.updated") {
          const total = usageOf(event.data as Session);
          if (total && openRun(sessionID)) totals.set(sessionID, total);
        } else if (event.type === "session.execution.started") {
          if (owner) await onStarted(sessionID, owner, created);
        } else if (owner || openRun(sessionID)) await onEnded(sessionID, owner, event, created);
      });
    },
    /** Catches up on what happened while no events arrived. */
    sync: () =>
      enqueue(async () => {
        const sessions = new Set([...runs.filter((run) => run.outcome === "running").map((run) => run.sessionID), ...options.sessions()]);
        let changed = false;
        for (const sessionID of sessions) changed = (await syncSession(sessionID)) || changed;
        if (changed) await save();
      }),
    list(filter: { agentId?: string; teamId?: string; limit?: number } = {}): { runs: RunInfo[]; error: string | null } {
      const found = runs
        .filter((run) => (!filter.agentId || run.agentId === filter.agentId) && (!filter.teamId || run.teamId === filter.teamId))
        .reverse()
        .slice(0, filter.limit ?? MAX_RUNS)
        .map(({ base: _base, ...run }) => run);
      return { runs: found, error: broken ?? writeError };
    },
  };
}

/** Feeds the history from the event stream and connects again whenever it ends, until `closed` aborts. */
export async function followRuns(
  history: Pick<ReturnType<typeof createRunHistory>, "handle" | "sync">,
  subscribe: (signal: AbortSignal) => AsyncIterable<RunEvent>,
  closed: AbortSignal,
  retryDelay = 1_000,
): Promise<void> {
  let delay = retryDelay;
  while (!closed.aborted) {
    try {
      const events = subscribe(closed)[Symbol.asyncIterator]();
      // Asking for the first event opens the stream; what happened before is caught up on afterwards.
      let next = events.next();
      void history.sync().catch(() => undefined);
      for (;;) {
        const { done, value } = await next;
        if (done || closed.aborted) break;
        delay = retryDelay;
        // Not awaited: a slow consumer would make the host drop the stream.
        void history.handle(value).catch(() => undefined);
        next = events.next();
      }
    } catch {
      // Connected again below.
    }
    if (closed.aborted) return;
    await new Promise<void>((resolve) => {
      const finish = () => {
        clearTimeout(timer);
        closed.removeEventListener("abort", finish);
        resolve();
      };
      const timer = setTimeout(finish, delay);
      timer.unref?.();
      closed.addEventListener("abort", finish, { once: true });
    });
    delay = Math.min(delay * 2, 30_000);
  }
}
