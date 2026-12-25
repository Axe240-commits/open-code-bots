import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AgentView, TeamView } from "../src/types.js";
import { createHarness, type Harness, type HarnessOptions } from "./harness.js";

let h: Harness | null = null;
afterEach(async () => {
  await h?.cleanup();
  h = null;
});

const BOT = "bot-eins";
const trigger = { type: "cron", cron: "0 9 * * *" };
const single = { enabled: true, trigger, prompt: "Berichte", automationId: "aut-old", automationName: "Agent-Routine: Eins" };
const bot = (extra = {}) => ({ id: BOT, name: "Eins", runPrompt: "Start", directory: "/tmp", sessionID: "ses-eins", sessionDirectory: "/tmp", previousSessions: [], future: 1, ...extra });
const chat = (id: string, extra = {}) => ({ id, agent: BOT, title: id, location: { directory: "/tmp" }, metadata: { agentSidebarAgentId: BOT }, ...extra });
const automation = (id: string, extra = {}) => ({
  id,
  status: "active",
  directory: "/tmp",
  name: "Agent-Routine: Eins",
  trigger,
  action: { type: "prompt", prompt: "Berichte", to: { session: "ses-eins" } },
  state: { agentSidebarCreateId: "aut-create-1" },
  ...extra,
});
const start = async (options: HarnessOptions = {}) => (h = await createHarness({ agents: [bot()], sessions: [chat("ses-eins")], ...options }));
const read = async (name: string) => JSON.parse(await fs.readFile(path.join(h!.dataDir, name), "utf8"));
/** Ends the plugin and starts it anew with the same files and the same host. */
async function restart(options: HarnessOptions = {}) {
  const before = h!;
  const files: Record<string, string> = {};
  for (const name of ["agents.json", "teams.json", "routines.json"]) {
    const text = await fs.readFile(path.join(before.dataDir, name), "utf8").catch(() => null);
    if (text !== null) files[name] = text;
  }
  const state = { sessions: [...before.sessions.values()] as any[], automations: [...before.automations.values()] };
  await before.cleanup();
  h = await createHarness({ ...state, files, reservedAutomationIDs: state.automations.map((item) => item.id), ...options });
}
const view = () => h!.rpc("get", { id: BOT }) as Promise<AgentView>;
const add = (prompt: string, extra = {}, routineId?: string, base?: unknown) =>
  h!.rpc("saveRoutine", { agentId: BOT, routineId, base, routine: { enabled: true, trigger, prompt, name: prompt, ...extra } }) as Promise<{ id: string; agent: AgentView }>;
const live = () => [...h!.automations.values()].map((item) => [item.action.prompt, item.action.to.session]);

describe("moving the single routine to the list", () => {
  const old = { agents: [bot({ routine: single }), { id: "bot-zwei", name: "Zwei", directory: "/tmp" }], automations: [automation("aut-old"), automation("aut-foreign", { state: undefined })] };

  it("keeps the automation, all other data and does it only once", async () => {
    await start(old);
    expect(await view()).toMatchObject({ routine: { automationId: "aut-old", status: "active" }, routines: [{ name: "Agent-Routine: Eins", prompt: "Berichte", trigger, status: "active" }] });
    const stored = await read("agents.json");
    expect(stored.agents[0]).toMatchObject({ id: BOT, future: 1, sessionID: "ses-eins", routine: null });
    expect((await read("routines.json")).migrated).toEqual([BOT]);
    const before = await read("routines.json");
    await restart();
    expect(await read("routines.json")).toEqual(before);
    expect([h!.createdAutomations, h!.deletedAutomations, h!.automations.size]).toEqual([[], [], 2]);
  });

  it("goes on after a crash between the two files", async () => {
    await start(old);
    const agents = JSON.stringify({ version: 1, agents: old.agents });
    const routines = await fs.readFile(path.join(h!.dataDir, "routines.json"), "utf8");
    await restart({ files: { "agents.json": agents, "routines.json": routines } });
    expect((await view()).routines).toHaveLength(1);
    expect((await read("agents.json")).agents[0].routine).toBeNull();
    expect([h!.createdAutomations, h!.deletedAutomations]).toEqual([[], []]);
  });

  it("leaves a paused routine paused", async () => {
    await start({ ...old, automations: [automation("aut-old", { status: "paused" })] });
    expect((await view()).routines[0]!.status).toBe("paused");
    expect(h!.createdAutomations).toEqual([]);
  });

  it("does not touch the single routine while the list is damaged", async () => {
    await start({ files: { "agents.json": JSON.stringify({ version: 1, agents: old.agents }), "routines.json": '{"version":1,"routines":[{}]}' }, agents: undefined, automations: old.automations });
    expect((await read("agents.json")).agents[0].routine).toMatchObject({ automationId: "aut-old" });
    expect((await view()).routine).toMatchObject({ automationId: "aut-old" });
    await expect(add("Neu")).rejects.toThrow(/routines\.json/);
    expect((await h!.rpc("list", {}) as any).repairs).toMatchObject([{ kind: "routines", label: expect.stringMatching(/routines\.json/) }]);
    expect([h!.createdAutomations, h!.deletedAutomations]).toEqual([[], []]);
    expect(await fs.readFile(path.join(h!.dataDir, "routines.json"), "utf8")).toBe('{"version":1,"routines":[{}]}');
  });
});

describe("several routines of a bot", () => {
  it("adds, changes and removes them one by one and keeps them over a restart", async () => {
    await start();
    await add("A");
    const { id, agent } = await add("B");
    expect(live()).toEqual([["A", "ses-eins"], ["B", "ses-eins"]]);
    // Without telling what it looked like, nothing can be changed.
    await expect(add("B2", {}, id)).rejects.toThrow();
    await expect(h!.rpc("removeRoutine", { agentId: BOT, routineId: id })).rejects.toThrow();
    await add("B2", {}, id, agent.routines[1]);
    expect(live()).toEqual([["A", "ses-eins"], ["B2", "ses-eins"]]);
    await restart();
    expect((await view()).routines.map((item) => [item.name, item.status])).toEqual([["A", "active"], ["B2", "active"]]);
    expect(h!.createdAutomations).toEqual([]);
    await h!.rpc("removeRoutine", { agentId: BOT, routineId: id, base: (await view()).routines[1] });
    expect(live()).toEqual([["A", "ses-eins"]]);
    await expect(add("X", {}, id)).rejects.toThrow();
  });

  it("moves all of them to a new chat, even if one is paused", async () => {
    await start();
    await add("A");
    await add("B");
    const paused = [...h!.automations.values()].find((item) => item.action.prompt === "B")!;
    paused.status = "paused";
    const { sessionID } = (await h!.rpc("newChat", { id: BOT })) as { sessionID: string };
    expect(live()).toEqual([["A", sessionID]]);
    expect((await view()).routines.map((item) => item.status)).toEqual(["active", "off"]);
  });

  it("follows when a run needs a new chat", async () => {
    await start();
    await add("A");
    Object.assign(h!.sessions.get("ses-eins")!, { archived: true, time: { created: 1, archived: 2 } });
    const { sessionID } = (await h!.rpc("run", { id: BOT })) as { sessionID: string };
    expect(sessionID).not.toBe("ses-eins");
    expect(live()).toEqual([["A", sessionID]]);
  });

  it("removes them with the bot, but keeps them when the deletion fails", async () => {
    await start();
    await add("A");
    await add("B");
    h!.failNextSessionRemove("ses-eins");
    await expect(h!.rpc("remove", { id: BOT })).rejects.toThrow();
    expect([live().length, (await read("routines.json")).routines.length]).toEqual([2, 2]);
    await h!.rpc("remove", { id: BOT });
    expect([live(), await read("routines.json")]).toMatchObject([[], { routines: [], removed: [], leaving: [] }]);
  });

  const seen = (item: AgentView) => (item.routines[0] ? { id: item.routines[0].id, routine: item.routines[0] } : null);
  const save = (from: AgentView, extra = {}) => h!.rpc("save", { id: BOT, input: { ...from, ...extra }, routineBase: seen(from) }) as Promise<AgentView>;

  it("lets the editor change only the routine it shows", async () => {
    await start();
    await add("A");
    await add("B");
    const before = await view();
    // Saving without a change touches nothing.
    await save(before);
    expect([h!.createdAutomations.length, h!.deletedAutomations]).toEqual([2, []]);
    const changed = await save(before, { routine: { ...before.routine, prompt: "A2" } });
    expect(live()).toEqual([["B", "ses-eins"], ["A2", "ses-eins"]]);
    expect((await save(changed, { routine: null })).routines.map((item) => item.name)).toEqual(["B"]);
  });

  it("refuses what an outdated editor sends and saves nothing of it (K184)", async () => {
    await start();
    const { id } = await add("A");
    await add("B");
    const old = await view();
    await h!.rpc("removeRoutine", { agentId: BOT, routineId: id, base: old.routines[0] });
    for (const routine of [{ ...old.routine, prompt: "X" }, null, old.routine]) await expect(save(old, { name: "Neu", routine })).rejects.toThrow();
    // A client that does not tell what it has seen.
    await expect(h!.rpc("save", { id: BOT, input: { ...old, routine: null } })).rejects.toThrow();
    expect(await view()).toMatchObject({ name: "Eins", routines: [{ name: "B", prompt: "B" }] });
    await add("B2", {}, old.routines[1]!.id, old.routines[1]);
    await expect(save({ ...old, routines: [{ ...old.routines[1]! }] }, { routine: null })).rejects.toThrow();
    expect(live()).toEqual([["B2", "ses-eins"]]);
  });

  it("tells when the bot was saved but its routine was not (W244)", async () => {
    await start();
    const before = await view();
    const file = path.join(h!.dataDir, "routines.json");
    // Writing the file fails, everything else works.
    await fs.mkdir(file);
    const saved = await save(before, { name: "Neu", routine: { enabled: true, trigger, prompt: "A" } });
    expect(saved).toMatchObject({ name: "Neu", routines: [] });
    expect(saved.routineError).toBeTruthy();
    const { data } = (await h!.rpc("exportAgent", { id: BOT })) as { data: string };
    const agent = { ...JSON.parse(data).agent, routines: [{ trigger, prompt: "A" }, { trigger, prompt: "B" }] };
    const copy = (await h!.rpc("importAgent", { data: JSON.stringify({ agent }) })) as AgentView;
    expect([copy.routineError ? "gemeldet" : "", copy.routines]).toEqual(["gemeldet", []]);
    expect(h!.automations.size).toBe(0);
  });

  it.each([
    ["agents.json is missing", null, false],
    ["the list is empty without a deletion", '{"version":1,"agents":[]}', false],
    ["the deletion had begun", '{"version":1,"agents":[]}', true],
  ])("removes routines without a bot only for a proven deletion: %s (K183)", async (_name, agents, begun) => {
    await start();
    await add("A");
    const routines = await read("routines.json");
    if (begun) routines.leaving = [{ agentId: BOT, teamId: null }];
    const files: Record<string, string> = { "routines.json": JSON.stringify(routines) };
    if (agents) files["agents.json"] = agents;
    await restart({ files });
    expect([h!.automations.size, (await read("routines.json")).routines.length]).toEqual(begun ? [0, 0] : [1, 1]);
  });

  it("copies, exports and imports all of them, switched off", async () => {
    await start();
    await add("A");
    await add("B");
    const names = (item: unknown) => (item as AgentView).routines.map((routine) => [routine.name, routine.status]);
    const off = [["A", "off"], ["B", "off"]];
    expect(names(await h!.rpc("duplicate", { id: BOT }))).toEqual(off);
    const { data } = (await h!.rpc("exportAgent", { id: BOT })) as { data: string };
    expect(data).not.toContain("automationId");
    expect(names(await h!.rpc("importAgent", { data }))).toEqual(off);
    // A file from before the list.
    const { routines: _, ...older } = JSON.parse(data).agent;
    expect(names(await h!.rpc("importAgent", { data: JSON.stringify({ agent: older }) }))).toEqual([["A", "off"]]);
    expect(live()).toHaveLength(2);
  });

  it("saves the bot and shows the reason when the host refuses the automation", async () => {
    await start();
    h!.setAutomationCreateHook(async () => {
      throw new Error("abgelehnt");
    });
    const { agent } = await add("A");
    expect(agent.routines).toMatchObject([{ status: "error", error: "abgelehnt" }]);
    h!.setAutomationCreateHook(null);
    // The next comparison, here at a restart, makes up for it.
    await restart();
    expect((await view()).routines).toMatchObject([{ status: "active", error: null }]);
  });

  it("creates a new bot with several routines", async () => {
    await start();
    const routine = (prompt: string) => ({ enabled: true, trigger, prompt });
    const made = (await h!.rpc("save", { input: { name: "Neu" }, routines: [routine("A"), routine("B")] })) as AgentView;
    expect(made.routines.map((item) => [item.prompt, item.status, item.name])).toEqual([["A", "active", "Agent-Routine: Neu"], ["B", "active", "Agent-Routine: Neu"]]);
    // For a saved bot they are changed one by one.
    await h!.rpc("save", { id: made.id, input: { name: "Neu" }, routines: [] });
    expect(((await h!.rpc("get", { id: made.id })) as AgentView).routines).toHaveLength(2);
  });

  it("saves nothing when a new bot has too many routines (W246)", async () => {
    await start();
    const routines = (count: number) => Array.from({ length: count }, (_, i) => ({ enabled: false, trigger, prompt: `${i}` }));
    await expect(h!.rpc("save", { input: { name: "Viele" }, routines: routines(21) })).rejects.toThrow("20");
    expect((await read("agents.json")).agents).toHaveLength(1);
    expect(((await h!.rpc("save", { input: { name: "Viele" }, routines: routines(20) })) as AgentView).routines).toHaveLength(20);
  });

  it("confirms an automation only as the host has it right now (K191)", async () => {
    await start();
    const { id, agent } = await add("A");
    const { automationId } = agent.routines[0]!;
    const ask = (status = "active", automationID = automationId) => h!.rpc("confirmRoutine", { agentId: BOT, routineId: id, automationId: automationID, status });
    const item = h!.automations.get(automationId!)!;
    await ask();
    await expect(ask("active", "aut-other")).rejects.toThrow();
    item.status = "paused";
    await expect(ask()).rejects.toThrow();
    await ask("paused");
    item.action.to.session = "ses-fremd";
    await expect(ask("paused")).rejects.toThrow();
    expect((await view()).routines[0]).toMatchObject({ status: "error", automationId: null });
    h!.automations.delete(automationId!);
    await expect(ask("paused")).rejects.toThrow();
  });

  it("asks only once about a chat that is gone (W245)", async () => {
    await start();
    await add("A");
    Object.assign(h!.sessions.get("ses-eins")!, { archived: true, time: { created: 1, archived: 2 } });
    const get = h!.ctx.session.get;
    let asked = 0;
    h!.ctx.session.get = async (input: { sessionID: string }) => {
      if (input.sessionID === "ses-eins" && ++asked > 1) return new Promise(() => {});
      return get(input);
    };
    const { agent } = await add("B");
    expect(agent.routines.map((item) => item.status)).toEqual(["active", "active"]);
    expect(live().every(([, chat]) => chat === agent.sessionID && chat !== "ses-eins")).toBe(true);
  });

  it("creates no chat for a routine once the plugin is closing (W245)", async () => {
    await start();
    await add("A");
    Object.assign(h!.sessions.get("ses-eins")!, { archived: true, time: { created: 1, archived: 2 } });
    const get = h!.ctx.session.get;
    let answer = () => {};
    h!.ctx.session.get = async (input: { sessionID: string }) => {
      await new Promise<void>((resolve) => (answer = resolve));
      return get(input);
    };
    const saving = add("B").catch(() => undefined);
    await new Promise((resolve) => setTimeout(resolve, 20));
    const left = h!.leave();
    await new Promise((resolve) => setTimeout(resolve, 5));
    h!.ctx.session.get = get;
    answer();
    await left;
    await saving;
    expect([h!.createdSessions, h!.automations.size, (await read("agents.json")).agents[0].sessionID]).toEqual([[], 1, "ses-eins"]);
  });

  it("is not stopped by an automation of others in an unknown format", async () => {
    await start({ automations: [{ id: "neu:1", status: "sleeping", trigger: { type: "moon" }, action: { type: "sing" } }] });
    expect((await add("A")).agent.routines[0]!.status).toBe("active");
    expect(h!.automations.has("neu:1")).toBe(true);
  });

  it("shows in the list what was paused or deleted in OpenCode", async () => {
    await start();
    await add("A");
    await add("B");
    const [a, b] = [...h!.automations.values()];
    a.status = "paused";
    h!.automations.delete(b.id);
    const { agents } = (await h!.rpc("list")) as { agents: AgentView[] };
    expect(agents[0]!.routines.map((item) => item.status)).toEqual(["paused", "missing"]);
    expect(h!.automations.size).toBe(1);
  });
});

describe("routines of teams", () => {
  const routine = (prompt: string, extra = {}) => ({ enabled: true, trigger, prompt, ...extra });
  const teamNow = async (id: string) => ((await h!.rpc("list")) as { teams: TeamView[] }).teams.find((item) => item.id === id)!;
  async function setUp() {
    await start({ agents: [bot(), bot({ id: "bot-zwei", name: "Zwei", sessionID: null, sessionDirectory: null })] });
    const team = (await h!.rpc("saveTeam", { input: { name: "Alpha", goal: "Wochenbericht", memberIDs: [BOT, "bot-zwei"], leadID: BOT } })) as TeamView;
    const saved = (await h!.rpc("saveRoutine", { teamId: team.id, routine: routine("") })) as { id: string; team: TeamView };
    return { id: team.id, routineId: saved.id, team: saved.team };
  }

  it("sets one up in the team chat, with the goal as its task", async () => {
    const { id, team, routineId } = await setUp();
    expect(team.routines).toMatchObject([{ id: routineId, name: "Team-Routine: Alpha", prompt: "Wochenbericht", status: "active" }]);
    expect(live()).toEqual([["Wochenbericht", team.sessionID]]);
    // The bots have none, and a routine cannot be reached through another owner.
    expect((await view()).routines).toEqual([]);
    const [base] = team.routines;
    for (const other of [{ agentId: BOT }, { agentId: BOT, teamId: id }, { teamId: "team-x" }, {}]) {
      await expect(h!.rpc("removeRoutine", { ...other, routineId, base })).rejects.toThrow();
      await expect(h!.rpc("confirmRoutine", { ...other, routineId, automationId: base!.automationId, status: "active" })).rejects.toThrow();
    }
    await h!.rpc("confirmRoutine", { teamId: id, routineId, automationId: base!.automationId, status: "active" });
    await h!.rpc("saveRoutine", { teamId: id, routineId, base, routine: { ...base, prompt: "Neu" } });
    expect(live()).toEqual([["Neu", team.sessionID]]);
  });

  it("removes it, alone or together with the team", async () => {
    const { id, team, routineId } = await setUp();
    await h!.rpc("saveRoutine", { teamId: id, routine: routine("Zweite") });
    const after = (await h!.rpc("removeRoutine", { teamId: id, routineId, base: team.routines[0] })) as { team: TeamView };
    expect(after.team.routines.map((item) => item.prompt)).toEqual(["Zweite"]);
    await h!.rpc("removeTeam", { id });
    expect(live()).toEqual([]);
    expect((await read("routines.json")).routines).toEqual([]);
  });

  it("keeps the chat ready for runs that OpenCode starts", async () => {
    const { id, team } = await setUp();
    const model = { providerID: "p", id: "neu" };
    const lead = await view();
    await h!.rpc("save", { id: BOT, memoryBase: lead.memory, input: { ...lead, model, routine: undefined } });
    expect(h!.sessions.get(team.sessionID!)!.model).toMatchObject(model);
    await h!.rpc("saveTeam", { id, input: { ...team, leadID: "bot-zwei" } });
    expect(h!.sessions.get(team.sessionID!)!.agent).toBe("bot-zwei");
    expect(String(h!.instructions.get(`${team.sessionID}:agents-sidebar-team`))).toMatch(/Zwei \(ID: bot-zwei, Rolle: Lead\)/);
    // A restart prepares the chat as well.
    h!.instructions.clear();
    await restart();
    expect(String(h!.instructions.get(`${team.sessionID}:agents-sidebar-team`))).toContain("bot-zwei");
    // A chat that is gone is replaced, and the routine follows.
    h!.sessions.delete(team.sessionID!);
    await restart({ reservedSessionIDs: [team.sessionID!] });
    const { sessionID } = await teamNow(id);
    expect(sessionID).not.toBe(team.sessionID);
    expect(live()).toEqual([["Wochenbericht", sessionID]]);
    expect(h!.sessions.get(sessionID!)!.agent).toBe("bot-zwei");
  });

  it.each(["model", "instructions", "lead"])("shows an error when the chat cannot be prepared: %s (K195)", async (what) => {
    const { id, team, routineId } = await setUp();
    const { session } = h!.ctx;
    const [host, name] = what === "model" ? [session, "switchModel"] : what === "lead" ? [session, "switchAgent"] : [session.instructions.entry, "put"];
    const original = host[name];
    let calls = 0;
    host[name] = async () => {
      calls++;
      throw new Error("Kein Zugriff");
    };
    const lead = await view();
    // Whatever changes the bot must reach the chat of its team.
    await h!.rpc("save", { id: BOT, memoryBase: lead.memory, input: { ...lead, description: "Neu", model: { providerID: "p", id: "neu" }, routine: undefined } });
    expect((await teamNow(id)).routines[0]).toMatchObject({ status: "error", error: "Der Team-Chat konnte nicht vorbereitet werden: Kein Zugriff", automationId: null });
    // Nothing may start with the old settings in the meantime.
    expect(live()).toEqual([]);
    // Not with every request; the comparison is repeated by itself.
    const before = calls;
    await teamNow(id);
    await teamNow(id);
    expect(calls).toBe(before);
    host[name] = original;
    await h!.rpc("saveRoutine", { teamId: id, routineId, base: team.routines[0], routine: team.routines[0] });
    expect((await teamNow(id)).routines[0]).toMatchObject({ status: "active", error: null });
    expect(live()).toEqual([["Wochenbericht", team.sessionID]]);
  });

  it("does not leave the model of an earlier lead in the chat (K195)", async () => {
    const { id, team } = await setUp();
    h!.sessions.get(team.sessionID!)!.model = { providerID: "p", id: "alt" };
    h!.ctx.model.default = async () => null;
    h!.ctx.model.list = async () => [];
    const lead = await view();
    await h!.rpc("save", { id: BOT, memoryBase: lead.memory, input: { ...lead, description: "Neu", routine: undefined } });
    expect((await teamNow(id)).routines[0]!.error).toContain("Standardmodell");
    expect(live()).toEqual([]);
  });

  it("touches only the chats of teams that have changed, and does not wait for ever (W245)", async () => {
    const { id, team } = await setUp();
    let asked = 0;
    const get = h!.ctx.session.get;
    h!.ctx.session.get = async (input: { sessionID: string }) => {
      if (input.sessionID !== team.sessionID) return get(input);
      asked++;
      return new Promise(() => {});
    };
    await h!.rpc("save", { input: { name: "Drei" } });
    expect(asked).toBe(0);
    const lead = await view();
    await h!.rpc("save", { id: BOT, memoryBase: lead.memory, input: { ...lead, description: "Neu", routine: undefined } });
    expect(asked).toBe(1);
    expect((await teamNow(id)).routines[0]!.status).toBe("error");
    // Whether its settings are right is not known, so it must not run (K195).
    expect(live()).toEqual([]);
  }, 20_000);

  it("lets nothing write to a chat that belongs to something else by now (K195)", async () => {
    const { id, team } = await setUp();
    h!.sessions.get(team.sessionID!)!.metadata = { agentSidebarTeamId: "team-fremd" };
    await h!.rpc("saveRoutine", { teamId: id, routine: routine("Zweite") });
    expect(live()).toEqual([]);
    expect((await teamNow(id)).routines.map((item) => item.status)).toEqual(["error", "error"]);
    expect(h!.sessions.get(team.sessionID!)!.metadata).toEqual({ agentSidebarTeamId: "team-fremd" });
  });

  it("keeps the routine when only a look at a chat that is ready fails", async () => {
    const { id, team } = await setUp();
    h!.failNextSessionGet(team.sessionID!, new Error("Kurz weg"));
    await h!.rpc("saveRoutine", { teamId: id, routine: routine("Zweite", { enabled: true }) });
    expect(live()).toEqual([["Wochenbericht", team.sessionID]]);
  });

  it("confirms nothing while a change of the lead is under way (H168)", async () => {
    const { id, team, routineId } = await setUp();
    const { session } = h!.ctx;
    const original = session.switchAgent;
    let release = () => {};
    let begin = () => {};
    const hasBegun = new Promise<void>((resolve) => (begin = resolve));
    session.switchAgent = async (input: { sessionID: string; agent: string }) => {
      begin();
      await new Promise<void>((resolve) => (release = resolve));
      session.switchAgent = original;
      return original(input);
    };
    const saving = h!.rpc("saveTeam", { id, input: { ...team, leadID: "bot-zwei" } });
    await hasBegun;
    let confirmed = false;
    const confirming = h!.rpc("confirmRoutine", { teamId: id, routineId, automationId: team.routines[0]!.automationId, status: "active" }).then(() => (confirmed = true));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(confirmed).toBe(false);
    release();
    await saving;
    await confirming;
  });

  it("changes and confirms nothing while a change of the lead is unsettled (K194)", async () => {
    const { id, team, routineId } = await setUp();
    const { session } = h!.ctx;
    const original = session.switchAgent;
    let broken = false;
    session.switchAgent = async (input: { sessionID: string; agent: string }) => {
      await original(input);
      if (broken || input.agent !== "bot-zwei") return;
      broken = true;
      h!.failNextSessionGet(team.sessionID!, new Error("Nachprüfung kaputt"));
      throw new Error("Antwort verloren");
    };
    await expect(h!.rpc("saveTeam", { id, input: { ...team, leadID: "bot-zwei" } })).rejects.toThrow();
    expect((await read("team-lead-journals.json")).items).toHaveLength(1);
    const [base] = team.routines;
    const before = live();
    for (const [method, extra] of [["saveRoutine", { base, routine: { ...base, prompt: "Neu" } }], ["removeRoutine", { base }], ["confirmRoutine", { automationId: base!.automationId, status: "active" }]] as const) {
      await expect(h!.rpc(method, { teamId: id, routineId, ...extra })).rejects.toThrow(/Reparaturfall/);
    }
    expect(live()).toEqual(before);
  });

  it("starts no subtask when the team is stopped while its chat is being read (W249)", async () => {
    const { id, team } = await setUp();
    let release = () => {};
    const context = h!.ctx.session.context;
    let reading = () => {};
    const isReading = new Promise<void>((resolve) => (reading = resolve));
    h!.ctx.session.context = async (input: { sessionID: string }) => {
      reading();
      await new Promise<void>((resolve) => (release = resolve));
      return context(input);
    };
    const count = h!.sessions.size;
    const result = h!.tool("team_delegate", { member: "Zwei", task: "Los" }, { sessionID: team.sessionID, agent: BOT, messageID: "m" });
    await isReading;
    await h!.rpc("stopTeam", { id });
    release();
    expect(String((await result).content)).toContain("gestoppt");
    expect(h!.sessions.size).toBe(count);
  });

  it("starts no subtask while it is unclear for which run it counts (W248)", async () => {
    const { team } = await setUp();
    const sessionID = team.sessionID!;
    h!.setPromptHandler(async (session) => {
      if (session.agent === "bot-zwei") h!.addAssistantMessage(session, "Antwort");
    });
    const delegate = async () => String((await h!.tool("team_delegate", { member: "Zwei", task: "Los" }, { sessionID, agent: BOT, messageID: "m" })).content);
    const messages = h!.sessions.get(sessionID)!.messages;
    const order = (created: number) => ({ type: "synthetic", metadata: { source: "automation" }, time: { created }, content: [] }) as never;
    const { context } = h!.ctx.session;
    messages.push(order(1000));
    expect(await delegate()).toContain("Antwort");
    messages.push(order(2000));
    let answer: "fail" | "unusable" | "old" | "new" = "fail";
    h!.ctx.session.context = async (input: { sessionID: string }) => {
      if (input.sessionID !== sessionID || answer === "new") return context(input);
      if (answer === "fail") throw new Error("Keine Antwort");
      if (answer === "unusable") return {};
      return [order(1000)];
    };
    expect(await delegate()).toContain("nicht gelesen");
    answer = "unusable";
    expect(await delegate()).toContain("nicht gelesen");
    answer = "new";
    for (let i = 0; i < 7; i++) expect(await delegate()).toContain("Antwort");
    // An answer from before does not start the budget anew, neither now nor for the next one.
    answer = "old";
    expect(await delegate()).toContain("Antwort");
    expect(await delegate()).toMatch(/Delegationslimit/);
    answer = "new";
    expect(await delegate()).toMatch(/Delegationslimit/);
  });

  it("starts every run of a routine with a fresh budget for subtasks, but not one from the chat", async () => {
    const { team } = await setUp();
    const sessionID = team.sessionID!;
    h!.setPromptHandler(async (session) => {
      if (session.agent === "bot-zwei") h!.addAssistantMessage(session, "Antwort");
    });
    const delegate = async () => String((await h!.tool("team_delegate", { member: "Zwei", task: "Los" }, { sessionID, agent: BOT, messageID: "m" })).content);
    // Without any event: those may be late (W248).
    const begin = async (created: number, message: Record<string, unknown>) =>
      void h!.sessions.get(sessionID)!.messages.push({ time: { created }, content: [], ...message } as never);
    const automated = { type: "synthetic", metadata: { source: "automation" } };
    const now = Date.now() + 10_000;
    await begin(now, automated);
    for (let i = 0; i < 8; i++) expect(await delegate()).toContain("Antwort");
    expect(await delegate()).toMatch(/Delegationslimit/);
    await begin(now + 1000, { type: "user" });
    expect(await delegate()).toMatch(/Delegationslimit/);
    await begin(now + 2000, automated);
    // Started at the same time, they still count together.
    const answers = await Promise.all(Array.from({ length: 10 }, delegate));
    expect(answers.filter((text) => text.includes("Antwort"))).toHaveLength(8);
    expect(await delegate()).toMatch(/Delegationslimit/);
  });
});

describe("routines for changed files", () => {
  const folder = async () => fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "routine-files-")));
  const onChange = { trigger: { type: "files", patterns: ["docs", " ", "docs"] } };
  const tasks = () => (h!.sessions.get("ses-eins")!.messages as any[]).filter((item) => item.type === "synthetic");

  it("starts the bot when a file changes, and by hand", async () => {
    const directory = await folder();
    await start({ agents: [bot({ directory, sessionDirectory: directory })] });
    const { id, agent } = await add("Prüfe", onChange);
    expect(agent.routines[0]).toMatchObject({ status: "active", error: null, automationId: null, trigger: { type: "files", patterns: ["docs"] } });
    expect(live()).toEqual([]);
    const started = (await h!.rpc("startRoutine", { agentId: BOT, routineId: id, base: agent.routines[0] })) as AgentView | { agent: AgentView };
    expect(tasks()).toMatchObject([{ text: "Prüfe", metadata: { source: "automation" } }]);
    expect(JSON.stringify(started)).toContain("lastRunAt");
    await new Promise((resolve) => setTimeout(resolve, 200));
    await fs.mkdir(path.join(directory, "docs"));
    await fs.writeFile(path.join(directory, "docs/a \"b\".md"), "x");
    await vi.waitFor(() => expect(tasks()).toHaveLength(2), 15_000);
    expect(tasks()[1].text).toMatch(/^Prüfe\n\n.*\n- "docs\/a \\"b\\"\.md"$/);
    await fs.rm(directory, { recursive: true });
  }, 20_000);

  it("does not start again for what the bot changes while its run is not recorded yet (K199)", async () => {
    const directory = await folder();
    await fs.mkdir(path.join(directory, "docs"));
    await start({ agents: [bot({ directory, sessionDirectory: directory })] });
    const { id, agent } = await add("Prüfe", onChange);
    await new Promise((resolve) => setTimeout(resolve, 200));
    let release = () => {};
    const { session } = h!.ctx;
    const original = session.context;
    session.context = async (input: unknown) => {
      await new Promise<void>((resolve) => (release = resolve));
      return original(input);
    };
    await h!.rpc("startRoutine", { agentId: BOT, routineId: id, base: agent.routines[0] });
    h!.emitHostEvent("session.execution.started", { sessionID: "ses-eins" });
    await new Promise((resolve) => setTimeout(resolve, 50));
    await fs.writeFile(path.join(directory, "docs/selbst.md"), "x");
    await new Promise((resolve) => setTimeout(resolve, 6_000));
    // The run is over, and still not recorded.
    h!.emitHostEvent("session.execution.succeeded", { sessionID: "ses-eins" });
    await new Promise((resolve) => setTimeout(resolve, 5_500));
    session.context = original;
    release();
    await new Promise((resolve) => setTimeout(resolve, 5_500));
    expect(tasks()).toHaveLength(1);
    await fs.rm(directory, { recursive: true });
  }, 30_000);

  it("gives a team its budget of subtasks for every start", async () => {
    await start({
      agents: [bot(), bot({ id: "bot-zwei", name: "Zwei", sessionID: null, sessionDirectory: null })],
      teams: [{ id: "team-a", name: "A", memberIDs: [BOT, "bot-zwei"], leadID: BOT, goal: "Ziel", directory: "/tmp", sessionID: null }],
    } as HarnessOptions);
    const saved = (await h!.rpc("saveRoutine", { teamId: "team-a", routine: { enabled: true, name: "Team", prompt: "Los", ...onChange } })) as { id: string; team: TeamView };
    expect(saved.team.routines[0]).toMatchObject({ status: "active", automationId: null });
    const chatID = saved.team.sessionID!;
    const delegate = async () => String((await h!.tool("team_delegate", { member: "Zwei", task: "x" }, { sessionID: chatID, agent: BOT, messageID: "m" })).content);
    for (let round = 0; round < 2; round++) {
      await h!.rpc("startRoutine", { teamId: "team-a", routineId: saved.id, base: saved.team.routines[0] });
      for (let i = 0; i < 8; i++) expect(await delegate()).not.toContain("(8 pro Team");
      expect(await delegate()).toContain("(8 pro Team");
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
  }, 20_000);

  it("respects the limits of the bot", async () => {
    await start();
    const { id, agent } = await add("Prüfe", onChange);
    await h!.rpc("setLimits", { agentId: BOT, limits: { dayRuns: 1 } });
    await h!.rpc("run", { id: BOT });
    for (const type of ["started", "succeeded"]) h!.emitHostEvent(`session.execution.${type}`, { sessionID: "ses-eins" });
    await vi.waitFor(async () => expect(((await h!.rpc("getLimits", { agentId: BOT })) as any).used.runs).toBe(1));
    await expect(h!.rpc("startRoutine", { agentId: BOT, routineId: id, base: agent.routines[0] })).rejects.toThrow(/Zahl der Läufe|number of runs/);
    expect(tasks()).toEqual([]);
  });
});

it.each(["failed", "interrupted", "succeeded"])("shows at exactly the right routine that its last run has %s (K203)", async (outcome) => {
  await start();
  await add("Eins");
  await add("Zwei");
  const at = Date.now();
  const [first, second] = [...h!.automations.values()] as any[];
  for (const item of [first, second]) Object.assign(item, { lastRunAt: at, lastOutcome: "fired" });
  const run = async (automation: any, began: number, result: string, count: number) => {
    const session = h!.sessions.get("ses-eins")! as any;
    session.messages.push({ type: "synthetic", time: { created: began + 1 }, metadata: { source: "automation", automation: { id: automation.id } } });
    h!.emitHostEvent("session.execution.started", { sessionID: "ses-eins" }, began);
    h!.emitHostEvent(`session.execution.${result}`, { sessionID: "ses-eins" }, began + 10);
    await vi.waitFor(async () => {
      const { runs } = (await h!.rpc("listRuns", { agentId: BOT })) as any;
      expect([runs.length, runs[0]?.outcome, runs[0]?.trigger]).toEqual([count, result, "routine"]);
    });
  };
  // Both begin within seconds, the second one a while after its time.
  await run(first, at + 5, outcome, 1);
  await run(second, at + 8_000, "succeeded", 2);
  const shown = async () => ((await h!.rpc("list")) as { agents: AgentView[] }).agents[0]!.routines;
  await vi.waitFor(async () => expect((await shown()).every((item) => item.lastRunAt)).toBe(true));
  expect((await shown()).map((item) => item.lastOutcome)).toEqual([outcome === "succeeded" ? "fired" : outcome, "fired"]);
  expect((await read("runs.json")).runs.map((item: any) => item.routineId)).toEqual((await shown()).map((item) => item.id));
  // An earlier run says nothing about a later start.
  Object.assign(first, { lastRunAt: at + 60_000 });
  await vi.waitFor(async () => expect((await shown())[0]!.lastRunAt).toBe(new Date(at + 60_000).toISOString()), 5_000);
  expect((await shown())[0]!.lastOutcome).toBe("fired");
});

it("shows how the run ended that a second start of the same routine has joined (W257)", async () => {
  await start();
  const { id, agent } = await add("Prüfe", { trigger: { type: "files", patterns: ["docs"] } });
  const began = Date.now() - 5_000;
  const session = h!.sessions.get("ses-eins")! as any;
  session.messages.push({ type: "synthetic", time: { created: began + 1 }, metadata: { source: "automation", routine: id } });
  h!.emitHostEvent("session.execution.started", { sessionID: "ses-eins" }, began);
  await vi.waitFor(async () => expect((await h!.rpc("listRuns", { agentId: BOT })) as any).toMatchObject({ runs: [{ routineId: id, outcome: "running" }] }));
  await h!.rpc("startRoutine", { agentId: BOT, routineId: id, base: agent.routines[0] });
  expect((await view()).routines[0]!.lastOutcome).toBeUndefined();
  h!.emitHostEvent("session.execution.failed", { sessionID: "ses-eins" }, Date.now() + 10);
  await vi.waitFor(async () => expect((await view()).routines[0]!.lastOutcome).toBe("failed"));
});

it("goes back when the host refuses a changed routine", async () => {
  await start();
  const { id, agent } = await add("Alt");
  const { automation } = h!.ctx.experimental;
  const original = automation.create;
  automation.create = async (input: any) => {
    if (input.action.prompt === "Neu") throw Object.assign(new Error("nie"), { _tag: "Automation.InvalidError" });
    return original(input);
  };
  await expect(add("Neu", {}, id, agent.routines[0])).rejects.toThrow("nie");
  expect((await view()).routines).toMatchObject([{ prompt: "Alt", status: "active" }]);
  expect(live()).toEqual([["Alt", "ses-eins"]]);
});
