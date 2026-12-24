import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { AgentInput, AgentView, ListResult, TeamView } from "../src/types.js";
import { createHarness, type Harness } from "./harness.js";
import { keepSingleRoutine } from "./single-routine.js";

// The code for the single routine from before the list; see src/single-routine.ts.
keepSingleRoutine([
  "K80 preserves the repair journal on failed finalState proof with unchanged config and skill/memory/automation checks",
  "K82 blocks missing target without ownership proof and accepts explicit journalized deletion in recovery",
  "W109 treats missing, null and unknown automation statuses as unconfirmed",
  "W112 rejects malformed automation list shapes and accepts only valid empty lists",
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
  const previousReserved = reservedByHarness.get(h) ?? { sessions: [], automations: [] };
  const reservedSessionIDs = Array.from(
    new Set([
      ...(options.reservedSessionIDs ?? []),
      ...previousReserved.sessions,
      ...Array.from(h.sessions.keys()),
      ...h.createdSessions,
      ...h.removedSessions,
    ]),
  );
  const reservedAutomationIDs = Array.from(
    new Set([
      ...(options.reservedAutomationIDs ?? []),
      ...previousReserved.automations,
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
  return newHarness({
    files,
    sessions,
    automations,
    instructions,
    reservedSessionIDs,
    reservedAutomationIDs,
    switchAgentFailures: options.switchAgentFailures,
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
  name: "rename" | "rm" | "readFile",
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

describe("K77-K82 recovery safety", () => {
  it("K77 rejects normalized team end states with wrong lead, duplicate member or directory and accepts the exact state", async () => {
    const txId = "tx-k77-team";
    const leadId = "lead-k77";
    const member = storedAgent("member-k77", "Member", { sessionID: "session-member-k77" });
    const routine = {
      ...makeRoutine(true, "0 9 * * *", "Rout"),
      automationId: "aut-k77",
      automationName: "Agent-Routine: Lead",
    };
    const team = teamRecord("team-k77", "K77", [leadId, member.id], leadId, "session-team-k77");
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
      automationDeletes: [{ automationId: "aut-k77", state: "planned" }],
      replacement: null,
      replacementAutomationId: null,
      replacementSnapshot: null,
      teamSnapshots: [team],
      agentSnapshot: storedAgent(leadId, "Lead", {
        routine,
        sessionID: "session-lead-k77",
        sessionDirectory: "/tmp/work",
      }),
      oldAutomationSnapshot: {
        routine,
        snapshot: { sessionID: "session-lead-k77", sessionDirectory: "/tmp/work", previousSessions: [] },
      },
    };
    const original = JSON.stringify(intent, null, 2);
    const sessions = [
      { id: "session-lead-k77", agent: leadId, title: "Lead", metadata: {}, location: { directory: "/tmp/work" } },
      {
        id: "session-team-k77",
        agent: leadId,
        title: "Team",
        metadata: { agentSidebarTeamId: team.id },
        location: { directory: "/tmp/work" },
      },
    ];
    const automations = [
      snapshotAutomation({
        id: "aut-k77",
        name: "Agent-Routine: Lead",
        action: { type: "prompt", prompt: "Rout", to: { session: "session-lead-k77" } },
      }),
    ];
    const agents = JSON.stringify({ version: 1, agents: [member] });
    const expectedTeam = { ...team, memberIDs: [member.id], leadID: member.id };
    const variants: Array<{ name: string; team: any }> = [
      { name: "old lead", team: { ...expectedTeam, leadID: leadId } },
      { name: "duplicate member", team: { ...expectedTeam, memberIDs: [member.id, member.id] } },
      { name: "session directory", team: { ...expectedTeam, sessionDirectory: "/tmp/other" } },
    ];
    for (const variant of variants) {
      let h = await newHarness({
        files: {
          "agents.json": agents,
          "teams.json": JSON.stringify({ version: 1, teams: [variant.team] }),
          [`deletion-intents/${txId}.json`]: original,
          [`deletion-trash/${txId}/memory/${leadId}.md`]: "Sicherung",
        },
        sessions,
        automations,
      });
      let listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.txId === txId), variant.name).toBe(true);
      expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${txId}.json`), "utf8"), variant.name).toBe(original);
      expect(await fs.readFile(path.join(h.dataDir, "deletion-trash", txId, "memory", `${leadId}.md`), "utf8"), variant.name).toBe("Sicherung");
      expect(h.automations.has("aut-k77"), variant.name).toBe(true);
      expect(h.sessions.has("session-lead-k77"), variant.name).toBe(true);
      h = await restartFrom(h);
      listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.txId === txId), variant.name).toBe(true);
      expect(h.automations.has("aut-k77"), variant.name).toBe(true);
      await closeHarness(h);
    }
    let hp = await newHarness({
      files: {
        "agents.json": agents,
        "teams.json": JSON.stringify({ version: 1, teams: [expectedTeam] }),
        [`deletion-intents/${txId}.json`]: original,
        [`deletion-trash/${txId}/memory/${leadId}.md`]: "Sicherung",
      },
      sessions,
      automations,
    });
    let listed = (await hp.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((repair) => repair.txId === txId)).toBe(false);
    expect(hp.automations.has("aut-k77")).toBe(false);
    expect(await fs.readdir(path.join(hp.dataDir, "deletion-intents")).catch(() => [])).toEqual([]);
    hp = await restartFrom(hp);
    expect(hp.automations.has("aut-k77")).toBe(false);
    listed = (await hp.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((repair) => repair.txId === txId)).toBe(false);
  });

  it("K78 rejects conflicting routine configs and replacement snapshots without creating or persisting automations", async () => {
    const baseRoutine = {
      ...makeRoutine(true, "0 9 * * *", "Rout", "FixedName"),
      automationId: "aut-k78",
      automationName: "Agent-Routine: Lead",
    };
    const baseIntent = (txId: string): any => ({
      version: 2,
      txId,
      kind: "agent",
      id: "lead-k78",
      createdAt: 1,
      phase: "preparing",
      entries: [],
      deletedSessions: [],
      missingTeamSessions: [],
      sessionSteps: [],
      handoffSteps: [],
      sessionUpdates: [],
      automationDeletes: [{ automationId: "aut-k78", state: "planned" }],
      replacement: null,
      replacementAutomationId: null,
      replacementSnapshot: null,
      teamSnapshots: [],
      agentSnapshot: storedAgent("lead-k78", "Lead", {
        routine: { ...baseRoutine },
        sessionID: "session-k78",
        sessionDirectory: "/tmp/work",
      }),
      oldAutomationSnapshot: {
        routine: { ...baseRoutine },
        snapshot: { sessionID: "session-k78", sessionDirectory: "/tmp/work", previousSessions: [] },
      },
    });
    const live = snapshotAutomation({
      id: "aut-k78",
      name: "Agent-Routine: Lead",
      action: { type: "prompt", prompt: "Rout", to: { session: "session-k78" } },
    });
    const session = {
      id: "session-k78",
      agent: "lead-k78",
      title: "Lead",
      metadata: {},
      location: { directory: "/tmp/work" },
    };
    const variants: Array<{ name: string; intent: any }> = [];
    const differences: Array<[string, any]> = [
      ["prompt", "Andere"],
      ["trigger", { type: "cron", cron: "0 8 * * *" }],
      ["trigger", { type: "cron", cron: "0 9 * * *", tz: "UTC" }],
      ["name", "OtherName"],
      ["automationName", "Agent-Routine: Other"],
    ];
    for (let index = 0; index < differences.length; index++) {
      const [field, value] = differences[index];
      const intent = baseIntent(`tx-k78-${index}`);
      intent.oldAutomationSnapshot.routine[field] = value;
      variants.push({ name: `${field}:${JSON.stringify(value)}`, intent });
    }
    const replacementMismatch = baseIntent("tx-k78-replacementsnapshot");
    replacementMismatch.automationDeletes = [];
    replacementMismatch.replacement = {
      agentId: "lead-k78",
      routine: { ...baseRoutine },
      snapshot: { sessionID: "session-k78", sessionDirectory: "/tmp/work", previousSessions: [] },
      automationId: null,
      state: "created",
    };
    replacementMismatch.replacementSnapshot = {
      sessionID: "session-k78",
      sessionDirectory: "/tmp/DIFF",
      previousSessions: [],
    };
    variants.push({ name: "replacement snapshot mismatch", intent: replacementMismatch });
    const replacementRoutine = baseIntent("tx-k78-replaceroutine");
    replacementRoutine.automationDeletes = [];
    replacementRoutine.replacement = {
      agentId: "lead-k78",
      routine: { ...baseRoutine, prompt: "Abweichend" },
      snapshot: { sessionID: "session-k78", sessionDirectory: "/tmp/work", previousSessions: [] },
      automationId: null,
      state: "created",
    };
    variants.push({ name: "replacement routine mismatch", intent: replacementRoutine });

    for (const variant of variants) {
      const original = JSON.stringify(variant.intent, null, 2);
      let h = await newHarness({
        files: {
          "agents.json": JSON.stringify({ version: 1, agents: [] }),
          [`deletion-intents/${variant.intent.txId}.json`]: original,
        },
        sessions: [session],
        automations: [live],
      });
      const listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.txId === variant.intent.txId), variant.name).toBe(true);
      expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${variant.intent.txId}.json`), "utf8"), variant.name).toBe(original);
      expect(h.automations.has("aut-k78"), variant.name).toBe(true);
      expect(h.createdAutomations, variant.name).toHaveLength(0);
      h = await restartFrom(h);
      expect(h.createdAutomations).toHaveLength(0);
      expect(h.automations.has("aut-k78")).toBe(true);
      await closeHarness(h);
    }
    const positive = baseIntent("tx-k78-positive");
    const hp = await newHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [] }),
        [`deletion-intents/${positive.txId}.json`]: JSON.stringify(positive, null, 2),
      },
      sessions: [session],
      automations: [live],
    });
    expect(((await hp.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.txId === positive.txId)).toBe(false);
    expect(hp.automations.has("aut-k78")).toBe(false);
    expect(await fs.readdir(path.join(hp.dataDir, "deletion-intents")).catch(() => [])).toEqual([]);
  });

  it("K79 classifies missing/failed planned automations and absent target file conflicts before any mutation", async () => {
    // Fall A: planned missing automation + conflicting active automation + confirmed handoff must not mutate handoff state.
    const lead = storedAgent("lead-k79", "Lead", {
      routine: {
        ...makeRoutine(true, "0 9 * * *", "Rout"),
        automationId: "aut-gone",
        automationName: "Agent-Routine: Lead",
      },
      sessionID: "session-lead-k79",
      sessionDirectory: "/tmp/work",
    });
    const member = storedAgent("member-k79", "Member", { sessionID: "session-member-k79" });
    const team = teamRecord("team-k79", "K79", [lead.id, member.id], lead.id, "session-team-k79");
    const intentA = {
      version: 2,
      txId: "tx-k79-a",
      kind: "agent",
      id: lead.id,
      createdAt: 1,
      phase: "preparing",
      entries: [],
      deletedSessions: [],
      missingTeamSessions: [],
      sessionSteps: [],
      handoffSteps: [
        {
          teamId: team.id,
          sessionID: team.sessionID,
          fromAgentId: lead.id,
          toAgentId: member.id,
          previousInstruction: null,
          previousInstructionPresent: false,
          previousPermissions: null,
          previousTitle: "AltTitel",
          state: "planned",
        },
      ],
      sessionUpdates: [],
      automationDeletes: [{ automationId: "aut-gone", state: "planned" }],
      replacement: null,
      replacementAutomationId: null,
      replacementSnapshot: null,
      teamSnapshots: [team],
      agentSnapshot: lead,
      oldAutomationSnapshot: {
        routine: lead.routine,
        snapshot: { sessionID: lead.sessionID, sessionDirectory: lead.sessionDirectory, previousSessions: [] },
      },
    };
    const originalA = JSON.stringify(intentA, null, 2);
    let h = await newHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [lead, member] }),
        "teams.json": JSON.stringify({ version: 1, teams: [team] }),
        [`deletion-intents/${intentA.txId}.json`]: originalA,
      },
      sessions: [
        {
          id: "session-lead-k79",
          agent: lead.id,
          title: "Lead",
          metadata: {},
          location: { directory: "/tmp/work" },
        },
        {
          id: "session-team-k79",
          agent: member.id,
          title: "👥 Team: K79",
          metadata: { agentSidebarTeamId: team.id },
          location: { directory: "/tmp/work" },
        },
      ],
      automations: [
        snapshotAutomation({
          id: "aut-conflict",
          name: "Other",
          action: { type: "prompt", prompt: "Other", to: { session: "session-lead-k79" } },
        }),
      ],
    });
    expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.txId === intentA.txId)).toBe(true);
    expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${intentA.txId}.json`), "utf8")).toBe(originalA);
    expect(h.sessions.get("session-team-k79")?.agent).toBe(member.id);
    expect(h.sessions.get("session-team-k79")?.title).toBe("👥 Team: K79");
    expect(h.automations.has("aut-conflict")).toBe(true);
    h = await restartFrom(h);
    expect(h.sessions.get("session-team-k79")?.agent).toBe(member.id);
    expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${intentA.txId}.json`), "utf8")).toBe(originalA);
    await closeHarness(h);

    // failed automation step + mismatching live config must also block before handoff changes
    const leadFailed = JSON.parse(JSON.stringify(lead));
    leadFailed.routine.automationId = "aut-live";
    const intentFailed = JSON.parse(JSON.stringify(intentA));
    intentFailed.txId = "tx-k79-failed";
    intentFailed.agentSnapshot = JSON.parse(JSON.stringify(leadFailed));
    intentFailed.oldAutomationSnapshot.routine.automationId = "aut-live";
    intentFailed.automationDeletes = [{ automationId: "aut-live", state: "failed" }];
    const originalFailed = JSON.stringify(intentFailed, null, 2);
    h = await newHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [leadFailed, member] }),
        "teams.json": JSON.stringify({ version: 1, teams: [team] }),
        [`deletion-intents/${intentFailed.txId}.json`]: originalFailed,
      },
      sessions: [
        { id: "session-lead-k79", agent: leadFailed.id, title: "Lead", metadata: {}, location: { directory: "/tmp/work" } },
        {
          id: "session-team-k79",
          agent: member.id,
          title: "👥 Team: K79",
          metadata: { agentSidebarTeamId: team.id },
          location: { directory: "/tmp/work" },
        },
      ],
      automations: [
        snapshotAutomation({
          id: "aut-live",
          name: "Agent-Routine: Lead",
          action: { type: "prompt", prompt: "Falsch", to: { session: "session-lead-k79" } },
        }),
      ],
    });
    expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.txId === intentFailed.txId)).toBe(true);
    expect(h.sessions.get("session-team-k79")?.agent).toBe(member.id);
    expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${intentFailed.txId}.json`), "utf8")).toBe(originalFailed);
    await closeHarness(h);

    // Fall B: absent target with both source and backup present must not delete host resources or backup
    const baseRoutine = {
      ...makeRoutine(true, "0 9 * * *", "Rout"),
      automationId: "aut-k79-abs",
      automationName: "Agent-Routine: Lead",
    };
    const intentAbsent = {
      version: 2,
      txId: "tx-k79-absent",
      kind: "agent",
      id: "lead-k79-absent",
      createdAt: 1,
      phase: "preparing",
      entries: [{ path: "memory/lead-k79-absent.md", state: "moved" }],
      deletedSessions: [],
      missingTeamSessions: [],
      sessionSteps: [],
      handoffSteps: [],
      sessionUpdates: [],
      automationDeletes: [{ automationId: "aut-k79-abs", state: "planned" }],
      replacement: null,
      replacementAutomationId: null,
      replacementSnapshot: null,
      teamSnapshots: [],
      agentSnapshot: storedAgent("lead-k79-absent", "Absent", {
        routine: baseRoutine,
        sessionID: "session-k79-abs",
        sessionDirectory: "/tmp/work",
      }),
      oldAutomationSnapshot: {
        routine: baseRoutine,
        snapshot: { sessionID: "session-k79-abs", sessionDirectory: "/tmp/work", previousSessions: [] },
      },
    };
    const originalAbsent = JSON.stringify(intentAbsent, null, 2);
    const liveAbs = snapshotAutomation({
      id: "aut-k79-abs",
      name: "Agent-Routine: Lead",
      action: { type: "prompt", prompt: "Rout", to: { session: "session-k79-abs" } },
    });
    const absentSessions = [
      { id: "session-k79-abs", agent: "lead-k79-absent", title: "Absent", metadata: {}, location: { directory: "/tmp/work" } },
    ];
    let hAbs = await newHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [] }),
        [`deletion-intents/${intentAbsent.txId}.json`]: originalAbsent,
        "memory/lead-k79-absent.md": "Quelle",
        [`deletion-trash/${intentAbsent.txId}/memory/lead-k79-absent.md`]: "Sicherung",
      },
      sessions: absentSessions,
      automations: [liveAbs],
    });
    expect(((await hAbs.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.txId === intentAbsent.txId)).toBe(true);
    expect(hAbs.automations.has("aut-k79-abs")).toBe(true);
    expect(hAbs.sessions.has("session-k79-abs")).toBe(true);
    expect(await fs.readFile(path.join(hAbs.dataDir, "deletion-trash", intentAbsent.txId, "memory", "lead-k79-absent.md"), "utf8")).toBe("Sicherung");
    expect(await fs.readFile(path.join(hAbs.dataDir, "memory", "lead-k79-absent.md"), "utf8")).toBe("Quelle");
    hAbs = await restartFrom(hAbs);
    expect(hAbs.automations.has("aut-k79-abs")).toBe(true);
    expect(hAbs.sessions.has("session-k79-abs")).toBe(true);
    await closeHarness(hAbs);

    // positive control: backup already removed after successful deletion, only journal removal failed
    const hp = await newHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [] }),
        [`deletion-intents/${intentAbsent.txId}.json`]: originalAbsent,
      },
      sessions: absentSessions,
      automations: [liveAbs],
    });
    expect(((await hp.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.txId === intentAbsent.txId)).toBe(false);
    expect(hp.automations.has("aut-k79-abs")).toBe(false);
    expect(await fs.readdir(path.join(hp.dataDir, "deletion-intents")).catch(() => [])).toEqual([]);
  });

  it("K80 preserves the repair journal on failed finalState proof with unchanged config and skill/memory/automation checks", async () => {
    const h = await newHarness();
    const skill = { id: "k80-skill", name: "K80Skill", description: "d", content: "OriginalSkill" };
    const agent = await saveAgent(
      h,
      makeAgent({ name: "K80", memory: "M", customSkills: [skill], routine: makeRoutine(true, "0 9 * * *", "Alt") }),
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
            throw new Error("Abschluss kaputt");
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
              throw new Error("Entfernung kaputt");
            }
            return original(file, options);
          },
          async () => {
            await expect(
              saveExisting(h, agent.id, makeAgent({ name: "K80", memory: "M", customSkills: [skill], routine: makeRoutine(true, "0 9 * * *", "Neu") })),
            ).rejects.toThrow(/gespeichert|Journal/);
          },
        );
      },
    );
    expect(writeFailed).toBe(true);
    expect(removeFailed).toBe(true);
    const journalName = (await fs.readdir(path.join(h.dataDir, "routine-journals")))[0];
    const journalText = await fs.readFile(path.join(h.dataDir, "routine-journals", journalName), "utf8");
    const journal = JSON.parse(journalText);
    expect(journal.incompleteConfig).not.toBe(true);
    expect(journal.finalState).toBeTruthy();
    const skillRel = `skills/${agent.id}/k80-skill/SKILL.md`;
    const baseFiles = await dataFiles(h);
    const baseSessions = sessionsOf(h);
    const baseAutomations = automationsOf(h);
    await closeHarness(h);
    expect(baseFiles[skillRel]).toContain("OriginalSkill");

    const skillMissing = { ...baseFiles };
    delete skillMissing[skillRel];
    const skillCorrupt = { ...baseFiles, [skillRel]: "Manipuliert" };
    const memoryHashWrong = {
      ...baseFiles,
      [`routine-journals/${journalName}`]: JSON.stringify({
        ...journal,
        finalState: { ...journal.finalState, memoryHash: "0".repeat(64) },
      }),
    };
    const automationPaused = baseAutomations.map((item) =>
      item.id === journal.finalState.record.routine.automationId ? { ...item, status: "paused" } : item,
    );
    const cases: Array<{ name: string; files: Record<string, string>; automations?: any[]; expects: "missing" | "corrupt" }> = [
      { name: "missing skill", files: skillMissing, expects: "missing" },
      { name: "corrupt skill", files: skillCorrupt, expects: "corrupt" },
      { name: "wrong memory hash", files: memoryHashWrong, expects: "missing" },
      { name: "paused automation", files: baseFiles, automations: automationPaused, expects: "missing" },
    ];
    for (const testCase of cases) {
      let hx = await newHarness({
        files: testCase.files,
        sessions: baseSessions,
        automations: testCase.automations ?? baseAutomations,
      });
      let listed = (await hx.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.kind === "routine"), testCase.name).toBe(true);
      expect(await fs.readdir(path.join(hx.dataDir, "routine-journals")), testCase.name).toEqual([journalName]);
      if (testCase.name === "missing skill") {
        await expect(fs.access(path.join(hx.dataDir, skillRel))).rejects.toThrow();
      } else if (testCase.name === "corrupt skill") {
        expect(await fs.readFile(path.join(hx.dataDir, skillRel), "utf8")).toBe("Manipuliert");
      }
      hx = await restartFrom(hx);
      listed = (await hx.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.kind === "routine"), testCase.name).toBe(true);
      expect(await fs.readdir(path.join(hx.dataDir, "routine-journals")), testCase.name).toEqual([journalName]);
      await closeHarness(hx);
    }

    const hp = await newHarness({ files: baseFiles, sessions: baseSessions, automations: baseAutomations });
    const listed = (await hp.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((repair) => repair.kind === "routine")).toBe(false);
    expect(await fs.readdir(path.join(hp.dataDir, "routine-journals")).catch(() => [])).toEqual([]);
    expect(await fs.readFile(path.join(hp.dataDir, skillRel), "utf8")).toContain("OriginalSkill");
    const view = (await hp.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(view.routine?.prompt).toBe("Neu");
    expect(view.routine?.automationId).not.toBe(oldAutomation);
  });

  it("K81 binds lead journals to team session, membership and saved lead and blocks overlapping deletions", async () => {
    const makeFailedTeamState = async () => {
      const h = await newHarness();
      const lead = await saveAgent(h, makeAgent({ name: "LeadK81" }));
      const member = await saveAgent(h, makeAgent({ name: "MemberK81" }));
      const third = await saveAgent(h, makeAgent({ name: "ThirdK81" }));
      const team = await saveTeam(h, "K81", [lead.id, member.id], lead.id);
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
          input: { name: "K81", memberIDs: [lead.id, member.id], leadID: member.id },
        }),
      ).rejects.toThrow(/unbestätigt|offen|Reparaturfall/);
      const files = await dataFiles(h);
      const sessions = sessionsOf(h);
      const automations = automationsOf(h);
      const instructions = Object.fromEntries(h.instructions.entries());
      await closeHarness(h);
      return { files, sessions, automations, instructions, ids: { lead: lead.id, member: member.id, third: third.id, team: team.id, chat } };
    };

    // replaced team session
    {
      const state = await makeFailedTeamState();
      const teams = JSON.parse(state.files["teams.json"]);
      teams.teams[0].sessionID = "session-replaced-k81";
      state.files["teams.json"] = JSON.stringify(teams);
      state.sessions.push({
        id: "session-replaced-k81",
        agent: state.ids.lead,
        title: "Ersetzt",
        metadata: { agentSidebarTeamId: state.ids.team },
        location: { directory: "/tmp/work" },
      });
      let h = await newHarness(state);
      expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "team")).toBe(true);
      expect(h.sessions.get(state.ids.chat)?.agent).toBe(state.ids.member);
      const journal = JSON.parse(await fs.readFile(path.join(h.dataDir, "team-lead-journals.json"), "utf8"));
      expect(journal.items).toHaveLength(1);
      h = await restartFrom(h);
      expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "team")).toBe(true);
      await closeHarness(h);
    }

    // third persisted lead
    {
      const state = await makeFailedTeamState();
      const teams = JSON.parse(state.files["teams.json"]);
      teams.teams[0].leadID = state.ids.third;
      teams.teams[0].memberIDs = [state.ids.lead, state.ids.member, state.ids.third];
      state.files["teams.json"] = JSON.stringify(teams);
      let h = await newHarness(state);
      expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "team")).toBe(true);
      expect(h.sessions.get(state.ids.chat)?.agent).toBe(state.ids.member);
      h = await restartFrom(h);
      expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "team")).toBe(true);
      await closeHarness(h);
    }

    // missing team
    {
      const state = await makeFailedTeamState();
      state.files["teams.json"] = JSON.stringify({ version: 1, teams: [] });
      let h = await newHarness(state);
      expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "team")).toBe(true);
      expect(h.sessions.get(state.ids.chat)?.agent).toBe(state.ids.member);
      h = await restartFrom(h);
      expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "team")).toBe(true);
      await closeHarness(h);
    }

    // direct agent deletion blocked while lead journal remains open (after failed startup rollback)
    {
      const state = await makeFailedTeamState();
      let h = await newHarness({
        ...state,
        switchAgentFailures: [{ sessionID: state.ids.chat, error: new Error("Rückwechsel kaputt") }],
      });
      expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "team")).toBe(true);
      await expect(h.rpc("remove", { id: state.ids.lead })).rejects.toThrow(/Lead-Reparaturfall/);
      const agentsAfter = JSON.parse(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8"));
      expect(agentsAfter.agents.some((item: any) => item.id === state.ids.lead)).toBe(true);
      expect(h.sessions.get(state.ids.chat)?.agent).toBe(state.ids.member);
      // second restart without failure rolls back and clears the journal
      h = await restartFrom(h);
      expect(h.sessions.get(state.ids.chat)?.agent).toBe(state.ids.lead);
      expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "team")).toBe(false);
      h = await restartFrom(h);
      expect(h.sessions.get(state.ids.chat)?.agent).toBe(state.ids.lead);
    }
  });

  it("K82 blocks missing target without ownership proof and accepts explicit journalized deletion in recovery", async () => {
    const base = await newHarness();
    const agent = await saveAgent(base, makeAgent({ name: "K82", routine: makeRoutine(true) }));
    const files = await dataFiles(base);
    const record = JSON.parse(files["agents.json"]).agents[0];
    const automationID = record.routine.automationId;
    const live = snapshotAutomation({
      id: automationID,
      name: "Agent-Routine: K82",
      action: { type: "prompt", prompt: "Routine ausführen", to: { session: "session-gone-k82" } },
    });
    record.sessionID = null;
    record.sessionDirectory = null;
    record.previousSessions = [];
    const baseSessions = sessionsOf(base);
    await closeHarness(base);
    let h = await newHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [record] }),
        [`memory/${agent.id}.md`]: files[`memory/${agent.id}.md`] ?? "",
      },
      sessions: [],
      automations: [live],
    });
    await expect(h.rpc("newChat", { id: agent.id })).rejects.toThrow(/Pausenzustand/);
    await expect(h.rpc("remove", { id: agent.id })).rejects.toThrow(/Pausenzustand/);
    expect(h.automations.has(automationID)).toBe(true);
    expect(((await h.rpc("list")) as unknown as ListResult).agents.some((item) => item.id === agent.id)).toBe(true);
    await closeHarness(h);

    const recoveryBase = (txId: string, sessionSteps: any[]) => ({
      version: 2,
      txId,
      kind: "agent",
      id: "lead-k82-gone",
      createdAt: 1,
      phase: "preparing",
      entries: [],
      deletedSessions: ["session-gone-k82"],
      missingTeamSessions: [],
      sessionSteps,
      handoffSteps: [],
      sessionUpdates: [],
      automationDeletes: [{ automationId: "aut-k82-gone", state: "planned" }],
      replacement: null,
      replacementAutomationId: null,
      replacementSnapshot: null,
      teamSnapshots: [],
      agentSnapshot: storedAgent("lead-k82-gone", "Gone", {
        routine: {
          ...makeRoutine(true, "0 9 * * *", "Rout"),
          automationId: "aut-k82-gone",
          automationName: "Agent-Routine: Gone",
        },
        sessionID: "session-gone-k82",
        sessionDirectory: "/tmp/work",
      }),
      oldAutomationSnapshot: {
        routine: {
          ...makeRoutine(true, "0 9 * * *", "Rout"),
          automationId: "aut-k82-gone",
          automationName: "Agent-Routine: Gone",
        },
        snapshot: { sessionID: "session-gone-k82", sessionDirectory: "/tmp/work", previousSessions: [] },
      },
    });
    const liveGone = snapshotAutomation({
      id: "aut-k82-gone",
      name: "Agent-Routine: Gone",
      action: { type: "prompt", prompt: "Rout", to: { session: "session-gone-k82" } },
    });
    const inferredOnly = recoveryBase("tx-k82-inferred", []);
    const explicit = recoveryBase("tx-k82-explicit", [
      { sessionID: "session-gone-k82", ownerKind: "agent", state: "confirmed" },
    ]);
    for (const [intent, shouldResolve] of [
      [inferredOnly, false],
      [explicit, true],
    ] as Array<[any, boolean]>) {
      const original = JSON.stringify(intent, null, 2);
      let hx = await newHarness({
        files: {
          "agents.json": JSON.stringify({ version: 1, agents: [] }),
          [`deletion-intents/${intent.txId}.json`]: original,
        },
        automations: [liveGone],
      });
      const listed = (await hx.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.txId === intent.txId), intent.txId).toBe(!shouldResolve);
      if (shouldResolve) {
        expect(hx.automations.has("aut-k82-gone")).toBe(false);
        expect(await fs.readdir(path.join(hx.dataDir, "deletion-intents")).catch(() => [])).toEqual([]);
      } else {
        expect(await fs.readFile(path.join(hx.dataDir, "deletion-intents", `${intent.txId}.json`), "utf8")).toBe(original);
        expect(hx.automations.has("aut-k82-gone")).toBe(true);
      }
      void baseSessions;
    }
  });
});

describe("W108-W112 and host robustness", () => {
  it("W108 blocks title sync and team/memory/board mutations while dependent deletion bases are unknown", async () => {
    const team = teamRecord("team-w108", "W108", ["member-w108"], "member-w108", "session-team-w108");
    const otherTeam = teamRecord("team-w108-other", "Other", ["member-w108"], "member-w108", "session-other-w108");
    const txId = "tx-w108-team";
    const intent = {
      version: 2,
      txId,
      kind: "team",
      id: otherTeam.id,
      createdAt: 1,
      phase: "preparing",
      entries: [],
      deletedSessions: [],
      missingTeamSessions: [],
      sessionSteps: [{ sessionID: "session-other-w108", ownerKind: "team", teamId: otherTeam.id, state: "planned" }],
      handoffSteps: [],
      sessionUpdates: [],
      automationDeletes: [],
      replacement: null,
      replacementAutomationId: null,
      replacementSnapshot: null,
      teamSnapshots: [otherTeam],
      agentSnapshot: null,
      oldAutomationSnapshot: null,
    };
    let h = await newHarness({
      files: {
        "teams.json": JSON.stringify({ version: 1, teams: [team, otherTeam] }),
        [`deletion-intents/${txId}.json`]: JSON.stringify(intent, null, 2),
        "teams/team-w108/BOARD.md": "AltBoard",
      },
      sessions: [
        {
          id: "session-team-w108",
          agent: "member-w108",
          title: "AltTitel",
          metadata: { agentSidebarTeamId: team.id },
          location: { directory: "/tmp/work" },
        },
        {
          id: "session-other-w108",
          agent: "member-w108",
          title: "Other",
          metadata: { agentSidebarTeamId: otherTeam.id },
          location: { directory: "/tmp/work" },
        },
      ],
    });
    await new Promise((resolve) => setImmediate(resolve));
    await new Promise((resolve) => setImmediate(resolve));
    expect(h.sessions.get("session-team-w108")?.title).toBe("AltTitel");
    await expect(h.rpc("setTeamBoard", { id: team.id, board: "Neu", base: "AltBoard" })).rejects.toThrow(/Datenbestand|gesperrt/);
    await expect(h.rpc("teamSession", { id: team.id })).rejects.toThrow(/Datenbestand|gesperrt/);
    await expect(h.rpc("runTeam", { id: team.id })).rejects.toThrow(/Datenbestand|gesperrt/);
    expect(await fs.readFile(path.join(h.dataDir, "teams", team.id, "BOARD.md"), "utf8")).toBe("AltBoard");
    h = await restartFrom(h);
    expect(h.sessions.get("session-team-w108")?.title).toBe("AltTitel");
    await closeHarness(h);

    // memory lock with unknown team base on an otherwise readable agent
    const hMemBase = await newHarness();
    const agent = await saveAgent(hMemBase, makeAgent({ name: "MemAgentW108", memory: "Alt" }));
    const memFiles = await dataFiles(hMemBase);
    const memAgents = JSON.parse(memFiles["agents.json"]);
    memAgents.agents[0].sessionID = "session-mem-w108";
    memAgents.agents[0].sessionDirectory = "/tmp/work";
    memFiles["agents.json"] = JSON.stringify(memAgents, null, 2);
    const ghost = storedAgent("ghost-w108", "Ghost");
    const ghostIntent = {
      version: 2,
      txId: "tx-w108-ghost",
      kind: "agent",
      id: ghost.id,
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
      replacementSnapshot: null,
      teamSnapshots: [teamRecord("team-ghost-w108", "Ghost", [ghost.id], ghost.id)],
      agentSnapshot: ghost,
      oldAutomationSnapshot: null,
    };
    await closeHarness(hMemBase);
    h = await newHarness({
      files: {
        ...memFiles,
        [`deletion-intents/${ghostIntent.txId}.json`]: JSON.stringify(ghostIntent, null, 2),
      },
      sessions: [
        { id: "session-mem-w108", agent: agent.id, title: "Eigener Agententitel", metadata: {}, location: { directory: "/tmp/work" } },
      ],
    });
    await new Promise((resolve) => setImmediate(resolve));
    await new Promise((resolve) => setImmediate(resolve));
    expect(h.sessions.get("session-mem-w108")?.title).toBe("Eigener Agententitel");
    await expect(h.rpc("setMemory", { id: agent.id, memory: "Neu", base: "Alt" })).rejects.toThrow(/Datenbestand|gesperrt/);
    await expect(h.tool("memory", { action: "append", text: "Notiz" }, { agent: agent.id })).rejects.toThrow(/Datenbestand|gesperrt/);
    expect(await fs.readFile(path.join(h.dataDir, "memory", `${agent.id}.md`), "utf8")).toBe("Alt");
  });

  it("W109 treats missing, null and unknown automation statuses as unconfirmed", async () => {
    for (const status of [undefined, null, "unknown"]) {
      const base = await newHarness();
      const agent = await saveAgent(base, makeAgent({ name: "StatusKalt", routine: makeRoutine(true) }));
      const automationID = String(agent.routine?.automationId);
      const files = await dataFiles(base);
      const sessions = sessionsOf(base);
      const automations = automationsOf(base);
      for (const auto of automations) if (auto.id === automationID) auto.status = status;
      delete automations[0].status;
      if (status === null) automations[0].status = null;
      if (status === "unknown") automations[0].status = "unknown";
      await closeHarness(base);
      let h = await newHarness({ files, sessions, automations });
      await expect(h.rpc("newChat", { id: agent.id }), String(status)).rejects.toThrow(/Pausenzustand/);
      await expect(h.rpc("remove", { id: agent.id }), String(status)).rejects.toThrow(/Pausenzustand/);
      expect(h.automations.has(automationID), String(status)).toBe(true);
      h = await restartFrom(h);
      await expect(h.rpc("remove", { id: agent.id }), String(status)).rejects.toThrow(/Pausenzustand/);
      await closeHarness(h);
    }
  });

  it("W110 surfaces a memory read failure after restoration as an open repair case", async () => {
    const base = await newHarness();
    const agent = await saveAgent(base, makeAgent({ name: "MemFail", memory: "Wiederherstellung" }));
    const files = await dataFiles(base);
    const record = JSON.parse(files["agents.json"]).agents[0];
    const txId = "tx-w110";
    const intent = {
      version: 2,
      txId,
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
      replacementSnapshot: null,
      teamSnapshots: [],
      agentSnapshot: record,
      oldAutomationSnapshot: null,
    };
    await closeHarness(base);
    const memoryRel = `memory/${agent.id}.md`;
    let memoryReadCount = 0;
    let h: Harness;
    await withFsPatch(
      "readFile",
      (original) => async (file, ...args) => {
        if (String(file).endsWith(memoryRel)) {
          memoryReadCount += 1;
          if (memoryReadCount === 2) throw new Error("Memory Lesefehler");
        }
        return original(file, ...args);
      },
      async () => {
        h = await newHarness({
          files: {
            "agents.json": files["agents.json"],
            [`deletion-intents/${txId}.json`]: JSON.stringify(intent, null, 2),
            [`deletion-trash/${txId}/${memoryRel}`]: "Wiederherstellung",
          },
        });
      },
    );
    expect(memoryReadCount).toBeGreaterThanOrEqual(2);
    await expect(h!.rpc("list")).rejects.toThrow(/Memory.*Wiederherstellung|nicht gelesen/);
    expect(await fs.readFile(path.join(h!.dataDir, "deletion-intents", `${txId}.json`), "utf8")).toBe(
      JSON.stringify(intent, null, 2),
    );
    const sessions = sessionsOf(h!);
    const automations = automationsOf(h!);
    const filesAfter = await dataFiles(h!);
    await closeHarness(h!);
    const h2 = await newHarness({ files: filesAfter, sessions, automations });
    expect(await fs.readdir(path.join(h2.dataDir, "deletion-intents")).catch(() => [])).toEqual([]);
    const view = (await h2.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(view.memory).toBe("Wiederherstellung");
  });

  it("W111 journals a team session that vanishes between successful read and update", async () => {
    const h = await newHarness();
    const lead = await saveAgent(h, makeAgent({ name: "LeadW111" }));
    const member = await saveAgent(h, makeAgent({ name: "MemberW111" }));
    const team = await saveTeam(h, "W111", [lead.id, member.id], lead.id);
    const chat = await teamSession(h, team.id);
    const originalUpdate = h.ctx.session.update;
    let vanished = false;
    h.ctx.session.update = async (input: any) => {
      if (!vanished && input.sessionID === chat && typeof input.title === "string") {
        vanished = true;
        h.sessions.delete(chat);
        const error = new Error("Session not found") as Error & { status?: number };
        error.status = 404;
        throw error;
      }
      return originalUpdate(input);
    };
    let failedJournal = false;
    await withFsPatch(
      "rm",
      (original) => async (file, options) => {
        if (!failedJournal && String(file).includes("/deletion-intents/") && String(file).endsWith(".json")) {
          failedJournal = true;
          throw new Error("Journal entfernen kaputt");
        }
        return original(file, options);
      },
      async () => {
        await expect(h.rpc("remove", { id: lead.id })).resolves.toEqual({});
      },
    );
    expect(vanished).toBe(true);
    expect(failedJournal).toBe(true);
    const intents = await fs.readdir(path.join(h.dataDir, "deletion-intents"));
    expect(intents).toHaveLength(1);
    const committed = JSON.parse(await fs.readFile(path.join(h.dataDir, "deletion-intents", intents[0]), "utf8"));
    expect(committed.missingTeamSessions).toContain(chat);
    let h2 = await restartFrom(h);
    let listed = (await h2.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((repair) => repair.kind === "deletion")).toBe(false);
    expect(listed.teams.find((item) => item.id === team.id)?.sessionID).toBeNull();
    h2 = await restartFrom(h2);
    listed = (await h2.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((repair) => repair.kind === "deletion")).toBe(false);
  });

  it("W112 rejects malformed automation list shapes and accepts only valid empty lists", async () => {
    const variants: Array<{ name: string; value: unknown }> = [
      { name: "empty object", value: {} },
      { name: "data null", value: { data: null } },
      { name: "undefined", value: undefined },
      { name: "data string", value: { data: "x" } },
      { name: "null", value: null },
    ];
    for (const variant of variants) {
      const h = await newHarness();
      const agent = await saveAgent(h, makeAgent({ name: `W112-${variant.name}`, routine: makeRoutine(true) }));
      const automationID = String(agent.routine?.automationId);
      const sessionID = String(agent.sessionID);
      h.ctx.experimental.automation.list = async () => variant.value as any;
      await expect(h.rpc("newChat", { id: agent.id }), variant.name).rejects.toThrow(/Pausenzustand/);
      await expect(h.rpc("remove", { id: agent.id }), variant.name).rejects.toThrow(/Pausenzustand/);
      expect(h.automations.has(automationID), variant.name).toBe(true);
      expect(h.sessions.has(sessionID), variant.name).toBe(true);
      await closeHarness(h);
    }
    for (const emptyShape of [[], { data: [] }] as const) {
      const h = await newHarness();
      const agent = await saveAgent(h, makeAgent({ name: "W112ValidEmpty", routine: makeRoutine(true) }));
      const oldAutomation = String(agent.routine?.automationId);
      const oldSession = String(agent.sessionID);
      const originalList = h.ctx.experimental.automation.list;
      // K98: simulate a consistent host whose list is temporarily empty after deletion and
      // shows the genuinely created automation again afterwards.
      h.ctx.experimental.automation.list = async (arg: any) => {
        const raw = await originalList(arg);
        const items = Array.isArray(raw) ? raw : ((raw as any)?.data ?? []);
        if (items.length === 0) return emptyShape as any;
        return Array.isArray(emptyShape) ? items : { data: items };
      };
      const next = (await h.rpc("newChat", { id: agent.id })) as { sessionID: string };
      expect(next.sessionID).not.toBe(oldSession);
      const view = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
      expect(view.routine?.automationId).toBeTruthy();
      expect(view.routine?.automationId).not.toBe(oldAutomation);
      expect(h.automations.has(String(view.routine?.automationId))).toBe(true);
      h.ctx.experimental.automation.list = originalList;
      await closeHarness(h);
    }
  });
});
