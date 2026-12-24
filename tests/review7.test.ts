import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { AgentInput, AgentView, ListResult, TeamView } from "../src/types.js";
import { createHarness, type Harness } from "./harness.js";
import { keepSingleRoutine } from "./single-routine.js";

// The code for the single routine from before the list; see src/single-routine.ts.
keepSingleRoutine([
  "does not recreate the restored old automation on repeated restarts after a failed recovery persist",
  "restores staged files and automation when agents.json persistence fails during removal",
  "restores team instructions and lead handoff when automation deletion fails during agent removal",
  "uses the actually recreated session when the old session was archived during compensation",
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
    customPermissions: {
      read: "allow",
      edit: "ask",
      shell: "ask",
      web: "allow",
      subagent: "ask",
      skill: "allow",
    },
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

async function teamSession(h: Harness, teamID: string): Promise<string> {
  return ((await h.rpc("teamSession", { id: teamID })) as { sessionID: string }).sessionID;
}

type MutableFs = {
  rename: (...args: any[]) => Promise<any>;
  rm: (...args: any[]) => Promise<any>;
  readFile: (...args: any[]) => Promise<any>;
  writeFile: (...args: any[]) => Promise<any>;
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

async function readJournalFiles(h: Harness): Promise<Record<string, string>> {
  const dir = path.join(h.dataDir, "routine-journals");
  let entries: string[] = [];
  try {
    entries = await fs.readdir(dir);
  } catch {
    return {};
  }
  const files: Record<string, string> = {};
  for (const entry of entries.filter((item) => item.endsWith(".json"))) {
    files[`routine-journals/${entry}`] = await fs.readFile(path.join(dir, entry), "utf8");
  }
  return files;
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

describe("K17 routine recovery certainty", () => {
  it("keeps the journal open when two automations match the same full signature", async () => {
    const h1 = await createHarness();
    harness = h1;
    const agent = await saveAgent(h1, makeAgent({ name: "Amb" }));
    const sessionID = ((await h1.rpc("ensureSession", { id: agent.id })) as { sessionID: string }).sessionID;
    const diskAgents = await fs.readFile(path.join(h1.dataDir, "agents.json"), "utf8");
    const record = JSON.parse(diskAgents).agents[0];
    const oldSnap = sessionSnapshot(record);
    const newRoutine = { enabled: true, trigger: { type: "cron", cron: "0 9 * * *" }, prompt: "Neu", automationId: null };
    const journal = {
      version: 3,
      txId: "amb-1",
      agentId: agent.id,
      createdAt: 1,
      oldRecord: { ...oldSnap, routine: null, name: "Amb" },
      newRecord: { ...oldSnap, routine: newRoutine, name: "Amb" },
      oldAutomationId: null,
      newAutomationId: null,
      createdRecord: null,
      recoveredOldAutomationId: null,
      baselineAutomationIDs: [],
      automationCreateMarker: "aut-create-k17-amb",
    };
    const automations = ["aut-x1", "aut-x2"].map((id) => ({
      id,
      name: "Agent-Routine: Amb",
      status: "active",
      trigger: { type: "cron", cron: "0 9 * * *" },
      action: { type: "prompt", prompt: "Neu", to: { session: sessionID } },
      state: { agentSidebarCreateId: "aut-create-k17-amb" },
    }));
    const sessions = snapshotSessions(h1);
    await h1.cleanup();
    harness = undefined;

    const h2 = await createHarness({
      files: { "agents.json": diskAgents, "routine-journals/amb-1.json": JSON.stringify(journal) },
      automations,
      sessions,
    });
    harness = h2;
    const listed = (await h2.rpc("list")) as unknown as ListResult;
    expect(listed.agents[0].repairTxId).toBe("amb-1");
    expect(Object.keys(await readJournalFiles(h2))).toContain("routine-journals/amb-1.json");
    expect(h2.automations.size).toBe(2);
    expect(listed.agents[0].routine).toBeNull();
  });

  it("adopts the unique full match and leaves a different-trigger automation untouched", async () => {
    const h1 = await createHarness();
    harness = h1;
    const agent = await saveAgent(h1, makeAgent({ name: "Uniq" }));
    const sessionID = ((await h1.rpc("ensureSession", { id: agent.id })) as { sessionID: string }).sessionID;
    const diskAgents = await fs.readFile(path.join(h1.dataDir, "agents.json"), "utf8");
    const record = JSON.parse(diskAgents).agents[0];
    const snap = sessionSnapshot(record);
    const journal = {
      version: 3,
      txId: "uniq-1",
      agentId: agent.id,
      createdAt: 1,
      oldRecord: { ...snap, routine: null, name: "Uniq" },
      newRecord: {
        ...snap,
        routine: { enabled: true, trigger: { type: "cron", cron: "0 9 * * *" }, prompt: "Neu", automationId: null },
        name: "Uniq",
      },
      oldAutomationId: null,
      newAutomationId: null,
      createdRecord: null,
      recoveredOldAutomationId: null,
      baselineAutomationIDs: [],
      automationCreateMarker: "aut-create-k17-unique",
    };
    const automations = [
      {
        id: "aut-daily",
        name: "Agent-Routine: Uniq",
        status: "active",
        trigger: { type: "cron", cron: "0 9 * * *" },
        action: { type: "prompt", prompt: "Neu", to: { session: sessionID } },
        state: { agentSidebarCreateId: "aut-create-k17-unique" },
      },
      {
        id: "aut-hourly",
        name: "Agent-Routine: Uniq",
        status: "active",
        trigger: { type: "cron", cron: "0 * * * *" },
        action: { type: "prompt", prompt: "Neu", to: { session: sessionID } },
        state: { agentSidebarCreateId: "aut-create-k17-other" },
      },
    ];
    const sessions = snapshotSessions(h1);
    await h1.cleanup();
    harness = undefined;

    const h2 = await createHarness({
      files: { "agents.json": diskAgents, "routine-journals/uniq-1.json": JSON.stringify(journal) },
      automations,
      sessions,
    });
    harness = h2;
    const view = (await h2.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(view.routine?.automationId).toBe("aut-daily");
    expect(h2.automations.has("aut-daily")).toBe(true);
    expect(h2.automations.has("aut-hourly")).toBe(true);
    expect(Object.keys(await readJournalFiles(h2))).toHaveLength(0);
  });

  it("does not recreate the restored old automation on repeated restarts after a failed recovery persist", async () => {
    const h1 = await createHarness();
    harness = h1;
    const agent = await saveAgent(h1, makeAgent({ name: "Restore", routine: makeRoutine(true, "0 9 * * *", "Alt") }));
    const oldAutomation = String(agent.routine?.automationId);
    const diskAgents = await fs.readFile(path.join(h1.dataDir, "agents.json"), "utf8");
    const record = JSON.parse(diskAgents).agents[0];
    const snap = sessionSnapshot(record);
    const oldRecord = { ...snap, routine: record.routine, name: "Restore" };
    const newRoutine = { enabled: true, trigger: { type: "cron", cron: "0 15 * * *" }, prompt: "Neu", automationId: null };
    const journal = {
      version: 3,
      txId: "restore-1",
      agentId: agent.id,
      createdAt: 1,
      oldRecord,
      newRecord: { ...snap, routine: newRoutine, name: "Restore" },
      oldAutomationId: oldAutomation,
      newAutomationId: null,
      createdRecord: null,
      recoveredOldAutomationId: null,
    };
    const sessions = snapshotSessions(h1);
    await h1.cleanup();
    harness = undefined;

    let h2: Harness | undefined;
    // First restart: the final persist fails, but the recreated old automation is journaled.
    let failedPersist = false;
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (!failedPersist && String(to).endsWith("/agents.json")) {
          failedPersist = true;
          throw new Error("agents.json Schreiben kaputt");
        }
        return original(from, to);
      },
      async () => {
        h2 = await createHarness({
          files: { "agents.json": diskAgents, "routine-journals/restore-1.json": JSON.stringify(journal) },
          automations: [],
          sessions,
          reservedAutomationIDs: [oldAutomation],
          reservedSessionIDs: [String(agent.sessionID)],
        });
      },
    );
    harness = h2;
    expect(h2!.automations.size).toBe(1);
    const restoredAutoId = Array.from(h2!.automations.keys())[0];
    const journal2 = JSON.parse(Object.values(await readJournalFiles(h2!))[0]);
    expect(journal2.recoveredOldAutomationId).toBe(restoredAutoId);
    expect(h2!.createdAutomations).toHaveLength(1);

    const sessions2 = snapshotSessions(h2!);
    const automations2 = snapshotAutomations(h2!);
    const journals2 = await readJournalFiles(h2!);
    await h2!.cleanup();
    harness = undefined;

    const h3 = await createHarness({
      files: { "agents.json": diskAgents, ...journals2 },
      automations: automations2,
      sessions: sessions2,
      reservedAutomationIDs: [oldAutomation],
      reservedSessionIDs: [String(agent.sessionID)],
    });
    harness = h3;
    expect(h3.automations.size).toBe(1);
    expect(h3.createdAutomations).toHaveLength(0);
    const view = (await h3.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(view.routine?.automationId).toBe(restoredAutoId);
    expect(Object.keys(await readJournalFiles(h3))).toHaveLength(0);
    expect(h3.automations.get(restoredAutoId)?.action?.to?.session).toBe(view.sessionID);

    const disk3 = await fs.readFile(path.join(h3.dataDir, "agents.json"), "utf8");
    const sessions3 = snapshotSessions(h3);
    const automations3 = snapshotAutomations(h3);
    await h3.cleanup();
    harness = undefined;
    const h4 = await createHarness({
      files: { "agents.json": disk3 },
      automations: automations3,
      sessions: sessions3,
      reservedAutomationIDs: [oldAutomation],
      reservedSessionIDs: [String(agent.sessionID)],
    });
    harness = h4;
    expect(h4.automations.size).toBe(1);
    expect(h4.createdAutomations).toHaveLength(0);
    const view4 = (await h4.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(view4.routine?.automationId).toBe(restoredAutoId);
    expect(h4.automations.get(restoredAutoId)?.action?.to?.session).toBe(view4.sessionID);
  });
});

describe("K18 restored routine session consistency", () => {
  it("uses the actually recreated session when the old session was archived during compensation", async () => {
    const h = await createHarness();
    harness = h;
    const agent = await saveAgent(h, makeAgent({ name: "K18", routine: makeRoutine(true, "0 9 * * *", "Alt") }));
    const oldSession = String(agent.sessionID);
    const oldAutomation = String(agent.routine?.automationId);
    await h.ctx.session.update({ sessionID: oldSession, archived: true });
    let failedPersist = false;
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (!failedPersist && String(to).endsWith("/agents.json")) {
          failedPersist = true;
          throw new Error("agents.json Schreiben kaputt");
        }
        return original(from, to);
      },
      async () => {
        await expect(
          saveExisting(h, agent.id, makeAgent({ name: "K18", routine: makeRoutine(true, "5 9 * * *", "Neu") })),
        ).rejects.toThrow(/Bisherige Routine wurde wiederhergestellt/);
      },
    );
    const after = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(after.sessionID).toBeTruthy();
    expect(after.sessionID).not.toBe(oldSession);
    expect(after.routine?.enabled).toBe(true);
    const newAutomation = String(after.routine?.automationId);
    expect(newAutomation).not.toBe(oldAutomation);
    expect(h.automations.get(newAutomation)?.action?.to?.session).toBe(after.sessionID);
    expect(h.automations.size).toBe(1);
    const beforeEnsure = h.createdSessions.length;
    const ensured = (await h.rpc("ensureSession", { id: agent.id })) as { sessionID: string };
    expect(ensured.sessionID).toBe(after.sessionID);
    expect(h.createdSessions.length).toBe(beforeEnsure);
    const beforeResave = h.createdAutomations.length;
    const resaved = await saveExisting(h, agent.id, makeAgent({ name: "K18", routine: makeRoutine(true, "0 9 * * *", "Alt") }));
    expect(resaved.routine?.automationId).toBe(newAutomation);
    expect(h.createdAutomations.length).toBe(beforeResave);
    expect(h.automations.size).toBe(1);

    const disk = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
    const sessions = snapshotSessions(h);
    const automations = snapshotAutomations(h);
    await h.cleanup();
    harness = undefined;
    const h2 = await createHarness({ files: { "agents.json": disk }, automations, sessions });
    harness = h2;
    const reloaded = (await h2.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(reloaded.sessionID).toBe(after.sessionID);
    expect(reloaded.routine?.automationId).toBe(newAutomation);
    expect(h2.automations.get(newAutomation)?.action?.to?.session).toBe(reloaded.sessionID);
  });
});

describe("K19 delegation cleanup and permissions", () => {
  it("revokes team access after failed cleanup, keeps pending cleanup retryable and lets stopTeam finish it", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const member = await saveAgent(h, makeAgent({ name: "Member" }));
    const team = await saveTeam(h, "Alpha", [lead.id, member.id], lead.id);
    const leadSession = await teamSession(h, team.id);
    let memberSessionID = "";
    h.setPromptHandler(async (session) => {
      if (session.agent === member.id) h.addAssistantMessage(session, "Teilergebnis");
    });
    h.setWaitHandler(async (session) => {
      if (session.agent !== member.id) return;
      memberSessionID = session.id;
      h.failNextSessionRemove(session.id, new Error("Cleanup 1 kaputt"));
      h.failNextSessionRemove(session.id, new Error("Cleanup 2 kaputt"));
    });
    const result = await h.tool(
      "team_delegate",
      { member: "Member", task: "Aufgabe" },
      { sessionID: leadSession, agent: lead.id, messageID: "msg-k19" },
    );
    expect(memberSessionID).toBeTruthy();
    expect(result.content).toMatch(/nicht gelöscht/);
    expect(h.sessions.has(memberSessionID)).toBe(true);
    expect(h.removedSessions).not.toContain(memberSessionID);

    // Even though the temporary session still exists, team tool permissions are gone.
    const boardAttempt = await h.tool(
      "team_board",
      { action: "append", text: "Unauthorisierter Zugriff" },
      { sessionID: memberSessionID, agent: member.id },
    );
    expect(boardAttempt.content).toMatch(/nur innerhalb eines Team-Laufs/);
    const messageAttempt = await h.tool(
      "team_message",
      { message: "Unauthorisierte Nachricht" },
      { sessionID: memberSessionID, agent: member.id },
    );
    expect(messageAttempt.content).toMatch(/nur innerhalb eines Team-Laufs/);
    const board = (await h.rpc("getTeamBoard", { id: team.id })) as { board: string };
    expect(board.board).not.toContain("Unauthorisierter Zugriff");

    const cleanupFile = path.join(h.dataDir, "delegation-cleanups.json");
    const pending = JSON.parse(await fs.readFile(cleanupFile, "utf8"));
    expect(pending.items.map((item: any) => item.sessionID)).toContain(memberSessionID);

    await expect(h.rpc("stopTeam", { id: team.id })).resolves.toEqual({});
    expect(h.sessions.has(memberSessionID)).toBe(false);
    const cleaned = JSON.parse(await fs.readFile(cleanupFile, "utf8"));
    expect(cleaned.items).toHaveLength(0);
  });

  it("retries persisted pending delegation cleanups after restart", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const member = await saveAgent(h, makeAgent({ name: "Member" }));
    const team = await saveTeam(h, "Beta", [lead.id, member.id], lead.id);
    const staleSession = "session-old-pending";
    const cleanupFile = {
      version: 1,
      items: [{ sessionID: staleSession, teamId: team.id, memberId: member.id, createdAt: 1 }],
    };
    const diskTeams = await fs.readFile(path.join(h.dataDir, "teams.json"), "utf8");
    const diskAgents = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
    await h.cleanup();
    harness = undefined;
    const h2 = await createHarness({
      files: { "agents.json": diskAgents, "teams.json": diskTeams, "delegation-cleanups.json": JSON.stringify(cleanupFile) },
      sessions: [
        {
          id: staleSession,
          agent: member.id,
          title: "Pending",
          location: { directory: "/tmp" },
          metadata: { agentSidebarDelegation: true, agentSidebarTeamId: team.id },
        },
      ],
    });
    harness = h2;
    expect(h2.sessions.has(staleSession)).toBe(false);
    const cleaned = JSON.parse(await fs.readFile(path.join(h2.dataDir, "delegation-cleanups.json"), "utf8"));
    expect(cleaned.items).toHaveLength(0);
  });

  it("does not delete foreign or mislabeled sessions from persisted cleanup entries (K24)", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const member = await saveAgent(h, makeAgent({ name: "Member" }));
    const team = await saveTeam(h, "Gamma", [lead.id, member.id], lead.id);
    const foreignSession = "session-foreign";
    const cleanupFile = {
      version: 1,
      items: [{ sessionID: foreignSession, teamId: team.id, memberId: member.id, createdAt: 1 }],
    };
    const diskTeams = await fs.readFile(path.join(h.dataDir, "teams.json"), "utf8");
    const diskAgents = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
    await h.cleanup();
    harness = undefined;
    const h2 = await createHarness({
      files: { "agents.json": diskAgents, "teams.json": diskTeams, "delegation-cleanups.json": JSON.stringify(cleanupFile) },
      sessions: [
        { id: foreignSession, agent: member.id, title: "Regulär", location: { directory: "/tmp" }, metadata: {} },
      ],
    });
    harness = h2;
    expect(h2.sessions.has(foreignSession)).toBe(true);
    const pending = JSON.parse(await fs.readFile(path.join(h2.dataDir, "delegation-cleanups.json"), "utf8"));
    expect(pending.items).toHaveLength(1);
    const listed = (await h2.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((item) => item.kind === "delegation")).toBe(true);
    await expect(h2.rpc("stopTeam", { id: team.id })).rejects.toThrow(/nicht als temporäre Delegationssession bestätigt/);
    expect(h2.sessions.has(foreignSession)).toBe(true);
    expect(h2.interruptedSessions).not.toContain(foreignSession);
    expect(h2.removedSessions).not.toContain(foreignSession);
  });
});

describe("K20 deletion safety", () => {
  it("preserves agent record, memory, skills and automation when session cleanup fails", async () => {
    const h = await createHarness();
    harness = h;
    const skill = { id: "mein-skill", name: "Mein Skill", description: "d", content: "Wichtiger Inhalt" };
    const agent = await saveAgent(
      h,
      makeAgent({ name: "Safe", memory: "Wichtig", customSkills: [skill], routine: makeRoutine(true) }),
    );
    const sessionID = ((await h.rpc("ensureSession", { id: agent.id })) as { sessionID: string }).sessionID;
    const memoryPath = path.join(h.dataDir, "memory", `${agent.id}.md`);
    const skillPath = path.join(h.dataDir, "skills", agent.id, "mein-skill", "SKILL.md");
    h.failNextSessionRemove(sessionID, new Error("Session-Löschung kaputt"));
    await expect(h.rpc("remove", { id: agent.id })).rejects.toThrow(/nicht vollständig gelöscht/);
    const listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.agents.some((item) => item.id === agent.id)).toBe(true);
    const after = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(after.memory).toBe("Wichtig");
    expect(await fs.readFile(memoryPath, "utf8")).toBe("Wichtig");
    expect(await fs.readFile(skillPath, "utf8")).toContain("Wichtiger Inhalt");
    const activeAfterFailure = Array.from(h.automations.values()).filter((item) => item.status === "active");
    expect(activeAfterFailure).toHaveLength(1);
    expect(activeAfterFailure[0]?.action?.to?.session).toBe(sessionID);
    await expect(h.rpc("remove", { id: agent.id })).resolves.toEqual({});
    expect(h.automations.size).toBe(0);
    await expect(fs.access(memoryPath)).rejects.toThrow();
    await expect(fs.access(skillPath)).rejects.toThrow();
  });

  it("restores staged files and automation when agents.json persistence fails during removal", async () => {
    const h = await createHarness();
    harness = h;
    const skill = { id: "persist-skill", name: "Persist", description: "d", content: "Bleibt erhalten" };
    const agent = await saveAgent(
      h,
      makeAgent({ name: "Persist", memory: "Bleibt", customSkills: [skill], routine: makeRoutine(true) }),
    );
    const automation = String(agent.routine?.automationId);
    await h.rpc("ensureSession", { id: agent.id });
    const memoryPath = path.join(h.dataDir, "memory", `${agent.id}.md`);
    const skillPath = path.join(h.dataDir, "skills", agent.id, "persist-skill", "SKILL.md");
    let failed = false;
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (!failed && String(to).endsWith("/agents.json")) {
          failed = true;
          throw new Error("agents.json Schreiben kaputt");
        }
        return original(from, to);
      },
      async () => {
        await expect(h.rpc("remove", { id: agent.id })).rejects.toThrow(/Agent konnte nicht gelöscht werden/);
      },
    );
    expect(failed).toBe(true);
    const after = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(after.memory).toBe("Bleibt");
    expect(await fs.readFile(memoryPath, "utf8")).toBe("Bleibt");
    expect(await fs.readFile(skillPath, "utf8")).toContain("Bleibt erhalten");
    expect(after.routine?.enabled).toBe(true);
    const restoredAutomation = String(after.routine?.automationId);
    expect(restoredAutomation).toBeTruthy();
    expect(h.automations.has(restoredAutomation)).toBe(true);
    expect(h.automations.get(restoredAutomation)?.status).toBe("active");
    expect(h.automations.get(restoredAutomation)?.action?.to?.session).toBe(after.sessionID);
    expect(h.automations.get(automation)?.status).not.toBe("active");
    await expect(h.rpc("remove", { id: agent.id })).resolves.toEqual({});
    expect(h.automations.size).toBe(0);
  });

  it("preserves team board and messages when team session cleanup or teams.json persistence fails", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const team = await saveTeam(h, "Alpha", [lead.id], lead.id);
    const sessionID = await teamSession(h, team.id);
    const boardPath = path.join(h.dataDir, "teams", team.id, "BOARD.md");
    const messagesPath = path.join(h.dataDir, "teams", team.id, "MESSAGES.md");
    await h.rpc("setTeamBoard", { id: team.id, board: "Wichtiges Board", base: "" });
    await fs.writeFile(messagesPath, "Wichtige Nachricht\n", "utf8");

    h.failNextSessionRemove(sessionID, new Error("Teamchat kaputt"));
    await expect(h.rpc("removeTeam", { id: team.id })).rejects.toThrow(/Team konnte nicht vollständig gelöscht/);
    expect(await fs.readFile(boardPath, "utf8")).toContain("Wichtiges Board");
    expect(await fs.readFile(messagesPath, "utf8")).toContain("Wichtige Nachricht");
    expect(((await h.rpc("list")) as unknown as ListResult).teams.some((item) => item.id === team.id)).toBe(true);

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
    expect(await fs.readFile(boardPath, "utf8")).toContain("Wichtiges Board");
    expect(await fs.readFile(messagesPath, "utf8")).toContain("Wichtige Nachricht");
    const listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.teams.find((item) => item.id === team.id)?.name).toBe("Alpha");

    const diskTeams = await fs.readFile(path.join(h.dataDir, "teams.json"), "utf8");
    const diskAgents = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
    const savedBoard = await fs.readFile(boardPath, "utf8");
    const savedMessages = await fs.readFile(messagesPath, "utf8");
    await h.cleanup();
    harness = undefined;
    const h2 = await createHarness({
      files: {
        "agents.json": diskAgents,
        "teams.json": diskTeams,
        [`teams/${team.id}/BOARD.md`]: savedBoard,
        [`teams/${team.id}/MESSAGES.md`]: savedMessages,
      },
    });
    harness = h2;
    expect(((await h2.rpc("list")) as unknown as ListResult).teams.some((item) => item.id === team.id)).toBe(true);
    const restartedBoard = (await h2.rpc("getTeamBoard", { id: team.id })) as { board: string; messages: string };
    expect(restartedBoard.board).toContain("Wichtiges Board");
    expect(restartedBoard.messages).toContain("Wichtige Nachricht");
    await expect(h2.rpc("removeTeam", { id: team.id })).resolves.toEqual({});
  });

  it("restores team instructions and lead handoff when automation deletion fails during agent removal", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead", routine: makeRoutine(true) }));
    const member = await saveAgent(h, makeAgent({ name: "Member" }));
    const team = await saveTeam(h, "Gamma", [lead.id, member.id], lead.id);
    const sessionID = await teamSession(h, team.id);
    const originalInstructions = h.instructions.get(`${sessionID}:agents-sidebar-team`);
    expect(originalInstructions).toContain("Team-Lead (Lead)");
    h.failNextAutomationDelete(new Error("Automation kaputt"));
    await expect(h.rpc("remove", { id: lead.id })).rejects.toThrow(/nicht vollständig gelöscht/);
    expect(h.sessions.get(sessionID)?.agent).toBe(lead.id);
    expect(h.instructions.get(`${sessionID}:agents-sidebar-team`)).toContain("Team-Lead (Lead)");
    const listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.agents.some((item) => item.id === lead.id)).toBe(true);
    expect(listed.teams.find((item) => item.id === team.id)?.leadID).toBe(lead.id);
    expect(h.automations.has(String(lead.routine?.automationId))).toBe(true);
    // K82/K86: the failed deletion removed the lead session; the open repair journal blocks
    // a fresh remove instead of losing the remaining active routine.
    await expect(h.rpc("remove", { id: lead.id })).rejects.toThrow(/Lösch-Reparaturfall|Pausenzustand/);
    const after = (await h.rpc("list")) as unknown as ListResult;
    expect(after.agents.some((item) => item.id === lead.id)).toBe(true);
    expect(after.teams.find((item) => item.id === team.id)?.leadID).toBe(lead.id);
    expect(h.sessions.get(sessionID)?.agent).toBe(lead.id);
    expect(h.automations.has(String(lead.routine?.automationId))).toBe(true);
  });
});

describe("W48 legacy routine journal migration", () => {
  it("migrates a legacy journal, rolls forward to the existing automation and removes the legacy file", async () => {
    const h1 = await createHarness();
    harness = h1;
    const agent = await saveAgent(h1, makeAgent({ name: "Legacy" }));
    const sessionID = ((await h1.rpc("ensureSession", { id: agent.id })) as { sessionID: string }).sessionID;
    const diskAgents = await fs.readFile(path.join(h1.dataDir, "agents.json"), "utf8");
    const newRoutine = makeRoutine(true, "0 9 * * *", "Legacy Prompt");
    const legacy = {
      version: 1,
      agentId: agent.id,
      oldRoutine: null,
      newRoutine: { ...newRoutine, automationId: "aut-legacy" },
      newAutomationId: "aut-legacy",
    };
    const automation = {
      id: "aut-legacy",
      name: "Agent-Routine: Legacy",
      status: "active",
      trigger: { type: "cron", cron: "0 9 * * *" },
      action: { type: "prompt", prompt: "Legacy Prompt", to: { session: sessionID } },
    };
    const sessions = snapshotSessions(h1);
    await h1.cleanup();
    harness = undefined;
    const h2 = await createHarness({
      files: { "agents.json": diskAgents, "routine-journal.json": JSON.stringify(legacy) },
      automations: [automation],
      sessions,
    });
    harness = h2;
    const view = (await h2.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(view.routine?.enabled).toBe(true);
    expect(view.routine?.automationId).toBe("aut-legacy");
    expect(view.routine?.prompt).toBe("Legacy Prompt");
    await expect(fs.access(path.join(h2.dataDir, "routine-journal.json"))).rejects.toThrow();
    expect(Object.keys(await readJournalFiles(h2))).toHaveLength(0);
    expect(h2.automations.size).toBe(1);
  });

  it("keeps a legacy journal for a missing agent as an open repair case", async () => {
    const legacy = {
      version: 1,
      agentId: "bot-missing-1",
      oldRoutine: null,
      newRoutine: { enabled: true, trigger: { type: "cron", cron: "0 9 * * *" }, prompt: "Fehlt", automationId: null },
      newAutomationId: "aut-orphan",
    };
    const automation = {
      id: "aut-orphan",
      name: "Agent-Routine: Missing",
      status: "active",
      trigger: { type: "cron", cron: "0 9 * * *" },
      action: { type: "prompt", prompt: "Fehlt", to: { session: "session-missing" } },
    };
    const h = await createHarness({
      files: { "routine-journal.json": JSON.stringify(legacy) },
      automations: [automation],
    });
    harness = h;
    await expect(fs.access(path.join(h.dataDir, "routine-journal.json"))).rejects.toThrow();
    const journals = await readJournalFiles(h);
    expect(Object.keys(journals)).toHaveLength(1);
    expect(h.automations.size).toBe(1);
    expect((await h.rpc("list") as unknown as ListResult).agents).toHaveLength(0);
  });
});

describe("W49 open journals block all session mutations", () => {
  it("blocks ensureSession and run and exposes the repair state in list", async () => {
    const h1 = await createHarness();
    harness = h1;
    const agent = await saveAgent(h1, makeAgent({ name: "Blocked" }));
    await h1.rpc("ensureSession", { id: agent.id });
    const diskAgents = await fs.readFile(path.join(h1.dataDir, "agents.json"), "utf8");
    const record = JSON.parse(diskAgents).agents[0];
    const snap = sessionSnapshot(record);
    const journal = {
      version: 3,
      txId: "open-1",
      agentId: agent.id,
      createdAt: 1,
      oldRecord: { ...snap, sessionID: "different-old-session", routine: null, name: "Blocked" },
      newRecord: {
        ...snap,
        routine: { enabled: true, trigger: { type: "cron", cron: "0 9 * * *" }, prompt: "Neu", automationId: null },
        name: "Blocked",
      },
      oldAutomationId: null,
      newAutomationId: null,
      createdRecord: null,
      recoveredOldAutomationId: null,
    };
    await h1.cleanup();
    harness = undefined;
    const h2 = await createHarness({
      files: { "agents.json": diskAgents, "routine-journals/open-1.json": JSON.stringify(journal) },
    });
    harness = h2;
    const listed = (await h2.rpc("list")) as unknown as ListResult;
    expect(listed.agents[0].repairTxId).toBe("open-1");
    const createdBefore = h2.createdSessions.length;
    await expect(h2.rpc("ensureSession", { id: agent.id })).rejects.toThrow(/offenen Routine-Reparaturfall/);
    await expect(h2.rpc("run", { id: agent.id })).rejects.toThrow(/offenen Routine-Reparaturfall/);
    expect(h2.createdSessions.length).toBe(createdBefore);
    expect(Object.keys(await readJournalFiles(h2))).toContain("routine-journals/open-1.json");
  });
});

describe("W50 memory rollback with concurrent changes", () => {
  it("replays sequential concurrent appends accurately even with trailing newlines", async () => {
    const h = await createHarness();
    harness = h;
    const agent = await saveAgent(h, makeAgent({ name: "Mem", memory: "Alt\n\n\n" }));
    let failed = false;
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (!failed && String(to).endsWith("/agents.json")) {
          failed = true;
          await h.tool("memory", { action: "append", text: "Eins" }, { agent: agent.id });
          await h.tool("memory", { action: "append", text: "Zwei" }, { agent: agent.id });
          throw new Error("agents.json kaputt");
        }
        return original(from, to);
      },
      async () => {
        await expect(
          h.rpc("save", {
            id: agent.id,
            input: makeAgent({ name: "Mem", memory: "Neu" }),
            memoryBase: "Alt\n\n\n",
          }),
        ).rejects.toThrow(/Speichern fehlgeschlagen/);
      },
    );
    expect(failed).toBe(true);
    const after = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(after.memory).toContain("Alt");
    expect(after.memory).toContain("Eins");
    expect(after.memory).toContain("Zwei");
    expect(after.memory).not.toContain("Neu");
    expect(await fs.readFile(path.join(h.dataDir, "memory", `${agent.id}.md`), "utf8")).toBe(after.memory);
  });

  it("handles an initially empty memory and a concurrent replace during rollback", async () => {
    const h = await createHarness();
    harness = h;
    const agent = await saveAgent(h, makeAgent({ name: "EmptyMem", memory: "" }));
    let failed = false;
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (!failed && String(to).endsWith("/agents.json")) {
          failed = true;
          await h.tool("memory", { action: "append", text: "VonTool" }, { agent: agent.id });
          throw new Error("agents.json kaputt");
        }
        return original(from, to);
      },
      async () => {
        await expect(
          h.rpc("save", {
            id: agent.id,
            input: makeAgent({ name: "EmptyMem", memory: "Neu" }),
            memoryBase: "",
          }),
        ).rejects.toThrow(/Speichern fehlgeschlagen/);
      },
    );
    let after = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(after.memory).toContain("VonTool");
    expect(after.memory).not.toContain("Neu");

    let failedReplace = false;
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (!failedReplace && String(to).endsWith("/agents.json")) {
          failedReplace = true;
          await h.tool("memory", { action: "replace", text: "Ersetzt" }, { agent: agent.id });
          throw new Error("agents.json kaputt");
        }
        return original(from, to);
      },
      async () => {
        await expect(
          h.rpc("save", {
            id: agent.id,
            input: makeAgent({ name: "EmptyMem", memory: "NochNeu" }),
            memoryBase: after.memory,
          }),
        ).rejects.toThrow(/Speichern fehlgeschlagen/);
      },
    );
    after = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(after.memory).toBe("Ersetzt");
  });

  it("reports a failed memory rollback visibly instead of silently losing the note", async () => {
    const h = await createHarness();
    harness = h;
    const agent = await saveAgent(h, makeAgent({ name: "RollbackFail", memory: "Alt" }));
    const memoryPath = path.join(h.dataDir, "memory", `${agent.id}.md`);
    let failed = false;
    let memoryRestoreFailed = false;
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (!failed && String(to).endsWith("/agents.json")) {
          failed = true;
          throw new Error("agents.json kaputt");
        }
        if (failed && !memoryRestoreFailed && String(to) === memoryPath) {
          memoryRestoreFailed = true;
          throw new Error("Memory-Rücknahme kaputt");
        }
        return original(from, to);
      },
      async () => {
        await expect(
          h.rpc("save", {
            id: agent.id,
            input: makeAgent({ name: "RollbackFail", memory: "Neu" }),
            memoryBase: "Alt",
          }),
        ).rejects.toThrow(/Memory konnte nicht zurückgesetzt werden/);
      },
    );
    expect(memoryRestoreFailed).toBe(true);
  });
});

describe("W51 board adoption rechecks team membership inside the lock", () => {
  it("does not adopt a delegated result after the member was removed while waiting for the board", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const member = await saveAgent(h, makeAgent({ name: "Member" }));
    const team = await saveTeam(h, "Alpha", [lead.id, member.id], lead.id);
    const leadSession = await teamSession(h, team.id);
    const boardPath = path.join(h.dataDir, "teams", team.id, "BOARD.md");
    let armed = false;
    let enteredResolve: () => void = () => undefined;
    const entered = new Promise<void>((resolve) => (enteredResolve = resolve));
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => (release = resolve));
    h.setPromptHandler(async (session) => {
      if (session.agent !== member.id) return;
      armed = true;
      h.addAssistantMessage(session, "Spätes Ergebnis");
    });
    let result: { content: string } | undefined;
    await withFsPatch(
      "readFile",
      (original) => async (file, ...args) => {
        if (armed && String(file) === boardPath) {
          armed = false;
          enteredResolve();
          await gate;
        }
        return original(file, ...args);
      },
      async () => {
        const delegation = h.tool(
          "team_delegate",
          { member: "Member", task: "Board-Verzögerung" },
          { sessionID: leadSession, agent: lead.id, messageID: "msg-w51" },
        );
        await entered;
        await h.rpc("saveTeam", {
          id: team.id,
          input: { name: "Alpha", memberIDs: [lead.id], leadID: lead.id },
        });
        release();
        result = await delegation;
      },
    );
    expect(result?.content).toMatch(/Teamzugehörigkeit|abgebrochen/);
    const board = (await h.rpc("getTeamBoard", { id: team.id })) as { board: string };
    expect(board.board).not.toContain("Spätes Ergebnis");
  });

  it("does not recreate a deleted team directory from a waiting board write (real overlap)", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const member = await saveAgent(h, makeAgent({ name: "Member" }));
    const team = await saveTeam(h, "Beta", [lead.id, member.id], lead.id);
    const leadSession = await teamSession(h, team.id);
    const boardPath = path.join(h.dataDir, "teams", team.id, "BOARD.md");
    let armed = false;
    let enteredResolve: () => void = () => undefined;
    const entered = new Promise<void>((resolve) => (enteredResolve = resolve));
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => (release = resolve));
    h.setPromptHandler(async (session) => {
      if (session.agent !== member.id) return;
      armed = true;
      h.addAssistantMessage(session, "Ergebnis");
    });
    let result: { content: string } | undefined;
    await withFsPatch(
      "readFile",
      (original) => async (file, ...args) => {
        if (armed && String(file) === boardPath) {
          armed = false;
          enteredResolve();
          await gate;
        }
        return original(file, ...args);
      },
      async () => {
        const delegation = h.tool(
          "team_delegate",
          { member: "Member", task: "Direkt" },
          { sessionID: leadSession, agent: lead.id, messageID: "msg-w51b" },
        );
        await entered;
        const removing = h.rpc("removeTeam", { id: team.id });
        release();
        await removing;
        result = await delegation;
      },
    );
    expect(result?.content).toBeTruthy();
    await expect(fs.access(path.join(h.dataDir, "teams", team.id))).rejects.toThrow();
    expect(((await h.rpc("list")) as unknown as ListResult).teams.some((item) => item.id === team.id)).toBe(false);
  });
});

describe("W52 idempotent custom skill IDs", () => {
  it("keeps 39-char prefix ids unique across save, files, reload and resave", async () => {
    const h = await createHarness();
    harness = h;
    const prefix = "a".repeat(39);
    const agent = await saveAgent(
      h,
      makeAgent({
        name: "SkillEdge",
        customSkills: [
          { id: `${prefix}-weiter`, name: "Erster", description: "d", content: "Inhalt-Erster" },
          { id: prefix, name: "Zweiter", description: "d", content: "Inhalt-Zweiter" },
        ],
      }),
    );
    const ids = agent.customSkills.map((skill) => skill.id);
    expect(new Set(ids).size).toBe(2);
    for (const id of ids) {
      expect(id.length).toBeLessThanOrEqual(40);
      expect(id.endsWith("-")).toBe(false);
    }
    for (const skill of agent.customSkills) {
      const file = path.join(h.dataDir, "skills", agent.id, skill.id, "SKILL.md");
      expect(await fs.readFile(file, "utf8")).toContain(skill.name === "Erster" ? "Inhalt-Erster" : "Inhalt-Zweiter");
    }
    const addedGlobal = h.addedSkills.map((skill: any) => skill.id);
    expect(new Set(addedGlobal).size).toBe(addedGlobal.length);

    const disk = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
    await h.cleanup();
    harness = undefined;
    const h2 = await createHarness({ files: { "agents.json": disk } });
    harness = h2;
    const reloaded = (await h2.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(reloaded.customSkills.map((skill) => skill.id)).toEqual(ids);
    const resaved = await saveExisting(
      h2,
      agent.id,
      makeAgent({
        name: "SkillEdge",
        customSkills: reloaded.customSkills.map((skill) => ({
          id: skill.id,
          name: skill.name,
          description: skill.description,
          content: skill.content,
        })),
      }),
    );
    expect(resaved.customSkills.map((skill) => skill.id)).toEqual(ids);
  });
});

describe("W55 skill-file failures stay consistent with persisted agents", () => {
  it("does not create or update the agent when the second staged skill file fails", async () => {
    const h = await createHarness();
    harness = h;
    const skillA = { id: "skill-a", name: "A", description: "d", content: "Inhalt A" };
    const skillB = { id: "skill-b", name: "B", description: "d", content: "Inhalt B" };
    let failed = false;
    await withFsPatch(
      "writeFile",
      (original) => async (target, ...args) => {
        if (!failed && String(target).includes("/skill-b/SKILL.md")) {
          failed = true;
          throw new Error("Schreiben kaputt");
        }
        return original(target, ...args);
      },
      async () => {
        await expect(
          saveAgent(h, makeAgent({ name: "NeuSkill", memory: "M", customSkills: [skillA, skillB] })),
        ).rejects.toThrow(/Skill-Dateien konnten nicht gespeichert werden/);
      },
    );
    expect(failed).toBe(true);
    expect(((await h.rpc("list")) as unknown as ListResult).agents).toHaveLength(0);
    const skillEntries = await fs.readdir(path.join(h.dataDir, "skills")).catch(() => []);
    expect(skillEntries.filter((entry) => !entry.startsWith("."))).toHaveLength(0);
  });

  it("keeps old skill files and agent state when swapping updated skills fails", async () => {
    const h = await createHarness();
    harness = h;
    const oldSkill = { id: "alt-skill", name: "Alt", description: "d", content: "Alter Inhalt" };
    const agent = await saveAgent(h, makeAgent({ name: "Swap", memory: "AltMem", customSkills: [oldSkill] }));
    const oldFile = path.join(h.dataDir, "skills", agent.id, "alt-skill", "SKILL.md");
    let failed = false;
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (!failed && String(from) === path.join(h.dataDir, "skills", agent.id) && String(to).includes("/skills/.backup-")) {
          failed = true;
          throw new Error("Ordnerwechsel kaputt");
        }
        return original(from, to);
      },
      async () => {
        await expect(
          saveExisting(
            h,
            agent.id,
            makeAgent({ name: "Swap", memory: "NeuMem", customSkills: [{ ...oldSkill, content: "Neuer Inhalt" }] }),
          ),
        ).rejects.toThrow(/Skill-Dateien konnten nicht gespeichert werden/);
      },
    );
    expect(failed).toBe(true);
    const after = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(after.memory).toBe("AltMem");
    expect(await fs.readFile(oldFile, "utf8")).toContain("Alter Inhalt");
    expect(await fs.readFile(oldFile, "utf8")).not.toContain("Neuer Inhalt");
  });
});

describe("H21 harness never reuses deleted seed IDs", () => {
  it("reserves seed session and automation IDs after deletion", async () => {
    const h = await createHarness({
      automations: [
        {
          id: "automation-1",
          name: "Alt",
          status: "active",
          trigger: { type: "cron", cron: "0 9 * * *" },
          action: { type: "prompt", prompt: "x", to: { session: "session-0" } },
        },
      ],
      sessions: [{ id: "session-1", agent: "unrelated", title: "Seed" }],
    });
    harness = h;
    h.automations.delete("automation-1");
    h.sessions.delete("session-1");
    const created = await saveAgent(h, makeAgent({ name: "Neu", routine: makeRoutine(true) }));
    expect(created.sessionID).not.toBe("session-1");
    expect(created.sessionID).toBe("session-2");
    expect(created.routine?.automationId).not.toBe("automation-1");
    expect(created.routine?.automationId).toBe("automation-2");
  });
});

describe("K21 permission hook integration", () => {
  it("applies conservative git selection rules in both restricted presets through the real hook", async () => {
    const h = await createHarness();
    harness = h;
    const review = await saveAgent(h, makeAgent({ name: "Reviewer", preset: "review" }));
    const readonly = await saveAgent(h, makeAgent({ name: "Leser", preset: "readonly" }));
    for (const [agentID, reviewPreset] of [
      [review.id, true],
      [readonly.id, false],
    ] as const) {
      const denied = reviewPreset ? "ask" : "deny";
      expect(await h.permission({ action: "shell", resources: ["git diff HEAD~1"], agent: agentID })).toBe(denied);
      expect(await h.permission({ action: "shell", resources: ["git show HEAD"], agent: agentID })).toBe(denied);
      expect(await h.permission({ action: "shell", resources: ["git log -p"], agent: agentID })).toBe(denied);
      expect(await h.permission({ action: "shell", resources: ["git diff -- src/"], agent: agentID })).toBe(denied);
      expect(
        await h.permission({ action: "shell", resources: ["git show HEAD:secrets/.env.example"], agent: agentID }),
      ).toBe(denied);
      // K33: explicit content selections are never auto-allowed, even for safe extensions.
      expect(await h.permission({ action: "shell", resources: ["git diff -- src/index.ts"], agent: agentID })).toBe(
        denied,
      );
      expect(await h.permission({ action: "shell", resources: ["git show HEAD:src/index.ts"], agent: agentID })).toBe(
        denied,
      );
      expect(await h.permission({ action: "shell", resources: ["git diff --staged --check"], agent: agentID })).toBe(denied);
      expect(await h.permission({ action: "shell", resources: ["git diff --stat"], agent: agentID })).toBe("allow");
      expect(await h.permission({ action: "shell", resources: ["git show HEAD --stat"], agent: agentID })).toBe(denied);
      expect(await h.permission({ action: "shell", resources: ["git show --stat"], agent: agentID })).toBe("allow");
      expect(await h.permission({ action: "shell", resources: ["npm run check:whitespace"], agent: agentID })).toBe(
        reviewPreset ? "allow" : "deny",
      );
    }
  });
});
