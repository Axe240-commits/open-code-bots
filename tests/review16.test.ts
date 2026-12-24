import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { AgentInput, AgentView, ListResult, TeamView } from "../src/types.js";
import { createHarness, type Harness } from "./harness.js";
import { keepSingleRoutine } from "./single-routine.js";

// The code for the single routine from before the list; see src/single-routine.ts.
keepSingleRoutine([
  "K84 rejects a differing replacement routine even with missing old snapshot on a present agent",
  "K85 rejects a confirmed deletion while the original automation still exists, including paused, and accepts truly missing",
  "K86 keeps the repair journal when a failed deletion leaves an active routine on a deleted session",
  "K87 requires durable proof for missing target sessions and rejects incomplete session-step fields",
  "K88 rejects malformed automation list entries and duplicate/conflicting IDs",
  "W115 blocks legacy persistence, skill sync and delegation tool under open repair locks",
  "W116 displays unknown status and blocks invalid-status automations without coercion",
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
  const previous = reservedByHarness.get(h) ?? { sessions: [], automations: [] };
  const reservedSessionIDs = Array.from(
    new Set([
      ...(options.reservedSessionIDs ?? []),
      ...previous.sessions,
      ...Array.from(h.sessions.keys()),
      ...h.createdSessions,
      ...h.removedSessions,
    ]),
  );
  const reservedAutomationIDs = Array.from(
    new Set([
      ...(options.reservedAutomationIDs ?? []),
      ...previous.automations,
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
  leadID: string | null,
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

describe("K83-K88 transaction integrity", () => {
  it("K83 preserves null and missing saved team leads until transaction comparison", async () => {
    const txId = "tx-k83-team";
    const leadId = "lead-k83";
    const member = storedAgent("member-k83", "Member", { sessionID: "session-member-k83" });
    const routine = {
      ...makeRoutine(true, "0 9 * * *", "Rout"),
      automationId: "aut-k83",
      automationName: "Agent-Routine: Lead",
    };
    const snapshotTeam = teamRecord("team-k83", "K83", [leadId, member.id], leadId, "session-team-k83");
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
      automationDeletes: [{ automationId: "aut-k83", state: "planned" }],
      replacement: null,
      replacementAutomationId: null,
      replacementSnapshot: null,
      teamSnapshots: [snapshotTeam],
      agentSnapshot: storedAgent(leadId, "Lead", {
        routine,
        sessionID: "session-lead-k83",
        sessionDirectory: "/tmp/work",
      }),
      oldAutomationSnapshot: {
        routine,
        snapshot: { sessionID: "session-lead-k83", sessionDirectory: "/tmp/work", previousSessions: [] },
      },
    };
    const original = JSON.stringify(intent, null, 2);
    const sessions = [
      { id: "session-lead-k83", agent: leadId, title: "Lead", metadata: {}, location: { directory: "/tmp/work" } },
      {
        id: "session-team-k83",
        agent: leadId,
        title: "Team",
        metadata: { agentSidebarTeamId: snapshotTeam.id },
        location: { directory: "/tmp/work" },
      },
    ];
    const automations = [
      snapshotAutomation({
        id: "aut-k83",
        name: "Agent-Routine: Lead",
        action: { type: "prompt", prompt: "Rout", to: { session: "session-lead-k83" } },
      }),
    ];
    const agents = JSON.stringify({ version: 1, agents: [member] });
    const nullLeadTeam: any = { ...snapshotTeam, memberIDs: [member.id], leadID: null };
    const missingLeadTeam: any = { ...snapshotTeam, memberIDs: [member.id] };
    delete missingLeadTeam.leadID;
    for (const teamVariant of [nullLeadTeam, missingLeadTeam]) {
      let h = await newHarness({
        files: {
          "agents.json": agents,
          "teams.json": JSON.stringify({ version: 1, teams: [teamVariant] }),
          [`deletion-intents/${txId}.json`]: original,
          [`deletion-trash/${txId}/memory/${leadId}.md`]: "Sicherung",
        },
        sessions,
        automations,
      });
      expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.txId === txId)).toBe(true);
      expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${txId}.json`), "utf8")).toBe(original);
      expect(await fs.readFile(path.join(h.dataDir, "deletion-trash", txId, "memory", `${leadId}.md`), "utf8")).toBe("Sicherung");
      expect(h.automations.has("aut-k83")).toBe(true);
      h = await restartFrom(h);
      expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.txId === txId)).toBe(true);
      expect(h.automations.has("aut-k83")).toBe(true);
      await closeHarness(h);
    }
    // positive control with the actual expected lead
    let hp = await newHarness({
      files: {
        "agents.json": agents,
        "teams.json": JSON.stringify({
          version: 1,
          teams: [{ ...snapshotTeam, memberIDs: [member.id], leadID: member.id }],
        }),
        [`deletion-intents/${txId}.json`]: original,
        [`deletion-trash/${txId}/memory/${leadId}.md`]: "Sicherung",
      },
      sessions,
      automations,
    });
    expect(((await hp.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.txId === txId)).toBe(false);
    expect(hp.automations.has("aut-k83")).toBe(false);
    hp = await restartFrom(hp);
    expect(hp.automations.has("aut-k83")).toBe(false);
    await closeHarness(hp);

    // lead journal with null/missing saved lead must not be auto-confirmed
    for (const leadVariant of [null, undefined]) {
      const teamWithLead: any = teamRecord("team-k83-lead", "LeadK", ["a-k83", "b-k83"], "a-k83", "session-chat-k83");
      if (leadVariant === null) teamWithLead.leadID = null;
      else delete teamWithLead.leadID;
      const journal = {
        version: 1,
        items: [
          {
            txId: "teamlead-k83-test",
            teamId: teamWithLead.id,
            sessionID: teamWithLead.sessionID,
            fromLeadId: "a-k83",
            toLeadId: "b-k83",
            oldMemberIDs: ["a-k83", "b-k83"],
            newMemberIDs: ["a-k83", "b-k83"],
            createdAt: 1,
            state: "planned",
          },
        ],
      };
      let h = await newHarness({
        files: {
          "agents.json": JSON.stringify({
            version: 1,
            agents: [storedAgent("a-k83", "A"), storedAgent("b-k83", "B")],
          }),
          "teams.json": JSON.stringify({ version: 1, teams: [teamWithLead] }),
          "team-lead-journals.json": JSON.stringify(journal, null, 2),
        },
        sessions: [
          {
            id: "session-chat-k83",
            agent: "b-k83",
            title: "Team",
            metadata: { agentSidebarTeamId: teamWithLead.id },
            location: { directory: "/tmp/work" },
          },
        ],
      });
      expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "team")).toBe(true);
      expect(h.sessions.get("session-chat-k83")?.agent).toBe("b-k83");
      h = await restartFrom(h);
      expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "team")).toBe(true);
      await closeHarness(h);
    }
  });

  it("K84 rejects a differing replacement routine even with missing old snapshot on a present agent", async () => {
    const base = await newHarness();
    const agent = await saveAgent(base, makeAgent({ name: "K84", routine: makeRoutine(true, "0 9 * * *", "Original") }));
    const files = await dataFiles(base);
    const record = JSON.parse(files["agents.json"]).agents[0];
    const baseSessions = sessionsOf(base);
    const memory = files[`memory/${agent.id}.md`] ?? "";
    await closeHarness(base);
    const oldAutomation = record.routine.automationId;
    const txId = "tx-k84-replacement";
    const targetSession = "session-k84-new";
    const badIntent = {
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
      automationDeletes: [{ automationId: oldAutomation, state: "confirmed" }],
      replacement: {
        agentId: agent.id,
        routine: { ...record.routine, prompt: "Abweichend" },
        snapshot: { sessionID: targetSession, sessionDirectory: record.sessionDirectory, previousSessions: [] },
        automationId: null,
        state: "planned",
      },
      replacementAutomationId: null,
      replacementSnapshot: { sessionID: targetSession, sessionDirectory: record.sessionDirectory, previousSessions: [] },
      teamSnapshots: [],
      agentSnapshot: record,
      oldAutomationSnapshot: null,
    };
    const original = JSON.stringify(badIntent, null, 2);
    let h = await newHarness({
      files: {
        "agents.json": files["agents.json"],
        [`memory/${agent.id}.md`]: memory,
        [`deletion-intents/${txId}.json`]: original,
      },
      sessions: [
        ...baseSessions,
        { id: targetSession, agent: agent.id, title: "Neu", metadata: {}, location: { directory: record.sessionDirectory } },
      ],
      automations: [],
      reservedAutomationIDs: [oldAutomation],
      reservedSessionIDs: [targetSession],
    });
    expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.txId === txId)).toBe(true);
    expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).toBe(files["agents.json"]);
    expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${txId}.json`), "utf8")).toBe(original);
    expect(h.createdAutomations).toHaveLength(0);
    h = await restartFrom(h);
    expect(h.createdAutomations).toHaveLength(0);
    expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).toBe(files["agents.json"]);
    await closeHarness(h);

    // positive control: same replacement config as the persisted original routine
    const goodIntent = JSON.parse(JSON.stringify(badIntent));
    goodIntent.txId = "tx-k84-good";
    goodIntent.replacement.routine = { ...record.routine };
    let hp = await newHarness({
      files: {
        "agents.json": files["agents.json"],
        [`memory/${agent.id}.md`]: memory,
        [`deletion-intents/${goodIntent.txId}.json`]: JSON.stringify(goodIntent, null, 2),
      },
      sessions: [
        ...baseSessions,
        { id: targetSession, agent: agent.id, title: "Neu", metadata: {}, location: { directory: record.sessionDirectory } },
      ],
      automations: [],
      reservedAutomationIDs: [oldAutomation],
      reservedSessionIDs: [targetSession],
    });
    const listed = (await hp.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((repair) => repair.txId === goodIntent.txId)).toBe(false);
    expect(hp.createdAutomations.length).toBeGreaterThanOrEqual(1);
    const view = (await hp.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(view.routine?.prompt).toBe("Original");
    expect(view.routine?.automationId).toBeTruthy();
    expect(view.routine?.automationId).not.toBe(oldAutomation);
    await closeHarness(hp);
  });

  it("K85 rejects a confirmed deletion while the original automation still exists, including paused, and accepts truly missing", async () => {
    const base = await newHarness();
    const agent = await saveAgent(base, makeAgent({ name: "K85", routine: makeRoutine(true, "0 9 * * *", "Rout") }));
    const files = await dataFiles(base);
    const record = JSON.parse(files["agents.json"]).agents[0];
    const baseSessions = sessionsOf(base);
    const baseAutomations = automationsOf(base);
    const automationID = record.routine.automationId;
    await closeHarness(base);
    const txId = "tx-k85-confirmed";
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
      automationDeletes: [{ automationId: automationID, state: "confirmed" }],
      replacement: null,
      replacementAutomationId: null,
      replacementSnapshot: null,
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
    const mismatchAutomations = [
      baseAutomations.map((item) => (item.id === automationID ? { ...item, status: "paused" } : item)),
      baseAutomations.map((item) =>
        item.id === automationID
          ? { ...item, action: { type: "prompt", prompt: "Falsch", to: { session: record.sessionID } } }
          : item,
      ),
    ];
    for (const automations of mismatchAutomations) {
      let h = await newHarness({
        files: {
          "agents.json": files["agents.json"],
          [`memory/${agent.id}.md`]: files[`memory/${agent.id}.md`] ?? "",
          [`deletion-intents/${txId}.json`]: original,
        },
        sessions: baseSessions,
        automations,
      });
      expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.txId === txId)).toBe(true);
      expect(h.automations.has(automationID)).toBe(true);
      expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).toBe(files["agents.json"]);
      h = await restartFrom(h);
      expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.txId === txId)).toBe(true);
      expect(h.automations.has(automationID)).toBe(true);
      await closeHarness(h);
    }
    // positive control: truly missing original automation restores a new automation
    let hp = await newHarness({
      files: {
        "agents.json": files["agents.json"],
        [`memory/${agent.id}.md`]: files[`memory/${agent.id}.md`] ?? "",
        [`deletion-intents/${txId}.json`]: original,
      },
      sessions: baseSessions,
      automations: [],
      reservedAutomationIDs: [automationID],
    });
    expect(((await hp.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.txId === txId)).toBe(false);
    expect(hp.createdAutomations.length).toBeGreaterThanOrEqual(1);
    const view = (await hp.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(view.routine?.automationId).toBeTruthy();
    expect(view.routine?.automationId).not.toBe(automationID);
    await closeHarness(hp);
  });

  it("K86 keeps the repair journal when a failed deletion leaves an active routine on a deleted session", async () => {
    const h = await newHarness();
    const agent = await saveAgent(h, makeAgent({ name: "K86", routine: makeRoutine(true, "0 9 * * *", "Rout") }));
    const automationID = String(agent.routine?.automationId);
    h.failNextAutomationDelete(new Error("Automation kaputt"));
    await expect(h.rpc("remove", { id: agent.id })).rejects.toThrow(/nicht vollständig gelöscht|Automation/);
    expect(h.automations.has(automationID)).toBe(true);
    const sessions = sessionsOf(h);
    const automations = automationsOf(h);
    const files = await dataFiles(h);
    expect(files["deletion-intents"]).toBeUndefined();
    expect(Object.keys(files).some((name) => name.startsWith("deletion-intents/"))).toBe(true);

    let h2 = await restartFrom(h, { files, sessions, automations });
    expect(((await h2.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "deletion")).toBe(true);
    expect(h2.automations.has(automationID)).toBe(true);
    expect(((await h2.rpc("list")) as unknown as ListResult).agents.some((item) => item.id === agent.id)).toBe(true);
    await expect(h2.rpc("newChat", { id: agent.id })).rejects.toThrow(/Lösch-Reparaturfall|Reparaturfall|Pausenzustand/);
    await expect(h2.rpc("ensureSession", { id: agent.id })).rejects.toThrow(/Lösch-Reparaturfall|Reparaturfall|Pausenzustand/);
    await expect(h2.rpc("run", { id: agent.id, prompt: "x" })).rejects.toThrow(/Lösch-Reparaturfall|Reparaturfall|Pausenzustand/);
    await expect(h2.rpc("remove", { id: agent.id })).rejects.toThrow(/Lösch-Reparaturfall|Reparaturfall|Pausenzustand/);
    expect(h2.automations.has(automationID)).toBe(true);
    h2 = await restartFrom(h2);
    expect(((await h2.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "deletion")).toBe(true);
    expect(h2.automations.has(automationID)).toBe(true);
    h2 = await restartFrom(h2);
    expect(((await h2.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "deletion")).toBe(true);
    expect(h2.automations.has(automationID)).toBe(true);
    await closeHarness(h2);

    // crash between confirmed session deletion and journaling the automation step
    const h3 = await newHarness();
    const agent3 = await saveAgent(h3, makeAgent({ name: "K86B", routine: makeRoutine(true) }));
    const automation3 = String(agent3.routine?.automationId);
    let blockedAutomationJournalWrites = 0;
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (String(to).includes("/deletion-intents/") && String(to).endsWith(".json")) {
          const text = await fs.readFile(String(from), "utf8").catch(() => "");
          try {
            const parsed = JSON.parse(text);
            if (
              Array.isArray(parsed.automationDeletes) &&
              parsed.automationDeletes.some((step: any) => step.state === "planned" || step.state === "failed")
            ) {
              blockedAutomationJournalWrites += 1;
              throw new Error("Automationsschritt nicht schreibbar");
            }
          } catch (error) {
            if (error instanceof Error && error.message === "Automationsschritt nicht schreibbar") throw error;
          }
        }
        return original(from, to);
      },
      async () => {
        await expect(h3.rpc("remove", { id: agent3.id })).rejects.toThrow(/Löschjournal/);
      },
    );
    expect(blockedAutomationJournalWrites).toBeGreaterThanOrEqual(1);
    const files3 = await dataFiles(h3);
    const sessions3 = sessionsOf(h3);
    const automations3 = automationsOf(h3);
    const journalFiles3 = Object.entries(files3).filter(
      ([name]) => name.startsWith("deletion-intents/") && name.endsWith(".json"),
    );
    expect(journalFiles3.length).toBeGreaterThanOrEqual(1);
    for (const [, content] of journalFiles3) {
      const parsed = JSON.parse(content);
      expect(parsed.automationDeletes ?? []).toEqual([]);
      // New order: automation journaling precedes any session deletion.
      expect(parsed.deletedSessions ?? []).not.toContain(agent3.sessionID);
      expect(parsed.sessionSteps ?? []).toEqual([]);
    }
    let h4 = await restartFrom(h3, { files: files3, sessions: sessions3, automations: automations3 });
    await h4.rpc("list");
    expect(h4.automations.has(automation3)).toBe(true);
    h4 = await restartFrom(h4);
    await h4.rpc("list");
    expect(h4.automations.has(automation3)).toBe(true);
  });

  it("K87 requires durable proof for missing target sessions and rejects incomplete session-step fields", async () => {
    const base = await newHarness();
    const agent = await saveAgent(base, makeAgent({ name: "K87", routine: makeRoutine(true, "0 9 * * *", "Rout") }));
    const agentDisk = await fs.readFile(path.join(base.dataDir, "agents.json"), "utf8");
    const memory = await fs.readFile(path.join(base.dataDir, "memory", `${agent.id}.md`), "utf8").catch(() => "");
    const baseSessions = sessionsOf(base).filter((session) => session.id !== agent.sessionID);
    const baseAutomations = automationsOf(base);
    const proofs = await dataFiles(base);
    const automationID = String(agent.routine?.automationId);
    const originalSession = String(agent.sessionID);
    await closeHarness(base);

    // without proof: stored matching sessionID is not enough for newChat/remove/saveAgent
    const noProofFiles = {
      "agents.json": agentDisk,
      [`memory/${agent.id}.md`]: memory,
    };
    let h = await newHarness({ files: noProofFiles, sessions: baseSessions, automations: baseAutomations });
    await expect(h.rpc("newChat", { id: agent.id })).rejects.toThrow(/Pausenzustand|bestätigt/);
    await expect(h.rpc("remove", { id: agent.id })).rejects.toThrow(/Pausenzustand|bestätigt/);
    await expect(
      saveExisting(h, agent.id, makeAgent({ name: "K87", routine: makeRoutine(true, "0 9 * * *", "Neu") })),
    ).rejects.toThrow(/Pausenzustand|bestätigt/);
    expect(h.automations.has(automationID)).toBe(true);
    expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).toBe(agentDisk);
    await closeHarness(h);

    // with durable ownership proof: automatic routine repoint/newChat still works
    let hp = await newHarness({
      files: {
        ...noProofFiles,
        "session-owners.json": proofs["session-owners.json"],
      },
      sessions: baseSessions,
      automations: baseAutomations,
      reservedSessionIDs: [originalSession],
      reservedAutomationIDs: [automationID],
    });
    const next = (await hp.rpc("newChat", { id: agent.id })) as { sessionID: string };
    expect(next.sessionID).not.toBe(originalSession);
    const view = (await hp.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(view.sessionID).toBe(next.sessionID);
    expect(view.routine?.automationId).not.toBe(automationID);
    await closeHarness(hp);

    // parser rejects missing or invalid ownerKind/state fields even with explicit deletion list
    const txId = "tx-k87-invalid";
    const snapshot = {
      sessionID: "session-gone-k87",
      sessionDirectory: "/tmp/work",
      previousSessions: [],
    };
    const routine = {
      ...makeRoutine(true, "0 9 * * *", "Rout"),
      automationId: "aut-k87",
      automationName: "Agent-Routine: Gone",
    };
    const baseIntent = (steps: any[]) => ({
      version: 2,
      txId,
      kind: "agent",
      id: "lead-k87-gone",
      createdAt: 1,
      phase: "preparing",
      entries: [],
      deletedSessions: ["session-gone-k87"],
      missingTeamSessions: [],
      sessionSteps: steps,
      handoffSteps: [],
      sessionUpdates: [],
      automationDeletes: [{ automationId: "aut-k87", state: "planned" }],
      replacement: null,
      replacementAutomationId: null,
      replacementSnapshot: null,
      teamSnapshots: [],
      agentSnapshot: storedAgent("lead-k87-gone", "Gone", { routine, ...snapshot }),
      oldAutomationSnapshot: { routine, snapshot },
    });
    const live = snapshotAutomation({
      id: "aut-k87",
      name: "Agent-Routine: Gone",
      action: { type: "prompt", prompt: "Rout", to: { session: "session-gone-k87" } },
    });
    for (const steps of [
      [{ sessionID: "session-gone-k87" }],
      [{ sessionID: "session-gone-k87", ownerKind: "other", state: "confirmed" }],
      [{ sessionID: "session-gone-k87", ownerKind: "agent", state: "weird" }],
    ]) {
      const intent = baseIntent(steps);
      const original = JSON.stringify(intent, null, 2);
      let hx = await newHarness({
        files: {
          "agents.json": JSON.stringify({ version: 1, agents: [] }),
          [`deletion-intents/${txId}.json`]: original,
        },
        automations: [live],
      });
      expect(((await hx.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.txId === txId && /widersprechen/i.test(repair.label))).toBe(true);
      expect(hx.automations.has("aut-k87")).toBe(true);
      expect(await fs.readFile(path.join(hx.dataDir, "deletion-intents", `${txId}.json`), "utf8")).toBe(original);
      hx = await restartFrom(hx);
      expect(((await hx.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.txId === txId)).toBe(true);
      await closeHarness(hx);
    }
  });

  it("K88 rejects malformed automation list entries and duplicate/conflicting IDs", async () => {
    const base = await newHarness();
    const agent = await saveAgent(base, makeAgent({ name: "K88", routine: makeRoutine(true) }));
    const files = await dataFiles(base);
    const sessions = sessionsOf(base);
    const automations = automationsOf(base);
    const automationID = String(agent.routine?.automationId);
    await closeHarness(base);
    const valid = automations[0];
    const variants: unknown[] = [
      [{}],
      { data: [{ ...valid, id: null }] },
      { data: [{ ...valid, id: 123 }] },
      { data: [{ ...valid, id: undefined }] },
      { data: [valid, { ...valid, id: "aut-other", name: 42 }] },
      { data: [valid, { ...valid }] },
      { data: [{ ...valid, automationID: "aut-different" }] },
    ];
    for (const value of variants) {
      const h = await newHarness({ files, sessions, automations });
      h.ctx.experimental.automation.list = async () => value as any;
      await expect(h.rpc("newChat", { id: agent.id })).rejects.toThrow(/Pausenzustand/);
      await expect(h.rpc("remove", { id: agent.id })).rejects.toThrow(/Pausenzustand/);
      expect(h.automations.has(automationID)).toBe(true);
      await closeHarness(h);
    }
  });
});

  it("K81 skips both deletion and lead reconciliation when their journals overlap", async () => {
    const h = await newHarness();
    const lead = await saveAgent(h, makeAgent({ name: "LeadOverlap" }));
    const member = await saveAgent(h, makeAgent({ name: "MemberOverlap" }));
    const team = await saveTeam(h, "Overlap", [lead.id, member.id], lead.id);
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
      h.rpc("saveTeam", { id: team.id, input: { name: "Overlap", memberIDs: [lead.id, member.id], leadID: member.id } }),
    ).rejects.toThrow(/unbestätigt|offen|Reparaturfall/);
    const files = await dataFiles(h);
    const sessions = sessionsOf(h);
    const automations = automationsOf(h);
    const teamRecordValue = JSON.parse(files["teams.json"]).teams[0];
    const deletionIntent = {
      version: 2,
      txId: "tx-overlap-delete",
      kind: "team",
      id: team.id,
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
      teamSnapshots: [teamRecordValue],
      agentSnapshot: null,
      oldAutomationSnapshot: null,
    };
    const originalLeadJournal = files["team-lead-journals.json"];
    const originalDeletion = JSON.stringify(deletionIntent, null, 2);
    await closeHarness(h);
    const filesWithDeletion = {
      ...files,
      [`deletion-intents/${deletionIntent.txId}.json`]: originalDeletion,
    };
    let h2 = await newHarness({ files: filesWithDeletion, sessions, automations });
    let listed = (await h2.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((repair) => repair.kind === "team")).toBe(true);
    expect(listed.repairs?.some((repair) => repair.txId === deletionIntent.txId)).toBe(true);
    expect(h2.sessions.get(chat)?.agent).toBe(member.id);
    expect(await fs.readFile(path.join(h2.dataDir, "team-lead-journals.json"), "utf8")).toBe(originalLeadJournal);
    expect(await fs.readFile(path.join(h2.dataDir, "deletion-intents", `${deletionIntent.txId}.json`), "utf8")).toBe(originalDeletion);
    h2 = await restartFrom(h2);
    listed = (await h2.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((repair) => repair.kind === "team")).toBe(true);
    expect(listed.repairs?.some((repair) => repair.txId === deletionIntent.txId)).toBe(true);
    expect(h2.sessions.get(chat)?.agent).toBe(member.id);
  });

describe("W113-W117 hard repair boundaries", () => {
  it("W113 uses old/new membership snapshots for legitimate lead changes and W114 requires agent records", async () => {
    const makeLeadFixture = (options: {
      team: any;
      hostLead: string;
      agents?: any[];
      includeAgents?: boolean;
    }) => {
      const journal = {
        version: 1,
        items: [
          {
            txId: "teamlead-w113",
            teamId: options.team.id,
            sessionID: options.team.sessionID,
            fromLeadId: "a-w113",
            toLeadId: "b-w113",
            oldMemberIDs: ["a-w113", "b-w113"],
            newMemberIDs: ["b-w113", "c-w113"],
            createdAt: 1,
            state: "confirmed",
          },
        ],
      };
      const session = {
        id: options.team.sessionID,
        agent: options.hostLead,
        title: "Team",
        metadata: { agentSidebarTeamId: options.team.id },
        location: { directory: "/tmp/work" },
      };
      const files: Record<string, string> = {
        "teams.json": JSON.stringify({ version: 1, teams: [options.team] }),
        "team-lead-journals.json": JSON.stringify(journal, null, 2),
      };
      if (options.includeAgents !== false) {
        files["agents.json"] = JSON.stringify({
          version: 1,
          agents:
            options.agents ??
            [storedAgent("a-w113", "A"), storedAgent("b-w113", "B"), storedAgent("c-w113", "C")],
        });
      }
      return { files, sessions: [session] };
    };
    // new state persisted, old lead removed from membership: journal closes
    let newState = makeLeadFixture({
      team: teamRecord("team-w113", "W113", ["b-w113", "c-w113"], "b-w113", "session-w113"),
      hostLead: "b-w113",
    });
    let h = await newHarness({ files: newState.files, sessions: newState.sessions });
    expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "team")).toBe(false);
    expect(h.sessions.get("session-w113")?.agent).toBe("b-w113");
    const journalFile = path.join(h.dataDir, "team-lead-journals.json");
    expect(JSON.parse(await fs.readFile(journalFile, "utf8")).items).toEqual([]);
    h = await restartFrom(h);
    expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "team")).toBe(false);
    await closeHarness(h);

    // old state persisted, host switched to new lead: rollback to old lead
    const oldState = makeLeadFixture({
      team: teamRecord("team-w113-old", "W113Old", ["a-w113", "b-w113"], "a-w113", "session-w113"),
      hostLead: "b-w113",
    });
    let ho = await newHarness({ files: oldState.files, sessions: oldState.sessions });
    expect(((await ho.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "team")).toBe(false);
    expect(ho.sessions.get("session-w113")?.agent).toBe("a-w113");
    await closeHarness(ho);

    // W114: missing agents.json must keep the lead journal open and not switch the session
    const missingAgents = makeLeadFixture({
      team: teamRecord("team-w113-miss", "W113Miss", ["a-w113", "b-w113"], "a-w113", "session-w113"),
      hostLead: "b-w113",
      includeAgents: false,
    });
    let hm = await newHarness({ files: missingAgents.files, sessions: missingAgents.sessions });
    expect(((await hm.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "team")).toBe(true);
    expect(hm.sessions.get("session-w113")?.agent).toBe("b-w113");
    hm = await restartFrom(hm);
    expect(((await hm.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "team")).toBe(true);
    expect(hm.sessions.get("session-w113")?.agent).toBe("b-w113");
  });

  it("W115 blocks legacy persistence, skill sync and delegation tool under open repair locks", async () => {
    const base = await newHarness();
    const agent = await saveAgent(
      base,
      makeAgent({
        name: "W115",
        customSkills: [{ id: "w115-skill", name: "W115Skill", description: "d", content: "Inhalt" }],
        routine: makeRoutine(true),
      }),
    );
    const files = await dataFiles(base);
    const skillPath = Object.keys(files).find((name) => name.startsWith(`skills/${agent.id}/`) && name.endsWith("SKILL.md"))!;
    const agentsDisk = JSON.parse(files["agents.json"]);
    delete agentsDisk.agents[0].routine.automationName;
    delete agentsDisk.agents[0].routine.name;
    const ghost = storedAgent("ghost-w115", "Ghost");
    const ghostJournal = {
      version: 2,
      txId: "tx-w115-ghost",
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
      teamSnapshots: [teamRecord("team-ghost-w115", "GhostTeam", [ghost.id], ghost.id)],
      agentSnapshot: ghost,
      oldAutomationSnapshot: null,
    };
    const baseSessions = sessionsOf(base);
    const baseAutomations = automationsOf(base);
    await closeHarness(base);
    const lockedFiles: Record<string, string> = {
      "agents.json": JSON.stringify(agentsDisk, null, 2),
      [`deletion-intents/${ghostJournal.txId}.json`]: JSON.stringify(ghostJournal, null, 2),
      "restored-host-titles.json": JSON.stringify({ version: 1, sessionIDs: [] }),
      "session-owners.json": files["session-owners.json"] ?? JSON.stringify({ version: 1, entries: [] }),
    };
    let h = await newHarness({
      files: lockedFiles,
      sessions: baseSessions,
      automations: baseAutomations,
      reservedSessionIDs: [String(agent.sessionID)],
      reservedAutomationIDs: [String(agent.routine?.automationId)],
    });
    const diskAfter = JSON.parse(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8"));
    expect(diskAfter.agents[0].routine.automationName).toBeUndefined();
    await expect(fs.access(path.join(h.dataDir, skillPath))).rejects.toThrow();
    expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.txId === ghostJournal.txId)).toBe(true);
    h = await restartFrom(h);
    const diskAfter2 = JSON.parse(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8"));
    expect(diskAfter2.agents[0].routine.automationName).toBeUndefined();
    await expect(fs.access(path.join(h.dataDir, skillPath))).rejects.toThrow();
    await closeHarness(h);

    // delegation tool must also block when a repair journal affects the concrete team
    const hd = await newHarness();
    const lead = await saveAgent(hd, makeAgent({ name: "LeadW115" }));
    const member = await saveAgent(hd, makeAgent({ name: "MemberW115" }));
    const team = await saveTeamShell(hd, "W115Team", [lead.id, member.id], lead.id);
    const chat = await teamSession(hd, team.id);
    const dFiles = await dataFiles(hd);
    const dSessions = sessionsOf(hd);
    const dAutomations = automationsOf(hd);
    await closeHarness(hd);
    const conflictJournal = {
      version: 2,
      txId: "tx-w115-team",
      kind: "agent",
      id: "ghost-w115-team",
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
      teamSnapshots: [
        teamRecord(team.id, "GhostSnapshot", ["ghost-w115-team"], "ghost-w115-team", null),
      ],
      agentSnapshot: storedAgent("ghost-w115-team", "Ghost"),
      oldAutomationSnapshot: null,
    };
    const hTool = await newHarness({
      files: {
        ...dFiles,
        [`deletion-intents/${conflictJournal.txId}.json`]: JSON.stringify(conflictJournal, null, 2),
      },
      sessions: dSessions,
      automations: dAutomations,
      reservedSessionIDs: [chat, String(lead.sessionID)],
    });
    const createdBefore = hTool.createdSessions.length;
    const result = await hTool.tool(
      "team_delegate",
      { member: "MemberW115", task: "Blockiert" },
      { sessionID: chat, agent: lead.id },
    );
    expect(result.content).toMatch(/Lösch-Reparaturfall|Reparaturfall|gesperrt/);
    expect(hTool.createdSessions.length).toBe(createdBefore);
  });

  it("W116 displays unknown status and blocks invalid-status automations without coercion", async () => {
    for (const status of [["active"], 1, { value: "active" }]) {
      const base = await newHarness();
      const agent = await saveAgent(base, makeAgent({ name: "W116", routine: makeRoutine(true) }));
      const files = await dataFiles(base);
      const sessions = sessionsOf(base);
      const automations = automationsOf(base);
      automations[0].status = status;
      await closeHarness(base);
      const h = await newHarness({ files, sessions, automations });
      const view = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
      expect(view.routine?.status).toBe("unknown");
      await expect(h.rpc("newChat", { id: agent.id })).rejects.toThrow(/Pausenzustand/);
      await expect(h.rpc("remove", { id: agent.id })).rejects.toThrow(/Pausenzustand/);
      expect(h.automations.has(String(agent.routine?.automationId))).toBe(true);
      await closeHarness(h);
    }
  });

  it("W117 validates planned replacement target-session ownership before reverting a handoff", async () => {
    const lead = storedAgent("lead-w117", "Lead", {
      routine: {
        ...makeRoutine(true, "0 9 * * *", "Rout"),
        automationId: "aut-w117",
        automationName: "Agent-Routine: Lead",
      },
      sessionID: "session-lead-w117",
      sessionDirectory: "/tmp/work",
    });
    const member = storedAgent("member-w117", "Member", { sessionID: "session-member-w117" });
    const team = teamRecord("team-w117", "W117", [lead.id, member.id], lead.id, "session-team-w117");
    const txId = "tx-w117";
    const intent = {
      version: 2,
      txId,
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
          previousInstruction: "AltInstruktion",
          previousInstructionPresent: true,
          previousPermissions: [],
          previousTitle: "AltTitel",
          state: "confirmed",
        },
      ],
      sessionUpdates: [],
      automationDeletes: [{ automationId: "aut-w117", state: "planned" }],
      replacement: null,
      replacementAutomationId: null,
      replacementSnapshot: null,
      teamSnapshots: [team],
      agentSnapshot: lead,
      oldAutomationSnapshot: {
        routine: lead.routine,
        snapshot: { sessionID: lead.sessionID, sessionDirectory: "/tmp/work", previousSessions: [] },
      },
    };
    const original = JSON.stringify(intent, null, 2);
    let h = await newHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [lead, member] }),
        "teams.json": JSON.stringify({ version: 1, teams: [team] }),
        [`deletion-intents/${txId}.json`]: original,
      },
      sessions: [
        {
          id: "session-lead-w117",
          agent: "foreign-agent",
          title: "Fremd",
          metadata: {},
          location: { directory: "/tmp/work" },
        },
        {
          id: "session-team-w117",
          agent: member.id,
          title: "Individueller W117 Titel",
          permissions: [{ action: "*", resource: "*", effect: "allow" }],
          metadata: { agentSidebarTeamId: team.id },
          location: { directory: "/tmp/work" },
        },
      ],
      instructions: { "session-team-w117:agents-sidebar-team": "Aktuelle Anweisung W117" },
      automations: [],
    });
    expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.txId === txId)).toBe(true);
    expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${txId}.json`), "utf8")).toBe(original);
    expect(h.sessions.get("session-team-w117")?.agent).toBe(member.id);
    expect(h.sessions.get("session-team-w117")?.title).toBe("Individueller W117 Titel");
    expect(h.sessions.get("session-team-w117")?.permissions).toEqual([
      { action: "*", resource: "*", effect: "allow" },
    ]);
    expect(h.instructions.get("session-team-w117:agents-sidebar-team")).toBe("Aktuelle Anweisung W117");
    h = await restartFrom(h);
    expect(h.sessions.get("session-team-w117")?.agent).toBe(member.id);
    expect(h.sessions.get("session-team-w117")?.title).toBe("Individueller W117 Titel");
    expect(h.instructions.get("session-team-w117:agents-sidebar-team")).toBe("Aktuelle Anweisung W117");
    expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${txId}.json`), "utf8")).toBe(original);
  });
});

async function saveTeamShell(h: Harness, name: string, memberIDs: string[], leadID: string): Promise<TeamView> {
  return saveTeam(h, name, memberIDs, leadID);
}
