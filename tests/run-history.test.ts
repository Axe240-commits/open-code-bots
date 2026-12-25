import { execFileSync } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createRunHistory, createStreamState, followRuns, limitRuns, usageBetween, usageOf } from "../src/run-history.js";
import { sharedSetup } from "../src/shared-instance.js";
import type { RunInfo, RunUsage } from "../src/types.js";
import { createHarness, type Harness, type HarnessOptions } from "./harness.js";

let harness: Harness | null = null;
afterEach(async () => {
  vi.restoreAllMocks();
  await harness?.cleanup();
  harness = null;
});

const LEAD = "bot-lead";
const HELPER = "bot-helfer";
const TEAM = "team-eins";
const chat = (id: string, agent: string, extra: Record<string, unknown> = {}) => ({ id, agent, title: id, location: { directory: "/tmp" }, metadata: { agentSidebarAgentId: agent }, ...extra });
const total = (input: number, cost = 0) => ({ cost, tokens: { input, output: input / 10, reasoning: 0, cache: { read: 0, write: 0 } } });
const usage = (input: number, cost = 0) => ({ cost, input, output: input / 10, reasoning: 0, cacheRead: 0, cacheWrite: 0 });
const routine = { enabled: true, trigger: { type: "cron", cron: "0 9 * * *" }, prompt: "Los", automationId: "aut-1" };

async function start(options: HarnessOptions = {}) {
  harness = await createHarness({
    agents: [
      { id: LEAD, name: "Lead", directory: "/tmp", sessionID: "ses-lead", sessionDirectory: "/tmp", previousSessions: ["ses-alt"] },
      { id: HELPER, name: "Helfer", directory: "/tmp" },
    ],
    teams: [{ id: TEAM, name: "Eins", memberIDs: [LEAD, HELPER], leadID: LEAD, sessionID: "ses-team", sessionDirectory: "/tmp" }],
    sessions: [chat("ses-lead", LEAD), chat("ses-alt", LEAD), chat("ses-team", LEAD, { metadata: { agentSidebarTeamId: TEAM } }), chat("ses-fremd", "build")],
    ...options,
  });
  await vi.waitFor(() => expect(harness!.streams.size).toBe(1));
  // Lets the first comparison with the host finish.
  await new Promise((resolve) => setTimeout(resolve, 20));
  return harness;
}
const host = (id: string, change: Record<string, unknown>) => Object.assign(harness!.sessions.get(id)!, change);
const list = async (input = {}) => (await harness!.rpc("listRuns", input)) as { runs: RunInfo[]; error: string | null };
const stored = async () => JSON.parse(await fs.readFile(path.join(harness!.dataDir, "runs.json"), "utf8"));
const begin = (id: string, at = Date.now()) => {
  host(id, { time: { ...(harness!.sessions.get(id)!.time as object), busy: at } });
  harness!.emitHostEvent("session.execution.started", { sessionID: id }, at + 5);
};
const end = (id: string, outcome = "succeeded", data = {}, at = Date.now()) => {
  const session = harness!.sessions.get(id);
  if (session) host(id, { outcome, time: { ...(session.time as object), idle: at } });
  harness!.emitHostEvent(`session.execution.${outcome}`, { sessionID: id, ...data }, at);
};
const until = (check: (runs: RunInfo[]) => void) => vi.waitFor(async () => check((await list()).runs));
/** What is shown is known before it is written. */
const untilStored = (outcome: string) =>
  vi.waitFor(async () => {
    const file = await stored();
    expect(file.runs.at(-1)).toMatchObject({ outcome });
    return file;
  });

describe("recording runs", () => {
  it("records start, end, outcome and only the usage of this run", async () => {
    const at = Date.now();
    await start({ sessions: [chat("ses-lead", LEAD, { ...total(1000, 0.3), outcome: "failed", time: { busy: at - 9000, idle: at - 8000 } })], teams: [] });
    begin("ses-lead", at);
    await until((runs) => expect(runs).toMatchObject([{ kind: "agent", agentId: LEAD, teamId: null, name: "Lead", trigger: "chat", started: at, ended: null, outcome: "running", usage: null }]));
    host("ses-lead", total(1500, 0.42));
    end("ses-lead", "succeeded", {}, at + 50);
    await until((runs) => expect(runs).toMatchObject([{ started: at, ended: at + 50, outcome: "succeeded", usage: usage(500, 0.12) }]));
    const file = await untilStored("succeeded");
    expect(file.version).toBe(1);
    expect(file.runs).toEqual((await list()).runs);
    expect(harness!.events.some((event) => event.data.source === "runs")).toBe(true);
  });

  it("does not report the usage when the totals were read after the end", async () => {
    await start();
    host("ses-lead", { ...total(900), time: { busy: 1, idle: 2 } });
    const at = Date.now();
    host("ses-lead", { time: { busy: at, idle: at + 1 } });
    harness!.emitHostEvent("session.execution.started", { sessionID: "ses-lead" }, at);
    harness!.emitHostEvent("session.execution.succeeded", { sessionID: "ses-lead" }, at + 1);
    await until((runs) => expect(runs).toMatchObject([{ outcome: "succeeded", usage: null }]));
  });

  it("records failures and interruptions with their reason", async () => {
    await start();
    host("ses-lead", total(0));
    begin("ses-lead");
    await until((runs) => expect(runs).toHaveLength(1));
    end("ses-lead", "failed", { error: { type: "provider", status: 429, message: `kaputt ${"x".repeat(600)}`, response: { body: "intern" } } });
    await until((runs) => expect(runs[0]).toMatchObject({ outcome: "failed", usage: usage(0) }));
    expect((await list()).runs[0].error).toBe("provider (429)");
    // W198: neither the answer nor the message, which may quote the request, is kept.
    expect(JSON.stringify(await untilStored("failed"))).not.toMatch(/intern|kaputt/);
    begin("ses-lead", Date.now() + 5000);
    end("ses-lead", "interrupted", { reason: "user" }, Date.now() + 6000);
    await until((runs) => expect(runs[0]).toMatchObject({ outcome: "interrupted", reason: "user" }));
    expect((await list()).runs).toHaveLength(2);
  });

  it("tells runs from the button, the chat and a routine apart", async () => {
    await start({
      agents: [{ id: LEAD, name: "Lead", directory: "/tmp", sessionID: "ses-lead", sessionDirectory: "/tmp", routine }],
      teams: [],
      automations: [{ id: "aut-1", name: "Lead", status: "active", trigger: { type: "cron", cron: "0 9 * * *" }, action: { type: "prompt", prompt: "Los", to: { session: "ses-lead" } } }],
    });
    const at = Date.now();
    const step = async (index: number, message: Record<string, unknown> | null, trigger: string) => {
      if (message) harness!.sessions.get("ses-lead")!.messages.push({ ...message, time: { created: at + 1000 + index * 5000 + 1 } } as any);
      else {
        await harness!.rpc("run", { id: LEAD });
        for (const sent of harness!.sessions.get("ses-lead")!.messages) if (sent.type === "user") sent.time = { created: at + 1001 };
      }
      // Well after the button, however long the call has taken.
      begin("ses-lead", at + 1000 + index * 5000);
      end("ses-lead", "succeeded", {}, at + 1000 + index * 5000 + 10);
      await until((runs) => expect(runs.map((run) => run.trigger)[0]).toBe(trigger));
      expect((await list()).runs).toHaveLength(index + 1);
    };
    await step(0, null, "manual");
    await step(1, { type: "synthetic", metadata: { source: "automation", automation: { id: "aut-1" } } }, "routine");
    await step(2, { type: "user", text: "Hallo" }, "chat");
  });

  it("ignores other chats and assigns earlier chats and teams", async () => {
    await start();
    for (const id of ["ses-fremd", "ses-alt", "ses-team"]) {
      begin(id);
      end(id);
    }
    await until((runs) => expect(runs).toHaveLength(2));
    const { runs } = await list();
    expect(runs.map((run) => [run.sessionID, run.kind, run.agentId, run.teamId]).sort()).toEqual([
      ["ses-alt", "agent", LEAD, null],
      ["ses-team", "team", LEAD, TEAM],
    ]);
    expect((await list({ teamId: TEAM })).runs).toHaveLength(1);
    expect((await list({ limit: 1 })).runs).toHaveLength(1);
  });

  it("keeps the usage of a delegated subtask although its session is deleted", async () => {
    await start();
    harness!.setPromptHandler((session) => {
      // The session is new, so reading its totals late does no harm.
      host(session.id, total(700, 0.5));
      begin(session.id);
    });
    await harness!.tool("team_delegate", { member: HELPER, task: "Teil" }, { agent: LEAD, sessionID: "ses-team" });
    const gone = harness!.removedSessions.at(-1)!;
    expect(gone).toBeTruthy();
    harness!.emitHostEvent("session.execution.succeeded", { sessionID: gone });
    await until((runs) => expect(runs).toMatchObject([{ kind: "member", agentId: HELPER, teamId: TEAM, trigger: "delegation", outcome: "succeeded", usage: usage(700, 0.5) }]));
  });
});

describe("runs.json", () => {
  const run = (extra: Record<string, unknown> = {}) => ({ id: "r1", sessionID: "ses-lead", kind: "agent", agentId: LEAD, teamId: null, name: "Lead", trigger: "chat", started: Date.now() - 1000, ended: null, outcome: "running", usage: null, base: usage(100), ...extra });
  const withRuns = async (content: string, session: Record<string, unknown>) =>
    start({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [{ id: LEAD, name: "Lead", directory: "/tmp", sessionID: "ses-lead", sessionDirectory: "/tmp" }] }),
        "runs.json": content,
      },
      sessions: [chat("ses-lead", LEAD, session)],
    });

  it.each([
    ["damaged", "{kaputt"],
    ["from a newer version", JSON.stringify({ version: 2, runs: [] })],
    ["with an invalid entry", JSON.stringify({ version: 1, runs: [{ id: "x" }] })],
  ])("does not block the bots and is not overwritten when %s", async (_name, content) => {
    await withRuns(content, {});
    expect((await harness!.rpc("list")).agents).toHaveLength(1);
    expect((await list()).error).toBeTruthy();
    begin("ses-lead");
    end("ses-lead");
    await until((runs) => expect(runs).toMatchObject([{ outcome: "succeeded" }]));
    expect(await fs.readFile(path.join(harness!.dataDir, "runs.json"), "utf8")).toBe(content);
  });

  it("keeps unknown fields", async () => {
    await withRuns(JSON.stringify({ version: 1, neu: 1, runs: [run({ outcome: "succeeded", ended: 5, started: 1, base: undefined, neu: { a: 1 } })] }), {});
    begin("ses-lead");
    await until((runs) => expect(runs).toHaveLength(2));
    expect(await untilStored("running")).toMatchObject({ neu: 1, runs: [{ id: "r1", neu: { a: 1 } }, { outcome: "running" }] });
  });

  it("does not overwrite a change from outside and reports it", async () => {
    await withRuns(JSON.stringify({ version: 1, runs: [] }), {});
    const changed = JSON.stringify({ version: 1, runs: [], anders: true });
    await fs.writeFile(path.join(harness!.dataDir, "runs.json"), changed);
    begin("ses-lead");
    await vi.waitFor(async () => expect((await list()).error).toContain("außerhalb"));
    expect(await fs.readFile(path.join(harness!.dataDir, "runs.json"), "utf8")).toBe(changed);
  });
});

describe("catching up", () => {
  const T = 1_000_000;
  const open = (extra: Record<string, unknown> = {}) => ({ id: "r1", sessionID: "s", kind: "agent", agentId: "a", teamId: null, name: "A", trigger: "chat", started: T, ended: null, outcome: "running", usage: null, base: usage(100), ...extra });
  async function sync(runs: unknown[], session: Record<string, unknown> | undefined | Error, processStarted = 0, since = T - 1) {
    const written: string[] = [];
    const history = createRunHistory({
      read: async () => ({ version: 1, since, runs }),
      write: async (content) => void written.push(content),
      session: async () => {
        if (session instanceof Error) throw session;
        return session;
      },
      startedByRoutine: async () => false,
      owner: () => ({ kind: "agent", agentId: "a", teamId: null, name: "A" }),
      sessions: () => ["s"],
      changed: () => undefined,
      processStarted,
      owns: () => true,
      isConflict: () => false,
      now: () => T + 9000,
    });
    await history.load();
    await history.sync();
    return { runs: history.list().runs, written };
  }

  it("closes a run whose end was missed", async () => {
    const { runs } = await sync([open()], { ...total(300), outcome: "failed", time: { busy: T, idle: T + 500 } });
    expect(runs).toMatchObject([{ id: "r1", outcome: "failed", ended: T + 500, usage: usage(200) }]);
    expect(runs[0]).not.toHaveProperty("base");
  });

  it("leaves an active run alone, although the session still shows the previous outcome", async () => {
    const { runs, written } = await sync([open()], { ...total(300), outcome: "succeeded", time: { busy: T, idle: T - 500 } });
    expect(runs).toMatchObject([{ outcome: "running", ended: null }]);
    expect(written).toEqual([]);
  });

  it("closes a run that a crash has cut off", async () => {
    const { runs } = await sync([open()], { ...total(300), outcome: "succeeded", time: { busy: T, idle: T - 500 } }, T + 100);
    expect(runs).toMatchObject([{ outcome: "interrupted", reason: "shutdown", ended: null, usage: usage(200) }]);
  });

  it("closes the run of a deleted session, but not when the host does not answer", async () => {
    expect((await sync([open()], undefined)).runs).toMatchObject([{ outcome: "unknown", ended: null, usage: null }]);
    expect((await sync([open()], new Error("weg"))).runs).toMatchObject([{ outcome: "running" }]);
  });

  it("adds a missed run without inventing its usage, and only once", async () => {
    const session = { ...total(300), outcome: "succeeded", time: { busy: T + 5000, idle: T + 6000 } };
    const { runs } = await sync([open()], session);
    expect(runs).toMatchObject([
      { started: T + 5000, ended: T + 6000, outcome: "succeeded", usage: null },
      { id: "r1", outcome: "unknown", usage: null },
    ]);
    expect((await sync(runs.slice().reverse(), session)).written).toEqual([]);
  });

  it("does not add runs from before the history began", async () => {
    expect((await sync([], { ...total(1), outcome: "succeeded", time: { busy: T, idle: T + 1 } }, 0, T + 10)).runs).toEqual([]);
  });

  it("connects again after the stream ends or fails, and stops for good when closed", async () => {
    const closed = new AbortController();
    const handled: string[] = [];
    let syncs = 0;
    let subscriptions = 0;
    const done = followRuns(
      { handle: async (event) => void handled.push(event.type), sync: async () => void syncs++ },
      async function* (signal) {
        subscriptions++;
        yield { type: `lauf-${subscriptions}`, data: {} };
        if (subscriptions === 1) throw new Error("übergelaufen");
        if (subscriptions === 2) return;
        await new Promise((resolve) => signal.addEventListener("abort", resolve));
      },
      closed.signal,
      1,
    );
    await vi.waitFor(() => expect(handled).toEqual(["lauf-1", "lauf-2", "lauf-3"]));
    expect(syncs).toBe(3);
    closed.abort();
    await done;
    expect(subscriptions).toBe(3);
  });
});

describe("state of the connection", () => {
  it("reports a stream that fails, and one that works without any event", async () => {
    const closed = new AbortController();
    const reports: boolean[] = [];
    let subscriptions = 0;
    const done = followRuns(
      { handle: async () => undefined, sync: async () => undefined },
      async function* (signal) {
        if (++subscriptions < 3) throw new Error("offline");
        await new Promise((resolve) => signal.addEventListener("abort", resolve));
        if (!signal.aborted) yield { type: "nie", data: {} };
      },
      closed.signal,
      1,
      (works) => void reports.push(works),
      20,
    );
    await vi.waitFor(() => expect(reports).toEqual([false, false, true]));
    closed.abort();
    await done;
    // Closing is no failure.
    expect(reports).toEqual([false, false, true]);
  });

  it("tells when a longer interruption begins and when it is over (W238)", () => {
    vi.useFakeTimers();
    try {
      const changes: boolean[] = [];
      const state = createStreamState({ changed: () => changes.push(state.interrupted()) });
      state.report(false);
      vi.advanceTimersByTime(9_999);
      state.report(false);
      expect(state.interrupted()).toBe(false);
      vi.advanceTimersByTime(1);
      expect(changes).toEqual([true]);
      state.report(true);
      expect([state.interrupted(), changes]).toEqual([false, [true, false]]);
      // A short one is not mentioned at all.
      state.report(false);
      vi.advanceTimersByTime(5_000);
      state.report(true);
      vi.advanceTimersByTime(60_000);
      expect(changes).toEqual([true, false]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("catches up on an end it missed as soon as the host answers again (W239)", async () => {
    const h = await unit();
    await h.history.load();
    h.set({ ...total(200), time: { busy: T, idle: T - 10 } });
    void h.event("started", T);
    expect(await h.runs()).toMatchObject([{ outcome: "running" }]);
    // The run ends while the stream is down, and the comparison afterwards fails too.
    h.set(new Error("offline"));
    await h.history.sync();
    expect([(await h.runs())[0].outcome, h.history.isUnread("s")]).toEqual(["running", true]);
    h.set({ ...total(300), outcome: "succeeded", time: { busy: T, idle: T + 50 } });
    await vi.waitFor(async () => expect((await h.runs())[0]).toMatchObject({ outcome: "succeeded", ended: T + 50 }));
    expect(h.history.isUnread("s")).toBe(false);
  });

  /** A history of two bots, `s` and `t`, with the answers of the host as given. */
  async function pair(session: (id: string) => Promise<any>, answerWithin = 30) {
    const changes: boolean[] = [];
    const history = createRunHistory({
      retryAfter: 20,
      answerWithin,
      read: async () => ({ version: 1, since: T - 5, runs: [] }),
      write: async () => undefined,
      session,
      startedByRoutine: async () => false,
      owner: (id) => ({ kind: "agent", agentId: id, teamId: null, name: id }),
      owns: () => true,
      sessions: () => ["s", "t"],
      isConflict: () => false,
      changed: () => void changes.push(history.isUnread("s")),
      processStarted: 0,
    });
    await history.load();
    for (const sessionID of ["s", "t"]) await history.handle({ type: "session.execution.started", created: T, data: { sessionID } });
    const outcomes = () => Object.fromEntries(history.list().runs.map((run) => [run.sessionID, run.outcome]));
    return { history, changes, outcomes };
  }

  it("catches up although an answer never comes, and says so at once (W239, H152)", async () => {
    let state: "running" | "hangs" | "over" = "running";
    const { history, changes, outcomes } = await pair(async (id) => {
      if (id === "s" && state === "hangs") return new Promise(() => {});
      return { ...total(10), id, outcome: "succeeded", time: state === "running" ? { busy: T } : { busy: T, idle: T + 50 } };
    });
    expect(outcomes()).toEqual({ s: "running", t: "running" });
    state = "hangs";
    changes.length = 0;
    await history.sync();
    // The other chat is not held up.
    expect(outcomes()).toEqual({ s: "running", t: "succeeded" });
    expect([history.isUnread("s"), changes.at(-1)]).toEqual([true, true]);
    state = "over";
    await vi.waitFor(() => expect(outcomes()).toEqual({ s: "succeeded", t: "succeeded" }));
    expect([history.isUnread("s"), changes.at(-1)]).toEqual([false, false]);
    await history.close(100);
  });

  it("reports a chat that can be reached again even if its run still goes on (H152)", async () => {
    let fails = false;
    const { history, changes } = await pair(async (id) => {
      if (fails) throw new Error("offline");
      return { ...total(10), id, time: { busy: T } };
    });
    fails = true;
    changes.length = 0;
    await history.sync();
    expect(changes).toEqual([true]);
    fails = false;
    await vi.waitFor(() => expect(changes).toEqual([true, false]));
    await history.close(100);
  });

  it.each(["hangs", "fails"])("records a run although the host gave no answer at its start (W242), %s", async (how) => {
    let silent = true;
    let owned = true;
    const history = createRunHistory({
      retryAfter: 20,
      answerWithin: 30,
      read: async () => ({ version: 1, since: T - 5, runs: [] }),
      write: async () => undefined,
      session: async (id) => {
        if (silent) return how === "hangs" ? new Promise(() => {}) : Promise.reject(new Error("offline"));
        return { ...total(10), id, time: { busy: T } } as any;
      },
      startedByRoutine: async () => false,
      owner: (id) => ({ kind: "agent", agentId: id, teamId: null, name: id }),
      owns: () => owned,
      sessions: () => [],
      isConflict: () => false,
      changed: () => undefined,
      processStarted: 0,
    });
    await history.load();
    // The stream itself works all the time, so nothing connects again.
    await history.handle({ type: "session.execution.started", created: T, data: { sessionID: "s" } });
    expect(history.list().runs).toEqual([]);
    silent = false;
    await vi.waitFor(() => expect(history.list().runs).toMatchObject([{ sessionID: "s", started: T, outcome: "running" }]));
    // Still only if the chat belongs to the bot.
    silent = true;
    owned = false;
    await history.handle({ type: "session.execution.started", created: T, data: { sessionID: "fremd" } });
    silent = false;
    await vi.waitFor(() => expect(history.isUnread("fremd")).toBe(false));
    expect(history.list().runs.map((run) => run.sessionID)).toEqual(["s"]);
    await history.close(100);
  });

  it("waits for several silent chats at the same time and keeps nothing of them (W241, H153)", async () => {
    let silent = false;
    let reads = 0;
    const { history } = await pair(async (id) => {
      reads++;
      return silent ? new Promise(() => {}) : { ...total(10), id, time: { busy: T } };
    }, 200);
    silent = true;
    const waiting = new Set<unknown>();
    const { add, delete: remove } = Set.prototype;
    vi.spyOn(Set.prototype, "add").mockImplementation(function (this: Set<unknown>, value) {
      if (this !== waiting && typeof value === "function") add.call(waiting, value);
      return add.call(this, value);
    });
    vi.spyOn(Set.prototype, "delete").mockImplementation(function (this: Set<unknown>, value) {
      if (this !== waiting) remove.call(waiting, value);
      return remove.call(this, value);
    });
    const at = performance.now();
    reads = 0;
    await history.sync();
    // Each one takes 200 ms.
    expect(performance.now() - at).toBeLessThan(390);
    await vi.waitFor(() => expect(reads).toBeGreaterThanOrEqual(8), { timeout: 3_000 });
    await history.close(100);
    vi.restoreAllMocks();
    expect(waiting.size).toBe(0);
  });

  it.each([5, 100])("asks nothing more once it is closing, even in the middle of a comparison (W240), %i", async (patience) => {
    let fails = false;
    let reads = 0;
    const { history } = await pair(async (id) => {
      reads++;
      if (!fails) return { ...total(10), id, time: { busy: T } };
      await new Promise((resolve) => setTimeout(resolve, 15));
      throw new Error("offline");
    });
    fails = true;
    const sync = history.sync();
    await new Promise((resolve) => setTimeout(resolve, 5));
    await history.close(patience);
    await sync;
    const before = reads;
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect(reads).toBe(before);
  });

  it("does not wait for a chat without an answer, nor ask for it again and again (H150, H151)", async () => {
    await start();
    begin("ses-lead");
    begin("ses-team");
    await until((runs) => expect(runs).toHaveLength(2));
    let asked = 0;
    const get = harness!.ctx.session.get;
    harness!.ctx.session.get = async (input: { sessionID: string }) => {
      if (input.sessionID !== "ses-lead") return get(input);
      asked++;
      return new Promise(() => {});
    };
    const at = performance.now();
    const answers = await Promise.all([1, 2, 3].map(() => harness!.rpc("listRuns", {}))) as Array<{ runs: unknown[]; unreachable: string[] }>;
    expect(performance.now() - at).toBeLessThan(3_000);
    for (const answer of answers) expect([answer.runs.length, answer.unreachable]).toEqual([2, ["ses-lead"]]);
    expect(asked).toBe(1);
    harness!.ctx.session.get = get;
  });

  it("names the chats of running runs that cannot be reached", async () => {
    await start();
    begin("ses-lead");
    begin("ses-team");
    await until((runs) => expect(runs).toHaveLength(2));
    const answer = async () => (await harness!.rpc("listRuns", {})) as { interrupted: boolean; unreachable: string[] };
    expect(await answer()).toMatchObject({ interrupted: false, unreachable: [] });
    harness!.sessions.delete("ses-lead");
    expect((await answer()).unreachable).toEqual(["ses-lead"]);
  });
});

const T = 1_000_000;
const MEMBER = { kind: "member" as const, agentId: "a", teamId: "t", name: "A" };
/** A history whose host answers can be held back. */
async function unit(options: { kind?: "agent" | "member"; runs?: unknown[]; owns?: boolean; routine?: boolean; since?: number; processStarted?: number } = {}) {
  let session: Record<string, unknown> | Error | undefined = { ...total(100), time: { busy: T - 20, idle: T - 10 } };
  let gate: Promise<void> | null = null;
  let conflict = false;
  let owns = options.owns ?? true;
  let reads = 0;
  let owned = true;
  const written: string[] = [];
  const history = createRunHistory({
    retryAfter: 20,
    read: async () => ({ version: 1, since: options.since ?? T - 5, runs: options.runs ?? [] }),
    write: async (content) => {
      if (conflict) throw new Error("fremd");
      written.push(content);
    },
    session: async () => {
      reads++;
      const seen = session;
      await gate;
      if (seen instanceof Error) throw seen;
      return seen;
    },
    startedByRoutine: async () => options.routine ?? false,
    owner: () => !owned ? null : ({ kind: options.kind ?? "agent", agentId: "a", teamId: options.kind ? "t" : null, name: "A" }),
    owns: () => owns,
    isConflict: () => true,
    sessions: () => ["s"],
    changed: () => undefined,
    processStarted: options.processStarted ?? 0,
    now: () => T,
  });
  return {
    // Like `followRuns`: every connection begins with a comparison.
    history: { ...history, load: async () => { await history.load(); await history.sync(); } },
    written,
    set: (value: typeof session) => (session = value),
    reads: () => reads,
    disown: () => (owns = false),
    foreign: () => (owned = false),
    conflict: (value: boolean) => (conflict = value),
    hold: () => {
      let open!: () => void;
      gate = new Promise((resolve) => (open = () => { gate = null; resolve(); }));
      return open;
    },
    event: (type: string, created: number, data = {}) =>
      history.handle({ type: type === "usage" ? "session.usage.updated" : `session.execution.${type}`, created, data: { sessionID: "s", ...data } }),
    runs: async () => {
      await history.settled();
      return history.list().runs;
    },
  };
}

describe("review 48", () => {
  it("K166 does not record the run of a session that is not confirmed as its own", async () => {
    const h = await unit({ owns: false });
    await h.history.load();
    h.set({ ...total(100), time: { busy: T + 1, idle: T - 10 } });
    void h.event("started", T + 2);
    h.set({ ...total(200), outcome: "succeeded", time: { busy: T + 1, idle: T + 9 } });
    void h.event("succeeded", T + 10);
    void h.history.sync();
    expect(await h.runs()).toEqual([]);
  });

  it("K166 checks the stored chats of a bot against their session", async () => {
    await start({ sessions: [chat("ses-lead", LEAD), chat("ses-alt", HELPER), chat("ses-team", LEAD), chat("ses-fremd", "build")] });
    for (const id of ["ses-alt", "ses-team", "ses-lead"]) {
      begin(id);
      end(id);
    }
    await until((runs) => expect(runs.map((run) => run.sessionID)).toEqual(["ses-lead"]));
  });

  it("K167 records a run once when sync has already seen its end", async () => {
    const h = await unit();
    await h.history.load();
    const open = h.hold();
    h.set({ ...total(150), outcome: "succeeded", time: { busy: T + 100, idle: T + 200 } });
    void h.history.sync();
    void h.event("started", T + 103);
    void h.event("succeeded", T + 202);
    open();
    expect(await h.runs()).toMatchObject([{ started: T + 100, ended: T + 200, outcome: "succeeded" }]);
  });

  it.each([false, true])("K168 keeps the usage of two quick runs apart (session read late: %s)", async (late) => {
    const h = await unit();
    await h.history.load();
    const after = { ...total(230), outcome: "succeeded", time: { busy: T + 300, idle: T + 400 } };
    h.set({ ...total(100), time: { busy: T + 100, idle: T - 10 } });
    await h.event("started", T + 101);
    h.set(late ? after : { ...total(150), outcome: "succeeded", time: { busy: T + 100, idle: T + 200 } });
    void h.event("usage", T + 199, total(150));
    void h.event("succeeded", T + 201);
    h.set(late ? after : { ...total(150), outcome: "succeeded", time: { busy: T + 300, idle: T + 200 } });
    void h.event("started", T + 301);
    h.set(after);
    void h.event("succeeded", T + 401);
    expect(await h.runs()).toMatchObject([
      { started: T + 300, usage: late ? null : usage(80) },
      { started: T + 100, usage: usage(50) },
    ]);
  });

  it("K168 does not use totals that already contain a part of the run", async () => {
    const h = await unit();
    await h.history.load();
    h.set({ ...total(140), time: { busy: T + 100, idle: T - 10 } });
    const open = h.hold();
    void h.event("started", T + 101);
    void h.event("usage", T + 110, total(140));
    open();
    await h.history.settled();
    h.set({ ...total(150), outcome: "succeeded", time: { busy: T + 100, idle: T + 200 } });
    void h.event("succeeded", T + 201);
    expect(await h.runs()).toMatchObject([{ outcome: "succeeded", usage: usage(50) }]);
  });

  it("K169 knows the usage of a delegation whose session is gone before its start is recorded", async () => {
    const h = await unit({ kind: "member" });
    await h.history.load();
    h.set(undefined);
    void h.event("started", T + 1);
    h.history.observe("s", MEMBER, { ...total(700), outcome: "succeeded", time: { busy: T, idle: T + 40 } });
    void h.event("succeeded", T + 50);
    expect(await h.runs()).toMatchObject([{ kind: "member", outcome: "succeeded", usage: usage(700) }]);
  });

  it("K169 keeps the usage read by the cleanup before the history is loaded", async () => {
    const run = { id: "r", sessionID: "s", kind: "member", agentId: "a", teamId: "t", name: "A", trigger: "delegation", started: T, ended: null, outcome: "running", usage: null, base: usage(0) };
    const h = await unit({ kind: "member", runs: [run] });
    h.history.observe("s", MEMBER, { ...total(700), outcome: "succeeded", time: { busy: T, idle: T + 40 } });
    h.set(undefined);
    await h.history.load();
    await h.history.sync();
    expect(await h.runs()).toMatchObject([{ id: "r", outcome: "succeeded", ended: T + 40, usage: usage(700) }]);
  });

  it("W192 keeps two runs apart that start within a second", async () => {
    const h = await unit();
    await h.history.load();
    h.set({ ...total(100), time: { busy: T + 100, idle: T - 10 } });
    void h.event("started", T + 101);
    h.set({ ...total(150), time: { busy: T + 500, idle: T + 400 } });
    void h.event("started", T + 501);
    expect(await h.runs()).toMatchObject([
      { started: T + 500, outcome: "running" },
      { started: T + 100, outcome: "unknown", usage: null },
    ]);
  });

  it("W193 does not close a later run with an earlier end", async () => {
    const h = await unit();
    await h.history.load();
    h.set({ ...total(150), outcome: "failed", time: { busy: T + 300, idle: T + 200 } });
    await h.history.sync();
    void h.event("failed", T + 201);
    expect(await h.runs()).toMatchObject([{ started: T + 300, outcome: "running" }]);
  });

  it("W194 catches up on earlier chats", async () => {
    await start();
    const at = Date.now() + 10;
    host("ses-alt", { ...total(5), outcome: "succeeded", time: { busy: at, idle: at + 5 } });
    for (const stream of harness!.streams) stream.end();
    await vi.waitFor(async () => expect((await list()).runs).toMatchObject([{ sessionID: "ses-alt", started: at }]), { timeout: 4000 });
  });

  it("W195/H107 hands the stream over to the next location and finishes writing at the end", async () => {
    await start();
    const second = await harness!.joinLocation("/tmp/zwei");
    expect(harness!.streams.size).toBe(1);
    await harness!.leave();
    await vi.waitFor(() => expect(harness!.streams.size).toBe(1), { timeout: 4000 });
    begin("ses-lead");
    end("ses-lead");
    // Closed at once: what has arrived is still written.
    await second.leave();
    expect((await stored()).runs).toMatchObject([{ sessionID: "ses-lead", outcome: "succeeded" }]);
    await new Promise((resolve) => setTimeout(resolve, 1200));
    expect(harness!.streams.size).toBe(0);
  });

  it.each([
    ["totals", { base: "defekt" }],
    ["usage", { usage: { cost: 1 } }],
    ["bot", { agentId: 5 }],
    ["trigger", { trigger: "zufall" }],
    ["end", { ended: 1 }],
    ["ID", { id: "" }],
    ["start", { started: -1 }],
    ["usage while running", { usage: usage(1) }],
    ["totals after the end", { outcome: "succeeded", ended: T + 1, base: usage(1) }],
  ])("W196 leaves a file alone whose run has invalid %s", async (_name, change) => {
    const run = { id: "r", sessionID: "s", kind: "agent", agentId: "a", teamId: null, name: "A", trigger: "chat", started: T, ended: null, outcome: "running", usage: null };
    const good = await unit({ runs: [run] });
    await good.history.load();
    expect(good.history.list().error).toBeNull();
    const h = await unit({ runs: [{ ...run, ...change }] });
    await h.history.load();
    void h.event("started", T + 101);
    expect((await h.runs()).length).toBe(1);
    expect(h.written).toEqual([]);
    expect(h.history.list().error).toContain("gültiger Lauf");
  });

  it("W197 starts the bots although runs.json is a pipe", async () => {
    harness = await createHarness({
      agents: [{ id: LEAD, name: "Lead", directory: "/tmp" }],
      beforeSetup: async (dataDir: string) => void execFileSync("mkfifo", [path.join(dataDir, "runs.json")]),
    });
    expect((await harness.rpc("list")).agents).toHaveLength(1);
    expect((await list()).error).toContain("20 MB");
  });

  it("W199 forgets a prompt that was not sent and recognises a routine anyway", async () => {
    const h = await unit();
    await h.history.load();
    h.history.expect("s");
    h.history.unexpect("s");
    h.set({ ...total(1), time: { busy: T + 100 } });
    void h.event("started", T + 101);
    expect(await h.runs()).toMatchObject([{ trigger: "chat" }]);
    const other = await unit({ routine: true });
    await other.history.load();
    other.set({ ...total(1), time: { busy: T + 100 } });
    other.history.expect("s");
    void other.event("started", T + 101);
    expect(await other.runs()).toMatchObject([{ trigger: "routine" }]);
  });

  it("always knows that a run was started with the button, whenever the clock moves on (W235, H148)", async () => {
    await start();
    let time = Date.now() + 1_000;
    // The clock stands still, moves on once after so many looks at it, and otherwise only between two runs.
    let looks = Number.POSITIVE_INFINITY;
    vi.spyOn(Date, "now").mockImplementation(() => (looks-- === 0 ? time++ : time));
    let sentAt = 0;
    harness!.setPromptHandler(() => {
      sentAt = time;
      host("ses-lead", { time: { ...(harness!.sessions.get("ses-lead")!.time as object), busy: sentAt } });
      harness!.emitHostEvent("session.execution.started", { sessionID: "ses-lead" }, sentAt);
    });
    for (let n = 0; n < 15; n++) {
      looks = n;
      const pressed = harness!.rpc("run", { id: LEAD });
      const tick = setTimeout(() => (time += 1), 10);
      await pressed;
      clearTimeout(tick);
      looks = Number.POSITIVE_INFINITY;
      end("ses-lead", "succeeded", {}, (time += 5));
      await until((runs) => expect([runs.length, runs[0]?.outcome]).toEqual([n + 1, "succeeded"]));
      expect((await list()).runs[0], `after ${n} looks`).toMatchObject({ trigger: "manual", started: sentAt });
      time += 5;
    }
  });

  it.each([0, -60_000])("neither waits for a clock that stands still or was set back nor guesses the trigger (W236, W237), %i", async (jump) => {
    await start();
    let time = Date.now();
    let looks = 0;
    vi.spyOn(Date, "now").mockImplementation(() => (looks++ === 0 ? time : time + jump));
    const run = (at: number) => {
      host("ses-lead", { time: { busy: at } });
      harness!.emitHostEvent("session.execution.started", { sessionID: "ses-lead" }, at);
    };
    let sent = false;
    harness!.setPromptHandler(() => {
      sent = true;
      run(time + jump);
    });
    await harness!.rpc("run", { id: LEAD });
    expect(sent).toBe(true);
    time += 50;
    end("ses-lead", "succeeded", {}, time + jump);
    await until((runs) => expect(runs).toMatchObject([{ trigger: null, outcome: "succeeded" }]));
    // The next run was started in the chat, shortly after the clock has passed the time of the button again (H149).
    time += 1_000 - jump;
    run(time + jump);
    await until((runs) => expect(runs.map((item) => item.trigger)).toEqual(["chat", null]));
  });

  it("W199 forgets the prompt when the host rejects it", async () => {
    await start();
    harness!.setPromptHandler(() => { throw new Error("abgelehnt"); });
    await expect(harness!.rpc("run", { id: LEAD })).rejects.toThrow("abgelehnt");
    begin("ses-lead");
    await until((runs) => expect(runs).toMatchObject([{ trigger: "chat" }]));
  });

  it("W200 does not write again after a conflict, even when it is gone", async () => {
    const h = await unit();
    await h.history.load();
    h.conflict(true);
    void h.event("started", T + 101);
    await h.history.settled();
    h.conflict(false);
    void h.event("succeeded", T + 201);
    expect(await h.runs()).toMatchObject([{ outcome: "succeeded" }]);
    expect(h.written).toEqual([]);
    expect(h.history.list().error).toBe("fremd");
  });
});

/** Holds back the replacement of runs.json. */
function holdRename() {
  const rename = fs.rename.bind(fs);
  let open!: () => void;
  const gate = new Promise<void>((resolve) => (open = resolve));
  let waiting = 0;
  const spy = vi.spyOn(fs, "rename").mockImplementation(async (from, to) => {
    if (String(to).endsWith("runs.json")) {
      waiting++;
      await gate;
    }
    return rename(from, to);
  });
  return { waiting: () => waiting, open: () => { spy.mockRestore(); open(); } };
}

describe("review 49", () => {
  it.each(["event", "sync"])("K166 takes nothing over from a session that has changed hands (%s)", async (way) => {
    const h = await unit();
    await h.history.load();
    h.set({ ...total(100), time: { busy: T + 100, idle: T - 10 } });
    await h.event("started", T + 101);
    h.disown();
    h.set({ ...total(350), outcome: "failed", time: { busy: T + 100, idle: T + 200 } });
    if (way === "event") void h.event("failed", T + 201, { error: { type: "fremd" } });
    else void h.history.sync();
    const [run] = await h.runs();
    expect(run).toMatchObject({ outcome: "unknown", ended: null, usage: null });
    expect(run).not.toHaveProperty("error");
  });

  it("K170/H109 lets a new core start only after the last write of the old one", async () => {
    await start();
    const held = holdRename();
    begin("ses-lead");
    await vi.waitFor(() => expect(held.waiting()).toBe(1));
    const leaving = harness!.leave();
    let opened = 0;
    const next = ["/tmp/a", "/tmp/b"].map(async (directory) => {
      const location = await harness!.joinLocation(directory);
      opened++;
      return location;
    });
    await new Promise((resolve) => setTimeout(resolve, 3300));
    expect(opened).toBe(0);
    held.open();
    await leaving;
    const [first] = await Promise.all(next);
    await vi.waitFor(() => expect(harness!.streams.size).toBe(1));
    end("ses-lead");
    await vi.waitFor(async () => {
      const { runs, error } = (await first.rpc("listRuns")) as { runs: RunInfo[]; error: string | null };
      expect(error).toBeNull();
      expect(runs).toMatchObject([{ outcome: "succeeded" }]);
    });
    expect((await untilStored("succeeded")).runs).toHaveLength(1);
    for (const location of await Promise.all(next)) await location.leave();
  }, 10_000);

  it("K171 looks up the data folder again after waiting for the old core", async () => {
    let folder = "k171-a";
    let release!: () => void;
    const cores: string[] = [];
    const setup = sharedSetup(() => folder, async () => {
      cores.push(folder);
      return () => new Promise<void>((resolve) => (release = resolve));
    });
    const ctx = { agent: { reload: async () => undefined } } as any;
    const leave = await setup(ctx);
    const left = leave();
    await vi.waitFor(() => expect(release).toBeTruthy());
    const waiting = setup(ctx);
    folder = "k171-b";
    release();
    await left;
    await waiting;
    // A second location of that folder joins the same core.
    await setup(ctx);
    expect(cores).toEqual(["k171-a", "k171-b"]);
  });

  it("W192 records the middle one of three very quick runs", async () => {
    const h = await unit();
    await h.history.load();
    h.set({ ...total(100), time: { busy: T + 100, idle: T - 10 } });
    void h.event("started", T + 101);
    h.set({ ...total(110), outcome: "succeeded", time: { busy: T + 100, idle: T + 140 } });
    void h.event("succeeded", T + 141);
    h.set({ ...total(120), time: { busy: T + 200, idle: T + 190 } });
    void h.event("started", T + 152);
    void h.event("succeeded", T + 191);
    void h.event("started", T + 201);
    expect((await h.runs()).map((run) => [run.started, run.outcome])).toEqual([
      [T + 200, "running"],
      [T + 152, "succeeded"],
      [T + 100, "succeeded"],
    ]);
  });

  it("W199 follows the order of arrival, not the progress of the queue", async () => {
    const h = await unit();
    await h.history.load();
    h.set({ ...total(100), time: { busy: T + 100, idle: T - 10 } });
    await h.event("started", T + 101);
    const open = h.hold();
    h.set({ ...total(110), outcome: "succeeded", time: { busy: T + 100, idle: T + 200 } });
    void h.event("succeeded", T + 201);
    h.history.expect("s");
    h.set({ ...total(110), time: { busy: T + 300, idle: T + 200 } });
    void h.event("started", T + 301);
    h.history.expect("s");
    open();
    expect((await h.runs()).map((run) => run.trigger)).toEqual(["manual", "chat"]);
  });

  it("W201 completes a run that sync has recorded first", async () => {
    const h = await unit();
    await h.history.load();
    const open = h.hold();
    void h.history.sync();
    h.set({ ...total(100), time: { busy: T + 100, idle: T - 10 } });
    void h.event("started", T + 101);
    h.set({ ...total(150), time: { busy: T + 100, idle: T + 200 } });
    void h.event("failed", T + 201, { error: { type: "provider" } });
    open();
    expect(await h.runs()).toMatchObject([{ started: T + 100, ended: T + 200, outcome: "failed", error: "provider", usage: usage(50) }]);
  });

  it("W202 records a delegation that nobody has seen running", async () => {
    const h = await unit({ kind: "member" });
    await h.history.load();
    h.history.observe("s", MEMBER, { ...total(700), outcome: "succeeded", time: { busy: T + 1, idle: T + 40 } });
    expect(await h.runs()).toMatchObject([{ kind: "member", started: T + 1, ended: T + 40, outcome: "succeeded", usage: usage(700), trigger: "delegation" }]);
    h.set(undefined);
    void h.event("started", T + 2);
    void h.event("succeeded", T + 41);
    expect(await h.runs()).toHaveLength(1);
  });

  it("W203 does not read chats that belong to nobody here", async () => {
    const h = await unit();
    await h.history.load();
    h.foreign();
    const before = h.reads();
    void h.event("started", T + 1);
    void h.event("usage", T + 2, total(5));
    void h.event("succeeded", T + 3);
    expect(await h.runs()).toEqual([]);
    expect(h.reads()).toBe(before);
  });

  it("W204 does not write a file it would refuse to load", async () => {
    await start({ files: { "agents.json": JSON.stringify({ version: 1, agents: [{ id: LEAD, name: "Lead", directory: "/tmp", sessionID: "ses-lead", sessionDirectory: "/tmp" }] }), "runs.json": JSON.stringify({ version: 1, runs: [], neu: "x".repeat(20 * 1024 * 1024 - 100) }) }, teams: undefined });
    begin("ses-lead");
    await vi.waitFor(async () => expect((await list()).error).toContain("20 MB"));
    expect((await stored()).runs).toEqual([]);
  });

  it("W205 does not hang when a pipe replaces the file later", async () => {
    await start();
    const file = path.join(harness!.dataDir, "runs.json");
    await fs.rm(file, { force: true });
    execFileSync("mkfifo", [file]);
    begin("ses-lead");
    await vi.waitFor(async () => expect((await list()).error).toContain("20 MB"));
    end("ses-lead");
    await until((runs) => expect(runs).toMatchObject([{ outcome: "succeeded" }]));
  });
});

describe("review 50", () => {
  it("K166 does not let a late end reopen a run that has changed hands", async () => {
    const h = await unit();
    await h.history.load();
    h.set({ ...total(100), time: { busy: T + 100, idle: T - 10 } });
    await h.event("started", T + 101);
    h.disown();
    h.set({ ...total(350), outcome: "failed", time: { busy: T + 100, idle: T + 200 } });
    void h.history.sync();
    void h.event("failed", T + 201, { error: { type: "fremd" } });
    const [run] = await h.runs();
    expect(run).toMatchObject({ outcome: "unknown", ended: null, usage: null });
    expect(run).not.toHaveProperty("error");
  });

  it("K166 checks a stored subtask against its session", async () => {
    const run = { id: "r", sessionID: "ses-fremd", kind: "member", agentId: HELPER, teamId: TEAM, name: "Helfer", trigger: "delegation", started: T, ended: null, outcome: "running", usage: null, base: usage(0) };
    await start({
      files: { "agents.json": JSON.stringify({ version: 1, agents: [{ id: HELPER, name: "Helfer", directory: "/tmp" }] }), "runs.json": JSON.stringify({ version: 1, runs: [run] }) },
      agents: undefined,
      teams: undefined,
      sessions: [chat("ses-fremd", "build", { ...total(900), outcome: "failed", time: { busy: T, idle: T + 5 } })],
    });
    await until((runs) => expect(runs).toMatchObject([{ id: "r", outcome: "unknown", ended: null, usage: null }]));
  });

  it("K172 still writes what waits behind a slow write when closing", async () => {
    await start();
    const held = holdRename();
    begin("ses-lead");
    await vi.waitFor(() => expect(held.waiting()).toBe(1));
    end("ses-lead");
    const leaving = harness!.leave();
    await new Promise((resolve) => setTimeout(resolve, 3300));
    held.open();
    await leaving;
    expect((await stored()).runs).toMatchObject([{ outcome: "succeeded" }]);
  }, 10_000);

  it("K172 closes although the host does not answer, and records the end nevertheless", async () => {
    const h = await unit();
    await h.history.load();
    h.set({ ...total(100), time: { busy: T + 100, idle: T - 10 } });
    await h.event("started", T + 101);
    void h.event("usage", T + 150, total(150));
    h.hold();
    void h.event("succeeded", T + 201);
    await h.history.close(20);
    expect(JSON.parse(h.written.at(-1)!).runs).toMatchObject([{ outcome: "succeeded", usage: usage(50) }]);
  });

  it("W206 keeps the usage of a subtask that sync has found deleted", async () => {
    const h = await unit({ kind: "member" });
    await h.history.load();
    h.set({ ...total(0), time: { busy: T + 1 } });
    await h.event("started", T + 2);
    const open = h.hold();
    h.set(undefined);
    void h.history.sync();
    h.history.observe("s", MEMBER, { ...total(700), outcome: "failed", time: { busy: T + 1, idle: T + 40 } });
    open();
    expect(await h.runs()).toMatchObject([{ started: T + 1, ended: T + 40, outcome: "failed", usage: usage(700) }]);
  });

  it("W199 knows after a new connection that a run is still active", async () => {
    const h = await unit({ runs: [{ id: "r", sessionID: "s", kind: "agent", agentId: "a", teamId: null, name: "A", trigger: "chat", started: T, ended: null, outcome: "running", usage: null, base: usage(0) }] });
    await h.history.load();
    h.set({ ...total(100), time: { busy: T, idle: T - 10 } });
    await h.history.sync();
    // Joins the active run.
    h.history.expect("s");
    h.set({ ...total(110), outcome: "succeeded", time: { busy: T, idle: T + 200 } });
    void h.event("succeeded", T + 201);
    h.set({ ...total(110), time: { busy: T + 300, idle: T + 200 } });
    void h.event("started", T + 301);
    expect((await h.runs()).map((run) => run.trigger)).toEqual(["chat", "chat"]);
  });

  it("W207 does not add a subtask from before the history began", async () => {
    const h = await unit({ kind: "member" });
    h.history.observe("s", MEMBER, { ...total(700), outcome: "succeeded", time: { busy: T - 500, idle: T - 400 } });
    await h.history.load();
    expect(await h.runs()).toEqual([]);
  });
});

describe("review 51", () => {
  it("K166 does not complete a recorded run with the end of someone else's", async () => {
    const h = await unit();
    await h.history.load();
    h.set({ ...total(100), time: { busy: T + 100, idle: T - 10 } });
    await h.event("started", T + 101);
    h.set({ ...total(150), outcome: "succeeded", time: { busy: T + 100, idle: T + 200 } });
    await h.history.sync();
    const before = await h.runs();
    h.disown();
    h.set({ ...total(150), outcome: "succeeded", time: { busy: T + 300, idle: T + 200 } });
    void h.event("started", T + 301);
    h.set({ ...total(900), outcome: "failed", time: { busy: T + 300, idle: T + 400 } });
    void h.event("failed", T + 401, { error: { type: "fremd" } });
    expect(await h.runs()).toEqual(before);
    expect(before).toMatchObject([{ outcome: "succeeded", usage: usage(50) }]);
  });

  it("W206 prefers the final usage of a subtask to an earlier one", async () => {
    const h = await unit({ kind: "member" });
    await h.history.load();
    h.set({ ...total(0), time: { busy: T + 1 } });
    await h.event("started", T + 2);
    await h.event("usage", T + 10, total(200));
    const open = h.hold();
    h.set(undefined);
    void h.history.sync();
    h.history.observe("s", MEMBER, { ...total(700), outcome: "succeeded", time: { busy: T + 1, idle: T + 40 } });
    open();
    expect(await h.runs()).toMatchObject([{ outcome: "succeeded", usage: usage(700) }]);
  });

  it("does not report the usage from the middle of a run as its total", async () => {
    const h = await unit({ kind: "member" });
    await h.history.load();
    h.set({ ...total(0), time: { busy: T + 1 } });
    await h.event("started", T + 2);
    await h.event("usage", T + 10, total(200));
    h.set(undefined);
    await h.history.sync();
    expect(await h.runs()).toMatchObject([{ outcome: "unknown", usage: null }]);
  });

  it("W208 keeps an end that has arrived although sync already sees the next run", async () => {
    const h = await unit();
    await h.history.load();
    h.set({ ...total(100), time: { busy: T + 100, idle: T - 10 } });
    await h.event("started", T + 101);
    const open = h.hold();
    void h.history.sync();
    h.set({ ...total(150), outcome: "failed", time: { busy: T + 100, idle: T + 200 } });
    void h.event("failed", T + 201, { error: { type: "provider" } });
    h.set({ ...total(150), outcome: "failed", time: { busy: T + 300, idle: T + 200 } });
    void h.event("started", T + 301);
    open();
    expect(await h.runs()).toMatchObject([
      { started: T + 300, outcome: "running" },
      { started: T + 100, ended: T + 201, outcome: "failed", error: "provider", usage: usage(50) },
    ]);
  });

  it("H116 keeps a file that was replaced by one that is too large", async () => {
    await start();
    const file = path.join(harness!.dataDir, "runs.json");
    await fs.writeFile(file, " ".repeat(20 * 1024 * 1024 + 1));
    begin("ses-lead");
    await vi.waitFor(async () => expect((await list()).error).toContain("20 MB"));
    expect((await fs.stat(file)).size).toBe(20 * 1024 * 1024 + 1);
    expect((await list()).runs).toHaveLength(1);
  });

  it("H117 leaves a file with an invalid beginning alone", async () => {
    const h = await unit({ since: -1 });
    await h.history.load();
    void h.event("started", T + 101);
    await h.history.settled();
    expect(h.written).toEqual([]);
    expect(h.history.list().error).toBeTruthy();
  });
});

describe("review 52", () => {
  it("K166 ignores the end of a refused run although its session is gone", async () => {
    const h = await unit();
    await h.history.load();
    h.set({ ...total(100), time: { busy: T + 100, idle: T - 10 } });
    await h.event("started", T + 100);
    h.set({ ...total(150), outcome: "succeeded", time: { busy: T + 100, idle: T + 200 } });
    await h.history.sync();
    const before = await h.runs();
    h.disown();
    h.set({ ...total(150), outcome: "succeeded", time: { busy: T + 300, idle: T + 200 } });
    void h.event("started", T + 300);
    h.set(undefined);
    void h.event("interrupted", T + 400, { reason: "user" });
    expect(await h.runs()).toEqual(before);
  });

  it("W209 bases a run on the end of the one before, not on what the session shows meanwhile", async () => {
    const h = await unit();
    await h.history.load();
    h.set({ ...total(140), time: { busy: T + 100, idle: T - 10 } });
    await h.event("started", T + 100);
    void h.event("usage", T + 110, total(140));
    h.set({ ...total(150), outcome: "succeeded", time: { busy: T + 100, idle: T + 200 } });
    void h.event("succeeded", T + 200);
    expect(await h.runs()).toMatchObject([{ usage: usage(50) }]);
  });

  it("W210 takes the prompt of this run, not the latest one", async () => {
    const at = Date.now();
    await start({
      agents: [{ id: LEAD, name: "Lead", directory: "/tmp", sessionID: "ses-lead", sessionDirectory: "/tmp", routine }],
      teams: [],
      automations: [{ id: "aut-1", name: "Lead", status: "active", trigger: { type: "cron", cron: "0 9 * * *" }, action: { type: "prompt", prompt: "Los", to: { session: "ses-lead" } } }],
    });
    harness!.sessions.get("ses-lead")!.messages.push(
      { type: "user", time: { created: at + 5001 }, content: [] },
      { type: "synthetic", metadata: { source: "automation" }, time: { created: at + 9001 }, content: [] } as any,
    );
    for (const time of [at + 5000, at + 9000]) {
      begin("ses-lead", time);
      end("ses-lead", "succeeded", {}, time + 100);
      await until((runs) => expect(runs[0]).toMatchObject({ outcome: "succeeded", started: time }));
    }
    expect((await list()).runs.map((run) => run.trigger)).toEqual(["routine", "chat"]);
  });

  it("does not give an open run the end of a later one that nobody saw starting", async () => {
    const h = await unit();
    await h.history.load();
    h.set({ ...total(100), time: { busy: T + 100, idle: T - 10 } });
    await h.event("started", T + 100);
    h.set(new Error("keine Antwort"));
    await h.history.sync();
    void h.event("interrupted", T + 900);
    expect(await h.runs()).toMatchObject([{ started: T + 100, outcome: "unknown", ended: null, usage: null }]);
  });

  it("H120 does not complete a stored run of someone else", async () => {
    const h = await unit({ kind: "member" });
    await h.history.load();
    h.set({ ...total(0), time: { busy: T + 1 } });
    await h.event("started", T + 1);
    h.history.observe("s", { ...MEMBER, agentId: "b" }, { ...total(700), outcome: "succeeded", time: { busy: T + 1, idle: T + 40 } });
    expect(await h.runs()).toMatchObject([{ agentId: "a", outcome: "running" }]);
  });
});

describe("review 53", () => {
  const lost = { ...total(110), outcome: "succeeded" };
  it("W211 does not take a button for the chat when the end before it was missed", async () => {
    const h = await unit();
    await h.history.load();
    h.set({ ...total(100), time: { busy: T + 100, idle: T - 10 } });
    await h.event("started", T + 100);
    // Interrupted: the end of the run and the next start are missed.
    h.history.expect("s");
    h.set({ ...lost, time: { busy: T + 300, idle: T + 200 } });
    await h.history.sync();
    expect(await h.runs()).toMatchObject([{ started: T + 300, trigger: null }, { started: T + 100, trigger: "chat" }]);
  });

  it("W211 does not take the chat for a button whose run was missed", async () => {
    const h = await unit();
    await h.history.load();
    h.history.expect("s");
    h.set({ ...lost, time: { busy: T + 100, idle: T + 200 } });
    await h.history.sync();
    h.set({ ...lost, time: { busy: T + 300, idle: T + 200 } });
    await h.event("started", T + 300);
    expect(await h.runs()).toMatchObject([{ started: T + 300, trigger: null }, { started: T + 100, trigger: null }]);
  });

  it("H122 does not count the usage of a crashed first run again", async () => {
    const h = await unit({ runs: [{ id: "r", sessionID: "s", kind: "agent", agentId: "a", teamId: null, name: "A", trigger: "chat", started: T - 500, ended: null, outcome: "running", usage: null, base: usage(0) }], processStarted: T - 100 });
    h.set({ ...total(100), time: { busy: T - 500 } });
    await h.history.load();
    h.set({ ...total(130), time: { busy: T + 100 } });
    await h.event("started", T + 100);
    h.set({ ...total(130), outcome: "succeeded", time: { busy: T + 100, idle: T + 200 } });
    void h.event("succeeded", T + 200);
    expect(await h.runs()).toMatchObject([{ usage: usage(30) }, { outcome: "interrupted", usage: usage(100) }]);
  });
});

describe("review 54", () => {
  it("W213 leaves the trigger open when button and end share a millisecond", async () => {
    const h = await unit();
    await h.history.load();
    h.set({ ...total(100), time: { busy: T - 5, idle: T - 10 } });
    void h.event("started", T - 5);
    h.history.expect("s");
    h.set({ ...total(110), outcome: "succeeded", time: { busy: T - 5, idle: T } });
    void h.event("succeeded", T);
    h.set({ ...total(110), time: { busy: T + 2, idle: T } });
    void h.event("started", T + 2);
    expect((await h.runs()).map((run) => run.trigger)).toEqual([null, "chat"]);
  });

  it("H126 forgets only the prompt that was not sent", async () => {
    const h = await unit();
    await h.history.load();
    h.history.expect("s");
    h.history.expect("s");
    h.history.unexpect("s");
    h.set({ ...total(100), time: { busy: T + 5, idle: T - 10 } });
    void h.event("started", T + 5);
    expect(await h.runs()).toMatchObject([{ trigger: "manual" }]);
  });

  it.each([[2, "chat"], [0, null]])("W212 does not count a button %s ms after the start of a run for it", async (later, trigger) => {
    const h = await unit();
    await h.history.load();
    // The button is pressed at T, the event of the run that began before arrives afterwards.
    h.history.expect("s");
    h.set({ ...total(100), time: { busy: T - later, idle: T - 10 } });
    void h.event("started", T - later);
    h.set({ ...total(110), outcome: "succeeded", time: { busy: T - later, idle: T + 200 } });
    void h.event("succeeded", T + 200);
    h.set({ ...total(110), time: { busy: T + 300, idle: T + 200 } });
    void h.event("started", T + 300);
    expect((await h.runs()).map((run) => run.trigger)).toEqual(["chat", trigger]);
  });
});

/**
 * Plays random orders of runs, usage, interruptions of the stream, slow answers and changes of ownership against a
 * simulated host. Whatever the order, the history may miss something but must never claim anything wrong.
 */
describe("any order of events", () => {
  type Truth = { busy: number; idle: number | null; outcome: string; used: RunUsage; own: boolean; trigger: string };
  const KEYS = ["cost", "input", "output", "reasoning", "cacheRead", "cacheWrite"] as const;
  const none = (): RunUsage => ({ cost: 0, input: 0, output: 0, reasoning: 0, cacheRead: 0, cacheWrite: 0 });
  const wire = (sum: RunUsage) => ({ cost: sum.cost, tokens: { input: sum.input, output: sum.output, reasoning: sum.reasoning, cache: { read: sum.cacheRead, write: sum.cacheWrite } } });
  async function play(seed: number, mode: "connected" | "interrupted" | "member") {
    let state = seed * 2654435761 >>> 0;
    const random = () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let x = Math.imul(state ^ (state >>> 15), 1 | state);
      x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
    const chance = (p: number) => random() < p;
    let clock = T;
    const tick = (max = 300) => (clock += 6 + Math.floor(random() * max));
    const used = none();
    const prompts: Array<{ created: number; type: string }> = [];
    let stored = "";
    let own = true;
    let connected = true;
    let deleted = false;
    let settling = false;
    let active: Truth | null = null;
    let last: Truth | null = null;
    const truth: Truth[] = [];
    const log: string[] = [];
    const note = (text: string) => void log.push(`${clock - T} ${text}`);
    const view = () => ({ ...wire(used), own, outcome: active ? truth.at(-2)?.outcome : last?.outcome, time: { busy: (active ?? last)?.busy, idle: active ? (truth.at(-2)?.idle ?? undefined) : last?.idle } });
    const pause = async () => {
      for (let i = Math.floor(random() * 6); i > 0; i--) await new Promise<void>((resolve) => setImmediate(resolve));
    };
    const slow = <V>(value: V): Promise<V> => pause().then(() => value);
    const owner = { kind: mode === "member" ? ("member" as const) : ("agent" as const), agentId: "a", teamId: mode === "member" ? "t" : null, name: "A" };
    const history = createRunHistory({
      read: async () => null,
      write: async (content) => {
        await pause();
        stored = content;
      },
      // The host may look at the session early or late before its answer arrives, or not answer at all.
      session: async () => {
        if (mode === "interrupted" && !settling && chance(0.05)) throw new Error("keine Antwort");
        const look = () => (deleted ? undefined : view());
        return chance(0.5) ? slow(look()) : pause().then(look);
      },
      startedByRoutine: async (_id, _owner, started) => {
        await pause();
        const prompt = prompts.find((item) => item.created >= started);
        return !prompt || prompt.type === "idle" ? null : prompt.type === "routine";
      },
      owner: () => (deleted ? null : owner),
      owns: (_owner, _id, session) => (session as { own: boolean }).own,
      isConflict: () => false,
      sessions: () => (deleted ? [] : ["s"]),
      changed: () => undefined,
      processStarted: 0,
      now: () => clock,
    });
    await history.load();
    const connecting = history.sync();
    if (chance(0.5)) await connecting;
    // Events arrive in order, but possibly only after something else has happened.
    const underway: Array<Parameters<typeof history.handle>[0]> = [];
    const deliver = () => {
      for (const event of underway.splice(0)) void history.handle(event);
    };
    const emit = (type: string, data = {}) => {
      if (!connected) return;
      underway.push({ type, created: clock, data: { sessionID: "s", ...data } });
      if (chance(0.7)) deliver();
    };
    const begin = () => {
      // Sometimes as close to the end before it as the host has been seen to be.
      const close = chance(0.3);
      if (!close) tick();
      const trigger = mode === "member" ? "delegation" : ["manual", "chat", "routine"][Math.floor(random() * 3)];
      if (trigger === "manual") {
        history.expect("s");
        clock += 1 + Math.floor(random() * 5);
      }
      if (close) clock += 2;
      active = { busy: clock, idle: null, outcome: "running", used: none(), own, trigger };
      truth.push(active);
      prompts.push({ created: clock + 1, type: trigger });
      note(`start ${trigger} own=${own} connected=${connected}`);
      emit("session.execution.started");
    };
    const finishRun = (now = false) => {
      if (!now) tick();
      const outcome = ["succeeded", "failed", "interrupted"][Math.floor(random() * 3)];
      Object.assign(active!, { idle: clock, outcome });
      prompts.push({ created: clock, type: "idle" });
      last = active;
      active = null;
      note(`end ${outcome}`);
      emit(`session.execution.${outcome}`);
    };
    const spend = () => {
      tick(20);
      for (const key of KEYS) {
        const amount = Math.floor(random() * 200);
        used[key] += amount;
        active!.used[key] += amount;
      }
      note(`usage ${used.input}`);
      emit("session.usage.updated", wire(used));
    };
    const steps = 12 + Math.floor(random() * 20);
    for (let step = 0; step < steps; step++) {
      if (active) {
        // Joins the active run and starts none of its own.
        if (mode !== "member" && chance(0.1)) {
          tick(20);
          history.expect("s");
          note("button joins");
          if (chance(0.3)) {
            finishRun(true);
            continue;
          }
        }
        if (chance(0.6)) spend();
        else finishRun();
      } else if (mode !== "member" || truth.length === 0) begin();
      if (mode !== "connected" && chance(0.2)) {
        connected = !connected;
        // What is still underway may be lost.
        if (chance(0.5)) deliver();
        underway.length = 0;
        note(`connected=${connected}`);
        if (connected) void history.sync();
      }
      if (mode === "interrupted" && !active && chance(0.1)) {
        // Only away: the host does not tell who owned a session earlier.
        own = false;
        note(`own=${own}`);
      }
      if (!own && active && chance(0.1)) {
        // Deleted while it runs: the end arrives when the session can no longer be read.
        deleted = true;
        tick();
        Object.assign(active, { idle: clock, outcome: "interrupted" });
        note("deleted");
        emit("session.execution.interrupted", { reason: "user" });
        break;
      }
      if (chance(0.5)) await pause();
    }
    if (mode === "member") {
      if (active) finishRun();
      if (chance(0.5)) await pause();
      history.observe("s", owner, view() as any);
      deleted = true;
      note("deleted");
    }
    deliver();
    await history.settled();
    const beforeSync = history.list().runs.slice().reverse();
    connected = true;
    // Without an answer a run would rightly stay open until the next connection.
    settling = true;
    void history.sync();
    await history.settled();
    const runs = history.list().runs.slice().reverse();
    const context = `seed ${seed} ${mode}\n${log.join("\n")}\n${JSON.stringify(runs, null, 1)}\n${JSON.stringify(truth)}`;
    const matched = new Set<Truth>();
    for (const run of runs) {
      const real = truth.find((item) => run.started >= item.busy && run.started <= item.busy + 3);
      expect(real, `invented: ${context}`).toBeTruthy();
      expect(matched.has(real!), `twice: ${context}`).toBe(false);
      matched.add(real!);
      expect(real!.own, `foreign: ${context}`).toBe(true);
      expect([real!.outcome, "unknown"], `outcome: ${context}`).toContain(run.outcome);
      if (run.ended !== null) expect(run.ended - real!.idle!, `end: ${context}`).toSatisfy((late: number) => late >= 0 && late <= 3);
      if (run.usage) expect(run.usage, `usage: ${context}`).toEqual(real!.used);
      expect([real!.trigger, null], `trigger: ${context}`).toContain(run.trigger);
    }
    if (stored) expect(JSON.parse(stored).runs.map(({ base: _base, ...run }: any) => run), `stored: ${context}`).toEqual(runs);
    // Without the final comparison, which would hide what was missed before.
    if (mode === "connected") expect(beforeSync, `changed by sync: ${context}`).toEqual(runs);
    if (mode === "connected") expect(runs.map((run) => run.outcome), `missing: ${context}`).toEqual(truth.map((item) => item.outcome));
    if (mode === "member") {
      expect(runs, `missing: ${context}`).toHaveLength(1);
      expect(runs[0], context).toMatchObject({ outcome: truth[0].outcome, usage: truth[0].used });
    }
    return runs.filter((run) => run.usage).length / Math.max(1, runs.length);
  }

  it.each(["connected", "interrupted", "member"] as const)("never records anything wrong (%s)", async (mode) => {
    const count = Number(process.env.RUN_HISTORY_SEEDS ?? 150);
    let known = 0;
    for (let seed = 1; seed <= count; seed++) known += await play(seed, mode);
    // The usage must not simply always be unknown either.
    expect(known / count).toBeGreaterThan({ connected: 0.2, interrupted: 0.1, member: 0.99 }[mode]);
  }, 120_000);
});

describe("helpers", () => {
  it("limits per bot and team and never drops open runs", () => {
    const run = (id: number, agentId: string, outcome = "succeeded", kind = "agent") => ({ id: String(id), kind, agentId, teamId: kind === "team" ? "t" : null, started: id, outcome }) as RunInfo;
    const runs = [run(0, "a", "running"), run(1, "a"), run(2, "a"), run(3, "b"), run(4, "a", "succeeded", "team"), run(5, "a")];
    expect(limitRuns(runs, 2, 100).map((item) => item.id)).toEqual(["0", "2", "3", "4", "5"]);
    expect(limitRuns(runs, 100, 2).map((item) => item.id)).toEqual(["0", "4", "5"]);
  });

  it("does not report a usage it cannot know", () => {
    expect(usageOf({ cost: 1 })).toBeNull();
    expect(usageBetween(null, usage(1))).toBeNull();
    expect(usageBetween(usage(10), usage(5))).toBeNull();
  });
});

it("counts a chat as active until its run is completely recorded (K199)", async () => {
  let answer = (() => {}) as (routine: boolean) => void;
  const history = createRunHistory({
    read: async () => null,
    write: async () => undefined,
    owner: () => ({ kind: "agent", agentId: LEAD, teamId: null, name: "Lead" }),
    owns: () => true,
    session: async () => ({ id: "ses-lead" }),
    sessions: () => [],
    startedByRoutine: () => new Promise<boolean>((resolve) => (answer = resolve)),
    changed: () => undefined,
    processStarted: 0,
  } as unknown as Parameters<typeof createRunHistory>[0]);
  await history.load();
  const at = Date.now();
  expect(history.isActive({ agentId: LEAD })).toBe(false);
  void history.handle({ type: "session.execution.started", created: at, data: { sessionID: "ses-lead" } } as any);
  const ended = history.handle({ type: "session.execution.succeeded", created: at + 1, data: { sessionID: "ses-lead" } } as any);
  await new Promise((resolve) => setTimeout(resolve, 10));
  // Over already, but not to be found in the list.
  expect([history.list().runs, history.isActive({ agentId: LEAD })]).toEqual([[], true]);
  answer(true);
  await ended;
  expect([history.list().runs.map((run) => run.outcome), history.isActive({ agentId: LEAD })]).toEqual([["succeeded"], false]);
});

it("counts a subtask for its member and its team, also when it is forgotten before it is recorded (K200)", async () => {
  let release = () => {};
  const gate = new Promise<void>((resolve) => (release = resolve));
  const known = new Set(["ses-team", "ses-teil"]);
  const history = createRunHistory({
    read: async () => null,
    write: async () => undefined,
    owner: (id: string) => (!known.has(id) ? null : { kind: id === "ses-team" ? "team" : "member", agentId: id === "ses-team" ? LEAD : HELPER, teamId: TEAM, name: "x" }),
    owns: () => true,
    session: async (id: string) => ({ id }),
    sessions: () => [],
    startedByRoutine: async () => (await gate, true),
    changed: () => undefined,
    processStarted: 0,
  } as unknown as Parameters<typeof createRunHistory>[0]);
  await history.load();
  const at = Date.now();
  const send = (type: string, sessionID: string) => history.handle({ type: `session.execution.${type}`, created: at, data: { sessionID } } as any);
  const who = () => [{ agentId: LEAD }, { agentId: HELPER }, { teamId: TEAM }, { agentId: "bot-fremd" }].map(history.isActive);
  void send("started", "ses-team");
  // The queue waits for the run of the team, so this one is not in the list.
  void send("started", "ses-teil");
  expect([history.list().runs, who()]).toEqual([[], [true, true, true, false]]);
  void send("succeeded", "ses-teil");
  known.delete("ses-teil");
  expect(who()).toEqual([true, true, true, false]);
  const last = send("succeeded", "ses-team");
  release();
  await last;
  expect(who()).toEqual([false, false, false, false]);
});
