import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { AgentInput, AgentView, ListResult, TeamView } from "../src/types.js";
import { createHarness, type Harness } from "./harness.js";
import { keepSingleRoutine } from "./single-routine.js";

// The code for the single routine from before the list; see src/single-routine.ts.
keepSingleRoutine([
  "K74 performs complete preflight before file restoration or host deletion",
  "W102 hydrates the host automation name for active and paused legacy routines before rename",
  "W104 treats done automation status as unknown blocking and accepts a journalized missing target session",
  "W105 never adopts or confirms a paused or done single matching automation",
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
async function newHarness(options: any = {}): Promise<Harness> {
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
async function restartFrom(h: Harness, options: Record<string, any> = {}): Promise<Harness> {
  const exceptions = options.exceptions ?? null;
  const previousReserved = reservedByHarness.get(h) ?? { sessions: [], automations: [] };
  const reservedSessionIDs = Array.from(
    new Set([
      ...(options.reservedSessionIDs ?? []),
      ...previousReserved.sessions,
      ...Array.from(h.sessions.keys()),
      ...h.createdSessions,
      ...h.removedSessions,
      ...(options.sessions ?? []).map((item: any) => String(item?.id ?? "")).filter(Boolean),
    ]),
  );
  const reservedAutomationIDs = Array.from(
    new Set([
      ...(options.reservedAutomationIDs ?? []),
      ...previousReserved.automations,
      ...Array.from(h.automations.keys()),
      ...h.createdAutomations,
      ...h.deletedAutomations,
      ...(options.automations ?? []).map((item: any) => String(item?.id ?? "")).filter(Boolean),
    ]),
  );
  const state = {
    files: options.files ?? (await dataFiles(h)),
    sessions: options.sessions ?? sessionsOf(h),
    automations: options.automations ?? automationsOf(h),
    instructions: options.instructions ?? Object.fromEntries(h.instructions.entries()),
    reservedSessionIDs,
    reservedAutomationIDs,
  };
  let files = state.files;
  if (exceptions) {
    files = { ...files };
    for (const [name, value] of Object.entries(exceptions)) {
      if (value === null) delete files[name];
      else files[name] = value;
    }
  }
  await closeHarness(h);
  return newHarness({
    files,
    sessions: state.sessions,
    automations: state.automations,
    instructions: state.instructions,
    reservedSessionIDs: state.reservedSessionIDs,
    reservedAutomationIDs: state.reservedAutomationIDs,
  });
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
function sessionsOf(h: Harness): any[] {
  return Array.from(h.sessions.values()).map((item) => cloneHost(item) as any);
}
function automationsOf(h: Harness): any[] {
  return Array.from(h.automations.values()).map((item) => cloneHost(item) as any);
}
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

describe("K70-K74 startup and recovery ordering", () => {
  it("K70 restores moved skill files without loadRecords recreating them first and survives two restarts", async () => {
    const h1 = await newHarness();
    const agent = await saveAgent(
      h1,
      makeAgent({
        name: "SkillCrash",
        memory: "MemoryInhalt",
        customSkills: [{ id: "own-skill", name: "Own", description: "d", content: "SkillInhalt" }],
      }),
    );
    const originalFiles = await dataFiles(h1);
    const memoryPath = `memory/${agent.id}.md`;
    const skillPath = Object.keys(originalFiles).find((name) => name.startsWith(`skills/${agent.id}/`) && name.endsWith("SKILL.md"));
    expect(skillPath).toBeTruthy();
    const txId = "tx-k70-skill";
    const record = JSON.parse(originalFiles["agents.json"]).agents[0];
    const intent = {
      version: 2,
      txId,
      kind: "agent",
      id: agent.id,
      createdAt: 1,
      phase: "preparing",
      entries: [
        { path: `memory/${agent.id}.md`, state: "moved" },
        { path: `skills/${agent.id}`, state: "moved" },
      ],
      deletedSessions: [],
      missingTeamSessions: [],
      sessionSteps: [],
      handoffSteps: [],
      sessionUpdates: [],
      automationDeletes: [],
      replacement: null,
      replacementAutomationId: null,
      replacementSnapshot: null,
      teamSnapshots: [],
      agentSnapshot: record,
      oldAutomationSnapshot: null,
    };
    const files: Record<string, string> = {
      "agents.json": originalFiles["agents.json"],
      [`deletion-intents/${txId}.json`]: JSON.stringify(intent, null, 2),
      [`deletion-trash/${txId}/${memoryPath}`]: originalFiles[memoryPath],
      [`deletion-trash/${txId}/${skillPath!}`]: originalFiles[skillPath!],
    };
    let h = await newHarness({ files });
    let listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((repair) => repair.txId === txId)).toBe(false);
    expect(await fs.readFile(path.join(h.dataDir, memoryPath), "utf8")).toBe("MemoryInhalt");
    expect(await fs.readFile(path.join(h.dataDir, skillPath!), "utf8")).toContain("SkillInhalt");
    expect(await fs.readdir(path.join(h.dataDir, "deletion-intents")).catch(() => [])).toEqual([]);
    const view = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(view.memory).toBe("MemoryInhalt");
    const files1 = await dataFiles(h);
    const sessions1 = sessionsOf(h);
    const automations1 = automationsOf(h);
    h = await restartFrom(h, { files: files1, sessions: sessions1, automations: automations1 });
    listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((repair) => repair.txId === txId)).toBe(false);
    expect(await fs.readFile(path.join(h.dataDir, memoryPath), "utf8")).toBe("MemoryInhalt");
    expect(await fs.readFile(path.join(h.dataDir, skillPath!), "utf8")).toContain("SkillInhalt");
  });

  it("K71 checks the raw stored team end state before cleanup and accepts only the actual expected state", async () => {
    const txId = "tx-k71-teamstate";
    const member = storedAgent("member-k71", "Member", { sessionID: "session-member-k71" });
    const leadId = "lead-k71";
    const routine = {
      ...makeRoutine(true, "0 9 * * *", "Rout"),
      automationId: "aut-k71",
      automationName: "Agent-Routine: Lead",
    };
    const team = teamRecord("team-k71", "K71", [leadId, member.id], leadId, "session-team-k71");
    const intent = {
      version: 2,
      txId,
      kind: "agent",
      id: leadId,
      createdAt: 1,
      phase: "preparing",
      entries: [{ path: `memory/${leadId}.md`, state: "moved" }],
      deletedSessions: [],
      missingTeamSessions: [],
      sessionSteps: [],
      handoffSteps: [],
      sessionUpdates: [],
      automationDeletes: [{ automationId: "aut-k71", state: "planned" }],
      replacement: null,
      replacementAutomationId: null,
      replacementSnapshot: null,
      teamSnapshots: [team],
      agentSnapshot: storedAgent(leadId, "Lead", {
        routine,
        sessionID: "session-lead-k71",
        sessionDirectory: "/tmp/work",
      }),
      oldAutomationSnapshot: {
        routine,
        snapshot: { sessionID: "session-lead-k71", sessionDirectory: "/tmp/work", previousSessions: [] },
      },
    };
    const original = JSON.stringify(intent, null, 2);
    const sessions = [
      { id: "session-lead-k71", agent: leadId, title: "Lead", metadata: {}, location: { directory: "/tmp/work" } },
      {
        id: "session-team-k71",
        agent: leadId,
        title: "Team",
        metadata: { agentSidebarTeamId: team.id },
        location: { directory: "/tmp/work" },
      },
    ];
    const automations = [
      snapshotAutomation({
        id: "aut-k71",
        name: "Agent-Routine: Lead",
        action: { type: "prompt", prompt: "Rout", to: { session: "session-lead-k71" } },
      }),
    ];
    const agentsText = JSON.stringify({ version: 1, agents: [member] });
    const oldTeamFiles = {
      "agents.json": agentsText,
      "teams.json": JSON.stringify({ version: 1, teams: [team] }),
      [`deletion-intents/${txId}.json`]: original,
      [`deletion-trash/${txId}/memory/${leadId}.md`]: "Sicherung",
    };
    let h = await newHarness({ files: oldTeamFiles, sessions, automations });
    let listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((repair) => repair.txId === txId)).toBe(true);
    expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${txId}.json`), "utf8")).toBe(original);
    expect(await fs.readFile(path.join(h.dataDir, "deletion-trash", txId, "memory", `${leadId}.md`), "utf8")).toBe("Sicherung");
    expect(h.automations.has("aut-k71")).toBe(true);
    expect(h.sessions.has("session-lead-k71")).toBe(true);
    h = await restartFrom(h, { reservedAutomationIDs: ["aut-k71"], reservedSessionIDs: ["session-lead-k71", "session-team-k71"] });
    listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((repair) => repair.txId === txId)).toBe(true);
    expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${txId}.json`), "utf8")).toBe(original);
    expect(h.automations.has("aut-k71")).toBe(true);

    const expectedFiles = {
      ...oldTeamFiles,
      "teams.json": JSON.stringify({
        version: 1,
        teams: [{ ...team, memberIDs: [member.id], leadID: member.id }],
      }),
    };
    let hp = await newHarness({ files: expectedFiles, sessions, automations });
    listed = (await hp.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((repair) => repair.txId === txId)).toBe(false);
    expect(hp.automations.has("aut-k71")).toBe(false);
    expect(await fs.readdir(path.join(hp.dataDir, "deletion-intents")).catch(() => [])).toEqual([]);
    hp = await restartFrom(hp, { reservedAutomationIDs: ["aut-k71"], reservedSessionIDs: ["session-lead-k71", "session-team-k71"] });
    expect(hp.automations.has("aut-k71")).toBe(false);
    expect(((await hp.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.txId === txId)).toBe(false);
  });

  it("K72 blocks reverse dependent writes, routine recovery and delegation cleanup when agents.json is missing", async () => {
    const team = teamRecord("team-k72", "K72", ["member-k72"], "member-k72", "session-team-k72");
    const txId = "tx-k72-reverse";
    const intent = {
      version: 2,
      txId,
      kind: "team",
      id: team.id,
      createdAt: 1,
      phase: "preparing",
      entries: [],
      deletedSessions: [],
      missingTeamSessions: [],
      sessionSteps: [{ sessionID: String(team.sessionID), ownerKind: "team", teamId: team.id, state: "planned" }],
      handoffSteps: [],
      sessionUpdates: [],
      automationDeletes: [],
      replacement: null,
      replacementAutomationId: null,
      replacementSnapshot: null,
      teamSnapshots: [team],
      agentSnapshot: null,
      oldAutomationSnapshot: null,
    };
    const routineJournal = {
      version: 3,
      txId: "tx-k72-routine",
      agentId: "agent-k72-routine",
      createdAt: 1,
      oldRecord: {
        sessionID: null,
        sessionDirectory: null,
        previousSessions: [],
        routine: null,
        name: "RoutineK72",
      },
      newRecord: {
        sessionID: null,
        sessionDirectory: null,
        previousSessions: [],
        routine: { enabled: true, trigger: { type: "cron", cron: "0 9 * * *" }, prompt: "Neu", automationId: null },
        name: "RoutineK72",
      },
      oldAutomationId: null,
      newAutomationId: null,
      createdRecord: {
        ...storedAgent("agent-k72-routine", "RoutineK72", {
          routine: { enabled: true, trigger: { type: "cron", cron: "0 9 * * *" }, prompt: "Neu", automationId: null },
        }),
      },
      recoveredOldAutomationId: null,
    };
    const files = {
      "teams.json": JSON.stringify({ version: 1, teams: [team] }),
      [`deletion-intents/${txId}.json`]: JSON.stringify(intent, null, 2),
      "routine-journals/tx-k72-routine.json": JSON.stringify(routineJournal, null, 2),
      "delegation-cleanups.json": JSON.stringify({
        version: 1,
        items: [
          {
            sessionID: "session-deleg-k72",
            teamId: team.id,
            memberId: "member-k72",
            createdAt: 1,
          },
        ],
        pending: [],
      }),
    };
    const sessions = [
      {
        id: "session-team-k72",
        agent: "member-k72",
        title: "Team",
        metadata: { agentSidebarTeamId: team.id },
        location: { directory: "/tmp/work" },
      },
      {
        id: "session-deleg-k72",
        agent: "member-k72",
        title: "Delegation",
        metadata: { agentSidebarDelegation: true, agentSidebarTeamId: team.id },
        location: { directory: "/tmp/work" },
      },
    ];
    let h = await newHarness({ files, sessions });
    const listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((repair) => repair.kind === "deletion" && repair.txId === txId)).toBe(true);
    expect(listed.repairs?.some((repair) => repair.kind === "routine" && repair.txId === "tx-k72-routine")).toBe(true);
    expect(h.createdAutomations).toHaveLength(0);
    await expect(fs.access(path.join(h.dataDir, "agents.json"))).rejects.toThrow();
    await expect(saveAgent(h, makeAgent({ name: "FremdK72" }))).rejects.toThrow(/Datenbestand|gesperrt/);
    await expect(fs.access(path.join(h.dataDir, "agents.json"))).rejects.toThrow();
    expect(h.sessions.has("session-deleg-k72")).toBe(true);
    expect(h.removedSessions).not.toContain("session-deleg-k72");
    const filesAfter = await dataFiles(h);
    expect(filesAfter["routine-journals/tx-k72-routine.json"]).toBe(files["routine-journals/tx-k72-routine.json"]);
    expect(filesAfter["delegation-cleanups.json"]).toBe(files["delegation-cleanups.json"]);
    h = await restartFrom(h, { files: filesAfter, sessions: sessionsOf(h), reservedSessionIDs: ["session-team-k72", "session-deleg-k72"] });
    expect(h.sessions.has("session-deleg-k72")).toBe(true);
    await expect(fs.access(path.join(h.dataDir, "agents.json"))).rejects.toThrow();
    expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "routine")).toBe(true);
  });

  it("K73 binds agent id, automation snapshots and missing-session proof before recovery actions", async () => {
    const routine = {
      ...makeRoutine(true, "0 9 * * *", "Rout"),
      automationId: "aut-A",
      automationName: "Agent-Routine: Lead",
    };
    const session = {
      id: "session-k73",
      agent: "lead-k73",
      title: "Lead",
      metadata: {},
      location: { directory: "/tmp/work" },
    };
    const baseIntent = (txId: string): any => ({
      version: 2,
      txId,
      kind: "agent",
      id: "lead-k73",
      createdAt: 1,
      phase: "preparing",
      entries: [],
      deletedSessions: [],
      missingTeamSessions: [],
      sessionSteps: [],
      handoffSteps: [],
      sessionUpdates: [],
      automationDeletes: [{ automationId: "aut-A", state: "planned" }],
      replacement: null,
      replacementAutomationId: null,
      replacementSnapshot: null,
      teamSnapshots: [],
      agentSnapshot: storedAgent("lead-k73", "Lead", {
        routine,
        sessionID: "session-k73",
        sessionDirectory: "/tmp/work",
      }),
      oldAutomationSnapshot: {
        routine: { ...routine },
        snapshot: { sessionID: "session-k73", sessionDirectory: "/tmp/work", previousSessions: [] },
      },
    });
    const liveA = snapshotAutomation({
      id: "aut-A",
      name: "Agent-Routine: Lead",
      action: { type: "prompt", prompt: "Rout", to: { session: "session-k73" } },
    });
    // positive control: identical consistent resources resolve and delete the automation
    const positive = baseIntent("tx-k73-positive");
    let hp = await newHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [] }),
        [`deletion-intents/${positive.txId}.json`]: JSON.stringify(positive, null, 2),
      },
      sessions: [session],
      automations: [liveA],
      reservedAutomationIDs: ["aut-A"],
      reservedSessionIDs: ["session-k73"],
    });
    expect(((await hp.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.txId === positive.txId)).toBe(false);
    expect(hp.automations.has("aut-A")).toBe(false);
    expect(await fs.readdir(path.join(hp.dataDir, "deletion-intents")).catch(() => [])).toEqual([]);
    await closeHarness(hp);

    const variants: Array<{ name: string; intent: any; expectedRepair: RegExp }> = [
      {
        name: "wrong agent id",
        expectedRepair: /widersprechen/i,
        intent: (() => {
          const intent = baseIntent("tx-k73-agentid");
          intent.agentSnapshot = { ...intent.agentSnapshot, id: "other-agent" };
          return intent;
        })(),
      },
      {
        name: "differing original session",
        expectedRepair: /widersprechen/i,
        intent: (() => {
          const intent = baseIntent("tx-k73-oldsession");
          intent.oldAutomationSnapshot.snapshot.sessionID = "session-other";
          return intent;
        })(),
      },
      {
        name: "replacement id equals original id",
        expectedRepair: /widersprechen/i,
        intent: (() => {
          const intent = baseIntent("tx-k73-replaceid");
          intent.replacementAutomationId = "aut-A";
          intent.replacementSnapshot = {
            sessionID: "session-k73",
            sessionDirectory: "/tmp/work",
            previousSessions: [],
          };
          return intent;
        })(),
      },
      {
        name: "missing target without explicit step",
        expectedRepair: /Offener Lösch-Reparaturfall/i,
        intent: (() => {
          const intent = baseIntent("tx-k73-missing");
          intent.agentSnapshot = { ...intent.agentSnapshot, sessionID: "session-gone" };
          intent.oldAutomationSnapshot.snapshot.sessionID = "session-gone";
          intent.deletedSessions = ["session-gone"];
          intent.sessionSteps = [];
          return intent;
        })(),
      },
    ];
    for (const variant of variants) {
      const original = JSON.stringify(variant.intent, null, 2);
      const live =
        variant.name === "missing target without explicit step"
          ? snapshotAutomation({
              id: "aut-A",
              name: "Agent-Routine: Lead",
              action: { type: "prompt", prompt: "Rout", to: { session: "session-gone" } },
            })
          : liveA;
      let h = await newHarness({
        files: {
          "agents.json": JSON.stringify({ version: 1, agents: [] }),
          [`deletion-intents/${variant.intent.txId}.json`]: original,
        },
        sessions: [session],
        automations: [live],
      });
      const listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.txId === variant.intent.txId && variant.expectedRepair.test(repair.label)), variant.name).toBe(true);
      expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${variant.intent.txId}.json`), "utf8"), variant.name).toBe(original);
      expect(h.automations.has(live.id), variant.name).toBe(true);
      expect(h.sessions.has(session.id), variant.name).toBe(true);
      h = await restartFrom(h);
      expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.txId === variant.intent.txId), variant.name).toBe(true);
      expect(h.automations.has(live.id), variant.name).toBe(true);
      await closeHarness(h);
    }
  });

  it("K74 performs complete preflight before file restoration or host deletion", async () => {
    // absent target: later automation conflict must prevent planned session deletion
    const badIntent = {
      version: 2,
      txId: "tx-k74-absent",
      kind: "agent",
      id: "lead-k74",
      createdAt: 1,
      phase: "preparing",
      entries: [],
      deletedSessions: [],
      missingTeamSessions: [],
      sessionSteps: [{ sessionID: "session-k74", ownerKind: "agent", state: "planned" }],
      handoffSteps: [],
      sessionUpdates: [],
      automationDeletes: [{ automationId: "aut-k74", state: "planned" }],
      replacement: null,
      replacementAutomationId: null,
      replacementSnapshot: null,
      teamSnapshots: [],
      agentSnapshot: storedAgent("lead-k74", "Lead", {
        routine: { ...makeRoutine(true, "0 9 * * *", "Rout"), automationId: "aut-k74", automationName: "Agent-Routine: Lead" },
        sessionID: "session-k74",
        sessionDirectory: "/tmp/work",
      }),
      oldAutomationSnapshot: {
        routine: { ...makeRoutine(true, "0 9 * * *", "Rout"), automationId: "aut-k74", automationName: "Agent-Routine: Lead" },
        snapshot: { sessionID: "session-k74", sessionDirectory: "/tmp/work", previousSessions: [] },
      },
    };
    const originalBad = JSON.stringify(badIntent, null, 2);
    let h = await newHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [] }),
        [`deletion-intents/${badIntent.txId}.json`]: originalBad,
      },
      sessions: [
        { id: "session-k74", agent: "lead-k74", title: "Lead", metadata: {}, location: { directory: "/tmp/work" } },
      ],
      automations: [
        snapshotAutomation({
          id: "aut-k74",
          name: "Agent-Routine: Lead",
          action: { type: "prompt", prompt: "Falsch", to: { session: "session-k74" } },
        }),
      ],
    });
    expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.txId === "tx-k74-absent")).toBe(true);
    expect(h.sessions.has("session-k74")).toBe(true);
    expect(h.removedSessions).toHaveLength(0);
    expect(h.automations.has("aut-k74")).toBe(true);
    expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", "tx-k74-absent.json"), "utf8")).toBe(originalBad);
    h = await restartFrom(h, { reservedAutomationIDs: ["aut-k74"], reservedSessionIDs: ["session-k74"] });
    expect(h.sessions.has("session-k74")).toBe(true);
    expect(h.automations.has("aut-k74")).toBe(true);

    // present target: active routine conflict must prevent restoring a staged backup
    const hBase = await newHarness();
    const agent = await saveAgent(hBase, makeAgent({ name: "PresentK74", memory: "Soll", routine: makeRoutine(true, "0 9 * * *", "Rout") }));
    const disk = await dataFiles(hBase);
    const record = JSON.parse(disk["agents.json"]).agents[0];
    const oldSession = record.sessionID;
    const originalDir = record.sessionDirectory;
    const targetSessionID = "session-k74-new";
    const presentIntent = {
      version: 2,
      txId: "tx-k74-present",
      kind: "agent",
      id: agent.id,
      createdAt: 1,
      phase: "preparing",
      entries: [{ path: `memory/${agent.id}.md`, state: "moved" }],
      deletedSessions: [],
      missingTeamSessions: [],
      sessionSteps: [],
      handoffSteps: [],
      sessionUpdates: [],
      automationDeletes: [],
      replacement: null,
      replacementAutomationId: null,
      replacementSnapshot: { sessionID: targetSessionID, sessionDirectory: originalDir, previousSessions: [] },
      teamSnapshots: [],
      agentSnapshot: record,
      oldAutomationSnapshot: {
        routine: record.routine,
        snapshot: { sessionID: oldSession, sessionDirectory: originalDir, previousSessions: [] },
      },
    };
    const originalPresent = JSON.stringify(presentIntent, null, 2);
    const baseSessions = sessionsOf(hBase);
    const baseAutomations = automationsOf(hBase);
    const presentFiles: Record<string, string> = {
      "agents.json": disk["agents.json"],
      [`deletion-intents/${presentIntent.txId}.json`]: originalPresent,
      [`deletion-trash/${presentIntent.txId}/memory/${agent.id}.md`]: "Soll",
    };
    await closeHarness(hBase);
    h = await newHarness({
      files: presentFiles,
      sessions: [
        ...baseSessions,
        { id: targetSessionID, agent: agent.id, title: "Neu", metadata: {}, location: { directory: originalDir } },
      ],
      automations: [
        ...baseAutomations.filter((item) => item.id !== record.routine.automationId),
        snapshotAutomation({
          id: "aut-k74-conflict",
          name: "Agent-Routine: Conflict",
          action: { type: "prompt", prompt: "Conflict", to: { session: oldSession } },
        }),
      ],
    });
    expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.txId === "tx-k74-present")).toBe(true);
    expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", "tx-k74-present.json"), "utf8")).toBe(originalPresent);
    expect(
      await fs.readFile(path.join(h.dataDir, "deletion-trash", "tx-k74-present", "memory", `${agent.id}.md`), "utf8"),
    ).toBe("Soll");
    await expect(fs.access(path.join(h.dataDir, "memory", `${agent.id}.md`))).rejects.toThrow();
    expect(h.automations.has("aut-k74-conflict")).toBe(true);
  });
});

describe("K75/K76/W102-W106 remaining durability and host checks", () => {
  it("H47 rejects multiple matching active automations without another blocking condition across restarts", async () => {
    const base = await newHarness();
    const agent = await saveAgent(base, makeAgent({ name: "Ambig14" }));
    const sessionID = ((await base.rpc("ensureSession", { id: agent.id })) as { sessionID: string }).sessionID;
    const diskAgents = await fs.readFile(path.join(base.dataDir, "agents.json"), "utf8");
    const diskMemory = await fs.readFile(path.join(base.dataDir, "memory", `${agent.id}.md`), "utf8").catch(() => "");
    const sessions = sessionsOf(base);
    const record = JSON.parse(diskAgents).agents[0];
    await closeHarness(base);
    const snapshot = {
      sessionID,
      sessionDirectory: record.sessionDirectory ?? null,
      previousSessions: [...(record.previousSessions ?? [])],
    };
    const newRoutine = makeRoutine(true, "0 9 * * *", "Mehrdeutig");
    const journal = {
      version: 3,
      txId: "tx-h47-ambig",
      agentId: agent.id,
      createdAt: 1,
      oldRecord: { ...snapshot, routine: null, name: "Ambig14" },
      newRecord: { ...snapshot, routine: newRoutine, name: "Ambig14" },
      oldAutomationId: null,
      newAutomationId: null,
      createdRecord: null,
      recoveredOldAutomationId: null,
      baselineAutomationIDs: [],
      automationCreateMarker: "aut-create-h47-ambig",
    };
    const matching = (id: string) =>
      snapshotAutomation({
        id,
        name: "Agent-Routine: Ambig14",
        action: { type: "prompt", prompt: "Mehrdeutig", to: { session: sessionID } },
        state: { agentSidebarCreateId: "aut-create-h47-ambig" },
      });
    let h = await newHarness({
      files: {
        "agents.json": diskAgents,
        [`memory/${agent.id}.md`]: diskMemory,
        "routine-journals/tx-h47-ambig.json": JSON.stringify(journal, null, 2),
      },
      sessions,
      automations: [matching("aut-h47-a"), matching("aut-h47-b")],
    });
    expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "routine")).toBe(true);
    expect(h.automations.size).toBe(2);
    expect(h.createdAutomations).toHaveLength(0);
    expect(await fs.readdir(path.join(h.dataDir, "routine-journals"))).toEqual(["tx-h47-ambig.json"]);
    h = await restartFrom(h, { reservedAutomationIDs: ["aut-h47-a", "aut-h47-b"], reservedSessionIDs: [sessionID] });
    expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "routine")).toBe(true);
    expect(h.automations.size).toBe(2);
    expect(h.createdAutomations).toHaveLength(0);
  });

  it("K75 keeps both legacy files when only finalState differs from a fresh migration target", async () => {
    const agent = storedAgent("legacy-k75", "LegacyK75", {
      sessionID: "session-legacy-k75",
      sessionDirectory: "/tmp",
    });
    const newRoutine = {
      enabled: true,
      trigger: { type: "cron", cron: "0 9 * * *" },
      prompt: "Neu",
      automationId: "aut-neu-k75",
    };
    const legacy = {
      version: 1,
      agentId: agent.id,
      oldRoutine: null,
      newRoutine,
      newAutomationId: "aut-neu-k75",
    };
    const target = {
      version: 3,
      txId: `legacy-${agent.id}`,
      agentId: agent.id,
      createdAt: 1,
      oldRecord: { sessionID: "session-legacy-k75", sessionDirectory: "/tmp", previousSessions: [], routine: null, name: agent.name },
      newRecord: { sessionID: "session-legacy-k75", sessionDirectory: "/tmp", previousSessions: [], routine: newRoutine, name: agent.name },
      oldAutomationId: null,
      newAutomationId: "aut-neu-k75",
      createdRecord: null,
      recoveredOldAutomationId: null,
      finalState: {
        record: storedAgent(agent.id, agent.name, {
          sessionID: "session-legacy-k75",
          sessionDirectory: "/tmp",
          routine: null,
        }),
        memoryHash: "0".repeat(64),
      },
    };
    const legacyText = JSON.stringify(legacy);
    const targetText = JSON.stringify(target);
    let h = await newHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [agent] }),
        "routine-journal.json": legacyText,
        [`routine-journals/legacy-${agent.id}.json`]: targetText,
      },
    });
    await expect(h.rpc("list")).rejects.toThrow(/Migrationsziel|geladen werden/);
    expect(await fs.readFile(path.join(h.dataDir, "routine-journal.json"), "utf8")).toBe(legacyText);
    expect(await fs.readFile(path.join(h.dataDir, "routine-journals", `legacy-${agent.id}.json`), "utf8")).toBe(targetText);
    h = await restartFrom(h, { reservedSessionIDs: ["session-legacy-k75"] });
    await expect(h.rpc("list")).rejects.toThrow(/Migrationsziel|geladen werden/);
    expect(await fs.readFile(path.join(h.dataDir, "routine-journal.json"), "utf8")).toBe(legacyText);
    expect(await fs.readFile(path.join(h.dataDir, "routine-journals", `legacy-${agent.id}.json`), "utf8")).toBe(targetText);
  });

  it("K76 journals an unclear saveTeam lead switch and reconciles it across restarts", async () => {
    let h = await newHarness();
    const lead = await saveAgent(h, makeAgent({ name: "LeadK76" }));
    const member = await saveAgent(h, makeAgent({ name: "MemberK76" }));
    const team = await saveTeam(h, "K76", [lead.id, member.id], lead.id);
    const chat = await teamSession(h, team.id);
    const originalSwitch = h.ctx.session.switchAgent;
    let injected = false;
    h.ctx.session.switchAgent = async (input: any) => {
      await originalSwitch(input);
      if (!injected && input.sessionID === chat && input.agent === member.id) {
        injected = true;
        h.failNextSessionGet(chat, new Error("Nachprüfung kaputt"));
        throw new Error("Wechselantwort verloren");
      }
    };
    await expect(
      h.rpc("saveTeam", {
        id: team.id,
        input: { name: "K76", memberIDs: [lead.id, member.id], leadID: member.id },
      }),
    ).rejects.toThrow(/unbestätigt|offen|Reparaturfall/);
    expect(injected).toBe(true);
    expect(h.sessions.get(chat)?.agent).toBe(member.id);
    const journalFile = path.join(h.dataDir, "team-lead-journals.json");
    const journal = JSON.parse(await fs.readFile(journalFile, "utf8"));
    expect(journal.items).toHaveLength(1);
    expect(journal.items[0]).toMatchObject({
      teamId: team.id,
      sessionID: chat,
      fromLeadId: lead.id,
      toLeadId: member.id,
    });
    const storedTeams = JSON.parse(await fs.readFile(path.join(h.dataDir, "teams.json"), "utf8"));
    expect(storedTeams.teams[0].leadID).toBe(lead.id);
    const listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((repair) => repair.kind === "team")).toBe(true);
    h.ctx.session.switchAgent = originalSwitch;

    h = await restartFrom(h, { reservedSessionIDs: [chat] });
    expect(h.sessions.get(chat)?.agent).toBe(lead.id);
    const journalAfter = JSON.parse(await fs.readFile(path.join(h.dataDir, "team-lead-journals.json"), "utf8"));
    expect(journalAfter.items).toHaveLength(0);
    const listed2 = (await h.rpc("list")) as unknown as ListResult;
    expect(listed2.repairs?.some((repair) => repair.kind === "team")).toBe(false);
    expect(listed2.teams.find((item) => item.id === team.id)?.leadID).toBe(lead.id);
    h = await restartFrom(h, { reservedSessionIDs: [chat] });
    expect(h.sessions.get(chat)?.agent).toBe(lead.id);
    expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "team")).toBe(false);
  });

  it("W102 hydrates the host automation name for active and paused legacy routines before rename", async () => {
    const base = await newHarness();
    const active = await saveAgent(base, makeAgent({ name: "LegacyActive", routine: makeRoutine(true, "0 9 * * *", "Alt") }));
    const paused = await saveAgent(base, makeAgent({ name: "LegacyPaused", routine: makeRoutine(true, "0 9 * * *", "Pause") }));
    const pausedAutomation = String(paused.routine?.automationId);
    base.automations.get(pausedAutomation)!.status = "paused";
    const files = await dataFiles(base);
    const agents = JSON.parse(files["agents.json"]);
    for (const record of agents.agents) {
      delete record.routine.automationName;
      delete record.routine.name;
    }
    files["agents.json"] = JSON.stringify(agents, null, 2);
    let h = await restartFrom(base, {
      files,
      reservedAutomationIDs: [String(active.routine?.automationId), pausedAutomation],
      reservedSessionIDs: [String(active.sessionID), String(paused.sessionID)],
    });
    const hydratedDisk = JSON.parse(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8"));
    expect(hydratedDisk.agents.find((item: any) => item.id === active.id).routine.automationName).toBe(
      "Agent-Routine: LegacyActive",
    );
    expect(hydratedDisk.agents.find((item: any) => item.id === paused.id).routine.automationName).toBe(
      "Agent-Routine: LegacyPaused",
    );
    const renamed = await saveExisting(
      h,
      active.id,
      makeAgent({ name: "LegacyActiveNew", routine: makeRoutine(true, "0 9 * * *", "Alt") }),
    );
    expect(renamed.routine?.automationId).toBe(active.routine?.automationId);
    const changed = await saveExisting(
      h,
      active.id,
      makeAgent({ name: "LegacyActiveNew", routine: makeRoutine(true, "0 9 * * *", "Neu") }),
    );
    expect(changed.routine?.automationId).not.toBe(active.routine?.automationId);
    expect(h.automations.get(String(changed.routine?.automationId))?.name).toBe("Agent-Routine: LegacyActiveNew");
    const pausedRenamed = await saveExisting(
      h,
      paused.id,
      makeAgent({ name: "LegacyPausedNew", routine: makeRoutine(true, "0 9 * * *", "Pause") }),
    );
    expect(pausedRenamed.routine?.automationId).toBe(pausedAutomation);
    await expect(h.rpc("newChat", { id: paused.id })).rejects.toThrow(/pausiert/);
    await expect(h.rpc("remove", { id: paused.id })).rejects.toThrow(/pausiert/);
    h = await restartFrom(h);
    const pausedView = (await h.rpc("get", { id: paused.id })) as unknown as AgentView;
    expect(pausedView.name).toBe("LegacyPausedNew");
    await expect(h.rpc("newChat", { id: paused.id })).rejects.toThrow(/pausiert/);
  });

  it("W103 registers and exports restored memory before any list or get call", async () => {
    const base = await newHarness();
    const agent = await saveAgent(base, makeAgent({ name: "MemRestore", memory: "Wiederhergestelltes Gedächtnis" }));
    const files = await dataFiles(base);
    const record = JSON.parse(files["agents.json"]).agents[0];
    const memoryPath = `memory/${agent.id}.md`;
    const txId = "tx-w103-memory";
    const intent = {
      version: 2,
      txId,
      kind: "agent",
      id: agent.id,
      createdAt: 1,
      phase: "preparing",
      entries: [{ path: memoryPath, state: "moved" }],
      deletedSessions: [],
      missingTeamSessions: [],
      sessionSteps: [],
      handoffSteps: [],
      sessionUpdates: [],
      automationDeletes: [],
      replacement: null,
      replacementAutomationId: null,
      replacementSnapshot: null,
      teamSnapshots: [],
      agentSnapshot: record,
      oldAutomationSnapshot: null,
    };
    const sessions = sessionsOf(base);
    await closeHarness(base);
    const h = await newHarness({
      files: {
        "agents.json": files["agents.json"],
        [`deletion-intents/${txId}.json`]: JSON.stringify(intent, null, 2),
        [`deletion-trash/${txId}/${memoryPath}`]: "Wiederhergestelltes Gedächtnis",
      },
      sessions,
    });
    const transformed = h.transformedAgents.get(agent.id);
    expect(String(transformed?.instructions ?? "")).toContain("Wiederhergestelltes Gedächtnis");
    const exported = (await h.rpc("exportAgent", { id: agent.id })) as { data: string };
    const payload = JSON.parse(exported.data);
    expect(payload.agent.memory).toBe("Wiederhergestelltes Gedächtnis");
    expect(await fs.readdir(path.join(h.dataDir, "deletion-intents")).catch(() => [])).toEqual([]);
  });

  it("W104 treats done automation status as unknown blocking and accepts a journalized missing target session", async () => {
    const h = await newHarness();
    const doneAgent = await saveAgent(h, makeAgent({ name: "DoneRoutine", routine: makeRoutine(true) }));
    const doneAut = String(doneAgent.routine?.automationId);
    h.automations.get(doneAut)!.status = "done";
    await expect(h.rpc("newChat", { id: doneAgent.id })).rejects.toThrow(/Pausenzustand/);
    await expect(h.rpc("remove", { id: doneAgent.id })).rejects.toThrow(/Pausenzustand/);
    expect(h.automations.has(doneAut)).toBe(true);
    expect(h.sessions.has(String(doneAgent.sessionID))).toBe(true);

    const missingAgent = await saveAgent(h, makeAgent({ name: "MissingSession", routine: makeRoutine(true) }));
    const missingAut = String(missingAgent.routine?.automationId);
    const missingSession = String(missingAgent.sessionID);
    h.sessions.delete(missingSession);
    await expect(h.rpc("remove", { id: missingAgent.id })).resolves.toEqual({});
    expect(h.automations.has(missingAut)).toBe(false);
    expect(((await h.rpc("list")) as unknown as ListResult).agents.some((item) => item.id === missingAgent.id)).toBe(false);
  });

  it("W105 never adopts or confirms a paused or done single matching automation", async () => {
    for (const status of ["paused", "done"]) {
      const base = await newHarness();
      const agent = await saveAgent(base, makeAgent({ name: "PausedMatch" }));
      const sessionID = ((await base.rpc("ensureSession", { id: agent.id })) as { sessionID: string }).sessionID;
      const diskAgents = await fs.readFile(path.join(base.dataDir, "agents.json"), "utf8");
      const diskMemory = await fs.readFile(path.join(base.dataDir, "memory", `${agent.id}.md`), "utf8").catch(() => "");
      const sessions = sessionsOf(base);
      const record = JSON.parse(diskAgents).agents[0];
      await closeHarness(base);
      const snapshot = {
        sessionID,
        sessionDirectory: record.sessionDirectory ?? null,
        previousSessions: [...(record.previousSessions ?? [])],
      };
      const newRoutine = makeRoutine(true, "0 9 * * *", "Einzeln");
      const journal = {
        version: 3,
        txId: `tx-w105-${status}`,
        agentId: agent.id,
        createdAt: 1,
        oldRecord: { ...snapshot, routine: null, name: "PausedMatch" },
        newRecord: { ...snapshot, routine: newRoutine, name: "PausedMatch" },
        oldAutomationId: null,
        newAutomationId: null,
        createdRecord: null,
        recoveredOldAutomationId: null,
      };
      const matching = snapshotAutomation({
        id: `aut-w105-${status}`,
        name: "Agent-Routine: PausedMatch",
        status,
        action: { type: "prompt", prompt: "Einzeln", to: { session: sessionID } },
      });
      let h = await newHarness({
        files: {
          "agents.json": diskAgents,
          [`memory/${agent.id}.md`]: diskMemory,
          [`routine-journals/tx-w105-${status}.json`]: JSON.stringify(journal, null, 2),
        },
        sessions,
        automations: [matching],
      });
      expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "routine")).toBe(true);
      expect(h.automations.size).toBe(1);
      expect(h.createdAutomations).toHaveLength(0);
      h = await restartFrom(h, { reservedAutomationIDs: [matching.id], reservedSessionIDs: [sessionID] });
      expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "routine")).toBe(true);
      expect(h.automations.size).toBe(1);
    }

    // lost create response with successful list: paused/done candidate rejected, active accepted
    for (const status of ["paused", "done"]) {
      const h = await newHarness();
      const origCreate = h.ctx.experimental.automation.create;
      let injected = false;
      h.ctx.experimental.automation.create = async (input: any) => {
        const created = await origCreate(input);
        const info = created?.data ?? created;
        if (!injected) {
          injected = true;
          info.status = status;
          throw new Error("Antwort verloren");
        }
        return created;
      };
      await expect(
        saveAgent(h, makeAgent({ name: `Status-${status}`, routine: makeRoutine(true) })),
      ).rejects.toThrow(/Routine konnte nicht angelegt werden/);
      expect(injected).toBe(true);
      expect(h.automations.size).toBe(1);
      expect(Array.from(h.automations.values())[0].status).toBe(status);
      expect(await fs.readdir(path.join(h.dataDir, "routine-journals"))).toHaveLength(1);
      expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "routine")).toBe(true);
      await closeHarness(h);
    }
    const activeH = await newHarness();
    const origActiveCreate = activeH.ctx.experimental.automation.create;
    let activeInjected = false;
    activeH.ctx.experimental.automation.create = async (input: any) => {
      const created = await origActiveCreate(input);
      if (!activeInjected) {
        activeInjected = true;
        throw new Error("Antwort verloren aktiv");
      }
      return created;
    };
    const activeSaved = await saveAgent(activeH, makeAgent({ name: "ActiveCreate", routine: makeRoutine(true) }));
    expect(activeInjected).toBe(true);
    expect(activeH.automations.size).toBe(1);
    expect(activeH.automations.has(String(activeSaved.routine?.automationId))).toBe(true);
    expect(await fs.readdir(path.join(activeH.dataDir, "routine-journals"))).toEqual([]);
    await closeHarness(activeH);

    const listFailH = await newHarness();
    const origFailCreate = listFailH.ctx.experimental.automation.create;
    let failInjected = false;
    listFailH.ctx.experimental.automation.create = async (input: any) => {
      const created = await origFailCreate(input);
      if (!failInjected) {
        failInjected = true;
        listFailH.failNextAutomationList(new Error("Liste kaputt"));
        throw new Error("Antwort verloren Listefehler");
      }
      return created;
    };
    await expect(
      saveAgent(listFailH, makeAgent({ name: "ListFailCreate", routine: makeRoutine(true) })),
    ).rejects.toThrow(/Routine konnte nicht angelegt werden/);
    expect(listFailH.automations.size).toBe(1);
    expect(await fs.readdir(path.join(listFailH.dataDir, "routine-journals"))).toHaveLength(1);
  });

  it("W106 journals an already missing team session and reconciles a committed deletion after failed journal removal", async () => {
    const h = await newHarness();
    const lead = await saveAgent(h, makeAgent({ name: "LeadW106" }));
    const member = await saveAgent(h, makeAgent({ name: "MemberW106" }));
    const team = await saveTeam(h, "W106", [lead.id, member.id], lead.id);
    const chat = await teamSession(h, team.id);
    h.sessions.delete(chat);
    let failedRemove = false;
    await withFsPatch(
      "rm",
      (original) => async (file, options) => {
        if (!failedRemove && String(file).includes("/deletion-intents/") && String(file).endsWith(".json")) {
          failedRemove = true;
          throw new Error("Journal entfernen kaputt");
        }
        return original(file, options);
      },
      async () => {
        await expect(h.rpc("remove", { id: lead.id })).resolves.toEqual({});
      },
    );
    expect(failedRemove).toBe(true);
    const intents = await fs.readdir(path.join(h.dataDir, "deletion-intents"));
    expect(intents).toHaveLength(1);
    const committed = JSON.parse(await fs.readFile(path.join(h.dataDir, "deletion-intents", intents[0]), "utf8"));
    expect(committed.missingTeamSessions).toContain(chat);
    let h2 = await restartFrom(h, { reservedSessionIDs: [chat] });
    let listed = (await h2.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((repair) => repair.kind === "deletion")).toBe(false);
    expect(listed.teams.find((item) => item.id === team.id)?.sessionID).toBeNull();
    expect(await fs.readdir(path.join(h2.dataDir, "deletion-intents")).catch(() => [])).toEqual([]);
    h2 = await restartFrom(h2, { reservedSessionIDs: [chat] });
    listed = (await h2.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((repair) => repair.kind === "deletion")).toBe(false);
    expect(listed.teams.find((item) => item.id === team.id)?.sessionID).toBeNull();
  });
});
