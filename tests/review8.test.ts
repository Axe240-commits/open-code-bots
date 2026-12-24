import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { AgentInput, AgentView, ListResult, TeamView } from "../src/types.js";
import { createHarness, type Harness } from "./harness.js";
import { keepSingleRoutine } from "./single-routine.js";

// The code for the single routine from before the list; see src/single-routine.ts.
keepSingleRoutine([
  "keeps an incomplete new agent in an open journal when skill and automation cleanup both fail (W62)",
  "keeps the recreated session and automation across repeated startup persist failures and later saves",
  "persists the replacement automation and actual session across repeated persist failures",
  "refuses to delete an agent with a paused routine without touching anything",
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
type MutableFs = { rename: (...args: any[]) => Promise<any>; readFile: (...args: any[]) => Promise<any>; writeFile: (...args: any[]) => Promise<any> };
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

describe("K22 crash-safe deletion intents", () => {
  it("restores a planned move when the process crashed after the file move", async () => {
    const agent = storedAgent("bot-k22-1", "K22");
    const intent = {
      version: 2,
      txId: "tx-k22",
      kind: "agent",
      id: agent.id,
      createdAt: 1,
      phase: "preparing",
      entries: [{ path: `memory/${agent.id}.md`, state: "planned" }],
      deletedSessions: [],
      replacementAutomationId: null,
      replacementSnapshot: null,
    };
    const h = await createHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [agent] }),
        "deletion-intents/tx-k22.json": JSON.stringify(intent),
        [`deletion-trash/tx-k22/memory/${agent.id}.md`]: "Gesicherter Inhalt",
      },
    });
    harness = h;
    expect(await fs.readFile(path.join(h.dataDir, "memory", `${agent.id}.md`), "utf8")).toBe("Gesicherter Inhalt");
    expect(await fs.readdir(path.join(h.dataDir, "deletion-intents"))).toEqual([]);
    expect(((await h.rpc("get", { id: agent.id })) as unknown as AgentView).memory).toBe("Gesicherter Inhalt");
  });

  it("cleans a committed deletion backup without resurrecting files", async () => {
    const intent = {
      version: 2,
      txId: "tx-k22-committed",
      kind: "agent",
      id: "bot-gone-1",
      createdAt: 1,
      phase: "preparing",
      entries: [{ path: "memory/bot-gone-1.md", state: "moved" }],
      deletedSessions: [],
      replacementAutomationId: null,
      replacementSnapshot: null,
    };
    const h = await createHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [] }),
        "deletion-intents/tx-k22-committed.json": JSON.stringify(intent),
        "deletion-trash/tx-k22-committed/memory/bot-gone-1.md": "Alt",
      },
    });
    harness = h;
    await expect(fs.access(path.join(h.dataDir, "memory", "bot-gone-1.md"))).rejects.toThrow();
    await expect(fs.access(path.join(h.dataDir, "deletion-intents", "tx-k22-committed.json"))).rejects.toThrow();
    await expect(fs.access(path.join(h.dataDir, "deletion-trash", "tx-k22-committed"))).rejects.toThrow();
  });

  it("keeps a conflict backup and journal when a source file reappears during rollback", async () => {
    const h = await createHarness();
    harness = h;
    const agent = await saveAgent(h, makeAgent({ name: "Konflikt", memory: "Alt" }));
    const memoryPath = path.join(h.dataDir, "memory", `${agent.id}.md`);
    let failed = false;
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (!failed && String(to).endsWith("/agents.json")) {
          failed = true;
          await fs.writeFile(memoryPath, "Neu dazwischen", "utf8");
          throw new Error("agents.json kaputt");
        }
        return original(from, to);
      },
      async () => {
        await expect(h.rpc("remove", { id: agent.id })).rejects.toThrow(/Konflikt/);
      },
    );
    expect(await fs.readFile(memoryPath, "utf8")).toBe("Neu dazwischen");
    const intents = await fs.readdir(path.join(h.dataDir, "deletion-intents"));
    expect(intents).toHaveLength(1);
    const trashed = await fs.readFile(path.join(h.dataDir, "deletion-trash", intents[0].replace(/\.json$/, ""), "memory", `${agent.id}.md`), "utf8");
    expect(trashed).toBe("Alt");
    const listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((item) => item.kind === "deletion")).toBe(true);
  });

  it("prevents all file moves when a conflicting source is deposited after the backup move", async () => {
    const agent = storedAgent("bot-k22-conflict", "Conflict");
    const intent = {
      version: 2,
      txId: "tx-conflict-1",
      kind: "agent",
      id: agent.id,
      createdAt: 1,
      phase: "preparing",
      entries: [
        { path: `memory/${agent.id}.md`, state: "moved" },
        { path: "teams/team-k22/BOARD.md", state: "moved" },
      ],
      deletedSessions: [],
      replacementAutomationId: null,
      replacementSnapshot: null,
      teamSnapshots: [
        {
          id: "team-k22",
          name: "Team K22",
          emoji: "👥",
          color: "#a78bfa",
          description: "",
          goal: "",
          memberIDs: [agent.id],
          leadID: agent.id,
          directory: null,
          created: 1,
          updated: 1,
          sessionID: null,
          sessionDirectory: null,
        },
      ],
    };
    const h = await createHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [agent] }),
        "teams.json": JSON.stringify({ version: 1, teams: [] }),
        [`memory/${agent.id}.md`]: "Neu",
        "deletion-intents/tx-conflict-1.json": JSON.stringify(intent),
        [`deletion-trash/tx-conflict-1/memory/${agent.id}.md`]: "Alt",
        "deletion-trash/tx-conflict-1/teams/team-k22/BOARD.md": "Unberührtes Board",
      },
    });
    harness = h;
    await expect(h.rpc("list")).rejects.toThrow(/Konflikt/);
    expect(await fs.readFile(path.join(h.dataDir, "memory", `${agent.id}.md`), "utf8")).toBe("Neu");
    expect(
      await fs.readFile(path.join(h.dataDir, "deletion-trash", "tx-conflict-1", "memory", `${agent.id}.md`), "utf8"),
    ).toBe("Alt");
    // K74: a conflict in any staged entry prevents every file move and keeps all backups/journal intact.
    await expect(fs.access(path.join(h.dataDir, "teams", "team-k22", "BOARD.md"))).rejects.toThrow();
    expect(
      await fs.readFile(path.join(h.dataDir, "deletion-trash", "tx-conflict-1", "teams", "team-k22", "BOARD.md"), "utf8"),
    ).toBe("Unberührtes Board");
    await expect(fs.access(path.join(h.dataDir, "deletion-intents", "tx-conflict-1.json"))).resolves.toBeUndefined();
  });
});

describe("K23 deletion chats, paused routines and repeated persist failures", () => {
  it("refuses to delete an agent with a paused routine without touching anything", async () => {
    const h = await createHarness();
    harness = h;
    const agent = await saveAgent(h, makeAgent({ name: "Pause", routine: makeRoutine(true), memory: "Bleibt" }));
    const automationID = String(agent.routine?.automationId);
    h.automations.get(automationID)!.status = "paused";
    await expect(h.rpc("remove", { id: agent.id })).rejects.toThrow(/pausiert/);
    expect(h.automations.get(automationID)?.status).toBe("paused");
    expect(((await h.rpc("get", { id: agent.id })) as unknown as AgentView).memory).toBe("Bleibt");
    await expect(fs.readdir(path.join(h.dataDir, "deletion-intents"))).rejects.toThrow();
    h.automations.get(automationID)!.status = "active";
    await expect(h.rpc("remove", { id: agent.id })).resolves.toEqual({});
    expect(h.automations.size).toBe(0);
  });

  it("records deleted sessions in the deletion intent and reconciles them after restart", async () => {
    const h = await createHarness();
    harness = h;
    const agent = await saveAgent(h, makeAgent({ name: "Chatverlust", memory: "Bleibt" }));
    const sessionID = ((await h.rpc("ensureSession", { id: agent.id })) as { sessionID: string }).sessionID;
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
        await expect(h.rpc("remove", { id: agent.id })).rejects.toThrow(/Offener Lösch-Reparaturfall/);
      },
    );
    expect(failed).toBe(true);
    expect(h.sessions.has(sessionID)).toBe(false);
    const intentFiles = (await fs.readdir(path.join(h.dataDir, "deletion-intents"))).filter((name) => name.endsWith(".json"));
    expect(intentFiles).toHaveLength(1);
    const intent = JSON.parse(await fs.readFile(path.join(h.dataDir, "deletion-intents", intentFiles[0]), "utf8"));
    expect(intent.deletedSessions).toContain(sessionID);
    expect(await fs.readFile(path.join(h.dataDir, "memory", `${agent.id}.md`), "utf8")).toBe("Bleibt");
    const diskAgents = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
    const diskMemory = await fs.readFile(path.join(h.dataDir, "memory", `${agent.id}.md`), "utf8");
    const intentText = await fs.readFile(path.join(h.dataDir, "deletion-intents", intentFiles[0]), "utf8");
    await h.cleanup();
    harness = undefined;
    const h2 = await createHarness({
      files: {
        "agents.json": diskAgents,
        [`memory/${agent.id}.md`]: diskMemory,
        [`deletion-intents/${intentFiles[0]}`]: intentText,
      },
    });
    harness = h2;
    const reloaded = (await h2.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(reloaded.memory).toBe("Bleibt");
    expect(reloaded.sessionID).toBeNull();
    await expect(fs.readdir(path.join(h2.dataDir, "deletion-intents"))).resolves.toEqual([]);
  });

  it("persists the replacement automation and actual session across repeated persist failures", async () => {
    const h = await createHarness();
    harness = h;
    const agent = await saveAgent(h, makeAgent({ name: "Mehrfach", routine: makeRoutine(true) }));
    const oldSession = String(agent.sessionID);
    const oldAutomation = String(agent.routine?.automationId);
    const diskAgents = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
    let failures = 0;
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (failures < 2 && String(to).endsWith("/agents.json")) {
          failures += 1;
          throw new Error("agents.json Schreiben kaputt");
        }
        return original(from, to);
      },
      async () => {
        await expect(h.rpc("remove", { id: agent.id })).rejects.toThrow(/Offener Lösch-Reparaturfall/);
      },
    );
    expect(failures).toBe(2);
    const intentFiles = (await fs.readdir(path.join(h.dataDir, "deletion-intents"))).filter((name) => name.endsWith(".json"));
    expect(intentFiles).toHaveLength(1);
    const intentText = await fs.readFile(path.join(h.dataDir, "deletion-intents", intentFiles[0]), "utf8");
    const intent = JSON.parse(intentText);
    expect(intent.replacementAutomationId).toBeTruthy();
    expect(intent.replacementAutomationId).not.toBe(oldAutomation);
    const after = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(after.sessionID).not.toBe(oldSession);
    expect(after.routine?.automationId).toBe(intent.replacementAutomationId);
    expect(h.automations.size).toBe(1);
    expect(h.automations.get(intent.replacementAutomationId)?.action?.to?.session).toBe(after.sessionID);
    const sessions = snapshotSessions(h);
    const automations = snapshotAutomations(h);
    await h.cleanup();
    harness = undefined;

    const h2 = await createHarness({
      files: {
        "agents.json": diskAgents,
        [`deletion-intents/${intentFiles[0]}`]: intentText,
      },
      automations,
      sessions,
      reservedAutomationIDs: [oldAutomation],
      reservedSessionIDs: [oldSession],
    });
    harness = h2;
    const reloaded = (await h2.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(reloaded.sessionID).toBe(after.sessionID);
    expect(reloaded.routine?.automationId).toBe(intent.replacementAutomationId);
    expect(h2.automations.size).toBe(1);
    expect(h2.automations.get(intent.replacementAutomationId)?.action?.to?.session).toBe(reloaded.sessionID);
    await expect(fs.readdir(path.join(h2.dataDir, "deletion-intents"))).resolves.toEqual([]);
    const beforeResave = h2.createdAutomations.length;
    const resaved = await saveExisting(h2, agent.id, makeAgent({ name: "Mehrfach", routine: makeRoutine(true) }));
    expect(resaved.routine?.automationId).toBe(intent.replacementAutomationId);
    expect(h2.createdAutomations.length).toBe(beforeResave);
    expect(h2.automations.size).toBe(1);
  });

  it("preserves board, messages and team record after a team persist failure and reconciles the session after restart", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const team = await saveTeam(h, "Alpha", [lead.id], lead.id);
    const sessionID = await teamSession(h, team.id);
    const boardPath = path.join(h.dataDir, "teams", team.id, "BOARD.md");
    const messagesPath = path.join(h.dataDir, "teams", team.id, "MESSAGES.md");
    await h.rpc("setTeamBoard", { id: team.id, board: "Board Inhalt", base: "" });
    await fs.writeFile(messagesPath, "Nachricht Inhalt\n", "utf8");
    const diskAgents = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
    const diskTeams = await fs.readFile(path.join(h.dataDir, "teams.json"), "utf8");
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
        await expect(h.rpc("removeTeam", { id: team.id })).rejects.toThrow(/Offener Lösch-Reparaturfall/);
      },
    );
    expect(failed).toBe(true);
    expect(h.sessions.has(sessionID)).toBe(false);
    expect(await fs.readFile(boardPath, "utf8")).toContain("Board Inhalt");
    expect(await fs.readFile(messagesPath, "utf8")).toContain("Nachricht Inhalt");
    const intentFiles = (await fs.readdir(path.join(h.dataDir, "deletion-intents"))).filter((name) => name.endsWith(".json"));
    expect(intentFiles).toHaveLength(1);
    const intentText = await fs.readFile(path.join(h.dataDir, "deletion-intents", intentFiles[0]), "utf8");
    const boardText = await fs.readFile(boardPath, "utf8");
    const messageText = await fs.readFile(messagesPath, "utf8");
    await h.cleanup();
    harness = undefined;
    const h2 = await createHarness({
      files: {
        "agents.json": diskAgents,
        "teams.json": diskTeams,
        [`teams/${team.id}/BOARD.md`]: boardText,
        [`teams/${team.id}/MESSAGES.md`]: messageText,
        [`deletion-intents/${intentFiles[0]}`]: intentText,
      },
    });
    harness = h2;
    const view = ((await h2.rpc("list")) as unknown as ListResult).teams.find((item) => item.id === team.id);
    expect(view?.sessionID).toBeNull();
    const board = (await h2.rpc("getTeamBoard", { id: team.id })) as { board: string; messages: string };
    expect(board.board).toContain("Board Inhalt");
    expect(board.messages).toContain("Nachricht Inhalt");
    await expect(fs.readdir(path.join(h2.dataDir, "deletion-intents"))).resolves.toEqual([]);
  });
});

describe("K25/K26 recovery snapshot and trigger identity", () => {
  it("keeps the recreated session and automation across repeated startup persist failures and later saves", async () => {
    const h1 = await createHarness();
    harness = h1;
    const agent = await saveAgent(h1, makeAgent({ name: "Startup", routine: makeRoutine(true, "0 9 * * *", "Alt") }));
    const oldAutomation = String(agent.routine?.automationId);
    const oldSession = String(agent.sessionID);
    const diskAgents = await fs.readFile(path.join(h1.dataDir, "agents.json"), "utf8");
    const record = JSON.parse(diskAgents).agents[0];
    const oldSnap = sessionSnapshot(record);
    const oldRecord = { ...oldSnap, routine: record.routine, name: "Startup" };
    const newRoutine = { enabled: true, trigger: { type: "cron", cron: "0 15 * * *" }, prompt: "Neu", automationId: null };
    const journal = {
      version: 3,
      txId: "startup-1",
      agentId: agent.id,
      createdAt: 1,
      oldRecord,
      newRecord: { ...oldSnap, routine: newRoutine, name: "Startup" },
      oldAutomationId: oldAutomation,
      newAutomationId: null,
      createdRecord: null,
      recoveredOldAutomationId: null,
    };
    const originalSessions = snapshotSessions(h1).map((session) =>
      session.id === oldSession ? { ...session, archived: true, time: { ...session.time, archived: Date.now() } } : session,
    );
    await h1.cleanup();
    harness = undefined;

    let h2: Harness | undefined;
    let failed2 = false;
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (!failed2 && String(to).endsWith("/agents.json")) {
          failed2 = true;
          throw new Error("agents.json kaputt 1");
        }
        return original(from, to);
      },
      async () => {
        h2 = await createHarness({
          files: { "agents.json": diskAgents, "routine-journals/startup-1.json": JSON.stringify(journal) },
          automations: [],
          sessions: originalSessions,
          reservedAutomationIDs: [oldAutomation],
          reservedSessionIDs: [oldSession],
        });
      },
    );
    harness = h2!;
    expect(failed2).toBe(true);
    const restoredID = Array.from(h2!.automations.keys())[0];
    const sessionB = h2!.automations.get(restoredID)?.action?.to?.session;
    expect(sessionB).toBeTruthy();
    expect(sessionB).not.toBe(oldSession);
    const journals2 = await fs.readFile(path.join(h2!.dataDir, "routine-journals", "startup-1.json"), "utf8");
    const parsedJournal = JSON.parse(journals2);
    expect(parsedJournal.newAutomationId).toBe(restoredID);
    expect(parsedJournal.newRecord.sessionID).toBe(sessionB);
    expect(parsedJournal.newRecord.routine.automationId).toBe(restoredID);
    const sessions2 = snapshotSessions(h2!);
    const automations2 = snapshotAutomations(h2!);
    await h2!.cleanup();
    harness = undefined;

    let h3: Harness | undefined;
    let failed3 = false;
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (!failed3 && String(to).endsWith("/agents.json")) {
          failed3 = true;
          throw new Error("agents.json kaputt 2");
        }
        return original(from, to);
      },
      async () => {
        h3 = await createHarness({
          files: { "agents.json": diskAgents, "routine-journals/startup-1.json": journals2 },
          automations: automations2,
          sessions: sessions2,
          reservedAutomationIDs: [oldAutomation],
          reservedSessionIDs: [oldSession],
        });
      },
    );
    harness = h3!;
    expect(failed3).toBe(true);
    expect(h3!.automations.size).toBe(1);
    expect(h3!.automations.get(restoredID)?.action?.to?.session).toBe(sessionB);
    const sessions3 = snapshotSessions(h3!);
    const automations3 = snapshotAutomations(h3!);
    const journals3 = await fs.readFile(path.join(h3!.dataDir, "routine-journals", "startup-1.json"), "utf8");
    await h3!.cleanup();
    harness = undefined;

    const h4 = await createHarness({
      files: { "agents.json": diskAgents, "routine-journals/startup-1.json": journals3 },
      automations: automations3,
      sessions: sessions3,
      reservedAutomationIDs: [oldAutomation],
      reservedSessionIDs: [oldSession],
    });
    harness = h4;
    expect(h4.automations.size).toBe(1);
    expect(h4.createdAutomations).toHaveLength(0);
    const view4 = (await h4.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(view4.sessionID).toBe(sessionB);
    expect(view4.routine?.automationId).toBe(restoredID);
    expect(h4.automations.get(restoredID)?.action?.to?.session).toBe(view4.sessionID);
    const journals4 = await fs.readdir(path.join(h4.dataDir, "routine-journals")).catch(() => []);
    expect(journals4.filter((name) => name.endsWith(".json"))).toHaveLength(0);
    const beforeEnsure = h4.createdSessions.length;
    const ensured = (await h4.rpc("ensureSession", { id: agent.id })) as { sessionID: string };
    expect(ensured.sessionID).toBe(sessionB);
    expect(h4.createdSessions.length).toBe(beforeEnsure);
    const beforeResave = h4.createdAutomations.length;
    await saveExisting(h4, agent.id, makeAgent({ name: "Startup", routine: makeRoutine(true, "0 9 * * *", "Alt") }));
    expect(h4.createdAutomations.length).toBe(beforeResave);
    expect(h4.automations.size).toBe(1);
  });

  it("repoints an active routine through the normal transaction when ensureSession or run repairs a missing session", async () => {
    const h = await createHarness();
    harness = h;
    const agent = await saveAgent(h, makeAgent({ name: "Repoint", routine: makeRoutine(true) }));
    const firstSession = String(agent.sessionID);
    const firstAutomation = String(agent.routine?.automationId);
    // H30: actually remove both sessions from the host instead of merely archiving them.
    h.sessions.delete(firstSession);
    const results = await Promise.allSettled([h.rpc("ensureSession", { id: agent.id })]);
    expect(results[0].status).toBe("fulfilled");
    const after = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(after.sessionID).not.toBe(firstSession);
    expect(after.routine?.automationId).not.toBe(firstAutomation);
    expect(h.automations.size).toBe(1);
    expect(h.automations.get(after.routine!.automationId!)?.action?.to?.session).toBe(after.sessionID);
    expect(h.createdAutomations).toHaveLength(2);

    // run also uses the same transaction if the current session is gone again.
    h.sessions.delete(String(after.sessionID));
    let prompted = false;
    h.setPromptHandler(async (session) => {
      if (session.agent === agent.id) prompted = true;
    });
    const run = (await h.rpc("run", { id: agent.id })) as { sessionID: string };
    expect(run.sessionID).not.toBe(after.sessionID);
    expect(prompted).toBe(true);
    const afterRun = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(afterRun.sessionID).toBe(run.sessionID);
    expect(h.automations.get(afterRun.routine!.automationId!)?.action?.to?.session).toBe(run.sessionID);
    expect(h.automations.size).toBe(1);
    expect(h.createdAutomations).toHaveLength(3);
  });

  it("does not adopt an automation whose explicit timezone differs from the expected trigger", async () => {
    const h1 = await createHarness();
    harness = h1;
    const agent = await saveAgent(h1, makeAgent({ name: "TZ" }));
    const sessionID = ((await h1.rpc("ensureSession", { id: agent.id })) as { sessionID: string }).sessionID;
    const diskAgents = await fs.readFile(path.join(h1.dataDir, "agents.json"), "utf8");
    const record = JSON.parse(diskAgents).agents[0];
    const snap = sessionSnapshot(record);
    const makeJournal = (txId: string, trigger: any) => ({
      version: 3,
      txId,
      agentId: agent.id,
      createdAt: 1,
      oldRecord: { ...snap, routine: null, name: "TZ" },
      newRecord: { ...snap, routine: { enabled: true, trigger, prompt: "Neu", automationId: null }, name: "TZ" },
      oldAutomationId: null,
      newAutomationId: null,
      createdRecord: null,
      recoveredOldAutomationId: null,
    });
    const session = snapshotSessions(h1);
    await h1.cleanup();
    harness = undefined;
    const h2 = await createHarness({
      files: {
        "agents.json": diskAgents,
        "routine-journals/tz-1.json": JSON.stringify(makeJournal("tz-1", { type: "cron", cron: "0 9 * * *" })),
      },
      automations: [
        {
          id: "aut-tz",
          name: "Agent-Routine: TZ",
          status: "active",
          trigger: { type: "cron", cron: "0 9 * * *", tz: "UTC" },
          action: { type: "prompt", prompt: "Neu", to: { session: sessionID } },
        },
      ],
      sessions: session,
    });
    harness = h2;
    expect(h2.automations.has("aut-tz")).toBe(true);
    const view = (await h2.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(view.routine).toBeNull();
    expect(view.repairTxId).toBe("tz-1");
  });

  it("adopts a matching explicit-timezone automation and rejects the opposite mismatch", async () => {
    const h1 = await createHarness();
    harness = h1;
    const agent = await saveAgent(h1, makeAgent({ name: "TZ2" }));
    const sessionID = ((await h1.rpc("ensureSession", { id: agent.id })) as { sessionID: string }).sessionID;
    const diskAgents = await fs.readFile(path.join(h1.dataDir, "agents.json"), "utf8");
    const record = JSON.parse(diskAgents).agents[0];
    const snap = sessionSnapshot(record);
    const journal = {
      version: 3,
      txId: "tz-2",
      agentId: agent.id,
      createdAt: 1,
      oldRecord: { ...snap, routine: null, name: "TZ2" },
      newRecord: {
        ...snap,
        routine: { enabled: true, trigger: { type: "cron", cron: "0 9 * * *", tz: "Europe/Berlin" }, prompt: "Neu", automationId: null },
        name: "TZ2",
      },
      oldAutomationId: null,
      newAutomationId: null,
      createdRecord: null,
      recoveredOldAutomationId: null,
      baselineAutomationIDs: [],
      automationCreateMarker: "aut-create-k25-tz",
    };
    const sessions = snapshotSessions(h1);
    await h1.cleanup();
    harness = undefined;
    const h2 = await createHarness({
      files: { "agents.json": diskAgents, "routine-journals/tz-2.json": JSON.stringify(journal) },
      automations: [
        {
          id: "aut-tz2",
          name: "Agent-Routine: TZ2",
          status: "active",
          trigger: { type: "cron", cron: "0 9 * * *", tz: "Europe/Berlin" },
          action: { type: "prompt", prompt: "Neu", to: { session: sessionID } },
          state: { agentSidebarCreateId: "aut-create-k25-tz" },
        },
      ],
      sessions,
    });
    harness = h2;
    const view = (await h2.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(view.routine?.automationId).toBe("aut-tz2");
    expect(Object.keys(await readJournals(h2))).toHaveLength(0);
    await h2.cleanup();
    harness = undefined;

    // H30: explicit timezone on the expected trigger versus a different explicit timezone on
    // the stored automation is the reverse mismatch and must not be adopted.
    const h3 = await createHarness({
      files: {
        "agents.json": diskAgents,
        "routine-journals/tz-3.json": JSON.stringify({
          ...journal,
          txId: "tz-3",
          newRecord: {
            ...journal.newRecord,
            routine: {
              enabled: true,
              trigger: { type: "cron", cron: "0 9 * * *", tz: "Europe/Berlin" },
              prompt: "Neu",
              automationId: null,
            },
          },
        }),
      },
      automations: [
        {
          id: "aut-tz3",
          name: "Agent-Routine: TZ2",
          status: "active",
          trigger: { type: "cron", cron: "0 9 * * *", tz: "UTC" },
          action: { type: "prompt", prompt: "Neu", to: { session: sessionID } },
          state: { agentSidebarCreateId: "aut-create-k25-tz" },
        },
      ],
      sessions,
    });
    harness = h3;
    const view3 = (await h3.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(view3.routine).toBeNull();
    expect(view3.repairTxId).toBe("tz-3");
    await h3.cleanup();
    harness = undefined;

    // Explicit timezone expected versus no timezone on the stored automation (reverse form).
    const h4 = await createHarness({
      files: {
        "agents.json": diskAgents,
        "routine-journals/tz-4.json": JSON.stringify({
          ...journal,
          txId: "tz-4",
        }),
      },
      automations: [
        {
          id: "aut-tz4",
          name: "Agent-Routine: TZ2",
          status: "active",
          trigger: { type: "cron", cron: "0 9 * * *" },
          action: { type: "prompt", prompt: "Neu", to: { session: sessionID } },
          state: { agentSidebarCreateId: "aut-create-k25-tz" },
        },
      ],
      sessions,
    });
    harness = h4;
    const view4 = (await h4.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(view4.routine).toBeNull();
    expect(view4.repairTxId).toBe("tz-4");
  });
});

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

describe("W57/W58/W59/W61/W62/W63/H26", () => {
  it("legacy migration preserves the old automation id and deletes both old and new cleanly (W57)", async () => {
    const lead = storedAgent("bot-legacy-2", "Legacy2", {
      sessionID: "session-legacy",
      routine: { enabled: true, trigger: { type: "cron", cron: "0 9 * * *" }, prompt: "Alt", automationId: "aut-old" },
    });
    const legacy = {
      version: 1,
      agentId: lead.id,
      oldRoutine: { enabled: true, trigger: { type: "cron", cron: "0 9 * * *" }, prompt: "Alt", automationId: "aut-old" },
      newRoutine: { enabled: true, trigger: { type: "cron", cron: "0 15 * * *" }, prompt: "Neu", automationId: "aut-new" },
      newAutomationId: "aut-new",
    };
    const h = await createHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [lead] }),
        "routine-journal.json": JSON.stringify(legacy),
      },
      sessions: [{ id: "session-legacy", agent: lead.id, title: "Legacy" }],
      automations: [
        {
          id: "aut-old",
          name: "Agent-Routine: Legacy2",
          status: "active",
          trigger: { type: "cron", cron: "0 9 * * *" },
          action: { type: "prompt", prompt: "Alt", to: { session: "session-legacy" } },
        },
        {
          id: "aut-new",
          name: "Agent-Routine: Legacy2",
          status: "active",
          trigger: { type: "cron", cron: "0 15 * * *" },
          action: { type: "prompt", prompt: "Neu", to: { session: "session-legacy" } },
        },
      ],
    });
    harness = h;
    const view = (await h.rpc("get", { id: lead.id })) as unknown as AgentView;
    expect(view.routine?.automationId).toBe("aut-new");
    expect(view.routine?.prompt).toBe("Neu");
    expect(h.automations.has("aut-old")).toBe(false);
    expect(h.automations.has("aut-new")).toBe(true);
    await expect(fs.access(path.join(h.dataDir, "routine-journal.json"))).rejects.toThrow();
  });

  it("keeps an orphan legacy journal visible through the structured repairs output (H26)", async () => {
    const legacy = {
      version: 1,
      agentId: "bot-orphan-visible",
      oldRoutine: null,
      newRoutine: { enabled: true, trigger: { type: "cron", cron: "0 9 * * *" }, prompt: "Fehlt", automationId: "aut-orph" },
      newAutomationId: "aut-orph",
    };
    const h = await createHarness({
      files: { "routine-journal.json": JSON.stringify(legacy) },
      automations: [
        {
          id: "aut-orph",
          name: "Agent-Routine: Orphan",
          status: "active",
          trigger: { type: "cron", cron: "0 9 * * *" },
          action: { type: "prompt", prompt: "Fehlt", to: { session: "session-missing" } },
        },
      ],
    });
    harness = h;
    const listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((item) => item.kind === "routine" && item.agentId === "bot-orphan-visible")).toBe(true);
  });

  it("does not overwrite an external memory change during rollback (W58)", async () => {
    const h = await createHarness();
    harness = h;
    const agent = await saveAgent(h, makeAgent({ name: "ExtMem", memory: "Alt" }));
    const memoryPath = path.join(h.dataDir, "memory", `${agent.id}.md`);
    let failed = false;
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (!failed && String(to).endsWith("/agents.json")) {
          failed = true;
          await fs.writeFile(memoryPath, "Fremd geschrieben", "utf8");
          throw new Error("agents.json kaputt");
        }
        return original(from, to);
      },
      async () => {
        await expect(
          h.rpc("save", {
            id: agent.id,
            input: makeAgent({ name: "ExtMem", memory: "Neu" }),
            memoryBase: "Alt",
          }),
        ).rejects.toThrow(/außerhalb des Plugins geändert/);
      },
    );
    expect(failed).toBe(true);
    expect(await fs.readFile(memoryPath, "utf8")).toBe("Fremd geschrieben");
    const after = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(after.memory).toBe("Fremd geschrieben");
  });

  it("surfaces pending delegation cleanup persistence failures and retries after restart (W59)", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const member = await saveAgent(h, makeAgent({ name: "Member" }));
    const team = await saveTeam(h, "Delta", [lead.id, member.id], lead.id);
    const stale = "session-cleanup-pending";
    const diskAgents = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
    const diskTeams = await fs.readFile(path.join(h.dataDir, "teams.json"), "utf8");
    const cleanup = {
      version: 1,
      items: [{ sessionID: stale, teamId: team.id, memberId: member.id, createdAt: 1 }],
    };
    const sessions = [
      {
        id: stale,
        agent: member.id,
        title: "Pending",
        location: { directory: "/tmp" },
        metadata: { agentSidebarDelegation: true, agentSidebarTeamId: team.id },
      },
    ];
    await h.cleanup();
    harness = undefined;
    let failedPersist = false;
    let h2: Harness | undefined;
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (!failedPersist && String(to).endsWith("/delegation-cleanups.json")) {
          failedPersist = true;
          throw new Error("Cleanup-Datei kaputt");
        }
        return original(from, to);
      },
      async () => {
        h2 = await createHarness({
          files: { "agents.json": diskAgents, "teams.json": diskTeams, "delegation-cleanups.json": JSON.stringify(cleanup) },
          sessions,
        });
      },
    );
    harness = h2!;
    expect(failedPersist).toBe(true);
    expect(h2!.sessions.has(stale)).toBe(false);
    const listed = (await h2!.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((item) => item.kind === "delegation" && item.id === stale)).toBe(true);
    const pendingAfterFail = JSON.parse(await fs.readFile(path.join(h2!.dataDir, "delegation-cleanups.json"), "utf8"));
    expect(pendingAfterFail.items).toHaveLength(1);
    await h2!.cleanup();
    harness = undefined;
    const h3 = await createHarness({
      files: {
        "agents.json": diskAgents,
        "teams.json": diskTeams,
        "delegation-cleanups.json": JSON.stringify(pendingAfterFail),
      },
    });
    harness = h3;
    const cleaned = JSON.parse(await fs.readFile(path.join(h3.dataDir, "delegation-cleanups.json"), "utf8"));
    expect(cleaned.items).toHaveLength(0);
  });

  it("coordinates message writes with team deletion and does not recreate the team directory (W61)", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const team = await saveTeam(h, "Omega", [lead.id], lead.id);
    const leadSession = await teamSession(h, team.id);
    const messagesPath = path.join(h.dataDir, "teams", team.id, "MESSAGES.md");
    let armed = false;
    let enteredResolve: () => void = () => undefined;
    const entered = new Promise<void>((resolve) => (enteredResolve = resolve));
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => (release = resolve));
    let result: any;
    await withFsPatch(
      "readFile",
      (original) => async (file, ...args) => {
        if (armed && String(file) === messagesPath) {
          armed = false;
          enteredResolve();
          await gate;
        }
        return original(file, ...args);
      },
      async () => {
        armed = true;
        const writing = h.tool("team_message", { message: "Während Löschung" }, { sessionID: leadSession, agent: lead.id });
        await entered;
        const removing = h.rpc("removeTeam", { id: team.id });
        release();
        await removing;
        result = await writing;
      },
    );
    // With W69 coordination the message write completes before the queued team deletion.
    expect(result.content).toMatch(/Nachricht an Team wurde im Team-Protokoll gespeichert/);
    await expect(fs.access(path.join(h.dataDir, "teams", team.id))).rejects.toThrow();
  });

  it("keeps an incomplete new agent in an open journal when skill and automation cleanup both fail (W62)", async () => {
    const h = await createHarness();
    harness = h;
    const skillA = { id: "skill-a", name: "A", description: "d", content: "A" };
    const skillB = { id: "skill-b", name: "B", description: "d", content: "Inhalt B" };
    h.failNextAutomationDelete(new Error("Automation hängt"));
    let writeFailed = false;
    await withFsPatch(
      "writeFile",
      (original) => async (target, ...args) => {
        if (!writeFailed && String(target).includes("/skill-b/SKILL.md")) {
          writeFailed = true;
          throw new Error("Skill B kaputt");
        }
        return original(target, ...args);
      },
      async () => {
        await expect(
          saveAgent(h, makeAgent({ name: "Kombi", memory: "M", customSkills: [skillA, skillB], routine: makeRoutine(true) })),
        ).rejects.toThrow(/Reparaturfall/);
      },
    );
    expect(writeFailed).toBe(true);
    expect(((await h.rpc("list")) as unknown as ListResult).agents).toHaveLength(0);
    expect(h.automations.size).toBe(1);
    const journals = await readJournals(h);
    expect(Object.keys(journals)).toHaveLength(1);
    const journal = JSON.parse(Object.values(journals)[0]);
    expect(journal.createdRecord?.name).toBe("Kombi");
    expect(journal.newAutomationId).toBeTruthy();
    const beforeBlocked = h.createdAutomations.length;
    await expect(saveAgent(h, makeAgent({ name: "Kombi", customSkills: [skillA, skillB] }))).rejects.toThrow(/offenen Routine-Reparaturfall/);
    expect(h.createdAutomations.length).toBe(beforeBlocked);
    const sessions = snapshotSessions(h);
    const automations = snapshotAutomations(h);
    await h.cleanup();
    harness = undefined;

    const h2 = await createHarness({
      files: { [`routine-journals/${Object.keys(journals)[0]}`]: Object.values(journals)[0] },
      automations,
      sessions,
    });
    harness = h2;
    const listed2 = (await h2.rpc("list")) as unknown as ListResult;
    // K58: a new agent with memory/skills must not be partially activated after restart.
    expect(listed2.agents).toHaveLength(0);
    expect(listed2.repairs?.some((item) => item.kind === "routine")).toBe(true);
    expect(Object.keys(await readJournals(h2))).toHaveLength(1);
    expect(h2.automations.size).toBe(1);
    const journal2 = await readJournals(h2);
    const automations2 = snapshotAutomations(h2);
    const sessions2 = snapshotSessions(h2);
    await expect(h2.rpc("list")).resolves.toBeTruthy();
    await h2.cleanup();
    harness = undefined;
    const h3 = await createHarness({
      files: { [`routine-journals/${Object.keys(journal2)[0]}`]: Object.values(journal2)[0] },
      automations: automations2,
      sessions: sessions2,
    });
    harness = h3;
    expect(((await h3.rpc("list")) as unknown as ListResult).agents).toHaveLength(0);
    expect(Object.keys(await readJournals(h3))).toHaveLength(1);
    expect(h3.automations.size).toBe(1);
  });

  it("reports both the activation and backup-restore failure when swapping skills fails twice (W63)", async () => {
    const h = await createHarness();
    harness = h;
    const oldSkill = { id: "alt", name: "Alt", description: "d", content: "Alter Inhalt" };
    const agent = await saveAgent(h, makeAgent({ name: "SwapFail", customSkills: [oldSkill], memory: "Alt" }));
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
          saveExisting(h, agent.id, makeAgent({ name: "SwapFail", customSkills: [{ ...oldSkill, content: "Neu" }], memory: "Neu" })),
        ).rejects.toThrow(/Rücknahme der Sicherung/);
      },
    );
    expect(activationFailed).toBe(true);
    expect(restoreFailed).toBe(true);
    const skillsRoot = path.join(h.dataDir, "skills");
    const entries = await fs.readdir(skillsRoot);
    const backup = entries.find((entry) => entry.startsWith(".backup-"));
    expect(backup).toBeTruthy();
    expect(await fs.readFile(path.join(skillsRoot, backup!, "alt", "SKILL.md"), "utf8")).toContain("Alter Inhalt");
    const after = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(after.memory).toBe("Alt");
  });
});
