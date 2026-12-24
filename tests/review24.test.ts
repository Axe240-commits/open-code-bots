import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { AgentInput, AgentView, ListResult } from "../src/types.js";
import { createHarness, type Harness } from "./harness.js";
import { keepSingleRoutine } from "./single-routine.js";

// The code for the single routine from before the list; see src/single-routine.ts.
keepSingleRoutine([
  "K116 keeps a foreign automation when recoveredOldAutomationId is inconsistent and accepts a consistent restored state",
  "K117 keeps the old active routine after an owner write failure, failed removal and successfully saved repair",
  "K118 keeps a newly created agent journal open for unmarked, wrong-marker or contradictory recorded automation IDs",
  "W158 newChat rollback writes only parser-consistent journal states",
  "W160 updates the complete new snapshot before adopting a marker-found automation and completes after restart",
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
describe("review24 K116-K119 and W157-W160", () => {
  it("K116 keeps a foreign automation when recoveredOldAutomationId is inconsistent and accepts a consistent restored state", async () => {
    const base = await openHarness();
    const agent = await saveAgent(base, makeAgent({ name: "K116", routine: makeRoutine(true, "0 9 * * *", "Alt") }));
    const baseFiles = await dataFiles(base);
    const record = JSON.parse(baseFiles["agents.json"]).agents[0];
    const baseSessions = sessionsOf(base);
    const oldAuto = String(record.routine.automationId);
    await closeHarness(base);
    const snap = { sessionID: record.sessionID, sessionDirectory: record.sessionDirectory, previousSessions: [] };
    const foreign = snapshotAutomation({
      id: "aut-foreign-k116",
      name: "Agent-Routine: K116",
      trigger: record.routine.trigger,
      action: { type: "prompt", prompt: "Alt", to: { session: record.sessionID } },
    });
    for (const newKind of ["removed", "disabled"] as const) {
      const newRoutine =
        newKind === "disabled" ? { ...record.routine, enabled: false, automationId: null } : null;
      const persistedNew = { ...record, routine: newRoutine };
      const journal = {
        version: 3,
        txId: `tx-k116-${newKind}`,
        agentId: agent.id,
        createdAt: 1,
        oldRecord: { ...snap, routine: record.routine, name: "K116" },
        newRecord: { ...snap, routine: newRoutine, name: "K116" },
        oldAutomationId: oldAuto,
        newAutomationId: null,
        createdRecord: null,
        recoveredOldAutomationId: foreign.id,
      };
      const text = JSON.stringify(journal, null, 2);
      let h = await openHarness({
        files: {
          "agents.json": JSON.stringify({ version: 1, agents: [persistedNew] }, null, 2),
          [`routine-journals/${journal.txId}.json`]: text,
        },
        sessions: baseSessions,
        automations: [foreign],
        reservedSessionIDs: [String(record.sessionID)],
        reservedAutomationIDs: [oldAuto, foreign.id],
      });
      for (let round = 0; round < 2; round++) {
        const listed = (await h.rpc("list")) as unknown as ListResult;
        expect(listed.repairs?.some((repair) => repair.kind === "routine"), newKind).toBe(true);
        expect(h.automations.has(foreign.id), newKind).toBe(true);
        expect(h.deletedAutomations, newKind).toEqual([]);
        expect(await fs.readFile(path.join(h.dataDir, "routine-journals", `${journal.txId}.json`), "utf8"), newKind).toBe(text);
        if (round === 0) h = await restartFrom(h);
      }
      await closeHarness(h);
    }
    const restoredID = "aut-restored-k116";
    const restoredRoutine = {
      ...record.routine,
      automationId: restoredID,
      automationName: "Agent-Routine: K116",
    };
    const restoredAuto = snapshotAutomation({
      id: restoredID,
      name: "Agent-Routine: K116",
      trigger: record.routine.trigger,
      action: { type: "prompt", prompt: "Alt", to: { session: record.sessionID } },
    });
    const positive = {
      version: 3,
      txId: "tx-k116-positive",
      agentId: agent.id,
      createdAt: 1,
      oldRecord: { ...snap, routine: record.routine, name: "K116" },
      newRecord: { ...snap, routine: restoredRoutine, name: "K116" },
      oldAutomationId: oldAuto,
      newAutomationId: restoredID,
      createdRecord: null,
      recoveredOldAutomationId: restoredID,
    };
    const hp = await openHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [{ ...record, routine: restoredRoutine }] }, null, 2),
        "routine-journals/tx-k116-positive.json": JSON.stringify(positive, null, 2),
      },
      sessions: baseSessions,
      automations: [restoredAuto],
      reservedSessionIDs: [String(record.sessionID)],
      reservedAutomationIDs: [oldAuto, restoredID],
    });
    const listed = (await hp.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((repair) => repair.kind === "routine")).toBe(false);
    expect(hp.automations.has(restoredID)).toBe(true);
    await expect(fs.access(path.join(hp.dataDir, "routine-journals", "tx-k116-positive.json"))).rejects.toThrow();
    await closeHarness(hp);
  });

  it("K117 keeps the old active routine after an owner write failure, failed removal and successfully saved repair", async () => {
    const h = await openHarness();
    const agent = await saveAgent(h, makeAgent({ name: "K117", routine: makeRoutine(true) }));
    const oldSession = String(agent.sessionID);
    await h.ctx.session.update({ sessionID: oldSession, archived: true } as any);
    const originalCreate = h.ctx.session.create;
    const originalRemove = h.ctx.session.remove;
    const originalAutoCreate = h.ctx.experimental.automation.create;
    const createdSessions: string[] = [];
    let createSessionID = "";
    let autoFailed = false;
    let ownerWriteFailed = false;
    let restoreRemovalFailed = false;
    h.ctx.session.create = async (input: any) => {
      const real = await originalCreate(input);
      const sid = String(((real as any)?.data ?? real).id);
      createdSessions.push(sid);
      if (createdSessions.length >= 2) createSessionID = sid;
      return real;
    };
    h.ctx.session.remove = async (arg: any) => {
      if (createSessionID && arg?.sessionID === createSessionID) {
        restoreRemovalFailed = true;
        throw new Error("K117 Session-Entfernung kaputt");
      }
      return originalRemove(arg);
    };
    h.ctx.experimental.automation.create = async (payload: any) => {
      if (!autoFailed) {
        autoFailed = true;
        throw Object.assign(new Error("K117 Automationsanlage kaputt"), { status: 400 });
      }
      return originalAutoCreate(payload);
    };
    await withPatch(
      "rename",
      (original) => async (from, to) => {
        if (autoFailed && String(to).endsWith("/session-owners.json")) {
          ownerWriteFailed = true;
          throw new Error("K117 Eigentümerdatei kaputt");
        }
        return original(from, to);
      },
      async () => {
        await expect(
          saveExisting(h, agent.id, makeAgent({ name: "K117", routine: makeRoutine(true, "0 15 * * *", "Neu") })),
        ).rejects.toThrow(/Routine|Reparatur|offen/i);
      },
    );
    h.ctx.session.remove = originalRemove;
    expect(autoFailed).toBe(true);
    expect(ownerWriteFailed).toBe(true);
    expect(restoreRemovalFailed).toBe(true);
    expect(createSessionID).toBeTruthy();
    const files = await dataFiles(h);
    expect(files["session-repairs.json"] ?? "").toContain(createSessionID);
    expect(files["session-creations.json"] ?? "").not.toContain(createSessionID);
    expect(Object.keys(files).some((name) => name.startsWith("routine-journals/"))).toBe(true);
    const diskAgent = JSON.parse(files["agents.json"]).agents.find((item: any) => item.id === agent.id);
    expect(diskAgent.routine?.enabled).toBe(true);
    expect(diskAgent.routine?.automationId).toBe(agent.routine?.automationId);
    let hr = h;
    for (let round = 0; round < 2; round++) {
      hr = await restartFrom(hr);
      const diskAfter = JSON.parse(await fs.readFile(path.join(hr.dataDir, "agents.json"), "utf8")).agents.find(
        (item: any) => item.id === agent.id,
      );
      expect(diskAfter.routine?.enabled, `round ${round}`).toBe(true);
      expect(hr.sessions.has(createSessionID), `round ${round}`).toBe(true);
      const listing = await dataFiles(hr);
      expect(listing["session-repairs.json"] ?? "").toContain(createSessionID);
      expect(listing["session-creations.json"] ?? "").not.toContain(createSessionID);
    }
    await closeHarness(hr);
  });

  it("K118 keeps a newly created agent journal open for unmarked, wrong-marker or contradictory recorded automation IDs", async () => {
    for (const mode of ["unmarked", "wrongMarker", "wrongRecordedID"] as const) {
      const base = await openHarness();
      const agent = await saveAgent(base, makeAgent({ name: "K118", routine: makeRoutine(true, "0 9 * * *", "Neu") }));
      const baseFiles = await dataFiles(base);
      const baseSessions = sessionsOf(base);
      const record = JSON.parse(baseFiles["agents.json"]).agents[0];
      const oldAuto = String(record.routine.automationId);
      await closeHarness(base);
      const marker = "aut-create-k118";
      const actual = snapshotAutomation({
        id: "aut-own-k118",
        name: "Agent-Routine: K118",
        trigger: record.routine.trigger,
        action: { type: "prompt", prompt: "Neu", to: { session: record.sessionID } },
        ...(mode === "unmarked" ? {} : { state: { agentSidebarCreateId: mode === "wrongMarker" ? "aut-create-other" : marker } }),
      });
      const snap = { sessionID: record.sessionID, sessionDirectory: record.sessionDirectory, previousSessions: [] };
      const created = { ...record, routine: null };
      delete (created as any).sessionID;
      delete (created as any).sessionDirectory;
      const journal = {
        version: 3,
        txId: `tx-k118-${mode.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase())}`,
        agentId: agent.id,
        createdAt: 1,
        oldRecord: { ...snap, routine: null, name: "K118" },
        newRecord: { ...snap, routine: makeRoutine(true, "0 9 * * *", "Neu"), name: "K118" },
        oldAutomationId: null,
        newAutomationId: mode === "wrongRecordedID" ? "aut-recorded-other-k118" : null,
        createdRecord: created,
        recoveredOldAutomationId: null,
        baselineAutomationIDs: [],
        automationCreateMarker: marker,
      };
      const text = JSON.stringify(journal, null, 2);
      let h = await openHarness({
        files: {
          "agents.json": JSON.stringify({ version: 1, agents: [] }, null, 2),
          [`routine-journals/${journal.txId}.json`]: text,
        },
        sessions: baseSessions,
        automations: [actual],
        reservedSessionIDs: [String(record.sessionID)],
        reservedAutomationIDs: [oldAuto, actual.id, "aut-recorded-other-k118"],
      });
      for (let round = 0; round < 2; round++) {
        const listed = (await h.rpc("list")) as unknown as ListResult;
        expect(listed.repairs?.some((repair) => repair.txId === journal.txId), mode).toBe(true);
        expect(h.automations.size, mode).toBe(1);
        expect(h.automations.has(actual.id), mode).toBe(true);
        expect(h.createdAutomations, mode).toHaveLength(0);
        expect(await fs.readFile(path.join(h.dataDir, "routine-journals", `${journal.txId}.json`), "utf8"), mode).toBe(text);
        if (round === 0) h = await restartFrom(h);
      }
      await closeHarness(h);
    }
  });

  it("K119 preserves absent-agent journal, backup, replacement and target session across changing list responses", async () => {
    const sessionID = "session-k119";
    const txId = "tx-k119";
    const routine = {
      enabled: true,
      trigger: { type: "cron", cron: "0 9 * * *" },
      prompt: "Rout",
      automationId: "aut-old-k119",
      automationName: "Agent-Routine: K119",
    };
    const snap = { sessionID, sessionDirectory: "/tmp/work", previousSessions: [] };
    const marker = "aut-create-k119";
    const replacement = snapshotAutomation({
      id: "aut-repl-k119",
      name: "Agent-Routine: K119",
      trigger: routine.trigger,
      action: { type: "prompt", prompt: "Rout", to: { session: sessionID } },
      state: { agentSidebarCreateId: marker },
    });
    const intent = {
      version: 2,
      txId,
      kind: "agent",
      id: "lead-k119",
      createdAt: 1,
      phase: "preparing",
      entries: [{ path: "memory/lead-k119.md", state: "moved" }],
      deletedSessions: [],
      missingTeamSessions: [],
      sessionSteps: [{ sessionID, ownerKind: "agent", state: "planned" }],
      handoffSteps: [],
      sessionUpdates: [],
      automationDeletes: [{ automationId: "aut-old-k119", state: "confirmed" }],
      replacement: { agentId: "lead-k119", routine, snapshot: snap, automationId: null, state: "planned" },
      replacementAutomationId: null,
      replacementSnapshot: snap,
      baselineAutomationIDs: [],
      automationCreateMarker: marker,
      teamSnapshots: [],
      agentSnapshot: storedAgent("lead-k119", "LeadK119", { routine, ...snap }),
      oldAutomationSnapshot: { routine, snapshot: snap },
    };
    const original = JSON.stringify(intent, null, 2);
    const sequences: Array<Array<any>> = [
      [[], [replacement], [replacement], []],
      [[], [], [replacement], []],
      [[], [], [], [replacement]],
      [[], { error: new Error("K119 Listenfehler") }, [replacement], []],
    ];
    for (const sequence of sequences) {
      let h = await openHarness({
        files: {
          "agents.json": JSON.stringify({ version: 1, agents: [] }, null, 2),
          [`deletion-intents/${txId}.json`]: original,
          [`deletion-trash/${txId}/memory/lead-k119.md`]: "Sicherung K119",
        },
        sessions: [{ id: sessionID, agent: "lead-k119", title: "K119", metadata: {}, location: { directory: "/tmp/work" } }],
        automations: [replacement],
        reservedAutomationIDs: ["aut-old-k119", replacement.id],
        reservedSessionIDs: [sessionID],
        automationListResponses: sequence.map((item) => (Array.isArray(item) ? item.map((x) => cloneHost(x)) : item)),
      });
      for (let round = 0; round < 2; round++) {
        const listed = (await h.rpc("list")) as unknown as ListResult;
        expect(listed.repairs?.some((repair) => repair.txId === txId)).toBe(true);
        expect(h.automations.has(replacement.id)).toBe(true);
        expect(h.sessions.has(sessionID)).toBe(true);
        expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${txId}.json`), "utf8")).toBe(original);
        expect(await fs.readFile(path.join(h.dataDir, "deletion-trash", txId, "memory", "lead-k119.md"), "utf8")).toBe("Sicherung K119");
        if (round === 0) h = await restartFrom(h);
      }
      await closeHarness(h);
    }
    // Positive control: permanent confirmed absence allows cleanup.
    const hp = await openHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [] }, null, 2),
        [`deletion-intents/${txId}.json`]: original,
        [`deletion-trash/${txId}/memory/lead-k119.md`]: "Sicherung K119",
      },
      sessions: [{ id: sessionID, agent: "lead-k119", title: "K119", metadata: {}, location: { directory: "/tmp/work" } }],
      automations: [],
      reservedAutomationIDs: ["aut-old-k119"],
      reservedSessionIDs: [sessionID],
      automationListResponses: [[], [], [], [], [], [], []],
    });
    await hp.rpc("list");
    expect(await fs.readdir(path.join(hp.dataDir, "deletion-intents")).catch(() => [])).toEqual([]);
    expect(hp.sessions.has(sessionID)).toBe(false);
    expect(await fs.readFile(path.join(hp.dataDir, "deletion-trash", txId, "memory", "lead-k119.md"), "utf8").catch(() => "gone")).toBe("gone");
    await closeHarness(hp);
  });

  it("W157 rechecks every stored confirmed candidate individually after restart and keeps multiple confirmed candidates open", async () => {
    const h = await openHarness();
    const agent = await saveAgent(h, makeAgent({ name: "W157" }));
    let secondSid = "";
    const originalCreate = h.ctx.session.create;
    const originalList = h.ctx.session.list;
    const originalGet = h.ctx.session.get;
    let createdSid = "";
    h.ctx.session.create = async (input: any) => {
      const real = await originalCreate(input);
      const info = (real as any)?.data ?? real;
      createdSid = String(info.id);
      secondSid = "session-second-w157";
      h.sessions.set(secondSid, {
        ...cloneHost(info),
        id: secondSid,
        title: "Zweiter Kandidat",
        metadata: { agentSidebarCreateId: input?.metadata?.agentSidebarCreateId },
      } as any);
      return real;
    };
    h.ctx.session.list = async (arg: any) => {
      if (createdSid) {
        const first = h.sessions.get(createdSid);
        const second = h.sessions.get(secondSid);
        return { data: [cloneHost(first), cloneHost(second)] } as any;
      }
      return originalList(arg);
    };
    h.ctx.session.get = async (arg: any) => {
      if (arg?.sessionID === secondSid) {
        const real = await originalGet(arg);
        return real;
      }
      return originalGet(arg);
    };
    await expect(h.rpc("newChat", { id: agent.id })).rejects.toThrow(/unterschiedliche Session-Kandidaten|Erstellungsreparaturfall/);
    let creation = JSON.parse(await fs.readFile(path.join(h.dataDir, "session-creations.json"), "utf8"));
    expect(creation.items[0].candidateIDs).toEqual(expect.arrayContaining([createdSid, secondSid]));
    // On restart the host list is empty, but stored candidateIDs are still verified via get.
    let hr = await restartFrom(h, {
      sessions: sessionsOf(h),
      automations: automationsOf(h),
      reservedSessionIDs: [createdSid, secondSid],
    });
    hr.ctx.session.list = async () => ({ data: [] } as any);
    for (let round = 0; round < 2; round++) {
      const listed = (await hr.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.kind === "session")).toBe(true);
      creation = JSON.parse(await fs.readFile(path.join(hr.dataDir, "session-creations.json"), "utf8"));
      expect(creation.items).toHaveLength(1);
      expect(creation.items[0].candidateIDs).toEqual(expect.arrayContaining([createdSid, secondSid]));
      expect(creation.items[0].conflict).toBe(true);
      expect(hr.sessions.has(createdSid)).toBe(true);
      expect(hr.sessions.has(secondSid)).toBe(true);
      expect(hr.removedSessions).toEqual([]);
      if (round === 0) {
        hr = await restartFrom(hr, { reservedSessionIDs: [createdSid, secondSid] });
        hr.ctx.session.list = async () => ({ data: [] } as any);
      }
    }
    await closeHarness(hr);
  });

  it("W158 newChat rollback writes only parser-consistent journal states", async () => {
    const h = await openHarness();
    const agent = await saveAgent(h, makeAgent({ name: "W158", routine: makeRoutine(true) }));
    const oldAuto = String(agent.routine?.automationId);
    const captured: any[] = [];
    const originalRename = fs.rename;
    (fs as any).rename = async (from: any, to: any) => {
      const result = await originalRename(from, to);
      if (String(to).includes("/routine-journals/") && String(to).endsWith(".json")) {
        try {
          captured.push(JSON.parse(await fs.readFile(String(to), "utf8")));
        } catch {
          // ignore
        }
      }
      return result;
    };
    let failed = false;
    try {
      h.ctx.experimental.automation.create = async () => {
        throw new Error("W158 Anlage kaputt");
      };
      await expect(h.rpc("newChat", { id: agent.id })).rejects.toThrow();
      failed = true;
    } finally {
      (fs as any).rename = originalRename;
    }
    expect(failed).toBe(true);
    expect(captured.length).toBeGreaterThanOrEqual(3);
    for (const journal of captured) {
      if (journal.newAutomationId === null) {
        expect(journal.newRecord?.routine?.automationId ?? null).toBeNull();
      } else {
        expect(journal.newRecord?.routine?.automationId).toBe(journal.newAutomationId);
      }
      if (journal.oldAutomationId) {
        expect(journal.oldRecord?.routine?.automationId).toBe(journal.oldAutomationId);
      }
    }
    expect(captured.some((journal) => journal.newAutomationId === null && journal.newRecord?.routine?.automationId === null)).toBe(true);
    void oldAuto;
    await closeHarness(h);
  });

  it("W159 classifies paused own-marker replacements before deletion rollback creates another automation", async () => {
    const sessionID = "session-w159";
    const txId = "tx-w159";
    const routine = {
      enabled: true,
      trigger: { type: "cron", cron: "0 9 * * *" },
      prompt: "Rout",
      automationId: "aut-old-w159",
      automationName: "Agent-Routine: W159",
    };
    const snap = { sessionID, sessionDirectory: "/tmp/work", previousSessions: [] };
    const marker = "aut-create-w159";
    const paused = snapshotAutomation({
      id: "aut-paused-w159",
      name: "Abweichender Name",
      status: "paused",
      trigger: routine.trigger,
      action: { type: "prompt", prompt: "Anders", to: { session: sessionID } },
      state: { agentSidebarCreateId: marker },
    });
    const record = storedAgent("lead-w159", "LeadW159", { routine, ...snap });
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
      automationDeletes: [{ automationId: "aut-old-w159", state: "confirmed" }],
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
      sessions: [{ id: sessionID, agent: record.id, title: "W159", metadata: {}, location: { directory: "/tmp/work" } }],
      automations: [paused],
      reservedAutomationIDs: ["aut-old-w159", paused.id],
      reservedSessionIDs: [sessionID],
    });
    for (let round = 0; round < 2; round++) {
      const listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.txId === txId)).toBe(true);
      expect(h.automations.has(paused.id)).toBe(true);
      expect(h.createdAutomations).toHaveLength(0);
      expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${txId}.json`), "utf8")).toBe(original);
      if (round === 0) h = await restartFrom(h);
    }
    await closeHarness(h);
  });

  it("W160 updates the complete new snapshot before adopting a marker-found automation and completes after restart", async () => {
    const base = await openHarness();
    const agent = await saveAgent(base, makeAgent({ name: "W160", routine: makeRoutine(true, "0 9 * * *", "Alt") }));
    const baseFiles = await dataFiles(base);
    const baseSessions = sessionsOf(base);
    const record = JSON.parse(baseFiles["agents.json"]).agents[0];
    const oldAuto = String(record.routine.automationId);
    await closeHarness(base);
    const marker = "aut-create-w160";
    const found = snapshotAutomation({
      id: "aut-found-w160",
      name: "Agent-Routine: W160",
      trigger: { type: "cron", cron: "0 15 * * *" },
      action: { type: "prompt", prompt: "Neu", to: { session: record.sessionID } },
      state: { agentSidebarCreateId: marker },
    });
    const snap = { sessionID: record.sessionID, sessionDirectory: record.sessionDirectory, previousSessions: [] };
    const newRoutine = makeRoutine(true, "0 15 * * *", "Neu");
    const journal = {
      version: 3,
      txId: "tx-w160",
      agentId: agent.id,
      createdAt: 1,
      oldRecord: { ...snap, routine: record.routine, name: "W160" },
      newRecord: { ...snap, routine: newRoutine, name: "W160" },
      oldAutomationId: oldAuto,
      newAutomationId: null,
      createdRecord: null,
      recoveredOldAutomationId: null,
      baselineAutomationIDs: [oldAuto],
      automationCreateMarker: marker,
    };
    const files = {
      "agents.json": JSON.stringify({ version: 1, agents: [record] }, null, 2),
      "routine-journals/tx-w160.json": JSON.stringify(journal, null, 2),
    };
    const originalRename = fs.rename;
    const originalRm = fs.rm;
    let journalWrites = 0;
    (fs as any).rename = async (from: any, to: any) => {
      if (String(to).includes("/routine-journals/") && String(to).endsWith(".json")) {
        journalWrites += 1;
        if (journalWrites > 2) throw new Error("W160 Journal-Write nach Persistierung abgebrochen");
      }
      return originalRename(from, to);
    };
    (fs as any).rm = async (target: any, options: any) => {
      if (String(target).includes("/routine-journals/") && String(target).endsWith(".json")) {
        throw new Error("W160 Journal-Entfernung abgebrochen");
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
    const updatedJournal = JSON.parse(await fs.readFile(path.join(hp!.dataDir, "routine-journals", "tx-w160.json"), "utf8"));
    expect(updatedJournal.newAutomationId).toBe(found.id);
    expect(updatedJournal.newRecord.routine.automationId).toBe(found.id);
    expect(updatedJournal.newRecord.routine.automationName).toBe("Agent-Routine: W160");
    const persisted = JSON.parse(await fs.readFile(path.join(hp!.dataDir, "agents.json"), "utf8")).agents[0];
    expect(persisted.routine?.automationId).toBe(found.id);
    let hr = await restartFrom(hp!, {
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
