import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { AgentInput, AgentView, ListResult, TeamView } from "../src/types.js";
import { createHarness, type Harness } from "./harness.js";
import { keepSingleRoutine } from "./single-routine.js";

// The code for the single routine from before the list; see src/single-routine.ts.
keepSingleRoutine([
  "K30 does not delete an automation when its own journal step cannot be persisted",
  "W78 adopts a legacy replacement automation using the current agent routine",
  "does not persist an incomplete runtime repair record through a later save of another agent",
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
  return (await h.rpc("save", { id, input })) as unknown as AgentView;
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
function sessionSnapshots(h: Harness): Array<Record<string, any>> {
  return Array.from(h.sessions.values()).map((item) => JSON.parse(JSON.stringify(item)));
}
function automationSnapshots(h: Harness): Array<Record<string, any>> {
  return Array.from(h.automations.values()).map((item) => JSON.parse(JSON.stringify(item)));
}
async function readDirNames(dir: string): Promise<string[]> {
  try {
    return await fs.readdir(dir);
  } catch {
    return [];
  }
}

describe("K36 ownership for interrupts and deletions", () => {
  it("never interrupts a refused persisted delegation cleanup", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const member = await saveAgent(h, makeAgent({ name: "Member" }));
    const team = await saveTeam(h, "Gamma", [lead.id, member.id], lead.id);
    const foreign = "session-foreign-k36";
    const cleanup = { version: 1, items: [{ sessionID: foreign, teamId: team.id, memberId: member.id, createdAt: 1 }] };
    const diskAgents = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
    const diskTeams = await fs.readFile(path.join(h.dataDir, "teams.json"), "utf8");
    await h.cleanup();
    harness = undefined;
    const h2 = await createHarness({
      files: {
        "agents.json": diskAgents,
        "teams.json": diskTeams,
        "delegation-cleanups.json": JSON.stringify(cleanup),
      },
      sessions: [{ id: foreign, agent: member.id, title: "Regulär", metadata: {}, location: { directory: "/tmp" } }],
    });
    harness = h2;
    await expect(h2.rpc("stopTeam", { id: team.id })).rejects.toThrow(/nicht als temporäre Delegationssession bestätigt/);
    expect(h2.interruptedSessions).not.toContain(foreign);
    expect(h2.removedSessions).not.toContain(foreign);
    expect(h2.sessions.has(foreign)).toBe(true);
    const persisted = JSON.parse(await fs.readFile(path.join(h2.dataDir, "delegation-cleanups.json"), "utf8"));
    expect(persisted.items).toHaveLength(1);
  });

  it("refuses to delete or interrupt a regular lead chat used as a team session id", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const member = await saveAgent(h, makeAgent({ name: "Member" }));
    const team = await saveTeam(h, "Regulär", [lead.id, member.id], lead.id);
    const regular = await saveAgent(h, makeAgent({ name: "LeadChat" }));
    const regularSession = ((await h.rpc("ensureSession", { id: regular.id })) as { sessionID: string }).sessionID;
    const teamsPath = path.join(h.dataDir, "teams.json");
    const teamsData = JSON.parse(await fs.readFile(teamsPath, "utf8"));
    teamsData.teams.find((item: any) => item.id === team.id).sessionID = regularSession;
    await fs.writeFile(teamsPath, JSON.stringify(teamsData), "utf8");
    const files = {
      "agents.json": await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8"),
      "teams.json": JSON.stringify(teamsData),
    };
    const sessions = sessionSnapshots(h);
    await h.cleanup();
    harness = undefined;
    const h2 = await createHarness({ files, sessions });
    harness = h2;
    await expect(h2.rpc("removeTeam", { id: team.id })).rejects.toThrow(/nicht als Session dieses Teams bestätigt/);
    expect(h2.sessions.has(regularSession)).toBe(true);
    await expect(h2.rpc("stopTeam", { id: team.id })).rejects.toThrow(/nicht als Teamchat bestätigt/);
    expect(h2.interruptedSessions).not.toContain(regularSession);
    expect(h2.removedSessions).not.toContain(regularSession);
  });

  it("refuses indirect deletion of a team chat whose ownership metadata is missing", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const team = await saveTeam(h, "OnlyLead", [lead.id], lead.id);
    const sessionID = await teamSession(h, team.id);
    const teamsPath = path.join(h.dataDir, "teams.json");
    const agentsDisk = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
    const teamsDisk = await fs.readFile(teamsPath, "utf8");
    const sessions = sessionSnapshots(h).map((session) =>
      session.id === sessionID ? { ...session, metadata: {} } : session,
    );
    await h.cleanup();
    harness = undefined;
    const h2 = await createHarness({
      files: { "agents.json": agentsDisk, "teams.json": teamsDisk },
      sessions,
    });
    harness = h2;
    await expect(h2.rpc("remove", { id: lead.id })).rejects.toThrow(/nicht als Session dieses Teams/);
    expect(h2.sessions.has(sessionID)).toBe(true);
    expect(h2.removedSessions).not.toContain(sessionID);
    expect(((await h2.rpc("list")) as unknown as ListResult).agents.some((item) => item.id === lead.id)).toBe(true);
  });
});

describe("K37/K38 deletion conflicts and unknown data bases", () => {
  it("keeps conflict backup and journal of A while deleting B", async () => {
    const h = await createHarness();
    harness = h;
    const a = await saveAgent(h, makeAgent({ name: "A", memory: "AltA" }));
    const b = await saveAgent(h, makeAgent({ name: "B", memory: "BleibtB" }));
    const memoryA = path.join(h.dataDir, "memory", `${a.id}.md`);
    let failed = false;
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (!failed && String(to).endsWith("/agents.json")) {
          failed = true;
          await fs.writeFile(memoryA, "NeuA", "utf8");
          throw new Error("agents.json kaputt");
        }
        return original(from, to);
      },
      async () => {
        await expect(h.rpc("remove", { id: a.id })).rejects.toThrow(/Konflikt/);
      },
    );
    expect(failed).toBe(true);
    const intentsBefore = await readDirNames(path.join(h.dataDir, "deletion-intents"));
    expect(intentsBefore).toHaveLength(1);
    await expect(h.rpc("remove", { id: b.id })).resolves.toEqual({});
    expect(await fs.readFile(memoryA, "utf8")).toBe("NeuA");
    const intents = await readDirNames(path.join(h.dataDir, "deletion-intents"));
    expect(intents).toHaveLength(1);
    const txId = intents[0].replace(/\.json$/, "");
    expect(await fs.readFile(path.join(h.dataDir, "deletion-trash", txId, "memory", `${a.id}.md`), "utf8")).toBe("AltA");
    // A direct retry must not drop the conflict journal/backup either.
    await expect(h.rpc("remove", { id: a.id })).rejects.toThrow(/Lösch-Reparaturfall|Konflikt/);
    expect(await readDirNames(path.join(h.dataDir, "deletion-intents"))).toHaveLength(1);
    expect(await fs.readFile(path.join(h.dataDir, "deletion-trash", txId, "memory", `${a.id}.md`), "utf8")).toBe("AltA");
  });

  it("blocks re-creating a missing agents.json while a deletion backup is open", async () => {
    const txId = "tx-missing-base";
    const id = "bot-missing-base";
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
    const files = {
      [`deletion-intents/${txId}.json`]: JSON.stringify(intent),
      [`deletion-trash/${txId}/memory/${id}.md`]: "Letzte Sicherung",
    };
    const h = await createHarness({ files });
    harness = h;
    await expect(saveAgent(h, makeAgent({ name: "Neu" }))).rejects.toThrow(/Datenbestand.*unklar|gesperrt/);
    await expect(fs.access(path.join(h.dataDir, "agents.json"))).rejects.toThrow();
    expect(await fs.readFile(path.join(h.dataDir, "deletion-trash", txId, "memory", `${id}.md`), "utf8")).toBe("Letzte Sicherung");
    expect(await readDirNames(path.join(h.dataDir, "deletion-intents"))).toEqual([`${txId}.json`]);
    await h.cleanup();
    harness = undefined;
    const h2 = await createHarness({ files });
    harness = h2;
    const listed = (await h2.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((item) => item.kind === "deletion" && item.txId === txId)).toBe(true);
    expect(await fs.readFile(path.join(h2.dataDir, "deletion-trash", txId, "memory", `${id}.md`), "utf8")).toBe("Letzte Sicherung");
  });

  it("preserves a team backup when teams.json is missing while the journal is open", async () => {
    const txId = "tx-missing-teams-base";
    const id = "team-missing-base";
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
    const lead = {
      ...makeAgent({ name: "Lead" }),
      id: "bot-lead-missing-team-base",
      created: 1,
      updated: 1,
      sessionID: null,
      sessionDirectory: null,
      previousSessions: [],
      routine: null,
    };
    const h = await createHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [lead] }),
        [`deletion-intents/${txId}.json`]: JSON.stringify(intent),
        [`deletion-trash/${txId}/teams/${id}/BOARD.md`]: "Board sicher",
      },
    });
    harness = h;
    await expect(saveTeam(h, "NeuTeam", [lead.id], lead.id)).rejects.toThrow(/Datenbestand.*unklar|gesperrt/);
    expect(await fs.readFile(path.join(h.dataDir, "deletion-trash", txId, "teams", id, "BOARD.md"), "utf8")).toBe("Board sicher");
    expect(await readDirNames(path.join(h.dataDir, "deletion-intents"))).toEqual([`${txId}.json`]);
  });
});

describe("K40/K41 recovery persistence and stale snapshots", () => {
  it("retries failed team snapshot restoration on a later startup instead of clearing the journal", async () => {
    const h1 = await createHarness();
    harness = h1;
    const lead = await saveAgent(h1, makeAgent({ name: "Lead" }));
    const member = await saveAgent(h1, makeAgent({ name: "Member" }));
    const team = await saveTeam(h1, "IndirectRetry", [lead.id, member.id], lead.id);
    const sessionID = await teamSession(h1, team.id);
    await h1.rpc("setTeamBoard", { id: team.id, board: "Board", base: "" });
    const diskAgents = await fs.readFile(path.join(h1.dataDir, "agents.json"), "utf8");
    const diskTeams = await fs.readFile(path.join(h1.dataDir, "teams.json"), "utf8");
    const board = await fs.readFile(path.join(h1.dataDir, "teams", team.id, "BOARD.md"), "utf8");
    const sessions = sessionSnapshots(h1).map((session) =>
      session.id === sessionID ? { ...session, agent: lead.id } : session,
    );
    const txId = "tx-retry-team-persist";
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
      teamSnapshots: [{ ...JSON.parse(diskTeams).teams[0], memberIDs: [lead.id], leadID: lead.id }],
      agentSnapshot: JSON.parse(diskAgents).agents.find((item: any) => item.id === lead.id),
    };
    await h1.cleanup();
    harness = undefined;
    let failedPersist = 0;
    let h2: Harness | undefined;
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (String(to).endsWith("/teams.json") && failedPersist < 1) {
          failedPersist += 1;
          throw new Error("teams.json kaputt");
        }
        return original(from, to);
      },
      async () => {
        h2 = await createHarness({
          files: {
            "agents.json": diskAgents,
            "teams.json": JSON.stringify({ version: 1, teams: [] }),
            [`teams/${team.id}/MESSAGES.md`]: "",
            [`deletion-intents/${txId}.json`]: JSON.stringify(intent),
            [`deletion-trash/${txId}/teams/${team.id}/BOARD.md`]: board,
          },
          sessions: sessions.filter((session) => session.id !== sessionID),
        });
      },
    );
    harness = h2!;
    expect(failedPersist).toBe(1);
    expect(await readDirNames(path.join(h2!.dataDir, "deletion-intents"))).toEqual([`${txId}.json`]);
    const diskTeamsAfterFail = await fs.readFile(path.join(h2!.dataDir, "teams.json"), "utf8");
    const diskAgentsAfterFail = await fs.readFile(path.join(h2!.dataDir, "agents.json"), "utf8");
    const intentAfterFail = await fs.readFile(path.join(h2!.dataDir, "deletion-intents", `${txId}.json`), "utf8");
    const boardAfterFail = await fs.readFile(path.join(h2!.dataDir, "teams", team.id, "BOARD.md"), "utf8");
    const remainingSessions = sessionSnapshots(h2!);
    await h2!.cleanup();
    harness = undefined;

    const h3 = await createHarness({
      files: {
        "agents.json": diskAgentsAfterFail,
        "teams.json": diskTeamsAfterFail,
        [`teams/${team.id}/BOARD.md`]: boardAfterFail,
        [`deletion-intents/${txId}.json`]: intentAfterFail,
      },
      sessions: remainingSessions,
    });
    harness = h3;
    const restored = ((await h3.rpc("list")) as unknown as ListResult).teams.find((item) => item.id === team.id);
    expect(restored?.name).toBe("IndirectRetry");
    expect(restored?.sessionID).toBeNull();
    const restoredBoard = (await h3.rpc("getTeamBoard", { id: team.id })) as { board: string };
    expect(restoredBoard.board).toContain("Board");
    expect(await readDirNames(path.join(h3.dataDir, "deletion-intents"))).toEqual([]);
  });

  it("refuses to overwrite newer agent/team records from a stale deletion journal", async () => {
    const h1 = await createHarness();
    harness = h1;
    const lead = await saveAgent(h1, makeAgent({ name: "Lead", routine: makeRoutine(true), memory: "Alt" }));
    const team = await saveTeam(h1, "OldTeam", [lead.id], lead.id);
    await h1.rpc("setTeamBoard", { id: team.id, board: "BoardAlt", base: "" });
    const diskAgents = await fs.readFile(path.join(h1.dataDir, "agents.json"), "utf8");
    const diskTeams = await fs.readFile(path.join(h1.dataDir, "teams.json"), "utf8");
    const oldAgent = JSON.parse(diskAgents).agents[0];
    const oldTeam = JSON.parse(diskTeams).teams[0];
    await h1.cleanup();
    harness = undefined;

    const newerAgent = { ...oldAgent, name: "LeadNeu", customSkills: [{ id: "neu", name: "Neu", description: "d", content: "x" }] };
    const newerTeam = { ...oldTeam, name: "NewTeam", memberIDs: [lead.id], leadID: lead.id };
    const txId = "tx-stale-snapshot";
    const intent = {
      version: 2,
      txId,
      kind: "agent",
      id: lead.id,
      createdAt: 1,
      phase: "preparing",
      entries: [],
      deletedSessions: [oldAgent.sessionID],
      replacementAutomationId: null,
      replacementSnapshot: null,
      teamSnapshots: [oldTeam],
      agentSnapshot: oldAgent,
    };
    const h2 = await createHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [newerAgent] }),
        "teams.json": JSON.stringify({ version: 1, teams: [newerTeam] }),
        [`deletion-intents/${txId}.json`]: JSON.stringify(intent),
      },
      sessions: [{ id: oldAgent.sessionID, agent: lead.id, title: "Neu", metadata: {}, location: { directory: "/tmp" } }],
    });
    harness = h2;
    const listed = (await h2.rpc("list")) as unknown as ListResult;
    expect(listed.agents.find((item) => item.id === lead.id)?.name).toBe("LeadNeu");
    expect(listed.teams.find((item) => item.id === team.id)?.name).toBe("NewTeam");
    expect(listed.repairs?.some((item) => item.kind === "deletion" && item.txId === txId)).toBe(true);
    expect(await readDirNames(path.join(h2.dataDir, "deletion-intents"))).toEqual([`${txId}.json`]);
    const reloadedAgent = JSON.parse(await fs.readFile(path.join(h2.dataDir, "agents.json"), "utf8")).agents[0];
    expect(reloadedAgent.name).toBe("LeadNeu");
    expect(reloadedAgent.sessionID).toBe(oldAgent.sessionID);
  });
});

describe("K39 handoff rollback and K44 incomplete records", () => {
  it("keeps the handoff step when title restoration fails and only clears it after a successful retry", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead", memory: "LeadMem" }));
    const member = await saveAgent(h, makeAgent({ name: "Member" }));
    const team = await saveTeam(h, "HandoffRetry", [lead.id, member.id], lead.id);
    const sessionID = await teamSession(h, team.id);
    let persistFailed = false;
    let blockLeadSwitch = true;
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (!persistFailed && String(to).endsWith("/agents.json")) {
          persistFailed = true;
          throw new Error("agents.json kaputt");
        }
        return original(from, to);
      },
      async () => {
        h.setSwitchAgentHook(async ({ agent }) => {
          if (blockLeadSwitch && agent === lead.id) throw new Error("Rückwechsel blockiert");
        });
        await expect(h.rpc("remove", { id: lead.id })).rejects.toThrow(/nicht gelöscht/);
      },
    );
    blockLeadSwitch = false;
    expect(persistFailed).toBe(true);
    let intents = await readDirNames(path.join(h.dataDir, "deletion-intents"));
    expect(intents).toHaveLength(1);
    const intentBefore = JSON.parse(
      await fs.readFile(path.join(h.dataDir, "deletion-intents", intents[0]), "utf8"),
    );
    expect(intentBefore.handoffSteps?.length ?? 0).toBeGreaterThan(0);

    const originalUpdate = h.ctx.session.update;
    let blockTitle = true;
    h.ctx.session.update = async (input: any) => {
      if (blockTitle && input?.sessionID === sessionID && typeof input?.title === "string") {
        throw new Error("Titelrücknahme blockiert");
      }
      return originalUpdate(input);
    };
    try {
      await expect(h.rpc("remove", { id: lead.id })).rejects.toThrow(/Lösch-Reparaturfall|Lösch-Reparatur|vollständig gelöscht/);
      intents = await readDirNames(path.join(h.dataDir, "deletion-intents"));
      expect(intents).toHaveLength(1);
      const intentAfterFail = JSON.parse(
        await fs.readFile(path.join(h.dataDir, "deletion-intents", intents[0]), "utf8"),
      );
      expect(intentAfterFail.handoffSteps?.length ?? 0).toBeGreaterThan(0);
    } finally {
      h.ctx.session.update = originalUpdate;
    }
    await h.rpc("remove", { id: lead.id });
    expect(await readDirNames(path.join(h.dataDir, "deletion-intents"))).toHaveLength(0);
    const after = (await h.rpc("list")) as unknown as ListResult;
    expect(after.agents.some((item) => item.id === lead.id)).toBe(false);
    expect(after.teams.find((item) => item.id === team.id)?.leadID).toBe(member.id);
  });

  it("does not persist an incomplete runtime repair record through a later save of another agent", async () => {
    const h = await createHarness();
    harness = h;
    const oldSkill = { id: "skill", name: "Skill", description: "d", content: "Alt" };
    const agent = await saveAgent(
      h,
      makeAgent({ name: "HalfSave2", memory: "AltMem", customSkills: [oldSkill], routine: makeRoutine(true, "0 9 * * *", "Alt") }),
    );
    h.failAutomationDeleteAfter(1, new Error("Neue Automation hängt"));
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
        await expect(
          saveExisting(
            h,
            agent.id,
            makeAgent({
              name: "HalfSave2",
              memory: "NeuMem",
              customSkills: [{ ...oldSkill, content: "Neu" }],
              routine: makeRoutine(true, "0 15 * * *", "Neu"),
            }),
          ),
        ).rejects.toThrow(/Speichern fehlgeschlagen/);
      },
    );
    expect(failed).toBe(true);
    const other = await saveAgent(h, makeAgent({ name: "OtherSave", memory: "Frei" }));
    expect(other.name).toBe("OtherSave");
    const diskAfter = JSON.parse(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8"));
    const stored = diskAfter.agents.find((item: any) => item.id === agent.id);
    expect(stored.routine.automationId).toBe(agent.routine?.automationId);
    expect(stored.routine.prompt).toBe("Alt");
    expect(stored.customSkills).toEqual([oldSkill]);
    expect(diskAfter.agents.some((item: any) => item.id === other.id)).toBe(true);
    expect(await fs.readFile(path.join(h.dataDir, "memory", `${agent.id}.md`), "utf8")).toBe("AltMem");
    expect(await fs.readFile(path.join(h.dataDir, "skills", agent.id, "skill", "SKILL.md"), "utf8")).toContain("Alt");
    const journals = await readDirNames(path.join(h.dataDir, "routine-journals"));
    expect(journals).toHaveLength(1);
    const journalText = await fs.readFile(path.join(h.dataDir, "routine-journals", journals[0]), "utf8");
    const diskAgents = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
    const sessions = sessionSnapshots(h);
    const automations = automationSnapshots(h);
    await h.cleanup();
    harness = undefined;

    const h2 = await createHarness({
      files: {
        "agents.json": diskAgents,
        [`memory/${agent.id}.md`]: "AltMem",
        [`routine-journals/${journals[0]}`]: journalText,
      },
      sessions,
      automations,
    });
    harness = h2;
    const listed = (await h2.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((item) => item.kind === "routine")).toBe(true);
    expect(await readDirNames(path.join(h2.dataDir, "routine-journals"))).toEqual([journals[0]]);
    const reloaded = (await h2.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(reloaded.routine?.automationId).toBe(agent.routine?.automationId);
    expect(reloaded.routine?.prompt).toBe("Alt");
    expect(reloaded.memory).toBe("AltMem");
    const storedAfterRestart = JSON.parse(await fs.readFile(path.join(h2.dataDir, "agents.json"), "utf8")).agents.find(
      (item: any) => item.id === agent.id,
    );
    expect(storedAfterRestart.routine.automationId).toBe(agent.routine?.automationId);
    expect(storedAfterRestart.customSkills).toEqual([oldSkill]);
  });
});

describe("W74/W75/W77/W78/W79/W80 legacy, delegation, skill, memory and snapshot repairs", () => {
  it("validates an existing legacy migration target and keeps both journals on mismatch", async () => {
    const lead = {
      ...makeAgent({ name: "Legacy" }),
      id: "bot-legacy-check",
      created: 1,
      updated: 1,
      sessionID: null,
      sessionDirectory: null,
      previousSessions: [],
      routine: { enabled: true, trigger: { type: "cron", cron: "0 9 * * *" }, prompt: "Neu", automationId: "aut-new" },
    };
    const legacy = {
      version: 1,
      agentId: lead.id,
      oldRoutine: null,
      newRoutine: { enabled: true, trigger: { type: "cron", cron: "0 9 * * *" }, prompt: "Neu", automationId: "aut-new" },
      newAutomationId: "aut-new",
    };
    const badTarget = {
      version: 3,
      txId: `legacy-${lead.id}`,
      agentId: "bot-other",
      createdAt: 1,
      oldRecord: { sessionID: null, sessionDirectory: null, previousSessions: [], routine: null, name: "Other" },
      newRecord: { sessionID: null, sessionDirectory: null, previousSessions: [], routine: null, name: "Other" },
      oldAutomationId: null,
      newAutomationId: null,
      createdRecord: null,
      recoveredOldAutomationId: null,
    };
    const h = await createHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [lead] }),
        "routine-journal.json": JSON.stringify(legacy),
        [`routine-journals/legacy-${lead.id}.json`]: JSON.stringify(badTarget),
      },
      automations: [
        {
          id: "aut-new",
          name: "Agent-Routine: Legacy",
          status: "active",
          trigger: { type: "cron", cron: "0 9 * * *" },
          action: { type: "prompt", prompt: "Neu", to: { session: "s" } },
        },
      ],
    });
    harness = h;
    await expect(h.rpc("list")).rejects.toThrow(/Migrationsziel|andere Transaktion|anderer Agent/);
    await expect(fs.access(path.join(h.dataDir, "routine-journal.json"))).resolves.toBeUndefined();
    await expect(fs.access(path.join(h.dataDir, "routine-journals", `legacy-${lead.id}.json`))).resolves.toBeUndefined();
  });

  it("persists a pre-session delegation marker and recovers the session by metadata after combined failures", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const member = await saveAgent(h, makeAgent({ name: "Member" }));
    const team = await saveTeam(h, "Deleg", [lead.id, member.id], lead.id);
    const leadSession = await teamSession(h, team.id);
    let cleanupWrites = 0;
    let memberSessionID = "session-2";
    h.failNextSessionRemove(memberSessionID, new Error("Session hängt"));
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (String(to).endsWith("/delegation-cleanups.json")) {
          cleanupWrites += 1;
          // #1 pre-session marker succeeds; #2 session mapping and #3 cleanup retry fail.
          if (cleanupWrites === 2 || cleanupWrites === 3) throw new Error("Cleanup-Datei kaputt");
        }
        return original(from, to);
      },
      async () => {
        const result = await h.tool(
          "team_delegate",
          { member: "Member", task: "Wichtige Aufgabe" },
          { sessionID: leadSession, agent: lead.id },
        );
        expect(result.content).toMatch(/Vormerkung konnte nicht gespeichert werden/i);
      },
    );
    expect(cleanupWrites).toBeGreaterThanOrEqual(3);
    expect(memberSessionID).toBeTruthy();
    // The session removal inside the tool failed, so the real session carrying the durable
    // pendingId metadata is still present for restart recovery.
    expect(h.sessions.has(memberSessionID)).toBe(true);
    const cleanupText = await fs.readFile(path.join(h.dataDir, "delegation-cleanups.json"), "utf8");
    const cleanup = JSON.parse(cleanupText);
    expect(cleanup.pending?.length).toBeGreaterThan(0);
    expect(cleanup.pending[0].pendingId).toBeTruthy();
    const diskAgents = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
    const diskTeams = await fs.readFile(path.join(h.dataDir, "teams.json"), "utf8");
    const sessions = sessionSnapshots(h);
    await h.cleanup();
    harness = undefined;
    const h2 = await createHarness({
      files: { "agents.json": diskAgents, "teams.json": diskTeams, "delegation-cleanups.json": cleanupText },
      sessions,
    });
    harness = h2;
    expect(h2.sessions.has(memberSessionID)).toBe(false);
    const afterCleanup = JSON.parse(await fs.readFile(path.join(h2.dataDir, "delegation-cleanups.json"), "utf8"));
    expect(afterCleanup.items).toHaveLength(0);
    expect(afterCleanup.pending ?? []).toHaveLength(0);
  });

  it("W77 keeps the reserved staging directory after a failed skill swap and lists the repair", async () => {
    const h = await createHarness();
    harness = h;
    const oldSkill = { id: "alt", name: "Alt", description: "d", content: "Alter Inhalt" };
    const agent = await saveAgent(h, makeAgent({ name: "SwapKeep", customSkills: [oldSkill], memory: "Alt" }));
    const skillTarget = path.join(h.dataDir, "skills", agent.id);
    let activationFailed = false;
    let restoreFailed = false;
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (!activationFailed && String(from).includes("/skills/.stage-") && String(to) === skillTarget) {
          activationFailed = true;
          throw new Error("Aktivierung kaputt");
        }
        if (!restoreFailed && String(from).includes("/skills/.backup-") && String(to) === skillTarget) {
          restoreFailed = true;
          throw new Error("Rücknahme kaputt");
        }
        return original(from, to);
      },
      async () => {
        await expect(
          saveExisting(h, agent.id, makeAgent({ name: "SwapKeep", customSkills: [{ ...oldSkill, content: "Neu" }], memory: "Alt" })),
        ).rejects.toThrow(/Sicherung|Rücknahme/);
      },
    );
    expect(activationFailed).toBe(true);
    expect(restoreFailed).toBe(true);
    const repairs = JSON.parse(await fs.readFile(path.join(h.dataDir, "skill-repairs.json"), "utf8")).items;
    const repair = repairs.find((item: any) => item.agentId === agent.id);
    expect(repair).toBeTruthy();
    expect(repair.stageDir).toBeTruthy();
    expect(await fs.readFile(path.join(repair.stageDir, "alt", "SKILL.md"), "utf8")).toContain("Neu");
    expect(await fs.readFile(path.join(repair.backupDir, "alt", "SKILL.md"), "utf8")).toContain("Alter Inhalt");
    const listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((item) => item.kind === "skill" && item.agentId === agent.id)).toBe(true);
  });

  it("W78 adopts a legacy replacement automation using the current agent routine", async () => {
    const h1 = await createHarness();
    harness = h1;
    const agent = await saveAgent(h1, makeAgent({ name: "LegacyDel", routine: makeRoutine(true, "0 9 * * *", "Alt") }));
    const oldAutomation = String(agent.routine?.automationId);
    const oldSession = String(agent.sessionID);
    const diskAgents = await fs.readFile(path.join(h1.dataDir, "agents.json"), "utf8");
    await h1.cleanup();
    harness = undefined;
    const newSession = "session-replacement";
    const txId = "tx-legacy-del";
    const intent = {
      version: 2,
      txId,
      kind: "agent",
      id: agent.id,
      createdAt: 1,
      phase: "preparing",
      entries: [],
      deletedSessions: [oldSession],
      replacementAutomationId: "aut-replacement",
      replacementSnapshot: { sessionID: newSession, sessionDirectory: "/tmp/work", previousSessions: [oldSession] },
    };
    const h2 = await createHarness({
      files: { "agents.json": diskAgents, [`deletion-intents/${txId}.json`]: JSON.stringify(intent) },
      automations: [
        {
          id: "aut-replacement",
          name: "Agent-Routine: LegacyDel",
          status: "active",
          trigger: { type: "cron", cron: "0 9 * * *" },
          action: { type: "prompt", prompt: "Alt", to: { session: newSession } },
        },
      ],
      sessions: [{ id: newSession, agent: agent.id, title: "Neu", metadata: {}, location: { directory: "/tmp/work" } }],
      reservedAutomationIDs: [oldAutomation],
      reservedSessionIDs: [newSession],
    });
    harness = h2;
    const view = (await h2.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(view.routine?.automationId).toBe("aut-replacement");
    expect(view.sessionID).toBe(newSession);
    expect(view.previousSessions).not.toContain(oldSession);
    expect(await readDirNames(path.join(h2.dataDir, "deletion-intents"))).toHaveLength(0);
  });

  it("W79 serializes memory tool writes and agent deletion under the same memory lock", async () => {
    const h = await createHarness();
    harness = h;
    const agent = await saveAgent(h, makeAgent({ name: "RaceMem", memory: "Alt" }));
    const memoryTempPrefix = path.join(h.dataDir, "memory", `${agent.id}.md.tmp-`);
    let enteredResolve: () => void = () => undefined;
    const entered = new Promise<void>((resolve) => (enteredResolve = resolve));
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => (release = resolve));
    let paused = false;
    let removeSettled = false;
    let toolResult: any;
    let removeResult: any;
    await withFsPatch(
      "writeFile",
      (original) => async (file, ...args) => {
        if (!paused && String(file).startsWith(memoryTempPrefix)) {
          paused = true;
          enteredResolve();
          await gate;
        }
        return original(file, ...args);
      },
      async () => {
        const toolPromise = h.tool("memory", { action: "append", text: "ToolNotiz" }, { agent: agent.id });
        await entered;
        const removePromise = h.rpc("remove", { id: agent.id }).then((value: any) => {
          removeSettled = true;
          return value;
        });
        await new Promise((resolve) => setImmediate(resolve));
        expect(removeSettled).toBe(false);
        release();
        [toolResult, removeResult] = await Promise.all([toolPromise, removePromise]);
      },
    );
    expect(removeSettled).toBe(true);
    expect(toolResult.content).toContain("angehängt");
    expect(removeResult).toEqual({});
    await expect(fs.access(path.join(h.dataDir, "memory", `${agent.id}.md`))).rejects.toThrow();
    expect(((await h.rpc("list")) as unknown as ListResult).agents.some((item) => item.id === agent.id)).toBe(false);
  });

  it("W80 keeps a corrupt team snapshot journal visible without applying it", async () => {
    const lead = {
      ...makeAgent({ name: "Lead" }),
      id: "bot-lead-w80",
      created: 1,
      updated: 1,
      sessionID: null,
      sessionDirectory: null,
      previousSessions: [],
      routine: null,
    };
    const txId = "tx-corrupt-team-snapshot";
    const intent = {
      version: 2,
      txId,
      kind: "agent",
      id: lead.id,
      createdAt: 1,
      phase: "preparing",
      entries: [],
      deletedSessions: [],
      teamSnapshots: [{ id: "team-bad", memberIDs: "not-an-array", leadID: "missing" }],
    };
    const originalJournalText = JSON.stringify(intent, null, 2);
    const h = await createHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [lead] }),
        "teams.json": JSON.stringify({ version: 1, teams: [] }),
        [`deletion-intents/${txId}.json`]: originalJournalText,
      },
    });
    harness = h;
    const listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.teams).toHaveLength(0);
    expect(listed.repairs?.some((item) => item.kind === "deletion" && /ungültig/i.test(item.label))).toBe(true);
    expect(await readDirNames(path.join(h.dataDir, "deletion-intents"))).toEqual([`${txId}.json`]);
    expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${txId}.json`), "utf8")).toBe(originalJournalText);
  });
});

describe("K30/K31/K40 targeted journal and persist regressions", () => {
  it("K30 does not delete an automation when its own journal step cannot be persisted", async () => {
    const h = await createHarness();
    harness = h;
    const agent = await saveAgent(h, makeAgent({ name: "AutoJournal", routine: makeRoutine(true), memory: "Bleibt" }));
    const automation = String(agent.routine?.automationId);
    let armed = true;
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (armed && String(to).includes("/deletion-intents/") && String(to).endsWith(".json")) {
          const text = await fs.readFile(String(from), "utf8").catch(() => "");
          try {
            const parsed = JSON.parse(text);
            if (
              Array.isArray(parsed.automationDeletes) &&
              parsed.automationDeletes.some((step: any) => step.state === "planned")
            ) {
              armed = false;
              throw new Error("Automationsschritt nicht schreibbar");
            }
          } catch (error) {
            if (error instanceof Error && error.message === "Automationsschritt nicht schreibbar") throw error;
          }
        }
        return original(from, to);
      },
      async () => {
        await expect(h.rpc("remove", { id: agent.id })).rejects.toThrow(/Löschjournal/);
      },
    );
    expect(armed).toBe(false);
    expect(h.automations.has(automation)).toBe(true);
    // K82/K86: after the failed deletion removed the agent session, the journal stays open
    // with the remaining active routine and a fresh remove is blocked.
    await expect(h.rpc("remove", { id: agent.id })).rejects.toThrow(/Lösch-Reparaturfall|Pausenzustand/);
    expect(h.automations.has(automation)).toBe(true);
  });

  it("K31 recovers the team definition after team persist succeeds, agent persist fails and team rollback fails", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead", memory: "LeadMem" }));
    const team = await saveTeam(h, "PersistOrder", [lead.id], lead.id);
    const chat = await teamSession(h, team.id);
    await h.rpc("setTeamBoard", { id: team.id, board: "BoardInhalt", base: "" });
    let teamWrites = 0;
    let agentFailed = false;
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (String(to).endsWith("/teams.json")) {
          teamWrites += 1;
          if (teamWrites === 2) throw new Error("Team-Rollback kaputt");
        }
        if (!agentFailed && String(to).endsWith("/agents.json")) {
          agentFailed = true;
          throw new Error("Agent-Persist kaputt");
        }
        return original(from, to);
      },
      async () => {
        await expect(h.rpc("remove", { id: lead.id })).rejects.toThrow(/nicht gelöscht|Offener Lösch-Reparaturfall/);
      },
    );
    expect(agentFailed).toBe(true);
    expect(teamWrites).toBeGreaterThanOrEqual(2);
    const diskTeamsAfterFail = await fs.readFile(path.join(h.dataDir, "teams.json"), "utf8");
    const diskAgentsAfterFail = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
    const boardContent = await fs.readFile(path.join(h.dataDir, "teams", team.id, "BOARD.md"), "utf8");
    const memoryContent = await fs.readFile(path.join(h.dataDir, "memory", `${lead.id}.md`), "utf8");
    const intents = await readDirNames(path.join(h.dataDir, "deletion-intents"));
    expect(intents).toHaveLength(1);
    const intentText = await fs.readFile(path.join(h.dataDir, "deletion-intents", intents[0]), "utf8");
    const sessions = sessionSnapshots(h);
    await h.cleanup();
    harness = undefined;
    const h2 = await createHarness({
      files: {
        "agents.json": diskAgentsAfterFail,
        "teams.json": diskTeamsAfterFail,
        [`memory/${lead.id}.md`]: memoryContent,
        [`teams/${team.id}/BOARD.md`]: boardContent,
        [`deletion-intents/${intents[0]}`]: intentText,
      },
      sessions,
    });
    harness = h2;
    const listed = (await h2.rpc("list")) as unknown as ListResult;
    const restored = listed.teams.find((item) => item.id === team.id);
    expect(restored?.name).toBe("PersistOrder");
    expect(restored?.sessionID).toBeNull();
    expect(listed.agents.some((item) => item.id === lead.id)).toBe(true);
    expect(await readDirNames(path.join(h2.dataDir, "deletion-intents"))).toHaveLength(0);
    const board = (await h2.rpc("getTeamBoard", { id: team.id })) as { board: string };
    expect(board.board).toContain("BoardInhalt");
    expect(chat).toBeTruthy();
  });

  it("K40 retries a failed agent session-reference persistence instead of skipping it", async () => {
    const h = await createHarness();
    harness = h;
    const agent = await saveAgent(h, makeAgent({ name: "RecordPersist", memory: "Mem" }));
    const sessionID = ((await h.rpc("ensureSession", { id: agent.id })) as { sessionID: string }).sessionID;
    const diskAgents = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
    const txId = "tx-record-persist-fail";
    const intent = {
      version: 2,
      txId,
      kind: "agent",
      id: agent.id,
      createdAt: 1,
      phase: "preparing",
      entries: [],
      deletedSessions: [sessionID],
      replacementAutomationId: null,
      replacementSnapshot: null,
    };
    let failedOnce = false;
    let h2: Harness | undefined;
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (!failedOnce && String(to).endsWith("/agents.json")) {
          failedOnce = true;
          throw new Error("agents.json Recovery kaputt");
        }
        return original(from, to);
      },
      async () => {
        h2 = await createHarness({
          files: { "agents.json": diskAgents, [`memory/${agent.id}.md`]: "Mem", [`deletion-intents/${txId}.json`]: JSON.stringify(intent) },
          sessions: [{ id: sessionID, agent: agent.id, title: "Alt", metadata: {}, location: { directory: "/tmp" } }],
        });
      },
    );
    harness = h2!;
    expect(failedOnce).toBe(true);
    expect(await readDirNames(path.join(h2!.dataDir, "deletion-intents"))).toEqual([`${txId}.json`]);
    const diskAfterFail = await fs.readFile(path.join(h2!.dataDir, "agents.json"), "utf8");
    const intentAfterFail = await fs.readFile(path.join(h2!.dataDir, "deletion-intents", `${txId}.json`), "utf8");
    await h2!.cleanup();
    harness = undefined;
    const h3 = await createHarness({
      files: {
        "agents.json": diskAfterFail,
        [`memory/${agent.id}.md`]: "Mem",
        [`deletion-intents/${txId}.json`]: intentAfterFail,
      },
    });
    harness = h3;
    const view = (await h3.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(view.sessionID).toBeNull();
    expect(await readDirNames(path.join(h3.dataDir, "deletion-intents"))).toHaveLength(0);
  });
});
