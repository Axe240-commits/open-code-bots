import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { AgentInput, AgentView } from "../src/types.js";
import { createHarness, type Harness } from "./harness.js";
import { keepSingleRoutine } from "./single-routine.js";

// The code for the single routine from before the list; see src/single-routine.ts.
keepSingleRoutine([
  "K141 verified finalState completes without rolling successfully saved memory back",
  "K145 deactivation does not accept a 404 delete while the automation remains listed",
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
describe("review30 K141/K145", () => {
  it("K141 verified finalState completes without rolling successfully saved memory back", async () => {
    const base = await openHarness();
    const agent = await saveAgent(base, makeAgent({ name: "K141", memory: "Neu", routine: makeRoutine(true, "0 9 * * *", "Neu") }));
    const baseFiles = await dataFiles(base);
    const sessions = sessionsOf(base);
    const automations = automationsOf(base);
    const record = JSON.parse(baseFiles["agents.json"]).agents[0];
    const auto = String(record.routine.automationId);
    await closeHarness(base);
    const snap = { sessionID: record.sessionID, sessionDirectory: record.sessionDirectory, previousSessions: [] };
    const journal = {
      version: 3,
      txId: "tx-k141",
      agentId: agent.id,
      createdAt: 1,
      oldRecord: { ...snap, routine: null, name: "K141" },
      newRecord: { ...snap, routine: record.routine, name: "K141" },
      oldAutomationId: null,
      newAutomationId: auto,
      createdRecord: null,
      recoveredOldAutomationId: null,
      memoryRollbackPending: true,
      memoryBefore: "Alt",
      memoryAfter: "Neu",
      finalState: {
        record,
        memoryHash: createHash("sha256").update("Neu", "utf8").digest("hex"),
      },
    };
    let h = await openHarness({
      files: {
        ...baseFiles,
        [`memory/${agent.id}.md`]: "Neu",
        "routine-journals/tx-k141.json": JSON.stringify(journal, null, 2),
      },
      sessions,
      automations,
      reservedSessionIDs: [String(record.sessionID)],
      reservedAutomationIDs: [auto],
    });
    await h.rpc("list");
    expect(await fs.readFile(path.join(h.dataDir, "memory", `${agent.id}.md`), "utf8")).toBe("Neu");
    expect(await fs.readdir(path.join(h.dataDir, "routine-journals")).catch(() => [])).toEqual([]);
    h = await restartFrom(h, { reservedSessionIDs: [String(record.sessionID)], reservedAutomationIDs: [auto] });
    await h.rpc("list");
    expect(await fs.readFile(path.join(h.dataDir, "memory", `${agent.id}.md`), "utf8")).toBe("Neu");
    expect(h.automations.has(auto)).toBe(true);
    await closeHarness(h);
  });

  it("K145 deactivation does not accept a 404 delete while the automation remains listed", async () => {
    const h = await openHarness();
    const agent = await saveAgent(h, makeAgent({ name: "K145", routine: makeRoutine(true, "0 9 * * *", "Alt") }));
    const auto = String(agent.routine?.automationId);
    h.failNextAutomationDelete(Object.assign(new Error("Automation not found"), { status: 404 }));
    await expect(
      saveExisting(h, agent.id, makeAgent({ name: "K145", routine: makeRoutine(false, "0 9 * * *", "Alt") })),
    ).rejects.toThrow(/Routine|Automation|Löschung/i);
    expect(h.automations.has(auto)).toBe(true);
    const view = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(view.routine?.enabled).toBe(true);
    expect(view.routine?.automationId).toBe(auto);
    await closeHarness(h);
  });
});
