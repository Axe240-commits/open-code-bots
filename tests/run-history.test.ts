import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createRunHistory, followRuns, limitRuns, usageBetween, usageOf } from "../src/run-history.js";
import type { RunInfo } from "../src/types.js";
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
    sessions: [chat("ses-lead", LEAD), chat("ses-alt", LEAD), chat("ses-team", LEAD), chat("ses-fremd", "build")],
    ...options,
  });
  await vi.waitFor(() => expect(harness!.streams.size).toBe(1));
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

describe("recording runs", () => {
  it("records start, end, outcome and only the usage of this run", async () => {
    await start();
    const at = Date.now();
    host("ses-lead", { ...total(1000, 0.3), outcome: "failed", time: { busy: at - 9000, idle: at - 8000 } });
    begin("ses-lead", at);
    await until((runs) => expect(runs).toMatchObject([{ kind: "agent", agentId: LEAD, teamId: null, name: "Lead", trigger: "chat", started: at, ended: null, outcome: "running", usage: null }]));
    host("ses-lead", total(1500, 0.42));
    end("ses-lead", "succeeded", {}, at + 50);
    await until((runs) => expect(runs).toMatchObject([{ started: at, ended: at + 50, outcome: "succeeded", usage: usage(500, 0.12) }]));
    const file = await stored();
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
    end("ses-lead", "failed", { error: { type: "provider", message: `kaputt ${"x".repeat(600)}`, response: { body: "intern" } } });
    await until((runs) => expect(runs[0]).toMatchObject({ outcome: "failed", usage: usage(0) }));
    expect((await list()).runs[0].error).toHaveLength(500);
    expect(JSON.stringify(await stored())).not.toContain("intern");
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
      if (message) harness!.sessions.get("ses-lead")!.messages.push(message as any);
      else await harness!.rpc("run", { id: LEAD });
      begin("ses-lead", at + index * 5000);
      end("ses-lead", "succeeded", {}, at + index * 5000 + 10);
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
    await withRuns(JSON.stringify({ version: 1, neu: 1, runs: [run({ outcome: "succeeded", ended: 5, started: 1, neu: { a: 1 } })] }), {});
    begin("ses-lead");
    await until((runs) => expect(runs).toHaveLength(2));
    expect(await stored()).toMatchObject({ neu: 1, runs: [{ id: "r1", neu: { a: 1 } }, { outcome: "running" }] });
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
