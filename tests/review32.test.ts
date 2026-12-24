import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { AgentInput, AgentView } from "../src/types.js";
import { createHarness, type Harness } from "./harness.js";
import { keepSingleRoutine } from "./single-routine.js";

// The code for the single routine from before the list; see src/single-routine.ts.
keepSingleRoutine([
  "K149 never recreates a confirmed recovered old automation while it is temporarily hidden",
  "K151 abortGuard blocks startup execution when the abort-state journal update fails",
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

function sessionsOf(h: Harness): any[] {
  return Array.from(h.sessions.values()).map((item) => cloneHost(item) as any);
}
function automationsOf(h: Harness): any[] {
  return Array.from(h.automations.values()).map((item) => cloneHost(item) as any);
}
async function restartFrom(h: Harness, options: Record<string, any> = {}): Promise<Harness> {
  const reservedSessionIDs = Array.from(new Set([...(options.reservedSessionIDs ?? []), ...Array.from(h.sessions.keys()), ...h.createdSessions, ...h.removedSessions]));
  const reservedAutomationIDs = Array.from(new Set([...(options.reservedAutomationIDs ?? []), ...Array.from(h.automations.keys()), ...h.createdAutomations, ...h.deletedAutomations]));
  const files = options.files ?? (await readFiles(h));
  const sessions = options.sessions ?? sessionsOf(h);
  const automations = options.automations ?? automationsOf(h);
  await closeHarness(h);
  return openHarness({ files, sessions, automations, reservedSessionIDs, reservedAutomationIDs });
}
async function readFiles(h: Harness): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  const walk = async (dir: string, prefix: string): Promise<void> => {
    let entries: Array<import("node:fs").Dirent> = [];
    try { entries = await fs.readdir(dir, { withFileTypes: true }); } catch { return; }
    for (const entry of entries) {
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) await walk(`${dir}/${entry.name}`, rel);
      else if (entry.isFile()) result[rel] = await fs.readFile(`${dir}/${entry.name}`, "utf8");
    }
  };
  await walk(h.dataDir, "");
  return result;
}
function snapshotAutomation(overrides: Record<string, any> = {}) {
  return {
    id: "aut-live",
    name: "Agent-Routine: Lead",
    status: "active",
    trigger: { type: "cron", cron: "0 9 * * *" },
    action: { type: "prompt", prompt: "Rout", to: { session: "session-live" } },
    ...overrides,
  };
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
describe("review32 K149/K151", () => {
  it("K149 never recreates a confirmed recovered old automation while it is temporarily hidden", async () => {
    const base = await openHarness();
    const agent = await saveAgent(base, makeAgent({ name: "K149", routine: makeRoutine(true, "0 9 * * *", "Alt") }));
    const baseFiles = await readFiles(base);
    const sessions = sessionsOf(base);
    const record = JSON.parse(baseFiles["agents.json"]).agents[0];
    const oldAuto = String(record.routine.automationId);
    await closeHarness(base);
    const restoredID = "aut-restored-k149";
    const restoredRoutine = {
      ...record.routine,
      automationId: restoredID,
      automationName: "Agent-Routine: K149",
    };
    const snap = { sessionID: record.sessionID, sessionDirectory: record.sessionDirectory, previousSessions: [] };
    const journal = {
      version: 3,
      txId: "tx-k149",
      agentId: agent.id,
      createdAt: 1,
      oldRecord: { ...snap, routine: record.routine, name: "K149" },
      newRecord: { ...snap, routine: restoredRoutine, name: "K149" },
      oldAutomationId: oldAuto,
      newAutomationId: restoredID,
      createdRecord: null,
      recoveredOldAutomationId: restoredID,
    };
    const original = JSON.stringify(journal, null, 2);
    let h = await openHarness({
      files: {
        ...baseFiles,
        "agents.json": JSON.stringify({ version: 1, agents: [record] }, null, 2),
        "routine-journals/tx-k149.json": original,
      },
      sessions,
      automations: [],
      reservedSessionIDs: [String(record.sessionID)],
      reservedAutomationIDs: [oldAuto, restoredID],
    });
    await h.rpc("list");
    expect(h.createdAutomations).toHaveLength(0);
    expect(h.automations.size).toBe(0);
    expect(await fs.readFile(path.join(h.dataDir, "routine-journals/tx-k149.json"), "utf8")).toBe(original);
    const restoredAuto = snapshotAutomation({
      id: restoredID,
      name: "Agent-Routine: K149",
      trigger: restoredRoutine.trigger,
      action: { type: "prompt", prompt: "Alt", to: { session: record.sessionID } },
    });
    h = await restartFrom(h, {
      automations: [restoredAuto],
      reservedSessionIDs: [String(record.sessionID)],
      reservedAutomationIDs: [oldAuto, restoredID],
    });
    await h.rpc("list");
    expect(h.createdAutomations).toHaveLength(0);
    expect(Array.from(h.automations.keys())).toEqual([restoredID]);
    const persisted = JSON.parse(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).agents[0];
    expect(persisted.routine.automationId).toBe(restoredID);
    expect(await fs.readdir(path.join(h.dataDir, "routine-journals")).catch(() => [])).toEqual([]);
    await closeHarness(h);
  });

  it("K151 abortGuard blocks startup execution when the abort-state journal update fails", async () => {
    const h = await openHarness();
    const agent = await saveAgent(h, makeAgent({ name: "K151", routine: makeRoutine(true, "0 9 * * *", "Alt") }));
    const oldAuto = String(agent.routine?.automationId);
    const originalRename = fs.rename;
    let guardedJournalWrites = 0;
    (fs as any).rename = async (from: any, to: any) => {
      if (String(to).includes("/routine-journals/") && String(to).endsWith(".json")) {
        const text = await fs.readFile(String(from), "utf8").catch(() => "");
        try {
          const parsed = JSON.parse(text);
          if (parsed.abortGuard === true) {
            guardedJournalWrites += 1;
            if (guardedJournalWrites === 2) throw new Error("K151 Abbruchzustand nicht schreibbar");
          }
        } catch (error) {
          if (error instanceof Error && error.message === "K151 Abbruchzustand nicht schreibbar") throw error;
        }
      }
      return originalRename(from, to);
    };
    try {
      await expect(
        saveExisting(h, agent.id, makeAgent({ name: "K151", routine: makeRoutine(false, "0 9 * * *", "Alt") })),
      ).rejects.toThrow(/Routine|Journal|Abbruch/i);
    } finally {
      (fs as any).rename = originalRename;
    }
    expect(guardedJournalWrites).toBeGreaterThanOrEqual(2);
    expect(h.automations.has(oldAuto)).toBe(true);
    const disk = JSON.parse(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).agents[0];
    expect(disk.routine?.enabled).toBe(true);
    const files = await readFiles(h);
    expect(files["routine-journals"]).toBeUndefined();
    const journalNames = Object.keys(files).filter((name) => name.startsWith("routine-journals/"));
    expect(journalNames).toHaveLength(1);
    let hr = await restartFrom(h, { reservedSessionIDs: [String(agent.sessionID)], reservedAutomationIDs: [oldAuto] });
    for (let round = 0; round < 2; round++) {
      await hr.rpc("list");
      expect(hr.automations.has(oldAuto), `round ${round}`).toBe(true);
      const diskAfter = JSON.parse(await fs.readFile(path.join(hr.dataDir, "agents.json"), "utf8")).agents[0];
      expect(diskAfter.routine?.enabled, `round ${round}`).toBe(true);
      expect(diskAfter.routine?.automationId, `round ${round}`).toBe(oldAuto);
      expect(hr.createdAutomations, `round ${round}`).toEqual([]);
      expect(hr.deletedAutomations, `round ${round}`).toEqual([]);
      // W177: nothing was changed and the original state is fully confirmed, so the case is closed.
      expect(await fs.readdir(path.join(hr.dataDir, "routine-journals")).catch(() => [])).toEqual([]);
      if (round === 0) {
        hr = await restartFrom(hr, {
          reservedSessionIDs: [String(agent.sessionID)],
          reservedAutomationIDs: [oldAuto],
        });
      }
    }
    await closeHarness(hr);
  });
});
