import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { AgentInput, AgentView, ListResult, TeamView } from "../src/types.js";
import { createHarness, type Harness } from "./harness.js";
import { keepSingleRoutine } from "./single-routine.js";

// The code for the single routine from before the list; see src/single-routine.ts.
keepSingleRoutine([
  "K35 survives failed journal update and failed compensation cleanup during old routine recovery",
  "W70A does not persist an incomplete agent when the routine journal update and compensation fail",
  "W70B keeps on-disk agent, skills and memory old when skill rollback precedes failed automation cleanup",
  "recreates a confirmed deleted automation from the durable deletion snapshot after restart",
]);

let harness: Harness | undefined;
afterEach(async () => {
  await harness?.cleanup();
  harness = undefined;
});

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
function makeRoutine(enabled = true, cron = "0 9 * * *", prompt = "Routine ausführen") {
  return { enabled, trigger: { type: "cron" as const, cron }, prompt };
}
async function saveAgent(h: Harness, input: AgentInput): Promise<AgentView> {
  return (await h.rpc("save", { input })) as unknown as AgentView;
}
async function saveExisting(h: Harness, id: string, input: AgentInput): Promise<AgentView> {
  const { routines } = (await h.rpc("get", { id }).catch(() => ({ routines: [] }))) as unknown as AgentView;
  const routineBase = routines[0] ? { id: routines[0].id, routine: routines[0] } : null;
  return (await h.rpc("save", { id, input, routineBase })) as unknown as AgentView;
}
async function saveTeam(h: Harness, name: string, memberIDs: string[], leadID: string): Promise<TeamView> {
  return (await h.rpc("saveTeam", { input: { name, memberIDs, leadID } })) as unknown as TeamView;
}
async function teamSession(h: Harness, id: string): Promise<string> {
  return ((await h.rpc("teamSession", { id })) as { sessionID: string }).sessionID;
}
type MutableFs = {
  rename: (...args: any[]) => Promise<any>;
  readFile: (...args: any[]) => Promise<any>;
  writeFile: (...args: any[]) => Promise<any>;
  rm: (...args: any[]) => Promise<any>;
};
async function withFsPatch(
  name: keyof MutableFs,
  wrapper: (original: (...args: any[]) => Promise<any>) => (...args: any[]) => Promise<any>,
  fn: () => Promise<void>,
): Promise<void> {
  const target = fs as unknown as MutableFs;
  const original = target[name];
  target[name] = wrapper(original);
  try {
    await fn();
  } finally {
    target[name] = original;
  }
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
function snapshotSessions(h: Harness): Array<Record<string, any>> {
  return Array.from(h.sessions.values()).map((item) => JSON.parse(JSON.stringify(item)));
}
function snapshotAutomations(h: Harness): Array<Record<string, any>> {
  return Array.from(h.automations.values()).map((item) => JSON.parse(JSON.stringify(item)));
}
function sessionSnapshot(record: any) {
  return {
    sessionID: record.sessionID ?? null,
    sessionDirectory: record.sessionDirectory ?? null,
    previousSessions: [...(record.previousSessions ?? [])],
  };
}
async function readJournals(h: Harness): Promise<Record<string, string>> {
  const dir = path.join(h.dataDir, "routine-journals");
  let files: string[] = [];
  try {
    files = await fs.readdir(dir);
  } catch {
    return {};
  }
  const result: Record<string, string> = {};
  for (const file of files) result[file] = await fs.readFile(path.join(dir, file), "utf8");
  return result;
}
async function readDeletionIntents(h: Harness): Promise<Array<{ name: string; text: string; json: any }>> {
  const dir = path.join(h.dataDir, "deletion-intents");
  let files: string[] = [];
  try {
    files = await fs.readdir(dir);
  } catch {
    return [];
  }
  const result: Array<{ name: string; text: string; json: any }> = [];
  for (const name of files.filter((item) => item.endsWith(".json"))) {
    const text = await fs.readFile(path.join(dir, name), "utf8");
    result.push({ name, text, json: JSON.parse(text) });
  }
  return result;
}

describe("K29 deletion target validation", () => {
  it("preserves backup and preparing journal when agents.json is missing", async () => {
    const txId = "tx-missing-agents";
    const id = "bot-k29-missing";
    const intent = {
      version: 2,
      txId,
      kind: "agent",
      id,
      createdAt: 1,
      phase: "preparing",
      entries: [{ path: `memory/${id}.md`, state: "moved" }],
      deletedSessions: [],
      replacementAutomationId: null,
      replacementSnapshot: null,
    };
    const h = await createHarness({
      files: {
        [`deletion-intents/${txId}.json`]: JSON.stringify(intent),
        [`deletion-trash/${txId}/memory/${id}.md`]: "Letzte Sicherung",
      },
    });
    harness = h;
    expect(await fs.readFile(path.join(h.dataDir, "deletion-trash", txId, "memory", `${id}.md`), "utf8")).toBe("Letzte Sicherung");
    expect((await readDeletionIntents(h)).map((item) => item.name)).toEqual([`${txId}.json`]);
    await expect(fs.access(path.join(h.dataDir, "memory", `${id}.md`))).rejects.toThrow();
    const listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((item) => item.kind === "deletion" && item.txId === txId && /unklar/i.test(item.label))).toBe(true);
  });

  it("preserves backup and journal for partially invalid agents.json entries", async () => {
    const txId = "tx-invalid-agents";
    const id = "bot-k29-invalid";
    const intent = {
      version: 2,
      txId,
      kind: "agent",
      id,
      createdAt: 1,
      phase: "preparing",
      entries: [{ path: `memory/${id}.md`, state: "moved" }],
      deletedSessions: [],
      replacementAutomationId: null,
      replacementSnapshot: null,
    };
    const h = await createHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [storedAgent(id, "Ziel"), { kaputt: true }] }),
        [`deletion-intents/${txId}.json`]: JSON.stringify(intent),
        [`deletion-trash/${txId}/memory/${id}.md`]: "Sicherung",
      },
    });
    harness = h;
    await expect(h.rpc("list")).rejects.toThrow(/Agent-Daten konnten nicht geladen werden/);
    expect(await fs.readFile(path.join(h.dataDir, "deletion-trash", txId, "memory", `${id}.md`), "utf8")).toBe("Sicherung");
    expect((await readDeletionIntents(h))).toHaveLength(1);
  });

  it("preserves a team backup when teams.json has invalid entries", async () => {
    const txId = "tx-team-invalid";
    const id = "team-k29";
    const intent = {
      version: 2,
      txId,
      kind: "team",
      id,
      createdAt: 1,
      phase: "preparing",
      entries: [{ path: `teams/${id}/BOARD.md`, state: "moved" }],
      deletedSessions: [],
      replacementAutomationId: null,
      replacementSnapshot: null,
    };
    const h = await createHarness({
      files: {
        "teams.json": JSON.stringify({ version: 1, teams: [{ id, memberIDs: "kaputt" }] }),
        [`deletion-intents/${txId}.json`]: JSON.stringify(intent),
        [`deletion-trash/${txId}/teams/${id}/BOARD.md`]: "Board-Sicherung",
      },
    });
    harness = h;
    await expect(h.rpc("list")).rejects.toThrow(/teams\.json/);
    expect(await fs.readFile(path.join(h.dataDir, "deletion-trash", txId, "teams", id, "BOARD.md"), "utf8")).toBe("Board-Sicherung");
    expect(await readDeletionIntents(h)).toHaveLength(1);
  });
});

describe("K30/K31 durable external steps and team snapshots", () => {
  it("does not remove a session or automation when its journal step cannot be written", async () => {
    const h = await createHarness();
    harness = h;
    const agent = await saveAgent(h, makeAgent({ name: "JournalFail", routine: makeRoutine(true), memory: "Bleibt" }));
    const sessionID = String(agent.sessionID);
    // Content-aware failure: fail exactly when a planned session step is first persisted.
    let armed = true;
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (armed && String(to).includes("/deletion-intents/") && String(to).endsWith(".json")) {
          const text = await fs.readFile(String(from), "utf8").catch(() => "");
          try {
            const parsed = JSON.parse(text);
            if (Array.isArray(parsed.sessionSteps) && parsed.sessionSteps.some((step: any) => step.state === "planned") && !parsed.sessionSteps.some((step: any) => step.state === "confirmed")) {
              armed = false;
              throw new Error("Löschjournal nicht schreibbar");
            }
          } catch (parseError) {
            if (parseError instanceof Error && parseError.message === "Löschjournal nicht schreibbar") throw parseError;
          }
        }
        return original(from, to);
      },
      async () => {
        await expect(h.rpc("remove", { id: agent.id })).rejects.toThrow(/Löschjournal/);
      },
    );
    expect(Array.from(h.automations.values()).filter((item) => item.status === "active")).toHaveLength(1);
    expect(h.sessions.has(sessionID)).toBe(true);
    expect(await fs.readFile(path.join(h.dataDir, "memory", `${agent.id}.md`), "utf8")).toBe("Bleibt");
    expect((await readDeletionIntents(h)).length).toBeGreaterThan(0);
    // Direct retry reconciles the open journal and completes safely.
    await expect(h.rpc("remove", { id: agent.id })).resolves.toEqual({});
    expect(h.automations.size).toBe(0);
    expect(h.sessions.has(sessionID)).toBe(false);
  });

  it("restores a lead handoff and session title/instructions after a crash following the handoff", async () => {
    const h1 = await createHarness();
    harness = h1;
    const lead = await saveAgent(h1, makeAgent({ name: "Lead", memory: "LeadMemory" }));
    const member = await saveAgent(h1, makeAgent({ name: "Member" }));
    const team = await saveTeam(h1, "Handoff", [lead.id, member.id], lead.id);
    const sessionID = await teamSession(h1, team.id);
    await h1.rpc("setTeamBoard", { id: team.id, board: "Board Inhalt", base: "" });
    const originalInstruction = h1.instructions.get(`${sessionID}:agents-sidebar-team`) ?? "";
    const originalTitle = String(h1.sessions.get(sessionID)?.title ?? "");
    await h1.ctx.session.switchAgent({ sessionID, agent: member.id });
    await h1.ctx.session.update({ sessionID, title: "Neuer Lead" } as any);
    const diskAgents = await fs.readFile(path.join(h1.dataDir, "agents.json"), "utf8");
    const diskTeams = await fs.readFile(path.join(h1.dataDir, "teams.json"), "utf8");
    const boardText = await fs.readFile(path.join(h1.dataDir, "teams", team.id, "BOARD.md"), "utf8");
    const sessions = snapshotSessions(h1);
    const txId = "tx-handoff-crash";
    const intent = {
      version: 2,
      txId,
      kind: "agent",
      id: lead.id,
      createdAt: 1,
      phase: "preparing",
      entries: [{ path: `memory/${lead.id}.md`, state: "moved" }],
      deletedSessions: [],
      replacementAutomationId: null,
      replacementSnapshot: null,
      sessionSteps: [],
      handoffSteps: [
        {
          teamId: team.id,
          sessionID,
          fromAgentId: lead.id,
          toAgentId: member.id,
          previousInstruction: originalInstruction,
          previousTitle: originalTitle,
          state: "confirmed",
        },
      ],
      automationDeletes: [],
      replacement: null,
      teamSnapshots: [JSON.parse(diskTeams).teams[0]],
      agentSnapshot: JSON.parse(diskAgents).agents.find((item: any) => item.id === lead.id),
      oldAutomationSnapshot: null,
    };
    await h1.cleanup();
    harness = undefined;
    const h2 = await createHarness({
      files: {
        "agents.json": diskAgents,
        "teams.json": diskTeams,
        [`teams/${team.id}/BOARD.md`]: boardText,
        [`deletion-intents/${txId}.json`]: JSON.stringify(intent),
        [`deletion-trash/${txId}/memory/${lead.id}.md`]: "LeadMemory",
      },
      sessions,
    });
    harness = h2;
    expect(await fs.readFile(path.join(h2.dataDir, "memory", `${lead.id}.md`), "utf8")).toBe("LeadMemory");
    expect(h2.sessions.get(sessionID)?.agent).toBe(lead.id);
    expect(h2.sessions.get(sessionID)?.title).toBe(originalTitle);
    expect(h2.instructions.get(`${sessionID}:agents-sidebar-team`)).toBe(originalInstruction);
    expect(await readDeletionIntents(h2)).toHaveLength(0);
  });

  it("recreates a confirmed deleted automation from the durable deletion snapshot after restart", async () => {
    const h1 = await createHarness();
    harness = h1;
    const agent = await saveAgent(h1, makeAgent({ name: "Auto", routine: makeRoutine(true), memory: "M" }));
    const automationID = String(agent.routine?.automationId);
    const diskAgents = await fs.readFile(path.join(h1.dataDir, "agents.json"), "utf8");
    const sessions = snapshotSessions(h1);
    const txId = "tx-auto-confirmed";
    const record = JSON.parse(diskAgents).agents[0];
    const intent = {
      version: 2,
      txId,
      kind: "agent",
      id: agent.id,
      createdAt: 1,
      phase: "preparing",
      entries: [],
      deletedSessions: [],
      replacementAutomationId: null,
      replacementSnapshot: null,
      sessionSteps: [],
      handoffSteps: [],
      automationDeletes: [{ automationId: automationID, state: "confirmed" }],
      replacement: null,
      teamSnapshots: [],
      agentSnapshot: record,
      oldAutomationSnapshot: { routine: record.routine, snapshot: sessionSnapshot(record) },
    };
    await h1.cleanup();
    harness = undefined;
    const h2 = await createHarness({
      files: {
        "agents.json": diskAgents,
        [`deletion-intents/${txId}.json`]: JSON.stringify(intent),
      },
      automations: [],
      sessions,
      reservedAutomationIDs: [automationID],
    });
    harness = h2;
    const view = (await h2.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(view.routine?.enabled).toBe(true);
    expect(view.routine?.automationId).toBeTruthy();
    expect(view.routine?.automationId).not.toBe(automationID);
    expect(h2.automations.size).toBe(1);
    expect(h2.automations.get(view.routine!.automationId!)?.action?.to?.session).toBe(view.sessionID);
    expect(await readDeletionIntents(h2)).toHaveLength(0);
  });

  it("restores affected team definitions after an indirect deletion crash (prepared state)", async () => {
    const h1 = await createHarness();
    harness = h1;
    const lead = await saveAgent(h1, makeAgent({ name: "Lead", memory: "LeadMem" }));
    const member = await saveAgent(h1, makeAgent({ name: "Member" }));
    const team = await saveTeam(h1, "Indirect", [lead.id, member.id], lead.id);
    const sessionID = await teamSession(h1, team.id);
    await h1.rpc("setTeamBoard", { id: team.id, board: "Board Inhalt", base: "" });
    await fs.writeFile(path.join(h1.dataDir, "teams", team.id, "MESSAGES.md"), "MESSAGE Inhalt\n", "utf8");
    const diskAgents = await fs.readFile(path.join(h1.dataDir, "agents.json"), "utf8");
    const diskTeams = await fs.readFile(path.join(h1.dataDir, "teams.json"), "utf8");
    const boardText = await fs.readFile(path.join(h1.dataDir, "teams", team.id, "BOARD.md"), "utf8");
    const messageText = await fs.readFile(path.join(h1.dataDir, "teams", team.id, "MESSAGES.md"), "utf8");
    const sessions = snapshotSessions(h1).map((session) =>
      session.id === sessionID ? { ...session, agent: lead.id } : session,
    );
    const teamRecord = { ...JSON.parse(diskTeams).teams[0], memberIDs: [lead.id], leadID: lead.id };
    const txId = "tx-indirect-crash";
    const intent = {
      version: 2,
      txId,
      kind: "agent",
      id: lead.id,
      createdAt: 1,
      phase: "preparing",
      entries: [{ path: `teams/${team.id}/BOARD.md`, state: "moved" }],
      deletedSessions: [sessionID],
      replacementAutomationId: null,
      replacementSnapshot: null,
      sessionSteps: [{ sessionID, ownerKind: "team", teamId: team.id, state: "confirmed" }],
      handoffSteps: [],
      automationDeletes: [],
      replacement: null,
      teamSnapshots: [teamRecord],
      agentSnapshot: JSON.parse(diskAgents).agents.find((item: any) => item.id === lead.id),
      oldAutomationSnapshot: null,
    };
    await h1.cleanup();
    harness = undefined;
    const h2 = await createHarness({
      files: {
        "agents.json": diskAgents,
        // teams.json was already rewritten by the crash: the team definition is missing.
        "teams.json": JSON.stringify({ version: 1, teams: [] }),
        [`teams/${team.id}/MESSAGES.md`]: messageText,
        [`deletion-intents/${txId}.json`]: JSON.stringify(intent),
        [`deletion-trash/${txId}/teams/${team.id}/BOARD.md`]: boardText,
      },
      sessions: sessions.filter((session) => session.id !== sessionID),
    });
    harness = h2;
    const listed = (await h2.rpc("list")) as unknown as ListResult;
    const restored = listed.teams.find((item) => item.id === team.id);
    expect(restored?.name).toBe("Indirect");
    expect(restored?.leadID).toBe(lead.id);
    expect(restored?.sessionID).toBeNull();
    const board = (await h2.rpc("getTeamBoard", { id: team.id })) as { board: string; messages: string };
    expect(board.board).toContain("Board");
    expect(board.messages).toContain("MESSAGE");
    expect(await readDeletionIntents(h2)).toHaveLength(0);
  });
});

describe("K32 open deletion journals block unrelated mutations", () => {
  it("blocks save/newChat/ensureSession/setMemory but reconciles a direct remove retry", async () => {
    const h = await createHarness();
    harness = h;
    const agent = await saveAgent(h, makeAgent({ name: "Blocked", routine: makeRoutine(true), memory: "Alt" }));
    const other = await saveAgent(h, makeAgent({ name: "Other", memory: "Frei" }));
    let failed = false;
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (!failed && String(to).endsWith("/agents.json")) {
          failed = true;
          throw new Error("agents.json kaputt");
        }
        return original(from, to);
      },
      async () => {
        await expect(h.rpc("remove", { id: agent.id })).rejects.toThrow(/Offener Lösch-Reparaturfall/);
      },
    );
    expect(failed).toBe(true);
    expect((await readDeletionIntents(h)).length).toBe(1);

    await expect(saveExisting(h, agent.id, makeAgent({ name: "Blocked", routine: makeRoutine(true), memory: "Neu" }))).rejects.toThrow(/Lösch-Reparaturfall/);
    await expect(h.rpc("newChat", { id: agent.id })).rejects.toThrow(/Lösch-Reparaturfall/);
    await expect(h.rpc("ensureSession", { id: agent.id })).rejects.toThrow(/Lösch-Reparaturfall/);
    await expect(h.rpc("setMemory", { id: agent.id, memory: "Neu" })).rejects.toThrow(/Lösch-Reparaturfall/);
    const memoryTool = await h.tool("memory", { action: "append", text: "Hack" }, { agent: agent.id, sessionID: agent.sessionID });
    expect(memoryTool.content).toMatch(/Lösch-Reparaturfall/);
    expect(await fs.readFile(path.join(h.dataDir, "memory", `${agent.id}.md`), "utf8")).toBe("Alt");

    // Other agents stay editable.
    const otherAfter = await saveExisting(h, other.id, makeAgent({ name: "Other", memory: "Neu frei" }));
    expect(otherAfter.memory).toBe("Neu frei");

    await expect(h.rpc("remove", { id: agent.id })).resolves.toEqual({});
    expect(await readDeletionIntents(h)).toHaveLength(0);
    expect(((await h.rpc("list")) as unknown as ListResult).agents.some((item) => item.id === agent.id)).toBe(false);
  });

  it("blocks team mutations while a team deletion journal is open and allows a retry", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const team = await saveTeam(h, "BlockTeam", [lead.id], lead.id);
    await teamSession(h, team.id);
    let failed = false;
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (!failed && String(to).endsWith("/teams.json")) {
          failed = true;
          throw new Error("teams.json kaputt");
        }
        return original(from, to);
      },
      async () => {
        await expect(h.rpc("removeTeam", { id: team.id })).rejects.toThrow(/Team konnte nicht gelöscht werden/);
      },
    );
    expect(failed).toBe(true);
    expect((await readDeletionIntents(h)).length).toBe(1);
    await expect(
      h.rpc("saveTeam", { id: team.id, input: { name: "BlockTeam2", memberIDs: [lead.id], leadID: lead.id } }),
    ).rejects.toThrow(/Lösch-Reparaturfall/);
    await expect(h.rpc("setTeamBoard", { id: team.id, board: "X", base: "" })).rejects.toThrow(/Lösch-Reparaturfall/);
    await expect(h.rpc("teamSession", { id: team.id })).rejects.toThrow(/Lösch-Reparaturfall/);
    await expect(h.rpc("removeTeam", { id: team.id })).resolves.toEqual({});
    expect((await readDeletionIntents(h))).toHaveLength(0);
  });
});

describe("K34 memory rollback chain", () => {
  it("does not overwrite an external write followed by a tool append", async () => {
    const h = await createHarness();
    harness = h;
    const agent = await saveAgent(h, makeAgent({ name: "ExternalAppend", memory: "Alt" }));
    const memoryPath = path.join(h.dataDir, "memory", `${agent.id}.md`);
    let armed = true;
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (armed && String(to).endsWith("/agents.json")) {
          armed = false;
          await fs.writeFile(memoryPath, "Extern", "utf8");
          const result = await h.tool("memory", { action: "append", text: "Notiz" }, { agent: agent.id });
          expect(result.content).toContain("angehängt");
          throw new Error("agents.json kaputt");
        }
        return original(from, to);
      },
      async () => {
        await expect(saveExisting(h, agent.id, makeAgent({ name: "ExternalAppend", memory: "Neu" }))).rejects.toThrow(
          /nicht zurückgesetzt|Operationskette/,
        );
      },
    );
    const current = await fs.readFile(memoryPath, "utf8");
    expect(current).toContain("Extern");
    expect(current).toContain("Notiz");
    expect(current).not.toContain("Neu");
  });

  it("does not overwrite an external write followed by tool replace and append", async () => {
    const h = await createHarness();
    harness = h;
    const agent = await saveAgent(h, makeAgent({ name: "ExternalReplace", memory: "Alt" }));
    const memoryPath = path.join(h.dataDir, "memory", `${agent.id}.md`);
    let armed = true;
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (armed && String(to).endsWith("/agents.json")) {
          armed = false;
          await fs.writeFile(memoryPath, "Extern", "utf8");
          await h.tool("memory", { action: "replace", text: "Ersetzt" }, { agent: agent.id });
          await h.tool("memory", { action: "append", text: "Notiz" }, { agent: agent.id });
          throw new Error("agents.json kaputt");
        }
        return original(from, to);
      },
      async () => {
        await expect(saveExisting(h, agent.id, makeAgent({ name: "ExternalReplace", memory: "Neu" }))).rejects.toThrow(
          /nicht zurückgesetzt|Operationskette/,
        );
      },
    );
    const current = await fs.readFile(memoryPath, "utf8");
    expect(current).toContain("Ersetzt");
    expect(current).toContain("Notiz");
    expect(current).not.toContain("Neu");
  });

  it("replays more than 100 tool operations after a failed save without losing confirmed appends", async () => {
    const h = await createHarness();
    harness = h;
    const agent = await saveAgent(h, makeAgent({ name: "ManyOps", memory: "Alt" }));
    const memoryPath = path.join(h.dataDir, "memory", `${agent.id}.md`);
    let armed = true;
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (armed && String(to).endsWith("/agents.json")) {
          armed = false;
          for (let index = 1; index <= 105; index++) {
            const result = await h.tool("memory", { action: "append", text: `Notiz ${index}` }, { agent: agent.id });
            expect(result.content).toContain("angehängt");
          }
          throw new Error("agents.json kaputt");
        }
        return original(from, to);
      },
      async () => {
        await expect(saveExisting(h, agent.id, makeAgent({ name: "ManyOps", memory: "Neu" }))).rejects.toThrow(/Speichern fehlgeschlagen/);
      },
    );
    const current = await fs.readFile(memoryPath, "utf8");
    expect(current.startsWith("Alt")).toBe(true);
    let lastIndex = -1;
    for (let index = 1; index <= 105; index++) {
      const marker = `Notiz ${index}`;
      const position = current.indexOf(marker);
      expect(position, marker).toBeGreaterThan(lastIndex);
      lastIndex = position;
    }
    expect(current).not.toContain("Neu");
    expect(current.match(/Notiz \d+/g)).toHaveLength(105);
  });
});

describe("K35/W70/W71 routine and skill failure paths", () => {
  it("K35 survives failed journal update and failed compensation cleanup during old routine recovery", async () => {
    const h1 = await createHarness();
    harness = h1;
    const agent = await saveAgent(h1, makeAgent({ name: "Recover", routine: makeRoutine(true, "0 9 * * *", "Alt") }));
    const oldAutomation = String(agent.routine?.automationId);
    const oldSession = String(agent.sessionID);
    const diskAgents = await fs.readFile(path.join(h1.dataDir, "agents.json"), "utf8");
    const record = JSON.parse(diskAgents).agents[0];
    const snap = sessionSnapshot(record);
    const journal = {
      version: 3,
      txId: "recover-k35",
      agentId: agent.id,
      createdAt: 1,
      oldRecord: { ...snap, routine: record.routine, name: "Recover" },
      newRecord: {
        ...snap,
        routine: { enabled: true, trigger: { type: "cron", cron: "0 15 * * *" }, prompt: "Neu", automationId: null },
        name: "Recover",
      },
      oldAutomationId: oldAutomation,
      newAutomationId: null,
      createdRecord: null,
      recoveredOldAutomationId: null,
    };
    const sessions = snapshotSessions(h1).map((session) =>
      session.id === oldSession ? { ...session, archived: true, time: { ...session.time, archived: Date.now() } } : session,
    );
    await h1.cleanup();
    harness = undefined;

    let journalWrites = 0;
    let h2: Harness | undefined;
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (String(to).endsWith("/routine-journals/recover-k35.json")) {
          journalWrites += 1;
          if (journalWrites === 2) throw new Error("Journal-Update kaputt");
        }
        return original(from, to);
      },
      async () => {
        h2 = await createHarness({
          files: { "agents.json": diskAgents, "routine-journals/recover-k35.json": JSON.stringify(journal) },
          automations: [],
          sessions,
          reservedAutomationIDs: [oldAutomation],
          reservedSessionIDs: [oldSession],
          automationDeleteFailures: [{ skip: 0, error: new Error("Bereinigung kaputt") }],
        });
      },
    );
    harness = h2!;
    expect(journalWrites).toBe(2);
    expect(h2!.automations.size).toBe(1);
    const recoveredAutomation = Array.from(h2!.automations.keys())[0];
    const recoveredSession = h2!.automations.get(recoveredAutomation)?.action?.to?.session;
    expect(recoveredSession).toBeTruthy();
    expect(h2!.sessions.has(recoveredSession)).toBe(true);
    expect(Object.keys(await readJournals(h2!))).toHaveLength(1);
    const listed = (await h2!.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((item) => item.kind === "routine" && item.txId === "recover-k35")).toBe(true);

    const sessions2 = snapshotSessions(h2!);
    const automations2 = snapshotAutomations(h2!);
    const journals2 = await readJournals(h2!);
    const diskAfterFail = await fs.readFile(path.join(h2!.dataDir, "agents.json"), "utf8");
    await h2!.cleanup();
    harness = undefined;

    const h3 = await createHarness({
      files: { "agents.json": diskAfterFail, ...Object.fromEntries(Object.entries(journals2).map(([name, text]) => [`routine-journals/${name}`, text])) },
      automations: automations2,
      sessions: sessions2,
      reservedAutomationIDs: [oldAutomation],
      reservedSessionIDs: [oldSession],
    });
    harness = h3;
    expect(h3.createdAutomations).toHaveLength(0);
    expect(h3.automations.size).toBe(1);
    expect(Object.keys(await readJournals(h3))).toHaveLength(0);
    const view = (await h3.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(view.routine?.automationId).toBe(recoveredAutomation);
    expect(view.sessionID).toBe(recoveredSession);
    expect(h3.automations.get(recoveredAutomation)?.action?.to?.session).toBe(recoveredSession);
    const diskAgents3 = await fs.readFile(path.join(h3.dataDir, "agents.json"), "utf8");
    const sessions3 = snapshotSessions(h3);
    const automations3 = snapshotAutomations(h3);
    await h3.cleanup();
    harness = undefined;
    const h4 = await createHarness({ files: { "agents.json": diskAgents3 }, automations: automations3, sessions: sessions3 });
    harness = h4;
    expect(h4.createdAutomations).toHaveLength(0);
    expect(h4.automations.size).toBe(1);
  });

  it("W70A does not persist an incomplete agent when the routine journal update and compensation fail", async () => {
    const h = await createHarness();
    harness = h;
    const agent = await saveAgent(h, makeAgent({ name: "JournalLate", memory: "Alt" }));
    const diskBefore = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
    let journalWrites = 0;
    h.failNextAutomationDelete(new Error("Neue Automation hängt"));
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (String(to).includes("/routine-journals/") && String(to).endsWith(".json")) {
          journalWrites += 1;
          if (journalWrites === 4) throw new Error("Journal nach Anlage kaputt");
        }
        return original(from, to);
      },
      async () => {
        await expect(
          saveExisting(h, agent.id, makeAgent({ name: "JournalLate", memory: "Neu", routine: makeRoutine(true) })),
        ).rejects.toThrow(/Routine konnte nicht angelegt werden/);
      },
    );
    expect(journalWrites).toBeGreaterThanOrEqual(4);
    expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).toBe(diskBefore);
    expect(await fs.readFile(path.join(h.dataDir, "memory", `${agent.id}.md`), "utf8")).toBe("Alt");
    expect(h.automations.size).toBe(1);
    expect(Object.keys(await readJournals(h))).toHaveLength(1);
    const leaked = Array.from(h.automations.keys())[0];
    const sessions = snapshotSessions(h);
    expect(sessions.some((session) => session.id === h.automations.get(leaked)?.action?.to?.session)).toBe(true);
    const viewBefore = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(viewBefore.routine).toBeNull();
    expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((item) => item.kind === "routine")).toBe(true);
    const journals = await readJournals(h);
    const automations = snapshotAutomations(h);
    await h.cleanup();
    harness = undefined;

    const journalFiles = Object.fromEntries(
      Object.entries(journals).map(([name, text]) => [`routine-journals/${name}`, text]),
    );
    const h2 = await createHarness({
      files: { "agents.json": diskBefore, [`memory/${agent.id}.md`]: "Alt", ...journalFiles },
      automations,
      sessions,
    });
    harness = h2;
    // K52: because this failed save also changed memory, the journal must stay open instead of
    // activating the new routine against the old configuration.
    expect(h2.createdAutomations).toHaveLength(0);
    expect(h2.automations.size).toBe(1);
    const view = (await h2.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(view.routine).toBeNull();
    expect(view.memory).toBe("Alt");
    expect(((await h2.rpc("list")) as unknown as ListResult).repairs?.some((item) => item.kind === "routine")).toBe(true);
    expect(Object.keys(await readJournals(h2))).toHaveLength(1);
    const diskAfter = await fs.readFile(path.join(h2.dataDir, "agents.json"), "utf8");
    const sessions2 = snapshotSessions(h2);
    const automations2 = snapshotAutomations(h2);
    await h2.cleanup();
    harness = undefined;
    const h3 = await createHarness({
      files: { "agents.json": diskAfter, [`memory/${agent.id}.md`]: "Alt", ...journalFiles },
      automations: automations2,
      sessions: sessions2,
    });
    harness = h3;
    expect(h3.createdAutomations).toHaveLength(0);
    expect(h3.automations.size).toBe(1);
    expect(((await h3.rpc("get", { id: agent.id })) as unknown as AgentView).routine).toBeNull();
  });

  it("W70B keeps on-disk agent, skills and memory old when skill rollback precedes failed automation cleanup", async () => {
    const h = await createHarness();
    harness = h;
    const oldSkill = { id: "skill", name: "Skill", description: "d", content: "Alt" };
    const agent = await saveAgent(
      h,
      makeAgent({
        name: "HalfSave",
        memory: "AltMem",
        customSkills: [oldSkill],
        routine: makeRoutine(true, "0 9 * * *", "Alt"),
      }),
    );
    const diskBefore = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
    const skillPath = path.join(h.dataDir, "skills", agent.id, "skill", "SKILL.md");
    // First delete removes the old automation; the second delete (new automation during rollback) fails.
    h.failAutomationDeleteAfter(1, new Error("Neue Automation hängt"));
    let failedPersist = false;
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (!failedPersist && String(to).endsWith("/agents.json")) {
          failedPersist = true;
          throw new Error("agents.json kaputt");
        }
        return original(from, to);
      },
      async () => {
        await expect(
          saveExisting(
            h,
            agent.id,
            makeAgent({
              name: "HalfSave",
              memory: "NeuMem",
              customSkills: [{ ...oldSkill, content: "Neu" }],
              routine: makeRoutine(true, "0 15 * * *", "Neu"),
            }),
          ),
        ).rejects.toThrow(/Speichern fehlgeschlagen/);
      },
    );
    expect(failedPersist).toBe(true);
    expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).toBe(diskBefore);
    expect(await fs.readFile(skillPath, "utf8")).toContain("Alt");
    expect(await fs.readFile(path.join(h.dataDir, "memory", `${agent.id}.md`), "utf8")).toBe("AltMem");
    expect(Object.keys(await readJournals(h))).toHaveLength(1);
    expect(h.automations.size).toBe(1);
  });

  it("W71 preserves backup and new skill state and records a durable skill repair when restore fails", async () => {
    const h = await createHarness();
    harness = h;
    const oldSkill = { id: "skill", name: "Skill", description: "d", content: "Alter Inhalt" };
    const agent = await saveAgent(h, makeAgent({ name: "SkillRepair", customSkills: [oldSkill] }));
    let persistFailed = false;
    let restoreFailed = false;
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (!persistFailed && String(to).endsWith("/agents.json")) {
          persistFailed = true;
          throw new Error("agents.json kaputt");
        }
        if (
          persistFailed &&
          !restoreFailed &&
          String(from).includes("/.backup-") &&
          String(to) === path.join(h.dataDir, "skills", agent.id)
        ) {
          restoreFailed = true;
          throw new Error("Rücknahme kaputt");
        }
        return original(from, to);
      },
      async () => {
        await expect(
          saveExisting(h, agent.id, makeAgent({ name: "SkillRepair", customSkills: [{ ...oldSkill, content: "Neuer Inhalt" }] })),
        ).rejects.toThrow(/Skill-Dateien konnten nicht zurückgesetzt werden/);
      },
    );
    expect(persistFailed).toBe(true);
    expect(restoreFailed).toBe(true);
    const repairText = await fs.readFile(path.join(h.dataDir, "skill-repairs.json"), "utf8");
    const repair = JSON.parse(repairText).items[0];
    expect(repair.agentId).toBe(agent.id);
    expect(await fs.readFile(path.join(repair.backupDir, "skill", "SKILL.md"), "utf8")).toContain("Alter Inhalt");
    expect(await fs.readFile(path.join(repair.stageDir, "skill", "SKILL.md"), "utf8")).toContain("Neuer Inhalt");
    const listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((item) => item.kind === "skill" && item.agentId === agent.id)).toBe(true);
  });

  it("W72 avoids replacing the chat when the session is archived between routine check and use", async () => {
    const h = await createHarness();
    harness = h;
    const agent = await saveAgent(h, makeAgent({ name: "Race", routine: makeRoutine(true) }));
    const sessionID = String(agent.sessionID);
    const createdBefore = h.createdSessions.length;
    const originalGet = h.ctx.session.get;
    let intercepted = false;
    h.ctx.session.get = async (input: any) => {
      const result = await originalGet(input);
      if (!intercepted && input?.sessionID === sessionID) {
        intercepted = true;
        const snapshot = JSON.parse(JSON.stringify(result));
        await h.ctx.session.update({ sessionID, archived: true } as any);
        return snapshot;
      }
      return result;
    };
    try {
      const result = (await h.rpc("ensureSession", { id: agent.id })) as { sessionID: string };
      expect(result.sessionID).toBe(sessionID);
      expect(h.createdSessions.length).toBe(createdBefore);
      expect(h.automations.size).toBe(1);
    } finally {
      h.ctx.session.get = originalGet;
    }
  });
});

describe("W69 coordinated team writes", () => {
  it("waits for an in-flight board file swap before committing membership changes", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const member = await saveAgent(h, makeAgent({ name: "Member" }));
    const team = await saveTeam(h, "Coord", [lead.id, member.id], lead.id);
    const leadSession = await teamSession(h, team.id);
    const boardPath = path.join(h.dataDir, "teams", team.id, "BOARD.md");
    let enteredResolve: () => void = () => undefined;
    const entered = new Promise<void>((resolve) => (enteredResolve = resolve));
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => (release = resolve));
    let paused = false;
    let writeFinished = false;
    let saveFinished = false;
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (!paused && String(to) === boardPath) {
          paused = true;
          enteredResolve();
          await gate;
        }
        return original(from, to);
      },
      async () => {
        const writing = h
          .tool("team_board", { action: "append", text: "Vor Mitgliederentfernung" }, { sessionID: leadSession, agent: lead.id })
          .then((value: any) => {
            writeFinished = true;
            return value;
          });
        await entered;
        const saving = h
          .rpc("saveTeam", { id: team.id, input: { name: "Coord", memberIDs: [lead.id, member.id], leadID: member.id } })
          .then((value: any) => {
            saveFinished = true;
            return value;
          });
        await new Promise((resolve) => setImmediate(resolve));
        expect(saveFinished).toBe(false);
        release();
        await Promise.all([writing, saving]);
      },
    );
    expect(writeFinished).toBe(true);
    expect(saveFinished).toBe(true);
    const board = (await h.rpc("getTeamBoard", { id: team.id })) as { board: string };
    expect(board.board).toContain("Vor Mitgliederentfernung");
    const listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.teams.find((item) => item.id === team.id)?.leadID).toBe(member.id);
  });

  it("rejects a paused message write after a concurrent lead change", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const member = await saveAgent(h, makeAgent({ name: "Member" }));
    const team = await saveTeam(h, "CoordLead", [lead.id, member.id], lead.id);
    const leadSession = await teamSession(h, team.id);
    const messagesPath = path.join(h.dataDir, "teams", team.id, "MESSAGES.md");
    let enteredResolve: () => void = () => undefined;
    const entered = new Promise<void>((resolve) => (enteredResolve = resolve));
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => (release = resolve));
    let paused = false;
    let messagePromise: Promise<any> | undefined;
    await withFsPatch(
      "readFile",
      (original) => async (file, ...args) => {
        if (!paused && String(file) === messagesPath) {
          paused = true;
          enteredResolve();
          await gate;
        }
        return original(file, ...args);
      },
      async () => {
        messagePromise = h.tool(
          "team_message",
          { message: "Alter Lead" },
          { sessionID: leadSession, agent: lead.id },
        );
        await entered;
        await h.rpc("saveTeam", { id: team.id, input: { name: "CoordLead", memberIDs: [lead.id, member.id], leadID: member.id } });
        release();
      },
    );
    const result = await messagePromise;
    expect(result.content).toMatch(/nicht gespeichert|Teamzugehörigkeit/);
    const messages = await fs.readFile(messagesPath, "utf8").catch(() => "");
    expect(messages).not.toContain("Alter Lead");
  });
});
