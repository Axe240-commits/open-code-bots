import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { AgentInput, AgentView, ListResult, TeamView } from "../src/types.js";
import { createHarness, type Harness } from "./harness.js";
import { keepSingleRoutine } from "./single-routine.js";

// The code for the single routine from before the list; see src/single-routine.ts.
keepSingleRoutine([
  "K50 accepts a legacy journal with only the replacement automation id when owner and signature match",
  "creates a restored old routine automation with the journaled original agent name after a rename",
  "does not adopt a legacy replacement automation with a foreign session or wrong signature",
  "keeps the early incomplete save journal open with old memory, skills and permissions after restart",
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
async function ensureChat(h: Harness, id: string): Promise<string> {
  return ((await h.rpc("ensureSession", { id })) as { sessionID: string }).sessionID;
}
type MutableFs = {
  rename: (...args: any[]) => Promise<any>;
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
async function intentTexts(h: Harness): Promise<string[]> {
  const dir = path.join(h.dataDir, "deletion-intents");
  const names = await fs.readdir(dir).catch(() => []);
  return Promise.all(names.filter((n) => n.endsWith(".json")).map((n) => fs.readFile(path.join(dir, n), "utf8")));
}

describe("K45 ownership before existing team chat mutations", () => {
  it("refuses lead handoff and instruction changes for a surviving team whose session is a regular lead chat", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const member = await saveAgent(h, makeAgent({ name: "Member" }));
    const team = await saveTeam(h, "Survives", [lead.id, member.id], lead.id);
    const regularSession = await ensureChat(h, lead.id);
    const teamsPath = path.join(h.dataDir, "teams.json");
    const teamsData = JSON.parse(await fs.readFile(teamsPath, "utf8"));
    teamsData.teams[0].sessionID = regularSession;
    await fs.writeFile(teamsPath, JSON.stringify(teamsData), "utf8");
    const files = {
      "agents.json": await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8"),
      "teams.json": JSON.stringify(teamsData),
    };
    const { sessions } = snapshots(h);
    await h.cleanup();
    harness = undefined;
    const h2 = await createHarness({ files, sessions });
    harness = h2;
    const beforeTitle = h2.sessions.get(regularSession)?.title;
    await expect(h2.rpc("remove", { id: lead.id })).rejects.toThrow(/nicht als Session dieses Teams bestätigt/);
    expect(h2.sessions.get(regularSession)?.agent).toBe(lead.id);
    expect(h2.sessions.get(regularSession)?.title).toBe(beforeTitle);
    expect(h2.instructions.get(`${regularSession}:agents-sidebar-team`)).toBeUndefined();
    await expect(
      h2.rpc("saveTeam", {
        id: team.id,
        input: { name: "Geändert", memberIDs: [lead.id, member.id], leadID: member.id },
      }),
    ).rejects.toThrow(/nicht als Session dieses Teams bestätigt/);
    await expect(h2.rpc("teamSession", { id: team.id })).rejects.toThrow(/nicht als Session dieses Teams bestätigt/);
    const listed = (await h2.rpc("list")) as unknown as ListResult;
    expect(listed.teams.find((item) => item.id === team.id)?.leadID).toBe(lead.id);
  });
});

describe("K46/K49 journal binding, damaged snapshots and stale team state", () => {
  it("keeps a journal whose session step references another team unchanged as a visible repair", async () => {
    const leadA = storedAgent("lead-a", "Lead A");
    const leadB = storedAgent("lead-b", "Lead B");
    const teamA = {
      id: "team-a",
      name: "A",
      emoji: "👥",
      color: "#a78bfa",
      description: "",
      goal: "",
      memberIDs: [leadA.id],
      leadID: leadA.id,
      directory: null,
      created: 1,
      updated: 1,
      sessionID: null,
      sessionDirectory: null,
    };
    const teamB = { ...teamA, id: "team-b", name: "B", memberIDs: [leadB.id], leadID: leadB.id, sessionID: "session-b" };
    const txId = "tx-binding-conflict";
    const intent = {
      version: 2,
      txId,
      kind: "team",
      id: teamA.id,
      createdAt: 1,
      phase: "preparing",
      entries: [],
      deletedSessions: [],
      sessionSteps: [{ sessionID: "session-b", ownerKind: "team", teamId: teamB.id, state: "planned" }],
      teamSnapshots: [teamA],
    };
    const originalText = JSON.stringify(intent, null, 2);
    const h = await createHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [leadA, leadB] }),
        "teams.json": JSON.stringify({ version: 1, teams: [teamA, teamB] }),
        [`deletion-intents/${txId}.json`]: originalText,
      },
      sessions: [
        {
          id: "session-b",
          agent: leadB.id,
          title: "B",
          metadata: { agentSidebarTeamId: teamB.id },
          location: { directory: "/tmp" },
        },
      ],
    });
    harness = h;
    const listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((item) => item.kind === "deletion" && /widersprechen/i.test(item.label))).toBe(true);
    expect(h.sessions.has("session-b")).toBe(true);
    expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${txId}.json`), "utf8")).toBe(originalText);
  });

  it("preserves a damaged journal byte-for-byte and refuses an independent stale team lead snapshot", async () => {
    const lead = storedAgent("lead-stale", "Lead");
    const member = storedAgent("member-stale", "Member");
    const removed = storedAgent("removed-stale", "Removed");
    const oldTeam = {
      id: "team-stale",
      name: "Team",
      emoji: "👥",
      color: "#a78bfa",
      description: "",
      goal: "",
      memberIDs: [lead.id, member.id, removed.id],
      leadID: lead.id,
      directory: null,
      created: 1,
      updated: 1,
      sessionID: null,
      sessionDirectory: null,
    };
    const newerTeam = { ...oldTeam, leadID: member.id };
    const txId = "tx-stale-team-only";
    const intent = {
      version: 2,
      txId,
      kind: "agent",
      id: removed.id,
      createdAt: 1,
      phase: "preparing",
      entries: [],
      deletedSessions: [],
      teamSnapshots: [oldTeam],
      agentSnapshot: removed,
    };
    const h = await createHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [lead, member, removed] }),
        "teams.json": JSON.stringify({ version: 1, teams: [newerTeam] }),
        [`deletion-intents/${txId}.json`]: JSON.stringify(intent),
      },
    });
    harness = h;
    const listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.teams.find((item) => item.id === oldTeam.id)?.leadID).toBe(member.id);
    expect(listed.repairs?.some((item) => item.kind === "deletion" && item.txId === txId)).toBe(true);
    expect(await intentTexts(h)).toHaveLength(1);
  });
});

describe("K47/K48 dependent bases and deleted previous chats", () => {
  it("keeps team memberships intact when agents.json is missing and blocks dependent team saves", async () => {
    const txId = "tx-agent-base-missing";
    const lead = storedAgent("bot-lead-k47", "Lead");
    const member = storedAgent("bot-member-k47", "Member");
    const teamA = {
      id: "team-a-k47",
      name: "A",
      emoji: "👥",
      color: "#a78bfa",
      description: "",
      goal: "",
      memberIDs: [lead.id, member.id],
      leadID: lead.id,
      directory: null,
      created: 1,
      updated: 1,
      sessionID: null,
      sessionDirectory: null,
    };
    const teamB = {
      ...teamA,
      id: "team-b-k47",
      name: "B",
      memberIDs: [lead.id],
      leadID: lead.id,
      sessionID: "session-b-k47",
    };
    const agentIntent = {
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
      teamSnapshots: [teamA],
      agentSnapshot: lead,
    };
    const originalTeamsText = JSON.stringify({ version: 1, teams: [teamA, teamB] }, null, 2);
    const h = await createHarness({
      files: {
        "teams.json": originalTeamsText,
        [`deletion-intents/${txId}.json`]: JSON.stringify(agentIntent),
        [`deletion-trash/${txId}/memory/${lead.id}.md`]: "LeadMem",
      },
      sessions: [
        {
          id: teamB.sessionID,
          agent: lead.id,
          title: "Team B Chat",
          metadata: { agentSidebarTeamId: teamB.id },
          location: { directory: "/tmp" },
        },
      ],
    });
    harness = h;
    await expect(h.rpc("removeTeam", { id: teamB.id })).rejects.toThrow(/Datenbestand|gesperrt/);
    expect(h.sessions.has(teamB.sessionID)).toBe(true);
    expect(h.removedSessions).not.toContain(teamB.sessionID);
    const diskTeams = await fs.readFile(path.join(h.dataDir, "teams.json"), "utf8");
    expect(diskTeams).toBe(originalTeamsText);
    const saved = JSON.parse(diskTeams).teams.find((team: any) => team.id === teamA.id);
    expect(saved.memberIDs).toEqual([lead.id, member.id]);
    expect(await fs.readFile(path.join(h.dataDir, "deletion-trash", txId, "memory", `${lead.id}.md`), "utf8")).toBe(
      "LeadMem",
    );
  });

  it("cleans confirmed deleted previous sessions instead of blocking recovery forever", async () => {
    const h = await createHarness();
    harness = h;
    const agent = await saveAgent(h, makeAgent({ name: "Historie", memory: "Bleibt" }));
    const first = await ensureChat(h, agent.id);
    await h.rpc("newChat", { id: agent.id });
    await ensureChat(h, agent.id);
    await h.rpc("newChat", { id: agent.id });
    await ensureChat(h, agent.id);
    const diskAgents = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
    const record = JSON.parse(diskAgents).agents[0];
    expect(record.previousSessions).toHaveLength(2);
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
    const intentDir = path.join(h.dataDir, "deletion-intents");
    const intentFiles = await fs.readdir(intentDir);
    expect(intentFiles).toHaveLength(1);
    const intentText = await fs.readFile(path.join(intentDir, intentFiles[0]), "utf8");
    const parsedIntent = JSON.parse(intentText);
    expect(parsedIntent.deletedSessions).toEqual(expect.arrayContaining([record.sessionID, ...record.previousSessions]));
    const diskMemory = await fs.readFile(path.join(h.dataDir, "memory", `${agent.id}.md`), "utf8");
    await h.cleanup();
    harness = undefined;
    const h2 = await createHarness({
      files: {
        "agents.json": diskAgents,
        [`memory/${agent.id}.md`]: diskMemory,
        [`deletion-intents/${intentFiles[0]}`]: intentText,
      },
      sessions: [],
    });
    harness = h2;
    const view = (await h2.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(view.sessionID).toBeNull();
    expect(view.previousSessions).toEqual([]);
    expect(await fs.readdir(path.join(h2.dataDir, "deletion-intents"))).toEqual([]);
    expect(first).toBeTruthy();
  });
});

describe("K50/K51/K52 legacy replacement, renamed routine and early incomplete save", () => {
  it("does not adopt a legacy replacement automation with a foreign session or wrong signature", async () => {
    const h1 = await createHarness();
    harness = h1;
    const agent = await saveAgent(h1, makeAgent({ name: "LegacyCheck", routine: makeRoutine(true, "0 9 * * *", "Alt") }));
    const oldAutomation = String(agent.routine?.automationId);
    const diskAgents = await fs.readFile(path.join(h1.dataDir, "agents.json"), "utf8");
    await h1.cleanup();
    harness = undefined;
    const txId = "tx-legacy-wrong";
    const intent = {
      version: 2,
      txId,
      kind: "agent",
      id: agent.id,
      createdAt: 1,
      phase: "preparing",
      entries: [],
      deletedSessions: [],
      replacementAutomationId: "aut-wrong",
      replacementSnapshot: { sessionID: "session-wrong", sessionDirectory: "/tmp/work", previousSessions: [] },
    };
    const h2 = await createHarness({
      files: { "agents.json": diskAgents, [`deletion-intents/${txId}.json`]: JSON.stringify(intent) },
      automations: [
        {
          id: "aut-wrong",
          name: "Agent-Routine: LegacyCheck",
          status: "active",
          trigger: { type: "cron", cron: "0 9 * * *" },
          action: { type: "prompt", prompt: "FALSCH", to: { session: "session-wrong" } },
        },
      ],
      sessions: [
        { id: "session-wrong", agent: agent.id, title: "Alt", metadata: {}, location: { directory: "/tmp/work" } },
      ],
      reservedAutomationIDs: [oldAutomation],
      reservedSessionIDs: ["session-wrong"],
    });
    harness = h2;
    const view = (await h2.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(view.routine?.automationId).toBe(oldAutomation);
    expect(view.sessionID).toBe(agent.sessionID);
    expect(view.sessionID).not.toBe("session-wrong");
    expect(await intentTexts(h2)).toHaveLength(1);
    const listed = (await h2.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((item) => item.kind === "deletion" && item.txId === txId)).toBe(true);
  });

  it("K50 accepts a legacy journal with only the replacement automation id when owner and signature match", async () => {
    const h1 = await createHarness();
    harness = h1;
    const agent = await saveAgent(h1, makeAgent({ name: "OnlyId", routine: makeRoutine(true, "0 9 * * *", "Alt") }));
    const oldAutomation = String(agent.routine?.automationId);
    const oldSession = String(agent.sessionID);
    const diskAgents = await fs.readFile(path.join(h1.dataDir, "agents.json"), "utf8");
    await h1.cleanup();
    harness = undefined;
    const newSession = "session-only-id";
    const txId = "tx-only-replacement-id";
    const intent = {
      version: 2,
      txId,
      kind: "agent",
      id: agent.id,
      createdAt: 1,
      phase: "preparing",
      entries: [],
      deletedSessions: [oldSession],
      replacementAutomationId: "aut-only-id",
    };
    const h2 = await createHarness({
      files: { "agents.json": diskAgents, [`deletion-intents/${txId}.json`]: JSON.stringify(intent) },
      automations: [
        {
          id: "aut-only-id",
          name: "Agent-Routine: OnlyId",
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
    expect(view.routine?.automationId).toBe("aut-only-id");
    expect(view.sessionID).toBe(newSession);
    expect(await intentTexts(h2)).toHaveLength(0);
  });

  it("creates a restored old routine automation with the journaled original agent name after a rename", async () => {
    const h = await createHarness();
    harness = h;
    const agent = await saveAgent(h, makeAgent({ name: "AltName", routine: makeRoutine(true, "0 9 * * *", "AltPrompt") }));
    const oldAutomation = String(agent.routine?.automationId);
    let creates = 0;
    h.setAutomationCreateHook(async () => {
      creates += 1;
      if (creates === 1) throw Object.assign(new Error("Neue Routine kaputt"), { status: 400 });
    });
    await expect(
      saveExisting(
        h,
        agent.id,
        makeAgent({ name: "NeuName", routine: makeRoutine(true, "0 15 * * *", "NeuPrompt") }),
      ),
    ).rejects.toThrow(/Routine konnte nicht angelegt werden/);
    expect(creates).toBeGreaterThanOrEqual(2);
    const view = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(view.name).toBe("AltName");
    expect(view.routine?.prompt).toBe("AltPrompt");
    expect(view.routine?.automationId).toBeTruthy();
    expect(view.routine?.automationId).not.toBe(oldAutomation);
    const restored = h.automations.get(view.routine!.automationId!);
    expect(restored?.name).toBe("Agent-Routine: AltName");
    expect(restored?.action?.prompt).toBe("AltPrompt");
    const diskAgents = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
    const { sessions, automations } = snapshots(h);
    await h.cleanup();
    harness = undefined;
    const h2 = await createHarness({ files: { "agents.json": diskAgents }, sessions, automations });
    harness = h2;
    expect(h2.createdAutomations).toHaveLength(0);
    expect(h2.automations.size).toBe(1);
    expect(((await h2.rpc("get", { id: agent.id })) as unknown as AgentView).routine?.prompt).toBe("AltPrompt");
  });

  it("keeps the early incomplete save journal open with old memory, skills and permissions after restart", async () => {
    const h = await createHarness();
    harness = h;
    const oldSkill = { id: "alt", name: "Alt", description: "d", content: "AltSkill" };
    const agent = await saveAgent(
      h,
      makeAgent({
        name: "Early",
        memory: "AltMem",
        customSkills: [oldSkill],
        preset: "balanced",
        routine: null,
      }),
    );
    const diskBefore = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
    let writes = 0;
    h.failNextAutomationDelete(new Error("Neue Automation hängt"));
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
          saveExisting(
            h,
            agent.id,
            makeAgent({
              name: "EarlyNeu",
              memory: "NeuMem",
              customSkills: [{ ...oldSkill, content: "NeuSkill" }],
              preset: "readonly",
              routine: makeRoutine(true),
            }),
          ),
        ).rejects.toThrow(/Routine konnte nicht angelegt werden/);
      },
    );
    expect(writes).toBeGreaterThanOrEqual(4);
    expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).toBe(diskBefore);
    expect(await fs.readFile(path.join(h.dataDir, "memory", `${agent.id}.md`), "utf8")).toBe("AltMem");
    const journalsDir = path.join(h.dataDir, "routine-journals");
    const journalNames = await fs.readdir(journalsDir);
    expect(journalNames).toHaveLength(1);
    const journalText = await fs.readFile(path.join(journalsDir, journalNames[0]), "utf8");
    const { sessions, automations } = snapshots(h);
    await h.cleanup();
    harness = undefined;
    const h2 = await createHarness({
      files: {
        "agents.json": diskBefore,
        [`memory/${agent.id}.md`]: "AltMem",
        [`routine-journals/${journalNames[0]}`]: journalText,
      },
      sessions,
      automations,
    });
    harness = h2;
    expect(h2.createdAutomations).toHaveLength(0);
    const view = (await h2.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(view.name).toBe("Early");
    expect(view.memory).toBe("AltMem");
    expect(view.routine).toBeNull();
    expect(view.customSkills[0].content).toBe("AltSkill");
    expect(view.preset).toBe("balanced");
    expect(await fs.readdir(path.join(h2.dataDir, "routine-journals"))).toEqual([journalNames[0]]);
    expect(((await h2.rpc("list")) as unknown as ListResult).repairs?.some((item) => item.kind === "routine")).toBe(true);
  });
});

describe("W81/W82/W83/W85 team recompute, paginated session lookup, ambiguous creates, real host previous values", () => {
  it("W81 clears a team session after the host confirms deletion in the external step pass", async () => {
    const lead = storedAgent("lead-w81", "Lead", { routine: null });
    const team = {
      id: "team-w81",
      name: "W81",
      emoji: "👥",
      color: "#a78bfa",
      description: "",
      goal: "",
      memberIDs: [lead.id],
      leadID: lead.id,
      directory: null,
      created: 1,
      updated: 1,
      sessionID: "session-gone-w81",
      sessionDirectory: "/tmp",
    };
    const txId = "tx-w81";
    const intent = {
      version: 2,
      txId,
      kind: "agent",
      id: lead.id,
      createdAt: 1,
      phase: "preparing",
      entries: [],
      deletedSessions: [],
      sessionSteps: [
        { sessionID: "session-gone-w81", ownerKind: "team", teamId: team.id, state: "planned" },
      ],
      teamSnapshots: [team],
      agentSnapshot: lead,
    };
    const h = await createHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [lead] }),
        "teams.json": JSON.stringify({ version: 1, teams: [team] }),
        [`deletion-intents/${txId}.json`]: JSON.stringify(intent),
      },
    });
    harness = h;
    const listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.teams.find((item) => item.id === team.id)?.sessionID).toBeNull();
    expect(await fs.readdir(path.join(h.dataDir, "deletion-intents"))).toEqual([]);
  });

  it("W82 follows session.list cursor pages and keeps duplicate pending IDs unresolved", async () => {
    const lead = storedAgent("lead-w82", "Lead");
    const member = storedAgent("member-w82", "Member");
    const team = {
      id: "team-w82",
      name: "W82",
      emoji: "👥",
      color: "#a78bfa",
      description: "",
      goal: "",
      memberIDs: [lead.id, member.id],
      leadID: lead.id,
      directory: null,
      created: 1,
      updated: 1,
      sessionID: null,
      sessionDirectory: null,
    };
    const pendingId = "delegation-page-2";
    const cleanup = {
      version: 1,
      items: [],
      pending: [{ pendingId, teamId: team.id, memberId: member.id, createdAt: 1 }],
    };
    const unrelated = Array.from({ length: 55 }, (_, index) => ({
      id: `old-${index}`,
      agent: lead.id,
      title: `Alt ${index}`,
      metadata: {},
      location: { directory: "/tmp" },
    }));
    const target = {
      id: "session-page-2",
      agent: member.id,
      title: "Delegation",
      metadata: {
        agentSidebarDelegation: true,
        agentSidebarTeamId: team.id,
        agentSidebarDelegationPendingId: pendingId,
      },
      location: { directory: "/tmp" },
    };
    const h = await createHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [lead, member] }),
        "teams.json": JSON.stringify({ version: 1, teams: [team] }),
        "delegation-cleanups.json": JSON.stringify(cleanup),
      },
      sessions: [...unrelated, target],
      sessionListPageSize: 50,
    });
    harness = h;
    expect(h.sessions.has(target.id)).toBe(false);
    const storedCleanup = JSON.parse(await fs.readFile(path.join(h.dataDir, "delegation-cleanups.json"), "utf8"));
    expect(storedCleanup.pending ?? []).toHaveLength(0);
    expect(storedCleanup.items).toHaveLength(0);

    const duplicateCleanup = {
      version: 1,
      items: [],
      pending: [{ pendingId, teamId: team.id, memberId: member.id, createdAt: 1 }],
    };
    const duplicateTarget = { ...target, id: "session-page-3" };
    await h.cleanup();
    harness = undefined;
    const h2 = await createHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [lead, member] }),
        "teams.json": JSON.stringify({ version: 1, teams: [team] }),
        "delegation-cleanups.json": JSON.stringify(duplicateCleanup),
      },
      sessions: [...unrelated, target, duplicateTarget],
      sessionListPageSize: 50,
    });
    harness = h2;
    expect(h2.sessions.has(target.id)).toBe(true);
    expect(h2.sessions.has(duplicateTarget.id)).toBe(true);
    const listed = (await h2.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((item) => item.kind === "delegation" && item.id === pendingId)).toBe(true);
  });

  it("W83 recovers an ambiguous session creation and an ambiguous automation creation", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const member = await saveAgent(h, makeAgent({ name: "Member" }));
    const team = await saveTeam(h, "Ambig", [lead.id, member.id], lead.id);
    const leadSession = await teamSession(h, team.id);
    const originalCreateSession = h.ctx.session.create;
    let threwSession = false;
    h.ctx.session.create = async (input: any) => {
      const created = await originalCreateSession(input);
      if (!threwSession && input?.metadata?.agentSidebarDelegation === true) {
        threwSession = true;
        throw new Error("Antwort nach Anlage verloren");
      }
      return created;
    };
    const result = await h.tool(
      "team_delegate",
      { member: "Member", task: "Trotz Verlust" },
      { sessionID: leadSession, agent: lead.id },
    );
    expect(threwSession).toBe(true);
    expect(result.content).toMatch(/Ergebnis von Member|Ergebnis/);
    expect(Array.from(h.sessions.values()).some((session) => session.metadata?.agentSidebarDelegation === true)).toBe(false);

    const originalCreateAutomation = h.ctx.experimental.automation.create;
    let threwAutomation = false;
    h.ctx.experimental.automation.create = async (input: any) => {
      const created = await originalCreateAutomation(input);
      if (!threwAutomation) {
        threwAutomation = true;
        throw new Error("Automationsantwort verloren");
      }
      return created;
    };
    const withRoutine = await saveAgent(h, makeAgent({ name: "AmbigAuto", routine: makeRoutine(true) }));
    expect(threwAutomation).toBe(true);
    expect(withRoutine.routine?.automationId).toBeTruthy();
    const matching = Array.from(h.automations.values()).filter(
      (item) => item.action?.to?.session === withRoutine.sessionID,
    );
    expect(matching).toHaveLength(1);
  });

  it("W85 restores the real previous host title and instruction rather than recomputed local values", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const member = await saveAgent(h, makeAgent({ name: "Member" }));
    const team = await saveTeam(h, "HostWerte", [lead.id, member.id], lead.id);
    const sessionID = await teamSession(h, team.id);
    await h.ctx.session.update({ sessionID, title: "Eigener Hosttitel" });
    h.instructions.set(`${sessionID}:agents-sidebar-team`, "Eigene Hostanweisung");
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
        await expect(h.rpc("remove", { id: lead.id })).rejects.toThrow(/nicht gelöscht|Reparaturfall/);
      },
    );
    expect(failed).toBe(true);
    expect(h.sessions.get(sessionID)?.agent).toBe(lead.id);
    expect(h.sessions.get(sessionID)?.title).toBe("Eigener Hosttitel");
    expect(h.instructions.get(`${sessionID}:agents-sidebar-team`)).toBe("Eigene Hostanweisung");
  });
});

describe("H39 legacy migration isolated target checks", () => {
  const lead = storedAgent("bot-legacy-isolated", "LegacyIso", {
    sessionID: "session-legacy",
    sessionDirectory: "/tmp",
    routine: { enabled: true, trigger: { type: "cron", cron: "0 9 * * *" }, prompt: "Neu", automationId: "aut-neu" },
  });
  const legacy = {
    version: 1,
    agentId: lead.id,
    oldRoutine: null,
    newRoutine: { enabled: true, trigger: { type: "cron", cron: "0 9 * * *" }, prompt: "Neu", automationId: "aut-neu" },
    newAutomationId: "aut-neu",
  };
  const target = (overrides: Record<string, any> = {}) => ({
    version: 3,
    txId: `legacy-${lead.id}`,
    agentId: lead.id,
    createdAt: 1,
    oldRecord: { sessionID: "session-legacy", sessionDirectory: "/tmp", previousSessions: [], routine: null, name: lead.name },
    newRecord: {
      sessionID: "session-legacy",
      sessionDirectory: "/tmp",
      previousSessions: [],
      routine: { enabled: true, trigger: { type: "cron", cron: "0 9 * * *" }, prompt: "Neu", automationId: "aut-neu" },
      name: lead.name,
    },
    oldAutomationId: null,
    newAutomationId: "aut-neu",
    createdRecord: null,
    recoveredOldAutomationId: null,
    ...overrides,
  });
  const automation = {
    id: "aut-neu",
    name: "Agent-Routine: LegacyIso",
    status: "active",
    trigger: { type: "cron", cron: "0 9 * * *" },
    action: { type: "prompt", prompt: "Neu", to: { session: "session-legacy" } },
  };

  it("keeps both files when the migration target is corrupt JSON", async () => {
    const h = await createHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [lead] }),
        "routine-journal.json": JSON.stringify(legacy),
        [`routine-journals/legacy-${lead.id}.json`]: "{ kaputt",
      },
      automations: [automation],
    });
    harness = h;
    await expect(h.rpc("list")).rejects.toThrow(/beschädigt|Migrationsziel/);
    await expect(fs.access(path.join(h.dataDir, "routine-journal.json"))).resolves.toBeUndefined();
    expect(await fs.readFile(path.join(h.dataDir, "routine-journals", `legacy-${lead.id}.json`), "utf8")).toBe("{ kaputt");
  });

  it("finishes an interrupted migration when the existing target matches exactly", async () => {
    const h = await createHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [lead] }),
        "routine-journal.json": JSON.stringify(legacy),
        [`routine-journals/legacy-${lead.id}.json`]: JSON.stringify(target()),
      },
      automations: [automation],
      sessions: [{ id: "session-legacy", agent: lead.id, title: "Legacy", metadata: {}, location: { directory: "/tmp" } }],
    });
    harness = h;
    const view = (await h.rpc("get", { id: lead.id })) as unknown as AgentView;
    expect(view.routine?.automationId).toBe("aut-neu");
    await expect(fs.access(path.join(h.dataDir, "routine-journal.json"))).rejects.toThrow();
    expect(await fs.readdir(path.join(h.dataDir, "routine-journals"))).toEqual([]);
  });

  it("rejects same-agent targets with a different automation id or session snapshot", async () => {
    for (const variant of [
      target({ newAutomationId: "aut-anders" }),
      target({
        oldRecord: { sessionID: "andere-session", sessionDirectory: null, previousSessions: [], routine: null, name: lead.name },
      }),
    ]) {
      const h = await createHarness({
        files: {
          "agents.json": JSON.stringify({ version: 1, agents: [lead] }),
          "routine-journal.json": JSON.stringify(legacy),
          [`routine-journals/legacy-${lead.id}.json`]: JSON.stringify(variant),
        },
        automations: [automation],
      });
      harness = h;
      await expect(h.rpc("list")).rejects.toThrow(/Migrationsziel/);
      await expect(fs.access(path.join(h.dataDir, "routine-journal.json"))).resolves.toBeUndefined();
      await h.cleanup();
      harness = undefined;
    }
  });
});

describe("W86 registered git show hook coverage", () => {
  it("denies reference-group options through the real permission hook", async () => {
    const h = await createHarness();
    harness = h;
    const reviewer = await saveAgent(h, makeAgent({ name: "Reviewer", preset: "review" }));
    const reader = await saveAgent(h, makeAgent({ name: "Reader", preset: "readonly" }));
    for (const [agentID, expected] of [
      [reviewer.id, "ask"],
      [reader.id, "deny"],
    ] as const) {
      for (const command of [
        "git show --all --stat",
        "git show --branches --stat",
        "git show --tags --stat",
        "git show --remotes --stat",
      ]) {
        expect(await h.permission({ action: "shell", resources: [command], agent: agentID })).toBe(expected);
      }
      expect(await h.permission({ action: "shell", resources: ["git show --stat"], agent: agentID })).toBe("allow");
    }
  });
});
