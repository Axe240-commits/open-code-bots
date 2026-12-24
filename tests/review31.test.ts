import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { AgentInput, AgentView } from "../src/types.js";
import { createHarness, type Harness } from "./harness.js";
import { keepSingleRoutine } from "./single-routine.js";

// The code for the single routine from before the list; see src/single-routine.ts.
keepSingleRoutine([
  "K146 save aborts after a delete contradiction even if later lists are empty",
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
describe("review31 K146-K148", () => {
  it("K146 save aborts after a delete contradiction even if later lists are empty", async () => {
    const h = await openHarness();
    const agent = await saveAgent(h, makeAgent({ name: "K146", routine: makeRoutine(true, "0 9 * * *", "Alt") }));
    const auto = String(agent.routine?.automationId);
    const originalDelete = h.ctx.experimental.automation.delete;
    const originalList = h.ctx.experimental.automation.list;
    let deletionAnswered = false;
    h.ctx.experimental.automation.delete = async () => {
      deletionAnswered = true;
      throw Object.assign(new Error("Automation not found"), { status: 404 });
    };
    let listAfterDelete = 0;
    h.ctx.experimental.automation.list = async (arg: any) => {
      if (deletionAnswered) {
        listAfterDelete += 1;
        if (listAfterDelete === 1) {
          const existing = h.automations.get(auto);
          return { data: existing ? [cloneHost(existing)] : [] } as any;
        }
        return { data: [] } as any;
      }
      return originalList(arg);
    };
    await expect(
      saveExisting(h, agent.id, makeAgent({ name: "K146", routine: makeRoutine(false, "0 9 * * *", "Alt") })),
    ).rejects.toThrow(/Routine|Automation|Löschung/i);
    expect(listAfterDelete).toBe(1);
    expect(h.automations.has(auto)).toBe(true);
    const view = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(view.routine?.enabled).toBe(true);
    expect(view.routine?.automationId).toBe(auto);
    h.ctx.experimental.automation.delete = originalDelete;
    h.ctx.experimental.automation.list = originalList;
    await closeHarness(h);
  });

  it("K148 never recreates while a confirmed replacement automation is temporarily missing", async () => {
    const sessionID = "session-k148";
    const txId = "tx-k148";
    const routine = {
      ...makeRoutine(true, "0 9 * * *", "Rout"),
      automationId: "aut-old-k148",
      automationName: "Agent-Routine: K148",
    };
    const snap = { sessionID, sessionDirectory: "/tmp/work", previousSessions: [] };
    const marker = "aut-create-k148";
    const replacementID = "aut-repl-k148";
    const record = storedAgent("lead-k148", "LeadK148", { routine, ...snap });
    const intent = {
      version: 2,
      txId,
      kind: "agent",
      id: record.id,
      createdAt: 1,
      phase: "preparing",
      entries: [],
      deletedSessions: [],
      missingTeamSessions: [],
      sessionSteps: [],
      handoffSteps: [],
      sessionUpdates: [],
      automationDeletes: [{ automationId: "aut-old-k148", state: "confirmed" }],
      replacement: { agentId: record.id, routine, snapshot: snap, automationId: replacementID, state: "confirmed" },
      replacementAutomationId: replacementID,
      replacementSnapshot: snap,
      baselineAutomationIDs: ["aut-old-k148"],
      automationCreateMarker: marker,
      teamSnapshots: [],
      agentSnapshot: record,
      oldAutomationSnapshot: { routine, snapshot: snap },
    };
    const original = JSON.stringify(intent, null, 2);
    let h = await openHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [record] }, null, 2),
        [`deletion-intents/${txId}.json`]: original,
      },
      sessions: [{ id: sessionID, agent: record.id, title: "K148", metadata: {}, location: { directory: "/tmp/work" } }],
      automations: [],
      reservedSessionIDs: [sessionID],
      reservedAutomationIDs: ["aut-old-k148", replacementID],
      automationListResponses: [[], [], [], []],
    });
    await h.rpc("list");
    expect(h.createdAutomations).toHaveLength(0);
    expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${txId}.json`), "utf8")).toBe(original);
    await closeHarness(h);
  });
});
