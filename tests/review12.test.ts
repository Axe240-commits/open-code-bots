import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { AgentInput, AgentView, ListResult, TeamView } from "../src/types.js";
import { createHarness, type Harness } from "./harness.js";
import { keepSingleRoutine } from "./single-routine.js";

// The code for the single routine from before the list; see src/single-routine.ts.
keepSingleRoutine([
  "K57 preserves previous chats for a legacy replacement-id-only journal and detects a conflicting active automation",
  "K58 keeps a new agent with memory/skills out of regular persistence through foreign saves and restarts",
  "K59 keeps the journal open when automation creation is ambiguous and the confirmation list fails",
  "K60 rejects routine recovery and removal when any expected automation criterion differs",
  "W89 marks a successful routine journal completed so a failed removal does not block after restart",
]);

let _harness: Harness | undefined;
const activeHarnesses = new Set<Harness>();
async function newHarness(options: any = {}): Promise<Harness> {
  const h = await createHarness(options);
  activeHarnesses.add(h);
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
      // best effort cleanup
    }
  }
  _harness = undefined;
});
async function dataFiles(h: Harness): Promise<Record<string, string>> {
  const root = h.dataDir;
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
  await walk(root, "");
  return result;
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
async function ensureChat(h: Harness, id: string): Promise<string> {
  return ((await h.rpc("ensureSession", { id })) as { sessionID: string }).sessionID;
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
function snapshots(h: Harness) {
  return {
    sessions: Array.from(h.sessions.values()).map((item) => JSON.parse(JSON.stringify(item))),
    automations: Array.from(h.automations.values()).map((item) => JSON.parse(JSON.stringify(item))),
  };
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
async function readJournal(h: Harness): Promise<{ names: string[]; text: string }> {
  const dir = path.join(h.dataDir, "routine-journals");
  const names = await fs.readdir(dir).catch(() => [] as string[]);
  const text = names[0] ? await fs.readFile(path.join(dir, names[0]), "utf8") : "";
  return { names, text };
}

describe("K53/K54/K55 agent session ownership and journal binding", () => {
  it("refuses regular agent operations that reference another agent's session", async () => {
    const h = await newHarness();
    _harness = h;
    const a = await saveAgent(h, makeAgent({ name: "AgentA", routine: makeRoutine(true) }));
    const b = await saveAgent(h, makeAgent({ name: "AgentB", routine: makeRoutine(true) }));
    const sessionB = String(b.sessionID);
    const agentsPath = path.join(h.dataDir, "agents.json");
    const agentsData = JSON.parse(await fs.readFile(agentsPath, "utf8"));
    agentsData.agents.find((item: any) => item.id === a.id).sessionID = sessionB;
    await fs.writeFile(agentsPath, JSON.stringify(agentsData), "utf8");
    const { sessions, automations } = snapshots(h);
    const titleBefore = h.sessions.get(sessionB)?.title;
    const modelBefore = h.sessions.get(sessionB)?.model;
    await closeHarness(h);
    _harness = undefined;
    const h2 = await newHarness({
      files: { "agents.json": JSON.stringify(agentsData) },
      sessions,
      automations,
    });
    _harness = h2;
    await expect(
      saveExisting(h2, a.id, makeAgent({ name: "AgentA2", routine: makeRoutine(true) })),
    ).rejects.toThrow(/nicht als eigener Agentenchat bestätigt/);
    await expect(h2.rpc("run", { id: a.id, prompt: "Fremd" })).rejects.toThrow(/nicht als eigener Agentenchat bestätigt/);
    await expect(h2.rpc("ensureSession", { id: a.id })).rejects.toThrow(/nicht als eigener Agentenchat bestätigt/);
    await expect(h2.rpc("newChat", { id: a.id })).rejects.toThrow(/nicht als eigener Agentenchat bestätigt/);
    expect(h2.sessions.get(sessionB)?.agent).toBe(b.id);
    expect(h2.sessions.get(sessionB)?.title).toBe(titleBefore);
    expect(h2.sessions.get(sessionB)?.model).toEqual(modelBefore);
    expect(h2.sessions.get(sessionB)?.messages ?? []).toHaveLength(0);
  });

  it("rejects team journal automation deletions and mismatched handoff/session steps", async () => {
    const lead = storedAgent("lead-r12", "Lead");
    const member = storedAgent("member-r12", "Member", { sessionID: "session-member" });
    const team = {
      id: "team-r12",
      name: "Team",
      emoji: "👥",
      color: "#a78bfa",
      description: "",
      goal: "",
      memberIDs: [lead.id, member.id],
      leadID: lead.id,
      directory: null,
      created: 1,
      updated: 1,
      sessionID: "session-team-r12",
      sessionDirectory: null,
    };
    const txId = "tx-team-auto-delete";
    const intent = {
      version: 2,
      txId,
      kind: "team",
      id: team.id,
      createdAt: 1,
      phase: "preparing",
      entries: [],
      deletedSessions: [],
      automationDeletes: [{ automationId: "aut-foreign", state: "planned" }],
      teamSnapshots: [team],
    };
    const originalText = JSON.stringify(intent, null, 2);
    const h = await newHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [lead, member] }),
        "teams.json": JSON.stringify({ version: 1, teams: [] }),
        [`deletion-intents/${txId}.json`]: originalText,
      },
      automations: [
        {
          id: "aut-foreign",
          name: "Agent-Routine: Lead",
          status: "active",
          trigger: { type: "cron", cron: "0 9 * * *" },
          action: { type: "prompt", prompt: "Ausführen", to: { session: "session-member" } },
        },
      ],
    });
    _harness = h;
    expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((item) => /widersprechen/i.test(item.label))).toBe(true);
    expect(h.automations.has("aut-foreign")).toBe(true);
    expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${txId}.json`), "utf8")).toBe(originalText);

    const tx2 = "tx-agent-wrong-handoff";
    const intent2 = {
      version: 2,
      txId: tx2,
      kind: "agent",
      id: lead.id,
      createdAt: 1,
      phase: "preparing",
      entries: [],
      deletedSessions: [],
      teamSnapshots: [team],
      agentSnapshot: lead,
      handoffSteps: [
        {
          teamId: team.id,
          sessionID: "session-team-r12",
          fromAgentId: lead.id,
          toAgentId: "wrong-successor",
          previousInstruction: null,
          previousInstructionPresent: false,
          previousPermissions: null,
          previousTitle: null,
          state: "confirmed",
        },
      ],
    };
    const original2 = JSON.stringify(intent2, null, 2);
    const h2 = await newHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [lead, member] }),
        "teams.json": JSON.stringify({ version: 1, teams: [team] }),
        [`deletion-intents/${tx2}.json`]: original2,
      },
      sessions: [
        {
          id: team.sessionID,
          agent: lead.id,
          title: "Team",
          metadata: { agentSidebarTeamId: team.id },
          location: { directory: "/tmp" },
        },
      ],
    });
    _harness = h2;
    expect(((await h2.rpc("list")) as unknown as ListResult).repairs?.some((item) => /widersprechen/i.test(item.label))).toBe(true);
    expect(h2.sessions.get(team.sessionID)?.agent).toBe(lead.id);
    expect(await fs.readFile(path.join(h2.dataDir, "deletion-intents", `${tx2}.json`), "utf8")).toBe(original2);
  });

  it("preserves a damaged original journal byte-for-byte when data files are missing and across restarts", async () => {
    const lead = storedAgent("lead-k55", "Lead");
    const member = storedAgent("member-k55", "Member");
    const team = {
      id: "team-k55",
      name: "K55",
      emoji: "👥",
      color: "#a78bfa",
      description: "",
      goal: "",
      memberIDs: [lead.id, member.id],
      leadID: lead.id,
      directory: null,
      created: 1,
      updated: 1,
      sessionID: "session-k55",
      sessionDirectory: null,
    };
    const txId = "tx-k55-damaged";
    const intent = {
      version: 2,
      txId,
      kind: "agent",
      id: lead.id,
      createdAt: 1,
      phase: "preparing",
      entries: [],
      deletedSessions: [],
      replacementAutomationId: null,
      replacementSnapshot: null,
      agentSnapshot: lead,
      teamSnapshots: [
        team,
        { ...team, id: "team-k55-bad", memberIDs: "kaputt", leadID: "missing" },
      ],
    };
    const originalText = JSON.stringify(intent, null, 2);
    const files = { [`deletion-intents/${txId}.json`]: originalText };
    let h = await newHarness({ files });
    _harness = h;
    expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((item) => /ungültig/i.test(item.label))).toBe(true);
    expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${txId}.json`), "utf8")).toBe(originalText);
    const actualFiles = await dataFiles(h);
    await closeHarness(h);
    _harness = undefined;
    h = await newHarness({ files: actualFiles });
    _harness = h;
    expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((item) => item.kind === "deletion")).toBe(true);
    expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${txId}.json`), "utf8")).toBe(originalText);
  });
});

describe("K57/K58/K59/K60/K61 legacy, early errors and automation/session validation", () => {
  it("K57 preserves previous chats for a legacy replacement-id-only journal and detects a conflicting active automation", async () => {
    const h1 = await newHarness();
    _harness = h1;
    const agent = await saveAgent(h1, makeAgent({ name: "LegacyHistory", memory: "Mem", routine: makeRoutine(true) }));
    await ensureChat(h1, agent.id);
    await h1.rpc("newChat", { id: agent.id });
    const newer = await ensureChat(h1, agent.id);
    await h1.rpc("newChat", { id: agent.id });
    await ensureChat(h1, agent.id);
    const diskAgents = await fs.readFile(path.join(h1.dataDir, "agents.json"), "utf8");
    const diskMemory = await fs.readFile(path.join(h1.dataDir, "memory", `${agent.id}.md`), "utf8");
    const record = JSON.parse(diskAgents).agents[0];
    expect(record.previousSessions.length).toBeGreaterThanOrEqual(2);
    await closeHarness(h1);
    _harness = undefined;

    const newSession = "session-legacy-new";
    const txId = "tx-k57-legacy";
    const intent = {
      version: 2,
      txId,
      kind: "agent",
      id: agent.id,
      createdAt: 1,
      phase: "preparing",
      entries: [],
      deletedSessions: [record.sessionID],
      replacementAutomationId: "aut-legacy-new",
    };
    const replacement = {
      id: "aut-legacy-new",
      name: `Agent-Routine: ${record.name}`,
      status: "active",
      trigger: { type: "cron", cron: "0 9 * * *" },
      action: { type: "prompt", prompt: "Routine ausführen", to: { session: newSession } },
    };
    const h2 = await newHarness({
      files: {
        "agents.json": diskAgents,
        [`memory/${agent.id}.md`]: diskMemory,
        [`deletion-intents/${txId}.json`]: JSON.stringify(intent),
      },
      automations: [replacement],
      sessions: [
        { id: newSession, agent: agent.id, title: "Neu", metadata: {}, location: { directory: "/tmp" } },
      ],
      reservedAutomationIDs: ["aut-legacy-new"],
      reservedSessionIDs: [newSession],
    });
    _harness = h2;
    const view = (await h2.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(view.sessionID).toBe(newSession);
    expect(view.previousSessions).toEqual(expect.arrayContaining(record.previousSessions));
    expect(view.routine?.automationId).toBe("aut-legacy-new");
    expect(await fs.readdir(path.join(h2.dataDir, "deletion-intents"))).toEqual([]);
    const { sessions, automations } = snapshots(h2);
    await closeHarness(h2);
    _harness = undefined;

    const conflictingSession = "session-legacy-conflict";
    const h3 = await newHarness({
      files: {
        "agents.json": diskAgents,
        [`memory/${agent.id}.md`]: diskMemory,
        [`deletion-intents/${txId}.json`]: JSON.stringify(intent),
      },
      automations: [
        replacement,
        {
          id: "aut-other-active",
          name: `Agent-Routine: ${record.name}`,
          status: "active",
          trigger: { type: "cron", cron: "0 9 * * *" },
          action: { type: "prompt", prompt: "Routine ausführen", to: { session: record.sessionID } },
        },
      ],
      sessions: [
        { id: newSession, agent: agent.id, title: "Neu", metadata: {}, location: { directory: "/tmp" } },
        { id: conflictingSession, agent: agent.id, title: "Neu", metadata: {}, location: { directory: "/tmp" } },
        { id: record.sessionID, agent: agent.id, title: "Alt", metadata: {}, location: { directory: "/tmp" } },
      ],
      reservedAutomationIDs: ["aut-legacy-new", "aut-other-active"],
    });
    _harness = h3;
    const view3 = (await h3.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(view3.routine?.automationId).not.toBe("aut-legacy-new");
    expect((await fs.readdir(path.join(h3.dataDir, "deletion-intents"))).length).toBe(1);
    void newer;
    void sessions;
    void automations;
  });

  it("K58 keeps a new agent with memory/skills out of regular persistence through foreign saves and restarts", async () => {
    const h = await newHarness();
    _harness = h;
    const skill = { id: "skill-a", name: "A", description: "d", content: "A" };
    let writes = 0;
    h.failNextAutomationDelete(new Error("Automation hängt"));
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (String(to).includes("/routine-journals/") && String(to).endsWith(".json")) {
          writes += 1;
          if (writes === 4) throw new Error("Journal nach Anlage kaputt");
        }
        return original(from, to);
      },
      async () => {
        await expect(
          saveAgent(
            h,
            makeAgent({ name: "EarlyNew", memory: "M", customSkills: [skill], routine: makeRoutine(true) }),
          ),
        ).rejects.toThrow(/Routine konnte nicht angelegt werden/);
      },
    );
    expect(writes).toBeGreaterThanOrEqual(4);
    const journal = await readJournal(h);
    expect(journal.names).toHaveLength(1);
    expect(JSON.parse(journal.text).incompleteConfig).toBe(true);
    const other = await saveAgent(h, makeAgent({ name: "FremdSave", memory: "Frei" }));
    expect(other.name).toBe("FremdSave");
    const diskAgents = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
    expect(diskAgents).toContain("FremdSave");
    expect(diskAgents).not.toContain("EarlyNew");
    const { sessions, automations } = snapshots(h);
    const earlyID = String(JSON.parse(journal.text).createdRecord?.id ?? "");
    expect(earlyID).toBeTruthy();
    const filesH = await dataFiles(h);
    expect(filesH["agents.json"]).toBe(diskAgents);
    await closeHarness(h);
    _harness = undefined;

    let h2 = await newHarness({
      files: filesH,
      sessions,
      automations,
    });
    await expect(fs.access(path.join(h2.dataDir, "memory", `${earlyID}.md`))).rejects.toThrow();
    await expect(fs.access(path.join(h2.dataDir, "skills", earlyID))).rejects.toThrow();
    expect(((await h2.rpc("get", { id: other.id })) as unknown as AgentView).memory).toBe("Frei");
    _harness = h2;
    const agents2 = ((await h2.rpc("list")) as unknown as ListResult).agents;
    expect(agents2.some((item) => item.name === "EarlyNew")).toBe(false);
    expect(agents2.some((item) => item.name === "FremdSave")).toBe(true);
    expect((await h2.rpc("list")).repairs?.some((item: any) => item.kind === "routine")).toBe(true);
    const secondSave = await saveAgent(h2, makeAgent({ name: "ZweiterFremd", routine: null }));
    expect(secondSave.name).toBe("ZweiterFremd");
    const disk2 = await fs.readFile(path.join(h2.dataDir, "agents.json"), "utf8");
    const j2 = await readJournal(h2);
    expect(disk2).not.toContain("EarlyNew");
    expect(j2.names).toHaveLength(1);
    const sessions2 = snapshots(h2).sessions;
    const automations2 = snapshots(h2).automations;
    const filesH2 = await dataFiles(h2);
    await closeHarness(h2);
    _harness = undefined;
    h2 = await newHarness({
      files: filesH2,
      sessions: sessions2,
      automations: automations2,
    });
    _harness = h2;
    expect(((await h2.rpc("list")) as unknown as ListResult).agents.some((item) => item.name === "EarlyNew")).toBe(false);
    expect((await h2.rpc("list")).repairs?.some((item: any) => item.kind === "routine")).toBe(true);
    await expect(fs.access(path.join(h2.dataDir, "memory", `${earlyID}.md`))).rejects.toThrow();
    await expect(fs.access(path.join(h2.dataDir, "skills", earlyID))).rejects.toThrow();
    expect(disk2).not.toContain("EarlyNew");
  });

  it("K59 keeps the journal open when automation creation is ambiguous and the confirmation list fails", async () => {
    const h = await newHarness();
    _harness = h;
    const originalCreate = h.ctx.experimental.automation.create;
    let injected = false;
    h.ctx.experimental.automation.create = async (input: any) => {
      const created = await originalCreate(input);
      if (!injected) {
        injected = true;
        h.failNextAutomationList(new Error("Liste kaputt"));
        throw new Error("Antwort verloren");
      }
      return created;
    };
    await expect(
      saveAgent(h, makeAgent({ name: "AmbigList", routine: makeRoutine(true), memory: "" })),
    ).rejects.toThrow(/Routine konnte nicht angelegt werden|Ausgang/);
    expect(injected).toBe(true);
    const journal = await readJournal(h);
    expect(journal.names).toHaveLength(1);
    expect(JSON.parse(journal.text).incompleteConfig).toBe(true);
    expect(h.automations.size).toBe(1);
    const agentsDisk = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8").catch(() => null);
    if (agentsDisk !== null) expect(agentsDisk).not.toContain("AmbigList");
    const { sessions, automations } = snapshots(h);
    const filesH = await dataFiles(h);
    await closeHarness(h);
    _harness = undefined;
    const duplicateAutomation = {
      ...automations[0],
      id: "aut-k59-duplicate",
    };
    const h2 = await newHarness({
      files: filesH,
      sessions,
      automations: [...automations, duplicateAutomation],
    });
    _harness = h2;
    const listed = (await h2.rpc("list")) as unknown as ListResult;
    expect(listed.agents.some((item) => item.name === "AmbigList")).toBe(false);
    expect(listed.repairs?.some((item) => item.kind === "routine")).toBe(true);
    expect(h2.automations.size).toBe(2);
    expect(h2.createdAutomations).toHaveLength(0);
    const filesH2 = await dataFiles(h2);
    const sessions2 = snapshots(h2).sessions;
    const automations2 = snapshots(h2).automations;
    await closeHarness(h2);
    _harness = undefined;
    const h3 = await newHarness({ files: filesH2, sessions: sessions2, automations: automations2 });
    _harness = h3;
    expect(((await h3.rpc("list")) as unknown as ListResult).repairs?.some((item) => item.kind === "routine")).toBe(true);
    expect(h3.automations.size).toBe(2);
    expect(h3.createdAutomations).toHaveLength(0);
  });

  it("K60 rejects routine recovery and removal when any expected automation criterion differs", async () => {
    const h1 = await newHarness();
    _harness = h1;
    const agent = await saveAgent(h1, makeAgent({ name: "Mismatch", routine: makeRoutine(true, "0 9 * * *", "Alt") }));
    const automationID = String(agent.routine?.automationId);
    const diskAgents = await fs.readFile(path.join(h1.dataDir, "agents.json"), "utf8");
    const sessions = snapshots(h1).sessions;
    await closeHarness(h1);
    _harness = undefined;
    const txId = "tx-k60-mismatch";
    const journal = {
      version: 3,
      txId,
      agentId: agent.id,
      createdAt: 1,
      oldRecord: { sessionID: agent.sessionID, sessionDirectory: agent.sessionDirectory, previousSessions: [], routine: null, name: "Mismatch" },
      newRecord: {
        sessionID: agent.sessionID,
        sessionDirectory: agent.sessionDirectory,
        previousSessions: [],
        routine: { enabled: true, trigger: { type: "cron", cron: "0 9 * * *" }, prompt: "Neu", automationId: null },
        name: "Mismatch",
      },
      oldAutomationId: null,
      newAutomationId: automationID,
      createdRecord: null,
      recoveredOldAutomationId: null,
    };
    const baseAutomation = {
      id: automationID,
      name: "Agent-Routine: Mismatch",
      status: "active",
      trigger: { type: "cron", cron: "0 9 * * *" },
      action: { type: "prompt", prompt: "Neu", to: { session: agent.sessionID } },
    };
    const mismatches: Array<{ name: string; automation: Record<string, any> }> = [
      { name: "name only", automation: { ...baseAutomation, name: "Agent-Routine: Anderer" } },
      {
        name: "prompt only",
        automation: { ...baseAutomation, action: { type: "prompt", prompt: "FALSCH", to: { session: agent.sessionID } } },
      },
      { name: "trigger only", automation: { ...baseAutomation, trigger: { type: "cron", cron: "0 8 * * *" } } },
      { name: "paused only", automation: { ...baseAutomation, status: "paused" } },
      {
        name: "target session only",
        automation: { ...baseAutomation, action: { type: "prompt", prompt: "Neu", to: { session: "session-other" } } },
      },
    ];
    for (const mismatch of mismatches) {
      const h2 = await newHarness({
        files: { "agents.json": diskAgents, [`routine-journals/${txId}.json`]: JSON.stringify(journal) },
        automations: [mismatch.automation],
        sessions,
        reservedAutomationIDs: [automationID],
      });
      _harness = h2;
      const view = (await h2.rpc("get", { id: agent.id })) as unknown as AgentView;
      expect(view.routine?.prompt).toBe("Alt");
      expect(view.routine?.automationId).toBe(automationID);
      expect(await fs.readdir(path.join(h2.dataDir, "routine-journals"))).toEqual([`${txId}.json`]);
      expect(h2.automations.has(automationID)).toBe(true);
      expect(mismatch.name).toBeTruthy();
      await closeHarness(h2);
      _harness = undefined;
    }

    const h3 = await newHarness({
      files: { "agents.json": diskAgents },
      automations: [
        {
          id: automationID,
          name: "Agent-Routine: Anderer",
          status: "active",
          trigger: { type: "cron", cron: "0 9 * * *" },
          action: { type: "prompt", prompt: "FALSCH", to: { session: agent.sessionID } },
        },
      ],
      sessions,
    });
    _harness = h3;
    await expect(h3.rpc("remove", { id: agent.id })).rejects.toThrow(/Pausenzustand|nicht als Routine|nicht bestätigt/);
    expect(h3.automations.has(automationID)).toBe(true);
  });

  it("K61 rejects a recovered delegation session with wrong metadata and an incomplete cursor loop", async () => {
    const h = await newHarness();
    _harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const member = await saveAgent(h, makeAgent({ name: "Member" }));
    const team = await saveTeam(h, "K61", [lead.id, member.id], lead.id);
    const leadSession = await teamSession(h, team.id);
    const originalCreate = h.ctx.session.create;
    h.ctx.session.create = async (input: any) => {
      const created = await originalCreate(input);
      const info = created?.data ?? created;
      if (info?.metadata?.agentSidebarDelegation === true) {
        info.metadata = { ...info.metadata, agentSidebarTeamId: "fremdes-team" };
      }
      return created;
    };
    const result = await h.tool(
      "team_delegate",
      { member: "Member", task: "Falsche Metadaten" },
      { sessionID: leadSession, agent: lead.id },
    );
    expect(result.content).toMatch(/nicht als temporäre Session|nicht bestätigt/);
    const pendingFile = JSON.parse(await fs.readFile(path.join(h.dataDir, "delegation-cleanups.json"), "utf8"));
    expect(pendingFile.pending?.length ?? 0).toBeGreaterThan(0);
    h.ctx.session.create = originalCreate;
    expect(Array.from(h.sessions.values()).some((session) => session.metadata?.agentSidebarDelegation === true && session.metadata?.agentSidebarTeamId === "fremdes-team")).toBe(true);

    const pendingId = "delegation-loop";
    const lead2 = storedAgent("lead-loop", "Lead");
    const member2 = storedAgent("member-loop", "Member");
    const team2 = {
      id: "team-loop",
      name: "Loop",
      emoji: "👥",
      color: "#a78bfa",
      description: "",
      goal: "",
      memberIDs: [lead2.id, member2.id],
      leadID: lead2.id,
      directory: null,
      created: 1,
      updated: 1,
      sessionID: null,
      sessionDirectory: null,
    };
    await closeHarness(h);
    _harness = undefined;
    const h2 = await newHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [lead2, member2] }),
        "teams.json": JSON.stringify({ version: 1, teams: [team2] }),
        "delegation-cleanups.json": JSON.stringify({
          version: 1,
          items: [],
          pending: [{ pendingId, teamId: team2.id, memberId: member2.id, createdAt: 1 }],
        }),
      },
      sessions: [
        {
          id: "session-loop",
          agent: member2.id,
          title: "Delegation",
          metadata: {
            agentSidebarDelegation: true,
            agentSidebarTeamId: team2.id,
            agentSidebarDelegationPendingId: pendingId,
          },
          location: { directory: "/tmp" },
        },
      ],
      sessionListPageSize: 1,
      sessionListLoop: true,
    });
    _harness = h2;
    expect(h2.sessions.has("session-loop")).toBe(true);
    const listed = (await h2.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((item) => item.kind === "delegation" && item.id === pendingId)).toBe(true);
  });
});

describe("W88/W89/W90/W91/W92/W93/W94 recovery and host value fidelity", () => {
  it("W88 clears a real committed agent deletion journal even though the deleted agent is absent from snapshot members", async () => {
    const h1 = await newHarness();
    _harness = h1;
    const lead = await saveAgent(h1, makeAgent({ name: "W88Lead" }));
    const member = await saveAgent(h1, makeAgent({ name: "W88Member" }));
    const team = await saveTeam(h1, "W88Team", [lead.id, member.id], lead.id);
    const chat = await teamSession(h1, team.id);
    let removeFailedJournal = false;
    await withFsPatch(
      "rm",
      (original) => async (file, options) => {
        if (
          !removeFailedJournal &&
          String(file).includes("/deletion-intents/") &&
          String(file).endsWith(".json")
        ) {
          removeFailedJournal = true;
          throw new Error("Journalbereinigung kaputt");
        }
        return original(file, options);
      },
      async () => {
        await expect(h1.rpc("remove", { id: lead.id })).resolves.toEqual({});
      },
    );
    expect(removeFailedJournal).toBe(true);
    const intentFiles = await fs.readdir(path.join(h1.dataDir, "deletion-intents"));
    expect(intentFiles).toHaveLength(1);
    const committedJournal = JSON.parse(
      await fs.readFile(path.join(h1.dataDir, "deletion-intents", intentFiles[0]), "utf8"),
    );
    expect(committedJournal.phase).toBe("committed");
    expect(committedJournal.teamSnapshots[0].memberIDs).toEqual([lead.id, member.id]);
    const files = await dataFiles(h1);
    const sessions = snapshots(h1).sessions;
    const automations = snapshots(h1).automations;
    await closeHarness(h1);
    _harness = undefined;

    const h2 = await newHarness({ files, sessions, automations });
    _harness = h2;
    const listed = (await h2.rpc("list")) as unknown as ListResult;
    expect(listed.agents.some((item) => item.id === lead.id)).toBe(false);
    expect(listed.teams.find((item) => item.id === team.id)?.memberIDs).toEqual([member.id]);
    expect(h2.sessions.has(chat)).toBe(true);
    expect(h2.sessions.get(chat)?.agent).toBe(member.id);
    expect(await fs.readdir(path.join(h2.dataDir, "deletion-intents"))).toEqual([]);
    const files2 = await dataFiles(h2);
    const sessions2 = snapshots(h2).sessions;
    const automations2 = snapshots(h2).automations;
    await closeHarness(h2);
    _harness = undefined;
    const h3 = await newHarness({ files: files2, sessions: sessions2, automations: automations2 });
    _harness = h3;
    expect(await fs.readdir(path.join(h3.dataDir, "deletion-intents")).catch(() => [])).toEqual([]);
    expect(h3.sessions.has(chat)).toBe(true);
  });

  it("W89 marks a successful routine journal completed so a failed removal does not block after restart", async () => {
    const h = await newHarness();
    _harness = h;
    let failedRemove = false;
    await withFsPatch(
      "rm",
      (original) => async (file, options) => {
        if (!failedRemove && String(file).includes("/routine-journals/") && String(file).endsWith(".json")) {
          failedRemove = true;
          throw new Error("Journalentsorgung kaputt");
        }
        return original(file, options);
      },
      async () => {
        const agent = await saveAgent(
          h,
          makeAgent({
            name: "DoneRoutine",
            memory: "M",
            customSkills: [{ id: "done-skill", name: "Done", description: "d", content: "Inhalt" }],
            routine: makeRoutine(true),
          }),
        );
        expect(agent.routine?.automationId).toBeTruthy();
      },
    );
    expect(failedRemove).toBe(true);
    const journal = await readJournal(h);
    expect(journal.names).toHaveLength(1);
    expect(JSON.parse(journal.text).completed).toBe(true);
    const listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((item) => item.kind === "routine")).toBe(false);
    const files = await dataFiles(h);
    const sessions = snapshots(h).sessions;
    const automations = snapshots(h).automations;
    await closeHarness(h);
    _harness = undefined;
    const h2 = await newHarness({ files, sessions, automations });
    _harness = h2;
    const listed2 = (await h2.rpc("list")) as unknown as ListResult;
    expect(listed2.repairs?.some((item) => item.kind === "routine")).toBe(false);
    expect(await fs.readdir(path.join(h2.dataDir, "routine-journals")).catch(() => [])).toEqual([]);
    const agents = listed2.agents;
    const saved = agents.find((item) => item.name === "DoneRoutine");
    expect(saved?.memory).toBe("M");
    expect(saved?.customSkills.map((skill) => skill.id)).toEqual(["done-skill"]);
    expect(await fs.readFile(path.join(h2.dataDir, "memory", `${saved!.id}.md`), "utf8")).toBe("M");
    expect(await fs.readFile(path.join(h2.dataDir, "skills", saved!.id, "done-skill", "SKILL.md"), "utf8")).toContain(
      "Inhalt",
    );
  });

  it("W90 restores real permissions, arbitrary JSON instructions and custom titles without startup overwrite", async () => {
    const lead = storedAgent("lead-w90", "Lead");
    const member = storedAgent("member-w90", "Member");
    const team = {
      id: "team-w90",
      name: "W90",
      emoji: "👥",
      color: "#a78bfa",
      description: "",
      goal: "",
      memberIDs: [lead.id, member.id],
      leadID: lead.id,
      directory: null,
      created: 1,
      updated: 1,
      sessionID: "session-w90",
      sessionDirectory: null,
    };
    const customPermissions = [{ action: "read", resource: "custom.json", effect: "allow" as const }];
    const customInstruction = { type: "rules", values: ["A", "B"], nested: { count: 2 } };
    const txId = "tx-w90-restore";
    const intent = {
      version: 2,
      txId,
      kind: "agent",
      id: lead.id,
      createdAt: 1,
      phase: "preparing",
      entries: [],
      deletedSessions: [],
      teamSnapshots: [team],
      agentSnapshot: lead,
      sessionUpdates: [
        {
          teamId: team.id,
          sessionID: team.sessionID,
          previousInstruction: customInstruction,
          previousInstructionPresent: true,
          previousPermissions: customPermissions,
          previousTitle: "Individueller Teamtitel",
          state: "confirmed",
        },
      ],
    };
    const h = await newHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [lead, member] }),
        "teams.json": JSON.stringify({ version: 1, teams: [team] }),
        [`deletion-intents/${txId}.json`]: JSON.stringify(intent),
      },
      sessions: [
        {
          id: team.sessionID,
          agent: lead.id,
          title: "Geändert",
          permissions: [{ action: "*", resource: "*", effect: "ask" }],
          metadata: { agentSidebarTeamId: team.id },
          location: { directory: "/tmp" },
        },
      ],
    });
    _harness = h;
    await new Promise((resolve) => setImmediate(resolve));
    await new Promise((resolve) => setImmediate(resolve));
    expect(h.sessions.get(team.sessionID)?.title).toBe("Individueller Teamtitel");
    expect(h.sessions.get(team.sessionID)?.permissions).toEqual(customPermissions);
    expect(h.instructions.get(`${team.sessionID}:agents-sidebar-team`)).toEqual(customInstruction);
    expect(await fs.readdir(path.join(h.dataDir, "deletion-intents"))).toEqual([]);
    const files = await dataFiles(h);
    const sessions = snapshots(h).sessions;
    await closeHarness(h);
    _harness = undefined;
    const h2 = await newHarness({ files, sessions });
    _harness = h2;
    await new Promise((resolve) => setImmediate(resolve));
    await new Promise((resolve) => setImmediate(resolve));
    expect(h2.sessions.get(team.sessionID)?.title).toBe("Individueller Teamtitel");
  });
});
