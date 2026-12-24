import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { AgentInput, AgentView, ListResult, TeamView } from "../src/types.js";
import { createHarness, type Harness } from "./harness.js";
import { keepSingleRoutine } from "./single-routine.js";

// The code for the single routine from before the list; see src/single-routine.ts.
keepSingleRoutine([
  "K102 does not adopt a matching legacy deletion-recovery automation without provenance",
  "K104 compensates the new chat session before restoring an archived/missing old routine, and keeps an unresolved marker open",
  "W135 treats multiple marker matches as ambiguity even with a valid direct create ID",
  "W137 compensates a restore session through the shared repair path when baseline capture fails",
  "W138 validates JSON values, object shapes and cycles for code/event args and automation state",
  "W140 keeps journals with inconsistent provenance or conflicting creation markers open",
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

describe("review20 K102-K104 critical fixes", () => {
  it("K102 does not adopt a matching legacy deletion-recovery automation without provenance", async () => {
    const base = await openHarness();
    const agent = await saveAgent(base, makeAgent({ name: "K102", routine: makeRoutine(true, "0 9 * * *", "Shared") }));
    const sessionID = String(agent.sessionID);
    const diskAgents = await fs.readFile(path.join(base.dataDir, "agents.json"), "utf8");
    const baseSessions = sessionsOf(base);
    const record = JSON.parse(diskAgents).agents[0];
    await closeHarness(base);
    const newSessionID = "session-k102-new";
    const candidate = snapshotAutomation({
      id: "aut-k102-cand",
      name: "Agent-Routine: K102",
      trigger: record.routine.trigger,
      action: { type: "prompt", prompt: "Shared", to: { session: newSessionID } },
    });
    const txId = "tx-k102";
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
      replacementAutomationId: null,
      replacementSnapshot: {
        sessionID: newSessionID,
        sessionDirectory: "/tmp/work",
        previousSessions: [],
      },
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
        "agents.json": diskAgents,
        [`memory/${agent.id}.md`]: "",
        [`deletion-intents/${txId}.json`]: original,
      },
      sessions: [
        ...baseSessions,
        {
          id: newSessionID,
          agent: agent.id,
          title: "Neu",
          metadata: {},
          location: { directory: "/tmp/work" },
        },
      ],
      automations: [candidate],
      reservedAutomationIDs: [candidate.id],
      reservedSessionIDs: [sessionID, newSessionID],
    });
    for (let round = 0; round < 2; round++) {
      const view = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
      expect(view.routine?.automationId).not.toBe(candidate.id);
      const listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.txId === txId)).toBe(true);
      expect(h.automations.has(candidate.id)).toBe(true);
      expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${txId}.json`), "utf8")).toBe(original);
      if (round === 0) h = await restartFrom(h);
    }
    await closeHarness(h);
  });

  it("K103 blocks mismatched/missing direct get IDs for run, saveTeam, recovery and team deletion", async () => {
    // run: mismatched and missing get ID never delivers a prompt
    for (const mode of ["mismatch", "missing"]) {
      const h = await openHarness();
      const agent = await saveAgent(h, makeAgent({ name: `K103Run-${mode}`, routine: makeRoutine(true) }));
      const sid = String(agent.sessionID);
      const originalGet = h.ctx.session.get;
      h.ctx.session.get = async (arg: any) => {
        const real = await originalGet(arg);
        if (arg?.sessionID === sid) {
          const info = (real as any)?.data ?? real;
          if (mode === "missing") {
            const { id: _drop, ...without } = info;
            return { data: without } as any;
          }
          return { data: { ...info, id: "session-wrong-k103" } } as any;
        }
        return real;
      };
      const messagesBefore = cloneHost(h.sessions.get(sid)?.messages ?? []);
      await expect(h.rpc("run", { id: agent.id, prompt: "Geheim" })).rejects.toThrow(/bestätigt|geprüft|ID|Prompt/i);
      expect(h.sessions.get(sid)?.messages ?? []).toEqual(messagesBefore);
      expect(JSON.stringify(h.sessions.get(sid)?.messages ?? [])).not.toContain("Geheim");
      await closeHarness(h);
    }

    // saveTeam: mismatched get ID blocks without mutating team or session
    {
      const h = await openHarness();
      const lead = await saveAgent(h, makeAgent({ name: "K103Lead" }));
      const team = (await h.rpc("saveTeam", {
        input: { name: "K103Team", memberIDs: [lead.id], leadID: lead.id },
      })) as unknown as TeamView;
      const sid = ((await h.rpc("teamSession", { id: team.id })) as { sessionID: string }).sessionID;
      const teamsBefore = await fs.readFile(path.join(h.dataDir, "teams.json"), "utf8");
      const originalGet = h.ctx.session.get;
      h.ctx.session.get = async (arg: any) => {
        const real = await originalGet(arg);
        if (arg?.sessionID === sid) {
          const info = (real as any)?.data ?? real;
          return { data: { ...info, id: "session-wrong-k103-team" } } as any;
        }
        return real;
      };
      await expect(
        h.rpc("saveTeam", { id: team.id, input: { name: "K103TeamNeu", memberIDs: [lead.id], leadID: lead.id } }),
      ).rejects.toThrow(/geprüft|ID|bestätigt/i);
      expect(await fs.readFile(path.join(h.dataDir, "teams.json"), "utf8")).toBe(teamsBefore);
      expect(h.sessions.get(sid)?.title).not.toContain("K103TeamNeu");
      await closeHarness(h);
    }

    // regular deletion: mismatched Get blocks before removing the host session or closing any journal
    {
      const sessionID = "session-k103-recover";
      const agent = storedAgent("lead-k103", "LeadK103", {
        sessionID,
        sessionDirectory: "/tmp/work",
      });
      const h = await openHarness({
        files: {
          "agents.json": JSON.stringify({ version: 1, agents: [agent] }),
        },
        sessions: [
          {
            id: sessionID,
            agent: agent.id,
            title: "K103",
            metadata: {},
            location: { directory: "/tmp/work" },
          },
        ],
        reservedSessionIDs: [sessionID],
      });
      const originalGet = h.ctx.session.get;
      h.ctx.session.get = async (arg: any) => {
        const real = await originalGet(arg);
        if (arg?.sessionID === sessionID) {
          const info = (real as any)?.data ?? real;
          return { data: { ...info, id: "session-wrong-k103-recover" } } as any;
        }
        return real;
      };
      await expect(h.rpc("remove", { id: agent.id })).rejects.toThrow(/geprüft|ID|bestätigt|nicht als eigener/i);
      expect(h.sessions.has(sessionID)).toBe(true);
      expect(h.sessions.get(sessionID)?.agent).toBe(agent.id);
      expect(h.removedSessions).not.toContain(sessionID);
      await closeHarness(h);
    }

    // team deletion: mismatched get refuses deletion; missing session is confirmed without a remove call
    {
      const h = await openHarness();
      const lead = await saveAgent(h, makeAgent({ name: "K103TeamLead" }));
      const team = (await h.rpc("saveTeam", {
        input: { name: "K103DelTeam", memberIDs: [lead.id], leadID: lead.id },
      })) as unknown as TeamView;
      const sid = ((await h.rpc("teamSession", { id: team.id })) as { sessionID: string }).sessionID;
      const originalGet = h.ctx.session.get;
      h.ctx.session.get = async (arg: any) => {
        const real = await originalGet(arg);
        if (arg?.sessionID === sid) {
          const info = (real as any)?.data ?? real;
          return { data: { ...info, id: "session-wrong-k103-teamdel" } } as any;
        }
        return real;
      };
      await expect(h.rpc("removeTeam", { id: team.id })).rejects.toThrow(/geprüft|ID|bestätigt|gelöscht/i);
      expect(h.sessions.has(sid)).toBe(true);
      h.ctx.session.get = originalGet;
      await closeHarness(h);

      const h2 = await openHarness();
      const lead2 = await saveAgent(h2, makeAgent({ name: "K103TeamLead2" }));
      const team2 = (await h2.rpc("saveTeam", {
        input: { name: "K103DelTeam2", memberIDs: [lead2.id], leadID: lead2.id },
      })) as unknown as TeamView;
      const sid2 = ((await h2.rpc("teamSession", { id: team2.id })) as { sessionID: string }).sessionID;
      h2.sessions.delete(sid2);
      const removeCallsBefore = h2.removedSessions.length;
      await expect(h2.rpc("removeTeam", { id: team2.id })).resolves.toBeTruthy();
      expect(h2.removedSessions.length).toBe(removeCallsBefore);
      await closeHarness(h2);
    }
  });

  it("K104 compensates the new chat session before restoring an archived/missing old routine, and keeps an unresolved marker open", async () => {
    for (const archived of [true, false]) {
      const h = await openHarness();
      const agent = await saveAgent(h, makeAgent({ name: `K104-${archived}`, routine: makeRoutine(true) }));
      const oldSession = String(agent.sessionID);
      if (archived) {
        await h.ctx.session.update({ sessionID: oldSession, archived: true } as any);
      } else {
        h.sessions.delete(oldSession);
      }
      const originalCreate = h.ctx.experimental.automation.create;
      let failedCreate = false;
      h.ctx.experimental.automation.create = async (payload: any) => {
        if (!failedCreate) {
          failedCreate = true;
          throw Object.assign(new Error("Neue Automation kaputt"), { status: 400 });
        }
        return originalCreate(payload);
      };
      await expect(h.rpc("newChat", { id: agent.id })).rejects.toThrow(/Bisherige Routine wurde wiederhergestellt|Routine konnte/);
      expect(failedCreate).toBe(true);
      const view = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
      expect(view.routine?.enabled).toBe(true);
      expect(view.routine?.automationId).toBeTruthy();
      expect(view.routine?.automationId).not.toBe(agent.routine?.automationId);
      expect(view.sessionID).not.toBe(oldSession);
      expect(h.sessions.has(String(view.sessionID))).toBe(true);
      expect(h.sessions.get(String(view.sessionID))?.agent).toBe(agent.id);
      const createdSessionIds = [...h.createdSessions];
      for (const runSid of createdSessionIds.filter((id) => id !== view.sessionID && id !== oldSession)) {
        expect(h.sessions.has(runSid)).toBe(false);
      }
      let h2 = h;
      for (let round = 0; round < 2; round++) {
        h2 = await restartFrom(h2);
        const listed = (await h2.rpc("list")) as unknown as ListResult;
        expect(listed.repairs?.some((repair) => repair.kind === "routine" || repair.kind === "session")).toBe(false);
        const view2 = (await h2.rpc("get", { id: agent.id })) as unknown as AgentView;
        expect(view2.sessionID).toBe(view.sessionID);
        expect(view2.routine?.enabled).toBe(true);
        expect(view2.routine?.automationId).toBe(view.routine?.automationId);
        expect(h2.automations.get(String(view2.routine?.automationId))?.action?.to?.session).toBe(String(view.sessionID));
      }
      await closeHarness(h2);
    }

    // unresolved session-repair persistence keeps the marker: old routine must not become permanently disabled
    {
      const h = await openHarness();
      const agent = await saveAgent(h, makeAgent({ name: "K104Marker", routine: makeRoutine(true) }));
      const oldSession = String(agent.sessionID);
      h.sessions.delete(oldSession);
      const originalRemove = h.ctx.session.remove;
      h.ctx.session.remove = async (arg: any) => {
        if (String(arg?.sessionID) !== oldSession) throw new Error("K104 cleanup kaputt");
        return originalRemove(arg);
      };
      const originalCreate = h.ctx.experimental.automation.create;
      let failedCreate = false;
      h.ctx.experimental.automation.create = async (payload: any) => {
        if (!failedCreate) {
          failedCreate = true;
          throw Object.assign(new Error("K104 neue Automation kaputt"), { status: 400 });
        }
        return originalCreate(payload);
      };
      await withPatch(
        "rename",
        (original) => async (from, to) => {
          if (String(to).endsWith("/session-repairs.json")) {
            throw new Error("K104 repair persist kaputt");
          }
          return original(from, to);
        },
        async () => {
          await expect(h.rpc("newChat", { id: agent.id })).rejects.toThrow(/Routine|Erstellungsreparaturfall|Reparaturfall/);
        },
      );
      h.ctx.session.remove = originalRemove;
      expect(failedCreate).toBe(true);
      const creation = JSON.parse(await fs.readFile(path.join(h.dataDir, "session-creations.json"), "utf8"));
      expect(creation.items.length).toBeGreaterThanOrEqual(1);
      const view = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
      // The previous active routine config and journal remain open; it is not persisted as disabled.
      expect(view.routine?.enabled).toBe(true);
      expect(view.routine?.automationId).toBeTruthy();
      const listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.kind === "routine")).toBe(true);
      const diskRoutine = JSON.parse(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).agents.find(
        (item: any) => item.id === agent.id,
      ).routine;
      expect(diskRoutine?.enabled).toBe(true);
      expect(Object.keys(await dataFiles(h)).some((name) => name.startsWith("routine-journals/"))).toBe(true);
      let h2 = await restartFrom(h);
      for (let round = 0; round < 2; round++) {
        const listed2 = (await h2.rpc("list")) as unknown as ListResult;
        expect(listed2.repairs?.some((repair) => repair.kind === "routine")).toBe(true);
        const view2 = (await h2.rpc("get", { id: agent.id })) as unknown as AgentView;
        expect(view2.routine?.enabled).toBe(true);
        const disk2 = JSON.parse(await fs.readFile(path.join(h2.dataDir, "agents.json"), "utf8")).agents.find(
          (item: any) => item.id === agent.id,
        ).routine;
        expect(disk2?.enabled).toBe(true);
        if (round === 0) h2 = await restartFrom(h2);
      }
      await closeHarness(h2);
    }
  });
});

describe("review20 W135-W140 and durability controls", () => {
  it("W135 treats multiple marker matches as ambiguity even with a valid direct create ID", async () => {
    // automation duplicate marker with valid direct ID
    {
      const h = await openHarness();
      const agent = await saveAgent(h, makeAgent({ name: "W135Auto" }));
      await h.rpc("ensureSession", { id: agent.id });
      const originalCreate = h.ctx.experimental.automation.create;
      h.ctx.experimental.automation.create = async (input: any) => {
        const real = await originalCreate(input);
        const info = (real as any)?.data ?? real;
        h.automations.set("aut-dup-w135", {
          ...info,
          id: "aut-dup-w135",
          name: info.name,
          action: info.action,
        } as any);
        return real;
      };
      const agentsBefore = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
      await expect(
        saveExisting(h, agent.id, makeAgent({ name: "W135Auto", routine: makeRoutine(true) })),
      ).rejects.toThrow(/mehrere|unbestätigt|Reparaturfall/);
      expect(h.automations.size).toBe(2);
      expect(h.automations.has("aut-dup-w135")).toBe(true);
      expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).toBe(agentsBefore);
      expect(Object.keys(await dataFiles(h)).some((name) => name.startsWith("routine-journals/"))).toBe(true);
      await closeHarness(h);
    }
    // session duplicate marker with valid direct ID
    {
      const h = await openHarness();
      const agent = await saveAgent(h, makeAgent({ name: "W135Session" }));
      const originalCreate = h.ctx.session.create;
      h.ctx.session.create = async (input: any) => {
        const real = await originalCreate(input);
        const info = (real as any)?.data ?? real;
        h.sessions.set("session-dup-w135", {
          ...cloneHost(info),
          id: "session-dup-w135",
        } as any);
        return real;
      };
      await expect(h.rpc("newChat", { id: agent.id })).rejects.toThrow(/mehrere Sessions|Erstellungsreparaturfall/);
      expect(h.sessions.has("session-dup-w135")).toBe(true);
      expect(h.removedSessions).toEqual([]);
      expect(((await h.rpc("get", { id: agent.id })) as unknown as AgentView).sessionID).toBeNull();
      const creation = JSON.parse(await fs.readFile(path.join(h.dataDir, "session-creations.json"), "utf8"));
      expect(creation.items).toHaveLength(1);
      await closeHarness(h);
    }
  });

  it("W136 keeps markers on malformed/incomplete lists and contradicting foundSessionID responses", async () => {
    for (const mode of ["null item", "bad cursor"] as const) {
      const h = await openHarness();
      const agent = await saveAgent(h, makeAgent({ name: `W136-${mode}` }));
      const originalCreate = h.ctx.session.create;
      const originalList = h.ctx.session.list;
      let created = false;
      h.ctx.session.create = async (input: any) => {
        await originalCreate(input);
        created = true;
        throw new Error("Antwort verloren");
      };
      h.ctx.session.list = async (arg: any) => {
        if (created) {
          if (mode === "null item") return { data: [null] } as any;
          return { data: [], cursor: { next: 5 } } as any;
        }
        return originalList(arg);
      };
      await expect(h.rpc("newChat", { id: agent.id })).rejects.toThrow(/Erstellungsreparaturfall|nicht sicher|nicht erstellt/);
      expect(created).toBe(true);
      const creation = JSON.parse(await fs.readFile(path.join(h.dataDir, "session-creations.json"), "utf8"));
      expect(creation.items).toHaveLength(1);
      const listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.kind === "session")).toBe(true);
      await closeHarness(h);
    }

    // foundSessionID plus a host session whose marker contradicts: keep the durable marker
    {
      const base = await openHarness();
      const agent = await saveAgent(base, makeAgent({ name: "W136Found" }));
      await base.rpc("ensureSession", { id: agent.id });
      const sid = String(((await base.rpc("get", { id: agent.id })) as unknown as AgentView).sessionID);
      const files = await dataFiles(base);
      const sessions = sessionsOf(base).map((session) =>
        session.id === sid ? { ...session, metadata: {} } : session,
      );
      const agentsPayload = JSON.parse(files["agents.json"]);
      for (const item of agentsPayload.agents) item.sessionID = null;
      files["agents.json"] = JSON.stringify(agentsPayload, null, 2);
      files["session-creations.json"] = JSON.stringify(
        {
          version: 1,
          items: [
            {
              marker: "session-create-w136-found",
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
      for (let round = 0; round < 2; round++) {
        const listed = (await h.rpc("list")) as unknown as ListResult;
        expect(listed.repairs?.some((repair) => repair.label.includes("session-create-w136-found"))).toBe(true);
        const creation = JSON.parse(await fs.readFile(path.join(h.dataDir, "session-creations.json"), "utf8"));
        expect(creation.items).toHaveLength(1);
        if (round === 0) h = await restartFrom(h);
      }
      await closeHarness(h);
    }
  });

  it("W137 compensates a restore session through the shared repair path when baseline capture fails", async () => {
    const h = await openHarness();
    const agent = await saveAgent(h, makeAgent({ name: "W137", routine: makeRoutine(true) }));
    const oldSession = String(agent.sessionID);
    await h.ctx.session.update({ sessionID: oldSession, archived: true } as any);
    const originalCreate = h.ctx.experimental.automation.create;
    const originalList = h.ctx.experimental.automation.list;
    let createFailed = false;
    h.ctx.experimental.automation.create = async (payload: any) => {
      if (!createFailed) {
        createFailed = true;
        throw Object.assign(new Error("W137 neue Automation kaputt"), { status: 400 });
      }
      return originalCreate(payload);
    };
    let listFailed = false;
    let listCallsAfterCreate = 0;
    h.ctx.experimental.automation.list = async (arg: any) => {
      if (createFailed) {
        listCallsAfterCreate += 1;
        // #1 is the post-create verification; #2 is the baseline capture of the old-routine restore.
        if (listCallsAfterCreate === 2) {
          listFailed = true;
          throw new Error("W137 Baseline kaputt");
        }
      }
      return originalList(arg);
    };
    await expect(
      saveExisting(h, agent.id, makeAgent({ name: "W137", routine: makeRoutine(true, "0 15 * * *", "Neu") })),
    ).rejects.toThrow(/Bisherige Routine|Routine konnte|Baseline/);
    expect(createFailed).toBe(true);
    expect(listFailed).toBe(true);
    // Only the archived original session remains; the intermediate restore session was compensated.
    expect(Array.from(h.sessions.values()).filter((session) => !session.time?.archived)).toHaveLength(0);
    expect(h.automations.size).toBe(0);
    await closeHarness(h);
  });

  it("W138 validates JSON values, object shapes and cycles for code/event args and automation state", async () => {
    const h = await openHarness();
    const agent = await saveAgent(h, makeAgent({ name: "W138", routine: makeRoutine(true) }));
    const files = await dataFiles(h);
    const sessions = sessionsOf(h);
    const automations = automationsOf(h);
    const automationID = String(agent.routine?.automationId);
    const sessionID = String(agent.sessionID);
    await closeHarness(h);
    const valid = automations.find((item) => item.id === automationID)!;
    const cyclic: any = {};
    cyclic.self = cyclic;
    const validExtra = [
      {
        id: "aut-event-ok",
        name: "Event OK",
        status: "active",
        trigger: { type: "event", server: "srv", event: "evt", args: { a: [1, null, true] } },
        action: { type: "prompt", prompt: "x", to: { session: sessionID } },
      },
      {
        id: "aut-state-ok",
        name: "State OK",
        status: "active",
        trigger: { type: "every", every: "1h" },
        action: { type: "code", code: "x", args: { ok: "yes" } },
        state: { agentSidebarCreateId: "marker", nested: [1, null] },
      },
    ];
    const ok = await openHarness({
      files,
      sessions,
      automations,
      reservedSessionIDs: [sessionID],
      reservedAutomationIDs: [automationID],
    });
    ok.ctx.experimental.automation.list = async () => [valid, ...validExtra] as any;
    expect(((await ok.rpc("get", { id: agent.id })) as unknown as AgentView).routine?.status).toBe("active");
    await closeHarness(ok);

    const badAutomations: Array<[string, any]> = [
      ["code Map", { id: "aut-bad-map", name: "Map", status: "active", trigger: { type: "every", every: "1h" }, action: { type: "code", code: "x", args: new Map([["a", 1]]) } }],
      ["code Set", { id: "aut-bad-set", name: "Set", status: "active", trigger: { type: "every", every: "1h" }, action: { type: "code", code: "x", args: new Set([1]) } }],
      ["code Date", { id: "aut-bad-date", name: "Date", status: "active", trigger: { type: "every", every: "1h" }, action: { type: "code", code: "x", args: new Date() } }],
      ["code cycle", { id: "aut-bad-cycle", name: "Cycle", status: "active", trigger: { type: "every", every: "1h" }, action: { type: "code", code: "x", args: cyclic } }],
      ["event args array", { id: "aut-bad-eventarr", name: "Evt", status: "active", trigger: { type: "event", server: "s", event: "e", args: [1, 2] }, action: { type: "prompt", prompt: "x", to: { session: sessionID } } }],
      ["event args Map", { id: "aut-bad-eventmap", name: "Evt", status: "active", trigger: { type: "event", server: "s", event: "e", args: new Map([["a", 1]]) }, action: { type: "prompt", prompt: "x", to: { session: sessionID } } }],
      ["string state", { id: "aut-bad-state", name: "State", status: "active", trigger: { type: "every", every: "1h" }, action: { type: "code", code: "x" }, state: new Map([["a", 1]]) }],
    ];
    for (const [label, bad] of badAutomations) {
      const hbad = await openHarness({
        files,
        sessions,
        automations,
        reservedSessionIDs: [sessionID],
        reservedAutomationIDs: [automationID],
      });
      hbad.ctx.experimental.automation.list = async () => [valid, bad] as any;
      const view = (await hbad.rpc("get", { id: agent.id })) as unknown as AgentView;
      expect(view.routine?.status, label).toBe("unknown");
      await closeHarness(hbad);
    }
  });

  it("W139 rejects a migration target with additional provenance fields and preserves both files", async () => {
    for (const extra of [
      { baselineAutomationIDs: ["automation-1"] },
      { automationCreateMarker: "aut-create-extra" },
      { baselineAutomationIDs: [], automationCreateMarker: "aut-create-extra" },
    ]) {
      const agent = storedAgent("legacy-w139", "LegacyW139", {
        sessionID: "session-legacy-w139",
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
        oldRecord: { sessionID: "session-legacy-w139", sessionDirectory: "/tmp", previousSessions: [], routine: null, name: agent.name },
        newRecord: { sessionID: "session-legacy-w139", sessionDirectory: "/tmp", previousSessions: [], routine: newRoutine, name: agent.name },
        oldAutomationId: null,
        newAutomationId: "automation-1",
        createdRecord: null,
        recoveredOldAutomationId: null,
        ...extra,
      };
      const legacyText = JSON.stringify(legacy);
      const targetText = JSON.stringify(target);
      const h = await openHarness({
        files: {
          "agents.json": JSON.stringify({ version: 1, agents: [agent] }),
          "routine-journal.json": legacyText,
          [`routine-journals/legacy-${agent.id}.json`]: targetText,
        },
        reservedSessionIDs: ["session-legacy-w139"],
        reservedAutomationIDs: ["automation-1"],
      });
      await expect(h.rpc("list")).rejects.toThrow(/Migrationsziel|geladen werden/);
      expect(await fs.readFile(path.join(h.dataDir, "routine-journal.json"), "utf8")).toBe(legacyText);
      expect(await fs.readFile(path.join(h.dataDir, "routine-journals", `legacy-${agent.id}.json`), "utf8")).toBe(targetText);
      await closeHarness(h);
    }
  });

  it("W140 keeps journals with inconsistent provenance or conflicting creation markers open", async () => {
    const base = await openHarness();
    const agent = await saveAgent(base, makeAgent({ name: "W140", routine: makeRoutine(true, "0 9 * * *", "Original") }));
    const baseFiles = await dataFiles(base);
    const record = JSON.parse(baseFiles["agents.json"]).agents[0];
    const baseSessions = sessionsOf(base);
    const baseAutomations = automationsOf(base);
    await closeHarness(base);
    const snapshot = {
      sessionID: record.sessionID,
      sessionDirectory: record.sessionDirectory,
      previousSessions: [...(record.previousSessions ?? [])],
    };
    const newRoutine = makeRoutine(true, "0 9 * * *", "Original");
    const baseJournal = {
      version: 3,
      txId: "tx-w140",
      agentId: agent.id,
      createdAt: 1,
      oldRecord: { ...snapshot, routine: record.routine, name: "W140" },
      newRecord: { ...snapshot, routine: newRoutine, name: "W140" },
      oldAutomationId: record.routine.automationId,
      newAutomationId: null,
      createdRecord: null,
      recoveredOldAutomationId: null,
    };
    const journalVariants: Array<[string, any]> = [
      ["marker without baseline", { ...baseJournal, automationCreateMarker: "aut-create-w140" }],
      ["baseline without marker", { ...baseJournal, baselineAutomationIDs: [] }],
      ["new id inside baseline", { ...baseJournal, newAutomationId: "automation-1", baselineAutomationIDs: ["automation-1"], automationCreateMarker: "aut-create-w140" }],
    ];
    for (const [label, journal] of journalVariants) {
      const text = JSON.stringify(journal, null, 2);
      let h = await openHarness({
        files: {
          "agents.json": baseFiles["agents.json"],
          [`routine-journals/tx-w140.json`]: text,
        },
        sessions: baseSessions,
        automations: baseAutomations,
        reservedSessionIDs: [String(record.sessionID)],
        reservedAutomationIDs: [String(record.routine.automationId)],
      });
      for (let round = 0; round < 2; round++) {
        const listed = (await h.rpc("list")) as unknown as ListResult;
        expect(listed.repairs?.some((repair) => repair.kind === "routine" && repair.txId === "tx-w140"), label).toBe(true);
        expect(await fs.readFile(path.join(h.dataDir, "routine-journals/tx-w140.json"), "utf8"), label).toBe(text);
        if (round === 0) h = await restartFrom(h);
      }
      await closeHarness(h);
    }

    // direct new ID exists but carries a different creation marker -> conflict, journal stays open
    {
      const journal = {
        ...baseJournal,
        newAutomationId: "automation-2",
        baselineAutomationIDs: ["automation-1"],
        automationCreateMarker: "aut-create-w140-expected",
      };
      const wrong = snapshotAutomation({
        id: "automation-2",
        name: "Agent-Routine: W140",
        trigger: record.routine.trigger,
        action: { type: "prompt", prompt: "Original", to: { session: record.sessionID } },
        state: { agentSidebarCreateId: "aut-create-other" },
      });
      const text = JSON.stringify(journal, null, 2);
      const h = await openHarness({
        files: {
          "agents.json": baseFiles["agents.json"],
          [`routine-journals/tx-w140.json`]: text,
        },
        sessions: baseSessions,
        automations: [baseAutomations[0], wrong],
        reservedSessionIDs: [String(record.sessionID)],
        reservedAutomationIDs: ["automation-1", "automation-2"],
      });
      const listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.kind === "routine")).toBe(true);
      expect(await fs.readFile(path.join(h.dataDir, "routine-journals/tx-w140.json"), "utf8")).toBe(text);
      expect(h.automations.has("automation-2")).toBe(true);
      await closeHarness(h);
    }

    // deletion journal with marker but missing baseline or conflicting replacement ID stays open
    for (const extra of [
      { automationCreateMarker: "aut-create-w140-del" },
      { baselineAutomationIDs: ["aut-live-w140"], automationCreateMarker: "aut-create-w140-del", replacementAutomationId: "aut-live-w140" },
    ]) {
      const sessionID = "session-w140-del";
      const txId = `tx-w140-del-${Object.keys(extra).length}`;
      const routine = {
        enabled: true,
        trigger: { type: "cron", cron: "0 9 * * *" },
        prompt: "Rout",
        automationId: "aut-w140-target",
        automationName: "Agent-Routine: W140Del",
      };
      const snap = { sessionID, sessionDirectory: "/tmp/work", previousSessions: [] };
      const intent = {
        version: 2,
        txId,
        kind: "agent",
        id: "lead-w140-del",
        createdAt: 1,
        phase: "preparing",
        entries: [],
        deletedSessions: [sessionID],
        missingTeamSessions: [],
        sessionSteps: [{ sessionID, ownerKind: "agent", state: "confirmed" }],
        handoffSteps: [],
        sessionUpdates: [],
        automationDeletes: [{ automationId: "aut-w140-target", state: "planned" }],
        replacement: null,
        replacementAutomationId: null,
        replacementSnapshot: null,
        teamSnapshots: [],
        agentSnapshot: storedAgent("lead-w140-del", "LeadW140", { routine, ...snap }),
        oldAutomationSnapshot: { routine, snapshot: snap },
        ...extra,
      };
      const text = JSON.stringify(intent, null, 2);
      const h = await openHarness({
        files: {
          "agents.json": JSON.stringify({ version: 1, agents: [] }),
          [`deletion-intents/${txId}.json`]: text,
        },
        automations: [
          snapshotAutomation({
            id: "aut-w140-target",
            name: "Agent-Routine: W140Del",
            action: { type: "prompt", prompt: "Rout", to: { session: sessionID } },
          }),
        ],
        reservedAutomationIDs: ["aut-w140-target"],
        reservedSessionIDs: [sessionID],
      });
      const listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.txId === txId)).toBe(true);
      expect(h.automations.has("aut-w140-target")).toBe(true);
      expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${txId}.json`), "utf8")).toBe(text);
      await closeHarness(h);
    }
  });
});
