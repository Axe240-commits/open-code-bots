import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { AgentInput, AgentView, ListResult } from "../src/types.js";
import { createHarness, type Harness } from "./harness.js";
import { keepSingleRoutine } from "./single-routine.js";

// The code for the single routine from before the list; see src/single-routine.ts.
keepSingleRoutine([
  "K127 a technical refreshed-baseline failure keeps the old active routine and never disables it",
  "K128 a lost create response with an immediately empty list keeps the new session and old runtime",
  "W164 returning to a still-valid original automation clears failed-attempt provenance and stale finalState",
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
describe("review26 K125-K128 and W164-W166", () => {
  it("K125 blocks absent session cleanup when a preflight-confirmed automation disappears from the execution list", async () => {
    const routine = {
      ...makeRoutine(true, "0 9 * * *", "Rout"),
      automationId: "aut-k125",
      automationName: "Agent-Routine: Lead",
    };
    const live = snapshotAutomation({
      id: "aut-k125",
      name: "Agent-Routine: Lead",
      action: { type: "prompt", prompt: "Rout", to: { session: "session-k125" } },
    });
    const intent = {
      version: 2,
      txId: "tx-k125",
      kind: "agent",
      id: "lead-k125",
      createdAt: 1,
      phase: "preparing",
      entries: [{ path: "memory/lead-k125.md", state: "moved" }],
      deletedSessions: [],
      missingTeamSessions: [],
      sessionSteps: [{ sessionID: "session-k125", ownerKind: "agent", state: "planned" }],
      handoffSteps: [],
      sessionUpdates: [],
      automationDeletes: [{ automationId: "aut-k125", state: "planned" }],
      replacement: null,
      replacementAutomationId: null,
      replacementSnapshot: null,
      teamSnapshots: [],
      agentSnapshot: storedAgent("lead-k125", "Lead", { routine, sessionID: "session-k125", sessionDirectory: "/tmp/work" }),
      oldAutomationSnapshot: { routine, snapshot: { sessionID: "session-k125", sessionDirectory: "/tmp/work", previousSessions: [] } },
    };
    const original = JSON.stringify(intent, null, 2);
    let h = await openHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [] }, null, 2),
        "deletion-intents/tx-k125.json": original,
        "deletion-trash/tx-k125/memory/lead-k125.md": "Sicherung K125",
      },
      sessions: [{ id: "session-k125", agent: "lead-k125", title: "Lead", metadata: {}, location: { directory: "/tmp/work" } }],
      automations: [live],
      reservedSessionIDs: ["session-k125"],
      reservedAutomationIDs: ["aut-k125"],
      automationListResponses: [[cloneHost(live)], [], [cloneHost(live)]],
    });
    const listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((repair) => repair.txId === "tx-k125")).toBe(true);
    expect(h.sessions.has("session-k125")).toBe(true);
    expect(h.removedSessions).toEqual([]);
    expect(h.automations.has("aut-k125")).toBe(true);
    expect(h.deletedAutomations).toEqual([]);
    expect(await fs.readFile(path.join(h.dataDir, "deletion-intents/tx-k125.json"), "utf8")).toBe(original);
    expect(await fs.readFile(path.join(h.dataDir, "deletion-trash/tx-k125/memory/lead-k125.md"), "utf8")).toBe("Sicherung K125");
    await closeHarness(h);
  });

  it("K126 does not forget a preflight-observed replacement automation and never creates another one", async () => {
    const sessionID = "session-k126";
    const txId = "tx-k126";
    const routine = {
      enabled: true,
      trigger: { type: "cron", cron: "0 9 * * *" },
      prompt: "Rout",
      automationId: "aut-old-k126",
      automationName: "Agent-Routine: K126",
    };
    const snap = { sessionID, sessionDirectory: "/tmp/work", previousSessions: [] };
    const marker = "aut-create-k126";
    const replacement = snapshotAutomation({
      id: "aut-repl-k126",
      name: "Agent-Routine: K126",
      trigger: routine.trigger,
      action: { type: "prompt", prompt: "Rout", to: { session: sessionID } },
      state: { agentSidebarCreateId: marker },
    });
    const record = storedAgent("lead-k126", "LeadK126", { routine, ...snap });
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
      automationDeletes: [{ automationId: "aut-old-k126", state: "confirmed" }],
      replacement: { agentId: record.id, routine, snapshot: snap, automationId: null, state: "planned" },
      replacementAutomationId: null,
      replacementSnapshot: snap,
      baselineAutomationIDs: [],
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
      sessions: [{ id: sessionID, agent: record.id, title: "K126", metadata: {}, location: { directory: "/tmp/work" } }],
      automations: [replacement],
      reservedSessionIDs: [sessionID],
      reservedAutomationIDs: ["aut-old-k126", replacement.id],
      automationListResponses: [[cloneHost(replacement)], []],
    });
    const listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((repair) => repair.txId === txId)).toBe(true);
    expect(h.automations.has(replacement.id)).toBe(true);
    expect(h.createdAutomations).toHaveLength(0);
    expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${txId}.json`), "utf8")).toBe(original);
    h = await restartFrom(h, { reservedSessionIDs: [sessionID], reservedAutomationIDs: ["aut-old-k126", replacement.id] });
    await h.rpc("list");
    expect(h.createdAutomations).toHaveLength(0);
    expect(h.automations.has(replacement.id)).toBe(true);
    await closeHarness(h);
  });

  it("K127 a technical refreshed-baseline failure keeps the old active routine and never disables it", async () => {
    const base = await openHarness();
    const agent = await saveAgent(base, makeAgent({ name: "K127", routine: makeRoutine(true, "0 9 * * *", "Alt") }));
    const baseFiles = await dataFiles(base);
    const baseSessions = sessionsOf(base);
    const record = JSON.parse(baseFiles["agents.json"]).agents[0];
    const oldAuto = String(record.routine.automationId);
    await closeHarness(base);
    const marker = "aut-create-k127";
    const newRoutine = makeRoutine(true, "0 15 * * *", "Neu");
    const snap = { sessionID: record.sessionID, sessionDirectory: record.sessionDirectory, previousSessions: [] };
    const journal = {
      version: 3,
      txId: "tx-k127",
      agentId: agent.id,
      createdAt: 1,
      oldRecord: { ...snap, routine: record.routine, name: "K127" },
      newRecord: { ...snap, routine: newRoutine, name: "K127" },
      oldAutomationId: oldAuto,
      newAutomationId: null,
      createdRecord: null,
      recoveredOldAutomationId: null,
      baselineAutomationIDs: [oldAuto],
      automationCreateMarker: marker,
    };
    const files = {
      "agents.json": JSON.stringify({ version: 1, agents: [record] }, null, 2),
      "routine-journals/tx-k127.json": JSON.stringify(journal, null, 2),
    };
    let h = await openHarness({
      files,
      sessions: baseSessions,
      automations: [],
      reservedSessionIDs: [String(record.sessionID)],
      reservedAutomationIDs: [oldAuto],
      // The K156 check reads the global and the folder list before the baseline is refreshed.
      automationListResponses: [[], [], [], { error: new Error("K127 Baseline technisch kaputt") }],
    });
    const listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((repair) => repair.kind === "routine")).toBe(true);
    const disk = JSON.parse(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).agents[0];
    expect(disk.routine?.enabled).toBe(true);
    expect(disk.routine?.prompt).toBe("Alt");
    const journalAfter = JSON.parse(await fs.readFile(path.join(h.dataDir, "routine-journals/tx-k127.json"), "utf8"));
    expect(journalAfter.automationCreateMarker).toBe(marker);
    expect(journalAfter.baselineAutomationIDs).toEqual([oldAuto]);
    expect(journalAfter.incompleteConfig).toBe(true);
    expect(h.createdAutomations).toHaveLength(0);
    h = await restartFrom(h, { reservedSessionIDs: [String(record.sessionID)], reservedAutomationIDs: [oldAuto] });
    await h.rpc("list");
    const after = JSON.parse(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).agents[0];
    expect(after.routine?.enabled).toBe(true);
    expect(after.routine?.prompt).toBe("Alt");
    expect(h.createdAutomations.length).toBeLessThanOrEqual(1);
    await closeHarness(h);
  });

  it("K128 a lost create response with an immediately empty list keeps the new session and old runtime", async () => {
    const h = await openHarness();
    const agent = await saveAgent(h, makeAgent({ name: "K128", routine: makeRoutine(true, "0 9 * * *", "Alt") }));
    const oldSession = String(agent.sessionID);
    await h.ctx.session.update({ sessionID: oldSession, archived: true } as any);
    const originalCreate = h.ctx.experimental.automation.create;
    const originalList = h.ctx.experimental.automation.list;
    let createdLost = false;
    let returnedEmpty = false;
    h.ctx.experimental.automation.create = async (payload: any) => {
      await originalCreate(payload);
      createdLost = true;
      throw new Error("Automation create response lost after create");
    };
    h.ctx.experimental.automation.list = async (arg: any) => {
      if (createdLost && !returnedEmpty) {
        returnedEmpty = true;
        return { data: [] } as any;
      }
      return originalList(arg);
    };
    const beforeSessions = new Set(h.sessions.keys());
    await expect(
      saveExisting(h, agent.id, makeAgent({ name: "K128", routine: makeRoutine(true, "0 15 * * *", "Neu") })),
    ).rejects.toThrow(/Routine|Automation/i);
    expect(createdLost).toBe(true);
    expect(returnedEmpty).toBe(true);
    const newSessionIDs = Array.from(h.sessions.keys()).filter((id) => !beforeSessions.has(id));
    expect(newSessionIDs).toHaveLength(1);
    expect(h.removedSessions).toEqual([]);
    expect(h.sessions.has(newSessionIDs[0])).toBe(true);
    const disk = JSON.parse(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).agents.find(
      (item: any) => item.id === agent.id,
    );
    expect(disk.routine?.enabled).toBe(true);
    expect(disk.routine?.prompt).toBe("Alt");
    expect(Array.from(h.automations.keys())).toHaveLength(1);
    expect(await fs.readdir(path.join(h.dataDir, "routine-journals")).then((x) => x.length)).toBeGreaterThan(0);
    await closeHarness(h);
  });

  it("W164 returning to a still-valid original automation clears failed-attempt provenance and stale finalState", async () => {
    const base = await openHarness();
    const agent = await saveAgent(base, makeAgent({ name: "W164", routine: makeRoutine(true, "0 9 * * *", "Alt") }));
    const baseFiles = await dataFiles(base);
    const baseSessions = sessionsOf(base);
    const baseAutomations = automationsOf(base);
    const record = JSON.parse(baseFiles["agents.json"]).agents[0];
    const oldAuto = String(record.routine.automationId);
    await closeHarness(base);
    const marker = "aut-create-w164";
    const newRoutine = makeRoutine(true, "0 15 * * *", "Neu");
    const snap = { sessionID: record.sessionID, sessionDirectory: record.sessionDirectory, previousSessions: [] };
    const journal = {
      version: 3,
      txId: "tx-w164",
      agentId: agent.id,
      createdAt: 1,
      oldRecord: { ...snap, routine: record.routine, name: "W164" },
      newRecord: { ...snap, routine: newRoutine, name: "W164" },
      oldAutomationId: oldAuto,
      newAutomationId: null,
      createdRecord: null,
      recoveredOldAutomationId: null,
      baselineAutomationIDs: [oldAuto],
      automationCreateMarker: marker,
      finalState: {
        record: { ...record, routine: newRoutine },
        memoryHash: "0".repeat(64),
      },
    };
    let h = await openHarness({
      files: {
        ...baseFiles,
        "agents.json": JSON.stringify({ version: 1, agents: [record] }, null, 2),
        "routine-journals/tx-w164.json": JSON.stringify(journal, null, 2),
      },
      sessions: baseSessions,
      automations: baseAutomations,
      reservedSessionIDs: [String(record.sessionID)],
      reservedAutomationIDs: [oldAuto],
    });
    const listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((repair) => repair.kind === "routine")).toBe(false);
    expect(h.createdAutomations).toHaveLength(0);
    expect(Array.from(h.automations.keys())).toEqual([oldAuto]);
    const persisted = JSON.parse(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).agents[0];
    expect(persisted.routine?.automationId).toBe(oldAuto);
    expect(persisted.routine?.enabled).toBe(true);
    expect(persisted.routine?.prompt).toBe("Alt");
    expect(await fs.readdir(path.join(h.dataDir, "routine-journals")).catch(() => [])).toEqual([]);
    h = await restartFrom(h, { reservedSessionIDs: [String(record.sessionID)], reservedAutomationIDs: [oldAuto] });
    await h.rpc("list");
    expect(h.createdAutomations).toHaveLength(0);
    expect(Array.from(h.automations.keys())).toEqual([oldAuto]);
    await closeHarness(h);
  });

  it("W166 stores a marker-listed but Get-missing candidate together with the verified create response", async () => {
    const h = await openHarness();
    const agent = await saveAgent(h, makeAgent({ name: "W166" }));
    const originalCreate = h.ctx.session.create;
    const originalList = h.ctx.session.list;
    const originalGet = h.ctx.session.get;
    let responseSid = "";
    const listedMissing = "session-w166-listed-missing";
    let created = false;
    h.ctx.session.create = async (input: any) => {
      const real = await originalCreate(input);
      const info = (real as any)?.data ?? real;
      responseSid = String(info.id);
      created = true;
      h.sessions.set(listedMissing, {
        ...cloneHost(info),
        id: listedMissing,
        title: listedMissing,
        metadata: { ...input?.metadata },
      } as any);
      return real;
    };
    h.ctx.session.list = async (arg: any) => {
      if (!created) return originalList(arg);
      return { data: [cloneHost(h.sessions.get(listedMissing))] } as any;
    };
    h.ctx.session.get = async (arg: any) => {
      if (arg?.sessionID === listedMissing) {
        throw Object.assign(new Error("W166 not found"), { status: 404 });
      }
      return originalGet(arg);
    };
    await expect(h.rpc("newChat", { id: agent.id })).rejects.toThrow(/unterschiedliche Session-Kandidaten|Erstellungsreparaturfall|nicht sicher/i);
    const creation = JSON.parse(await fs.readFile(path.join(h.dataDir, "session-creations.json"), "utf8"));
    expect(creation.items).toHaveLength(1);
    expect(creation.items[0].unknownCandidateIDs).toContain(listedMissing);
    expect(creation.items[0].candidateIDs).toContain(responseSid);
    expect(creation.items[0].conflict).toBe(true);
    expect(h.sessions.has(responseSid)).toBe(true);
    expect(h.sessions.has(listedMissing)).toBe(true);
    await closeHarness(h);
  });
});
