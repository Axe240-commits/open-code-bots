import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { AgentInput, AgentView, ListResult, TeamView } from "../src/types.js";
import { createHarness, type Harness } from "./harness.js";
import { keepSingleRoutine } from "./single-routine.js";

// The code for the single routine from before the list; see src/single-routine.ts.
keepSingleRoutine([
  "K67 keeps an unconfirmed startup replacement automation journaled instead of disabling the routine",
  "K68 handles lost automation delete and lead handoff responses without dropping repair evidence",
  "W100 surfaces combined journal completion errors and recovers completion from verified final state",
  "W93 restores the journaled name, old directory and model after a combined change with an archived session",
  "W95 keeps rename usable for active and paused routines by remembering the confirmed automation name",
  "W98 keeps confirmed previous chats when adopting a legacy replacement snapshot without previousSessions",
  "W99 distinguishes expected replacement candidates, paused automations, conflicts and unknown ownership",
]);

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
function teamRecord(
  id: string,
  name: string,
  memberIDs: string[],
  leadID: string,
  sessionID: string | null = null,
  overrides: Record<string, any> = {},
) {
  return {
    id,
    name,
    emoji: "👥",
    color: "#a78bfa",
    description: "",
    goal: "",
    memberIDs,
    leadID,
    directory: null,
    created: 1,
    updated: 1,
    sessionID,
    sessionDirectory: null,
    ...overrides,
  };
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
function sessionsOf(h: Harness): any[] {
  return Array.from(h.sessions.values()).map((item) => cloneHost(item) as any);
}
function automationsOf(h: Harness): any[] {
  return Array.from(h.automations.values()).map((item) => cloneHost(item) as any);
}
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

describe("K62-K64 deletion step binding and automation identity", () => {
  it("K62 binds inferred, team and lead-handoff steps and leaves conflicting journals untouched", async () => {
    const lead = storedAgent("lead-k62", "Lead", {
      sessionID: "session-lead-main",
      previousSessions: ["session-lead-old"],
      routine: makeRoutine(true),
    });
    const member = storedAgent("member-k62", "Member", { sessionID: "session-member" });
    const team = teamRecord("team-k62", "Team", [lead.id, member.id], lead.id, "session-team-k62");
    const otherSession = {
      id: "session-lead-other",
      agent: lead.id,
      title: "Anderer Lead-Chat",
      metadata: {},
      location: { directory: "/tmp/work" },
    };
    const teamChat = {
      id: String(team.sessionID),
      agent: lead.id,
      title: "Teamchat",
      metadata: { agentSidebarTeamId: team.id },
      location: { directory: "/tmp/work" },
    };

    const cases: Array<{ name: string; intent: any; pattern: RegExp }> = [
      {
        name: "persisted inferred extra step",
        pattern: /widersprechen/i,
        intent: {
          version: 2,
          txId: "tx-k62-inferred",
          kind: "agent",
          id: lead.id,
          createdAt: 1,
          phase: "preparing",
          entries: [],
          deletedSessions: [],
          sessionSteps: [
            { sessionID: otherSession.id, ownerKind: "agent", state: "planned", inferred: true },
          ],
          handoffSteps: [],
          sessionUpdates: [],
          automationDeletes: [],
          replacement: null,
          teamSnapshots: [team],
          agentSnapshot: lead,
          oldAutomationSnapshot: null,
        },
      },
      {
        name: "non-lead handoff source",
        pattern: /widersprechen/i,
        intent: {
          version: 2,
          txId: "tx-k62-lead",
          kind: "agent",
          id: lead.id,
          createdAt: 1,
          phase: "preparing",
          entries: [],
          deletedSessions: [],
          sessionSteps: [],
          handoffSteps: [
            {
              teamId: team.id,
              sessionID: String(team.sessionID),
              fromAgentId: lead.id,
              toAgentId: member.id,
              previousInstruction: null,
              previousInstructionPresent: false,
              previousPermissions: null,
              previousTitle: null,
              state: "planned",
            },
          ],
          sessionUpdates: [],
          automationDeletes: [],
          replacement: null,
          teamSnapshots: [teamRecord(team.id, "Team", [lead.id, member.id], member.id, String(team.sessionID))],
          agentSnapshot: lead,
          oldAutomationSnapshot: null,
        },
      },
      {
        name: "indirect team chat while another member survives",
        pattern: /widersprechen/i,
        intent: {
          version: 2,
          txId: "tx-k62-teamchat",
          kind: "agent",
          id: lead.id,
          createdAt: 1,
          phase: "preparing",
          entries: [],
          deletedSessions: [],
          sessionSteps: [
            { sessionID: String(team.sessionID), ownerKind: "team", teamId: team.id, state: "planned" },
          ],
          handoffSteps: [],
          sessionUpdates: [],
          automationDeletes: [],
          replacement: null,
          teamSnapshots: [team],
          agentSnapshot: lead,
          oldAutomationSnapshot: null,
        },
      },
    ];

    for (const item of cases) {
      const original = JSON.stringify(item.intent, null, 2);
      const agentsText = JSON.stringify({
        version: 1,
        agents: item.intent.txId === "tx-k62-inferred" ? [member] : [lead, member],
      });
      const teamsText = JSON.stringify({
        version: 1,
        teams: [
          item.intent.txId === "tx-k62-lead"
            ? teamRecord(team.id, "Team", [lead.id, member.id], member.id, String(team.sessionID))
            : team,
        ],
      });
      let h = await newHarness({
        files: {
          "agents.json": agentsText,
          "teams.json": teamsText,
          [`deletion-intents/${item.intent.txId}.json`]: original,
        },
        sessions: [otherSession, teamChat],
      });
      const listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => item.pattern.test(repair.label))).toBe(true);
      expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${item.intent.txId}.json`), "utf8")).toBe(original);
      expect(h.sessions.has(otherSession.id)).toBe(true);
      expect(h.sessions.has(teamChat.id)).toBe(true);
      expect(h.removedSessions).toHaveLength(0);
      expect(h.sessions.get(teamChat.id)?.agent).toBe(lead.id);
      const files1 = await dataFiles(h);
      const sessions1 = sessionsOf(h);
      await closeHarness(h);

      h = await newHarness({ files: files1, sessions: sessions1 });
      const listed2 = (await h.rpc("list")) as unknown as ListResult;
      expect(listed2.repairs?.some((repair) => item.pattern.test(repair.label))).toBe(true);
      expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${item.intent.txId}.json`), "utf8")).toBe(original);
      expect(h.sessions.has(otherSession.id)).toBe(true);
      expect(h.sessions.has(teamChat.id)).toBe(true);
      expect(h.sessions.get(teamChat.id)?.agent).toBe(lead.id);
      await closeHarness(h);
    }
  });

  it("K63 verifies automation owner, target, prompt, name, trigger and pause state before deletion", async () => {
    const txId = "tx-k63-check";
    const intent = {
      version: 2,
      txId,
      kind: "agent",
      id: "lead-k63",
      createdAt: 1,
      phase: "preparing",
      entries: [],
      deletedSessions: [],
      sessionSteps: [],
      handoffSteps: [],
      sessionUpdates: [],
      automationDeletes: [{ automationId: "aut-live", state: "planned" }],
      replacement: null,
      replacementAutomationId: null,
      replacementSnapshot: null,
      teamSnapshots: [],
      agentSnapshot: storedAgent("lead-k63", "Lead", {
        sessionID: "session-live",
        sessionDirectory: "/tmp/work",
        routine: {
          ...makeRoutine(true, "0 9 * * *", "Rout"),
          automationId: "aut-live",
          automationName: "Agent-Routine: Lead",
        },
      }),
      oldAutomationSnapshot: {
        routine: {
          ...makeRoutine(true, "0 9 * * *", "Rout"),
          automationId: "aut-live",
          automationName: "Agent-Routine: Lead",
        },
        snapshot: { sessionID: "session-live", sessionDirectory: "/tmp/work", previousSessions: [] },
      },
    };
    const original = JSON.stringify(intent, null, 2);
    const baseSession = {
      id: "session-live",
      agent: "lead-k63",
      title: "Live",
      metadata: {},
      location: { directory: "/tmp/work" },
    };
    const mismatches: Array<{ name: string; automation?: Record<string, any>; session?: Record<string, any> }> = [
      { name: "different owner", session: { ...baseSession, agent: "foreign-owner" } },
      {
        name: "different target session",
        automation: snapshotAutomation({ action: { type: "prompt", prompt: "Rout", to: { session: "session-else" } } }),
      },
      { name: "different prompt", automation: snapshotAutomation({ action: { type: "prompt", prompt: "Fremd", to: { session: "session-live" } } }) },
      { name: "different name", automation: snapshotAutomation({ name: "Agent-Routine: Fremd" }) },
      { name: "different trigger", automation: snapshotAutomation({ trigger: { type: "cron", cron: "0 8 * * *" } }) },
      { name: "different timezone", automation: snapshotAutomation({ trigger: { type: "cron", cron: "0 9 * * *", tz: "UTC" } }) },
      { name: "paused automation", automation: snapshotAutomation({ status: "paused" }) },
    ];
    for (const mismatch of mismatches) {
      let h = await newHarness({
        files: {
          "agents.json": JSON.stringify({ version: 1, agents: [] }),
          [`deletion-intents/${txId}.json`]: original,
        },
        sessions: [mismatch.session ?? baseSession],
        automations: [mismatch.automation ?? snapshotAutomation()],
      });
      const listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.kind === "deletion" && repair.txId === txId)).toBe(true);
      expect(h.automations.has("aut-live")).toBe(true);
      expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${txId}.json`), "utf8")).toBe(original);
      const files = await dataFiles(h);
      const sessions = sessionsOf(h);
      const automations = automationsOf(h);
      await closeHarness(h);
      h = await newHarness({ files, sessions, automations });
      expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.txId === txId)).toBe(true);
      expect(h.automations.has("aut-live")).toBe(true);
      await closeHarness(h);
    }

    const h = await newHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [] }),
        [`deletion-intents/${txId}.json`]: original,
      },
      sessions: [baseSession],
      automations: [snapshotAutomation()],
    });
    const listedPositive = (await h.rpc("list")) as unknown as ListResult;
    expect(listedPositive.repairs?.some((repair) => repair.txId === txId)).toBe(false);
    expect(h.automations.has("aut-live")).toBe(false);
    expect(h.deletedAutomations).toContain("aut-live");
    expect(await fs.readdir(path.join(h.dataDir, "deletion-intents"))).toEqual([]);
  });

  it("K64 never treats the creator session or a subagent target as the prompt target session", async () => {
    const txId = "tx-k64-subagent";
    const routine = {
      ...makeRoutine(true, "0 9 * * *", "Rout"),
      automationId: "aut-sub",
      automationName: "Agent-Routine: Lead",
    };
    const intent = {
      version: 2,
      txId,
      kind: "agent",
      id: "lead-k64",
      createdAt: 1,
      phase: "preparing",
      entries: [],
      deletedSessions: [],
      sessionSteps: [],
      handoffSteps: [],
      sessionUpdates: [],
      automationDeletes: [{ automationId: "aut-sub", state: "planned" }],
      replacement: null,
      replacementAutomationId: null,
      replacementSnapshot: null,
      teamSnapshots: [],
      agentSnapshot: storedAgent("lead-k64", "Lead", { routine }),
      oldAutomationSnapshot: {
        routine,
        snapshot: { sessionID: "session-k64", sessionDirectory: "/tmp/work", previousSessions: [] },
      },
    };
    const original = JSON.stringify(intent, null, 2);
    for (const action of [
      { type: "prompt", prompt: "Rout", to: { subagent: "helper" } },
      { type: "prompt", prompt: "Rout" },
    ]) {
      const h = await newHarness({
        files: {
          "agents.json": JSON.stringify({ version: 1, agents: [] }),
          [`deletion-intents/${txId}.json`]: original,
        },
        sessions: [
          {
            id: "session-k64",
            agent: "lead-k64",
            title: "Creator als Chat",
            metadata: {},
            location: { directory: "/tmp/work" },
          },
        ],
        automations: [
          snapshotAutomation({
            id: "aut-sub",
            name: "Agent-Routine: Lead",
            action,
            sessionID: "session-k64",
          }),
        ],
      });
      expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((item) => item.txId === txId)).toBe(true);
      expect(h.automations.has("aut-sub")).toBe(true);
      expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${txId}.json`), "utf8")).toBe(original);
      await closeHarness(h);
    }
  });
});

describe("K65-K69 safe recovery, completion, legacy and lost responses", () => {
  it("K65 blocks recovery, newChat and delegation cleanup while dependent bases or team end states are unknown", async () => {
    const txId = "tx-k65-team-base";
    const member = storedAgent("member-k65", "Member", { sessionID: "session-member-k65" });
    const team = teamRecord("team-k65", "K65", ["lead-k65", member.id], "lead-k65", "session-team-k65");
    const routine = {
      ...makeRoutine(true, "0 9 * * *", "Rout"),
      automationId: "aut-k65",
      automationName: "Agent-Routine: Lead",
    };
    const intent = {
      version: 2,
      txId,
      kind: "agent",
      id: "lead-k65",
      createdAt: 1,
      phase: "preparing",
      entries: [{ path: "memory/lead-k65.md", state: "moved" }],
      deletedSessions: [],
      sessionSteps: [],
      handoffSteps: [],
      sessionUpdates: [],
      automationDeletes: [{ automationId: "aut-k65", state: "planned" }],
      replacement: null,
      replacementAutomationId: null,
      replacementSnapshot: null,
      teamSnapshots: [team],
      agentSnapshot: storedAgent("lead-k65", "Lead", {
        routine,
        sessionID: "session-k65",
        sessionDirectory: "/tmp/work",
      }),
      oldAutomationSnapshot: {
        routine,
        snapshot: { sessionID: "session-k65", sessionDirectory: "/tmp/work", previousSessions: [] },
      },
    };
    const original = JSON.stringify(intent, null, 2);
    const shared = {
      agents: JSON.stringify({ version: 1, agents: [member] }),
      backup: "Sicherung",
      sessions: [
        {
          id: "session-k65",
          agent: "lead-k65",
          title: "Lead",
          metadata: {},
          location: { directory: "/tmp/work" },
        },
        {
          id: "session-k65-old",
          agent: "lead-k65",
          title: "Lead alt",
          metadata: {},
          location: { directory: "/tmp/work" },
        },
      ],
      automations: [
        snapshotAutomation({
          id: "aut-k65",
          name: "Agent-Routine: Lead",
          action: { type: "prompt", prompt: "Rout", to: { session: "session-k65" } },
        }),
      ],
    };
    const build = async (teamsText?: string) => {
      const files: Record<string, string> = {
        "agents.json": shared.agents,
        [`deletion-intents/${txId}.json`]: original,
        [`deletion-trash/${txId}/memory/lead-k65.md`]: shared.backup,
      };
      if (teamsText !== undefined) files["teams.json"] = teamsText;
      return newHarness({
        files,
        sessions: shared.sessions,
        automations: shared.automations,
      });
    };

    for (const teamsText of [
      undefined,
      JSON.stringify({ version: 1, teams: [team] }),
    ]) {
      let h = await build(teamsText);
      const listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.txId === txId)).toBe(true);
      expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${txId}.json`), "utf8")).toBe(original);
      expect(await fs.readFile(path.join(h.dataDir, "deletion-trash", txId, "memory", "lead-k65.md"), "utf8")).toBe(shared.backup);
      expect(h.automations.has("aut-k65")).toBe(true);
      expect(h.sessions.has("session-k65")).toBe(true);
      const files = await dataFiles(h);
      const sessions = sessionsOf(h);
      const automations = automationsOf(h);
      await closeHarness(h);
      h = await newHarness({ files, sessions, automations });
      expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.txId === txId)).toBe(true);
      expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${txId}.json`), "utf8")).toBe(original);
      expect(await fs.readFile(path.join(h.dataDir, "deletion-trash", txId, "memory", "lead-k65.md"), "utf8")).toBe(shared.backup);
      expect(h.automations.has("aut-k65")).toBe(true);
      expect(h.sessions.has("session-k65")).toBe(true);
      await closeHarness(h);
    }

    // Positive control: the actual expected team end state allows reconciliation with the same resources.
    const expectedTeam = { ...team, memberIDs: [member.id], leadID: member.id };
    let hp = await newHarness({
      files: {
        "agents.json": shared.agents,
        "teams.json": JSON.stringify({ version: 1, teams: [expectedTeam] }),
        [`deletion-intents/${txId}.json`]: original,
        [`deletion-trash/${txId}/memory/lead-k65.md`]: shared.backup,
      },
      sessions: shared.sessions,
      automations: shared.automations,
    });
    const listedPositive = (await hp.rpc("list")) as unknown as ListResult;
    expect(listedPositive.repairs?.some((repair) => repair.txId === txId)).toBe(false);
    expect(hp.automations.has("aut-k65")).toBe(false);
    expect(await fs.readdir(path.join(hp.dataDir, "deletion-intents")).catch(() => [])).toEqual([]);
    await expect(fs.access(path.join(hp.dataDir, "deletion-trash", txId, "memory", "lead-k65.md"))).rejects.toThrow();
    const filesPositive = await dataFiles(hp);
    const sessionsPositive = sessionsOf(hp);
    const automationsPositive = automationsOf(hp);
    await closeHarness(hp);
    hp = await newHarness({ files: filesPositive, sessions: sessionsPositive, automations: automationsPositive });
    expect(((await hp.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.txId === txId)).toBe(false);
    expect(hp.automations.has("aut-k65")).toBe(false);
    await closeHarness(hp);

    // newChat and startup delegation cleanup must respect unknown dependent bases.
    const base = await newHarness();
    const bot = await saveAgent(base, makeAgent({ name: "K65Bot", routine: makeRoutine(true) }));
    const memberBase = await saveAgent(base, makeAgent({ name: "K65Member" }));
    const baseFiles = await dataFiles(base);
    const baseSessions = sessionsOf(base);
    const baseAutomations = automationsOf(base);
    const oldBotSession = bot.sessionID;
    const oldBotAutomation = bot.routine?.automationId;
    await closeHarness(base);

    const ghost = storedAgent("ghost-k65", "Ghost");
    const ghostJournal = {
      version: 2,
      txId: "tx-k65-ghost",
      kind: "agent",
      id: ghost.id,
      createdAt: 1,
      phase: "preparing",
      entries: [],
      deletedSessions: [],
      sessionSteps: [],
      handoffSteps: [],
      sessionUpdates: [],
      automationDeletes: [],
      replacement: null,
      replacementAutomationId: null,
      replacementSnapshot: null,
      teamSnapshots: [teamRecord("team-ghost", "GhostTeam", [ghost.id], ghost.id)],
      agentSnapshot: ghost,
      oldAutomationSnapshot: null,
    };
    const filesWithGhost = {
      ...baseFiles,
      [`deletion-intents/${ghostJournal.txId}.json`]: JSON.stringify(ghostJournal, null, 2),
      "delegation-cleanups.json": JSON.stringify({
        version: 1,
        items: [
          {
            sessionID: "session-deleg-k65",
            teamId: "team-ghost",
            memberId: memberBase.id,
            createdAt: 1,
          },
        ],
        pending: [],
      }),
    };
    // ensure teams.json is missing to make the dependent team base unknown
    delete filesWithGhost["teams.json"];
    const h = await newHarness({
      files: filesWithGhost,
      sessions: [
        ...baseSessions,
        {
          id: "session-deleg-k65",
          agent: memberBase.id,
          title: "Delegation",
          metadata: {
            agentSidebarDelegation: true,
            agentSidebarTeamId: "team-ghost",
          },
          location: { directory: "/tmp/work" },
        },
      ],
      automations: baseAutomations,
    });
    await expect(h.rpc("newChat", { id: bot.id })).rejects.toThrow(/Datenbestand|gesperrt/);
    expect(h.sessions.has(oldBotSession!)).toBe(true);
    expect(h.automations.has(oldBotAutomation!)).toBe(true);
    expect(h.sessions.has("session-deleg-k65")).toBe(true);
    expect(h.removedSessions).not.toContain("session-deleg-k65");
    await closeHarness(h);
  });

  it("K66 checks snapshot/current conflicts before restoring files and preserves original journal bytes", async () => {
    const txId = "tx-k66-conflict";
    const lead = storedAgent("lead-k66", "Lead", { memory: undefined } as any);
    const member = storedAgent("member-k66", "Member");
    const snapshotTeam = teamRecord("team-k66", "K66", [lead.id, member.id], lead.id, "session-team-k66");
    const currentTeam = { ...snapshotTeam, leadID: member.id };
    const intent = {
      version: 2,
      txId,
      kind: "agent",
      id: lead.id,
      createdAt: 1,
      phase: "preparing",
      entries: [{ path: `memory/${lead.id}.md`, state: "moved" }],
      deletedSessions: [],
      sessionSteps: [],
      handoffSteps: [],
      sessionUpdates: [],
      automationDeletes: [],
      replacement: null,
      replacementAutomationId: null,
      replacementSnapshot: null,
      teamSnapshots: [snapshotTeam],
      agentSnapshot: lead,
      oldAutomationSnapshot: null,
    };
    const original = JSON.stringify(intent, null, 2);
    let h = await newHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [lead, member] }),
        "teams.json": JSON.stringify({ version: 1, teams: [currentTeam] }),
        [`deletion-intents/${txId}.json`]: original,
        [`deletion-trash/${txId}/memory/${lead.id}.md`]: "LeadSicherung",
      },
    });
    expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.txId === txId)).toBe(true);
    expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${txId}.json`), "utf8")).toBe(original);
    expect(await fs.readFile(path.join(h.dataDir, "deletion-trash", txId, "memory", `${lead.id}.md`), "utf8")).toBe("LeadSicherung");
    await expect(fs.access(path.join(h.dataDir, "memory", `${lead.id}.md`))).rejects.toThrow();
    const files = await dataFiles(h);
    await closeHarness(h);
    h = await newHarness({ files });
    expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.txId === txId)).toBe(true);
    expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${txId}.json`), "utf8")).toBe(original);
    expect(await fs.readFile(path.join(h.dataDir, "deletion-trash", txId, "memory", `${lead.id}.md`), "utf8")).toBe("LeadSicherung");
    await expect(fs.access(path.join(h.dataDir, "memory", `${lead.id}.md`))).rejects.toThrow();
  });

  it("K67 keeps an unconfirmed startup replacement automation journaled instead of disabling the routine", async () => {
    const base = await newHarness();
    const agent = await saveAgent(base, makeAgent({ name: "K67", routine: makeRoutine(true, "0 9 * * *", "Alt") }));
    const oldAutomationId = String(agent.routine?.automationId);
    const sessionID = String(agent.sessionID);
    const diskAgents = await fs.readFile(path.join(base.dataDir, "agents.json"), "utf8");
    const diskMemory = await fs.readFile(path.join(base.dataDir, "memory", `${agent.id}.md`), "utf8").catch(() => "");
    const baseSessions = sessionsOf(base);
    await closeHarness(base);
    const snapshot = {
      sessionID,
      sessionDirectory: agent.sessionDirectory ?? null,
      previousSessions: [...(agent.previousSessions ?? [])],
    };
    const oldRoutine = {
      ...makeRoutine(true, "0 9 * * *", "Alt"),
      automationId: oldAutomationId,
      automationName: "Agent-Routine: K67",
    };
    const newRoutine = makeRoutine(true, "0 9 * * *", "Neu");
    const journal = {
      version: 3,
      txId: "tx-k67-startup",
      agentId: agent.id,
      createdAt: 1,
      oldRecord: { ...snapshot, routine: oldRoutine, name: "K67" },
      newRecord: { ...snapshot, routine: newRoutine, name: "K67" },
      oldAutomationId,
      newAutomationId: null,
      createdRecord: null,
      recoveredOldAutomationId: null,
    };
    const files = {
      "agents.json": diskAgents,
      [`memory/${agent.id}.md`]: diskMemory,
      "routine-journals/tx-k67-startup.json": JSON.stringify(journal, null, 2),
    };
    let h = await newHarness({
      files,
      sessions: baseSessions,
      reservedAutomationIDs: [oldAutomationId],
      automationCreateLostResponse: {
        times: 1,
        listFailure: new Error("Liste nach Create kaputt"),
      },
    });
    expect(h.createdAutomations).toHaveLength(1);
    const replacementID = h.createdAutomations[0];
    expect(replacementID).not.toBe(oldAutomationId);
    expect(h.automations.size).toBe(1);
    const journalPath = path.join(h.dataDir, "routine-journals", "tx-k67-startup.json");
    const journalAfter = JSON.parse(await fs.readFile(journalPath, "utf8"));
    expect(journalAfter.incompleteConfig).toBe(true);
    const listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((repair) => repair.kind === "routine" && repair.txId === "tx-k67-startup")).toBe(true);
    const beforeRestart = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
    expect(beforeRestart).toMatch(/"enabled":\s*true/);
    expect(beforeRestart).not.toMatch(/"enabled":\s*false/);
    const files1 = await dataFiles(h);
    const sessions1 = sessionsOf(h);
    const automations1 = automationsOf(h);
    await closeHarness(h);

    h = await newHarness({ files: files1, sessions: sessions1, automations: automations1 });
    expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "routine")).toBe(true);
    expect(h.createdAutomations).toHaveLength(0);
    expect(h.automations.size).toBe(1);
    expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).toBe(beforeRestart);
    const files2 = await dataFiles(h);
    const sessions2 = sessionsOf(h);
    const automations2 = automationsOf(h);
    await closeHarness(h);

    h = await newHarness({ files: files2, sessions: sessions2, automations: automations2 });
    expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "routine")).toBe(true);
    expect(h.createdAutomations).toHaveLength(0);
    expect(h.automations.size).toBe(1);
    expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).toBe(beforeRestart);
  });

  it("K68 handles lost automation delete and lead handoff responses without dropping repair evidence", async () => {
    // A: deleteAutomation executes and throws; confirmation shows deletion -> save succeeds.
    let h = await newHarness();
    const agent = await saveAgent(h, makeAgent({ name: "K68A", routine: makeRoutine(true, "0 9 * * *", "Alt") }));
    const oldID = String(agent.routine?.automationId);
    const originalDelete = h.ctx.experimental.automation.delete;
    let deleteThrew = false;
    h.ctx.experimental.automation.delete = async (arg: any) => {
      await originalDelete(arg);
      if (!deleteThrew) {
        deleteThrew = true;
        throw new Error("Löschantwort verloren");
      }
    };
    const updated = await saveExisting(h, agent.id, makeAgent({ name: "K68A", routine: makeRoutine(true, "0 9 * * *", "Neu") }));
    expect(deleteThrew).toBe(true);
    expect(updated.routine?.prompt).toBe("Neu");
    expect(updated.routine?.automationId).not.toBe(oldID);
    expect(h.automations.has(oldID)).toBe(false);
    expect(h.automations.has(String(updated.routine?.automationId))).toBe(true);
    expect(await fs.readdir(path.join(h.dataDir, "routine-journals"))).toEqual([]);

    // B: delete executes, throws, and both confirmation list calls fail -> journal stays open.
    const agentB = await saveAgent(h, makeAgent({ name: "K68B", routine: makeRoutine(true, "0 9 * * *", "AltB") }));
    const originalDeleteB = h.ctx.experimental.automation.delete;
    let afterDelete = false;
    let listFailures = 0;
    const originalList = h.ctx.experimental.automation.list;
    h.ctx.experimental.automation.list = async (arg: any) => {
      if (afterDelete && listFailures < 2) {
        listFailures += 1;
        throw new Error("Bestätigungsliste kaputt");
      }
      return originalList(arg);
    };
    h.ctx.experimental.automation.delete = async (arg: any) => {
      await originalDeleteB(arg);
      afterDelete = true;
      throw new Error("Löschantwort verloren B");
    };
    await expect(
      saveExisting(h, agentB.id, makeAgent({ name: "K68B", routine: makeRoutine(true, "0 9 * * *", "NeuB") })),
    ).rejects.toThrow(/unbestätigt|Reparaturfall|offen/);
    expect(afterDelete).toBe(true);
    expect(listFailures).toBe(2);
    const journals = await fs.readdir(path.join(h.dataDir, "routine-journals"));
    expect(journals).toHaveLength(1);
    const journalB = JSON.parse(await fs.readFile(path.join(h.dataDir, "routine-journals", journals[0]), "utf8"));
    expect(journalB.incompleteConfig).toBe(true);
    const filesB = await dataFiles(h);
    const sessionsB = sessionsOf(h);
    const automationsB = automationsOf(h);
    await closeHarness(h);
    h = await newHarness({ files: filesB, sessions: sessionsB, automations: automationsB });
    expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "routine")).toBe(true);
    expect(h.createdAutomations).toHaveLength(0);
    const filesB2 = await dataFiles(h);
    const sessionsB2 = sessionsOf(h);
    const automationsB2 = automationsOf(h);
    await closeHarness(h);
    h = await newHarness({ files: filesB2, sessions: sessionsB2, automations: automationsB2 });
    expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "routine")).toBe(true);
    expect(h.createdAutomations).toHaveLength(0);
    await closeHarness(h);

    // C: newChat lost delete response -> old delete confirmed, new chat proceeds.
    h = await newHarness();
    const chatAgent = await saveAgent(h, makeAgent({ name: "K68C", routine: makeRoutine(true) }));
    const oldChatAutomation = String(chatAgent.routine?.automationId);
    const origChatDelete = h.ctx.experimental.automation.delete;
    let chatThrew = false;
    h.ctx.experimental.automation.delete = async (arg: any) => {
      await origChatDelete(arg);
      if (!chatThrew) {
        chatThrew = true;
        throw new Error("Chat-Löschantwort verloren");
      }
    };
    const nextChat = (await h.rpc("newChat", { id: chatAgent.id })) as { sessionID: string };
    expect(chatThrew).toBe(true);
    const chatAfter = (await h.rpc("get", { id: chatAgent.id })) as unknown as AgentView;
    expect(chatAfter.sessionID).toBe(nextChat.sessionID);
    expect(chatAfter.routine?.automationId).not.toBe(oldChatAutomation);
    expect(h.automations.get(String(chatAfter.routine?.automationId))?.action?.to?.session).toBe(nextChat.sessionID);
    expect(await fs.readdir(path.join(h.dataDir, "routine-journals"))).toEqual([]);

    // D: lead handoff switchAgent executes and throws -> deletion proceeds with new lead.
    const lead = await saveAgent(h, makeAgent({ name: "K68Lead" }));
    const member = await saveAgent(h, makeAgent({ name: "K68Member" }));
    const team = await saveTeam(h, "K68Team", [lead.id, member.id], lead.id);
    const teamChat = await teamSession(h, team.id);
    const origSwitch = h.ctx.session.switchAgent;
    let handoffThrew = false;
    h.ctx.session.switchAgent = async (input: any) => {
      await origSwitch(input);
      if (!handoffThrew && input.sessionID === teamChat && input.agent === member.id) {
        handoffThrew = true;
        throw new Error("Wechselantwort verloren");
      }
    };
    await h.rpc("remove", { id: lead.id });
    expect(handoffThrew).toBe(true);
    expect(h.sessions.get(teamChat)?.agent).toBe(member.id);
    const listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.teams.find((item) => item.id === team.id)?.leadID).toBe(member.id);
    expect(await fs.readdir(path.join(h.dataDir, "deletion-intents"))).toEqual([]);

    // E: switchAgent executes and throws, post-check fails -> journal kept; restart restores old lead.
    const leadE = await saveAgent(h, makeAgent({ name: "K68LeadE" }));
    const memberE = await saveAgent(h, makeAgent({ name: "K68MemberE" }));
    const teamE = await saveTeam(h, "K68TeamE", [leadE.id, memberE.id], leadE.id);
    const chatE = await teamSession(h, teamE.id);
    const origSwitchE = h.ctx.session.switchAgent;
    let handoffThrewE = false;
    h.ctx.session.switchAgent = async (input: any) => {
      await origSwitchE(input);
      if (!handoffThrewE && input.sessionID === chatE && input.agent === memberE.id) {
        handoffThrewE = true;
        h.failNextSessionGet(chatE, new Error("Nachprüfung kaputt"));
        throw new Error("Wechselantwort verloren E");
      }
    };
    await expect(h.rpc("remove", { id: leadE.id })).rejects.toThrow(/unbestätigt|offen|Reparaturfall/);
    expect(handoffThrewE).toBe(true);
    expect(h.sessions.get(chatE)?.agent).toBe(memberE.id);
    expect(await fs.readdir(path.join(h.dataDir, "deletion-intents"))).toHaveLength(1);
    const filesE = await dataFiles(h);
    const sessionsE = sessionsOf(h);
    const automationsE = automationsOf(h);
    await closeHarness(h);
    h = await newHarness({ files: filesE, sessions: sessionsE, automations: automationsE });
    expect(h.sessions.get(chatE)?.agent).toBe(leadE.id);
    expect(await fs.readdir(path.join(h.dataDir, "deletion-intents"))).toEqual([]);
    const filesE2 = await dataFiles(h);
    const sessionsE2 = sessionsOf(h);
    const automationsE2 = automationsOf(h);
    await closeHarness(h);
    h = await newHarness({ files: filesE2, sessions: sessionsE2, automations: automationsE2 });
    expect(h.sessions.get(chatE)?.agent).toBe(leadE.id);
  });

  it("K69 rejects migrated legacy targets with completed or other mismatching fields and keeps both files", async () => {
    const agent = storedAgent("legacy-k69", "LegacyK69", {
      sessionID: "session-legacy-k69",
      sessionDirectory: "/tmp",
    });
    const newRoutine = {
      enabled: true,
      trigger: { type: "cron", cron: "0 9 * * *" },
      prompt: "Neu",
      automationId: "aut-neu-k69",
    };
    const legacy = {
      version: 1,
      agentId: agent.id,
      oldRoutine: null,
      newRoutine,
      newAutomationId: "aut-neu-k69",
    };
    const snapshot = {
      sessionID: "session-legacy-k69",
      sessionDirectory: "/tmp",
      previousSessions: [],
    };
    const baseTarget = {
      version: 3,
      txId: `legacy-${agent.id}`,
      agentId: agent.id,
      createdAt: 1,
      oldRecord: { ...snapshot, routine: null, name: agent.name },
      newRecord: { ...snapshot, routine: newRoutine, name: agent.name },
      oldAutomationId: null,
      newAutomationId: "aut-neu-k69",
      createdRecord: null,
      recoveredOldAutomationId: null,
    };
    // validate the fixture: the plain target is accepted and removes the legacy file
    const ok = await newHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [agent] }),
        "routine-journal.json": JSON.stringify(legacy),
        [`routine-journals/legacy-${agent.id}.json`]: JSON.stringify(baseTarget),
      },
    });
    expect(await fs.readdir(path.join(ok.dataDir, "routine-journals"))).toEqual([`legacy-${agent.id}.json`]);
    await closeHarness(ok);

    const variants: Record<string, any> = {
      completed: { ...baseTarget, completed: true },
      recoveredOldAutomationId: { ...baseTarget, recoveredOldAutomationId: "aut-old-k69" },
      incompleteConfig: { ...baseTarget, incompleteConfig: true },
      finalState: {
        ...baseTarget,
        finalState: {
          record: storedAgent(agent.id, agent.name),
          memoryHash: "0".repeat(64),
        },
      },
    };
    for (const [label, target] of Object.entries(variants)) {
      const legacyText = JSON.stringify(legacy);
      const targetText = JSON.stringify(target);
      const files = {
        "agents.json": JSON.stringify({ version: 1, agents: [agent] }),
        "routine-journal.json": legacyText,
        [`routine-journals/legacy-${agent.id}.json`]: targetText,
      };
      let h = await newHarness({ files });
      await expect(h.rpc("list")).rejects.toThrow(/geladen werden|Migrationsziel/);
      expect(await fs.readFile(path.join(h.dataDir, "routine-journal.json"), "utf8")).toBe(legacyText);
      expect(await fs.readFile(path.join(h.dataDir, "routine-journals", `legacy-${agent.id}.json`), "utf8")).toBe(targetText);
      const actual = await dataFiles(h);
      await closeHarness(h);
      h = await newHarness({ files: actual });
      await expect(h.rpc("list")).rejects.toThrow(/geladen werden|Migrationsziel/);
      expect(await fs.readFile(path.join(h.dataDir, "routine-journal.json"), "utf8")).toBe(legacyText);
      expect(await fs.readFile(path.join(h.dataDir, "routine-journals", `legacy-${agent.id}.json`), "utf8")).toBe(targetText);
      await closeHarness(h);
      void label;
    }
  });
});

async function withFsPatch(
  name: "rename" | "rm",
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

describe("W95-W100 routine names, chats, host values, conflicts and completion", () => {
  it("W95 keeps rename usable for active and paused routines by remembering the confirmed automation name", async () => {
    const h = await newHarness();
    const active = await saveAgent(h, makeAgent({ name: "AltAktiv", routine: makeRoutine(true, "0 9 * * *", "AltPrompt") }));
    const oldActiveAutomation = String(active.routine?.automationId);
    const renamed = await saveExisting(
      h,
      active.id,
      makeAgent({ name: "NeuAktiv", routine: makeRoutine(true, "0 9 * * *", "AltPrompt") }),
    );
    expect(renamed.routine?.automationId).toBe(oldActiveAutomation);
    const renamedDisk = JSON.parse(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8"));
    expect(renamedDisk.agents.find((item: any) => item.id === active.id).routine.automationName).toBe(
      "Agent-Routine: AltAktiv",
    );
    const changed = await saveExisting(
      h,
      active.id,
      makeAgent({ name: "NeuAktiv", routine: makeRoutine(true, "0 9 * * *", "NeuPrompt") }),
    );
    expect(changed.routine?.automationId).not.toBe(oldActiveAutomation);
    const changedAutomation = h.automations.get(String(changed.routine?.automationId));
    expect(changedAutomation?.name).toBe("Agent-Routine: NeuAktiv");
    expect(changedAutomation?.action?.prompt).toBe("NeuPrompt");
    const chatResult = (await h.rpc("newChat", { id: active.id })) as { sessionID: string };
    const activeAfterChat = (await h.rpc("get", { id: active.id })) as unknown as AgentView;
    expect(activeAfterChat.routine?.automationId).toBeTruthy();
    expect(activeAfterChat.routine?.automationId).not.toBe(changed.routine?.automationId);
    expect(h.automations.get(String(activeAfterChat.routine?.automationId))?.action?.to?.session).toBe(chatResult.sessionID);
    expect(h.sessions.get(chatResult.sessionID)?.agent).toBe(active.id);

    const paused = await saveAgent(h, makeAgent({ name: "AltPause", routine: makeRoutine(true, "0 9 * * *", "PausePrompt") }));
    const pausedAutomation = String(paused.routine?.automationId);
    h.automations.get(pausedAutomation)!.status = "paused";
    const pausedRenamed = await saveExisting(
      h,
      paused.id,
      makeAgent({ name: "NeuPause", routine: makeRoutine(true, "0 9 * * *", "PausePrompt") }),
    );
    expect(pausedRenamed.routine?.automationId).toBe(pausedAutomation);
    await expect(h.rpc("newChat", { id: paused.id })).rejects.toThrow(/pausiert/);
    await expect(h.rpc("remove", { id: paused.id })).rejects.toThrow(/pausiert/);
    const pausedDisk = JSON.parse(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8"));
    expect(pausedDisk.agents.find((item: any) => item.id === paused.id).routine.automationName).toBe(
      "Agent-Routine: AltPause",
    );
    const files = await dataFiles(h);
    const sessions = sessionsOf(h);
    const automations = automationsOf(h);
    await closeHarness(h);

    const h2 = await newHarness({ files, sessions, automations });
    const pausedView = (await h2.rpc("get", { id: paused.id })) as unknown as AgentView;
    expect(pausedView.name).toBe("NeuPause");
    expect(pausedView.routine?.automationId).toBe(pausedAutomation);
    await expect(h2.rpc("newChat", { id: paused.id })).rejects.toThrow(/pausiert/);
    const activeView = (await h2.rpc("get", { id: active.id })) as unknown as AgentView;
    expect(activeView.name).toBe("NeuAktiv");
    expect(activeView.routine?.prompt).toBe("NeuPrompt");
    expect(h2.automations.get(String(activeView.routine?.automationId))?.name).toBe("Agent-Routine: NeuAktiv");
  });

  it("W96 listChats filters foreign, team, delegation, shared and archived previous sessions", async () => {
    const current = storedAgent("agent-w96", "Current", {
      sessionID: "session-own",
      previousSessions: [
        "session-own",
        "session-foreign",
        "session-team",
        "session-deleg",
        "session-shared",
        "session-archived",
      ],
    });
    const other = storedAgent("agent-other", "Other", { sessionID: "session-shared" });
    const h = await newHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [current, other] }),
      },
      sessions: [
        { id: "session-own", agent: current.id, title: "Eigener Chat", metadata: {}, location: { directory: "/tmp/work" } },
        { id: "session-foreign", agent: other.id, title: "Fremd", metadata: {}, location: { directory: "/tmp/work" } },
        {
          id: "session-team",
          agent: current.id,
          title: "Team",
          metadata: { agentSidebarTeamId: "team-w96" },
          location: { directory: "/tmp/work" },
        },
        {
          id: "session-deleg",
          agent: current.id,
          title: "Delegation",
          metadata: { agentSidebarDelegation: true, agentSidebarTeamId: "team-w96" },
          location: { directory: "/tmp/work" },
        },
        { id: "session-shared", agent: current.id, title: "Geteilt", metadata: {}, location: { directory: "/tmp/work" } },
        {
          id: "session-archived",
          agent: current.id,
          title: "Archiviert",
          metadata: {},
          archived: true,
          time: { created: 1, archived: 2 },
          location: { directory: "/tmp/work" },
        },
      ],
    });
    const result = (await h.rpc("listChats", { id: current.id })) as { chats: Array<{ id: string; title: string }> };
    expect(result.chats.map((chat) => chat.id)).toEqual(["session-own"]);
    expect(typeof result.chats[0].title).toBe("string");
  });

  it("W97 restores JSON null instructions, missing permissions and custom titles across restarts", async () => {
    const lead = storedAgent("lead-w97", "Lead", { routine: null });
    const team1 = teamRecord("team-w97-1", "W97A", [lead.id], lead.id, "session-w97-1");
    const team2 = teamRecord("team-w97-2", "W97B", [lead.id], lead.id, "session-w97-2");
    const txId = "tx-w97-values";
    const intent = {
      version: 2,
      txId,
      kind: "agent",
      id: lead.id,
      createdAt: 1,
      phase: "preparing",
      entries: [],
      deletedSessions: [],
      sessionSteps: [],
      handoffSteps: [],
      sessionUpdates: [
        {
          teamId: team1.id,
          sessionID: "session-w97-1",
          previousInstruction: null,
          previousInstructionPresent: true,
          previousPermissions: null,
          previousTitle: "Titel Eins",
          state: "confirmed",
        },
        {
          teamId: team2.id,
          sessionID: "session-w97-2",
          previousInstruction: null,
          previousInstructionPresent: false,
          previousPermissions: null,
          previousTitle: "Titel Zwei",
          state: "confirmed",
        },
      ],
      automationDeletes: [],
      replacement: null,
      replacementAutomationId: null,
      replacementSnapshot: null,
      teamSnapshots: [team1, team2],
      agentSnapshot: lead,
      oldAutomationSnapshot: null,
    };
    const sessionBase = (id: string, teamId: string, title: string) => ({
      id,
      agent: lead.id,
      title,
      permissions: undefined,
      metadata: { agentSidebarTeamId: teamId },
      location: { directory: "/tmp/work" },
    });
    let h = await newHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [lead] }),
        "teams.json": JSON.stringify({ version: 1, teams: [team1, team2] }),
        [`deletion-intents/${txId}.json`]: JSON.stringify(intent),
      },
      sessions: [
        sessionBase("session-w97-1", team1.id, "Auto Eins"),
        sessionBase("session-w97-2", team2.id, "Auto Zwei"),
      ],
      instructions: {
        "session-w97-1:agents-sidebar-team": "Alte Anweisung",
        "session-w97-2:agents-sidebar-team": "Temporär",
      },
    });
    expect(h.sessions.get("session-w97-1")?.title).toBe("Titel Eins");
    expect(h.sessions.get("session-w97-1")?.permissions).toEqual([]);
    expect(h.instructions.get("session-w97-1:agents-sidebar-team")).toBeNull();
    expect(h.sessions.get("session-w97-2")?.title).toBe("Titel Zwei");
    expect(h.sessions.get("session-w97-2")?.permissions).toEqual([]);
    expect(h.instructions.has("session-w97-2:agents-sidebar-team")).toBe(false);
    expect(await fs.readdir(path.join(h.dataDir, "deletion-intents"))).toEqual([]);
    const markers = JSON.parse(await fs.readFile(path.join(h.dataDir, "restored-host-titles.json"), "utf8"));
    expect(markers.sessionIDs).toEqual(expect.arrayContaining(["session-w97-1", "session-w97-2"]));
    const files1 = await dataFiles(h);
    const sessions1 = sessionsOf(h);
    const instructions1 = Object.fromEntries(h.instructions.entries());
    await closeHarness(h);

    h = await newHarness({ files: files1, sessions: sessions1, instructions: instructions1 });
    await new Promise((resolve) => setImmediate(resolve));
    await new Promise((resolve) => setImmediate(resolve));
    expect(h.sessions.get("session-w97-1")?.title).toBe("Titel Eins");
    expect(h.sessions.get("session-w97-2")?.title).toBe("Titel Zwei");
    expect(h.sessions.get("session-w97-1")?.permissions).toEqual([]);
    expect(h.instructions.get("session-w97-1:agents-sidebar-team")).toBeNull();
    expect(h.instructions.has("session-w97-2:agents-sidebar-team")).toBe(false);
    const files2 = await dataFiles(h);
    const sessions2 = sessionsOf(h);
    const instructions2 = Object.fromEntries(h.instructions.entries());
    await closeHarness(h);

    h = await newHarness({ files: files2, sessions: sessions2, instructions: instructions2 });
    await new Promise((resolve) => setImmediate(resolve));
    await new Promise((resolve) => setImmediate(resolve));
    expect(h.sessions.get("session-w97-1")?.title).toBe("Titel Eins");
    expect(h.sessions.get("session-w97-2")?.title).toBe("Titel Zwei");
    expect(h.instructions.get("session-w97-1:agents-sidebar-team")).toBeNull();
    expect(h.instructions.has("session-w97-2:agents-sidebar-team")).toBe(false);
  });

  it("W98 keeps confirmed previous chats when adopting a legacy replacement snapshot without previousSessions", async () => {
    const base = await newHarness();
    const agent = await saveAgent(base, makeAgent({ name: "Hist", routine: makeRoutine(true, "0 9 * * *", "Rout") }));
    const firstChat = String(agent.sessionID);
    const next = (await base.rpc("newChat", { id: agent.id })) as { sessionID: string };
    const diskAgents = await fs.readFile(path.join(base.dataDir, "agents.json"), "utf8");
    const diskMemory = await fs.readFile(path.join(base.dataDir, "memory", `${agent.id}.md`), "utf8").catch(() => "");
    const baseSessions = sessionsOf(base);
    const record = JSON.parse(diskAgents).agents[0];
    expect(record.previousSessions).toContain(firstChat);
    await closeHarness(base);

    const txId = "tx-w98-history";
    const newSessionID = "session-w98-new";
    const intent = {
      version: 2,
      txId,
      kind: "agent",
      id: agent.id,
      createdAt: 1,
      phase: "preparing",
      entries: [],
      deletedSessions: [],
      sessionSteps: [],
      handoffSteps: [],
      sessionUpdates: [],
      automationDeletes: [],
      replacement: null,
      replacementAutomationId: "aut-w98-new",
      replacementSnapshot: {
        sessionID: newSessionID,
        sessionDirectory: "/tmp/work",
      },
      teamSnapshots: [],
      agentSnapshot: null,
      oldAutomationSnapshot: null,
    };
    let h = await newHarness({
      files: {
        "agents.json": diskAgents,
        [`memory/${agent.id}.md`]: diskMemory,
        [`deletion-intents/${txId}.json`]: JSON.stringify(intent),
      },
      sessions: [
        ...baseSessions,
        { id: newSessionID, agent: agent.id, title: "Neu", metadata: {}, location: { directory: "/tmp/work" } },
      ],
      automations: [
        snapshotAutomation({
          id: "aut-w98-new",
          name: "Agent-Routine: Hist",
          trigger: { type: "cron", cron: "0 9 * * *" },
          action: { type: "prompt", prompt: "Rout", to: { session: newSessionID } },
        }),
      ],
    });
    const view = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(view.sessionID).toBe(newSessionID);
    expect(view.routine?.automationId).toBe("aut-w98-new");
    expect(view.previousSessions).toEqual(expect.arrayContaining([firstChat]));
    expect(view.previousSessions).not.toContain(next.sessionID);
    expect(await fs.readdir(path.join(h.dataDir, "deletion-intents"))).toEqual([]);
    const files = await dataFiles(h);
    const sessions = sessionsOf(h);
    const automations = automationsOf(h);
    await closeHarness(h);

    h = await newHarness({ files, sessions, automations });
    const restarted = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(restarted.sessionID).toBe(newSessionID);
    expect(restarted.previousSessions).toEqual(expect.arrayContaining([firstChat]));
  });

  it("W99 distinguishes expected replacement candidates, paused automations, conflicts and unknown ownership", async () => {
    const base = await newHarness();
    const agent = await saveAgent(base, makeAgent({ name: "Agent", routine: makeRoutine(true, "0 9 * * *", "Shared") }));
    const diskAgents = await fs.readFile(path.join(base.dataDir, "agents.json"), "utf8");
    const diskMemory = await fs.readFile(path.join(base.dataDir, "memory", `${agent.id}.md`), "utf8").catch(() => "");
    const baseSessions = sessionsOf(base);
    const record = JSON.parse(diskAgents).agents[0];
    await closeHarness(base);
    const newSessionID = "session-w99-new";
    const newSession = {
      id: newSessionID,
      agent: record.id,
      title: "Neu",
      metadata: {},
      location: { directory: "/tmp/work" },
    };
    const othersSession = {
      id: "session-w99-other",
      agent: "foreign-agent",
      title: "Fremd",
      metadata: {},
      location: { directory: "/tmp/work" },
    };
    const candidateMarker = "aut-create-w99";
    const candidate = snapshotAutomation({
      id: "aut-w99-cand",
      name: `Agent-Routine: ${record.name}`,
      trigger: record.routine.trigger,
      action: { type: "prompt", prompt: "Shared", to: { session: newSessionID } },
      state: { agentSidebarCreateId: candidateMarker },
    });
    const txId = "tx-w99";
    const intent = {
      version: 2,
      txId,
      kind: "agent",
      id: record.id,
      createdAt: 1,
      phase: "preparing",
      entries: [],
      deletedSessions: [],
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
      baselineAutomationIDs: [],
      automationCreateMarker: candidateMarker,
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
    const files = {
      "agents.json": diskAgents,
      [`memory/${record.id}.md`]: diskMemory,
      [`deletion-intents/${txId}.json`]: JSON.stringify(intent),
    };

    // expected candidate + paused unrelated automation targeting same session -> adopt candidate
    let h = await newHarness({
      files,
      sessions: [...baseSessions, newSession],
      automations: [
        candidate,
        snapshotAutomation({
          id: "aut-w99-paused",
          name: "Agent-Routine: Andere",
          status: "paused",
          action: { type: "prompt", prompt: "Andere", to: { session: newSessionID } },
        }),
      ],
    });
    const adopted = (await h.rpc("get", { id: record.id })) as unknown as AgentView;
    expect(adopted.sessionID).toBe(newSessionID);
    expect(adopted.routine?.automationId).toBe("aut-w99-cand");
    expect(await fs.readdir(path.join(h.dataDir, "deletion-intents"))).toEqual([]);
    const filesA = await dataFiles(h);
    const sessionsA = sessionsOf(h);
    const automationsA = automationsOf(h);
    await closeHarness(h);
    let hA = await newHarness({ files: filesA, sessions: sessionsA, automations: automationsA });
    const adoptedRestart = (await hA.rpc("get", { id: record.id })) as unknown as AgentView;
    expect(adoptedRestart.sessionID).toBe(newSessionID);
    expect(adoptedRestart.routine?.automationId).toBe("aut-w99-cand");
    expect(await fs.readdir(path.join(hA.dataDir, "deletion-intents")).catch(() => [])).toEqual([]);
    await closeHarness(hA);

    // ownership read failure for another active automation -> stay open; later restart confirms unrelated
    h = await newHarness({
      files,
      sessions: [...baseSessions, newSession, othersSession],
      automations: [
        candidate,
        snapshotAutomation({
          id: "aut-w99-other",
          name: "Other",
          action: { type: "prompt", prompt: "Other", to: { session: othersSession.id } },
        }),
      ],
      sessionGetFailures: [{ sessionID: othersSession.id, error: new Error("Lesefehler") }],
    });
    expect(await fs.readdir(path.join(h.dataDir, "deletion-intents"))).toEqual([`${txId}.json`]);
    expect(h.automations.has("aut-w99-cand")).toBe(true);
    const filesB = await dataFiles(h);
    const sessionsB = sessionsOf(h);
    const automationsB = automationsOf(h);
    await closeHarness(h);
    h = await newHarness({ files: filesB, sessions: sessionsB, automations: automationsB });
    expect(h.automations.has("aut-w99-cand")).toBe(true);
    expect(await fs.readdir(path.join(h.dataDir, "deletion-intents"))).toEqual([]);
    expect(((await h.rpc("get", { id: record.id })) as unknown as AgentView).routine?.automationId).toBe(
      "aut-w99-cand",
    );
    await closeHarness(h);

    // confirmed active conflict targeting the record's session -> stay open
    h = await newHarness({
      files,
      sessions: [...baseSessions, newSession],
      automations: [
        candidate,
        snapshotAutomation({
          id: "aut-w99-conflict",
          name: "Conflict",
          action: { type: "prompt", prompt: "Conflict", to: { session: newSessionID } },
        }),
      ],
    });
    expect(await fs.readdir(path.join(h.dataDir, "deletion-intents"))).toEqual([`${txId}.json`]);
    expect(((await h.rpc("get", { id: record.id })) as unknown as AgentView).routine?.automationId).toBe(
      record.routine.automationId,
    );
  });

  it("W100 surfaces combined journal completion errors and recovers completion from verified final state", async () => {
    const h = await newHarness();
    const agent = await saveAgent(
      h,
      makeAgent({
        name: "W100",
        memory: "Alt",
        customSkills: [{ id: "w100-skill", name: "W100Skill", description: "d", content: "Skill-Inhalt" }],
        routine: makeRoutine(true, "0 9 * * *", "Alt"),
      }),
    );
    const oldAutomation = String(agent.routine?.automationId);
    let writeFailed = false;
    let removeFailed = false;
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (String(to).includes("/routine-journals/") && String(to).endsWith(".json")) {
          const content = await fs.readFile(String(from), "utf8").catch(() => "");
          if (content.includes('"completed": true')) {
            writeFailed = true;
            throw new Error("Abschlussmarkierung kaputt");
          }
        }
        return original(from, to);
      },
      async () => {
        await withFsPatch(
          "rm",
          (original) => async (file, options) => {
            if (String(file).includes("/routine-journals/") && String(file).endsWith(".json")) {
              removeFailed = true;
              throw new Error("Journalentfernung kaputt");
            }
            return original(file, options);
          },
          async () => {
            await expect(
              saveExisting(
                h,
                agent.id,
                makeAgent({
                  name: "W100",
                  memory: "Neu",
                  customSkills: [{ id: "w100-skill", name: "W100Skill", description: "d", content: "Skill-Inhalt" }],
                  routine: makeRoutine(true, "0 9 * * *", "Neu"),
                }),
              ),
            ).rejects.toThrow(/gespeichert|Journal/);
          },
        );
      },
    );
    expect(writeFailed).toBe(true);
    expect(removeFailed).toBe(true);
    const diskAgents = JSON.parse(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8"));
    const persisted = diskAgents.agents.find((item: any) => item.id === agent.id);
    expect(persisted.routine.enabled).toBe(true);
    expect(persisted.routine.prompt).toBe("Neu");
    expect(persisted.routine.automationId).not.toBe(oldAutomation);
    expect(await fs.readFile(path.join(h.dataDir, "memory", `${agent.id}.md`), "utf8")).toBe("Neu");
    const journals = await fs.readdir(path.join(h.dataDir, "routine-journals"));
    expect(journals).toHaveLength(1);
    const journalText = await fs.readFile(path.join(h.dataDir, "routine-journals", journals[0]), "utf8");
    const journal = JSON.parse(journalText);
    expect(journal.incompleteConfig).toBe(true);
    expect(journal.completed).not.toBe(true);
    expect(journal.finalState).toBeTruthy();
    const files1 = await dataFiles(h);
    const sessions1 = sessionsOf(h);
    const automations1 = automationsOf(h);
    await closeHarness(h);
    const skillRel = `skills/${agent.id}/w100-skill/SKILL.md`;
    const missingFiles = { ...files1 };
    delete missingFiles[skillRel];
    let hNeg = await newHarness({ files: missingFiles, sessions: sessions1, automations: automations1 });
    expect(((await hNeg.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "routine")).toBe(true);
    expect(Object.prototype.hasOwnProperty.call(await dataFiles(hNeg), skillRel)).toBe(false);
    expect(hNeg.automations.has(persisted.routine.automationId)).toBe(true);
    await closeHarness(hNeg);
    const corruptFiles = { ...files1, [skillRel]: "Manipulierter Inhalt" };
    hNeg = await newHarness({ files: corruptFiles, sessions: sessions1, automations: automations1 });
    expect(((await hNeg.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "routine")).toBe(true);
    expect(await fs.readFile(path.join(hNeg.dataDir, skillRel), "utf8")).toBe("Manipulierter Inhalt");
    await closeHarness(hNeg);

    let h2 = await newHarness({ files: files1, sessions: sessions1, automations: automations1 });
    let listed = (await h2.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((repair) => repair.kind === "routine")).toBe(false);
    expect(await fs.readdir(path.join(h2.dataDir, "routine-journals"))).toEqual([]);
    let view = (await h2.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(view.routine?.enabled).toBe(true);
    expect(view.routine?.prompt).toBe("Neu");
    expect(view.routine?.automationId).toBe(persisted.routine.automationId);
    expect(view.memory).toBe("Neu");
    expect(h2.automations.has(String(view.routine?.automationId))).toBe(true);
    expect(h2.automations.has(oldAutomation)).toBe(false);
    const files2 = await dataFiles(h2);
    const sessions2 = sessionsOf(h2);
    const automations2 = automationsOf(h2);
    await closeHarness(h2);

    h2 = await newHarness({ files: files2, sessions: sessions2, automations: automations2 });
    listed = (await h2.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((repair) => repair.kind === "routine")).toBe(false);
    view = (await h2.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(view.routine?.prompt).toBe("Neu");
    expect(view.memory).toBe("Neu");
  });

  it("W93 restores the journaled name, old directory and model after a combined change with an archived session", async () => {
    const h = await newHarness();
    const oldDir = path.join(h.workdir, "w93-old");
    const newDir = path.join(h.workdir, "w93-new");
    await fs.mkdir(oldDir, { recursive: true });
    await fs.mkdir(newDir, { recursive: true });
    const oldModel = { providerID: "test", id: "test-model" };
    const newModel = { providerID: "test", id: "test-model-2" };
    const agent = await saveAgent(
      h,
      makeAgent({
        name: "AltW93",
        directory: oldDir,
        model: oldModel,
        routine: makeRoutine(true, "0 9 * * *", "AltPrompt"),
      }),
    );
    const oldSession = String(agent.sessionID);
    const oldAutomation = String(agent.routine?.automationId);
    const oldHostSession = h.sessions.get(oldSession)!;
    oldHostSession.archived = true;
    oldHostSession.time.archived = Date.now();
    let creates = 0;
    h.setAutomationCreateHook(async () => {
      creates += 1;
      if (creates === 1) throw Object.assign(new Error("Neue Routine kaputt"), { status: 400 });
    });
    await expect(
      saveExisting(
        h,
        agent.id,
        makeAgent({
          name: "NeuW93",
          directory: newDir,
          model: newModel,
          routine: makeRoutine(true, "0 9 * * *", "NeuPrompt"),
        }),
      ),
    ).rejects.toThrow(/Routine konnte nicht angelegt werden/);
    expect(creates).toBeGreaterThanOrEqual(2);
    const view = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(view.name).toBe("AltW93");
    expect(view.directory).toBe(oldDir);
    expect(view.model).toEqual(oldModel);
    expect(view.routine?.prompt).toBe("AltPrompt");
    expect(view.routine?.automationId).toBeTruthy();
    expect(view.routine?.automationId).not.toBe(oldAutomation);
    expect(view.sessionID).not.toBe(oldSession);
    const restoredAutomation = h.automations.get(String(view.routine?.automationId));
    expect(restoredAutomation?.name).toBe("Agent-Routine: AltW93");
    expect(restoredAutomation?.action?.to?.session).toBe(view.sessionID);
    const restoredSession = h.sessions.get(String(view.sessionID));
    expect(restoredSession?.location?.directory).toBe(oldDir);
    expect(restoredSession?.model).toEqual(oldModel);
  });
});

describe("K61 combined delegation create loss", () => {
  it("rejects a lost create response whose recovered session has wrong ownership and keeps the pending marker", async () => {
    const h = await newHarness();
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const member = await saveAgent(h, makeAgent({ name: "Member" }));
    const team = await saveTeam(h, "K61Kombi", [lead.id, member.id], lead.id);
    const leadSession = await teamSession(h, team.id);
    const originalCreate = h.ctx.session.create;
    let injected = false;
    h.ctx.session.create = async (input: any) => {
      const created = await originalCreate(input);
      const info = created?.data ?? created;
      if (!injected && info?.metadata?.agentSidebarDelegation === true) {
        injected = true;
        info.metadata = { ...info.metadata, agentSidebarTeamId: "fremdes-team" };
        throw new Error("Delegationsantwort verloren");
      }
      return created;
    };
    const result = await h.tool(
      "team_delegate",
      { member: "Member", task: "Kombinierter Verlust" },
      { sessionID: leadSession, agent: lead.id },
    );
    expect(injected).toBe(true);
    expect(result.content).toMatch(/nicht als temporäre Session|Ausgang|Vormerkung/);
    const createdSession = Array.from(h.sessions.values()).find(
      (session) => session.metadata?.agentSidebarDelegation === true,
    );
    expect(createdSession).toBeTruthy();
    expect(createdSession!.messages).toHaveLength(0);
    const cleanup = JSON.parse(await fs.readFile(path.join(h.dataDir, "delegation-cleanups.json"), "utf8"));
    expect((cleanup.pending?.length ?? 0) + (cleanup.items?.length ?? 0)).toBeGreaterThan(0);
    const listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((repair) => repair.kind === "delegation")).toBe(true);
    const files = await dataFiles(h);
    const sessions = sessionsOf(h);
    const automations = automationsOf(h);
    await closeHarness(h);

    const h2 = await newHarness({ files, sessions, automations });
    expect(h2.sessions.has(createdSession!.id)).toBe(true);
    expect(h2.removedSessions).not.toContain(createdSession!.id);
    expect(h2.sessions.get(createdSession!.id)?.messages ?? []).toHaveLength(0);
    const listed2 = (await h2.rpc("list")) as unknown as ListResult;
    expect(listed2.repairs?.some((repair) => repair.kind === "delegation")).toBe(true);
    const files2 = await dataFiles(h2);
    const sessions2 = sessionsOf(h2);
    const automations2 = automationsOf(h2);
    await closeHarness(h2);

    const h3 = await newHarness({ files: files2, sessions: sessions2, automations: automations2 });
    expect(h3.sessions.has(createdSession!.id)).toBe(true);
    expect(h3.sessions.get(createdSession!.id)?.messages ?? []).toHaveLength(0);
  });
});
