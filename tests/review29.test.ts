import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { AgentInput, AgentView } from "../src/types.js";
import { createHarness, type Harness } from "./harness.js";
import { keepSingleRoutine } from "./single-routine.js";

// The code for the single routine from before the list; see src/single-routine.ts.
keepSingleRoutine([
  "K137 keeps session, agent and journal when direct remove gets a contradictory delete-404",
  "K138 aborts save before replacing an initially active automation that transiently disappears",
  "K139 treats status/code/cause contradictions after actual create as unconfirmed",
  "K140 restores pending memory rollback from the durable journal before routine recovery",
]);

const activeHarnesses = new Set<Harness>();
const reservedByHarness = new WeakMap<Harness, { sessions: string[]; automations: string[] }>();
function cloneHost<T>(value: T): T {
  if (Array.isArray(value)) return value.map((item) => cloneHost(item)) as unknown as T;
  if (value && typeof value === "object") {
    const result: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>)) {
      result[key] = cloneHost((value as Record<string, unknown>)[key]);
    }
    return result as T;
  }
  return value;
}
async function openHarness(options: any = {}): Promise<Harness> {
  const h = await createHarness(options);
  activeHarnesses.add(h);
  reservedByHarness.set(h, {
    sessions: [...(options.reservedSessionIDs ?? [])].map(String),
    automations: [...(options.reservedAutomationIDs ?? [])].map(String),
  });
  return h;
}
async function closeHarness(h: Harness): Promise<void> {
  if (!activeHarnesses.delete(h)) return;
  await h.cleanup();
}
afterEach(async () => {
  for (const h of Array.from(activeHarnesses).reverse()) {
    try {
      await closeHarness(h);
    } catch {
      // best effort
    }
  }
});
async function dataFiles(h: Harness): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  const walk = async (dir: string, prefix: string): Promise<void> => {
    let entries: Array<import("node:fs").Dirent> = [];
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return;
      throw error;
    }
    for (const entry of entries) {
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      const abs = path.join(dir, entry.name);
      if (entry.isDirectory()) await walk(abs, rel);
      else if (entry.isFile()) result[rel] = await fs.readFile(abs, "utf8");
    }
  };
  await walk(h.dataDir, "");
  return result;
}

function sessionsOf(h: Harness): any[] {
  return Array.from(h.sessions.values()).map((item) => cloneHost(item) as any);
}
function automationsOf(h: Harness): any[] {
  return Array.from(h.automations.values()).map((item) => cloneHost(item) as any);
}
async function restartFrom(h: Harness, options: Record<string, any> = {}): Promise<Harness> {
  const reservedSessionIDs = Array.from(new Set([...(options.reservedSessionIDs ?? []), ...Array.from(h.sessions.keys()), ...h.createdSessions, ...h.removedSessions]));
  const reservedAutomationIDs = Array.from(new Set([...(options.reservedAutomationIDs ?? []), ...Array.from(h.automations.keys()), ...h.createdAutomations, ...h.deletedAutomations]));
  const files = options.files ?? (await dataFiles(h));
  const sessions = options.sessions ?? sessionsOf(h);
  const automations = options.automations ?? automationsOf(h);
  await closeHarness(h);
  return openHarness({ files, sessions, automations, reservedSessionIDs, reservedAutomationIDs });
}

function makeAgent(overrides: Partial<AgentInput> = {}): AgentInput {
  return {
    name: "Testbot",
    emoji: "🤖",
    avatar: null,
    color: "#7aa2ff",
    description: "",
    task: "Testaufgabe",
    runPrompt: "Los",
    model: null,
    directory: null,
    preset: "balanced",
    customPermissions: { read: "allow", edit: "ask", shell: "ask", web: "allow", subagent: "ask", skill: "allow" },
    skills: [],
    customSkills: [],
    memory: "",
    routine: null,
    ...overrides,
  };
}
function makeRoutine(enabled = true, cron = "0 9 * * *", prompt = "Routine ausführen", name?: string) {
  return { enabled, trigger: { type: "cron" as const, cron }, prompt, ...(name ? { name } : {}) };
}
async function saveAgent(h: Harness, input: AgentInput): Promise<AgentView> {
  return (await h.rpc("save", { input })) as unknown as AgentView;
}
async function saveExisting(h: Harness, id: string, input: AgentInput): Promise<AgentView> {
  return (await h.rpc("save", { id, input })) as unknown as AgentView;
}
describe("review29 K137-K140", () => {
  it("K137 keeps session, agent and journal when direct remove gets a contradictory delete-404", async () => {
    const h = await openHarness();
    const agent = await saveAgent(h, makeAgent({ name: "K137", routine: makeRoutine(true, "0 9 * * *", "Alt") }));
    const sid = String(agent.sessionID);
    const auto = String(agent.routine?.automationId);
    h.failNextAutomationDelete(Object.assign(new Error("Automation not found"), { status: 404 }));
    await expect(h.rpc("remove", { id: agent.id })).rejects.toThrow(/Automation|Löschung|nicht vollständig/i);
    expect(h.sessions.has(sid)).toBe(true);
    expect(h.automations.has(auto)).toBe(true);
    expect(((await h.rpc("list")) as unknown as any).agents.some((a: any) => a.id === agent.id)).toBe(true);
    const files = await dataFiles(h);
    expect(Object.keys(files).some((name) => name.startsWith("deletion-intents/"))).toBe(true);
    await closeHarness(h);
  });

  it("K138 aborts save before replacing an initially active automation that transiently disappears", async () => {
    const h = await openHarness();
    const agent = await saveAgent(h, makeAgent({ name: "K138", routine: makeRoutine(true, "0 9 * * *", "Alt") }));
    const oldAuto = String(agent.routine?.automationId);
    const createdBefore = h.createdAutomations.length;
    const originalAuto = cloneHost(h.automations.get(oldAuto));
    let calls = 0;
    h.ctx.experimental.automation.list = async () => {
      calls += 1;
      if (calls === 1) return { data: [cloneHost(originalAuto)] } as any;
      return { data: [] } as any;
    };
    await expect(
      saveExisting(h, agent.id, makeAgent({ name: "K138", routine: makeRoutine(true, "0 15 * * *", "Neu") })),
    ).rejects.toThrow(/widersprüchlich|Routine|Automation/i);
    expect(h.createdAutomations.length).toBe(createdBefore);
    expect(h.automations.has(oldAuto)).toBe(true);
    expect(h.sessions.has(String(agent.sessionID))).toBe(true);
    const disk = JSON.parse(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).agents.find((x: any) => x.id === agent.id);
    expect(disk.routine?.enabled).toBe(true);
    expect(disk.routine?.prompt).toBe("Alt");
    await closeHarness(h);
  });

  it("K139 treats status/code/cause contradictions after actual create as unconfirmed", async () => {
    const variants: Array<[string, any]> = [
      ["status mismatch", { status: 400, statusCode: 502 }],
      ["invalid code value", { status: 400, code: 500 }],
      ["bad cause", { status: 400, cause: { code: "INVALID_RESPONSE" } }],
      ["good code bad cause", { code: "BAD_REQUEST", cause: { status: 502 } }],
    ];
    for (const [label, props] of variants) {
      const h = await openHarness();
      const agent = await saveAgent(h, makeAgent({ name: `K139-${label}`, routine: makeRoutine(true, "0 9 * * *", "Alt") }));
      const oldSession = String(agent.sessionID);
      await h.ctx.session.update({ sessionID: oldSession, archived: true } as any);
      const originalCreate = h.ctx.experimental.automation.create;
      const originalList = h.ctx.experimental.automation.list;
      let created = false;
      let returnedEmpty = false;
      h.ctx.experimental.automation.create = async (payload: any) => {
        await originalCreate(payload);
        created = true;
        throw Object.assign(new Error("Unusable create response"), props);
      };
      h.ctx.experimental.automation.list = async (arg: any) => {
        if (created && !returnedEmpty) {
          returnedEmpty = true;
          return { data: [] } as any;
        }
        return originalList(arg);
      };
      const before = new Set(h.sessions.keys());
      await expect(
        saveExisting(h, agent.id, makeAgent({ name: `K139-${label}`, routine: makeRoutine(true, "0 15 * * *", "Neu") })),
        label,
      ).rejects.toThrow(/Routine|Automation/i);
      const added = Array.from(h.sessions.keys()).filter((id) => !before.has(id));
      expect(added, label).toHaveLength(1);
      expect(h.sessions.has(added[0]), label).toBe(true);
      expect(h.removedSessions, label).toEqual([]);
      expect(Object.keys(await dataFiles(h)).some((name) => name.startsWith("routine-journals/")), label).toBe(true);
      await closeHarness(h);
    }
  });

  it("K140 restores pending memory rollback from the durable journal before routine recovery", async () => {
    const base = await openHarness();
    const agent = await saveAgent(base, makeAgent({ name: "K140", memory: "Alt", routine: makeRoutine(true, "0 9 * * *", "Alt") }));
    const baseFiles = await dataFiles(base);
    const sessions = sessionsOf(base);
    const automations = automationsOf(base);
    const record = JSON.parse(baseFiles["agents.json"]).agents[0];
    const auto = String(record.routine.automationId);
    await closeHarness(base);
    const snap = { sessionID: record.sessionID, sessionDirectory: record.sessionDirectory, previousSessions: [] };
    const journal = {
      version: 3,
      txId: "tx-k140",
      agentId: agent.id,
      createdAt: 1,
      oldRecord: { ...snap, routine: record.routine, name: "K140" },
      newRecord: { ...snap, routine: record.routine, name: "K140" },
      oldAutomationId: auto,
      newAutomationId: auto,
      createdRecord: null,
      recoveredOldAutomationId: null,
      memoryRollbackPending: true,
      memoryBefore: "Alt",
      memoryAfter: "Neu",
    };
    let h = await openHarness({
      files: {
        ...baseFiles,
        [`memory/${agent.id}.md`]: "Neu",
        "routine-journals/tx-k140.json": JSON.stringify(journal, null, 2),
      },
      sessions,
      automations,
      reservedSessionIDs: [String(record.sessionID)],
      reservedAutomationIDs: [auto],
    });
    await h.rpc("list");
    expect(await fs.readFile(path.join(h.dataDir, "memory", `${agent.id}.md`), "utf8")).toBe("Alt");
    expect(((await h.rpc("get", { id: agent.id })) as unknown as AgentView).memory).toBe("Alt");
    expect(await fs.readdir(path.join(h.dataDir, "routine-journals")).catch(() => [])).toEqual([]);
    h = await restartFrom(h, { reservedSessionIDs: [String(record.sessionID)], reservedAutomationIDs: [auto] });
    await h.rpc("list");
    expect(await fs.readFile(path.join(h.dataDir, "memory", `${agent.id}.md`), "utf8")).toBe("Alt");
    await closeHarness(h);
  });
});
