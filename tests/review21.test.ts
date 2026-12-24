import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { AgentInput, AgentView, ListResult } from "../src/types.js";
import { createHarness, type Harness } from "./harness.js";
import { keepSingleRoutine } from "./single-routine.js";

// The code for the single routine from before the list; see src/single-routine.ts.
keepSingleRoutine([
  "K104 restores the old routine after a failed agents.json persist with archived session",
  "K105 validates direct replacement IDs against the creation marker and nested baseline IDs",
  "K106 keeps old routines out of a permanently disabled state when a pending marker blocks recovery or routine-save rollback",
  "K107 keeps the replacement session and ownership proof when restoration automation outcome is unconfirmed",
  "W141 checks recoveredOldAutomationId, finalState marker and completed provenance",
  "W143 detects mixed-status duplicate markers and conflicting direct/listed session candidates",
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


describe("review21 K105-K107 and W141-W146", () => {
  it("K105 validates direct replacement IDs against the creation marker and nested baseline IDs", async () => {
    for (const markerCase of ["wrong marker", "missing marker", "valid marker"] as const) {
      const base = await openHarness();
      const agent = await saveAgent(
        base,
        makeAgent({ name: "K105", routine: makeRoutine(true, "0 9 * * *", "Shared") }),
      );
      const baseFiles = await dataFiles(base);
      const baseSessions = sessionsOf(base);
      const record = JSON.parse(baseFiles["agents.json"]).agents[0];
      await closeHarness(base);
      const newSessionID = "session-k105-new";
      const marker = "aut-create-k105";
      const candidate = snapshotAutomation({
        id: "aut-k105-cand",
        name: "Agent-Routine: K105",
        trigger: record.routine.trigger,
        action: { type: "prompt", prompt: "Shared", to: { session: newSessionID } },
        ...(markerCase === "wrong marker"
          ? { state: { agentSidebarCreateId: "aut-create-other" } }
          : markerCase === "valid marker"
            ? { state: { agentSidebarCreateId: marker } }
            : {}),
      });
      const txId = `tx-k105-${markerCase.replace(/\s+/g, "-")}`;
      const intent = {
        version: 2,
        txId,
        kind: "agent",
        id: agent.id,
        createdAt: 1,
        phase: "preparing",
        entries: [],
        deletedSessions: [],
        missingTeamSessions: [],
        sessionSteps: [],
        handoffSteps: [],
        sessionUpdates: [],
        automationDeletes: [],
        replacement: null,
        replacementAutomationId: candidate.id,
        replacementSnapshot: {
          sessionID: newSessionID,
          sessionDirectory: "/tmp/work",
          previousSessions: [],
        },
        baselineAutomationIDs: [],
        automationCreateMarker: marker,
        teamSnapshots: [],
        agentSnapshot: record,
        oldAutomationSnapshot: {
          routine: record.routine,
          snapshot: {
            sessionID: record.sessionID,
            sessionDirectory: record.sessionDirectory,
            previousSessions: [...record.previousSessions],
          },
        },
      };
      const original = JSON.stringify(intent, null, 2);
      let h = await openHarness({
        files: {
          "agents.json": baseFiles["agents.json"],
          [`deletion-intents/${txId}.json`]: original,
        },
        sessions: [
          ...baseSessions,
          { id: newSessionID, agent: agent.id, title: "Neu", metadata: {}, location: { directory: "/tmp/work" } },
        ],
        automations: [candidate],
        reservedAutomationIDs: [candidate.id],
        reservedSessionIDs: [String(record.sessionID), newSessionID],
      });
      for (let round = 0; round < 2; round++) {
        const listed = (await h.rpc("list")) as unknown as ListResult;
        if (markerCase === "valid marker") {
          expect(listed.repairs?.some((repair) => repair.txId === txId)).toBe(false);
          const view = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
          expect(view.routine?.automationId).toBe(candidate.id);
          expect(view.sessionID).toBe(newSessionID);
        } else {
          expect(listed.repairs?.some((repair) => repair.txId === txId), markerCase).toBe(true);
          expect(h.automations.has(candidate.id)).toBe(true);
          expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${txId}.json`), "utf8")).toBe(original);
          const view = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
          expect(view.routine?.automationId).not.toBe(candidate.id);
          expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).toBe(baseFiles["agents.json"]);
        }
        if (round === 0) h = await restartFrom(h);
      }
      await closeHarness(h);
    }

    // nested replacement ID inside the baseline is a binding conflict
    {
      const base = await openHarness();
      const agent = await saveAgent(
        base,
        makeAgent({ name: "K105Nested", routine: makeRoutine(true, "0 9 * * *", "Shared") }),
      );
      const baseFiles = await dataFiles(base);
      const baseSessions = sessionsOf(base);
      const record = JSON.parse(baseFiles["agents.json"]).agents[0];
      await closeHarness(base);
      const newSessionID = "session-k105-nested";
      const nestedID = "aut-nested-k105";
      const snapshot = (sessionID: string) => ({
        sessionID,
        sessionDirectory: record.sessionDirectory,
        previousSessions: [...record.previousSessions],
      });
      const txId = "tx-k105-nested";
      const intent = {
        version: 2,
        txId,
        kind: "agent",
        id: agent.id,
        createdAt: 1,
        phase: "preparing",
        entries: [],
        deletedSessions: [],
        missingTeamSessions: [],
        sessionSteps: [],
        handoffSteps: [],
        sessionUpdates: [],
        automationDeletes: [],
        replacement: {
          agentId: agent.id,
          routine: record.routine,
          snapshot: snapshot(newSessionID),
          automationId: nestedID,
          state: "confirmed",
        },
        replacementAutomationId: null,
        replacementSnapshot: snapshot(newSessionID),
        baselineAutomationIDs: [nestedID],
        automationCreateMarker: "aut-create-k105",
        teamSnapshots: [],
        agentSnapshot: record,
        oldAutomationSnapshot: { routine: record.routine, snapshot: snapshot(record.sessionID) },
      };
      const original = JSON.stringify(intent, null, 2);
      const h = await openHarness({
        files: {
          "agents.json": baseFiles["agents.json"],
          [`deletion-intents/${txId}.json`]: original,
        },
        sessions: [
          ...baseSessions,
          { id: newSessionID, agent: agent.id, title: "Neu", metadata: {}, location: { directory: "/tmp/work" } },
        ],
        automations: [
          snapshotAutomation({
            id: nestedID,
            name: "Agent-Routine: K105Nested",
            trigger: record.routine.trigger,
            action: { type: "prompt", prompt: "Shared", to: { session: newSessionID } },
            state: { agentSidebarCreateId: "aut-create-k105" },
          }),
        ],
        reservedAutomationIDs: [nestedID],
        reservedSessionIDs: [String(record.sessionID), newSessionID],
      });
      expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.txId === txId)).toBe(true);
      expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${txId}.json`), "utf8")).toBe(original);
      expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).toBe(baseFiles["agents.json"]);
      await closeHarness(h);
    }
  });

  it("K106 keeps old routines out of a permanently disabled state when a pending marker blocks recovery or routine-save rollback", async () => {
    // startup recovery: blocked replacement creation keeps the old active routine and journal
    {
      const base = await openHarness();
      const agent = await saveAgent(base, makeAgent({ name: "K106Startup", routine: makeRoutine(true) }));
      const oldSession = String(agent.sessionID);
      const oldAutomation = String(agent.routine?.automationId);
      const baseFiles = await dataFiles(base);
      const sessions = sessionsOf(base).map((session) =>
        session.id === oldSession ? { ...session, archived: true, time: { created: 1, archived: 2 } } : session,
      );
      await closeHarness(base);
      const snapshot = {
        sessionID: oldSession,
        sessionDirectory: JSON.parse(baseFiles["agents.json"]).agents[0].sessionDirectory,
        previousSessions: [],
      };
      const oldRoutine = JSON.parse(baseFiles["agents.json"]).agents[0].routine;
      const journal = {
        version: 3,
        txId: "tx-k106-startup",
        agentId: agent.id,
        createdAt: 1,
        oldRecord: { ...snapshot, routine: oldRoutine, name: "K106Startup" },
        newRecord: {
          ...snapshot,
          routine: makeRoutine(true, "0 9 * * *", "Neu"),
          name: "K106Startup",
        },
        oldAutomationId: oldAutomation,
        newAutomationId: null,
        createdRecord: null,
        recoveredOldAutomationId: null,
        baselineAutomationIDs: [],
        automationCreateMarker: "aut-create-k106",
      };
      const pending = {
        version: 1,
        items: [
          {
            marker: "session-create-k106",
            kind: "agent",
            targetId: agent.id,
            directory: snapshot.sessionDirectory,
            createdAt: 1,
          },
        ],
      };
      const original = JSON.stringify(journal, null, 2);
      let h = await openHarness({
        files: {
          "agents.json": baseFiles["agents.json"],
          "routine-journals/tx-k106-startup.json": original,
          "session-creations.json": JSON.stringify(pending, null, 2),
        },
        sessions,
        automations: [],
        reservedAutomationIDs: [oldAutomation],
        reservedSessionIDs: [oldSession],
      });
      for (let round = 0; round < 2; round++) {
        const diskAgents = JSON.parse(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8"));
        const diskAgent = diskAgents.agents.find((item: any) => item.id === agent.id);
        expect(diskAgent.routine?.enabled).toBe(true);
        const files = await dataFiles(h);
        const journals = Object.keys(files).filter((name) => name.startsWith("routine-journals/"));
        if (journals.length > 0) {
          const listed = (await h.rpc("list")) as unknown as ListResult;
          expect(listed.repairs?.some((repair) => repair.kind === "routine")).toBe(true);
        } else {
          const view = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
          expect(view.routine?.enabled).toBe(true);
        }
        if (round === 0) h = await restartFrom(h);
      }
      await closeHarness(h);
    }

    // routine-save combined failure leaves pending marker, old routine and journal open
    {
      const h = await openHarness();
      const agent = await saveAgent(h, makeAgent({ name: "K106Save", routine: makeRoutine(true) }));
      const oldSession = String(agent.sessionID);
      await h.ctx.session.update({ sessionID: oldSession, archived: true } as any);
      const originalCreate = h.ctx.experimental.automation.create;
      let createFailed = false;
      h.ctx.experimental.automation.create = async (payload: any) => {
        if (!createFailed) {
          createFailed = true;
          throw new Error("K106 neue Automation kaputt");
        }
        return originalCreate(payload);
      };
      const originalRemove = h.ctx.session.remove;
      h.ctx.session.remove = async (arg: any) => {
        if (String(arg?.sessionID) !== oldSession) throw new Error("K106 Session cleanup kaputt");
        return originalRemove(arg);
      };
      await withPatch(
        "rename",
        (original) => async (from, to) => {
          if (String(to).endsWith("/session-repairs.json")) {
            throw new Error("K106 Reparaturdatei kaputt");
          }
          return original(from, to);
        },
        async () => {
          await expect(
            saveExisting(h, agent.id, makeAgent({ name: "K106Save", routine: makeRoutine(true, "0 15 * * *", "Neu") })),
          ).rejects.toThrow(/Routine|Reparatur|offen/i);
        },
      );
      h.ctx.session.remove = originalRemove;
      expect(createFailed).toBe(true);
      const creation = JSON.parse(await fs.readFile(path.join(h.dataDir, "session-creations.json"), "utf8"));
      expect(creation.items.length).toBeGreaterThanOrEqual(1);
      const diskAgent = JSON.parse(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).agents.find(
        (item: any) => item.id === agent.id,
      );
      expect(diskAgent.routine?.enabled).toBe(true);
      const view = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
      expect(view.routine?.enabled).toBe(true);
      const listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.kind === "routine")).toBe(true);
      let h2 = await restartFrom(h);
      for (let round = 0; round < 2; round++) {
        const listed2 = (await h2.rpc("list")) as unknown as ListResult;
        expect(listed2.repairs?.some((repair) => repair.kind === "routine")).toBe(true);
        const view2 = (await h2.rpc("get", { id: agent.id })) as unknown as AgentView;
        expect(view2.routine?.enabled).toBe(true);
        const disk2 = JSON.parse(await fs.readFile(path.join(h2.dataDir, "agents.json"), "utf8")).agents.find(
          (item: any) => item.id === agent.id,
        );
        expect(disk2.routine?.enabled).toBe(true);
        if (round === 0) h2 = await restartFrom(h2);
      }
      await closeHarness(h2);
    }
  });

  it("K107 keeps the replacement session and ownership proof when restoration automation outcome is unconfirmed", async () => {
    const h = await openHarness();
    const agent = await saveAgent(h, makeAgent({ name: "K107", routine: makeRoutine(true) }));
    const oldSession = String(agent.sessionID);
    await h.ctx.session.update({ sessionID: oldSession, archived: true } as any);
    const originalCreate = h.ctx.experimental.automation.create;
    const originalList = h.ctx.experimental.automation.list;
    let createCalls = 0;
    let failPostList = false;
    h.ctx.experimental.automation.create = async (payload: any) => {
      createCalls += 1;
      const real = await originalCreate(payload);
      if (createCalls === 2) {
        failPostList = true;
        throw new Error("K107 Antwort der Wiederherstellung verloren");
      }
      return real;
    };
    h.ctx.experimental.automation.list = async (arg: any) => {
      if (failPostList) {
        failPostList = false;
        throw new Error("K107 Liste nach Wiederherstellung kaputt");
      }
      return originalList(arg);
    };
    let persistFailed = false;
    await withPatch(
      "rename",
      (original) => async (from, to) => {
        if (!persistFailed && String(to).endsWith("/agents.json")) {
          persistFailed = true;
          throw new Error("K107 agents.json kaputt");
        }
        return original(from, to);
      },
      async () => {
        await expect(h.rpc("newChat", { id: agent.id })).rejects.toThrow(/Routine|Reparatur|offen/i);
      },
    );
    expect(createCalls).toBeGreaterThanOrEqual(2);
    expect(persistFailed).toBe(true);
    const files = await dataFiles(h);
    const journalNames = Object.keys(files).filter((name) => name.startsWith("routine-journals/"));
    expect(journalNames).toHaveLength(1);
    const journal = JSON.parse(files[journalNames[0]]);
    const replacementSession = String(journal.newRecord?.sessionID ?? "");
    expect(replacementSession).toBeTruthy();
    expect(replacementSession).not.toBe(oldSession);
    expect(h.sessions.has(replacementSession)).toBe(true);
    expect(h.sessions.get(replacementSession)?.agent).toBe(agent.id);
    const owners = JSON.parse(files["session-owners.json"]);
    expect(owners.entries).toContainEqual({ sessionID: replacementSession, agentId: agent.id });
    expect(files[journalNames[0]]).toContain("aut-create-");
    expect(h.automations.size).toBe(1);
    expect(h.automations.get(String(Object.keys(Object.fromEntries(h.automations))[0]))?.action?.to?.session).toBe(replacementSession);
    let h2 = await restartFrom(h, { files });
    for (let round = 0; round < 2; round++) {
      expect(h2.sessions.has(replacementSession)).toBe(true);
      expect(h2.automations.size).toBe(1);
      expect(h2.createdAutomations.length).toBe(0);
      expect(Array.from(h2.automations.values())[0]?.action?.to?.session).toBe(replacementSession);
      const listed = (await h2.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.kind === "routine" || repair.kind === "session")).toBe(true);
      if (round === 0) h2 = await restartFrom(h2);
    }
    await closeHarness(h2);
  });
});

describe("review21 W141-W146 and remaining checks", () => {
  it("W141 checks recoveredOldAutomationId, finalState marker and completed provenance", async () => {
    const base = await openHarness();
    const agent = await saveAgent(base, makeAgent({ name: "W141", routine: makeRoutine(true, "0 9 * * *", "Original") }));
    const baseFiles = await dataFiles(base);
    const record = JSON.parse(baseFiles["agents.json"]).agents[0];
    const baseSessions = sessionsOf(base);
    const baseAutomations = automationsOf(base);
    await closeHarness(base);
    const snap = {
      sessionID: record.sessionID,
      sessionDirectory: record.sessionDirectory,
      previousSessions: [...(record.previousSessions ?? [])],
    };
    const oldRoutine = JSON.parse(JSON.stringify(record.routine));
    const journalBase = {
      version: 3,
      txId: "tx-w141",
      agentId: agent.id,
      createdAt: 1,
      oldRecord: { ...snap, routine: oldRoutine, name: "W141" },
      newRecord: { ...snap, routine: makeRoutine(true, "0 9 * * *", "Original"), name: "W141" },
      oldAutomationId: oldRoutine.automationId,
      newAutomationId: null,
      createdRecord: null,
      recoveredOldAutomationId: "automation-1",
      baselineAutomationIDs: ["automation-1"],
      automationCreateMarker: "aut-create-w141",
    };
    // recovered ID inside baseline / completed with provenance conflict -> stays open, never removed
    for (const [label, extra] of [
      ["recovered id in baseline", {}],
      ["completed provenance conflict", { completed: true }],
    ] as const) {
      const journal = { ...journalBase, ...extra };
      const text = JSON.stringify(journal, null, 2);
      let h = await openHarness({
        files: {
          "agents.json": baseFiles["agents.json"],
          [`routine-journals/tx-w141.json`]: text,
        },
        sessions: baseSessions,
        automations: baseAutomations,
        reservedSessionIDs: [String(record.sessionID)],
        reservedAutomationIDs: [oldRoutine.automationId, "automation-1"],
      });
      for (let round = 0; round < 2; round++) {
        const listed = (await h.rpc("list")) as unknown as ListResult;
        expect(listed.repairs?.some((repair) => repair.kind === "routine" && repair.txId === "tx-w141"), label).toBe(true);
        expect(await fs.readFile(path.join(h.dataDir, "routine-journals/tx-w141.json"), "utf8"), label).toBe(text);
        expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8"), label).toBe(baseFiles["agents.json"]);
        if (round === 0) h = await restartFrom(h);
      }
      await closeHarness(h);
    }

    // finalState otherwise matches but host automation carries another marker -> not completed
    {
      const finalRecord = {
        ...record,
        routine: { ...record.routine, automationId: "automation-2" },
      };
      const wrong = snapshotAutomation({
        id: "automation-2",
        name: "Agent-Routine: W141",
        trigger: record.routine.trigger,
        action: { type: "prompt", prompt: "Original", to: { session: record.sessionID } },
        state: { agentSidebarCreateId: "aut-create-other" },
      });
      const finalJournal = {
        ...journalBase,
        oldAutomationId: record.routine.automationId,
        newAutomationId: "automation-2",
        recoveredOldAutomationId: null,
        newRecord: { ...snap, routine: finalRecord.routine, name: "W141" },
        baselineAutomationIDs: [record.routine.automationId],
        automationCreateMarker: "aut-create-w141",
        finalState: {
          record: finalRecord,
          memoryHash: createHash("sha256")
            .update(baseFiles[`memory/${agent.id}.md`] ?? "", "utf8")
            .digest("hex"),
        },
      };
      const text = JSON.stringify(finalJournal, null, 2);
      let h = await openHarness({
        files: {
          "agents.json": JSON.stringify({ version: 1, agents: [finalRecord] }, null, 2),
          [`routine-journals/tx-w141.json`]: text,
        },
        sessions: baseSessions,
        automations: [wrong],
        reservedSessionIDs: [String(record.sessionID)],
        reservedAutomationIDs: [record.routine.automationId, "automation-2"],
      });
      const listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.kind === "routine")).toBe(true);
      expect(await fs.readFile(path.join(h.dataDir, "routine-journals/tx-w141.json"), "utf8")).toBe(text);
      expect(h.automations.has("automation-2")).toBe(true);
      await closeHarness(h);
    }
  });

  it("W142 treats empty successful get responses as unknown instead of confirmed missing", async () => {
    const h = await openHarness();
    const agent = await saveAgent(h, makeAgent({ name: "W142", routine: makeRoutine(true) }));
    const sid = String(agent.sessionID);
    const originalGet = h.ctx.session.get;
    for (const emptyAnswer of [null, undefined, {}, { data: null }, { data: [] }]) {
      h.ctx.session.get = async (arg: any) => {
        if (arg?.sessionID === sid) return emptyAnswer as any;
        return originalGet(arg);
      };
      await expect(h.rpc("newChat", { id: agent.id })).rejects.toThrow(/geprüft|leer|unbrauchbar|unbestätigt|ID/i);
      expect(h.sessions.has(sid)).toBe(true);
      expect(h.sessions.get(sid)?.agent).toBe(agent.id);
      expect(h.createdSessions).toHaveLength(1);
      expect(h.removedSessions).toHaveLength(0);
    }
    h.ctx.session.get = originalGet;
    await closeHarness(h);
  });

  it("W143 detects mixed-status duplicate markers and conflicting direct/listed session candidates", async () => {
    // active + paused marker duplicates with same routine signature
    {
      const h = await openHarness();
      const agent = await saveAgent(h, makeAgent({ name: "W143Auto" }));
      await h.rpc("ensureSession", { id: agent.id });
      const sid = String(((await h.rpc("get", { id: agent.id })) as unknown as AgentView).sessionID);
      const originalCreate = h.ctx.experimental.automation.create;
      h.ctx.experimental.automation.create = async (input: any) => {
        const real = await originalCreate(input);
        const info = (real as any)?.data ?? real;
        h.automations.set("aut-dup-paused-w143", { ...info, id: "aut-dup-paused-w143", status: "paused" } as any);
        return real;
      };
      const before = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
      await expect(
        saveExisting(h, agent.id, makeAgent({ name: "W143Auto", routine: makeRoutine(true) })),
      ).rejects.toThrow(/mehrere|unbestätigt|Reparaturfall/);
      expect(h.automations.size).toBe(2);
      expect(h.automations.has("aut-dup-paused-w143")).toBe(true);
      expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).toBe(before);
      expect(h.createdSessions.length).toBe(1);
      expect(sid).toBeTruthy();
      await closeHarness(h);
    }
    // direct response ID and unique list ID both verify as different sessions -> conflict
    {
      const h = await openHarness();
      const agent = await saveAgent(h, makeAgent({ name: "W143Session" }));
      const originalCreate = h.ctx.session.create;
      const originalList = h.ctx.session.list;
      let createdInfo: any = null;
      let createCount = 0;
      h.ctx.session.create = async (input: any) => {
        const real = await originalCreate(input);
        createdInfo = cloneHost((real as any)?.data ?? real);
        createCount += 1;
        if (createCount === 1) {
          // The hidden second session is only visible through the list, not the host session map lookup.
          const other = { ...cloneHost(createdInfo), id: "session-other-w143" };
          h.sessions.set(other.id, other as any);
        }
        return real;
      };
      h.ctx.session.list = async (arg: any) => {
        const raw = await originalList(arg);
        if (createdInfo) {
          const items = Array.isArray(raw) ? raw : ((raw as any)?.data ?? []);
          const onlyOther = items.filter((item: any) => item?.id === "session-other-w143");
          if (onlyOther.length > 0) return { data: onlyOther } as any;
        }
        return raw;
      };
      await expect(h.rpc("newChat", { id: agent.id })).rejects.toThrow(/unterschiedliche Sessions|mehrere Sessions|Erstellungsreparaturfall/);
      expect(h.sessions.has(String(createdInfo?.id))).toBe(true);
      expect(h.sessions.has("session-other-w143")).toBe(true);
      expect(h.removedSessions).toEqual([]);
      expect(((await h.rpc("get", { id: agent.id })) as unknown as AgentView).sessionID).toBeNull();
      const creation = JSON.parse(await fs.readFile(path.join(h.dataDir, "session-creations.json"), "utf8"));
      expect(creation.items).toHaveLength(1);
      await closeHarness(h);
    }
  });

  it("W144 validates all list IDs and cursors before a negative result and keeps markers on unknown Get outcomes", async () => {
    for (const [label, rawList] of [
      ["whitespace id", { data: [{ id: "   " }] }],
      ["unsupported id", { data: [{ id: "unsupported-id" }] }],
      ["null cursor", { data: [], cursor: null }],
    ] as const) {
      const h = await openHarness();
      const agent = await saveAgent(h, makeAgent({ name: `W144-${label}` }));
      const originalCreate = h.ctx.session.create;
      let created = false;
      h.ctx.session.create = async (input: any) => {
        await originalCreate(input);
        created = true;
        throw new Error("Antwort verloren");
      };
      h.ctx.session.list = async () => {
        if (created) return rawList as any;
        return { data: [] } as any;
      };
      await expect(h.rpc("newChat", { id: agent.id })).rejects.toThrow(/Erstellungsreparaturfall|nicht sicher|nicht erstellt/);
      expect(created).toBe(true);
      const creation = JSON.parse(await fs.readFile(path.join(h.dataDir, "session-creations.json"), "utf8"));
      expect(creation.items, label).toHaveLength(1);
      const listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.kind === "session"), label).toBe(true);
      await closeHarness(h);
    }

    // direct response ID but Get throws technical error and list says none: marker must stay open
    {
      const h = await openHarness();
      const agent = await saveAgent(h, makeAgent({ name: "W144GetUnknown" }));
      const originalCreate = h.ctx.session.create;
      const originalGet = h.ctx.session.get;
      const originalList = h.ctx.session.list;
      let createdSid = "";
      let created = false;
      h.ctx.session.create = async (input: any) => {
        const real = await originalCreate(input);
        const info = (real as any)?.data ?? real;
        createdSid = String(info.id ?? "");
        created = true;
        return real;
      };
      h.ctx.session.list = async (arg: any) => {
        if (created) return { data: [] } as any;
        return originalList(arg);
      };
      h.ctx.session.get = async (arg: any) => {
        if (created && arg?.sessionID === createdSid) throw new Error("Get technisch kaputt");
        return originalGet(arg);
      };
      await expect(h.rpc("newChat", { id: agent.id })).rejects.toThrow(/Erstellungsreparaturfall|nicht sicher/);
      const creation = JSON.parse(await fs.readFile(path.join(h.dataDir, "session-creations.json"), "utf8"));
      expect(creation.items).toHaveLength(1);
      expect(h.sessions.has(createdSid)).toBe(true);
      expect(h.removedSessions).toEqual([]);
      await closeHarness(h);
    }
  });

  it("W145 keeps conflicting markers across unrelated saves and reports failed marker deletion", async () => {
    // conflict marker must survive an unrelated successful persist
    {
      const base = await openHarness();
      const agent = await saveAgent(base, makeAgent({ name: "W145Conflict" }));
      const other = await saveAgent(base, makeAgent({ name: "W145Other" }));
      await base.rpc("ensureSession", { id: agent.id });
      const sid = String(((await base.rpc("get", { id: agent.id })) as unknown as AgentView).sessionID);
      const files = await dataFiles(base);
      const sessions = sessionsOf(base).map((session) =>
        session.id === sid ? { ...session, metadata: {} } : session,
      );
      const agents = JSON.parse(files["agents.json"]);
      for (const item of agents.agents) {
        if (item.id === agent.id) item.sessionID = sid;
      }
      files["agents.json"] = JSON.stringify(agents, null, 2);
      files["session-creations.json"] = JSON.stringify(
        {
          version: 1,
          items: [
            {
              marker: "session-create-w145-conflict",
              kind: "agent",
              targetId: agent.id,
              directory: "/tmp/work",
              createdAt: 1,
              foundSessionID: sid,
            },
          ],
        },
        null,
        2,
      );
      await closeHarness(base);
      let h = await openHarness({ files, sessions, automations: [] });
      let listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.label.includes("session-create-w145-conflict"))).toBe(true);
      // unrelated save must not clear the conflicting marker even though target record references sid
      await saveAgent(h, makeAgent({ name: "W145Independent" }));
      let creation = JSON.parse(await fs.readFile(path.join(h.dataDir, "session-creations.json"), "utf8"));
      expect(creation.items).toHaveLength(1);
      expect(creation.items[0].conflict).toBe(true);
      h = await restartFrom(h);
      listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.label.includes("session-create-w145-conflict"))).toBe(true);
      creation = JSON.parse(await fs.readFile(path.join(h.dataDir, "session-creations.json"), "utf8"));
      expect(creation.items).toHaveLength(1);
      await closeHarness(h);
      expect(other.id).toBeTruthy();
    }

    // proved-none close fails to persist -> RPC reports the still-open marker
    {
      const h = await openHarness();
      const agent = await saveAgent(h, makeAgent({ name: "W145CloseFail" }));
      let failClear = false;
      h.ctx.session.create = async () => {
        failClear = true;
        throw new Error("Host create fehlgeschlagen");
      };
      await withPatch(
        "rename",
        (original) => async (from, to) => {
          if (failClear && String(to).endsWith("/session-creations.json")) {
            throw new Error("session-creations.json kaputt");
          }
          return original(from, to);
        },
        async () => {
          await expect(h.rpc("newChat", { id: agent.id })).rejects.toThrow(/nicht dauerhaft geschlossen|Offener Erstellungsreparaturfall/);
        },
      );
      const creation = JSON.parse(await fs.readFile(path.join(h.dataDir, "session-creations.json"), "utf8"));
      expect(creation.items).toHaveLength(1);
      const listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.kind === "session")).toBe(true);
      await closeHarness(h);
    }
  });

  it("W146 rejects migration targets with damaged provenance fields and preserves both files", async () => {
    for (const damaged of [
      { baselineAutomationIDs: null },
      { automationCreateMarker: 42 },
      { baselineAutomationIDs: [false] },
    ] as const) {
      const agent = storedAgent("legacy-w146", "LegacyW146", {
        sessionID: "session-legacy-w146",
        sessionDirectory: "/tmp",
      });
      const newRoutine = {
        enabled: true,
        trigger: { type: "cron", cron: "0 9 * * *" },
        prompt: "Neu",
        automationId: "automation-1",
      };
      const legacy = {
        version: 1,
        agentId: agent.id,
        oldRoutine: null,
        newRoutine,
        newAutomationId: "automation-1",
      };
      const target = {
        version: 3,
        txId: `legacy-${agent.id}`,
        agentId: agent.id,
        createdAt: 1,
        oldRecord: { sessionID: "session-legacy-w146", sessionDirectory: "/tmp", previousSessions: [], routine: null, name: agent.name },
        newRecord: { sessionID: "session-legacy-w146", sessionDirectory: "/tmp", previousSessions: [], routine: newRoutine, name: agent.name },
        oldAutomationId: null,
        newAutomationId: "automation-1",
        createdRecord: null,
        recoveredOldAutomationId: null,
        ...damaged,
      };
      const legacyText = JSON.stringify(legacy);
      const targetText = JSON.stringify(target);
      const h = await openHarness({
        files: {
          "agents.json": JSON.stringify({ version: 1, agents: [agent] }),
          "routine-journal.json": legacyText,
          [`routine-journals/legacy-${agent.id}.json`]: targetText,
        },
        reservedSessionIDs: ["session-legacy-w146"],
        reservedAutomationIDs: ["automation-1"],
      });
      await expect(h.rpc("list"), JSON.stringify(damaged)).rejects.toThrow(/Migrationsziel|geladen werden/);
      expect(await fs.readFile(path.join(h.dataDir, "routine-journal.json"), "utf8")).toBe(legacyText);
      expect(await fs.readFile(path.join(h.dataDir, "routine-journals", `legacy-${agent.id}.json`), "utf8")).toBe(targetText);
      await closeHarness(h);
    }
  });
});

describe("review21 H71/H72 controls", () => {
  it("K104 restores the old routine after a failed agents.json persist with archived session", async () => {
    const h = await openHarness();
    const agent = await saveAgent(h, makeAgent({ name: "K104Persist", routine: makeRoutine(true) }));
    const oldSession = String(agent.sessionID);
    await h.ctx.session.update({ sessionID: oldSession, archived: true } as any);
    let persistFailed = false;
    await withPatch(
      "rename",
      (original) => async (from, to) => {
        if (!persistFailed && String(to).endsWith("/agents.json")) {
          persistFailed = true;
          throw new Error("K104Persist agents.json kaputt");
        }
        return original(from, to);
      },
      async () => {
        await expect(h.rpc("newChat", { id: agent.id })).rejects.toThrow(/Bisherige Routine wurde wiederhergestellt|Chat konnte nicht gespeichert/);
      },
    );
    expect(persistFailed).toBe(true);
    const view = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(view.routine?.enabled).toBe(true);
    expect(view.routine?.automationId).toBeTruthy();
    expect(view.routine?.automationId).not.toBe(agent.routine?.automationId);
    expect(view.sessionID).toBeTruthy();
    expect(h.sessions.has(String(view.sessionID))).toBe(true);
    expect(h.sessions.get(String(view.sessionID))?.agent).toBe(agent.id);
    const removedNonOld = h.createdSessions.filter((id) => id !== oldSession && id !== view.sessionID);
    for (const sid of removedNonOld) expect(h.sessions.has(sid)).toBe(false);
    let h2 = h;
    for (let round = 0; round < 2; round++) {
      h2 = await restartFrom(h2);
      const listed = (await h2.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.kind === "routine" || repair.kind === "session")).toBe(false);
      const view2 = (await h2.rpc("get", { id: agent.id })) as unknown as AgentView;
      expect(view2.routine?.enabled).toBe(true);
      expect(view2.routine?.automationId).toBe(view.routine?.automationId);
      expect(h2.automations.get(String(view2.routine?.automationId))?.action?.to?.session).toBe(String(view2.sessionID));
      expect(h2.sessions.has(String(view2.sessionID))).toBe(true);
    }
    await closeHarness(h2);
  });

  it("K103 blocks missing Get IDs for saveTeam and team deletion", async () => {
    for (const caller of ["saveTeam", "removeTeam"] as const) {
      const h = await openHarness();
      const lead = await saveAgent(h, makeAgent({ name: `K103Missing-${caller}` }));
      const team = (await h.rpc("saveTeam", {
        input: { name: `K103MissingTeam-${caller}`, memberIDs: [lead.id], leadID: lead.id },
      })) as any;
      const sid = ((await h.rpc("teamSession", { id: team.id })) as { sessionID: string }).sessionID;
      const originalGet = h.ctx.session.get;
      h.ctx.session.get = async (arg: any) => {
        const real = await originalGet(arg);
        if (arg?.sessionID === sid) {
          const info = (real as any)?.data ?? real;
          const { id: _drop, ...without } = info;
          return { data: without } as any;
        }
        return real;
      };
      if (caller === "saveTeam") {
        await expect(
          h.rpc("saveTeam", { id: team.id, input: { name: "Neu", memberIDs: [lead.id], leadID: lead.id } }),
        ).rejects.toThrow(/geprüft|ID|bestätigt|unbrauchbar/i);
      } else {
        await expect(h.rpc("removeTeam", { id: team.id })).rejects.toThrow(/geprüft|ID|bestätigt|gelöscht|unbrauchbar/i);
      }
      expect(h.sessions.has(sid)).toBe(true);
      h.ctx.session.get = originalGet;
      await closeHarness(h);
    }
  });

  it("W135 rejects duplicate team-session markers even with a valid direct response ID", async () => {
    const h = await openHarness();
    const lead = await saveAgent(h, makeAgent({ name: "W135TeamLead" }));
    const team = (await h.rpc("saveTeam", {
      input: { name: "W135Team", memberIDs: [lead.id], leadID: lead.id },
    })) as any;
    const originalCreate = h.ctx.session.create;
    h.ctx.session.create = async (input: any) => {
      const real = await originalCreate(input);
      const info = cloneHost((real as any)?.data ?? real);
      h.sessions.set("session-team-dup-w135", { ...info, id: "session-team-dup-w135" } as any);
      return real;
    };
    await expect(h.rpc("teamSession", { id: team.id })).rejects.toThrow(/mehrere Sessions|Erstellungsreparaturfall/);
    expect(h.sessions.size).toBe(2);
    expect(h.removedSessions).toEqual([]);
    const listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.teams.find((item) => item.id === team.id)?.sessionID).toBeNull();
    const creation = JSON.parse(await fs.readFile(path.join(h.dataDir, "session-creations.json"), "utf8"));
    expect(creation.items.some((item: any) => item.kind === "team")).toBe(true);
    await closeHarness(h);
  });
});
