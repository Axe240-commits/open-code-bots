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
  const at = ++clock;
  host(id, { time: { ...time(id), busy: at } });
  harness!.emitHostEvent("session.execution.started", { sessionID: id }, at);
};
const use = (id: string, input: number, cost = 0, read = 0) => {
  host(id, total(input, cost, read));
  harness!.emitHostEvent("session.usage.updated", { sessionID: id, ...total(input, cost, read) });
};
const end = (id: string, outcome = "succeeded", data = {}) => {
  const at = ++clock;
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
  const make = (sessions: Record<string, any>, extra: object = {}) => {
    const interrupted: string[] = [];
    const state = { now: new Date(2026, 0, 1, 23, 59).getTime() };
    const limits = createLimits({
      read: async () => null,
      write: async () => undefined,
      session: async (id) => sessions[id],
      owner: (id) => (id === "s" ? { kind: "agent", agentId: "a", teamId: null, name: "A" } : null),
      owns: () => true,
      sessions: () => ["s"],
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
    return { limits, interrupted, state };
  };

  it("begins a new count at midnight, but not a new run", async () => {
    const { limits, interrupted, state } = make({ s: { ...total(0), time: { busy: 5 } } });
    await limits.set("agent:a", { runTokens: 100, dayTokens: 80 });
    await limits.handle({ type: "session.usage.updated", data: { sessionID: "s", ...total(70) } });
    state.now += 120_000;
    await limits.handle({ type: "session.usage.updated", data: { sessionID: "s", ...total(99) } });
    expect((await limits.get("agent:a")).used).toEqual({ tokens: 29, cost: 0, runs: 0 });
    expect(interrupted).toEqual([]);
    await limits.handle({ type: "session.usage.updated", data: { sessionID: "s", ...total(100) } });
    expect(interrupted).toEqual(["s"]);
    await limits.close();
  });

  it("tries again until the run has ended", async () => {
    let tries = 0;
    const { limits } = make(
      { s: { ...total(0), time: { busy: 5 } } },
      {
        interrupt: async () => {
          tries++;
          throw new Error("besetzt");
        },
      },
    );
    await limits.set("agent:a", { runTokens: 10 });
    await limits.handle({ type: "session.usage.updated", data: { sessionID: "s", ...total(10) } });
    await vi.waitFor(() => expect(tries).toBeGreaterThan(2));
    expect((await limits.get("agent:a")).error).toContain("besetzt");
    await limits.handle({ type: "session.execution.interrupted", data: { sessionID: "s" } });
    const after = tries;
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(tries).toBe(after);
    await limits.close();
  });

  it("does not blame a run for earlier usage when the host does not answer at its start", async () => {
    const { limits, interrupted } = make({}, { session: () => new Promise(() => undefined) });
    await limits.set("agent:a", { runTokens: 100 });
    await limits.handle({ type: "session.execution.started", created: 5, data: { sessionID: "s" } });
    await limits.handle({ type: "session.usage.updated", data: { sessionID: "s", ...total(5000) } });
    await limits.handle({ type: "session.usage.updated", data: { sessionID: "s", ...total(5099) } });
    expect(interrupted).toEqual([]);
    await limits.handle({ type: "session.usage.updated", data: { sessionID: "s", ...total(5100) } });
    expect(interrupted).toEqual(["s"]);
    await limits.close();
  });
});

it("reads limits as people write them, and nothing ambiguous", () => {
  useI18n(hostI18n("de"));
  expect(["200000", "200.000", "1,000,000", "1 000 000", " "].map((text) => readLimit("runTokens", text))).toEqual([200000, 200000, 1000000, 1000000, null]);
  expect(["2", "2,5", "2.50", ""].map((text) => readLimit("runCost", text))).toEqual([2, 2.5, 2.5, null]);
  for (const text of ["1.5", "1.000,000", "0", "-5", "5k"]) expect(() => readLimit("dayTokens", text)).toThrow();
  for (const text of ["1.000", "1,000.50", "0", "x"]) expect(() => readLimit("dayCost", text)).toThrow();
});
