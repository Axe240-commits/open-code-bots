import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { AgentInput, AgentView, ListResult } from "../src/types.js";
import { createHarness, type Harness } from "./harness.js";
import { keepSingleRoutine } from "./single-routine.js";

// The code for the single routine from before the list; see src/single-routine.ts.
keepSingleRoutine([
  "K131 two consecutive technical baseline failures still keep the old active routine",
  "K132 treats 502, unrecognized errors and invalid response IDs after create as unconfirmed and keeps the session",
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
  const previous = reservedByHarness.get(h) ?? { sessions: [], automations: [] };
  const reservedSessionIDs = Array.from(
    new Set([
      ...previous.sessions,
      ...(options.reservedSessionIDs ?? []),
      ...Array.from(h.sessions.keys()),
      ...h.createdSessions,
      ...h.removedSessions,
    ]),
  );
  const reservedAutomationIDs = Array.from(
    new Set([
      ...previous.automations,
      ...(options.reservedAutomationIDs ?? []),
      ...Array.from(h.automations.keys()),
      ...h.createdAutomations,
      ...h.deletedAutomations,
    ]),
  );
  const files = options.files ?? (await dataFiles(h));
  const sessions = options.sessions ?? sessionsOf(h);
  const automations = options.automations ?? automationsOf(h);
  const instructions = options.instructions ?? Object.fromEntries(h.instructions.entries());
  await closeHarness(h);
  return openHarness({
    files,
    sessions,
    automations,
    instructions,
    directory: options.directory,
    reservedSessionIDs,
    reservedAutomationIDs,
  });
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
describe("review27 K129-K132 observation, original IDs and create-outcome contract", () => {
  it("K129 detects an original automation that disappears from the list and keeps session, journal and backup", async () => {
    const routine = {
      ...makeRoutine(true, "0 9 * * *", "Rout"),
      automationId: "aut-k129",
      automationName: "Agent-Routine: Lead",
    };
    const live = snapshotAutomation({
      id: "aut-k129",
      name: "Agent-Routine: Lead",
      action: { type: "prompt", prompt: "Rout", to: { session: "session-k129" } },
    });
    const baseIntent = {
      version: 2,
      txId: "tx-k129",
      kind: "agent",
      id: "lead-k129",
      createdAt: 1,
      phase: "preparing",
      entries: [{ path: "memory/lead-k129.md", state: "moved" }],
      deletedSessions: [],
      missingTeamSessions: [],
      sessionSteps: [{ sessionID: "session-k129", ownerKind: "agent", state: "planned" }],
      handoffSteps: [],
      sessionUpdates: [],
      automationDeletes: [{ automationId: "aut-k129", state: "planned" }],
      replacement: null,
      replacementAutomationId: null,
      replacementSnapshot: null,
      teamSnapshots: [],
      agentSnapshot: storedAgent("lead-k129", "Lead", { routine, sessionID: "session-k129", sessionDirectory: "/tmp/work" }),
      oldAutomationSnapshot: { routine, snapshot: { sessionID: "session-k129", sessionDirectory: "/tmp/work", previousSessions: [] } },
    };
    for (const [label, sequence] of [
      ["first list sees A", [[cloneHost(live)], [], [], [cloneHost(live)]]],
    ] as const) {
      const original = JSON.stringify(baseIntent, null, 2);
      let h = await openHarness({
        files: {
          "agents.json": JSON.stringify({ version: 1, agents: [] }, null, 2),
          "deletion-intents/tx-k129.json": original,
          "deletion-trash/tx-k129/memory/lead-k129.md": "Sicherung K129",
        },
        sessions: [{ id: "session-k129", agent: "lead-k129", title: "Lead", metadata: {}, location: { directory: "/tmp/work" } }],
        automations: [live],
        reservedSessionIDs: ["session-k129"],
        reservedAutomationIDs: ["aut-k129"],
        automationListResponses: sequence.map((x) => x.map((item) => cloneHost(item))),
      });
      const listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.txId === "tx-k129"), label).toBe(true);
      expect(h.sessions.has("session-k129"), label).toBe(true);
      expect(h.removedSessions, label).toEqual([]);
      expect(h.automations.has("aut-k129"), label).toBe(true);
      expect(h.deletedAutomations, label).toEqual([]);
      expect(await fs.readFile(path.join(h.dataDir, "deletion-intents/tx-k129.json"), "utf8"), label).toBe(original);
      expect(await fs.readFile(path.join(h.dataDir, "deletion-trash/tx-k129/memory/lead-k129.md"), "utf8"), label).toBe("Sicherung K129");
      await closeHarness(h);
    }
    // K161: an original that no list shows is deleted explicitly; without confirmation nothing else happens.
    for (const confirmed of [true, false]) {
      const h = await openHarness({
        files: {
          "agents.json": JSON.stringify({ version: 1, agents: [] }, null, 2),
          "deletion-intents/tx-k129.json": JSON.stringify(baseIntent, null, 2),
          "deletion-trash/tx-k129/memory/lead-k129.md": "Sicherung K129",
        },
        sessions: [{ id: "session-k129", agent: "lead-k129", title: "Lead", metadata: {}, location: { directory: "/tmp/work" } }],
        automations: [live],
        hiddenAutomations: ["aut-k129"],
        ...(confirmed ? {} : { automationDeleteFailures: Array.from({ length: 5 }, () => ({ error: new Error("Zeitüberschreitung") })) }),
      });
      const listed = (await h.rpc("list")) as unknown as ListResult;
      expect(!!listed.repairs?.some((repair) => repair.txId === "tx-k129")).toBe(!confirmed);
      expect(h.automations.has("aut-k129")).toBe(!confirmed);
      expect(h.sessions.has("session-k129")).toBe(!confirmed);
      await closeHarness(h);
    }
  });

  it("K130 restores the routine only after the unlisted original automation was really deleted", async () => {
    const sessionID = "session-k130";
    const txId = "tx-k130";
    const routine = {
      ...makeRoutine(true, "0 9 * * *", "Rout"),
      automationId: "aut-k130",
      automationName: "Agent-Routine: K130",
    };
    const snap = { sessionID, sessionDirectory: "/tmp/work", previousSessions: [] };
    const live = snapshotAutomation({
      id: "aut-k130",
      name: "Agent-Routine: K130",
      action: { type: "prompt", prompt: "Rout", to: { session: sessionID } },
    });
    const record = storedAgent("lead-k130", "LeadK130", { routine, ...snap });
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
      automationDeletes: [{ automationId: "aut-k130", state: "planned" }],
      replacement: null,
      replacementAutomationId: null,
      replacementSnapshot: null,
      teamSnapshots: [],
      agentSnapshot: record,
      oldAutomationSnapshot: { routine, snapshot: snap },
    };
    const original = JSON.stringify(intent, null, 2);
    for (const confirmed of [true, false]) {
    const h = await openHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [record] }, null, 2),
        [`deletion-intents/${txId}.json`]: original,
      },
      sessions: [{ id: sessionID, agent: record.id, title: "K130", metadata: {}, location: { directory: "/tmp/work" } }],
      automations: [live],
      reservedSessionIDs: [sessionID],
      reservedAutomationIDs: ["aut-k130"],
      hiddenAutomations: ["aut-k130"],
      ...(confirmed ? {} : { automationDeleteFailures: Array.from({ length: 5 }, () => ({ error: new Error("Zeitüberschreitung") })) }),
    });
    const listed = (await h.rpc("list")) as unknown as ListResult;
    expect(!!listed.repairs?.some((repair) => repair.txId === txId)).toBe(!confirmed);
    expect(h.automations.has("aut-k130")).toBe(!confirmed);
    expect(h.createdAutomations).toHaveLength(confirmed ? 1 : 0);
    expect(h.automations.size).toBe(1);
    await closeHarness(h);
    }
  });

  it("K131 two consecutive technical baseline failures still keep the old active routine", async () => {
    const h = await openHarness();
    const agent = await saveAgent(h, makeAgent({ name: "K131", routine: makeRoutine(true, "0 9 * * *", "Alt") }));
    const oldAuto = String(agent.routine?.automationId);
    const originalDelete = h.ctx.experimental.automation.delete;
    const originalList = h.ctx.experimental.automation.list;
    let baselineErrorCount = 0;
    let oldDeleted = false;
    h.ctx.experimental.automation.delete = async (arg: any) => {
      const result = await originalDelete(arg);
      if (arg?.automationID === oldAuto) oldDeleted = true;
      return result;
    };
    h.ctx.experimental.automation.list = async (arg: any) => {
      if (oldDeleted) {
        baselineErrorCount += 1;
        throw new Error("K131 Baseline technisch nicht erreichbar");
      }
      return originalList(arg);
    };
    await expect(
      saveExisting(h, agent.id, makeAgent({ name: "K131", routine: makeRoutine(true, "0 15 * * *", "Neu") })),
    ).rejects.toThrow(/Routine|Reparatur|offen/i);
    expect(oldDeleted).toBe(true);
    expect(baselineErrorCount).toBeGreaterThanOrEqual(2);
    const disk = JSON.parse(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).agents.find(
      (item: any) => item.id === agent.id,
    );
    expect(disk.routine?.enabled).toBe(true);
    expect(disk.routine?.prompt).toBe("Alt");
    expect(Object.keys(await dataFiles(h)).some((name) => name.startsWith("routine-journals/"))).toBe(true);
    let hr = h;
    h.ctx.experimental.automation.list = originalList;
    for (let round = 0; round < 2; round++) {
      hr = await restartFrom(hr);
      const after = JSON.parse(await fs.readFile(path.join(hr.dataDir, "agents.json"), "utf8")).agents.find(
        (item: any) => item.id === agent.id,
      );
      expect(after.routine?.enabled, `round ${round}`).toBe(true);
      expect(after.routine?.prompt, `round ${round}`).toBe("Alt");
    }
    await closeHarness(hr);
  });

  it("K132 treats 502, unrecognized errors and invalid response IDs after create as unconfirmed and keeps the session", async () => {
    for (const mode of ["502", "genericServer", "codeOnly", "invalidResponse"] as const) {
      const h = await openHarness();
      const agent = await saveAgent(h, makeAgent({ name: `K132-${mode}`, routine: makeRoutine(true, "0 9 * * *", "Alt") }));
      const oldSession = String(agent.sessionID);
      await h.ctx.session.update({ sessionID: oldSession, archived: true } as any);
      const originalCreate = h.ctx.experimental.automation.create;
      const originalList = h.ctx.experimental.automation.list;
      let createdAttempt = false;
      let returnedEmpty = false;
      h.ctx.experimental.automation.create = async (payload: any) => {
        await originalCreate(payload);
        createdAttempt = true;
        if (mode === "invalidResponse") return { data: { id: 123 } } as any;
        if (mode === "502") throw Object.assign(new Error("Bad Gateway"), { status: 502 });
        if (mode === "codeOnly") throw Object.assign(new Error("Internal Server Error"), { code: "EINTERNAL" });
        throw new Error("Unexpected end of JSON input");
      };
      h.ctx.experimental.automation.list = async (arg: any) => {
        if (createdAttempt && !returnedEmpty) {
          returnedEmpty = true;
          return { data: [] } as any;
        }
        return originalList(arg);
      };
      const beforeSessions = new Set(h.sessions.keys());
      await expect(
        saveExisting(h, agent.id, makeAgent({ name: `K132-${mode}`, routine: makeRoutine(true, "0 15 * * *", "Neu") })),
        mode,
      ).rejects.toThrow(/Routine|Automation/i);
      expect(createdAttempt, mode).toBe(true);
      expect(returnedEmpty, mode).toBe(true);
      const newSessions = Array.from(h.sessions.keys()).filter((id) => !beforeSessions.has(id));
      expect(newSessions, mode).toHaveLength(1);
      expect(h.sessions.has(newSessions[0]), mode).toBe(true);
      expect(h.removedSessions, mode).toEqual([]);
      const disk = JSON.parse(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).agents.find(
        (item: any) => item.id === agent.id,
      );
      expect(disk.routine?.enabled, mode).toBe(true);
      expect(disk.routine?.prompt, mode).toBe("Alt");
      expect(Object.keys(await dataFiles(h)).some((name) => name.startsWith("routine-journals/")), mode).toBe(true);
      await closeHarness(h);
    }
  });
});
