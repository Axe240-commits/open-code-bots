import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { AgentInput, AgentView, ListResult } from "../src/types.js";
import { createHarness, type Harness } from "./harness.js";
import { keepSingleRoutine } from "./single-routine.js";

// The code for the single routine from before the list; see src/single-routine.ts.
keepSingleRoutine([
  "K108 rejects conflicting old/new automation ID representations and keeps the journal untouched",
  "K109 keeps the old routine active when replacement session creation leaves a new open marker",
  "K110 treats an own-marker automation with mismatching signature as unconfirmed and keeps its session",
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



describe("review22 K108-K111 and W147-W151", () => {
  it("K108 rejects conflicting old/new automation ID representations and keeps the journal untouched", async () => {
    const base = await openHarness();
    const agent = await saveAgent(base, makeAgent({ name: "K108", routine: makeRoutine(true, "0 9 * * *", "Alt") }));
    const baseFiles = await dataFiles(base);
    const record = JSON.parse(baseFiles["agents.json"]).agents[0];
    const baseSessions = sessionsOf(base);
    const oldAutomation = String(record.routine.automationId);
    await closeHarness(base);
    const snap = {
      sessionID: record.sessionID,
      sessionDirectory: record.sessionDirectory,
      previousSessions: [...(record.previousSessions ?? [])],
    };
    const conflictingOther = snapshotAutomation({
      id: "aut-other-k108",
      name: "Agent-Routine: K108",
      trigger: record.routine.trigger,
      action: { type: "prompt", prompt: "Alt", to: { session: record.sessionID } },
    });
    const makeJournal = (txId: string, extra: Record<string, any>) => ({
      version: 3,
      txId,
      agentId: agent.id,
      createdAt: 1,
      oldRecord: { ...snap, routine: record.routine, name: "K108" },
      newRecord: { ...snap, routine: { ...record.routine, prompt: "Neu", automationId: null }, name: "K108" },
      oldAutomationId: oldAutomation,
      newAutomationId: null,
      createdRecord: null,
      recoveredOldAutomationId: null,
      ...extra,
    });
    const variants: Array<[string, any]> = [
      ["old top-level differs from snapshot", makeJournal("tx-k108-old", { oldAutomationId: "aut-other-k108" })],
      [
        "new top-level differs from snapshot",
        makeJournal("tx-k108-new", {
          newRecord: { ...snap, routine: { ...record.routine, prompt: "Neu", automationId: "automation-99" }, name: "K108" },
          newAutomationId: "automation-other",
        }),
      ],
    ];
    for (const [label, journal] of variants) {
      const text = JSON.stringify(journal, null, 2);
      let h = await openHarness({
        files: {
          "agents.json": baseFiles["agents.json"],
          [`routine-journals/${journal.txId}.json`]: text,
        },
        sessions: baseSessions,
        automations: [conflictingOther],
        reservedSessionIDs: [String(record.sessionID)],
        reservedAutomationIDs: [oldAutomation, "aut-other-k108"],
      });
      for (let round = 0; round < 2; round++) {
        const listed = (await h.rpc("list")) as unknown as ListResult;
        expect(listed.repairs?.some((repair) => repair.kind === "routine" && repair.txId === journal.txId), label).toBe(true);
        expect(h.automations.has("aut-other-k108"), label).toBe(true);
        expect(await fs.readFile(path.join(h.dataDir, "routine-journals", `${journal.txId}.json`), "utf8"), label).toBe(text);
        expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8"), label).toBe(baseFiles["agents.json"]);
        if (round === 0) h = await restartFrom(h);
      }
      await closeHarness(h);
    }
  });

  it("K109 keeps the old routine active when replacement session creation leaves a new open marker", async () => {
    const h = await openHarness();
    const agent = await saveAgent(h, makeAgent({ name: "K109", routine: makeRoutine(true) }));
    const oldSession = String(agent.sessionID);
    await h.ctx.session.update({ sessionID: oldSession, archived: true } as any);
    const originalCreate = h.ctx.experimental.automation.create;
    let autoFailed = false;
    h.ctx.experimental.automation.create = async (payload: any) => {
      if (!autoFailed) {
        autoFailed = true;
        throw Object.assign(new Error("K109 neue Automation kaputt"), { status: 400 });
      }
      return originalCreate(payload);
    };
    const originalSessionCreate = h.ctx.session.create;
    const originalSessionList = h.ctx.session.list;
    let sessionCreateCount = 0;
    let restoreSessionAttempt = false;
    h.ctx.session.create = async (input: any) => {
      const real = await originalSessionCreate(input);
      sessionCreateCount += 1;
      if (sessionCreateCount === 2) {
        restoreSessionAttempt = true;
        return { data: { id: 123 } } as any;
      }
      return real;
    };
    h.ctx.session.list = async (arg: any) => {
      if (restoreSessionAttempt) throw new Error("K109 Sessionliste kaputt");
      return originalSessionList(arg);
    };
    await expect(
      saveExisting(h, agent.id, makeAgent({ name: "K109", routine: makeRoutine(true, "0 15 * * *", "Neu") })),
    ).rejects.toThrow(/Routine|Reparatur|offen/i);
    expect(autoFailed).toBe(true);
    expect(restoreSessionAttempt).toBe(true);
    const diskAgent = JSON.parse(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).agents.find(
      (item: any) => item.id === agent.id,
    );
    expect(diskAgent.routine?.enabled).toBe(true);
    const view = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(view.routine?.enabled).toBe(true);
    const files = await dataFiles(h);
    expect(Object.keys(files).some((name) => name.startsWith("routine-journals/"))).toBe(true);
    const creation = JSON.parse(files["session-creations.json"] ?? "{}");
    expect((creation.items ?? []).length).toBeGreaterThanOrEqual(1);
    let h2 = h;
    for (let round = 0; round < 2; round++) {
      h2 = await restartFrom(h2);
      const listed = (await h2.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.length ?? 0).toBeGreaterThanOrEqual(1);
      const diskAfter = JSON.parse(await fs.readFile(path.join(h2.dataDir, "agents.json"), "utf8")).agents.find(
        (item: any) => item.id === agent.id,
      );
      expect(diskAfter.routine?.enabled).toBe(true);
      const viewAfter = (await h2.rpc("get", { id: agent.id })) as unknown as AgentView;
      expect(viewAfter.routine?.enabled).toBe(true);
    }
    await closeHarness(h2);
  });

  it("K110 treats an own-marker automation with mismatching signature as unconfirmed and keeps its session", async () => {
    const h = await openHarness();
    const agent = await saveAgent(h, makeAgent({ name: "K110", routine: makeRoutine(true) }));
    const oldSession = String(agent.sessionID);
    await h.ctx.session.update({ sessionID: oldSession, archived: true } as any);
    const originalCreate = h.ctx.experimental.automation.create;
    let createCalls = 0;
    let wrongAutomationID = "";
    h.ctx.experimental.automation.create = async (payload: any) => {
      createCalls += 1;
      const real = await originalCreate(payload);
      if (createCalls === 2) {
        const info = (real as any)?.data ?? real;
        wrongAutomationID = String(info.id);
        h.automations.set(wrongAutomationID, { ...info, id: wrongAutomationID, name: "Falscher Name K110" } as any);
        throw new Error("K110 Antwort verloren");
      }
      return real;
    };
    let failedPersist = false;
    await withPatch(
      "rename",
      (original) => async (from, to) => {
        if (!failedPersist && String(to).endsWith("/agents.json")) {
          failedPersist = true;
          throw new Error("K110 agents.json kaputt");
        }
        return original(from, to);
      },
      async () => {
        await expect(h.rpc("newChat", { id: agent.id })).rejects.toThrow(/Routine|Reparatur|offen/i);
      },
    );
    expect(failedPersist).toBe(true);
    expect(createCalls).toBeGreaterThanOrEqual(2);
    expect(wrongAutomationID).toBeTruthy();
    expect(h.automations.has(wrongAutomationID)).toBe(true);
    const files = await dataFiles(h);
    const journalName = Object.keys(files).find((name) => name.startsWith("routine-journals/"));
    expect(journalName).toBeTruthy();
    const journal = JSON.parse(files[journalName!]);
    const replacementSession = String(journal.newRecord?.sessionID ?? "");
    expect(replacementSession).toBeTruthy();
    expect(h.sessions.has(replacementSession)).toBe(true);
    expect(h.automations.get(wrongAutomationID)?.action?.to?.session).toBe(replacementSession);
    const owners = JSON.parse(files["session-owners.json"]);
    expect(owners.entries).toContainEqual({ sessionID: replacementSession, agentId: agent.id });
    let h2 = await restartFrom(h, { files });
    for (let round = 0; round < 2; round++) {
      expect(h2.sessions.has(replacementSession)).toBe(true);
      expect(h2.automations.has(wrongAutomationID)).toBe(true);
      expect(h2.createdAutomations).toHaveLength(0);
      expect(h2.automations.get(wrongAutomationID)?.action?.to?.session).toBe(replacementSession);
      if (round === 0) h2 = await restartFrom(h2);
    }
    await closeHarness(h2);
  });

  it("K111 keeps journal and backup when an absent agent still has a replacement automation", async () => {
    for (const mode of ["matching marker", "wrong marker direct id", "missing marker direct id", "lost response marker"] as const) {
      const sessionID = "session-k111";
      const txId = `tx-k111-${mode.replace(/\s+/g, "-")}`;
      const routine = {
        enabled: true,
        trigger: { type: "cron", cron: "0 9 * * *" },
        prompt: "Rout",
        automationId: "aut-old-k111",
        automationName: "Agent-Routine: OldK111",
      };
      const snap = { sessionID, sessionDirectory: "/tmp/work", previousSessions: [] };
      const marker = "aut-create-k111";
      const candidate = snapshotAutomation({
        id: "aut-cand-k111",
        name: "Agent-Routine: OldK111",
        trigger: routine.trigger,
        action: { type: "prompt", prompt: "Rout", to: { session: sessionID } },
        ...(mode === "matching marker" || mode === "lost response marker"
          ? { state: { agentSidebarCreateId: marker } }
          : mode === "wrong marker direct id"
            ? { state: { agentSidebarCreateId: "aut-create-other" } }
            : {}),
      });
      const intent = {
        version: 2,
        txId,
        kind: "agent",
        id: "lead-k111",
        createdAt: 1,
        phase: "preparing",
        entries: [],
        deletedSessions: [sessionID],
        missingTeamSessions: [],
        sessionSteps: [{ sessionID, ownerKind: "agent", state: "confirmed" }],
        handoffSteps: [],
        sessionUpdates: [],
        automationDeletes: [{ automationId: "aut-old-k111", state: "confirmed" }],
        replacement: mode === "lost response marker" ? {
          agentId: "lead-k111",
          routine,
          snapshot: snap,
          automationId: null,
          state: "planned",
        } : null,
        replacementAutomationId: mode === "lost response marker" ? null : "aut-cand-k111",
        replacementSnapshot: snap,
        baselineAutomationIDs: [],
        automationCreateMarker: mode === "missing marker direct id" ? undefined : marker,
        teamSnapshots: [],
        agentSnapshot: storedAgent("lead-k111", "LeadK111", { routine, ...snap }),
        oldAutomationSnapshot: { routine, snapshot: snap },
      };
      const original = JSON.stringify(intent, null, 2);
      let h = await openHarness({
        files: {
          "agents.json": JSON.stringify({ version: 1, agents: [] }),
          [`deletion-intents/${txId}.json`]: original,
          [`deletion-trash/${txId}/memory/lead-k111.md`]: "Sicherung K111",
        },
        automations: [candidate],
        reservedAutomationIDs: ["aut-old-k111", "aut-cand-k111"],
        reservedSessionIDs: [sessionID],
      });
      for (let round = 0; round < 2; round++) {
        const listed = (await h.rpc("list")) as unknown as ListResult;
        expect(listed.repairs?.some((repair) => repair.txId === txId), mode).toBe(true);
        expect(h.automations.has(candidate.id), mode).toBe(true);
        expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${txId}.json`), "utf8"), mode).toBe(original);
        expect(await fs.readFile(path.join(h.dataDir, "deletion-trash", txId, "memory", "lead-k111.md"), "utf8"), mode).toBe("Sicherung K111");
        if (round === 0) h = await restartFrom(h);
      }
      await closeHarness(h);
    }
  });
});

describe("review22 W147-W151 warnings", () => {
  it("W147 retains conflict protection when persisting the conflict fails and before startup reconciliation", async () => {
    const base = await openHarness();
    const agent = await saveAgent(base, makeAgent({ name: "W147" }));
    const other = await saveAgent(base, makeAgent({ name: "W147Other" }));
    await base.rpc("ensureSession", { id: agent.id });
    const sid = String(((await base.rpc("get", { id: agent.id })) as unknown as AgentView).sessionID);
    const files = await dataFiles(base);
    const sessions = sessionsOf(base).map((session) =>
      session.id === sid ? { ...session, metadata: { agentSidebarTeamId: "team-wrong-w147" } } : session,
    );
    const agents = JSON.parse(files["agents.json"]);
    for (const item of agents.agents) if (item.id === agent.id) item.sessionID = sid;
    files["agents.json"] = JSON.stringify(agents, null, 2);
    const creation = {
      version: 1,
      items: [
        {
          marker: "session-create-w147-conflict",
          kind: "agent",
          targetId: agent.id,
          directory: "/tmp/work",
          createdAt: 1,
          foundSessionID: sid,
        },
      ],
    };
    files["session-creations.json"] = JSON.stringify(creation, null, 2);
    await closeHarness(base);
    let h: Harness | null = null;
    let failedConflictWrite = false;
    await withPatch(
      "rename",
      (original) => async (from, to) => {
        if (String(to).endsWith("/session-creations.json")) {
          const text = await fs.readFile(String(from), "utf8").catch(() => "");
          try {
            const parsed = JSON.parse(text);
            if (parsed.items?.some((item: any) => item.conflict === true)) {
              failedConflictWrite = true;
              throw new Error("W147 Konflikt-Write kaputt");
            }
          } catch (error) {
            if (error instanceof Error && error.message === "W147 Konflikt-Write kaputt") throw error;
          }
        }
        return original(from, to);
      },
      async () => {
        h = await openHarness({ files, sessions, automations: [] });
      },
    );
    expect(failedConflictWrite).toBe(true);
    expect(h).toBeTruthy();
    const listed = (await h!.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((repair) => repair.label.includes("session-create-w147-conflict"))).toBe(true);
    await saveAgent(h!, makeAgent({ name: "W147Independent" }));
    const creationAfter = JSON.parse(await fs.readFile(path.join(h!.dataDir, "session-creations.json"), "utf8"));
    expect(creationAfter.items).toHaveLength(1);
    expect(other.id).toBeTruthy();
    await closeHarness(h!);
  });

  it("W148 stores unknown candidates durably and treats confirmed plus unknown candidates as conflict", async () => {
    // unknown candidate survives failed Get and resolves after restart with working Get
    {
      const h = await openHarness();
      const agent = await saveAgent(h, makeAgent({ name: "W148Unknown" }));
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
      h.ctx.session.list = async (arg: any) => {
        if (created) return { data: [] } as any;
        return originalList(arg);
      };
      h.ctx.session.get = async (arg: any) => {
        if (created && arg?.sessionID === createdSid) throw new Error("Get technisch weg");
        return originalGet(arg);
      };
      await expect(h.rpc("newChat", { id: agent.id })).rejects.toThrow(/Erstellungsreparaturfall|nicht sicher/);
      const creation = JSON.parse(await fs.readFile(path.join(h.dataDir, "session-creations.json"), "utf8"));
      expect(creation.items).toHaveLength(1);
      expect(creation.items[0].unknownCandidateIDs).toContain(createdSid);
      expect(creation.items[0].conflict).toBe(true);
      let h2 = await restartFrom(h);
      const listed = (await h2.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.kind === "session")).toBe(true);
      const repairs = JSON.parse(await fs.readFile(path.join(h2.dataDir, "session-repairs.json"), "utf8"));
      expect(repairs.items.some((item: any) => item.sessionID === createdSid)).toBe(true);
      expect(h2.sessions.has(createdSid)).toBe(true);
      await closeHarness(h2);
    }
    // confirmed direct S1 plus technically unknown listed S2 -> conflict, neither adopted
    {
      const h = await openHarness();
      const agent = await saveAgent(h, makeAgent({ name: "W148Mixed" }));
      const originalCreate = h.ctx.session.create;
      const originalGet = h.ctx.session.get;
      const originalList = h.ctx.session.list;
      let firstSid = "";
      h.ctx.session.create = async (input: any) => {
        const real = await originalCreate(input);
        if (!firstSid) {
          const info = (real as any)?.data ?? real;
          firstSid = String(info.id);
          h.sessions.set("session-unknown-w148", { ...cloneHost(info), id: "session-unknown-w148" } as any);
        }
        return real;
      };
      h.ctx.session.list = async (arg: any) => {
        if (firstSid) {
          const unknown = h.sessions.get("session-unknown-w148");
          if (unknown) return { data: [cloneHost(unknown)] } as any;
        }
        return originalList(arg);
      };
      h.ctx.session.get = async (arg: any) => {
        if (arg?.sessionID === "session-unknown-w148") throw new Error("W148 Get kaputt");
        return originalGet(arg);
      };
      await expect(h.rpc("newChat", { id: agent.id })).rejects.toThrow(/unterschiedliche Session-Kandidaten|Erstellungsreparaturfall/);
      expect(h.sessions.has(firstSid)).toBe(true);
      expect(h.sessions.has("session-unknown-w148")).toBe(true);
      expect(h.removedSessions).toEqual([]);
      expect(((await h.rpc("get", { id: agent.id })) as unknown as AgentView).sessionID).toBeNull();
      const creation = JSON.parse(await fs.readFile(path.join(h.dataDir, "session-creations.json"), "utf8"));
      expect(creation.items[0].unknownCandidateIDs).toContain("session-unknown-w148");
      await closeHarness(h);
    }
  });

  it("W149 rejects invalid cursor subfields before claiming no marker match", async () => {
    for (const [label, cursor] of [
      ["next null", { next: null }],
      ["previous number", { previous: 42 }],
      ["unknown field", { next: "abc", unknown: true }],
      ["previous empty", { previous: "" }],
    ] as const) {
      const h = await openHarness();
      const agent = await saveAgent(h, makeAgent({ name: `W149-${label}` }));
      const originalCreate = h.ctx.session.create;
      let created = false;
      h.ctx.session.create = async (input: any) => {
        await originalCreate(input);
        created = true;
        throw new Error("Antwort verloren");
      };
      h.ctx.session.list = async () => (created ? ({ data: [], cursor } as any) : ({ data: [] } as any));
      await expect(h.rpc("newChat", { id: agent.id })).rejects.toThrow(/Erstellungsreparaturfall|nicht sicher/);
      const creation = JSON.parse(await fs.readFile(path.join(h.dataDir, "session-creations.json"), "utf8"));
      expect(creation.items, label).toHaveLength(1);
      const listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.kind === "session"), label).toBe(true);
      await closeHarness(h);
    }
  });

  it("W150 detects multiple matching marker resources before accepting a direct automation ID", async () => {
    const sessionID = "session-w150";
    const txId = "tx-w150";
    const routine = {
      enabled: true,
      trigger: { type: "cron", cron: "0 9 * * *" },
      prompt: "Rout",
      automationId: "aut-old-w150",
      automationName: "Agent-Routine: W150",
    };
    const snap = { sessionID, sessionDirectory: "/tmp/work", previousSessions: [] };
    const marker = "aut-create-w150";
    const active = snapshotAutomation({
      id: "aut-direct-w150",
      name: "Agent-Routine: W150",
      trigger: routine.trigger,
      action: { type: "prompt", prompt: "Rout", to: { session: sessionID } },
      state: { agentSidebarCreateId: marker },
    });
    const paused = snapshotAutomation({
      id: "aut-paused-w150",
      name: "Agent-Routine: W150",
      status: "paused",
      trigger: routine.trigger,
      action: { type: "prompt", prompt: "Rout", to: { session: sessionID } },
      state: { agentSidebarCreateId: marker },
    });
    const intent = {
      version: 2,
      txId,
      kind: "agent",
      id: "lead-w150",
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
      replacementAutomationId: active.id,
      replacementSnapshot: snap,
      baselineAutomationIDs: [],
      automationCreateMarker: marker,
      teamSnapshots: [],
      agentSnapshot: storedAgent("lead-w150", "LeadW150", { routine, ...snap }),
      oldAutomationSnapshot: { routine, snapshot: snap },
    };
    const original = JSON.stringify(intent, null, 2);
    let h = await openHarness({
      files: {
        "agents.json": JSON.stringify({
          version: 1,
          agents: [storedAgent("lead-w150", "LeadW150", { routine, ...snap })],
        }),
        [`deletion-intents/${txId}.json`]: original,
      },
      sessions: [{ id: sessionID, agent: "lead-w150", title: "W150", metadata: {}, location: { directory: "/tmp/work" } }],
      automations: [active, paused],
      reservedAutomationIDs: [routine.automationId, active.id, paused.id],
      reservedSessionIDs: [sessionID],
    });
    for (let round = 0; round < 2; round++) {
      const listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.txId === txId)).toBe(true);
      expect(h.automations.has(active.id)).toBe(true);
      expect(h.automations.has(paused.id)).toBe(true);
      expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${txId}.json`), "utf8")).toBe(original);
      if (round === 0) h = await restartFrom(h);
    }
    await closeHarness(h);
  });

  it("W151 requires regular ownership criteria before startup reconciliation accepts a marker", async () => {
    const h = await openHarness();
    const agent = await saveAgent(h, makeAgent({ name: "W151" }));
    await h.rpc("ensureSession", { id: agent.id });
    const sid = String(((await h.rpc("get", { id: agent.id })) as unknown as AgentView).sessionID);
    const files = await dataFiles(h);
    const sessions = sessionsOf(h).map((session) =>
      session.id === sid
        ? {
            ...session,
            metadata: {
              ...session.metadata,
              agentSidebarCreateId: "session-create-w151",
              agentSidebarTeamId: "team-conflict-w151",
            },
          }
        : session,
    );
    const agents = JSON.parse(files["agents.json"]);
    for (const item of agents.agents) if (item.id === agent.id) item.sessionID = sid;
    files["agents.json"] = JSON.stringify(agents, null, 2);
    files["session-creations.json"] = JSON.stringify(
      {
        version: 1,
        items: [
          {
            marker: "session-create-w151",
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
    await closeHarness(h);
    let h2 = await openHarness({ files, sessions, automations: [] });
    let creation = JSON.parse(await fs.readFile(path.join(h2.dataDir, "session-creations.json"), "utf8"));
    expect(creation.items).toHaveLength(1);
    expect(creation.items[0].conflict).toBe(true);
    await saveAgent(h2, makeAgent({ name: "W151Independent" }));
    creation = JSON.parse(await fs.readFile(path.join(h2.dataDir, "session-creations.json"), "utf8"));
    expect(creation.items).toHaveLength(1);
    const listed = (await h2.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((repair) => repair.label.includes("session-create-w151"))).toBe(true);
    h2 = await restartFrom(h2);
    creation = JSON.parse(await fs.readFile(path.join(h2.dataDir, "session-creations.json"), "utf8"));
    expect(creation.items).toHaveLength(1);
    await closeHarness(h2);
  });
});
