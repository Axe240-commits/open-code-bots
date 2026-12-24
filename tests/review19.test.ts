import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { AgentInput, AgentView, ListResult, TeamView } from "../src/types.js";
import { createHarness, type Harness } from "./harness.js";
import { keepSingleRoutine } from "./single-routine.js";

// The code for the single routine from before the list; see src/single-routine.ts.
keepSingleRoutine([
  "K98 rejects an unconfirmed post-create empty list and never trusts a syntactically valid fake ID",
  "K99 requires a durably stored baseline before create and refuses signature adoption without provenance",
  "W129 keeps creation markers until a durable outcome and clears them after persist, confirmed removal or persisted repair",
  "W130 records durable session repairs for failed newChat and routine-save cleanup",
  "W132 validates model formats, resource ID formats and JSON code args per the host contract",
  "W133 accepts a persisted replacement with confirmed original session steps and cleaned previous history",
  "W134 treats a concurrent matching unmarked automation as unverified ambiguity, never adopting or deleting it",
]);

const activeHarnesses = new Set<Harness>();
const reservedByHarness = new WeakMap<Harness, { sessions: string[]; automations: string[] }>();
const settle = () => new Promise((resolve) => setTimeout(resolve, 40));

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

describe("review19 K98-K101 critical fixes", () => {
  it("K98 rejects an unconfirmed post-create empty list and never trusts a syntactically valid fake ID", async () => {
    const h = await openHarness();
    const agent = await saveAgent(h, makeAgent({ name: "K98" }));
    await h.rpc("ensureSession", { id: agent.id });
    h.ctx.experimental.automation.create = async () => ({ data: { id: "aut_fake_k98" } }) as any;
    const originalList = h.ctx.experimental.automation.list;
    let calls = 0;
    h.ctx.experimental.automation.list = async (_arg: any) => {
      calls += 1;
      if (calls === 1) return { data: [] } as any;
      return { data: [] } as any;
    };
    await expect(
      saveExisting(h, agent.id, makeAgent({ name: "K98", routine: makeRoutine(true) })),
    ).rejects.toThrow(/unbestätigt|keine bestätigte|Reparaturfall/);
    expect(h.automations.has("aut_fake_k98")).toBe(false);
    const agentsDisk = JSON.parse(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8"));
    expect(agentsDisk.agents[0].routine).toBeNull();
    const journals = Object.keys(await dataFiles(h)).filter((name) => name.startsWith("routine-journals/"));
    expect(journals).toHaveLength(1);
    h.ctx.experimental.automation.list = originalList;
    await closeHarness(h);
  });

  it("K99 requires a durably stored baseline before create and refuses signature adoption without provenance", async () => {
    // failed baseline journal write must prevent the host create
    {
      const h = await openHarness();
      const agent = await saveAgent(h, makeAgent({ name: "K99" }));
      await h.rpc("ensureSession", { id: agent.id });
      const originalCreate = h.ctx.experimental.automation.create;
      let createCalls = 0;
      h.ctx.experimental.automation.create = async (input: any) => {
        createCalls += 1;
        return originalCreate(input);
      };
      let failed = false;
      await withPatch(
        "rename",
        (original) => async (from, to) => {
          if (!failed && String(to).includes("/routine-journals/") && String(to).endsWith(".json")) {
            const text = await fs.readFile(String(from), "utf8").catch(() => "");
            try {
              const parsed = JSON.parse(text);
              if (parsed && parsed.automationCreateMarker && Array.isArray(parsed.baselineAutomationIDs)) {
                failed = true;
                throw new Error("Baseline-Journal nicht schreibbar");
              }
            } catch (error) {
              if (error instanceof Error && error.message === "Baseline-Journal nicht schreibbar") throw error;
            }
          }
          return original(from, to);
        },
        async () => {
          await expect(
            saveExisting(h, agent.id, makeAgent({ name: "K99", routine: makeRoutine(true) })),
          ).rejects.toThrow(/Routine konnte nicht angelegt|Journal/);
        },
      );
      expect(failed).toBe(true);
      expect(createCalls).toBe(0);
      expect(h.automations.size).toBe(0);
      await closeHarness(h);
    }

    // crash before baseline/marker and a pre-existing matching automation must not be auto-adopted
    {
      const h = await openHarness();
      const agent = await saveAgent(h, makeAgent({ name: "K99Legacy" }));
      await h.rpc("ensureSession", { id: agent.id });
      const sid = String(((await h.rpc("get", { id: agent.id })) as unknown as AgentView).sessionID);
      const diskAgents = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
      const sessions = sessionsOf(h).map((session) => ({
        ...session,
        location: { directory: "/tmp/work" },
      }));
      await closeHarness(h);
      const agentDiskPayload = JSON.parse(diskAgents);
      agentDiskPayload.agents[0].directory = "/tmp/work";
      agentDiskPayload.agents[0].sessionDirectory = "/tmp/work";
      const fixedAgents = JSON.stringify(agentDiskPayload, null, 2);
      const matching = snapshotAutomation({
        id: "aut-existing-k99",
        name: "Agent-Routine: K99Legacy",
        action: { type: "prompt", prompt: "Routine ausführen", to: { session: sid } },
      });
      const journal = {
        version: 3,
        txId: "tx-k99-legacy",
        agentId: agent.id,
        createdAt: 1,
        oldRecord: { sessionID: sid, sessionDirectory: "/tmp/work", previousSessions: [], routine: null, name: "K99Legacy" },
        newRecord: {
          sessionID: sid,
          sessionDirectory: "/tmp/work",
          previousSessions: [],
          routine: makeRoutine(true),
          name: "K99Legacy",
        },
        oldAutomationId: null,
        newAutomationId: null,
        createdRecord: null,
        recoveredOldAutomationId: null,
      };
      let h2 = await openHarness({
        files: {
          "agents.json": fixedAgents,
          "routine-journals/tx-k99-legacy.json": JSON.stringify(journal, null, 2),
        },
        sessions,
        automations: [matching],
        reservedAutomationIDs: [matching.id],
        reservedSessionIDs: [sid],
      });
      const view = (await h2.rpc("get", { id: agent.id })) as unknown as AgentView;
      expect(view.routine).toBeNull();
      expect(((await h2.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "routine")).toBe(true);
      expect(h2.automations.has(matching.id)).toBe(true);
      expect(h2.automations.size).toBe(1);
      h2 = await restartFrom(h2);
      expect(h2.automations.has(matching.id)).toBe(true);
      expect(h2.automations.size).toBe(1);
      expect(((await h2.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "routine")).toBe(true);
      await closeHarness(h2);
    }
  });

  it("K100 blocks regular deletion and recovery when a host session exists but the ownership register conflicts", async () => {
    // regular remove with host session present
    {
      const base = await openHarness();
      const agent = await saveAgent(base, makeAgent({ name: "K100", routine: makeRoutine(true) }));
      const sessionID = String(agent.sessionID);
      const automationID = String(agent.routine?.automationId);
      const baseFiles = await dataFiles(base);
      const sessions = sessionsOf(base);
      const automations = automationsOf(base);
      await closeHarness(base);
      const entries = [
        { sessionID, agentId: agent.id },
        { sessionID, agentId: "other-k100" },
      ];
      let h = await openHarness({
        files: { ...baseFiles, "session-owners.json": JSON.stringify({ version: 1, entries }, null, 2) },
        sessions,
        automations,
        reservedSessionIDs: [sessionID],
        reservedAutomationIDs: [automationID],
      });
      await expect(h.rpc("remove", { id: agent.id })).rejects.toThrow(/Eigentum|Konflikt|widerspr|bestätigt|Pausenzustand/);
      expect(h.sessions.has(sessionID)).toBe(true);
      expect(h.sessions.get(sessionID)?.agent).toBe(agent.id);
      expect(h.automations.has(automationID)).toBe(true);
      const listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.kind === "session" && /widersprüch/i.test(repair.label))).toBe(true);
      h = await restartFrom(h);
      expect(h.sessions.has(sessionID)).toBe(true);
      expect(h.automations.has(automationID)).toBe(true);
      await closeHarness(h);
    }

    // startup recovery with explicit confirmed deletion step, live automation and host session present
    {
      const sessionID = "session-k100";
      const automationID = "aut-k100";
      const routine = {
        enabled: true,
        trigger: { type: "cron", cron: "0 9 * * *" },
        prompt: "Rout",
        automationId: automationID,
        automationName: "Agent-Routine: Gone",
      };
      const snapshot = { sessionID, sessionDirectory: "/tmp/work", previousSessions: [] };
      const intent = {
        version: 2,
        txId: "tx-k100",
        kind: "agent",
        id: "lead-k100",
        createdAt: 1,
        phase: "preparing",
        entries: [],
        deletedSessions: [sessionID],
        missingTeamSessions: [],
        sessionSteps: [{ sessionID, ownerKind: "agent", state: "confirmed" }],
        handoffSteps: [],
        sessionUpdates: [],
        automationDeletes: [{ automationId: automationID, state: "planned" }],
        replacement: null,
        replacementAutomationId: null,
        replacementSnapshot: null,
        teamSnapshots: [],
        agentSnapshot: storedAgent("lead-k100", "Lead", { routine, ...snapshot }),
        oldAutomationSnapshot: { routine, snapshot },
      };
      const original = JSON.stringify(intent, null, 2);
      let h = await openHarness({
        files: {
          "agents.json": JSON.stringify({ version: 1, agents: [] }),
          "session-owners.json": JSON.stringify(
            {
              version: 1,
              entries: [
                { sessionID, agentId: "lead-k100" },
                { sessionID, agentId: "other-k100" },
              ],
            },
            null,
            2,
          ),
          "deletion-intents/tx-k100.json": original,
        },
        sessions: [
          {
            id: sessionID,
            agent: "lead-k100",
            title: "K100 Chat",
            metadata: {},
            location: { directory: "/tmp/work" },
          },
        ],
        automations: [
          snapshotAutomation({
            id: automationID,
            name: "Agent-Routine: Gone",
            action: { type: "prompt", prompt: "Rout", to: { session: sessionID } },
          }),
        ],
        reservedAutomationIDs: [automationID],
        reservedSessionIDs: [sessionID],
      });
      for (let round = 0; round < 2; round++) {
        const listed = (await h.rpc("list")) as unknown as ListResult;
        expect(listed.repairs?.some((repair) => repair.txId === "tx-k100")).toBe(true);
        expect(h.automations.has(automationID)).toBe(true);
        expect(h.sessions.has(sessionID)).toBe(true);
        expect(await fs.readFile(path.join(h.dataDir, "deletion-intents/tx-k100.json"), "utf8")).toBe(original);
        if (round === 0) h = await restartFrom(h);
      }
      await closeHarness(h);
    }
  });

  it("K101 binds session.get answers to the requested ID and does not adopt mismatched Get results", async () => {
    // Create answers with foreign S1 while the actually created S2 is found via marker; a mismatched
    // get(S1) result must be rejected without deleting S1.
    {
      const base = await openHarness();
      const foreign = await saveAgent(base, makeAgent({ name: "K101Foreign" }));
      await base.rpc("ensureSession", { id: foreign.id });
      const foreignSid = String(((await base.rpc("get", { id: foreign.id })) as unknown as AgentView).sessionID);
      const target = await saveAgent(base, makeAgent({ name: "K101Target" }));
      const files = await dataFiles(base);
      const sessions = sessionsOf(base);
      const automations = automationsOf(base);
      await closeHarness(base);
      const h = await openHarness({ files, sessions, automations, reservedSessionIDs: [foreignSid] });
      const originalCreate = h.ctx.session.create;
      const originalGet = h.ctx.session.get;
      let createdSid = "";
      let createdInfo: any = null;
      h.ctx.session.create = async (input: any) => {
        const real = await originalCreate(input);
        createdInfo = cloneHost((real as any)?.data ?? real);
        createdSid = String(createdInfo?.id ?? "");
        return { data: { id: foreignSid } } as any;
      };
      h.ctx.session.get = async (arg: any) => {
        if (arg?.sessionID === foreignSid) {
          // Only the requested ID differs from the complete actually created session record.
          return { data: cloneHost(createdInfo) } as any;
        }
        return originalGet(arg);
      };
      const next = (await h.rpc("newChat", { id: target.id })) as { sessionID: string };
      expect(next.sessionID).not.toBe(foreignSid);
      expect(next.sessionID).toBe(createdSid);
      expect(h.sessions.has(foreignSid)).toBe(true);
      expect(h.sessions.get(foreignSid)?.agent).toBe(foreign.id);
      expect(h.removedSessions).not.toContain(foreignSid);
      expect(((await h.rpc("get", { id: target.id })) as unknown as AgentView).sessionID).toBe(createdSid);
      await closeHarness(h);
    }

    // Existing session check rejects a get answer with missing/wrong ID before using it
    {
      const h = await openHarness();
      const agent = await saveAgent(h, makeAgent({ name: "K101Existing" }));
      await h.rpc("ensureSession", { id: agent.id });
      const sid = String(((await h.rpc("get", { id: agent.id })) as unknown as AgentView).sessionID);
      const originalGet = h.ctx.session.get;
      h.ctx.session.get = async (arg: any) => {
        const real = await originalGet(arg);
        if (arg?.sessionID === sid) {
          const info = (real as any)?.data ?? real;
          const { id: _drop, ...withoutID } = info;
          return { data: withoutID } as any;
        }
        return real;
      };
      await expect(h.rpc("newChat", { id: agent.id })).rejects.toThrow(/fehlende oder abweichende ID|geprüft/);
      expect(h.sessions.has(sid)).toBe(true);
      expect(h.sessions.get(sid)?.agent).toBe(agent.id);
      expect(h.createdSessions).toHaveLength(1);
      await closeHarness(h);
    }
  });
});

describe("review19 W129-W134 warnings", () => {
  it("W129 keeps creation markers until a durable outcome and clears them after persist, confirmed removal or persisted repair", async () => {
    // successful save: marker stays during automation creation and is finalized after agents.json persist
    {
      const h = await openHarness();
      const agent = await saveAgent(h, makeAgent({ name: "W129" }));
      let markerDuringCreate: any = null;
      const originalCreate = h.ctx.experimental.automation.create;
      h.ctx.experimental.automation.create = async (input: any) => {
        markerDuringCreate = JSON.parse(
          await fs.readFile(path.join(h.dataDir, "session-creations.json"), "utf8"),
        );
        return originalCreate(input);
      };
      const saved = await saveExisting(
        h,
        agent.id,
        makeAgent({ name: "W129", routine: makeRoutine(true) }),
      );
      expect(saved.sessionID).toBeTruthy();
      expect(markerDuringCreate.items).toHaveLength(1);
      expect(markerDuringCreate.items[0].foundSessionID).toBe(saved.sessionID);
      const after = JSON.parse(await fs.readFile(path.join(h.dataDir, "session-creations.json"), "utf8"));
      expect(after.items).toEqual([]);
      await closeHarness(h);
    }

    // failed repair persistence keeps the marker and the session
    {
      const h = await openHarness();
      const agent = await saveAgent(h, makeAgent({ name: "W129RepairFail" }));
      const originalRemove = h.ctx.session.remove;
      h.ctx.session.remove = async () => {
        throw new Error("Session cleanup kaputt");
      };
      let agentsFailed = false;
      let repairFailed = false;
      await withPatch(
        "rename",
        (original) => async (from, to) => {
          if (!agentsFailed && String(to).endsWith("/agents.json")) {
            agentsFailed = true;
            throw new Error("agents.json kaputt");
          }
          if (!repairFailed && String(to).endsWith("/session-repairs.json")) {
            repairFailed = true;
            throw new Error("session-repairs.json kaputt");
          }
          return original(from, to);
        },
        async () => {
          await expect(h.rpc("newChat", { id: agent.id })).rejects.toThrow(/Chat konnte nicht gespeichert|Reparaturfall/);
        },
      );
      h.ctx.session.remove = originalRemove;
      expect(agentsFailed).toBe(true);
      expect(repairFailed).toBe(true);
      const creation = JSON.parse(await fs.readFile(path.join(h.dataDir, "session-creations.json"), "utf8"));
      expect(creation.items).toHaveLength(1);
      const foundSid = String(creation.items[0].foundSessionID);
      expect(h.sessions.has(foundSid)).toBe(true);
      const repairFile = await fs.readFile(path.join(h.dataDir, "session-repairs.json"), "utf8").catch(() => "{}");
      expect(JSON.parse(repairFile || "{}").items ?? []).toEqual([]);
      const h2 = await restartFrom(h);
      const listed = (await h2.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.kind === "session")).toBe(true);
      expect(h2.sessions.has(foundSid)).toBe(true);
      const repairAfter = JSON.parse(await fs.readFile(path.join(h2.dataDir, "session-repairs.json"), "utf8"));
      expect(repairAfter.items.some((item: any) => item.sessionID === foundSid)).toBe(true);
      const creationAfter = JSON.parse(await fs.readFile(path.join(h2.dataDir, "session-creations.json"), "utf8"));
      expect(creationAfter.items).toEqual([]);
      await closeHarness(h2);
    }
  });

  it("W130 records durable session repairs for failed newChat and routine-save cleanup", async () => {
    // newChat persistence fails and host cleanup fails
    {
      const h = await openHarness();
      const agent = await saveAgent(h, makeAgent({ name: "W130Chat" }));
      const originalRemove = h.ctx.session.remove;
      h.ctx.session.remove = async () => {
        throw new Error("Chat cleanup kaputt");
      };
      let failed = false;
      await withPatch(
        "rename",
        (original) => async (from, to) => {
          if (!failed && String(to).endsWith("/agents.json")) {
            failed = true;
            throw new Error("agents.json kaputt");
          }
          return original(from, to);
        },
        async () => {
          await expect(h.rpc("newChat", { id: agent.id })).rejects.toThrow(/Chat konnte nicht gespeichert|Reparaturfall/);
        },
      );
      h.ctx.session.remove = originalRemove;
      expect(failed).toBe(true);
      const repairs = JSON.parse(await fs.readFile(path.join(h.dataDir, "session-repairs.json"), "utf8"));
      expect(repairs.items).toHaveLength(1);
      expect(h.sessions.has(String(repairs.items[0].sessionID))).toBe(true);
      let h2 = await restartFrom(h);
      for (let round = 0; round < 2; round++) {
        const listed = (await h2.rpc("list")) as unknown as ListResult;
        expect(listed.repairs?.some((repair) => repair.kind === "session")).toBe(true);
        expect(h2.sessions.has(String(repairs.items[0].sessionID))).toBe(true);
        if (round === 0) h2 = await restartFrom(h2);
      }
      await closeHarness(h2);
    }

    // routine save final persist and host cleanup both fail
    {
      const h = await openHarness();
      const originalRemove = h.ctx.session.remove;
      h.ctx.session.remove = async () => {
        throw new Error("Routine-Session cleanup kaputt");
      };
      let failed = false;
      await withPatch(
        "rename",
        (original) => async (from, to) => {
          if (!failed && String(to).endsWith("/agents.json")) {
            failed = true;
            throw new Error("agents.json kaputt");
          }
          return original(from, to);
        },
        async () => {
          await expect(saveAgent(h, makeAgent({ name: "W130Routine", routine: makeRoutine(true) }))).rejects.toThrow(
            /Speichern fehlgeschlagen|Routine konnte|Reparaturfall|entfernt/,
          );
        },
      );
      h.ctx.session.remove = originalRemove;
      expect(failed).toBe(true);
      const repairs = JSON.parse(await fs.readFile(path.join(h.dataDir, "session-repairs.json"), "utf8"));
      expect(repairs.items).toHaveLength(1);
      expect(h.sessions.has(String(repairs.items[0].sessionID))).toBe(true);
      expect(h.automations.size).toBe(0);
      const agentsDisk = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8").catch(() => "");
      expect(agentsDisk).not.toContain("W130Routine");
      let h2 = await restartFrom(h);
      for (let round = 0; round < 2; round++) {
        const listed = (await h2.rpc("list")) as unknown as ListResult;
        expect(listed.repairs?.some((repair) => repair.kind === "session")).toBe(true);
        expect(listed.agents.some((item) => item.name === "W130Routine")).toBe(false);
        if (round === 0) h2 = await restartFrom(h2);
      }
      await closeHarness(h2);
    }
  });

  it("W131 closes a proven failed session create without leaving a permanent block and resolves unknown markers after restart", async () => {
    // direct failed create with a complete list listing no marker closes the marker and allows retry
    {
      const h = await openHarness();
      const agent = await saveAgent(h, makeAgent({ name: "W131Direct" }));
      const originalCreate = h.ctx.session.create;
      let failedOnce = false;
      h.ctx.session.create = async (input: any) => {
        if (!failedOnce) {
          failedOnce = true;
          throw new Error("Host-create fehlgeschlagen");
        }
        return originalCreate(input);
      };
      await expect(h.rpc("newChat", { id: agent.id })).rejects.toThrow(/geschlossen|nicht erstellt/);
      const creation = JSON.parse(await fs.readFile(path.join(h.dataDir, "session-creations.json"), "utf8"));
      expect(creation.items).toEqual([]);
      const next = (await h.rpc("newChat", { id: agent.id })) as { sessionID: string };
      expect(next.sessionID).toBeTruthy();
      expect(h.sessions.has(next.sessionID)).toBe(true);
      await closeHarness(h);
    }

    // unknown marker (list failed after create) then restart with a complete list without any marker match
    {
      const h = await openHarness();
      const agent = await saveAgent(h, makeAgent({ name: "W131Unknown" }));
      const originalList = h.ctx.session.list;
      let failList = false;
      h.ctx.session.create = async (_input: any) => {
        failList = true;
        throw new Error("Create-Antwort verloren ohne Anlage");
      };
      h.ctx.session.list = async (arg: any) => {
        if (failList) throw new Error("Liste kaputt");
        return originalList(arg);
      };
      await expect(h.rpc("newChat", { id: agent.id })).rejects.toThrow(/Erstellungsreparaturfall|nicht sicher/);
      let creation = JSON.parse(await fs.readFile(path.join(h.dataDir, "session-creations.json"), "utf8"));
      expect(creation.items).toHaveLength(1);
      const marker = String(creation.items[0].marker);
      h.ctx.session.list = originalList;
      let h2 = await restartFrom(h);
      const listed = (await h2.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.label.includes(marker))).toBe(false);
      creation = JSON.parse(await fs.readFile(path.join(h2.dataDir, "session-creations.json"), "utf8"));
      expect(creation.items).toEqual([]);
      const next = (await h2.rpc("newChat", { id: agent.id })) as { sessionID: string };
      expect(next.sessionID).toBeTruthy();
      await closeHarness(h2);
    }
  });

  it("W132 validates model formats, resource ID formats and JSON code args per the host contract", async () => {
    const base = await openHarness();
    const agent = await saveAgent(base, makeAgent({ name: "W132", routine: makeRoutine(true) }));
    const files = await dataFiles(base);
    const sessions = sessionsOf(base);
    const automations = automationsOf(base);
    const automationID = String(agent.routine?.automationId);
    const sessionID = String(agent.sessionID);
    await closeHarness(base);
    const valid = automations.find((item) => item.id === automationID)!;
    const validList = [
      valid,
      {
        id: "aut-subagent-ok",
        name: "Subagent OK",
        status: "active",
        trigger: { type: "every", every: "1h" },
        action: { type: "prompt", prompt: "x", to: { subagent: "agent-x", model: "provider/model#variant" } },
      },
      {
        id: "aut-code-json",
        name: "Code JSON",
        status: "active",
        trigger: { type: "every", every: "1h" },
        action: { type: "code", code: "x", args: { nested: [1, "z", null, false] } },
      },
    ];
    const hp = await openHarness({
      files,
      sessions,
      automations,
      reservedSessionIDs: [sessionID],
      reservedAutomationIDs: [automationID],
    });
    hp.ctx.experimental.automation.list = async () => validList as any;
    expect(((await hp.rpc("get", { id: agent.id })) as unknown as AgentView).routine?.status).toBe("active");
    await closeHarness(hp);

    const invalidCases: Array<[string, any]> = [
      ["model without provider/model", { subagent: "agent-x", model: "model" }],
      ["model with # but no slash", { subagent: "agent-x", model: "provider#variant" }],
      ["model ending with #", { subagent: "agent-x", model: "provider/model#" }],
      ["model with two #", { subagent: "agent-x", model: "provider/model#one#two" }],
    ];
    for (const [label, to] of invalidCases) {
      const h = await openHarness({
        files,
        sessions,
        automations,
        reservedSessionIDs: [sessionID],
        reservedAutomationIDs: [automationID],
      });
      h.ctx.experimental.automation.list = async () =>
        [valid, { ...valid, id: "aut-bad-model", name: "Bad Model", action: { type: "prompt", prompt: "x", to } }] as any;
      const view = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
      expect(view.routine?.status, label).toBe("unknown");
      await closeHarness(h);
    }
    const badAux: Array<[string, any]> = [
      ["function arg", { id: "aut-code-fn", name: "Fn", status: "active", trigger: { type: "every", every: "1h" }, action: { type: "code", code: "x", args: () => 1 } }],
      ["NaN arg", { id: "aut-code-nan", name: "NaN", status: "active", trigger: { type: "every", every: "1h" }, action: { type: "code", code: "x", args: Number.NaN } }],
      ["BigInt arg", { id: "aut-code-big", name: "Big", status: "active", trigger: { type: "every", every: "1h" }, action: { type: "code", code: "x", args: 1n } }],
      ["unsupported automation id", { ...valid, id: "bad-id", name: "Bad ID" }],
    ];
    for (const [label, bad] of badAux) {
      const h = await openHarness({
        files,
        sessions,
        automations,
        reservedSessionIDs: [sessionID],
        reservedAutomationIDs: [automationID],
      });
      h.ctx.experimental.automation.list = async () => [valid, bad] as any;
      const view = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
      expect(view.routine?.status, label).toBe("unknown");
      await closeHarness(h);
    }
  });

  it("W133 accepts a persisted replacement with confirmed original session steps and cleaned previous history", async () => {
    const base = await openHarness();
    const agent = await saveAgent(
      base,
      makeAgent({ name: "W133", routine: makeRoutine(true, "0 9 * * *", "Original") }),
    );
    const baseFiles = await dataFiles(base);
    const record = JSON.parse(baseFiles["agents.json"]).agents[0];
    const oldSession = String(record.sessionID);
    const oldAutomation = String(record.routine.automationId);
    const previousSession = "session-prev-w133";
    await closeHarness(base);
    const oldRoutine = JSON.parse(JSON.stringify(record.routine));
    const snapshot = {
      sessionID: oldSession,
      sessionDirectory: record.sessionDirectory,
      previousSessions: [previousSession],
    };
    const txId = "tx-w133";
    const intent = {
      version: 2,
      txId,
      kind: "agent",
      id: agent.id,
      createdAt: 1,
      phase: "preparing",
      entries: [],
      deletedSessions: [oldSession, previousSession],
      missingTeamSessions: [],
      sessionSteps: [
        { sessionID: oldSession, ownerKind: "agent", state: "confirmed" },
        { sessionID: previousSession, ownerKind: "agent", state: "confirmed" },
      ],
      handoffSteps: [],
      sessionUpdates: [],
      automationDeletes: [{ automationId: oldAutomation, state: "confirmed" }],
      replacement: null,
      replacementAutomationId: null,
      replacementSnapshot: null,
      teamSnapshots: [],
      agentSnapshot: null,
      oldAutomationSnapshot: { routine: oldRoutine, snapshot },
    };
    const original = JSON.stringify(intent, null, 2);
    const recordWithHistory = { ...record, previousSessions: [previousSession] };
    const files = {
      "agents.json": JSON.stringify({ version: 1, agents: [recordWithHistory] }, null, 2),
      [`memory/${agent.id}.md`]: baseFiles[`memory/${agent.id}.md`] ?? "",
      [`deletion-intents/${txId}.json`]: original,
    };
    const h = await openHarness({
      files,
      sessions: [],
      automations: [],
      reservedAutomationIDs: [oldAutomation],
      reservedSessionIDs: [oldSession, previousSession],
    });
    let filesAfter: Record<string, string> = {};
    let sessionsAfter: any[] = [];
    let automationsAfter: any[] = [];
    let persisted: any = null;
    let hp: Harness | null = null;
    await withPatch(
      "rm",
      (originalRm) => async (target: any, options?: any) => {
        if (String(target).includes("/deletion-intents/") && String(target).endsWith(".json")) {
          throw new Error("Journalbereinigung abgebrochen");
        }
        return originalRm(target, options);
      },
      async () => {
        hp = await openHarness({
          files,
          sessions: [],
          automations: [],
          reservedAutomationIDs: [oldAutomation],
          reservedSessionIDs: [oldSession, previousSession],
        });
        await settle();
        const agentsDisk = JSON.parse(await fs.readFile(path.join(hp.dataDir, "agents.json"), "utf8"));
        persisted = agentsDisk.agents[0];
        expect(persisted.sessionID).not.toBe(oldSession);
        expect(persisted.routine?.automationId).not.toBe(oldAutomation);
        expect(persisted.previousSessions ?? []).toEqual([]);
        expect(await fs.stat(path.join(hp.dataDir, "deletion-intents", `${txId}.json`))).toBeTruthy();
        filesAfter = await dataFiles(hp);
        sessionsAfter = sessionsOf(hp);
        automationsAfter = automationsOf(hp);
      },
    );
    await closeHarness(h);
    let hr = await restartFrom(hp!, { files: filesAfter, sessions: sessionsAfter, automations: automationsAfter });
    for (let round = 0; round < 2; round++) {
      await settle();
      const listed = (await hr.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.txId === txId)).toBe(false);
      expect(hr.createdAutomations).toHaveLength(0);
      expect(hr.automations.has(String(persisted.routine.automationId))).toBe(true);
      expect(await fs.readdir(path.join(hr.dataDir, "deletion-intents")).catch(() => [])).toEqual([]);
      if (round === 0) hr = await restartFrom(hr);
    }
    await closeHarness(hr);
  });

  it("W134 treats a concurrent matching unmarked automation as unverified ambiguity, never adopting or deleting it", async () => {
    const h = await openHarness();
    const agent = await saveAgent(h, makeAgent({ name: "W134" }));
    await h.rpc("ensureSession", { id: agent.id });
    const sid = String(((await h.rpc("get", { id: agent.id })) as unknown as AgentView).sessionID);
    const agentsBefore = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
    const concurrent = {
      id: "aut-concurrent-w134",
      name: "Agent-Routine: W134",
      status: "active",
      trigger: { type: "cron", cron: "0 9 * * *" },
      action: { type: "prompt", prompt: "Routine ausführen", to: { session: sid } },
      state: {},
    };
    h.ctx.experimental.automation.create = async () => {
      h.automations.set(concurrent.id, concurrent as any);
      throw new Error("Eigene Anlage fehlgeschlagen, fremde konkurrierende Anlage vorhanden");
    };
    await expect(
      saveExisting(h, agent.id, makeAgent({ name: "W134", routine: makeRoutine(true) })),
    ).rejects.toThrow(/unbestätigt|Erstellungsnachweis|Reparaturfall/);
    expect(h.automations.has(concurrent.id)).toBe(true);
    expect(h.automations.size).toBe(1);
    expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).toBe(agentsBefore);
    expect(h.createdAutomations).toHaveLength(0);
    const journals = Object.keys(await dataFiles(h)).filter((name) => name.startsWith("routine-journals/"));
    expect(journals).toHaveLength(1);
    let h2 = await restartFrom(h);
    for (let round = 0; round < 2; round++) {
      expect(h2.automations.has(concurrent.id)).toBe(true);
      expect(h2.automations.size).toBe(1);
      expect(h2.createdAutomations).toHaveLength(0);
      expect(((await h2.rpc("get", { id: agent.id })) as unknown as AgentView).routine).toBeNull();
      const listed = (await h2.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.kind === "routine")).toBe(true);
      if (round === 0) h2 = await restartFrom(h2);
    }
    await closeHarness(h2);
  });
});

describe("review19 H66 isolated controls", () => {
  it("K95 rejects a foreign team create ID from another team session and leaves it untouched", async () => {
    const h = await openHarness();
    const lead1 = await saveAgent(h, makeAgent({ name: "K95Lead1" }));
    const lead2 = await saveAgent(h, makeAgent({ name: "K95Lead2" }));
    const team1 = (await h.rpc("saveTeam", {
      input: { name: "K95Team1", memberIDs: [lead1.id], leadID: lead1.id },
    })) as unknown as TeamView;
    const team1Sid = ((await h.rpc("teamSession", { id: team1.id })) as { sessionID: string }).sessionID;
    await h.ctx.session.update({
      sessionID: team1Sid,
      title: "Team1 eigener Titel",
      permissions: [{ action: "read", resource: "*", effect: "allow" }],
    } as any);
    h.instructions.set(`${team1Sid}:agents-sidebar-team`, "Team1 eigene Anweisung");
    const team1Before = cloneHost(h.sessions.get(team1Sid));
    const team2 = (await h.rpc("saveTeam", {
      input: { name: "K95Team2", memberIDs: [lead2.id], leadID: lead2.id },
    })) as unknown as TeamView;
    const originalCreate = h.ctx.session.create;
    h.ctx.session.create = async (input: any) => {
      await originalCreate(input);
      return { data: { id: team1Sid } } as any;
    };
    const team2Sid = ((await h.rpc("teamSession", { id: team2.id })) as { sessionID: string }).sessionID;
    expect(team2Sid).not.toBe(team1Sid);
    expect(h.sessions.has(team2Sid)).toBe(true);
    expect(h.sessions.get(team2Sid)?.metadata?.agentSidebarTeamId).toBe(team2.id);
    expect(h.sessions.get(team1Sid)?.agent).toBe(team1Before?.agent);
    expect(h.sessions.get(team1Sid)?.title).toBe("Team1 eigener Titel");
    expect(h.sessions.get(team1Sid)?.permissions).toEqual([{ action: "read", resource: "*", effect: "allow" }]);
    expect(h.instructions.get(`${team1Sid}:agents-sidebar-team`)).toBe("Team1 eigene Anweisung");
    const team1MessagesBefore = [...(h.sessions.get(team1Sid)?.messages ?? [])];
    await h.rpc("runTeam", { id: team2.id, prompt: "Team2 Auftrag" });
    expect(h.sessions.get(team1Sid)?.messages ?? []).toEqual(team1MessagesBefore);
    expect((h.sessions.get(team2Sid)?.messages ?? []).some((message: any) =>
      JSON.stringify(message).includes("Team2 Auftrag"),
    )).toBe(true);
    await closeHarness(h);
  });

  it("W127 does not skip a separate malformed prompt action during the recovery conflict scan", async () => {
    const sessionID = "session-h66-w127";
    const automationID = "aut-h66-target";
    const routine = {
      enabled: true,
      trigger: { type: "cron", cron: "0 9 * * *" },
      prompt: "Rout",
      automationId: automationID,
      automationName: "Agent-Routine: H66",
    };
    const snapshot = { sessionID, sessionDirectory: "/tmp/work", previousSessions: [] };
    const intent = {
      version: 2,
      txId: "tx-h66-w127",
      kind: "agent",
      id: "lead-h66",
      createdAt: 1,
      phase: "preparing",
      entries: [],
      deletedSessions: [sessionID],
      missingTeamSessions: [],
      sessionSteps: [{ sessionID, ownerKind: "agent", state: "confirmed" }],
      handoffSteps: [],
      sessionUpdates: [],
      automationDeletes: [{ automationId: automationID, state: "planned" }],
      replacement: null,
      replacementAutomationId: null,
      replacementSnapshot: null,
      teamSnapshots: [],
      agentSnapshot: storedAgent("lead-h66", "Lead", { routine, ...snapshot }),
      oldAutomationSnapshot: { routine, snapshot },
    };
    const original = JSON.stringify(intent, null, 2);
    const h = await openHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [] }),
        "deletion-intents/tx-h66-w127.json": original,
      },
      automations: [
        snapshotAutomation({
          id: automationID,
          name: "Agent-Routine: H66",
          action: { type: "prompt", prompt: "Rout", to: { session: sessionID } },
        }),
        snapshotAutomation({
          id: "aut-h66-malformed",
          name: "Malformed",
          action: { type: "prompt", prompt: "Rout", to: { session: sessionID, subagent: "" } },
        }),
      ],
      reservedAutomationIDs: [automationID, "aut-h66-malformed"],
      reservedSessionIDs: [sessionID],
    });
    expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.txId === "tx-h66-w127")).toBe(true);
    expect(h.automations.has(automationID)).toBe(true);
    expect(h.automations.has("aut-h66-malformed")).toBe(true);
    expect(await fs.readFile(path.join(h.dataDir, "deletion-intents/tx-h66-w127.json"), "utf8")).toBe(original);
    await closeHarness(h);
  });
});
