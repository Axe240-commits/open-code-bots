import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { AgentInput, AgentView, ListResult } from "../src/types.js";
import { createHarness, type Harness } from "./harness.js";
import { keepSingleRoutine } from "./single-routine.js";

// The code for the single routine from before the list; see src/single-routine.ts.
keepSingleRoutine([
  "K120 never validates an old ID against the new snapshot when a restored ID is also valid",
  "K121 stops a new routine/deletion replacement when the refreshed baseline reveals the previous marker attempt",
  "K122 adopts the marked new automation while safely removing the still-existing original old automation",
  "K124 keeps the old routine active when the host session was removed but the durable creation marker could not be cleared",
  "W161 updates updated and finalState consistently when adopting a marker-found automation after persist",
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
async function withPatch(
  name: "rename" | "rm" | "writeFile",
  wrapper: (original: (...args: any[]) => Promise<any>) => (...args: any[]) => Promise<any>,
  fn: () => Promise<void>,
): Promise<void> {
  const target = fs as any;
  const original = target[name];
  target[name] = wrapper(original);
  try {
    await fn();
  } finally {
    target[name] = original;
  }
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
describe("review25 K120-K124 and W161-W163", () => {
  it("K120 never validates an old ID against the new snapshot when a restored ID is also valid", async () => {
    for (const persisted of ["old", "new"] as const) {
      const base = await openHarness();
      const agent = await saveAgent(base, makeAgent({ name: "K120", routine: makeRoutine(true, "0 9 * * *", "Alt") }));
      const baseFiles = await dataFiles(base);
      const record = JSON.parse(baseFiles["agents.json"]).agents[0];
      const oldAuto = String(record.routine.automationId);
      const oldSession = String(record.sessionID);
      await closeHarness(base);
      const newSession = "session-k120-new";
      const restoredID = "aut-restored-k120";
      const newRoutine = makeRoutine(true, "0 15 * * *", "Neu");
      const oldRoutine = { ...record.routine, prompt: "Alt", automationName: "Agent-Routine: K120" };
      const restoredRoutine = {
        ...newRoutine,
        automationId: restoredID,
        automationName: "Agent-Routine: K120",
      };
      const snapOld = { sessionID: oldSession, sessionDirectory: record.sessionDirectory, previousSessions: [] };
      const snapNew = { sessionID: newSession, sessionDirectory: record.sessionDirectory, previousSessions: [] };
      const journal = {
        version: 3,
        txId: `tx-k120-${persisted}`,
        agentId: agent.id,
        createdAt: 1,
        oldRecord: { ...snapOld, routine: oldRoutine, name: "K120" },
        newRecord: { ...snapNew, routine: restoredRoutine, name: "K120" },
        oldAutomationId: oldAuto,
        newAutomationId: restoredID,
        createdRecord: null,
        recoveredOldAutomationId: restoredID,
      };
      const restoredAuto = snapshotAutomation({
        id: restoredID,
        name: "Agent-Routine: K120",
        trigger: newRoutine.trigger,
        action: { type: "prompt", prompt: "Neu", to: { session: newSession } },
      });
      const movedOld = snapshotAutomation({
        id: oldAuto,
        name: "Agent-Routine: K120",
        trigger: oldRoutine.trigger,
        action: { type: "prompt", prompt: "Alt", to: { session: newSession } },
      });
      const oldPersisted = { ...record, routine: oldRoutine };
      const newPersisted = {
        ...record,
        routine: restoredRoutine,
        sessionID: newSession,
        sessionDirectory: snapNew.sessionDirectory,
        previousSessions: [],
      };
      const text = JSON.stringify(journal, null, 2);
      const sessions = [
        { id: oldSession, agent: agent.id, title: "Alt", metadata: {}, location: { directory: record.sessionDirectory } },
        { id: newSession, agent: agent.id, title: "Neu", metadata: {}, location: { directory: record.sessionDirectory } },
      ];
      let h = await openHarness({
        files: {
          "agents.json": JSON.stringify({ version: 1, agents: [persisted === "old" ? oldPersisted : newPersisted] }, null, 2),
          [`routine-journals/${journal.txId}.json`]: text,
        },
        sessions,
        automations: [restoredAuto, movedOld],
        reservedSessionIDs: [oldSession, newSession],
        reservedAutomationIDs: [oldAuto, restoredID],
      });
      for (let round = 0; round < 2; round++) {
        const listed = (await h.rpc("list")) as unknown as ListResult;
        expect(listed.repairs?.some((repair) => repair.kind === "routine"), persisted).toBe(true);
        expect(h.automations.has(restoredID), persisted).toBe(true);
        expect(h.automations.has(oldAuto), persisted).toBe(true);
        expect(h.deletedAutomations, persisted).toEqual([]);
        expect(await fs.readFile(path.join(h.dataDir, "routine-journals", `${journal.txId}.json`), "utf8"), persisted).toBe(text);
        if (round === 0) h = await restartFrom(h);
      }
      await closeHarness(h);
    }
  });

  it("K121 stops a new routine/deletion replacement when the refreshed baseline reveals the previous marker attempt", async () => {
    // Routine recovery: [] first, [B] at refreshed baseline.
    {
      const base = await openHarness();
      const agent = await saveAgent(base, makeAgent({ name: "K121", routine: makeRoutine(true, "0 9 * * *", "Alt") }));
      const baseFiles = await dataFiles(base);
      const baseSessions = sessionsOf(base);
      const record = JSON.parse(baseFiles["agents.json"]).agents[0];
      const oldAuto = String(record.routine.automationId);
      await closeHarness(base);
      const marker = "aut-create-k121";
      const newRoutine = makeRoutine(true, "0 15 * * *", "Neu");
      const b = snapshotAutomation({
        id: "aut-b-k121",
        name: "Agent-Routine: K121",
        trigger: newRoutine.trigger,
        action: { type: "prompt", prompt: "Neu", to: { session: record.sessionID } },
        state: { agentSidebarCreateId: marker },
      });
      const snap = { sessionID: record.sessionID, sessionDirectory: record.sessionDirectory, previousSessions: [] };
      const journal = {
        version: 3,
        txId: "tx-k121-routine",
        agentId: agent.id,
        createdAt: 1,
        oldRecord: { ...snap, routine: record.routine, name: "K121" },
        newRecord: { ...snap, routine: newRoutine, name: "K121" },
        oldAutomationId: oldAuto,
        newAutomationId: null,
        createdRecord: null,
        recoveredOldAutomationId: null,
        baselineAutomationIDs: [oldAuto],
        automationCreateMarker: marker,
      };
      let h = await openHarness({
        files: {
          "agents.json": JSON.stringify({ version: 1, agents: [record] }, null, 2),
          "routine-journals/tx-k121-routine.json": JSON.stringify(journal, null, 2),
        },
        sessions: baseSessions,
        automations: [b],
        reservedSessionIDs: [String(record.sessionID)],
        reservedAutomationIDs: [oldAuto, b.id],
        automationListResponses: [[], [cloneHost(b)]],
      });
      const listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.txId === "tx-k121-routine")).toBe(true);
      expect(h.automations.has(b.id)).toBe(true);
      expect(h.createdAutomations).toHaveLength(0);
      h = await restartFrom(h, { reservedSessionIDs: [String(record.sessionID)], reservedAutomationIDs: [oldAuto, b.id] });
      await h.rpc("list");
      expect(Array.from(h.automations.keys())).toEqual([b.id]);
      expect(h.createdAutomations).toHaveLength(0);
      await closeHarness(h);
    }
    // Present-agent deletion recovery: [] [] [B] before the replacement baseline.
    {
      const sessionID = "session-k121";
      const txId = "tx-k121-delete";
      const routine = {
        enabled: true,
        trigger: { type: "cron", cron: "0 9 * * *" },
        prompt: "Rout",
        automationId: "aut-old-k121",
        automationName: "Agent-Routine: K121Del",
      };
      const snap = { sessionID, sessionDirectory: "/tmp/work", previousSessions: [] };
      const marker = "aut-create-k121-del";
      const b = snapshotAutomation({
        id: "aut-b-k121-del",
        name: "Agent-Routine: K121Del",
        trigger: routine.trigger,
        action: { type: "prompt", prompt: "Rout", to: { session: sessionID } },
        state: { agentSidebarCreateId: marker },
      });
      const record = storedAgent("lead-k121", "LeadK121", { routine, ...snap });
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
        automationDeletes: [{ automationId: "aut-old-k121", state: "confirmed" }],
        replacement: { agentId: record.id, routine, snapshot: snap, automationId: null, state: "planned" },
        replacementAutomationId: null,
        replacementSnapshot: snap,
        baselineAutomationIDs: [],
        automationCreateMarker: marker,
        teamSnapshots: [],
        agentSnapshot: record,
        oldAutomationSnapshot: { routine, snapshot: snap },
      };
      let h = await openHarness({
        files: {
          "agents.json": JSON.stringify({ version: 1, agents: [record] }, null, 2),
          [`deletion-intents/${txId}.json`]: JSON.stringify(intent, null, 2),
        },
        sessions: [{ id: sessionID, agent: record.id, title: "K121", metadata: {}, location: { directory: "/tmp/work" } }],
        automations: [b],
        reservedSessionIDs: [sessionID],
        reservedAutomationIDs: ["aut-old-k121", b.id],
        automationListResponses: [[], [], [cloneHost(b)]],
      });
      const listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.txId === txId)).toBe(true);
      expect(h.automations.has(b.id)).toBe(true);
      expect(h.createdAutomations).toHaveLength(0);
      h = await restartFrom(h, { reservedSessionIDs: [sessionID], reservedAutomationIDs: ["aut-old-k121", b.id] });
      await h.rpc("list");
      expect(Array.from(h.automations.keys())).toEqual([b.id]);
      expect(h.createdAutomations).toHaveLength(0);
      await closeHarness(h);
    }
  });

  it("K122 adopts the marked new automation while safely removing the still-existing original old automation", async () => {
    const base = await openHarness();
    const agent = await saveAgent(base, makeAgent({ name: "K122", routine: makeRoutine(true, "0 9 * * *", "Alt") }));
    const baseFiles = await dataFiles(base);
    const baseSessions = sessionsOf(base);
    const record = JSON.parse(baseFiles["agents.json"]).agents[0];
    const oldAuto = String(record.routine.automationId);
    await closeHarness(base);
    const marker = "aut-create-k122";
    const found = snapshotAutomation({
      id: "aut-found-k122",
      name: "Agent-Routine: K122",
      trigger: { type: "cron", cron: "0 15 * * *" },
      action: { type: "prompt", prompt: "Neu", to: { session: record.sessionID } },
      state: { agentSidebarCreateId: marker },
    });
    const oldLive = snapshotAutomation({
      id: oldAuto,
      name: "Agent-Routine: K122",
      trigger: record.routine.trigger,
      action: { type: "prompt", prompt: "Alt", to: { session: record.sessionID } },
    });
    const snap = { sessionID: record.sessionID, sessionDirectory: record.sessionDirectory, previousSessions: [] };
    const newRoutine = makeRoutine(true, "0 15 * * *", "Neu");
    const journal = {
      version: 3,
      txId: "tx-k122",
      agentId: agent.id,
      createdAt: 1,
      oldRecord: { ...snap, routine: record.routine, name: "K122" },
      newRecord: { ...snap, routine: newRoutine, name: "K122" },
      oldAutomationId: oldAuto,
      newAutomationId: null,
      createdRecord: null,
      recoveredOldAutomationId: null,
      baselineAutomationIDs: [oldAuto],
      automationCreateMarker: marker,
    };
    let h = await openHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [record] }, null, 2),
        "routine-journals/tx-k122.json": JSON.stringify(journal, null, 2),
      },
      sessions: baseSessions,
      automations: [oldLive, found],
      reservedSessionIDs: [String(record.sessionID)],
      reservedAutomationIDs: [oldAuto, found.id],
    });
    const listed = (await h.rpc("list")) as unknown as ListResult;
    expect(h.automations.has(found.id)).toBe(true);
    expect(h.createdAutomations).toHaveLength(0);
    const persisted = JSON.parse(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).agents[0];
    expect(persisted.routine?.automationId).toBe(found.id);
    expect(listed.repairs?.some((repair) => repair.kind === "routine")).toBe(false);
    expect(await fs.readdir(path.join(h.dataDir, "routine-journals")).catch(() => [])).toEqual([]);
    h = await restartFrom(h);
    await h.rpc("list");
    expect(Array.from(h.automations.keys())).toEqual([found.id]);
    expect(h.createdAutomations).toHaveLength(0);
    await closeHarness(h);
  });

  it("K123 never deletes sessions when automation deletion fails or the execution list fails", async () => {
    const makeIntent = () => {
      const routine = {
        ...makeRoutine(true, "0 9 * * *", "Rout"),
        automationId: "aut-k123",
        automationName: "Agent-Routine: Lead",
      };
      return {
        version: 2,
        txId: "tx-k123",
        kind: "agent",
        id: "lead-k123",
        createdAt: 1,
        phase: "preparing",
        entries: [{ path: "memory/lead-k123.md", state: "moved" }],
        deletedSessions: [],
        missingTeamSessions: [],
        sessionSteps: [{ sessionID: "session-k123", ownerKind: "agent", state: "planned" }],
        handoffSteps: [],
        sessionUpdates: [],
        automationDeletes: [{ automationId: "aut-k123", state: "planned" }],
        replacement: null,
        replacementAutomationId: null,
        replacementSnapshot: null,
        teamSnapshots: [],
        agentSnapshot: storedAgent("lead-k123", "Lead", { routine, sessionID: "session-k123", sessionDirectory: "/tmp/work" }),
        oldAutomationSnapshot: {
          routine,
          snapshot: { sessionID: "session-k123", sessionDirectory: "/tmp/work", previousSessions: [] },
        },
      };
    };
    const live = snapshotAutomation({
      id: "aut-k123",
      name: "Agent-Routine: Lead",
      action: { type: "prompt", prompt: "Rout", to: { session: "session-k123" } },
    });
    const variants: Array<{ name: string; options: Record<string, any> }> = [
      { name: "delete failure", options: { automationDeleteFailures: [{ error: new Error("K123 delete failed") }] } },
      { name: "second list failure", options: { automationListResponses: [[cloneHost(live)], { error: new Error("K123 list failed") }] } },
    ];
    for (const variant of variants) {
      const intent = makeIntent();
      const original = JSON.stringify(intent, null, 2);
      let h = await openHarness({
        files: {
          "agents.json": JSON.stringify({ version: 1, agents: [] }, null, 2),
          "deletion-intents/tx-k123.json": original,
          "deletion-trash/tx-k123/memory/lead-k123.md": "Sicherung K123",
        },
        sessions: [{ id: "session-k123", agent: "lead-k123", title: "Lead", metadata: {}, location: { directory: "/tmp/work" } }],
        automations: [live],
        reservedSessionIDs: ["session-k123"],
        reservedAutomationIDs: ["aut-k123"],
        ...variant.options,
      });
      const listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.txId === "tx-k123"), variant.name).toBe(true);
      expect(h.sessions.has("session-k123"), variant.name).toBe(true);
      expect(h.removedSessions, variant.name).toEqual([]);
      expect(h.automations.has("aut-k123"), variant.name).toBe(true);
      expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", "tx-k123.json"), "utf8"), variant.name).toBe(original);
      expect(await fs.readFile(path.join(h.dataDir, "deletion-trash", "tx-k123", "memory", "lead-k123.md"), "utf8"), variant.name).toBe("Sicherung K123");
      await closeHarness(h);
    }
  });

  it("K124 keeps the old routine active when the host session was removed but the durable creation marker could not be cleared", async () => {
    const h = await openHarness();
    const agent = await saveAgent(h, makeAgent({ name: "K124", routine: makeRoutine(true) }));
    const oldSession = String(agent.sessionID);
    await h.ctx.session.update({ sessionID: oldSession, archived: true } as any);
    const originalCreate = h.ctx.session.create;
    const originalAutoCreate = h.ctx.experimental.automation.create;
    const createdSessions: string[] = [];
    let autoFailed = false;
    let ownerWriteFailed = false;
    let markerCleanupFailed = false;
    h.ctx.session.create = async (input: any) => {
      const real = await originalCreate(input);
      createdSessions.push(String(((real as any)?.data ?? real).id));
      return real;
    };
    h.ctx.experimental.automation.create = async (payload: any) => {
      if (!autoFailed) {
        autoFailed = true;
        throw Object.assign(new Error("K124 Anlage kaputt"), { status: 400 });
      }
      return originalAutoCreate(payload);
    };
    await withPatch(
      "rename",
      (original) => async (from, to) => {
        if (autoFailed && String(to).endsWith("/session-owners.json")) {
          ownerWriteFailed = true;
          throw new Error("K124 Eigentümerdatei kaputt");
        }
        if (autoFailed && String(to).endsWith("/session-creations.json")) {
          markerCleanupFailed = true;
          throw new Error("K124 Markerbereinigung kaputt");
        }
        return original(from, to);
      },
      async () => {
        await expect(
          saveExisting(h, agent.id, makeAgent({ name: "K124", routine: makeRoutine(true, "0 15 * * *", "Neu") })),
        ).rejects.toThrow(/Routine|Reparatur|Session/i);
      },
    );
    expect(autoFailed).toBe(true);
    expect(ownerWriteFailed).toBe(true);
    expect(markerCleanupFailed).toBe(true);
    const files = await dataFiles(h);
    expect(Object.keys(files).some((name) => name.startsWith("routine-journals/"))).toBe(true);
    const diskAgent = JSON.parse(files["agents.json"]).agents.find((item: any) => item.id === agent.id);
    expect(diskAgent.routine?.enabled).toBe(true);
    let hr = h;
    for (let round = 0; round < 2; round++) {
      hr = await restartFrom(hr);
      const diskAfter = JSON.parse(await fs.readFile(path.join(hr.dataDir, "agents.json"), "utf8")).agents.find(
        (item: any) => item.id === agent.id,
      );
      expect(diskAfter.routine?.enabled, `round ${round}`).toBe(true);
      expect(diskAfter.routine?.prompt, `round ${round}`).toBe("Routine ausführen");
    }
    await closeHarness(hr);
  });

  it("W162 keeps the create-response ID together with all ambiguous marker-list candidates", async () => {
    const h = await openHarness();
    const agent = await saveAgent(h, makeAgent({ name: "W162" }));
    const originalCreate = h.ctx.session.create;
    const originalList = h.ctx.session.list;
    let responseSid = "";
    let created = false;
    const extraIDs = ["session-w162-s2", "session-w162-s3"];
    h.ctx.session.create = async (input: any) => {
      const real = await originalCreate(input);
      const info = (real as any)?.data ?? real;
      responseSid = String(info.id);
      created = true;
      for (const id of extraIDs) {
        h.sessions.set(id, {
          ...cloneHost(info),
          id,
          title: id,
          metadata: { ...input?.metadata },
        } as any);
      }
      return real;
    };
    h.ctx.session.list = async (arg: any) => {
      if (!created) return originalList(arg);
      return {
        data: extraIDs.map((id) => cloneHost(h.sessions.get(id))),
      } as any;
    };
    await expect(h.rpc("newChat", { id: agent.id })).rejects.toThrow(/unterschiedliche Session-Kandidaten|Erstellungsreparaturfall/);
    const creation = JSON.parse(await fs.readFile(path.join(h.dataDir, "session-creations.json"), "utf8"));
    expect(creation.items).toHaveLength(1);
    expect(creation.items[0].candidateIDs).toEqual(expect.arrayContaining([responseSid, ...extraIDs]));
    expect(h.sessions.has(responseSid)).toBe(true);
    // Restart with an empty list: S1 stays confirmed via Get and receives a durable repair.
    let hr = await restartFrom(h, {
      sessions: sessionsOf(h).filter((session) => !extraIDs.includes(String(session.id))),
      automations: automationsOf(h),
      reservedSessionIDs: [responseSid, ...extraIDs],
    });
    hr.ctx.session.list = async () => ({ data: [] } as any);
    await hr.rpc("list");
    const repairs = await dataFiles(hr);
    expect(repairs["session-repairs.json"] ?? "").toContain(responseSid);
    expect(hr.sessions.has(responseSid)).toBe(true);
    await closeHarness(hr);
  });

  it("W163 keeps a marker open when a unique current list hit is contradicted by a typed Get absence", async () => {
    const base = await openHarness();
    const agent = await saveAgent(base, makeAgent({ name: "W163" }));
    const files = await dataFiles(base);
    const sid = "session-w163";
    const marker = "session-create-w163";
    files["session-creations.json"] = JSON.stringify(
      {
        version: 1,
        items: [{ marker, kind: "agent", targetId: agent.id, directory: "/tmp/work", createdAt: 1 }],
      },
      null,
      2,
    );
    await closeHarness(base);
    const notFound = Object.assign(new Error("K163 not found"), { status: 404 });
    let h = await openHarness({
      files,
      sessions: [{ id: sid, agent: agent.id, title: "W163", metadata: { agentSidebarCreateId: marker }, location: { directory: "/tmp/work" } }],
      sessionGetFailures: [{ sessionID: sid, error: notFound }],
    });
    let creation = JSON.parse(await fs.readFile(path.join(h.dataDir, "session-creations.json"), "utf8"));
    expect(creation.items).toHaveLength(1);
    expect(creation.items[0].conflict).toBe(true);
    expect(creation.items[0].unknownCandidateIDs).toContain(sid);
    expect(h.sessions.has(sid)).toBe(true);
    h = await restartFrom(h);
    await h.rpc("list");
    const after = await dataFiles(h);
    creation = JSON.parse(after["session-creations.json"] ?? '{"items":[]}');
    const resolved = after["session-repairs.json"]?.includes(sid) ?? false;
    expect(creation.items.length > 0 || resolved).toBe(true);
    expect(h.sessions.has(sid)).toBe(true);
    await closeHarness(h);
  });
  it("W161 updates updated and finalState consistently when adopting a marker-found automation after persist", async () => {
    const base = await openHarness();
    const agent = await saveAgent(base, makeAgent({ name: "W161", routine: makeRoutine(true, "0 9 * * *", "Alt") }));
    const baseFiles = await dataFiles(base);
    const baseSessions = sessionsOf(base);
    const record = JSON.parse(baseFiles["agents.json"]).agents[0];
    const oldAuto = String(record.routine.automationId);
    await closeHarness(base);
    const marker = "aut-create-w161";
    const found = snapshotAutomation({
      id: "aut-found-w161",
      name: "Agent-Routine: W161",
      trigger: { type: "cron", cron: "0 15 * * *" },
      action: { type: "prompt", prompt: "Neu", to: { session: record.sessionID } },
      state: { agentSidebarCreateId: marker },
    });
    const snap = { sessionID: record.sessionID, sessionDirectory: record.sessionDirectory, previousSessions: [] };
    const newRoutine = makeRoutine(true, "0 15 * * *", "Neu");
    const updatedT2 = Number(record.updated) + 5000;
    const intended = {
      ...record,
      routine: { ...newRoutine, automationName: "Agent-Routine: W161" },
      updated: updatedT2,
    };
    const memory = baseFiles[`memory/${agent.id}.md`] ?? "";
    const journal = {
      version: 3,
      txId: "tx-w161",
      agentId: agent.id,
      createdAt: 1,
      oldRecord: { ...snap, routine: record.routine, name: "W161" },
      newRecord: { ...snap, routine: newRoutine, name: "W161" },
      oldAutomationId: oldAuto,
      newAutomationId: null,
      createdRecord: null,
      recoveredOldAutomationId: null,
      baselineAutomationIDs: [oldAuto],
      automationCreateMarker: marker,
      finalState: {
        record: intended,
        memoryHash: createHash("sha256").update(memory, "utf8").digest("hex"),
      },
    };
    const files = {
      ...baseFiles,
      "agents.json": JSON.stringify({ version: 1, agents: [record] }, null, 2),
      "routine-journals/tx-w161.json": JSON.stringify(journal, null, 2),
    };
    const originalRename = fs.rename;
    const originalRm = fs.rm;
    let journalWrites = 0;
    (fs as any).rename = async (from: any, to: any) => {
      if (String(to).includes("/routine-journals/") && String(to).endsWith(".json")) {
        journalWrites += 1;
        if (journalWrites > 2) throw new Error("W161 Journal-Write abgebrochen");
      }
      return originalRename(from, to);
    };
    (fs as any).rm = async (target: any, options: any) => {
      if (String(target).includes("/routine-journals/") && String(target).endsWith(".json")) {
        throw new Error("W161 Journal-Entfernung abgebrochen");
      }
      return originalRm(target, options);
    };
    let hp: Harness;
    try {
      hp = await openHarness({
        files,
        sessions: baseSessions,
        automations: [found],
        reservedSessionIDs: [String(record.sessionID)],
        reservedAutomationIDs: [oldAuto, found.id],
      });
      await hp.rpc("list");
    } finally {
      (fs as any).rename = originalRename;
      (fs as any).rm = originalRm;
    }
    const updated = JSON.parse(await fs.readFile(path.join(hp!.dataDir, "routine-journals", "tx-w161.json"), "utf8"));
    expect(updated.finalState.record.routine.automationId).toBe(found.id);
    expect(updated.finalState.record.updated).toBe(updatedT2);
    const persisted = JSON.parse(await fs.readFile(path.join(hp!.dataDir, "agents.json"), "utf8")).agents[0];
    expect(persisted.routine?.automationId).toBe(found.id);
    expect(persisted.updated).toBe(updatedT2);
    const hr = await restartFrom(hp!, {
      files: await dataFiles(hp!),
      sessions: sessionsOf(hp!),
      automations: automationsOf(hp!),
      reservedSessionIDs: [String(record.sessionID)],
      reservedAutomationIDs: [oldAuto, found.id],
    });
    const listed = (await hr.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((repair) => repair.kind === "routine")).toBe(false);
    expect(hr.automations.has(found.id)).toBe(true);
    expect(hr.createdAutomations).toHaveLength(0);
    expect(await fs.readdir(path.join(hr.dataDir, "routine-journals")).catch(() => [])).toEqual([]);
    await closeHarness(hr);
  });
});
