import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { AgentInput, AgentView, ListResult } from "../src/types.js";
import { createHarness, type Harness } from "./harness.js";
import { keepSingleRoutine } from "./single-routine.js";

// The code for the single routine from before the list; see src/single-routine.ts.
keepSingleRoutine([
  "K112 rejects missing/empty/null/non-string old snapshot IDs and allows the consistent positive case",
  "K113 keeps the old routine active when restore-session compensation and repair persistence both fail",
  "K114 startup recovery keeps the old active routine and creates no duplicate for conflicting own or unmarked matching automations",
  "W152 writes parser-consistent intermediate routine journals and restarts each with matching host state",
  "W153 checks multiple marker hits before closing a finalState journal",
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




describe("review23 K112-K115 and W152-W156", () => {
  it("K112 rejects missing/empty/null/non-string old snapshot IDs and allows the consistent positive case", async () => {
    const base = await openHarness();
    const agent = await saveAgent(base, makeAgent({ name: "K112", routine: makeRoutine(true, "0 9 * * *", "Alt") }));
    const baseFiles = await dataFiles(base);
    const record = JSON.parse(baseFiles["agents.json"]).agents[0];
    const baseSessions = sessionsOf(base);
    const originalAutomations = automationsOf(base);
    const oldAutoID = String(record.routine.automationId);
    const foreignAuto = snapshotAutomation({
      id: "aut-foreign-k112",
      name: "Agent-Routine: K112",
      trigger: record.routine.trigger,
      action: { type: "prompt", prompt: "Alt", to: { session: record.sessionID } },
    });
    await closeHarness(base);
    const snap = { sessionID: record.sessionID, sessionDirectory: record.sessionDirectory, previousSessions: [...(record.previousSessions ?? [])] };
    const newSnap = { sessionID: null, sessionDirectory: null, previousSessions: [...(record.previousSessions ?? [])] };
    const persistedNew = { ...record, routine: null, sessionID: null, sessionDirectory: null };
    const variants: Array<[string, any]> = [
      ["null snapshot id", { ...record.routine, automationId: null }],
      ["empty snapshot id", { ...record.routine, automationId: "" }],
      ["missing snapshot id", (() => { const r = { ...record.routine }; delete r.automationId; return r; })()],
      ["wrong-type snapshot id", { ...record.routine, automationId: 42 }],
    ];
    for (const [label, oldRoutine] of variants) {
      const journal = {
        version: 3,
        txId: `tx-k112-${label.replace(/\s+/g, "-")}`,
        agentId: agent.id,
        createdAt: 1,
        oldRecord: { ...snap, routine: oldRoutine, name: "K112" },
        newRecord: { ...newSnap, routine: null, name: "K112" },
        oldAutomationId: foreignAuto.id,
        newAutomationId: null,
        createdRecord: null,
        recoveredOldAutomationId: null,
      };
      const text = JSON.stringify(journal, null, 2);
      let h = await openHarness({
        files: {
          "agents.json": JSON.stringify({ version: 1, agents: [persistedNew] }, null, 2),
          [`routine-journals/${journal.txId}.json`]: text,
        },
        sessions: baseSessions,
        automations: [foreignAuto],
        reservedSessionIDs: [String(record.sessionID)],
        reservedAutomationIDs: [oldAutoID, foreignAuto.id],
      });
      for (let round = 0; round < 2; round++) {
        const listed = (await h.rpc("list")) as unknown as ListResult;
        expect(listed.repairs?.some((repair) => repair.kind === "routine"), label).toBe(true);
        expect(h.automations.has(foreignAuto.id), label).toBe(true);
        expect(h.deletedAutomations, label).toEqual([]);
        expect(await fs.readFile(path.join(h.dataDir, "routine-journals", `${journal.txId}.json`), "utf8"), label).toBe(text);
        if (round === 0) h = await restartFrom(h);
      }
      await closeHarness(h);
    }
    const positive = {
      version: 3,
      txId: "tx-k112-positive",
      agentId: agent.id,
      createdAt: 1,
      oldRecord: { ...snap, routine: record.routine, name: "K112" },
      newRecord: { ...newSnap, routine: null, name: "K112" },
      oldAutomationId: oldAutoID,
      newAutomationId: null,
      createdRecord: null,
      recoveredOldAutomationId: null,
    };
    const hp = await openHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [persistedNew] }, null, 2),
        "routine-journals/tx-k112-positive.json": JSON.stringify(positive, null, 2),
      },
      sessions: baseSessions,
      automations: originalAutomations,
      reservedSessionIDs: [String(record.sessionID)],
      reservedAutomationIDs: [oldAutoID],
    });
    const listed = (await hp.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((repair) => repair.kind === "routine")).toBe(false);
    expect(hp.automations.has(oldAutoID)).toBe(false);
    expect(hp.deletedAutomations).toContain(oldAutoID);
    await expect(fs.access(path.join(hp.dataDir, "routine-journals", "tx-k112-positive.json"))).rejects.toThrow();
    await closeHarness(hp);
  });

  it("K113 keeps the old routine active when restore-session compensation and repair persistence both fail", async () => {
    const h = await openHarness();
    const agent = await saveAgent(h, makeAgent({ name: "K113", routine: makeRoutine(true) }));
    const oldSession = String(agent.sessionID);
    await h.ctx.session.update({ sessionID: oldSession, archived: true } as any);
    let autoFailed = false;
    h.ctx.experimental.automation.create = async () => {
      autoFailed = true;
      throw Object.assign(new Error("K113 neue Automation kaputt"), { status: 400 });
    };
    const originalSessionCreate = h.ctx.session.create;
    let createdDuringSave = 0;
    let firstNewSid = "";
    h.ctx.session.create = async (input: any) => {
      const real = await originalSessionCreate(input);
      createdDuringSave += 1;
      const info = (real as any)?.data ?? real;
      if (createdDuringSave === 1) firstNewSid = String(info.id);
      return real;
    };
    const originalSessionRemove = h.ctx.session.remove;
    let restoreSid = "";
    h.ctx.session.remove = async (arg: any) => {
      const target = String(arg?.sessionID ?? "");
      if (target && target !== oldSession && target !== firstNewSid) {
        restoreSid = target;
        throw new Error("K113 Restore-Session cleanup kaputt");
      }
      return originalSessionRemove(arg);
    };
    await withPatch(
      "rename",
      (original) => async (from, to) => {
        if (String(to).endsWith("/session-repairs.json")) throw new Error("K113 Reparaturdatei kaputt");
        return original(from, to);
      },
      async () => {
        await expect(
          saveExisting(h, agent.id, makeAgent({ name: "K113", routine: makeRoutine(true, "0 15 * * *", "Neu") })),
        ).rejects.toThrow(/Routine|Reparatur|offen/i);
      },
    );
    h.ctx.session.remove = originalSessionRemove;
    expect(autoFailed).toBe(true);
    expect(restoreSid).toBeTruthy();
    expect(h.sessions.has(restoreSid)).toBe(true);
    const diskAgent = JSON.parse(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).agents.find(
      (item: any) => item.id === agent.id,
    );
    expect(diskAgent.routine?.enabled).toBe(true);
    const view = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(view.routine?.enabled).toBe(true);
    const files = await dataFiles(h);
    expect(Object.keys(files).some((name) => name.startsWith("routine-journals/"))).toBe(true);
    const creation = JSON.parse(files["session-creations.json"] ?? "{}");
    expect(creation.items?.some((item: any) => item.foundSessionID === restoreSid)).toBe(true);
    let h2 = h;
    for (let round = 0; round < 2; round++) {
      h2 = await restartFrom(h2);
      const diskAfter = JSON.parse(await fs.readFile(path.join(h2.dataDir, "agents.json"), "utf8")).agents.find(
        (item: any) => item.id === agent.id,
      );
      expect(diskAfter.routine?.enabled).toBe(true);
      const listed = (await h2.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.kind === "routine")).toBe(true);
    }
    await closeHarness(h2);
  });

  it("K114 startup recovery keeps the old active routine and creates no duplicate for conflicting own or unmarked matching automations", async () => {
    for (const mismatch of ["name", "prompt", "trigger", "unmarked", "wrong marker"] as const) {
      const base = await openHarness();
      const agent = await saveAgent(base, makeAgent({ name: "K114", routine: makeRoutine(true, "0 9 * * *", "Neu") }));
      const sid = String(agent.sessionID);
      const oldAuto = String(agent.routine?.automationId);
      const baseFiles = await dataFiles(base);
      const baseSessions = sessionsOf(base);
      await closeHarness(base);
      const record = JSON.parse(baseFiles["agents.json"]).agents[0];
      const snap = { sessionID: sid, sessionDirectory: record.sessionDirectory, previousSessions: [...(record.previousSessions ?? [])] };
      const marker = "aut-create-k114";
      const actual = snapshotAutomation({
        id: "aut-own-k114",
        name: mismatch === "name" ? "Abweichender Name" : "Agent-Routine: K114",
        trigger: mismatch === "trigger" ? { type: "cron", cron: "0 8 * * *" } : { type: "cron", cron: "0 9 * * *" },
        action: { type: "prompt", prompt: mismatch === "prompt" ? "Anders" : "Neu", to: { session: sid } },
        ...(mismatch === "unmarked" ? {} : { state: { agentSidebarCreateId: mismatch === "wrong marker" ? "aut-create-other" : marker } }),
      });
      const journal = {
        version: 3,
        txId: `tx-k114-${mismatch.replace(/\s+/g, "-")}`,
        agentId: agent.id,
        createdAt: 1,
        oldRecord: { ...snap, routine: record.routine, name: "K114" },
        newRecord: { ...snap, routine: makeRoutine(true, "0 9 * * *", "Neu"), name: "K114" },
        oldAutomationId: oldAuto,
        newAutomationId: null,
        createdRecord: null,
        recoveredOldAutomationId: null,
        baselineAutomationIDs: [],
        automationCreateMarker: marker,
      };
      const text = JSON.stringify(journal, null, 2);
      let h = await openHarness({
        files: {
          "agents.json": JSON.stringify({ version: 1, agents: [record] }, null, 2),
          [`routine-journals/${journal.txId}.json`]: text,
        },
        sessions: baseSessions,
        automations: [actual],
        reservedAutomationIDs: [oldAuto, actual.id],
        reservedSessionIDs: [sid],
      });
      for (let round = 0; round < 2; round++) {
        const listed = (await h.rpc("list")) as unknown as ListResult;
        expect(listed.repairs?.some((repair) => repair.kind === "routine" && repair.txId === journal.txId), mismatch).toBe(true);
        expect(h.automations.size, mismatch).toBe(1);
        expect(h.automations.has(actual.id), mismatch).toBe(true);
        expect(h.createdAutomations, mismatch).toHaveLength(0);
        const diskAgent = JSON.parse(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).agents[0];
        expect(diskAgent.routine?.enabled, mismatch).toBe(true);
        expect(await fs.readFile(path.join(h.dataDir, "routine-journals", `${journal.txId}.json`), "utf8"), mismatch).toBe(text);
        if (round === 0) h = await restartFrom(h);
      }
      await closeHarness(h);
    }
  });

  it("K115 protects absent-agent journal/backup when a marked replacement is visible without matching host marker", async () => {
    for (const mode of ["missing host marker", "wrong host marker"] as const) {
      const sessionID = "session-k115";
      const txId = `tx-k115-${mode.replace(/\s+/g, "-")}`;
      const routine = {
        enabled: true,
        trigger: { type: "cron", cron: "0 9 * * *" },
        prompt: "Rout",
        automationId: "aut-old-k115",
        automationName: "Agent-Routine: OldK115",
      };
      const snap = { sessionID, sessionDirectory: "/tmp/work", previousSessions: [] };
      const candidate = snapshotAutomation({
        id: "aut-cand-k115",
        name: "Agent-Routine: OldK115",
        trigger: routine.trigger,
        action: { type: "prompt", prompt: "Rout", to: { session: sessionID } },
        ...(mode === "wrong host marker" ? { state: { agentSidebarCreateId: "aut-create-other" } } : {}),
      });
      const intent = {
        version: 2,
        txId,
        kind: "agent",
        id: "lead-k115",
        createdAt: 1,
        phase: "preparing",
        entries: [],
        deletedSessions: [sessionID],
        missingTeamSessions: [],
        sessionSteps: [{ sessionID, ownerKind: "agent", state: "confirmed" }],
        handoffSteps: [],
        sessionUpdates: [],
        automationDeletes: [{ automationId: "aut-old-k115", state: "confirmed" }],
        replacement: { agentId: "lead-k115", routine, snapshot: snap, automationId: null, state: "planned" },
        replacementAutomationId: null,
        replacementSnapshot: snap,
        baselineAutomationIDs: [],
        automationCreateMarker: "aut-create-k115",
        teamSnapshots: [],
        agentSnapshot: storedAgent("lead-k115", "LeadK115", { routine, ...snap }),
        oldAutomationSnapshot: { routine, snapshot: snap },
      };
      const original = JSON.stringify(intent, null, 2);
      let h = await openHarness({
        files: {
          "agents.json": JSON.stringify({ version: 1, agents: [] }),
          [`deletion-intents/${txId}.json`]: original,
          [`deletion-trash/${txId}/memory/lead-k115.md`]: "Sicherung K115",
        },
        automations: [candidate],
        reservedAutomationIDs: ["aut-old-k115", candidate.id],
        reservedSessionIDs: [sessionID],
      });
      for (let round = 0; round < 2; round++) {
        const listed = (await h.rpc("list")) as unknown as ListResult;
        expect(listed.repairs?.some((repair) => repair.txId === txId), mode).toBe(true);
        expect(h.automations.has(candidate.id), mode).toBe(true);
        expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${txId}.json`), "utf8"), mode).toBe(original);
        expect(await fs.readFile(path.join(h.dataDir, "deletion-trash", txId, "memory", "lead-k115.md"), "utf8"), mode).toBe("Sicherung K115");
        if (round === 0) h = await restartFrom(h);
      }
      await closeHarness(h);
    }
  });
});

describe("review23 W152-W156", () => {
  it("W152 writes parser-consistent intermediate routine journals and restarts each with matching host state", async () => {
    const h = await openHarness();
    const agent = await saveAgent(h, makeAgent({ name: "W152", routine: makeRoutine(true, "0 9 * * *", "Alt") }));
    const oldAutomation = String(agent.routine?.automationId);
    const captured: Array<{ journal: any; files: Record<string, string>; sessions: any[]; automations: any[] }> = [];
    const originalRename = fs.rename;
    (fs as any).rename = async (from: any, to: any) => {
      const result = await originalRename(from, to);
      if (String(to).includes("/routine-journals/") && String(to).endsWith(".json")) {
        try {
          const journal = JSON.parse(await fs.readFile(String(to), "utf8"));
          captured.push({
            journal,
            files: await dataFiles(h),
            sessions: sessionsOf(h),
            automations: automationsOf(h),
          });
        } catch {
          // non-journal rename
        }
      }
      return result;
    };
    try {
      await saveExisting(h, agent.id, makeAgent({ name: "W152", routine: makeRoutine(true, "0 15 * * *", "Neu") }));
    } finally {
      (fs as any).rename = originalRename;
    }
    expect(captured.length).toBeGreaterThanOrEqual(3);
    let sawNull = false;
    let sawCreated = false;
    for (const cap of captured) {
      const journal = cap.journal;
      if (journal.newAutomationId === null) {
        expect(journal.newRecord?.routine?.automationId ?? null).toBeNull();
        sawNull = true;
      } else {
        expect(journal.newRecord?.routine?.automationId).toBe(journal.newAutomationId);
        sawCreated = true;
      }
      if (journal.oldAutomationId) {
        expect(journal.oldRecord?.routine?.automationId).toBe(journal.oldAutomationId);
      }
      const reservedAutomationIDs = Array.from(
        new Set([oldAutomation, ...(journal.newAutomationId ? [String(journal.newAutomationId)] : []), ...cap.automations.map((x) => String(x.id))]),
      );
      let hp = await openHarness({
        files: cap.files,
        sessions: cap.sessions,
        automations: cap.automations,
        reservedSessionIDs: [String(agent.sessionID)],
        reservedAutomationIDs,
      });
      for (let round = 0; round < 2; round++) {
        const listed = (await hp.rpc("list")) as unknown as ListResult;
        const diskAgent = JSON.parse(await fs.readFile(path.join(hp.dataDir, "agents.json"), "utf8")).agents.find(
          (item: any) => item.id === agent.id,
        );
        const liveIDs = Array.from(hp.automations.keys());
        if (journal.newAutomationId && cap.automations.some((x) => x.id === journal.newAutomationId)) {
          // A host automation that already exists is adopted, never recreated.
          expect(liveIDs, journal.txId).toContain(journal.newAutomationId);
          expect(hp.createdAutomations.filter((id) => id === journal.newAutomationId), journal.txId).toHaveLength(0);
          expect(diskAgent.routine?.automationId, journal.txId).toBe(journal.newAutomationId);
        } else {
          // With no new automation in that host state, only a single replacement may exist.
          expect(liveIDs.length, journal.txId).toBeLessThanOrEqual(1);
          const hasRoutineRepair = listed.repairs?.some(
            (repair) => repair.kind === "routine" && repair.txId === journal.txId,
          );
          expect(hasRoutineRepair, journal.txId).toBe(false);
        }
        for (const capAuto of cap.automations) {
          expect(liveIDs, journal.txId).toContain(String(capAuto.id));
        }
        if (round === 0) hp = await restartFrom(hp);
      }
      await closeHarness(hp);
    }
    expect(sawNull).toBe(true);
    expect(sawCreated).toBe(true);
    await closeHarness(h);
  });

  it("W153 checks multiple marker hits before closing a finalState journal", async () => {
    const base = await openHarness();
    const agent = await saveAgent(base, makeAgent({ name: "W153", routine: makeRoutine(true, "0 9 * * *", "Original") }));
    const files = await dataFiles(base);
    const sessions = sessionsOf(base);
    const record = JSON.parse(files["agents.json"]).agents[0];
    await closeHarness(base);
    const marker = "aut-create-w153";
    const finalRecord = {
      ...record,
      routine: { ...record.routine, automationId: "aut-final-w153", automationName: "Agent-Routine: W153" },
    };
    const snap = { sessionID: record.sessionID, sessionDirectory: record.sessionDirectory, previousSessions: [] };
    const a = snapshotAutomation({
      id: "aut-final-w153",
      name: "Agent-Routine: W153",
      trigger: record.routine.trigger,
      action: { type: "prompt", prompt: "Original", to: { session: record.sessionID } },
      state: { agentSidebarCreateId: marker },
    });
    const b = snapshotAutomation({ ...a, id: "aut-extra-w153", status: "paused" });
    const journal = {
      version: 3,
      txId: "tx-w153",
      agentId: agent.id,
      createdAt: 1,
      oldRecord: { ...snap, routine: record.routine, name: "W153" },
      newRecord: { ...snap, routine: finalRecord.routine, name: "W153" },
      oldAutomationId: record.routine.automationId,
      newAutomationId: a.id,
      createdRecord: null,
      recoveredOldAutomationId: null,
      baselineAutomationIDs: [record.routine.automationId],
      automationCreateMarker: marker,
      finalState: {
        record: finalRecord,
        memoryHash: createHash("sha256").update("", "utf8").digest("hex"),
      },
    };
    const text = JSON.stringify(journal, null, 2);
    let h = await openHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [finalRecord] }, null, 2),
        "routine-journals/tx-w153.json": text,
      },
      sessions,
      automations: [a, b],
      reservedSessionIDs: [String(record.sessionID)],
      reservedAutomationIDs: [record.routine.automationId, a.id, b.id],
    });
    for (let round = 0; round < 2; round++) {
      const listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.kind === "routine")).toBe(true);
      expect(h.automations.has(a.id)).toBe(true);
      expect(h.automations.has(b.id)).toBe(true);
      expect(await fs.readFile(path.join(h.dataDir, "routine-journals/tx-w153.json"), "utf8")).toBe(text);
      if (round === 0) h = await restartFrom(h);
    }
    await closeHarness(h);
    const positiveJournal = { ...journal, txId: "tx-w153-positive" };
    const positiveText = JSON.stringify(positiveJournal, null, 2);
    const hp = await openHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [finalRecord] }, null, 2),
        "routine-journals/tx-w153-positive.json": positiveText,
      },
      sessions,
      automations: [a],
      reservedSessionIDs: [String(record.sessionID)],
      reservedAutomationIDs: [record.routine.automationId, a.id],
    });
    const positiveList = (await hp.rpc("list")) as unknown as ListResult;
    expect(positiveList.repairs?.some((repair) => repair.kind === "routine")).toBe(false);
    expect(hp.automations.has(a.id)).toBe(true);
    expect(hp.deletedAutomations).toEqual([]);
    await expect(fs.access(path.join(hp.dataDir, "routine-journals", "tx-w153-positive.json"))).rejects.toThrow();
    await closeHarness(hp);
  });

  it("W154 preserves both verified and unknown session candidate IDs across restarts", async () => {
    const h = await openHarness();
    const agent = await saveAgent(h, makeAgent({ name: "W154" }));
    const originalCreate = h.ctx.session.create;
    const originalList = h.ctx.session.list;
    const originalGet = h.ctx.session.get;
    let firstSid = "";
    h.ctx.session.create = async (input: any) => {
      const real = await originalCreate(input);
      if (!firstSid) {
        const info = (real as any)?.data ?? real;
        firstSid = String(info.id);
        h.sessions.set("session-unknown-w154", { ...cloneHost(info), id: "session-unknown-w154" } as any);
      }
      return real;
    };
    h.ctx.session.list = async (arg: any) => {
      if (firstSid) {
        const unknown = h.sessions.get("session-unknown-w154");
        if (unknown) return { data: [cloneHost(unknown)] } as any;
      }
      return originalList(arg);
    };
    h.ctx.session.get = async (arg: any) => {
      if (arg?.sessionID === "session-unknown-w154") throw new Error("W154 Get kaputt");
      return originalGet(arg);
    };
    await expect(h.rpc("newChat", { id: agent.id })).rejects.toThrow(/unterschiedliche Session-Kandidaten|Erstellungsreparaturfall/);
    let creation = JSON.parse(await fs.readFile(path.join(h.dataDir, "session-creations.json"), "utf8"));
    expect(creation.items).toHaveLength(1);
    expect(creation.items[0].candidateIDs).toContain(firstSid);
    expect(creation.items[0].unknownCandidateIDs).toContain("session-unknown-w154");
    expect(creation.items[0].conflict).toBe(true);
    expect(h.sessions.has(firstSid)).toBe(true);
    expect(h.sessions.has("session-unknown-w154")).toBe(true);
    let h2 = await restartFrom(h);
    for (let round = 0; round < 2; round++) {
      creation = JSON.parse(await fs.readFile(path.join(h2.dataDir, "session-creations.json"), "utf8"));
      expect(creation.items).toHaveLength(1);
      expect(creation.items[0].candidateIDs).toContain(firstSid);
      expect(creation.items[0].candidateIDs).toContain("session-unknown-w154");
      expect(creation.items[0].conflict).toBe(true);
      expect(h2.sessions.has(firstSid)).toBe(true);
      expect(h2.sessions.has("session-unknown-w154")).toBe(true);
      if (round === 0) h2 = await restartFrom(h2);
    }
    await closeHarness(h2);
  });

  it("W156 treats missing/divergent Get IDs as unknown candidates and keeps the marker", async () => {
    for (const mode of ["missing", "mismatch"] as const) {
      const h = await openHarness();
      const agent = await saveAgent(h, makeAgent({ name: `W156-${mode}` }));
      const originalCreate = h.ctx.session.create;
      const originalList = h.ctx.session.list;
      const originalGet = h.ctx.session.get;
      let createdSid = "";
      let created = false;
      h.ctx.session.create = async (input: any) => {
        const real = await originalCreate(input);
        const info = (real as any)?.data ?? real;
        createdSid = String(info.id);
        created = true;
        return real;
      };
      h.ctx.session.list = async (arg: any) => (created ? { data: [] } as any : originalList(arg));
      h.ctx.session.get = async (arg: any) => {
        if (created && arg?.sessionID === createdSid) {
          const real = await originalGet(arg);
          const info = (real as any)?.data ?? real;
          if (mode === "missing") {
            const { id: _drop, ...without } = info;
            return { data: without } as any;
          }
          return { data: { ...info, id: "session-wrong-w156" } } as any;
        }
        return originalGet(arg);
      };
      await expect(h.rpc("newChat", { id: agent.id })).rejects.toThrow(/Erstellungsreparaturfall|nicht sicher/);
      let hr = h;
      for (let round = 0; round < 2; round++) {
        const creation = JSON.parse(await fs.readFile(path.join(hr.dataDir, "session-creations.json"), "utf8"));
        const repairs = await dataFiles(hr);
        const repairText = repairs["session-repairs.json"] ?? "";
        const heldInMarker = Array.isArray(creation.items) && creation.items.length === 1;
        if (heldInMarker) {
          expect(creation.items[0].unknownCandidateIDs, mode).toContain(createdSid);
          expect(creation.items[0].conflict, mode).toBe(true);
        } else {
          // A stable restart may resolve the single confirmed session into a durable repair.
          expect(repairText, mode).toContain(createdSid);
          expect(repairText, mode).toContain("session-create-");
        }
        expect(hr.sessions.has(createdSid), mode).toBe(true);
        expect(hr.removedSessions, mode).toEqual([]);
        if (round === 0) hr = await restartFrom(hr);
      }
      await closeHarness(hr);
    }
  });
});
