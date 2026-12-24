import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { AgentInput, AgentView } from "../src/types.js";
import { createHarness, type Harness } from "./harness.js";
import { keepSingleRoutine } from "./single-routine.js";

// The code for the single routine from before the list; see src/single-routine.ts.
keepSingleRoutine([
  "K134 treats response/validation/conflict error codes after create as unconfirmed",
  "K135 save does not absorb a reappearing original automation into the new baseline",
  "K136 direct remove aborts before session deletion when an initially active automation then disappears from lists",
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
function storedAgent(id: string, name: string, overrides: Record<string, any> = {}) {
  return {
    ...makeAgent({ name }),
    id,
    created: 1,
    updated: 1,
    sessionID: null,
    sessionDirectory: null,
    previousSessions: [],
    ...overrides,
  };
}
async function saveAgent(h: Harness, input: AgentInput): Promise<AgentView> {
  return (await h.rpc("save", { input })) as unknown as AgentView;
}
async function saveExisting(h: Harness, id: string, input: AgentInput): Promise<AgentView> {
  return (await h.rpc("save", { id, input })) as unknown as AgentView;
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
describe("review28 K133-K136", () => {
  it("K133 treats a 404 delete response followed by the still-live automation as contradiction", async () => {
    const routine = {
      ...makeRoutine(true, "0 9 * * *", "Rout"),
      automationId: "aut-k133",
      automationName: "Agent-Routine: Lead",
    };
    const live = snapshotAutomation({
      id: "aut-k133",
      name: "Agent-Routine: Lead",
      action: { type: "prompt", prompt: "Rout", to: { session: "session-k133" } },
    });
    const intent = {
      version: 2,
      txId: "tx-k133",
      kind: "agent",
      id: "lead-k133",
      createdAt: 1,
      phase: "preparing",
      entries: [{ path: "memory/lead-k133.md", state: "moved" }],
      deletedSessions: [],
      missingTeamSessions: [],
      sessionSteps: [{ sessionID: "session-k133", ownerKind: "agent", state: "planned" }],
      handoffSteps: [],
      sessionUpdates: [],
      automationDeletes: [{ automationId: "aut-k133", state: "planned" }],
      replacement: null,
      replacementAutomationId: null,
      replacementSnapshot: null,
      teamSnapshots: [],
      agentSnapshot: storedAgent("lead-k133", "Lead", { routine, sessionID: "session-k133", sessionDirectory: "/tmp/work" }),
      oldAutomationSnapshot: { routine, snapshot: { sessionID: "session-k133", sessionDirectory: "/tmp/work", previousSessions: [] } },
    };
    const original = JSON.stringify(intent, null, 2);
    const h = await openHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [] }, null, 2),
        "deletion-intents/tx-k133.json": original,
        "deletion-trash/tx-k133/memory/lead-k133.md": "Sicherung K133",
      },
      sessions: [{ id: "session-k133", agent: "lead-k133", title: "Lead", metadata: {}, location: { directory: "/tmp/work" } }],
      automations: [live],
      reservedSessionIDs: ["session-k133"],
      reservedAutomationIDs: ["aut-k133"],
      automationDeleteFailures: [{ error: Object.assign(new Error("Automation not found"), { status: 404 }) }],
      automationListResponses: [[cloneHost(live)], [cloneHost(live)], [cloneHost(live)], [cloneHost(live)]],
    });
    await h.rpc("list");
    expect(h.sessions.has("session-k133")).toBe(true);
    expect(h.removedSessions).toEqual([]);
    expect(h.automations.has("aut-k133")).toBe(true);
    expect(await fs.readFile(path.join(h.dataDir, "deletion-intents/tx-k133.json"), "utf8")).toBe(original);
    expect(await fs.readFile(path.join(h.dataDir, "deletion-trash/tx-k133/memory/lead-k133.md"), "utf8")).toBe("Sicherung K133");
    await closeHarness(h);
  });

  it("K134 treats response/validation/conflict error codes after create as unconfirmed", async () => {
    for (const code of ["INVALID_RESPONSE", "ERR_INVALID_JSON", "RESPONSE_VALIDATION_FAILED", "UNSUPPORTED_RESPONSE_TYPE", "CONFLICT"]) {
      const h = await openHarness();
      const agent = await saveAgent(h, makeAgent({ name: `K134-${code}`, routine: makeRoutine(true, "0 9 * * *", "Alt") }));
      const oldSession = String(agent.sessionID);
      await h.ctx.session.update({ sessionID: oldSession, archived: true } as any);
      const originalCreate = h.ctx.experimental.automation.create;
      const originalList = h.ctx.experimental.automation.list;
      let createdAttempt = false;
      let returnedEmpty = false;
      h.ctx.experimental.automation.create = async (payload: any) => {
        await originalCreate(payload);
        createdAttempt = true;
        throw Object.assign(new Error("create response unusable"), { code });
      };
      h.ctx.experimental.automation.list = async (arg: any) => {
        if (createdAttempt && !returnedEmpty) {
          returnedEmpty = true;
          return { data: [] } as any;
        }
        return originalList(arg);
      };
      const before = new Set(h.sessions.keys());
      await expect(
        saveExisting(h, agent.id, makeAgent({ name: `K134-${code}`, routine: makeRoutine(true, "0 15 * * *", "Neu") })),
      ).rejects.toThrow(/Routine|Automation/i);
      const added = Array.from(h.sessions.keys()).filter((id) => !before.has(id));
      expect(added, code).toHaveLength(1);
      expect(h.removedSessions, code).toEqual([]);
      expect(Object.keys(await dataFiles(h)).some((name) => name.startsWith("routine-journals/")), code).toBe(true);
      await closeHarness(h);
    }
  });

  it("K135 save does not absorb a reappearing original automation into the new baseline", async () => {
    const h = await openHarness();
    const agent = await saveAgent(h, makeAgent({ name: "K135", routine: makeRoutine(true, "0 9 * * *", "Alt") }));
    const oldAuto = String(agent.routine?.automationId);
    const createdBefore = h.createdAutomations.length;
    const originalAuto = cloneHost(h.automations.get(oldAuto));
    const originalList = h.ctx.experimental.automation.list;
    let calls = 0;
    h.ctx.experimental.automation.list = async (_arg: any) => {
      calls += 1;
      if (calls === 1) return { data: [cloneHost(originalAuto)] } as any;
      if (calls === 2 || calls === 3) return { data: [] } as any;
      return { data: [cloneHost(originalAuto)] } as any;
    };
    await expect(
      saveExisting(h, agent.id, makeAgent({ name: "K135", routine: makeRoutine(true, "0 15 * * *", "Neu") })),
    ).rejects.toThrow(/Routine|Automation|wieder sichtbar/i);
    expect(h.createdAutomations.length).toBe(createdBefore);
    expect(Object.keys(await dataFiles(h)).some((name) => name.startsWith("routine-journals/"))).toBe(true);
    h.ctx.experimental.automation.list = originalList;
    await closeHarness(h);
  });

  it("K136 direct remove aborts before session deletion when an initially active automation then disappears from lists", async () => {
    const h = await openHarness();
    const agent = await saveAgent(h, makeAgent({ name: "K136", routine: makeRoutine(true, "0 9 * * *", "Alt") }));
    const sid = String(agent.sessionID);
    const oldAuto = String(agent.routine?.automationId);
    const createdBefore = h.createdAutomations.length;
    const originalAuto = cloneHost(h.automations.get(oldAuto));
    let calls = 0;
    h.ctx.experimental.automation.list = async () => {
      calls += 1;
      if (calls === 1) return { data: [cloneHost(originalAuto)] } as any;
      return { data: [] } as any;
    };
    await expect(h.rpc("remove", { id: agent.id })).rejects.toThrow(/Automation|Bestätigt|bestätigt|Lösch/i);
    expect(h.removedSessions).toEqual([]);
    expect(h.sessions.has(sid)).toBe(true);
    expect(h.automations.has(oldAuto)).toBe(true);
    expect(h.createdAutomations.length).toBe(createdBefore);
    await closeHarness(h);
  });
});
