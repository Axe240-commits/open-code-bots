import { promises as fs } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useI18n } from "../src/gui/i18n.js";
import { readLimit } from "../src/gui/runs.js";
import { createLimits } from "../src/limits.js";
import type { LimitsView, RunInfo } from "../src/types.js";
import { createHarness, type Harness, type HarnessOptions } from "./harness.js";
import { hostI18n } from "./i18n.js";

let harness: Harness | null = null;
afterEach(async () => {
  await harness?.cleanup();
  harness = null;
});

const BOT = "bot-eins";
const HELPER = "bot-zwei";
const TEAM = "team-eins";
const chat = (id: string, agent: string, metadata: Record<string, unknown> = { agentSidebarAgentId: agent }) => ({ id, agent, title: id, location: { directory: "/tmp" }, metadata });
const total = (input: number, cost = 0, read = 0) => ({ cost, tokens: { input, output: 0, reasoning: 0, cache: { read, write: 0 } } });

const AGENTS = [
  { id: BOT, name: "Eins", directory: "/tmp", sessionID: "ses-eins", sessionDirectory: "/tmp", previousSessions: ["ses-alt"] },
  { id: HELPER, name: "Zwei", directory: "/tmp" },
];
const withFile = (content: string) => ({ "agents.json": JSON.stringify({ version: 1, agents: AGENTS }), "limits.json": content });

async function start(options: HarnessOptions = {}) {
  harness = await createHarness({
    agents: AGENTS,
    teams: [{ id: TEAM, name: "Team", memberIDs: [BOT, HELPER], leadID: BOT, sessionID: "ses-team", sessionDirectory: "/tmp" }],
    sessions: [chat("ses-eins", BOT), chat("ses-alt", BOT), chat("ses-team", BOT, { agentSidebarTeamId: TEAM }), chat("ses-fremd", "build")],
    ...options,
  });
  await vi.waitFor(() => expect(harness!.streams.size).toBe(1));
  await new Promise((resolve) => setTimeout(resolve, 20));
}
const host = (id: string, change: Record<string, unknown>) => Object.assign(harness!.sessions.get(id)!, change);
const time = (id: string) => (harness!.sessions.get(id)!.time ?? {}) as Record<string, number>;
let clock = Date.now();
const begin = (id: string) => {
  const at = (clock += 5);
  host(id, { time: { ...time(id), busy: at } });
  harness!.emitHostEvent("session.execution.started", { sessionID: id }, at);
};
const use = (id: string, input: number, cost = 0, read = 0) => {
  host(id, total(input, cost, read));
  harness!.emitHostEvent("session.usage.updated", { sessionID: id, ...total(input, cost, read) });
};
const end = (id: string, outcome = "succeeded", data = {}) => {
  const at = (clock += 5);
  host(id, { outcome, time: { ...time(id), idle: at } });
  harness!.emitHostEvent(`session.execution.${outcome}`, { sessionID: id, ...data }, at);
};
const agent = { agentId: BOT };
const team = { teamId: TEAM };
const set = (target: object, limits: object) => harness!.rpc("setLimits", { ...target, limits, locale: "de" }) as Promise<LimitsView>;
const get = (target: object) => harness!.rpc("getLimits", target) as Promise<LimitsView>;
const used = (target: object, expected: object) => vi.waitFor(async () => expect((await get(target)).used).toMatchObject(expected));
/** Lets the events that were sent arrive. */
const settled = () => new Promise((resolve) => setTimeout(resolve, 30));
const stopped = () => [...harness!.interruptedSessions].sort();
const child = (id: string, parentID: string) => harness!.sessions.set(id, { ...harness!.sessions.get("ses-fremd")!, id, parentID, messages: [], time: { created: 1 } } as any);
const file = () => path.join(harness!.dataDir, "limits.json");

describe("limits", () => {
  it("does nothing and writes nothing without a limit", async () => {
    await start();
    begin("ses-eins");
    use("ses-eins", 10_000_000);
    await settled();
    expect(await get(agent)).toEqual({ limits: {}, used: null, error: null });
    expect(stopped()).toEqual([]);
    await expect(fs.access(file())).rejects.toThrow();
  });

  it("stops a run at its token limit and names the reason", async () => {
    await start();
    host("ses-eins", { ...total(5000), time: { busy: 1, idle: 2 } });
    await set(agent, { runTokens: 1000 });
    begin("ses-eins");
    // Read again from the cache, so it does not count.
    use("ses-eins", 5999, 0, 500_000);
    await used(agent, { tokens: 999, cost: 0, runs: 1 });
    expect(stopped()).toEqual([]);
    use("ses-eins", 6000);
    use("ses-eins", 6000, 0, 500_000);
    await vi.waitFor(() => expect(stopped()).toEqual(["ses-eins"]));
    end("ses-eins", "interrupted", { reason: "user" });
    await vi.waitFor(async () => expect(((await harness!.rpc("listRuns")) as { runs: RunInfo[] }).runs[0]).toMatchObject({ outcome: "interrupted", reason: "limit-runTokens" }));
    // The next run starts from zero.
    begin("ses-eins");
    use("ses-eins", 6500, 0, 500_000);
    await used(agent, { tokens: 1500, runs: 2 });
    end("ses-eins", "interrupted", { reason: "user" });
    await vi.waitFor(async () => expect(((await harness!.rpc("listRuns")) as { runs: RunInfo[] }).runs[0]).toMatchObject({ outcome: "interrupted", reason: "user" }));
    expect(stopped()).toEqual(["ses-eins"]);
  });

  it("counts subagents for the bot and stops them as well, but no other chats", async () => {
    await start();
    await set(agent, { runCost: 1 });
    child("ses-kind", "ses-eins");
    child("ses-enkel", "ses-kind");
    for (const id of ["ses-eins", "ses-kind", "ses-enkel", "ses-fremd"]) begin(id);
    use("ses-fremd", 10, 50);
    use("ses-eins", 10, 0.4);
    use("ses-enkel", 10, 0.5);
    await used(agent, { tokens: 20, cost: 0.9, runs: 1 });
    use("ses-kind", 10, 0.1);
    await vi.waitFor(() => expect(stopped()).toEqual(["ses-eins", "ses-enkel", "ses-kind"]));
  });

  it("goes on counting while a subagent works in the background", async () => {
    await start();
    await set(agent, { runTokens: 100 });
    child("ses-kind", "ses-eins");
    begin("ses-eins");
    begin("ses-kind");
    use("ses-eins", 60);
    await used(agent, { tokens: 60, runs: 1 });
    end("ses-eins");
    use("ses-kind", 30);
    await used(agent, { tokens: 90 });
    // The chat goes on while the subagent is still at work.
    begin("ses-eins");
    use("ses-eins", 69);
    await used(agent, { tokens: 99, runs: 2 });
    expect(stopped()).toEqual([]);
    use("ses-kind", 31);
    await vi.waitFor(() => expect(stopped()).toEqual(["ses-eins", "ses-kind"]));
    end("ses-eins", "interrupted");
    end("ses-kind", "interrupted");
    begin("ses-eins");
    use("ses-eins", 168);
    await used(agent, { tokens: 199, runs: 3 });
    expect(stopped()).toHaveLength(2);
  });

  it("counts the lead and the members of a team together", async () => {
    await start();
    await set(team, { runTokens: 100 });
    // The bot's own limit does not apply to its work for the team.
    await set(agent, { runTokens: 1 });
    let member = "";
    harness!.setWaitHandler(async (session: any) => {
      member = session.id;
      begin(member);
      use(member, 60);
      await vi.waitFor(() => expect(stopped()).toEqual([member, "ses-team"].sort()));
    });
    begin("ses-team");
    use("ses-team", 40);
    await used(team, { tokens: 40 });
    await harness!.tool("team_delegate", { member: "Zwei", task: "Teil" }, { sessionID: "ses-team", agent: BOT });
    expect(member).not.toBe("");
    await used(team, { tokens: 100, cost: 0, runs: 1 });
    await used(agent, { tokens: 0, runs: 0 });
  });

  it("starts no run when the day is used up, and stops those that start by themselves", async () => {
    await start();
    await set(agent, { dayRuns: 1 });
    begin("ses-eins");
    use("ses-eins", 10);
    await used(agent, { tokens: 10, runs: 1 });
    // The prompt joins the active run.
    await harness!.rpc("run", { id: BOT });
    // A routine or a message in another chat: only the run that is too many is stopped.
    begin("ses-alt");
    await vi.waitFor(() => expect(stopped()).toEqual(["ses-alt"]));
    end("ses-alt", "interrupted");
    end("ses-eins");
    await settled();
    const before = harness!.sessions.get("ses-eins")!.messages.length;
    await expect(harness!.rpc("run", { id: BOT, locale: "de" })).rejects.toThrow("Die Zahl der Läufe für heute ist erreicht");
    expect(harness!.sessions.get("ses-eins")!.messages).toHaveLength(before);
    await set(agent, { dayTokens: 10 });
    await expect(harness!.rpc("run", { id: BOT, locale: "de" })).rejects.toThrow("Das Token-Limit für heute ist erreicht");
    await set(agent, {});
    await harness!.rpc("run", { id: BOT });
  });

  it("refuses a team run as well", async () => {
    await start();
    await set(team, { dayRuns: 1 });
    begin("ses-team");
    end("ses-team");
    await settled();
    await expect(harness!.rpc("runTeam", { id: TEAM, locale: "de" })).rejects.toThrow("Die Zahl der Läufe für heute ist erreicht");
  });

  it("applies to a run that is already going on, and keeps the count over a restart", async () => {
    await start();
    host("ses-eins", { ...total(500), time: { busy: Date.now() - 1000, idle: 1 } });
    await set(agent, { runTokens: 100 });
    use("ses-eins", 560);
    await used(agent, { tokens: 60, cost: 0, runs: 1 });
    const content = await fs.readFile(file(), "utf8");
    const session = harness!.sessions.get("ses-eins")!;
    await harness!.cleanup();
    await start({ files: withFile(content), sessions: [{ ...session, ...total(600) } as any, chat("ses-alt", BOT), chat("ses-team", BOT, { agentSidebarTeamId: TEAM })] });
    // 40 more were used while nobody was watching.
    await vi.waitFor(() => expect(stopped()).toEqual(["ses-eins"]));
    await used(agent, { tokens: 100, cost: 0, runs: 1 });
  });

  it("starts nothing when the file cannot be read, and leaves it alone", async () => {
    const content = '{"version":1,"limits":{"agent:bot-eins":{"dayRuns":-1}},"day":"","used":{},"sessions":{},"runs":{}}';
    await start({ files: withFile(content) });
    await expect(harness!.rpc("run", { id: BOT, locale: "de" })).rejects.toThrow("Die Limits sind nicht lesbar, deshalb wurde kein Lauf gestartet");
    await expect(set(agent, { dayRuns: 5 })).rejects.toThrow("nicht lesbar");
    expect((await get(agent)).error).toBeTruthy();
    expect(await fs.readFile(file(), "utf8")).toBe(content);
  });

  it("only accepts positive numbers for known limits of existing bots and teams", async () => {
    await start();
    for (const limits of [{ dayRuns: 0 }, { dayRuns: 1.5 }, { runCost: -1 }, { runTokens: "5" }, { other: 1 }, null]) await expect(set(agent, limits as any)).rejects.toThrow("positive Zahlen");
    await expect(set({ agentId: "weg" }, { dayRuns: 1 })).rejects.toThrow("nicht gefunden");
    expect((await set(agent, { runCost: 0.5, dayRuns: null })).limits).toEqual({ runCost: 0.5 });
  });
});

describe("the watchdog", () => {
  const A = "agent:a";
  const make = (sessions: Record<string, any>, extra: object = {}) => {
    const interrupted: string[] = [];
    const written: any[] = [];
    const state = { now: new Date(2026, 0, 1, 23, 59).getTime(), owner: "a" };
    const limits = createLimits({
      read: async () => null,
      write: async (content) => void written.push(JSON.parse(content)),
      session: async (id) => sessions[id],
      owner: (id) => (id === "s" ? { kind: "agent", agentId: state.owner, teamId: null, name: "A" } : null),
      owns: () => true,
      sessions: () => ["s"],
      children: async () => [],
      teamSession: () => null,
      interrupt: async (id) => void interrupted.push(id),
      exists: () => true,
      changed: () => undefined,
      processStarted: 0,
      now: () => state.now,
      patience: 20,
      retry: 10,
      ...extra,
    });
    const send = (type: string, created?: number, data: object = {}) => limits.handle({ type: `session.${type}`, ...(created === undefined ? {} : { created }), data: { sessionID: "s", ...data } });
    const use = (input: number, created?: number) => send("usage.updated", created, total(input));
    const wait = () => new Promise((resolve) => setTimeout(resolve, 40));
    return { limits, interrupted, written, state, send, use, wait };
  };

  it("begins a new count at midnight, but not a new run", async () => {
    const { limits, interrupted, state, use, wait } = make({ s: { ...total(0), time: { busy: 5 } } });
    await limits.load();
    await limits.set(A, { runTokens: 100, dayTokens: 80 });
    await use(70);
    const before = state.now;
    state.now += 120_000;
    await use(90);
    // Still from the day before, so it does not belong to today (H141).
    await use(95, before);
    await use(99);
    expect((await limits.get(A)).used).toEqual({ tokens: 24, cost: 0, runs: 0 });
    await wait();
    expect(interrupted).toEqual([]);
    await use(100);
    await vi.waitFor(() => expect(interrupted.length).toBeGreaterThan(0));
    await limits.close();
  });

  it("keeps the count of the day when the clock is set back", async () => {
    const { limits, state, use } = make({ s: { ...total(0), time: { busy: 5 } } });
    await limits.load();
    await limits.set(A, { dayTokens: 100 });
    state.now -= 86_400_000;
    await use(100);
    expect((await limits.get(A)).used).toMatchObject({ tokens: 100 });
    await expect(limits.allow(A, "anderer")).rejects.toThrow("Token-Limit");
    await limits.close();
  });

  it("tries again until the run has ended", async () => {
    let tries = 0;
    const { limits, send, use, wait } = make(
      { s: { ...total(0), time: { busy: 5 } } },
      {
        interrupt: async () => {
          tries++;
          throw new Error("besetzt");
        },
      },
    );
    await limits.load();
    await limits.set(A, { runTokens: 10 });
    await use(10);
    await vi.waitFor(() => expect(tries).toBeGreaterThan(2));
    expect((await limits.get(A)).error).toContain("besetzt");
    await send("execution.interrupted");
    const after = tries;
    await wait();
    expect(tries).toBe(after);
    await limits.close();
  });

  it("does not blame a run for earlier usage when the host does not answer at its start, and stops nothing unconfirmed", async () => {
    let answers = false;
    const { limits, interrupted, send, use, wait } = make({}, { session: () => (answers ? Promise.resolve({ ...total(5100), time: { busy: 5 } }) : new Promise(() => undefined)) });
    await limits.load();
    await limits.set(A, { runTokens: 100 });
    await send("execution.started", 5);
    await use(5000);
    await use(5099);
    expect((await limits.get(A)).used).toMatchObject({ tokens: 99 });
    await use(5100);
    await wait();
    expect(interrupted).toEqual([]);
    answers = true;
    await vi.waitFor(() => expect(interrupted.length).toBeGreaterThan(0));
    await limits.close();
  });

  it("does not stop a chat that belongs to someone else by now (K177)", async () => {
    const { limits, interrupted, state, use, wait } = make({ s: { ...total(0), time: { busy: 5 } } });
    await limits.load();
    await limits.set(A, { runTokens: 10 });
    state.owner = "b";
    await use(10);
    await wait();
    expect(interrupted).toEqual([]);
    await limits.close();
  });

  it("does not charge a bot for a chat that belongs to someone else, so its other chats go on (K177)", async () => {
    const owners: Record<string, string> = { s: "a", t: "a" };
    const session = { ...total(0), time: { busy: 5 } };
    const { limits, interrupted, use, wait } = make({ s: session, t: session }, { sessions: () => ["s", "t"], owner: (id: string) => ({ kind: "agent", agentId: owners[id], teamId: null, name: "" }) });
    await limits.load();
    await limits.set(A, { dayTokens: 10 });
    owners.s = "b";
    await use(10);
    await wait();
    expect(interrupted).toEqual([]);
    expect((await limits.get(A)).used).toMatchObject({ tokens: 0 });
    await limits.close();
  });

  it("charges nothing for a subagent that belongs to another chat by now (K177)", async () => {
    const sessions: Record<string, any> = { s: { ...total(0), time: { busy: 5 } }, k: { ...total(0), parentID: "s", time: { busy: 6 } }, fremd: { ...total(0), time: { busy: 4 } } };
    const { limits, interrupted, wait } = make(sessions, { children: async (id: string) => (id === "s" ? [{ id: "k", time: { busy: 6 } }] : []) });
    await limits.load();
    await limits.set(A, { runTokens: 10 });
    sessions.k = { ...sessions.k, parentID: "fremd" };
    // The bot itself is still at work and would be stopped as well.
    await limits.handle({ type: "session.usage.updated", data: { sessionID: "k", ...total(10) } });
    await wait();
    expect(interrupted).toEqual([]);
    expect((await limits.get(A)).used).toMatchObject({ tokens: 0 });
    await limits.close();
  });

  it("counts what the next run has used while the connection was gone (W228)", async () => {
    const sessions: Record<string, any> = { s: { ...total(0), time: {} } };
    const { limits, interrupted, state, send } = make(sessions);
    state.now = 1_000;
    await limits.load();
    await limits.set(A, { runTokens: 150 });
    sessions.s = { ...total(0), time: { busy: 100 } };
    await send("execution.started", 100);
    sessions.s = { ...total(100), time: { busy: 100, idle: 200 } };
    await send("execution.succeeded", 200);
    sessions.s = { ...total(250), time: { busy: 300, idle: 200 } };
    await limits.sync();
    expect((await limits.get(A)).used).toMatchObject({ tokens: 250, runs: 2 });
    await vi.waitFor(() => expect(interrupted.length).toBeGreaterThan(0));
    await limits.close();
  });

  it("does not take the usage of the next run for the end of the one before (W228)", async () => {
    const sessions: Record<string, any> = { s: { ...total(0), time: {} } };
    const { limits, interrupted, state, send, use } = make(sessions);
    state.now = 1_000;
    await limits.load();
    await limits.set(A, { runTokens: 150 });
    sessions.s = { ...total(0), time: { busy: 100 } };
    await send("execution.started", 100);
    await use(100, 190);
    // Asked because of the end of run A, the host already shows run B.
    sessions.s = { ...total(250), time: { busy: 300, idle: 200 } };
    await send("execution.succeeded", 200);
    expect((await limits.get(A)).used).toMatchObject({ tokens: 100, runs: 1 });
    await limits.sync();
    expect((await limits.get(A)).used).toMatchObject({ tokens: 250, runs: 2 });
    await vi.waitFor(() => expect(interrupted.length).toBeGreaterThan(0));
    await limits.close();
  });

  it.each(["events first", "sync first"])("keeps the shared count of a subagent that works across two runs (W233), %s", async (order) => {
    const child = { id: "k", parentID: "s", time: { busy: 110 } };
    const sessions: Record<string, any> = { s: { ...total(0), time: {} }, k: { ...total(0), ...child } };
    const { limits, interrupted, state, send, use, wait } = make(sessions, { children: async (id: string) => (id === "s" ? [child] : []) });
    const useChild = (input: number) => limits.handle({ type: "session.usage.updated", data: { sessionID: "k", ...total(input) } });
    state.now = 1_000;
    await limits.load();
    await limits.set(A, { runTokens: 100 });
    sessions.s = { ...total(0), time: { busy: 100 } };
    await send("execution.started", 100);
    await limits.handle({ type: "session.execution.started", created: 110, data: { sessionID: "k" } });
    // Run A has used 60, run B 10, and the subagent goes on all the time.
    sessions.s = { ...total(70), time: { busy: 300, idle: 200 } };
    const events = async () => {
      await use(60, 190);
      await send("execution.succeeded", 200);
      await send("execution.started", 300);
    };
    if (order === "events first") await events();
    await limits.sync();
    if (order === "sync first") await events();
    await useChild(29);
    await wait();
    expect(interrupted).toEqual([]);
    await useChild(30);
    await vi.waitFor(() => expect([...new Set(interrupted)].sort()).toEqual(["k", "s"]));
    expect((await limits.get(A)).used).toMatchObject({ tokens: 100, runs: 2 });
    await limits.close();
  });

  it.each([
    [310, true],
    [290, false],
  ])("shares the count if the subagent was still at work when the next run began (W233), until %i", async (ended, shared) => {
    const child = { id: "k", parentID: "s", time: { busy: 110 } as any };
    const sessions: Record<string, any> = { s: { ...total(0), time: {} }, k: { ...total(0), ...child } };
    const { limits, interrupted, state, send, use, wait } = make(sessions, { children: async (id: string) => (id === "s" ? [child] : []) });
    state.now = 1_000;
    await limits.load();
    await limits.set(A, { runTokens: 100 });
    sessions.s = { ...total(0), time: { busy: 100 } };
    await send("execution.started", 100);
    await limits.handle({ type: "session.execution.started", created: 110, data: { sessionID: "k" } });
    await use(60, 190);
    sessions.s = { ...total(60), time: { busy: 100, idle: 200 } };
    await send("execution.succeeded", 200);
    // While the connection was gone, run B has begun and the subagent has finished.
    sessions.s = { ...total(70), time: { busy: 300, idle: 200 } };
    sessions.k = { ...total(30), ...child, time: { busy: 110, idle: ended } };
    await limits.sync();
    await wait();
    expect(interrupted.length > 0).toBe(shared);
    expect((await limits.get(A)).used).toMatchObject({ tokens: 100, runs: 2 });
    await limits.close();
  });

  it("does not share the count with a subagent that has finished or was started by the next run", async () => {
    const children = [{ id: "k", parentID: "s", time: { busy: 110 } as any }];
    const sessions: Record<string, any> = { s: { ...total(0), time: {} }, k: { ...total(0), ...children[0] } };
    const { limits, interrupted, state, send, use, wait } = make(sessions, { children: async (id: string) => (id === "s" ? children : []) });
    state.now = 1_000;
    await limits.load();
    await limits.set(A, { runTokens: 100 });
    sessions.s = { ...total(0), time: { busy: 100 } };
    await send("execution.started", 100);
    await limits.handle({ type: "session.execution.started", created: 110, data: { sessionID: "k" } });
    await use(80, 150);
    sessions.k = { ...total(10), ...children[0], time: { busy: 110, idle: 180 } };
    children.push({ id: "neu", parentID: "s", time: { busy: 310 } });
    sessions.neu = { ...total(50), ...children[1] };
    sessions.s = { ...total(120), time: { busy: 300, idle: 200 } };
    await limits.sync();
    await use(125, 320);
    await wait();
    // Run B: 45 of its own and 50 of its subagent.
    expect(interrupted).toEqual([]);
    await use(130, 330);
    await vi.waitFor(() => expect([...new Set(interrupted)].sort()).toEqual(["neu", "s"]));
    await limits.close();
  });

  it("does not blame the next run for runs that nobody has seen", async () => {
    const sessions: Record<string, any> = { s: { ...total(100), time: { busy: 100, idle: 200 } } };
    const { limits, interrupted, state, wait } = make(sessions);
    state.now = 1_000;
    await limits.load();
    await limits.set(A, { runTokens: 150 });
    sessions.s = { ...total(900), time: { busy: 700, idle: 600 } };
    await limits.sync();
    await wait();
    expect(interrupted).toEqual([]);
    await limits.close();
  });

  it("stops a subagent at the limit while the share of the chat itself is still open (W233)", async () => {
    const sessions: Record<string, any> = { s: { ...total(0), time: { busy: 100, idle: 50 } }, k: { ...total(0), parentID: "s", time: { busy: 310 } } };
    const { limits, interrupted, state, wait } = make(sessions);
    state.now = 1_000;
    await limits.load();
    await limits.set(A, { runTokens: 90 });
    sessions.s = { ...total(95), time: { busy: 300, idle: 200 } };
    await limits.sync();
    const use = (input: number) => limits.handle({ type: "session.usage.updated", data: { sessionID: "k", ...total(input) } });
    await use(89);
    await wait();
    expect(interrupted).toEqual([]);
    await use(90);
    await vi.waitFor(() => expect([...new Set(interrupted)].sort()).toEqual(["k", "s"]));
    await limits.close();
  });

  it("counts no run twice when removing a limit could not be saved (H145)", async () => {
    let fails = false;
    const session: any = { ...total(0), time: {} };
    const { limits, send, state } = make({ s: session }, { write: async () => { if (fails) throw new Error("voll"); } });
    await limits.load();
    await limits.set(A, { dayRuns: 5 });
    const at = state.now;
    session.time = { busy: at, idle: at + 10 };
    await send("execution.started", at);
    await send("execution.succeeded", at + 10);
    const before = (await limits.get(A)).used;
    expect(before).toMatchObject({ runs: 1 });
    fails = true;
    await expect(limits.set(A, {})).rejects.toThrow("voll");
    await send("execution.started", at);
    expect((await limits.get(A)).used).toEqual(before);
    await limits.close();
  });

  it("watches a run again when its limit was removed for a while (W232)", async () => {
    const { limits, interrupted, use } = make({ s: { ...total(0), time: { busy: 5 } } });
    await limits.load();
    await limits.set(A, { runTokens: 10 });
    await limits.set(A, {});
    await use(100);
    await limits.set(A, { runTokens: 10 });
    await use(110);
    await vi.waitFor(() => expect(interrupted.length).toBeGreaterThan(0));
    await limits.close();
  });

  it.each([
    [60, false],
    [95, true],
  ])("counts for the next run only what it has used itself (W228), %i", async (used, stops) => {
    const sessions: Record<string, any> = { s: { ...total(0), time: { busy: 100, idle: 50 } } };
    const { limits, interrupted, state, send, use, wait } = make(sessions);
    state.now = 1_000;
    await limits.load();
    await limits.set(A, { runTokens: 90 });
    await use(10, 110);
    // Run A has used 80 in the end, run B the rest. Of that only the sum is known at first.
    sessions.s = { ...total(80 + used), time: { busy: 300, idle: 200 } };
    await limits.sync();
    await wait();
    expect(interrupted).toEqual([]);
    await use(80, 190);
    await send("execution.succeeded", 200);
    await send("execution.started", 300);
    await wait();
    expect(interrupted.length > 0).toBe(stops);
    expect((await limits.get(A)).used).toMatchObject({ tokens: 80 + used });
    await limits.close();
  });

  it("counts a subtask once when it is cleaned up before its end has arrived (W230)", async () => {
    const member = { kind: "member" as const, agentId: "m", teamId: "t", name: "" };
    let owner: typeof member | null = member;
    const session: any = { ...total(0), time: { busy: 5 } };
    const { limits, send, state } = make({ s: session }, { owner: () => owner, sessions: () => [] });
    await limits.load();
    await limits.set("team:t", { dayTokens: 1_000 });
    await send("execution.started", 5);
    await send("usage.updated", undefined, total(120));
    Object.assign(session, total(120), { time: { busy: 5, idle: state.now } });
    const ended = send("execution.interrupted");
    limits.observe("s", member, session);
    owner = null;
    limits.gone("s");
    await ended;
    expect((await limits.get("team:t")).used).toMatchObject({ tokens: 120 });
    await limits.close();
  });

  it("goes on watching a subtask whose deletion has failed (W230)", async () => {
    const owner = { kind: "member" as const, agentId: "m", teamId: "t", name: "" };
    const session = { ...total(5), time: { busy: 5 } };
    const { limits, interrupted, send } = make({ s: session }, { owner: () => owner, sessions: () => [] });
    await limits.load();
    await limits.set("team:t", { dayTokens: 10 });
    limits.observe("s", owner, session);
    await send("usage.updated", undefined, total(10));
    await vi.waitFor(() => expect(interrupted.length).toBeGreaterThan(0));
    limits.gone("s");
    await send("usage.updated", undefined, total(50));
    expect((await limits.get("team:t")).used).toMatchObject({ tokens: 10 });
    await limits.close();
  });

  it("does not replace limits that are not loaded yet (K178)", async () => {
    let load: (raw: unknown) => void = () => undefined;
    const { limits, written } = make({}, { read: () => new Promise((resolve) => (load = resolve)) });
    const saved = limits.set(A, { runTokens: 10 });
    const loading = limits.load();
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(written).toEqual([]);
    load({ version: 1, limits: { "agent:b": { dayRuns: 3 } }, day: "2026-01-01", used: {}, sessions: {}, runs: {} });
    await Promise.all([loading, saved]);
    expect(written.at(-1).limits).toEqual({ "agent:b": { dayRuns: 3 }, [A]: { runTokens: 10 } });
    await limits.close();
  });

  it("counts every run once although sync already sees the next one (W228)", async () => {
    const session = { s: { ...total(0), time: { busy: 100, idle: 50 } as any } };
    const { limits, state, send } = make(session);
    state.now = 1_000;
    await limits.load();
    session.s = { ...total(0), time: { busy: 50, idle: 60 } };
    await limits.set(A, { dayRuns: 9, runTokens: 1_000 });
    session.s = { ...total(10), time: { busy: 100, idle: 60 } };
    await send("execution.started", 100);
    session.s = { ...total(30), time: { busy: 300, idle: 200 } };
    await limits.sync();
    // The events of what sync has already seen arrive only now.
    await send("execution.succeeded", 200);
    await send("execution.started", 300);
    expect((await limits.get(A)).used).toMatchObject({ runs: 2, tokens: 30 });
    // A run that nobody else has seen still counts, although a later one is known.
    await send("execution.started", 250);
    await send("execution.started", 250);
    expect((await limits.get(A)).used).toMatchObject({ runs: 3 });
    await limits.close();
  });

  it("does not stop the run after the one that has reached the limit (W231)", async () => {
    let reads = 0;
    const session: any = { ...total(0), time: { busy: 100 } };
    let release = () => {};
    let hold = false;
    let before = 0;
    const { limits, interrupted, use, wait } = make({}, {
      patience: 1_000,
      session: async () => {
        reads++;
        // The first one belongs to the event, the second one to the interruption.
        if (hold && reads === before + 2) await new Promise<void>((resolve) => (release = resolve));
        return structuredClone(session);
      },
    });
    await limits.load();
    await limits.set(A, { runTokens: 10 });
    hold = true;
    before = reads;
    await use(10);
    expect(reads).toBe(before + 2);
    session.time = { idle: 200, busy: 300 };
    hold = false;
    release();
    await wait();
    expect(interrupted).toEqual([]);
    await limits.close();
  });

  it("gives the reason only to the run that was stopped (W231)", async () => {
    const { limits, interrupted, use } = make({ s: { ...total(0), time: { busy: 100 } } }, { retry: 60_000 });
    await limits.load();
    await limits.set(A, { runTokens: 10 });
    await use(10);
    await vi.waitFor(() => expect(interrupted).toEqual(["s"]));
    const event = (type: string, created: number) => limits.explain({ type: `session.execution.${type}`, created, data: { sessionID: "s", reason: "user" } }).data.reason;
    expect(event("interrupted", 90)).toBe("user");
    expect(event("started", 300)).toBe("user");
    expect(event("interrupted", 400)).toBe("user");
    await limits.close();
  });
});

describe("limits and what the host confirms", () => {
  it("drops stored chats that belong to nobody or someone else (K177)", async () => {
    const zero = { cost: 0, input: 0, output: 0, reasoning: 0, cacheRead: 0, cacheWrite: 0 };
    const busy = Date.now();
    const entry = (key: string) => ({ key, root: "ses-eins", active: true, began: busy, total: zero });
    const now = new Date();
    const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, "0")).join("-");
    const content = JSON.stringify({ version: 1, limits: { "agent:bot-eins": { dayTokens: 1 } }, day, used: { "agent:bot-eins": { tokens: 5, cost: 0, runs: 1 } }, sessions: { "ses-fremd": entry("agent:bot-eins"), "ses-team": entry("agent:bot-eins") }, runs: {} });
    const running = { ...total(900), time: { created: 1, busy } };
    await start({ files: withFile(content), sessions: [chat("ses-eins", BOT), chat("ses-alt", BOT), { ...chat("ses-team", BOT, { agentSidebarTeamId: TEAM }), ...running }, { ...chat("ses-fremd", "build"), ...running }] as any });
    await settled();
    expect(stopped()).toEqual([]);
    expect((await get(agent)).used).toMatchObject({ tokens: 5 });
    expect(Object.keys(JSON.parse(await fs.readFile(file(), "utf8")).sessions)).not.toContain("ses-fremd");
  });

  it("finds a subagent that still works although its bot has finished (W229)", async () => {
    await start();
    child("ses-kind", "ses-eins");
    const at = Date.now();
    host("ses-eins", { ...total(500), time: { busy: at, idle: at + 1 } });
    host("ses-kind", { ...total(0), time: { busy: at } });
    await set(agent, { runTokens: 50 });
    use("ses-kind", 50);
    await vi.waitFor(() => expect(stopped()).toEqual(["ses-kind"]));
  });

  it("counts a subtask once, even if its events are late or missing (W230)", async () => {
    await start();
    await set(team, { dayTokens: 1000 });
    let member = "";
    harness!.setWaitHandler(async (session: any) => {
      member = session.id;
      host(member, { ...total(60), time: { busy: Date.now(), idle: Date.now() + 1 } });
    });
    await harness!.tool("team_delegate", { member: "Zwei", task: "Teil" }, { sessionID: "ses-team", agent: BOT });
    await used(team, { tokens: 60 });
    expect(harness!.sessions.has(member)).toBe(false);
    harness!.emitHostEvent("session.execution.started", { sessionID: member }, Date.now());
    harness!.emitHostEvent("session.usage.updated", { sessionID: member, ...total(60) });
    // With events: neither the end nor the deletion counts it again.
    harness!.setWaitHandler(async (session: any) => {
      begin(session.id);
      use(session.id, 40);
      end(session.id);
      await used(team, { tokens: 100 });
    });
    await harness!.tool("team_delegate", { member: "Zwei", task: "Teil" }, { sessionID: "ses-team", agent: BOT });
    await settled();
    expect((await get(team)).used).toMatchObject({ tokens: 100 });
  });
});

it("reads limits as people write them, and nothing ambiguous", () => {
  useI18n(hostI18n("de"));
  expect(["200000", "200.000", "1,000,000", "1 000 000", " "].map((text) => readLimit("runTokens", text))).toEqual([200000, 200000, 1000000, 1000000, null]);
  expect(["2", "2,5", "2.50", ""].map((text) => readLimit("runCost", text))).toEqual([2, 2.5, 2.5, null]);
  for (const text of ["1.5", "1.000,000", "0", "-5", "5k"]) expect(() => readLimit("dayTokens", text)).toThrow();
  for (const text of ["1.000", "1,000.50", "0", "x"]) expect(() => readLimit("dayCost", text)).toThrow();
});
