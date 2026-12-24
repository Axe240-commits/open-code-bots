import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { AgentView } from "../src/types.js";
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
const add = (prompt: string, extra = {}, routineId?: string) =>
  h!.rpc("saveRoutine", { agentId: BOT, routineId, routine: { enabled: true, trigger, prompt, name: prompt, ...extra } }) as Promise<{ id: string; agent: AgentView }>;
const live = () => [...h!.automations.values()].map((item) => [item.action.prompt, item.action.to.session]);
const input = (view: AgentView, extra = {}) => ({ ...view, ...extra });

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
    expect([h!.createdAutomations, h!.deletedAutomations]).toEqual([[], []]);
    expect(await fs.readFile(path.join(h!.dataDir, "routines.json"), "utf8")).toBe('{"version":1,"routines":[{}]}');
  });
});

describe("several routines of a bot", () => {
  it("adds, changes and removes them one by one and keeps them over a restart", async () => {
    await start();
    await add("A");
    const { id } = await add("B");
    expect(live()).toEqual([["A", "ses-eins"], ["B", "ses-eins"]]);
    await add("B2", {}, id);
    expect(live()).toEqual([["A", "ses-eins"], ["B2", "ses-eins"]]);
    await restart();
    expect((await view()).routines.map((item) => [item.name, item.status])).toEqual([["A", "active"], ["B2", "active"]]);
    expect(h!.createdAutomations).toEqual([]);
    await h!.rpc("removeRoutine", { agentId: BOT, routineId: id });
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

  it("removes them with the bot, and after a restart if that was cut off", async () => {
    await start();
    await add("A");
    await add("B");
    const routines = await fs.readFile(path.join(h!.dataDir, "routines.json"), "utf8");
    const left = [...h!.automations.values()].map((item) => ({ ...item }));
    await h!.rpc("remove", { id: BOT });
    expect([live(), (await read("routines.json")).routines]).toEqual([[], []]);
    await restart({ files: { "agents.json": '{"version":1,"agents":[]}', "routines.json": routines }, automations: left });
    expect([live(), (await read("routines.json")).routines]).toEqual([[], []]);
  });

  it("lets the editor change only the first one", async () => {
    await start();
    await add("A");
    await add("B");
    const before = await view();
    // Saving without a change touches nothing.
    await h!.rpc("save", { id: BOT, input: input(before) });
    expect([h!.createdAutomations.length, h!.deletedAutomations]).toEqual([2, []]);
    await h!.rpc("save", { id: BOT, input: input(before, { routine: { ...before.routine, prompt: "A2" } }) });
    expect(live()).toEqual([["B", "ses-eins"], ["A2", "ses-eins"]]);
    const saved = (await h!.rpc("save", { id: BOT, input: input(before, { routine: null }) })) as AgentView;
    expect(saved.routines.map((item) => item.name)).toEqual(["B"]);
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
