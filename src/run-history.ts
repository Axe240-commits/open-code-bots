import { randomUUID } from "node:crypto";
import { say } from "./server-i18n.js";
import type { RunInfo, RunOwner, RunUsage } from "./types.js";

export const MAX_RUNS_PER_OWNER = 100;
export const MAX_RUNS = 500;
/** A prompt sent by the plugin starts its run right away, unless it joins one that is still active. */
const EXPECTED_WITHIN = 10_000;
/** Only for a start whose host time is not known any more: how much later its event may be. Measured: not at all. */
const EVENT_DELAY = 2;
/** An end event this long after the end that `sync` has read belongs to another run. */
const END_DELAY = 1_000;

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

/** How long to wait before asking again for sessions the host gave no answer for. */
const RETRY_AFTER = 5_000;
/** How long the host may take for one answer. */
const ANSWER_WITHIN = 5_000;

type Options = {
  retryAfter?: number;
  answerWithin?: number;
  /** Null when there is no file yet. Throws when it cannot be used. */
  read: () => Promise<unknown | null>;
  write: (content: string) => Promise<void>;
  /** Undefined when the session does not exist any more. */
  session: (sessionID: string) => Promise<Session | undefined>;
  /** Whether the prompt of the run that began at `started` came from an automation, or the ID of its routine; null when it cannot be found. */
  startedByRoutine: (sessionID: string, owner: RunOwner, started: number) => Promise<boolean | string | null>;
  owner: (sessionID: string) => RunOwner | null;
  /** Whether the session itself confirms this owner; a stored ID alone is no proof. */
  owns: (owner: RunOwner, sessionID: string, session: unknown) => boolean;
  /** Errors after which the file stays untouched until the next start. */
  isConflict: (error: unknown) => boolean;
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

/** The message may quote the request, so only the kind of error is kept; the chat shows the rest. */
function errorKind(error: any): string | undefined {
  if (typeof error?.type !== "string") return undefined;
  const kind = error.type.replace(/[^\w.-]/g, "").slice(0, 80);
  return typeof error.status === "number" ? `${kind} (${error.status})` : kind;
}

const ownerKey = (run: RunOwner) => (run.kind === "team" ? `team:${run.teamId}` : `agent:${run.agentId}`);

/** Keeps the newest runs; open ones always stay, even beyond the limits. `runs` is sorted from old to new. */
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
const TRIGGERS = ["manual", "chat", "routine", "delegation", null];
const USAGE_KEYS = Object.keys(NO_USAGE) as Array<keyof RunUsage>;
const isUsage = (value: unknown) => isObject(value) && USAGE_KEYS.every((key) => (number(value[key]) ?? -1) >= 0);
const isID = (value: unknown) => typeof value === "string" && value !== "";
const isOptionalText = (value: unknown) => value === undefined || typeof value === "string";

function isRun(run: unknown): run is StoredRun {
  if (!isObject(run)) return false;
  const needsAgent = run.kind === "agent" || run.kind === "member";
  const needsTeam = run.kind === "team" || run.kind === "member";
  return (
    isID(run.id) &&
    isID(run.sessionID) &&
    (needsAgent || needsTeam) &&
    (isID(run.agentId) || (run.agentId === null && !needsAgent)) &&
    (needsTeam ? isID(run.teamId) : run.teamId === null) &&
    typeof run.name === "string" &&
    TRIGGERS.includes(run.trigger) &&
    isOptionalText(run.routineId) &&
    (number(run.started) ?? -1) >= 0 &&
    (run.ended === null || (run.outcome !== "running" && (number(run.ended) ?? -1) >= run.started)) &&
    OUTCOMES.includes(run.outcome) &&
    isOptionalText(run.reason) &&
    isOptionalText(run.error) &&
    (run.usage === null || (run.outcome !== "running" && isUsage(run.usage))) &&
    (run.base === undefined || (run.outcome === "running" && (run.base === null || isUsage(run.base))))
  );
}

function parseRuns(raw: unknown): { file: Record<string, unknown>; runs: StoredRun[]; since: number | null } {
  if (!isObject(raw) || !Array.isArray(raw.runs)) throw new Error(say("the run list is missing"));
  const ids = new Set<string>();
  const open = new Set<string>();
  for (const run of raw.runs) {
    if (!isRun(run) || ids.has(run.id) || (run.outcome === "running" && open.has(run.sessionID))) {
      throw new Error(say("an entry is not a valid run"));
    }
    ids.add(run.id);
    if (run.outcome === "running") open.add(run.sessionID);
  }
  if (raw.since !== undefined && (number(raw.since) ?? -1) < 0) throw new Error(say("an entry is not a valid run"));
  return { file: raw, runs: raw.runs, since: number(raw.since) };
}

/**
 * Records the runs of all bots and teams in runs.json. Events are the source while the stream is connected;
 * `sync` compares with the host afterwards, because events get lost while it is not.
 */
export function createRunHistory(options: Options) {
  const now = options.now ?? (() => Date.now());
  let runs: StoredRun[] = [];
  /** Fields of the file that this version does not know. */
  let file: Record<string, unknown> = {};
  let since = now();
  /** The file cannot be used; it is left alone until the next start. */
  let broken: string | null = null;
  let writeError: string | null = null;
  let queue: Promise<unknown> = Promise.resolve();
  /** Prompts sent with a button; `joins` as long as the session seemed to have an active run at that time. */
  const expected = new Map<string, Array<{ time: number; during: number; joins: boolean }>>();
  /** Latest totals of sessions with an open run; the only source once a session is deleted. */
  const totals = new Map<string, RunUsage>();
  /**
   * Totals between two runs, with the end of the earlier one. They are the base of the next run: what the session
   * shows after a start may already contain a part of that run.
   */
  /** `idle` is -1 as long as no run has ever ended properly. */
  type Settled = { idle: number; total: RunUsage };
  /** With the one before, because `sync` may see the end of a run whose start still waits in the queue. */
  const settledTotals = new Map<string, Settled & { previous?: Settled }>();
  /** Sessions with a run going on, as far as events have arrived; ahead of `runs`, which waits for the queue. */
  const active = new Set<string>();
  /** How many starts and ends per session have arrived but are not recorded yet. */
  const arriving = new Map<string, number>();
  /** Whose chat it was when that happened; a subtask may be forgotten before its run is recorded. */
  const owners = new Map<string, RunOwner>();
  /** Runs closed without their end event, with their totals; events still on their way complete them. */
  const incomplete = new Map<string, { base: RunUsage | null; total: RunUsage | null }>();
  /** Counts the connections to the event stream; each begins with `sync`. */
  let connection = 0;
  /** The connection in which a run was last seen active. An end from a later one may belong to a run nobody saw. */
  const seenIn = new Map<string, number>();
  /** Runs whose start event has arrived: how they began, unless it was a routine. Null when that is not certain. */
  const beganAs = new Map<string, "manual" | "chat" | null>();
  /** Per pending `sync` the sessions with a start or end event since its call; those know better than its answers. */
  const pendingSyncs = new Set<Set<string>>();
  /** Sessions that could not be compared with the host; what is known about their runs may be outdated. */
  const unread = new Set<string>();
  let retry: ReturnType<typeof setTimeout> | null = null;
  /** Sessions whose final totals the cleanup has read; those from usage events may be from the middle of a run. */
  const observed = new Set<string>();
  /** Deleted by the cleanup before the history was loaded. */
  const early: Array<() => void> = [];
  let loaded = false;

  const enqueue = <T>(work: () => Promise<T>): Promise<T> => {
    const next = queue.then(work, work);
    queue = next.catch(() => undefined);
    return next;
  };
  const openRun = (sessionID: string) => runs.find((run) => run.sessionID === sessionID && run.outcome === "running");

  async function save(): Promise<void> {
    runs = limitRuns(runs.slice().sort((a, b) => a.started - b.started));
    const kept = new Set(runs.map((run) => run.id));
    for (const notes of [incomplete, seenIn, beganAs]) for (const id of notes.keys()) if (!kept.has(id)) notes.delete(id);
    if (!broken) {
      try {
        await options.write(JSON.stringify({ ...file, version: 1, since, runs }, null, 2));
        writeError = null;
      } catch (error) {
        if (options.isConflict(error)) broken = errorText(error);
        else writeError = errorText(error);
      }
    }
    options.changed();
  }

  /** Set when closing: a host that is shutting down may not answer any more. */
  let gaveUp = false;
  let closing = false;
  const unanswered = new Set<() => void>();
  /** Rejects when the host does not answer before the history gives up on it. */
  function ask<T>(question: () => Promise<T>): Promise<T> {
    if (gaveUp) return Promise.reject();
    return new Promise<T>((resolve, reject) => {
      // Tidied up when the waiting ends: the answer itself may never come.
      const finish = () => {
        clearTimeout(timer);
        unanswered.delete(giveUp);
      };
      const giveUp = () => {
        finish();
        reject();
      };
      // Everything else waits in the queue meanwhile.
      const timer = setTimeout(giveUp, options.answerWithin ?? ANSWER_WITHIN);
      timer.unref?.();
      unanswered.add(giveUp);
      void question().then(resolve, reject).finally(finish);
    });
  }

  /** `undefined`: the session is gone. `null`: the host did not answer. */
  const readSession = (sessionID: string) => ask(() => options.session(sessionID)).catch(() => null);

  function finish(run: StoredRun, result: Pick<RunInfo, "outcome" | "ended"> & { reason?: string; error?: string }, total: RunUsage | null): void {
    const { base, ...rest } = run;
    // A run that `sync` has already closed keeps the usage it got there.
    const usage = run.outcome === "running" ? usageBetween(base, total) : run.usage;
    const done: StoredRun = { ...rest, ...result, usage };
    runs = runs.map((item) => (item.id === run.id ? done : item));
    if (run.outcome === "running") {
      totals.delete(run.sessionID);
      observed.delete(run.sessionID);
    }
  }

  const update = (id: string, change: Partial<StoredRun>) => {
    runs = runs.map((item) => (item.id === id ? { ...item, ...change } : item));
  };

  /** `finish` without an end event. */
  function finishUnseen(run: StoredRun, result: Parameters<typeof finish>[1], total: RunUsage | null): void {
    finish(run, result, total);
    incomplete.set(run.id, { base: run.base ?? null, total });
  }

  /** How the run whose start event arrives now has begun, as far as it was no routine. */
  function takeExpected(sessionID: string, at: number): "manual" | "chat" | null {
    const prompts = expected.get(sessionID) ?? [];
    // Pressed after this run had begun, although its event only arrives now.
    const later = prompts.filter((prompt) => prompt.time > at);
    for (const prompt of later) prompt.joins = true;
    if (later.length > 0) expected.set(sessionID, later);
    else expected.delete(sessionID);
    const earlier = prompts.filter((prompt) => prompt.time <= at && at - prompt.time <= EXPECTED_WITHIN);
    if (earlier.length === 0) return "chat";
    // After an interruption a prompt may have started a run that nobody saw, or have joined one. And the same
    // millisecond does not tell which came first.
    return earlier.some((prompt) => prompt.during === connection && !prompt.joins && prompt.time < at) ? "manual" : null;
  }

  async function findTrigger(sessionID: string, owner: RunOwner, started: number, began: "manual" | "chat" | null): Promise<Pick<RunInfo, "trigger" | "routineId">> {
    if (owner.kind === "member") return { trigger: "delegation" };
    const routine = await ask(() => options.startedByRoutine(sessionID, owner, started)).catch(() => null);
    if (typeof routine === "string") return { trigger: "routine", routineId: routine };
    return { trigger: routine === null ? null : routine ? "routine" : began };
  }

  /** Remembers the totals of a session without an active run. */
  function settle(sessionID: string, session: Session | null | undefined, crashed = false): void {
    const busy = number(session?.time?.busy);
    const idle = number(session?.time?.idle);
    const total = usageOf(session);
    if (!session) settledTotals.delete(sessionID);
    if (!total || busy === null || (!crashed && (idle === null || idle < busy))) return;
    const before = settledTotals.get(sessionID);
    const end = idle ?? -1;
    // Read earlier than what is known already.
    if (before && before.idle > end) return;
    const previous = before && (before.idle === end ? before.previous : { idle: before.idle, total: before.total });
    settledTotals.set(sessionID, { idle: end, total, ...(previous ? { previous } : {}) });
  }

  /** Totals at the start of the run that began at `started`; null when they are not known for certain. */
  function baseOf(sessionID: string, session: Session | null | undefined, started: number): RunUsage | null {
    const busy = number(session?.time?.busy);
    const idle = number(session?.time?.idle);
    if (!session || busy !== started || (idle !== null && idle >= busy)) return null;
    const before = settledTotals.get(sessionID);
    const known = [before, before?.previous].find((item) => item?.idle === (idle ?? -1));
    if (known) return known.total;
    // In a new session everything belongs to this run. An earlier one may have crashed without an end.
    const first = idle === null && !session.fork && !runs.some((run) => run.sessionID === sessionID && run.started < started);
    return first ? NO_USAGE : null;
  }

  async function add(sessionID: string, owner: RunOwner, started: number, base: RunUsage | null, began: "manual" | "chat" | null = null): Promise<StoredRun> {
    // Every delegation gets a session of its own, so its first run has used everything in there.
    const fresh = owner.kind === "member" && !runs.some((run) => run.sessionID === sessionID);
    const run: StoredRun = {
      id: randomUUID(),
      sessionID,
      ...owner,
      ...(await findTrigger(sessionID, owner, started, began)),
      started,
      ended: null,
      outcome: "running",
      usage: null,
      base: fresh ? NO_USAGE : base,
    };
    runs.push(run);
    return run;
  }

  /** Delegations are created and remembered by this process; their session may be deleted already. */
  const confirmed = (owner: RunOwner, sessionID: string, session: Session | null | undefined) =>
    session ? options.owns(owner, sessionID, session) : owner.kind === "member";
  /** The session of an open run belongs to someone else by now; nothing of it may be taken over. */
  const lost = (run: StoredRun, session: Session | null | undefined) =>
    run.outcome === "running" && !!session && !options.owns(run, run.sessionID, session);

  async function onStarted(sessionID: string, owner: RunOwner, created: number, session: Session | null | undefined, began: "manual" | "chat" | null, during: number): Promise<void> {
    if (!confirmed(owner, sessionID, session)) {
      // Whatever ends from now on is no earlier run of this session.
      for (const run of runs) {
        if (run.sessionID !== sessionID) continue;
        incomplete.delete(run.id);
        seenIn.delete(run.id);
      }
      // Without an answer the owner is not confirmed. The run is added as soon as the host tells.
      if (session === null) {
        unread.add(sessionID);
        askAgain();
      }
      return;
    }
    // `busy` is the start of the latest run. It is set before the event, so a later one belongs to another run.
    const busy = number(session?.time?.busy);
    const current = busy !== null && busy <= created;
    const started = current ? busy : created;
    const earliest = current ? busy : created - EVENT_DELAY;
    const base = baseOf(sessionID, session, started);
    // `sync` was faster, possibly even with the end, but it cannot know the totals at the start.
    const known = runs.find(
      (run) => run.sessionID === sessionID && run.started >= earliest && run.started <= created && (current || run.ended === null || run.ended >= created),
    );
    if (known) {
      seenIn.set(known.id, during);
      const change: Partial<StoredRun> = {};
      beganAs.set(known.id, began);
      if (known.trigger === null) {
        const found = await findTrigger(sessionID, owner, known.started, began);
        if (found.trigger !== null) Object.assign(change, found);
      }
      if (base && known.outcome === "running" && !known.base) change.base = base;
      const missing = incomplete.get(known.id);
      if (base && missing && !missing.base) {
        missing.base = base;
        change.usage = usageBetween(base, missing.total);
      }
      if (Object.keys(change).length === 0) return;
      update(known.id, change);
      return save();
    }
    const open = openRun(sessionID);
    // A later run is already recorded as open; this one ended unnoticed before it.
    const superseded = !!open && open.started > created;
    // The end of the previous run was missed. Nothing has been used since, unless there were others in between.
    if (open && !superseded) finishUnseen(open, { outcome: "unknown", ended: null }, seenIn.get(open.id) === during ? base : null);
    const run = await add(sessionID, owner, started, base, began);
    seenIn.set(run.id, during);
    beganAs.set(run.id, began);
    if (superseded) {
      // A later run is still open and keeps the totals of the session.
      const { base: _base, ...rest } = run;
      runs = runs.map((item) => (item.id === run.id ? { ...rest, outcome: "unknown" } : item));
      incomplete.set(run.id, { base, total: null });
    }
    await save();
  }

  async function onEnded(sessionID: string, owner: RunOwner | null, event: RunEvent, created: number, session: Session | null | undefined, during: number): Promise<void> {
    const busy = number(session?.time?.busy);
    const current = busy !== null && busy <= created;
    settle(sessionID, session);
    // Only a run that began before this end can be meant.
    let run = runs.reduce<StoredRun | undefined>(
      (latest, item) => (item.sessionID === sessionID && item.started <= created && (!latest || item.started >= latest.started) ? item : latest),
      undefined,
    );
    if (run && lost(run, session)) {
      finish(run, { outcome: "unknown", ended: null }, null);
      return save();
    }
    if (current && owner && (!run || run.started < busy) && busy > since && confirmed(owner, sessionID, session)) {
      // The start was missed, so the usage stays unknown.
      if (run?.outcome === "running") finishUnseen(run, { outcome: "unknown", ended: null }, null);
      run = await add(sessionID, owner, busy, null);
    }
    if (!run) return;
    const open = run.outcome === "running";
    // The session itself shows that this is its latest run up to here.
    const verified = current && run.started >= busy;
    const missing = incomplete.get(run.id);
    // Already closed: only one that is known to have missed its end event is completed. One that was closed
    // because its session has changed hands is not.
    if (!open && (!missing || (run.ended !== null && created > run.ended + END_DELAY) || (session && !options.owns(run, sessionID, session)))) {
      // The next end cannot be the one of this run either.
      incomplete.delete(run.id);
      return;
    }
    if (!verified && seenIn.get(run.id) !== during) {
      if (!open) return;
      finish(run, { outcome: "unknown", ended: null }, null);
      return save();
    }
    const error = errorKind(event.data.error);
    const result = {
      outcome: event.type.slice("session.execution.".length) as "succeeded" | "failed" | "interrupted",
      ended: run.ended ?? created,
      ...(typeof event.data.reason === "string" ? { reason: event.data.reason.slice(0, 80) } : {}),
      ...(error ? { error } : {}),
    };
    // The prompt may not have been there yet when the run began.
    const found = run.trigger === null ? await findTrigger(sessionID, run, run.started, beganAs.get(run.id) ?? null) : null;
    // With another run in the session's totals, only the usage events up to here still belong to this one.
    if (open) finish(run, result, (current ? usageOf(session) : null) ?? totals.get(sessionID) ?? null);
    else update(run.id, { ...result, usage: (current ? usageBetween(missing?.base, usageOf(session)) : null) ?? run.usage });
    if (found && found.trigger !== null) update(run.id, found);
    incomplete.delete(run.id);
    await save();
  }

  /** Compares one session with the host. Returns whether something changed. */
  async function syncSession(sessionID: string, answer: ReturnType<typeof readSession>, touched: Set<string>, during: number): Promise<boolean> {
    const session = await answer;
    let open = openRun(sessionID);
    // Before `settle`: a run that has begun since is based on the totals known so far.
    const base = baseOf(sessionID, session, number(session?.time?.busy) ?? NaN);
    // After a crash the host still shows the session as busy, although nothing runs any more.
    const crashed = (number(session?.time?.busy) ?? Infinity) < options.processStarted;
    settle(sessionID, session, crashed);
    if (session === null) {
      unread.add(sessionID);
      return false;
    }
    unread.delete(sessionID);
    if (session === undefined) {
      active.delete(sessionID);
      if (!open) return false;
      finishUnseen(open, { outcome: "unknown", ended: null }, observed.has(sessionID) ? (totals.get(sessionID) ?? null) : null);
      return true;
    }
    let changed = false;
    if (open && lost(open, session)) {
      finish(open, { outcome: "unknown", ended: null }, null);
      open = undefined;
      changed = true;
    }
    const busy = number(session.time?.busy);
    const idle = number(session.time?.idle);
    const running = busy !== null && (idle === null || idle < busy);
    const dead = running && crashed;
    if (!touched.has(sessionID)) {
      if (running && !dead) active.add(sessionID);
      else active.delete(sessionID);
    }
    if (busy === null) return changed;
    const close = (run: StoredRun) => {
      const outcome = ["succeeded", "failed", "interrupted"].includes(session.outcome as string) ? (session.outcome as RunInfo["outcome"]) : "unknown";
      if (dead) finish(run, { outcome: "interrupted", ended: null, reason: "shutdown" }, usageOf(session));
      else if (!running) finishUnseen(run, { outcome, ended: Math.max(idle ?? 0, run.started) }, usageOf(session));
    };
    if (open && open.started >= busy) {
      if (running && !dead) {
        seenIn.set(open.id, during);
        // Usage events may have been missed as well.
        const total = usageOf(session);
        if (total) totals.set(sessionID, total);
        return false;
      }
      close(open);
      return true;
    }
    if (open) {
      // Another run has begun since; the totals of this one can no longer be told apart.
      finishUnseen(open, { outcome: "unknown", ended: null }, null);
      changed = true;
    }
    const owner = options.owner(sessionID);
    const latest = runs.reduce((max, run) => (run.sessionID === sessionID ? Math.max(max, run.started) : max), since);
    if (owner && busy > latest && confirmed(owner, sessionID, session)) {
      const run = await add(sessionID, owner, busy, base);
      if (running) seenIn.set(run.id, during);
      close(run);
      changed = true;
    }
    return changed;
  }

  /** Compares sessions with the host, and tries again later with those it gave no answer for. */
  function compare(sessions: () => string[]): Promise<void> {
    const during = connection;
    const touched = new Set<string>();
    pendingSyncs.add(touched);
    return enqueue(async () => {
      let changed = false;
      const before = [...unread].sort().join();
      try {
        // Asked all at once, so that several without an answer do not add up.
        const answers = [...new Set(sessions())].map((sessionID) => [sessionID, readSession(sessionID)] as const);
        for (const [sessionID, answer] of answers) changed = (await syncSession(sessionID, answer, touched, during)) || changed;
      } finally {
        pendingSyncs.delete(touched);
      }
      for (const sessionID of totals.keys()) if (!openRun(sessionID)) totals.delete(sessionID);
      if (changed) await save();
      else if (before !== [...unread].sort().join()) options.changed();
      askAgain();
    });
  }

  function askAgain(): void {
    if (unread.size === 0 || retry || closing) return;
    retry = setTimeout(() => {
      retry = null;
      void compare(() => [...unread]).catch(() => undefined);
    }, options.retryAfter ?? RETRY_AFTER);
    retry.unref?.();
  }

  return {
    load: () =>
      enqueue(async () => {
        runs = [];
        file = {};
        since = now();
        broken = null;
        writeError = null;
        loaded = true;
        try {
          const raw = await options.read();
          if (raw === null) return;
          const parsed = parseRuns(raw);
          file = parsed.file;
          runs = parsed.runs;
          since = parsed.since ?? since;
        } catch (error) {
          broken = errorText(error);
        } finally {
          for (const work of early.splice(0)) work();
        }
      }),
    /** The plugin is about to send a prompt for a run the user has started. Returns the time noted for it. */
    expect(sessionID: string): number {
      // With an active run the prompt joins that one. Whether it is really still active shows when it ends.
      const recent = (expected.get(sessionID) ?? []).filter((prompt) => now() - prompt.time <= EXPECTED_WITHIN);
      const time = now();
      expected.set(sessionID, [...recent, { time, during: connection, joins: active.has(sessionID) }]);
      return time;
    },
    /**
     * The clock has not moved on since `expect`, or was even set back. The prompt still belongs to the next run, so that
     * it is not taken for a later one, but how that run has begun stays unknown.
     */
    unsure(sessionID: string): void {
      const prompt = expected.get(sessionID)?.at(-1);
      if (prompt) Object.assign(prompt, { time: now(), joins: true });
    },
    /** The prompt could not be sent. */
    unexpect(sessionID: string): void {
      const prompts = expected.get(sessionID);
      prompts?.pop();
      if (prompts?.length === 0) expected.delete(sessionID);
    },
    /** Records what a delegation has used, right before its session is deleted. */
    observe(sessionID: string, owner: RunOwner, session: Session): void {
      const total = usageOf(session);
      const busy = number(session.time?.busy);
      const idle = number(session.time?.idle);
      const ended = busy !== null && idle !== null && idle >= busy ? idle : null;
      const outcome = ended !== null && ["succeeded", "failed", "interrupted"].includes(session.outcome as string) ? (session.outcome as RunInfo["outcome"]) : "unknown";
      const work = async () => {
        settledTotals.delete(sessionID);
        const known = runs.filter((run) => run.sessionID === sessionID);
        // The session ID alone does not prove that a stored run is this subtask.
        if (known.some((run) => ownerKey(run) !== ownerKey(owner) || run.kind !== "member" || run.teamId !== owner.teamId)) return;
        const open = known.find((run) => run.outcome === "running");
        if (open) {
          if (ended !== null && busy !== null && open.started >= busy) {
            finishUnseen(open, { outcome, ended: Math.max(ended, open.started) }, total);
            return save();
          }
          if (total) {
            totals.set(sessionID, total);
            observed.add(sessionID);
          }
          return;
        }
        if (known.length === 0) {
          // It ran completely while no events arrived, and `sync` cannot find it any more.
          if (busy === null || busy <= since) return;
          finishUnseen(await add(sessionID, owner, busy, null), { outcome, ended }, total);
          return save();
        }
        // `sync` came first, but the session was already deleted. Its only run has used everything in there.
        const [run] = known;
        const change: Partial<StoredRun> = {};
        if (known.length === 1 && total && USAGE_KEYS.some((key) => run.usage?.[key] !== total[key])) change.usage = total;
        if (run.outcome === "unknown" && outcome !== "unknown") Object.assign(change, { outcome, ended: ended === null ? null : Math.max(ended, run.started) });
        if (Object.keys(change).length === 0) return;
        update(run.id, change);
        await save();
      };
      if (loaded) void enqueue(work);
      else early.push(() => void enqueue(work));
    },
    handle(event: RunEvent): Promise<void> {
      const sessionID = event.data?.sessionID;
      if (!sessionID) return Promise.resolve();
      // Asked right away: a delegation may be over before its turn in the queue.
      const owner = options.owner(sessionID);
      // Nothing is read or kept of chats that do not belong to a bot or team.
      if (!owner && !active.has(sessionID) && !openRun(sessionID)) return Promise.resolve();
      const created = number(event.created) ?? now();
      if (event.type === "session.usage.updated") {
        const between = !active.has(sessionID);
        return enqueue(async () => {
          const total = usageOf(event.data as Session);
          if (!total) return;
          const before = settledTotals.get(sessionID);
          if (openRun(sessionID)) totals.set(sessionID, total);
          else if (between && before && usageBetween(before.total, total)) before.total = total;
        });
      }
      // Read right away as well: when its turn comes, the session may show a later run or be deleted.
      const starts = event.type === "session.execution.started";
      // Decided in the order of arrival: a prompt sent later must not count for this run.
      const began = starts ? takeExpected(sessionID, created) : null;
      for (const touched of pendingSyncs) touched.add(sessionID);
      if (starts) active.add(sessionID);
      else {
        active.delete(sessionID);
        // The run of a prompt would have started before this end. So the prompt has joined the run that ends here,
        // unless that was over already. In the same millisecond both are possible.
        const waiting = (expected.get(sessionID) ?? []).filter((prompt) => prompt.during !== connection || prompt.time >= created);
        for (const prompt of waiting) if (prompt.during === connection) prompt.joins = prompt.time === created;
        if (waiting.length > 0) expected.set(sessionID, waiting);
        else expected.delete(sessionID);
      }
      const session = readSession(sessionID);
      const during = connection;
      arriving.set(sessionID, (arriving.get(sessionID) ?? 0) + 1);
      if (owner) owners.set(sessionID, owner);
      return enqueue(async () => {
        if (!starts) await onEnded(sessionID, owner, event, created, await session, during);
        else if (owner) await onStarted(sessionID, owner, created, await session, began, during);
      }).finally(() => {
        const left = arriving.get(sessionID)! - 1;
        if (left > 0) arriving.set(sessionID, left);
        else arriving.delete(sessionID);
        if (left <= 0 && !active.has(sessionID)) owners.delete(sessionID);
      });
    },
    /** Catches up on what happened while no events arrived; to be called once for every new connection. */
    sync() {
      connection++;
      return compare(() => [...runs.filter((run) => run.outcome === "running").map((run) => run.sessionID), ...active, ...options.sessions()]);
    },
    /** Whether the host has not told yet what became of this session since the last connection. */
    isUnread: (sessionID: string) => unread.has(sessionID),
    /** Whether a run of this bot or team is going on in any chat, or one is not completely recorded yet. Matches like `list`. */
    isActive: ({ agentId, teamId }: { agentId?: string; teamId?: string }): boolean =>
      [...active, ...arriving.keys()].some((sessionID) => {
        const owner = owners.get(sessionID) ?? options.owner(sessionID);
        return !!owner && (agentId === undefined || owner.agentId === agentId) && (teamId === undefined || owner.teamId === teamId);
      }),
    /** Resolves when everything received so far has been recorded. */
    settled: () => enqueue(async () => undefined),
    /** Records what has been received; only answers of the host are not waited for longer than `patience`. */
    async close(patience: number): Promise<void> {
      closing = true;
      if (retry) clearTimeout(retry);
      const timer = setTimeout(() => {
        gaveUp = true;
        for (const giveUp of unanswered) giveUp();
      }, patience);
      await enqueue(async () => undefined);
      clearTimeout(timer);
    },
    list(filter: { agentId?: string; teamId?: string; limit?: number } = {}): { runs: RunInfo[]; error: string | null } {
      const found = runs
        .filter((run) => (!filter.agentId || run.agentId === filter.agentId) && (!filter.teamId || run.teamId === filter.teamId))
        .reverse()
        .slice(0, filter.limit ?? Infinity)
        .map(({ base: _base, ...run }) => run);
      return { runs: found, error: broken ?? writeError };
    },
  };
}

/** A new connection counts as working after its first event or this long without a failure. */
const STEADY_AFTER = 2_000;
/** Shorter interruptions are caught up on and not worth mentioning. */
const NOTICEABLE_AFTER = 10_000;

/** Whether the event stream has been down for so long that the user should know; `changed` when that begins or ends. */
export function createStreamState(options: { changed: () => void }) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let interrupted = false;
  return {
    interrupted: () => interrupted,
    report(works: boolean): void {
      if (!works) {
        // A failed attempt to connect does not begin the interruption anew.
        timer ??= setTimeout(() => {
          interrupted = true;
          options.changed();
        }, NOTICEABLE_AFTER);
        timer.unref?.();
        return;
      }
      if (timer) clearTimeout(timer);
      timer = null;
      if (!interrupted) return;
      interrupted = false;
      options.changed();
    },
  };
}

/**
 * Feeds the history from the event stream and connects again whenever it ends, until `closed` aborts. `report` learns
 * whether the stream works.
 */
export async function followRuns(
  history: Pick<ReturnType<typeof createRunHistory>, "handle" | "sync">,
  subscribe: (signal: AbortSignal) => AsyncIterable<RunEvent>,
  closed: AbortSignal,
  retryDelay = 1_000,
  report: (works: boolean) => void = () => undefined,
  steadyAfter = STEADY_AFTER,
): Promise<void> {
  let delay = retryDelay;
  while (!closed.aborted) {
    const steady = setTimeout(() => report(true), steadyAfter);
    steady.unref?.();
    try {
      const events = subscribe(closed)[Symbol.asyncIterator]();
      // Asking for the first event opens the stream; what happened before is caught up on afterwards.
      let next = events.next();
      void history.sync().catch(() => undefined);
      for (;;) {
        const { done, value } = await next;
        // When closed, the stream ends by itself; what has already arrived is still recorded.
        if (done) break;
        delay = retryDelay;
        clearTimeout(steady);
        report(true);
        // Not awaited: a slow consumer would make the host drop the stream.
        void history.handle(value).catch(() => undefined);
        next = events.next();
      }
    } catch {
      // Connected again below.
    }
    clearTimeout(steady);
    if (closed.aborted) return;
    report(false);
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
