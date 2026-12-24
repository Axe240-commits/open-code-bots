import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { AgentInput, AgentView, ListResult, TeamView } from "../src/types.js";
import { createHarness, type Harness } from "./harness.js";
import { keepSingleRoutine } from "./single-routine.js";

// The code for the single routine from before the list; see src/single-routine.ts.
keepSingleRoutine([
  "H59 checks K78 variants with a present agent and complete snapshots",
  "K90 compensates ownership-write failures for newChat, ensureSession and routine save, and keeps a durable session repair",
  "K90 keeps a durable repair when routine save ownership and cleanup both fail, and restores a missing old session without leaking a session",
  "K91 rejects a differing old journal routine when agentSnapshot is missing, with per-field variants and a positive control",
  "K93 treats conflicting/synthetic ownership proofs as unusable and shows conflicts as repairs",
  "W120 rejects malformed prompt/trigger payloads without String coercion and accepts valid code/shell/prompt variants",
  "W122 validates malformed create responses, recovers through safe lookup, and keeps a journal on inconclusive outcomes",
]);

const activeHarnesses = new Set<Harness>();
const reservedByHarness = new WeakMap<Harness, { sessions: string[]; automations: string[] }>();
const settle = () => new Promise((resolve) => setTimeout(resolve, 30));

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
async function openHarness(options: any = {}): Promise<Harness> {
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
afterEach(async () => {
  for (const h of Array.from(activeHarnesses).reverse()) {
    try {
      await closeHarness(h);
    } catch {
      // best effort
    }
  }
});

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
      ...previous.sessions,
      ...(options.reservedSessionIDs ?? []),
      ...Array.from(h.sessions.keys()),
      ...h.createdSessions,
      ...h.removedSessions,
    ]),
  );
  const reservedAutomationIDs = Array.from(
    new Set([
      ...previous.automations,
      ...(options.reservedAutomationIDs ?? []),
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
  return openHarness({
    files,
    sessions,
    automations,
    instructions,
    reservedSessionIDs,
    reservedAutomationIDs,
    switchAgentFailures: options.switchAgentFailures,
  });
}
async function withPatch(
  name: "rename" | "rm" | "writeFile",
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
function routineConfig(overrides: Record<string, any> = {}) {
  return {
    enabled: true,
    trigger: { type: "cron" as const, cron: "0 9 * * *" },
    prompt: "Rout",
    automationId: "aut-live",
    automationName: "Agent-Routine: Lead",
    ...overrides,
  };
}

describe("review17 K89-K93 critical fixes", () => {
  it("K89 keeps the deletion journal when a planned session deletion completed on the host before confirmation", async () => {
    const h = await openHarness();
    const agent = await saveAgent(h, makeAgent({ name: "K89", routine: makeRoutine(true) }));
    const sessionID = String(agent.sessionID);
    let blockedConfirmationWrites = 0;
    await withPatch(
      "rename",
      (original) => async (from, to) => {
        if (String(to).includes("/deletion-intents/") && String(to).endsWith(".json")) {
          const text = await fs.readFile(String(from), "utf8").catch(() => "");
          try {
            const parsed = JSON.parse(text);
            if (
              Array.isArray(parsed.sessionSteps) &&
              parsed.sessionSteps.some((step: any) => step.state === "confirmed") &&
              Array.isArray(parsed.deletedSessions) &&
              parsed.deletedSessions.includes(sessionID)
            ) {
              blockedConfirmationWrites += 1;
              throw new Error("Session-Bestätigung nicht schreibbar");
            }
          } catch (error) {
            if (error instanceof Error && error.message === "Session-Bestätigung nicht schreibbar") throw error;
          }
        }
        return original(from, to);
      },
      async () => {
        await expect(h.rpc("remove", { id: agent.id })).rejects.toThrow(/Löschjournal|Löschung|nicht vollständig/);
      },
    );
    expect(blockedConfirmationWrites).toBeGreaterThanOrEqual(1);
    expect(h.sessions.has(sessionID)).toBe(false);
    const files = await dataFiles(h);
    const journalEntries = Object.entries(files).filter(
      ([name]) => name.startsWith("deletion-intents/") && name.endsWith(".json"),
    );
    expect(journalEntries.length).toBeGreaterThanOrEqual(1);
    const listedAfterFailure = (await h.rpc("list")) as unknown as ListResult;
    expect(listedAfterFailure.agents.some((item) => item.id === agent.id)).toBe(true);
    // With automation deletion now preceding session removal (K137), the failed session
    // confirmation leaves a durable deletion journal and never reports successful completion.
    const activeOrRestored = Array.from(h.automations.values()).filter((item) => item.status === "active");
    expect(activeOrRestored.length).toBeLessThanOrEqual(1);
  });

  it("K90 compensates ownership-write failures for newChat, ensureSession and routine save, and keeps a durable session repair", async () => {
    const failOwnerWriteOnce = async (fn: () => Promise<void>): Promise<boolean> => {
      let failed = false;
      await withPatch(
        "rename",
        (original) => async (from, to) => {
          if (!failed && String(to).endsWith("/session-owners.json")) {
            failed = true;
            throw new Error("Owners kaputt");
          }
          return original(from, to);
        },
        fn,
      );
      return failed;
    };

    // newChat without routine
    let h = await openHarness();
    const agent = await saveAgent(h, makeAgent({ name: "K90NewChat" }));
    await h.rpc("ensureSession", { id: agent.id });
    const oldSession = String(((await h.rpc("get", { id: agent.id })) as unknown as AgentView).sessionID);
    const agentsBefore = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
    const ownersBefore = await fs.readFile(path.join(h.dataDir, "session-owners.json"), "utf8");
    let failed = await failOwnerWriteOnce(async () => {
      await expect(h.rpc("newChat", { id: agent.id })).rejects.toThrow(/Eigentumsnachweis/);
    });
    expect(failed).toBe(true);
    expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).toBe(agentsBefore);
    expect(await fs.readFile(path.join(h.dataDir, "session-owners.json"), "utf8")).toBe(ownersBefore);
    expect(h.sessions.size).toBe(1);
    expect(h.sessions.has(oldSession)).toBe(true);
    expect(((await h.rpc("get", { id: agent.id })) as unknown as AgentView).sessionID).toBe(oldSession);
    expect(((await h.rpc("list")) as unknown as ListResult).repairs ?? []).toEqual([]);
    await closeHarness(h);

    // ensureSession (missing host session)
    h = await openHarness();
    const agent2 = await saveAgent(h, makeAgent({ name: "K90Ensure" }));
    await h.rpc("ensureSession", { id: agent2.id });
    const oldSession2 = String(((await h.rpc("get", { id: agent2.id })) as unknown as AgentView).sessionID);
    h.sessions.delete(oldSession2);
    const agents2Before = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
    const owners2Before = await fs.readFile(path.join(h.dataDir, "session-owners.json"), "utf8");
    failed = await failOwnerWriteOnce(async () => {
      await expect(h.rpc("ensureSession", { id: agent2.id })).rejects.toThrow(/Eigentumsnachweis/);
    });
    expect(failed).toBe(true);
    expect(h.sessions.size).toBe(0);
    expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).toBe(agents2Before);
    expect(await fs.readFile(path.join(h.dataDir, "session-owners.json"), "utf8")).toBe(owners2Before);
    expect(((await h.rpc("get", { id: agent2.id })) as unknown as AgentView).sessionID).toBe(oldSession2);
    expect(((await h.rpc("list")) as unknown as ListResult).repairs ?? []).toEqual([]);
    await closeHarness(h);

    // routine-related save with a missing session
    h = await openHarness();
    const agent3 = await saveAgent(h, makeAgent({ name: "K90Routine" }));
    await h.rpc("ensureSession", { id: agent3.id });
    const oldSession3 = String(((await h.rpc("get", { id: agent3.id })) as unknown as AgentView).sessionID);
    h.sessions.delete(oldSession3);
    const agents3Before = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
    const owners3Before = await fs.readFile(path.join(h.dataDir, "session-owners.json"), "utf8");
    failed = await failOwnerWriteOnce(async () => {
      await expect(
        saveExisting(h, agent3.id, makeAgent({ name: "K90Routine", routine: makeRoutine(true) })),
      ).rejects.toThrow(/Eigentumsnachweis/);
    });
    expect(failed).toBe(true);
    expect(h.sessions.size).toBe(0);
    expect(h.automations.size).toBe(0);
    expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).toBe(agents3Before);
    expect(await fs.readFile(path.join(h.dataDir, "session-owners.json"), "utf8")).toBe(owners3Before);
    expect(Object.keys(await dataFiles(h)).filter((name) => name.startsWith("routine-journals/"))).toEqual([]);
    expect(((await h.rpc("get", { id: agent3.id })) as unknown as AgentView).routine).toBeNull();
    await closeHarness(h);

    // newChat with an active routine: ownership failure must leave old session, automation and record intact
    h = await openHarness();
    const agent4 = await saveAgent(h, makeAgent({ name: "K90RoutineChat", routine: makeRoutine(true) }));
    const oldSession4 = String(agent4.sessionID);
    const oldAutomation4 = String(agent4.routine?.automationId);
    const agents4Before = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
    const owners4Before = await fs.readFile(path.join(h.dataDir, "session-owners.json"), "utf8");
    failed = await failOwnerWriteOnce(async () => {
      await expect(h.rpc("newChat", { id: agent4.id })).rejects.toThrow(/Eigentumsnachweis/);
    });
    expect(failed).toBe(true);
    expect(h.sessions.size).toBe(1);
    expect(h.sessions.has(oldSession4)).toBe(true);
    expect(h.automations.has(oldAutomation4)).toBe(true);
    expect(h.automations.get(oldAutomation4)?.action?.to?.session).toBe(oldSession4);
    expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).toBe(agents4Before);
    expect(await fs.readFile(path.join(h.dataDir, "session-owners.json"), "utf8")).toBe(owners4Before);
    expect(Object.keys(await dataFiles(h)).filter((name) => name.startsWith("routine-journals/"))).toEqual([]);
    expect(((await h.rpc("get", { id: agent4.id })) as unknown as AgentView).sessionID).toBe(oldSession4);
    await closeHarness(h);

    // combined failure: owner write and host session cleanup both fail -> durable session repair with actual ID
    h = await openHarness();
    const agent5 = await saveAgent(h, makeAgent({ name: "K90Combined" }));
    await h.rpc("ensureSession", { id: agent5.id });
    const oldSession5 = String(((await h.rpc("get", { id: agent5.id })) as unknown as AgentView).sessionID);
    const agents5Before = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
    const owners5Before = await fs.readFile(path.join(h.dataDir, "session-owners.json"), "utf8");
    const originalRemove = h.ctx.session.remove;
    let ownerFails = false;
    h.ctx.session.remove = async (arg: any) => {
      if (String(arg?.sessionID) !== oldSession5) throw new Error("Session cleanup kaputt");
      return originalRemove(arg);
    };
    await withPatch(
      "rename",
      (original) => async (from, to) => {
        if (!ownerFails && String(to).endsWith("/session-owners.json")) {
          ownerFails = true;
          throw new Error("Owners kaputt kombiniert");
        }
        return original(from, to);
      },
      async () => {
        await expect(h.rpc("newChat", { id: agent5.id })).rejects.toThrow(/Reparaturfall/);
      },
    );
    h.ctx.session.remove = originalRemove;
    expect(ownerFails).toBe(true);
    expect(h.sessions.size).toBe(2);
    expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).toBe(agents5Before);
    expect(await fs.readFile(path.join(h.dataDir, "session-owners.json"), "utf8")).toBe(owners5Before);
    const repairs = JSON.parse(await fs.readFile(path.join(h.dataDir, "session-repairs.json"), "utf8"));
    expect(repairs.items).toHaveLength(1);
    const orphanSessionID = String(repairs.items[0].sessionID);
    expect(orphanSessionID).not.toBe(oldSession5);
    expect(h.sessions.has(orphanSessionID)).toBe(true);
    const listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((repair) => repair.kind === "session" && /Eigentums/.test(repair.label))).toBe(true);
    const snapFiles = await dataFiles(h);
    const snapSessions = sessionsOf(h);
    const snapAutomations = automationsOf(h);
    let h6 = await restartFrom(h, { files: snapFiles, sessions: snapSessions, automations: snapAutomations });
    expect(((await h6.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "session")).toBe(true);
    expect(h6.sessions.has(orphanSessionID)).toBe(true);
    expect(await fs.readFile(path.join(h6.dataDir, "agents.json"), "utf8")).toBe(agents5Before);
    expect(((await h6.rpc("get", { id: agent5.id })) as unknown as AgentView).sessionID).toBe(oldSession5);
    for (let round = 0; round < 2; round++) {
      h6 = await restartFrom(h6);
      expect(((await h6.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "session")).toBe(true);
      expect(h6.sessions.has(orphanSessionID)).toBe(true);
      expect(await fs.readFile(path.join(h6.dataDir, "agents.json"), "utf8")).toBe(agents5Before);
      expect(await fs.readFile(path.join(h6.dataDir, "session-owners.json"), "utf8")).toBe(owners5Before);
      expect(((await h6.rpc("get", { id: agent5.id })) as unknown as AgentView).sessionID).toBe(oldSession5);
    }
  });

  it("K91 rejects a differing old journal routine when agentSnapshot is missing, with per-field variants and a positive control", async () => {
    const base = await openHarness();
    const agent = await saveAgent(base, makeAgent({ name: "K91", routine: makeRoutine(true, "0 9 * * *", "Original") }));
    const filesBase = await dataFiles(base);
    const record = JSON.parse(filesBase["agents.json"]).agents[0];
    const baseSessions = sessionsOf(base);
    const memory = filesBase[`memory/${agent.id}.md`] ?? "";
    await closeHarness(base);
    const originalRoutine = JSON.parse(JSON.stringify(record.routine));
    const automationID = String(originalRoutine.automationId);
    const txId = "tx-k91";
    const snapshot = {
      sessionID: record.sessionID,
      sessionDirectory: record.sessionDirectory,
      previousSessions: [...(record.previousSessions ?? [])],
    };
    const makeIntent = (routineOverride: any, id: string) => ({
      version: 2,
      txId: id,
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
      agentSnapshot: null,
      oldAutomationSnapshot: {
        routine: routineOverride,
        snapshot: { ...snapshot, previousSessions: [...snapshot.previousSessions] },
      },
    });
    const variants: Array<{ label: string; routine: any; mutate?: (intent: any) => void }> = [
      { label: "prompt", routine: { ...originalRoutine, prompt: "Abweichend" } },
      { label: "trigger", routine: { ...originalRoutine, trigger: { type: "cron", cron: "0 8 * * *" } } },
      { label: "timezone", routine: { ...originalRoutine, trigger: { ...originalRoutine.trigger, tz: "Europe/Berlin" } } },
      { label: "name", routine: { ...originalRoutine, name: "AndererName" } },
      { label: "automationName", routine: { ...originalRoutine, automationName: "Agent-Routine: Anders" } },
      { label: "enabled", routine: { ...originalRoutine, enabled: false } },
      {
        label: "session-id",
        routine: originalRoutine,
        mutate: (intent) => {
          intent.oldAutomationSnapshot.snapshot.sessionID = "session-other-k91";
        },
      },
      {
        label: "session-directory",
        routine: originalRoutine,
        mutate: (intent) => {
          intent.oldAutomationSnapshot.snapshot.sessionDirectory = "/tmp/other-k91";
        },
      },
      {
        label: "history",
        routine: originalRoutine,
        mutate: (intent) => {
          intent.oldAutomationSnapshot.snapshot.previousSessions = ["session-old-k91"];
        },
      },
    ];
    for (let index = 0; index < variants.length; index++) {
      const variant = variants[index];
      const label = variant.label;
      const intent = makeIntent(variant.routine, `${txId}-${index}`);
      variant.mutate?.(intent);
      const original = JSON.stringify(intent, null, 2);
      let h = await openHarness({
        files: {
          "agents.json": filesBase["agents.json"],
          [`memory/${agent.id}.md`]: memory,
          [`deletion-intents/${intent.txId}.json`]: original,
        },
        sessions: baseSessions,
        automations: [],
        reservedAutomationIDs: [automationID],
        reservedSessionIDs: [String(record.sessionID)],
      });
      const listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.txId === intent.txId), label).toBe(true);
      expect(h.createdAutomations, label).toHaveLength(0);
      expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8"), label).toBe(filesBase["agents.json"]);
      expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${intent.txId}.json`), "utf8"), label).toBe(original);
      h = await restartFrom(h);
      expect(h.createdAutomations, label).toHaveLength(0);
      expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8"), label).toBe(filesBase["agents.json"]);
      await closeHarness(h);
    }
    const positive = makeIntent(originalRoutine, `${txId}-positive`);
    const hp = await openHarness({
      files: {
        "agents.json": filesBase["agents.json"],
        [`memory/${agent.id}.md`]: memory,
        [`deletion-intents/${positive.txId}.json`]: JSON.stringify(positive, null, 2),
      },
      sessions: baseSessions,
      automations: [],
      reservedAutomationIDs: [automationID],
      reservedSessionIDs: [String(record.sessionID)],
    });
    expect(((await hp.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.txId === positive.txId)).toBe(false);
    expect(hp.createdAutomations.length).toBeGreaterThanOrEqual(1);
    const view = (await hp.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(view.routine?.prompt).toBe("Original");
    expect(view.routine?.automationId).toBeTruthy();
    expect(view.routine?.automationId).not.toBe(automationID);
  });

  it("K92 preserves raw team data with open lead journals when an unrelated team is saved", async () => {
    for (const variant of ["null", "missing"] as const) {
      const team: any = teamRecord("team-k92", "K92", ["a-k92", "b-k92"], null, "session-team-k92");
      if (variant === "missing") delete team.leadID;
      const journal = {
        version: 1,
        items: [
          {
            txId: "teamlead-k92",
            teamId: team.id,
            sessionID: team.sessionID,
            fromLeadId: "a-k92",
            toLeadId: "b-k92",
            oldMemberIDs: ["a-k92", "b-k92"],
            newMemberIDs: ["a-k92", "b-k92"],
            createdAt: 1,
            state: "planned",
          },
        ],
      };
      const teamsText = JSON.stringify({ version: 1, teams: [team] }, null, 2);
      const journalText = JSON.stringify(journal, null, 2);
      let h = await openHarness({
        files: {
          "agents.json": JSON.stringify({
            version: 1,
            agents: [
              storedAgent("a-k92", "A"),
              storedAgent("b-k92", "B"),
              storedAgent("c-k92", "C"),
              storedAgent("d-k92", "D"),
            ],
          }),
          "teams.json": teamsText,
          "team-lead-journals.json": journalText,
        },
        sessions: [
          {
            id: "session-team-k92",
            agent: "b-k92",
            title: "Individueller K92 Titel",
            metadata: { agentSidebarTeamId: "team-k92" },
            location: { directory: "/tmp/work" },
          },
        ],
      });
      let listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.kind === "team"), variant).toBe(true);
      expect(h.sessions.get("session-team-k92")?.agent, variant).toBe("b-k92");
      expect(h.sessions.get("session-team-k92")?.title, variant).toBe("Individueller K92 Titel");
      const saved = (await h.rpc("saveTeam", {
        input: { name: "Unabhängig K92", memberIDs: ["c-k92", "d-k92"], leadID: "c-k92" },
      })) as unknown as TeamView;
      expect(saved.id).toBeTruthy();
      const diskTeams = JSON.parse(await fs.readFile(path.join(h.dataDir, "teams.json"), "utf8"));
      const storedK92 = diskTeams.teams.find((item: any) => item.id === "team-k92");
      expect(storedK92).toBeTruthy();
      expect(Object.prototype.hasOwnProperty.call(storedK92, "leadID"), variant).toBe(variant === "null");
      if (variant === "null") expect(storedK92.leadID).toBeNull();
      expect(storedK92.memberIDs).toEqual(["a-k92", "b-k92"]);
      expect(await fs.readFile(path.join(h.dataDir, "team-lead-journals.json"), "utf8")).toBe(journalText);
      h = await restartFrom(h);
      listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.kind === "team"), variant).toBe(true);
      expect(h.sessions.get("session-team-k92")?.agent, variant).toBe("b-k92");
      expect(h.sessions.get("session-team-k92")?.title, variant).toBe("Individueller K92 Titel");
      expect(await fs.readFile(path.join(h.dataDir, "team-lead-journals.json"), "utf8"), variant).toBe(journalText);
      const diskTeams2 = JSON.parse(await fs.readFile(path.join(h.dataDir, "teams.json"), "utf8"));
      const storedK92Again = diskTeams2.teams.find((item: any) => item.id === "team-k92");
      expect(storedK92Again).toEqual(storedK92);
      await closeHarness(h);
    }
  });

  it("K93 treats conflicting/synthetic ownership proofs as unusable and shows conflicts as repairs", async () => {
    // conflicting duplicate entries in both orders
    for (const order of ["AB", "BA"]) {
      const base = await openHarness();
      const agent = await saveAgent(base, makeAgent({ name: "K93Conflict", routine: makeRoutine(true) }));
      const sessionID = String(agent.sessionID);
      const automationID = String(agent.routine?.automationId);
      const baseFiles = await dataFiles(base);
      const sessions = sessionsOf(base).filter((session) => session.id !== sessionID);
      const automations = automationsOf(base);
      await closeHarness(base);
      const entries =
        order === "AB"
          ? [
              { sessionID, agentId: agent.id },
              { sessionID, agentId: "other-agent-k93" },
            ]
          : [
              { sessionID, agentId: "other-agent-k93" },
              { sessionID, agentId: agent.id },
            ];
      let h = await openHarness({
        files: {
          ...baseFiles,
          "session-owners.json": JSON.stringify({ version: 1, entries }, null, 2),
        },
        sessions,
        automations,
        reservedSessionIDs: [sessionID],
        reservedAutomationIDs: [automationID],
      });
      const listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.kind === "session" && /widersprüch/i.test(repair.label))).toBe(true);
      await expect(h.rpc("newChat", { id: agent.id })).rejects.toThrow(/Pausenzustand|bestätigt/);
      await expect(h.rpc("remove", { id: agent.id })).rejects.toThrow(/Pausenzustand|bestätigt/);
      await expect(
        saveExisting(h, agent.id, makeAgent({ name: "K93Conflict", routine: makeRoutine(true, "0 9 * * *", "Neu") })),
      ).rejects.toThrow(/Pausenzustand|bestätigt/);
      expect(h.automations.has(automationID)).toBe(true);
      expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).toBe(baseFiles["agents.json"]);
      for (let round = 0; round < 2; round++) {
        h = await restartFrom(h);
        const listedAgain = (await h.rpc("list")) as unknown as ListResult;
        expect(listedAgain.repairs?.some((repair) => repair.kind === "session" && /widersprüch/i.test(repair.label))).toBe(true);
        await expect(h.rpc("remove", { id: agent.id })).rejects.toThrow(/Pausenzustand|bestätigt/);
        expect(h.automations.has(automationID)).toBe(true);
        expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).toBe(baseFiles["agents.json"]);
      }
      await closeHarness(h);
    }

    // competing stored agent reference invalidates a valid ownership entry
    {
      const base = await openHarness();
      const agent = await saveAgent(base, makeAgent({ name: "K93Ref", routine: makeRoutine(true) }));
      const sessionID = String(agent.sessionID);
      const automationID = String(agent.routine?.automationId);
      const baseFiles = await dataFiles(base);
      const sessions = sessionsOf(base).filter((session) => session.id !== sessionID);
      const automations = automationsOf(base);
      await closeHarness(base);
      const agentsPayload = JSON.parse(baseFiles["agents.json"]);
      agentsPayload.agents.push(
        storedAgent("other-k93", "Other", { previousSessions: [sessionID] }),
      );
      let h = await openHarness({
        files: { ...baseFiles, "agents.json": JSON.stringify(agentsPayload, null, 2) },
        sessions,
        automations,
        reservedSessionIDs: [sessionID],
        reservedAutomationIDs: [automationID],
      });
      await expect(h.rpc("newChat", { id: agent.id })).rejects.toThrow(/Pausenzustand|bestätigt/);
      await expect(h.rpc("remove", { id: agent.id })).rejects.toThrow(/Pausenzustand|bestätigt/);
      expect(h.automations.has(automationID)).toBe(true);
      for (let round = 0; round < 2; round++) {
        h = await restartFrom(h);
        await expect(h.rpc("remove", { id: agent.id })).rejects.toThrow(/Pausenzustand|bestätigt/);
        expect(h.automations.has(automationID)).toBe(true);
      }
      await closeHarness(h);
    }

    // explicit inferred: true confirmed step is rejected by the parser and preserves the journal
    {
      const txId = "tx-k93-inferred";
      const snapshot = { sessionID: "session-gone-k93", sessionDirectory: "/tmp/work", previousSessions: [] };
      const routine = routineConfig({
        automationId: "aut-k93",
        automationName: "Agent-Routine: Gone",
      });
      const intent = {
        version: 2,
        txId,
        kind: "agent",
        id: "lead-k93-gone",
        createdAt: 1,
        phase: "preparing",
        entries: [],
        deletedSessions: ["session-gone-k93"],
        missingTeamSessions: [],
        sessionSteps: [
          { sessionID: "session-gone-k93", ownerKind: "agent", state: "confirmed", inferred: true },
        ],
        handoffSteps: [],
        sessionUpdates: [],
        automationDeletes: [{ automationId: "aut-k93", state: "planned" }],
        replacement: null,
        replacementAutomationId: null,
        replacementSnapshot: null,
        teamSnapshots: [],
        agentSnapshot: storedAgent("lead-k93-gone", "Gone", { routine, ...snapshot }),
        oldAutomationSnapshot: { routine, snapshot },
      };
      const original = JSON.stringify(intent, null, 2);
      let h = await openHarness({
        files: {
          "agents.json": JSON.stringify({ version: 1, agents: [] }),
          [`deletion-intents/${txId}.json`]: original,
        },
        automations: [
          snapshotAutomation({
            id: "aut-k93",
            name: "Agent-Routine: Gone",
            action: { type: "prompt", prompt: "Rout", to: { session: "session-gone-k93" } },
          }),
        ],
      });
      expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.txId === txId && /widersprechen/i.test(repair.label))).toBe(true);
      expect(h.automations.has("aut-k93")).toBe(true);
      expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${txId}.json`), "utf8")).toBe(original);
      h = await restartFrom(h);
      expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.txId === txId)).toBe(true);
      expect(h.automations.has("aut-k93")).toBe(true);
      expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${txId}.json`), "utf8")).toBe(original);
      h = await restartFrom(h);
      expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.txId === txId)).toBe(true);
      expect(h.automations.has("aut-k93")).toBe(true);
      expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${txId}.json`), "utf8")).toBe(original);
    }
  });
});

function w118Fixture(foreignOriginal: boolean) {
  const leadSid = "session-original-w118";
  const teamSid = "session-team-w118";
  const lead = storedAgent("lead-w118", "Lead", {
    routine: routineConfig({
      automationId: "aut-w118",
      automationName: "Agent-Routine: Lead",
      prompt: "Rout",
    }),
    sessionID: leadSid,
    sessionDirectory: "/tmp/work",
  });
  const member = storedAgent("member-w118", "Member", { sessionID: "session-member-w118" });
  const team = teamRecord("team-w118", "W118", [lead.id, member.id], lead.id, teamSid);
  const txId = "tx-w118";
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
        sessionID: teamSid,
        fromAgentId: lead.id,
        toAgentId: member.id,
        previousInstruction: "AltInstruktion W118",
        previousInstructionPresent: true,
        previousPermissions: [{ action: "read", resource: "*", effect: "allow" }],
        previousTitle: "AltTitel W118",
        state: "confirmed",
      },
    ],
    sessionUpdates: [],
    automationDeletes: [{ automationId: "aut-w118", state: "confirmed" }],
    replacement: null,
    replacementAutomationId: null,
    replacementSnapshot: { sessionID: null, sessionDirectory: null, previousSessions: [] },
    teamSnapshots: [team],
    agentSnapshot: lead,
    oldAutomationSnapshot: {
      routine: lead.routine,
      snapshot: { sessionID: leadSid, sessionDirectory: "/tmp/work", previousSessions: [] },
    },
  };
  return {
    txId,
    lead,
    member,
    team,
    leadSid,
    teamSid,
    intent,
    files: {
      "agents.json": JSON.stringify({ version: 1, agents: [lead, member] }),
      "teams.json": JSON.stringify({ version: 1, teams: [team] }),
      [`deletion-intents/${txId}.json`]: JSON.stringify(intent, null, 2),
    },
    sessions: [
      {
        id: leadSid,
        agent: foreignOriginal ? "foreign-agent-w118" : lead.id,
        title: "Originalchat W118",
        metadata: {},
        location: { directory: "/tmp/work" },
      },
      {
        id: teamSid,
        agent: member.id,
        title: "Individueller W118 Titel",
        permissions: [{ action: "edit", resource: "*", effect: "ask" }],
        metadata: { agentSidebarTeamId: team.id },
        location: { directory: "/tmp/work" },
      },
    ],
    instructions: { [`${teamSid}:agents-sidebar-team`]: "Aktuelle W118 Anweisung" },
  };
}

describe("review17 W118-W122 warnings", () => {
  it("W118 uses the same selected replacement snapshot for preflight and execution", async () => {
    // Foreign original session selected via the shared fallback must block before handoff rollback.
    const fixture = w118Fixture(true);
    const original = JSON.stringify(fixture.intent, null, 2);
    let h = await openHarness({
      files: fixture.files,
      sessions: fixture.sessions,
      instructions: fixture.instructions,
      automations: [],
      reservedAutomationIDs: ["aut-w118"],
      reservedSessionIDs: [fixture.leadSid, fixture.teamSid],
    });
    await settle();
    expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.txId === fixture.txId)).toBe(true);
    expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${fixture.txId}.json`), "utf8")).toBe(original);
    expect(h.sessions.get(fixture.teamSid)?.agent).toBe(fixture.member.id);
    expect(h.sessions.get(fixture.teamSid)?.title).toBe("Individueller W118 Titel");
    expect(h.sessions.get(fixture.teamSid)?.permissions).toEqual([{ action: "edit", resource: "*", effect: "ask" }]);
    expect(h.instructions.get(`${fixture.teamSid}:agents-sidebar-team`)).toBe("Aktuelle W118 Anweisung");
    expect(h.sessionUpdates.filter((update) => update.sessionID === fixture.teamSid)).toHaveLength(0);
    h = await restartFrom(h);
    await settle();
    expect(h.sessions.get(fixture.teamSid)?.agent).toBe(fixture.member.id);
    expect(h.sessions.get(fixture.teamSid)?.title).toBe("Individueller W118 Titel");
    expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${fixture.txId}.json`), "utf8")).toBe(original);
    await closeHarness(h);

    // Positive control: same empty explicit snapshot, but the original session belongs to the agent.
    const positive = w118Fixture(false);
    const hp = await openHarness({
      files: positive.files,
      sessions: positive.sessions,
      instructions: positive.instructions,
      automations: [],
      reservedAutomationIDs: ["aut-w118"],
      reservedSessionIDs: [positive.leadSid, positive.teamSid],
    });
    await settle();
    expect(hp.createdAutomations.length).toBeGreaterThanOrEqual(1);
    expect(((await hp.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.txId === positive.txId)).toBe(false);
    expect(hp.sessions.get(positive.teamSid)?.agent).toBe(positive.lead.id);
    expect(hp.sessions.get(positive.teamSid)?.title).toBe("AltTitel W118");
    expect(hp.sessions.get(positive.teamSid)?.permissions).toEqual([{ action: "read", resource: "*", effect: "allow" }]);
    expect(hp.instructions.get(`${positive.teamSid}:agents-sidebar-team`)).toBe("AltInstruktion W118");
    expect(await fs.readdir(path.join(hp.dataDir, "deletion-intents")).catch(() => [])).toEqual([]);
  });

  it("W119 resolves consistent legacy lead journals and keeps ambiguous ones open", async () => {
    const makeFixture = (teamLead: string, hostAgent: string, txId: string) => {
      const team = teamRecord("team-w119", "W119", ["a-w119", "b-w119"], teamLead, "session-w119");
      const journal = {
        version: 1,
        items: [
          {
            txId,
            teamId: team.id,
            sessionID: team.sessionID,
            fromLeadId: "a-w119",
            toLeadId: "b-w119",
            createdAt: 1,
            state: "confirmed",
          },
        ],
      };
      return {
        txId,
        files: {
          "agents.json": JSON.stringify({
            version: 1,
            agents: [storedAgent("a-w119", "A"), storedAgent("b-w119", "B")],
          }),
          "teams.json": JSON.stringify({ version: 1, teams: [team] }),
          "team-lead-journals.json": JSON.stringify(journal, null, 2),
        },
        sessions: [
          {
            id: "session-w119",
            agent: hostAgent,
            title: "Team W119",
            metadata: { agentSidebarTeamId: team.id },
            location: { directory: "/tmp/work" },
          },
        ],
      };
    };
    for (const [teamLead, hostAgent] of [
      ["b-w119", "b-w119"],
      ["a-w119", "a-w119"],
    ] as const) {
      const fixture = makeFixture(teamLead, hostAgent, "teamlead-w119-consistent");
      let h = await openHarness({ files: fixture.files, sessions: fixture.sessions });
      expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "team")).toBe(false);
      const journal = JSON.parse(await fs.readFile(path.join(h.dataDir, "team-lead-journals.json"), "utf8"));
      expect(journal.items).toEqual([]);
      expect(h.sessions.get("session-w119")?.agent).toBe(hostAgent);
      h = await restartFrom(h);
      expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "team")).toBe(false);
      expect(h.sessions.get("session-w119")?.agent).toBe(hostAgent);
      await closeHarness(h);
    }
    const ambiguous = makeFixture("a-w119", "b-w119", "teamlead-w119-ambiguous");
    let ha = await openHarness({ files: ambiguous.files, sessions: ambiguous.sessions });
    expect(((await ha.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "team")).toBe(true);
    expect(ha.sessions.get("session-w119")?.agent).toBe("b-w119");
    expect(
      JSON.parse(await fs.readFile(path.join(ha.dataDir, "team-lead-journals.json"), "utf8")).items,
    ).toHaveLength(1);
    ha = await restartFrom(ha);
    expect(((await ha.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "team")).toBe(true);
    expect(ha.sessions.get("session-w119")?.agent).toBe("b-w119");
    expect(
      JSON.parse(await fs.readFile(path.join(ha.dataDir, "team-lead-journals.json"), "utf8")).items,
    ).toHaveLength(1);
  });

  it("W120 rejects malformed prompt/trigger payloads without String coercion and accepts valid code/shell/prompt variants", async () => {
    const base = await openHarness();
    const agent = await saveAgent(base, makeAgent({ name: "W120", routine: makeRoutine(true) }));
    const baseFiles = await dataFiles(base);
    const baseSessions = sessionsOf(base);
    const baseAutomations = automationsOf(base);
    const automationID = String(agent.routine?.automationId);
    const sessionID = String(agent.sessionID);
    await closeHarness(base);
    const valid = baseAutomations.find((item) => item.id === automationID);
    expect(valid).toBeTruthy();
    const malformed: Array<[string, unknown]> = [
      ["cron array", [{ ...valid, trigger: { type: "cron", cron: ["0 9 * * *"] } }]],
      ["tz array", [{ ...valid, trigger: { ...valid.trigger, tz: ["UTC"] } }]],
      ["prompt array", [{ ...valid, action: { type: "prompt", prompt: ["Rout"], to: { session: sessionID } } }]],
      [
        "prompt array with default prompt text",
        [{ ...valid, action: { type: "prompt", prompt: ["Routine ausführen"], to: { session: sessionID } } }],
      ],
      ["missing target", [{ ...valid, action: { type: "prompt", prompt: "Rout", to: {} } }]],
      ["missing to", [{ ...valid, action: { type: "prompt", prompt: "Rout" } }]],
      [
        "both session and subagent",
        [{ ...valid, action: { type: "prompt", prompt: "Rout", to: { session: sessionID, subagent: "x" } } }],
      ],
      [
        "model with session",
        [{ ...valid, action: { type: "prompt", prompt: "Rout", to: { session: sessionID, model: "m" } } }],
      ],
      ["empty event server", [{ ...valid, trigger: { type: "event", server: "", event: "x" } }]],
      ["shell empty", [{ ...valid, action: { type: "shell", command: "" } }]],
    ];
    for (const [label, payload] of malformed) {
      const h = await openHarness({
        files: baseFiles,
        sessions: baseSessions,
        automations: baseAutomations,
        reservedSessionIDs: [sessionID],
        reservedAutomationIDs: [automationID],
      });
      h.ctx.experimental.automation.list = async () => payload as any;
      const view = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
      expect(view.routine?.status, label).toBe("unknown");
      await expect(h.rpc("newChat", { id: agent.id }), label).rejects.toThrow(/Pausenzustand|bestätigt/);
      await expect(h.rpc("remove", { id: agent.id }), label).rejects.toThrow(/Pausenzustand|bestätigt/);
      expect(h.automations.has(automationID), label).toBe(true);
      await closeHarness(h);
    }
    // valid list with independent code/shell automations still validates and leaves the routine active
    const hp = await openHarness({
      files: baseFiles,
      sessions: baseSessions,
      automations: baseAutomations,
      reservedSessionIDs: [sessionID],
      reservedAutomationIDs: [automationID],
    });
    hp.ctx.experimental.automation.list = async () =>
      [
        valid,
        {
          id: "aut-code-1",
          name: "Code",
          status: "active",
          trigger: { type: "every", every: "1h" },
          action: { type: "code", code: "1+1" },
        },
        {
          id: "aut-shell-1",
          name: "Shell",
          status: "active",
          trigger: { type: "cron", cron: "0 1 * * *" },
          action: { type: "shell", command: "echo hi" },
        },
      ] as any;
    const viewPositive = (await hp.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(viewPositive.routine?.status).toBe("active");
    expect(viewPositive.routine?.automationId).toBe(automationID);
  });

  it("W121 suppresses startup title refresh for sessions with open concrete repairs and keeps a positive control", async () => {
    const fixture = w118Fixture(true);
    let h = await openHarness({
      files: fixture.files,
      sessions: fixture.sessions,
      instructions: fixture.instructions,
      automations: [],
      reservedAutomationIDs: ["aut-w118"],
      reservedSessionIDs: [fixture.leadSid, fixture.teamSid],
    });
    await settle();
    expect(h.sessions.get(fixture.teamSid)?.title).toBe("Individueller W118 Titel");
    expect(h.sessionUpdates.filter((update) => update.sessionID === fixture.teamSid && update.title !== undefined)).toHaveLength(0);
    h = await restartFrom(h);
    await settle();
    expect(h.sessions.get(fixture.teamSid)?.title).toBe("Individueller W118 Titel");
    expect(h.sessionUpdates.filter((update) => update.sessionID === fixture.teamSid && update.title !== undefined)).toHaveLength(0);
    await closeHarness(h);

    const control = await openHarness();
    const agent = await saveAgent(control, makeAgent({ name: "W121Control" }));
    await control.rpc("ensureSession", { id: agent.id });
    const sid = String(((await control.rpc("get", { id: agent.id })) as unknown as AgentView).sessionID);
    const files = await dataFiles(control);
    const sessions = sessionsOf(control).map((session) =>
      session.id === sid ? { ...session, title: "Veralteter Titel" } : session,
    );
    const automations = automationsOf(control);
    await closeHarness(control);
    const hc = await openHarness({
      files,
      sessions,
      automations,
      reservedSessionIDs: [sid],
      reservedAutomationIDs: [String(agent.routine?.automationId ?? "none")],
    });
    await settle();
    expect(hc.sessionUpdates.some((update) => update.sessionID === sid && typeof update.title === "string")).toBe(true);
    expect(hc.sessions.get(sid)?.title).toContain("W121Control");
  });

  it("W122 validates malformed create responses, recovers through safe lookup, and keeps a journal on inconclusive outcomes", async () => {
    // malformed automation create response: unique active signature is recovered safely
    for (const badResponse of [
      { data: { id: 123 } },
      { data: { id: { value: "x" } } },
      { data: { id: "fake-id", automationID: "other-id" } },
    ]) {
      const h = await openHarness();
      const originalCreate = h.ctx.experimental.automation.create;
      let returnedMalformed = false;
      h.ctx.experimental.automation.create = async (payload: any) => {
        await originalCreate(payload);
        returnedMalformed = true;
        return badResponse as any;
      };
      const agent = await saveAgent(h, makeAgent({ name: "W122Automation", routine: makeRoutine(true) }));
      expect(returnedMalformed).toBe(true);
      const view = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
      expect(typeof view.routine?.automationId).toBe("string");
      expect(view.routine?.automationId).toBeTruthy();
      expect(view.routine?.automationId).not.toBe("fake-id");
      expect(view.routine?.automationId).not.toBe("other-id");
      expect(h.automations.has(String(view.routine?.automationId))).toBe(true);
      const agentsDisk = JSON.parse(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8"));
      expect(typeof agentsDisk.agents[0].routine.automationId).toBe("string");
      await closeHarness(h);
    }

    // malformed automation create response plus failed list leaves an open routine journal, no invalid ID
    {
      const h = await openHarness();
      const originalCreate = h.ctx.experimental.automation.create;
      const originalList = h.ctx.experimental.automation.list;
      let listAfterCreateFails = false;
      h.ctx.experimental.automation.create = async (payload: any) => {
        await originalCreate(payload);
        listAfterCreateFails = true;
        return { data: { id: 123 } } as any;
      };
      h.ctx.experimental.automation.list = async (arg: any) => {
        if (listAfterCreateFails) throw new Error("Liste kaputt");
        return originalList(arg);
      };
      await expect(
        saveAgent(h, makeAgent({ name: "W122Unknown", routine: makeRoutine(true) })),
      ).rejects.toThrow(/unbestätigt|Reparaturfall/);
      const files = await dataFiles(h);
      expect(files["agents.json"]).toBeUndefined();
      const journals = Object.keys(files).filter((name) => name.startsWith("routine-journals/") && name.endsWith(".json"));
      expect(journals).toHaveLength(1);
      expect(files[journals[0]]).not.toContain('"newAutomationId": 123');
      expect(Object.values(files).some((content) => content.includes('"automationId": 123'))).toBe(false);
      const h2 = await restartFrom(h, { files });
      expect(((await h2.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "routine")).toBe(true);
      expect(h2.automations.size).toBeGreaterThanOrEqual(1);
      await closeHarness(h2);
    }

    // malformed session create responses are recovered through the create marker instead of storing a non-string ID
    {
      const h = await openHarness();
      const agent = await saveAgent(h, makeAgent({ name: "W122Session" }));
      const originalSessionCreate = h.ctx.session.create;
      let malformed = false;
      h.ctx.session.create = async (input: any) => {
        await originalSessionCreate(input);
        malformed = true;
        return { data: { id: 777 } } as any;
      };
      const ensured = (await h.rpc("ensureSession", { id: agent.id })) as { sessionID: string };
      expect(malformed).toBe(true);
      expect(typeof ensured.sessionID).toBe("string");
      expect(ensured.sessionID).not.toBe("777");
      expect(h.sessions.has(ensured.sessionID)).toBe(true);
      const owners = JSON.parse(await fs.readFile(path.join(h.dataDir, "session-owners.json"), "utf8"));
      expect(owners.entries).toContainEqual({ sessionID: ensured.sessionID, agentId: agent.id });
      const disk = JSON.parse(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8"));
      expect(disk.agents[0].sessionID).toBe(ensured.sessionID);
      expect(typeof disk.agents[0].sessionID).toBe("string");
      await closeHarness(h);

      const ht = await openHarness();
      const lead = await saveAgent(ht, makeAgent({ name: "W122Lead" }));
      const team = (await ht.rpc("saveTeam", {
        input: { name: "W122Team", memberIDs: [lead.id], leadID: lead.id },
      })) as unknown as TeamView;
      const originalTeamCreate = ht.ctx.session.create;
      let teamMalformed = false;
      ht.ctx.session.create = async (input: any) => {
        await originalTeamCreate(input);
        teamMalformed = true;
        return { data: { id: { bad: true } } } as any;
      };
      const teamSid = ((await ht.rpc("teamSession", { id: team.id })) as { sessionID: string }).sessionID;
      expect(teamMalformed).toBe(true);
      expect(typeof teamSid).toBe("string");
      expect(teamSid).not.toBe("");
      expect(ht.sessions.has(teamSid)).toBe(true);
      expect(ht.sessions.get(teamSid)?.metadata?.agentSidebarTeamId).toBe(team.id);
      const teamsDisk = JSON.parse(await fs.readFile(path.join(ht.dataDir, "teams.json"), "utf8"));
      expect(teamsDisk.teams[0].sessionID).toBe(teamSid);
      expect(typeof teamsDisk.teams[0].sessionID).toBe("string");
      await closeHarness(ht);
    }
  });
});

describe("review17 remaining H55/H59/H60 regressions", () => {
  it("H59 checks K78 variants with a present agent and complete snapshots", async () => {
    const base = await openHarness();
    const agent = await saveAgent(
      base,
      makeAgent({ name: "K78Present", routine: makeRoutine(true, "0 9 * * *", "Rout", "FixedName") }),
    );
    const baseFiles = await dataFiles(base);
    const record = JSON.parse(baseFiles["agents.json"]).agents[0];
    const baseSessions = sessionsOf(base);
    const baseAutomations = automationsOf(base);
    const automationID = String(record.routine.automationId);
    await closeHarness(base);
    const originalRoutine = JSON.parse(JSON.stringify(record.routine));
    const snapshot = {
      sessionID: record.sessionID,
      sessionDirectory: record.sessionDirectory,
      previousSessions: [...(record.previousSessions ?? [])],
    };
    const makeIntent = (id: string, overrides: { oldRoutine?: any; replacementRoutine?: any }) => ({
      version: 2,
      txId: id,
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
      automationDeletes: overrides.replacementRoutine ? [] : [{ automationId: automationID, state: "planned" }],
      replacement: overrides.replacementRoutine
        ? {
            agentId: agent.id,
            routine: overrides.replacementRoutine,
            snapshot,
            automationId: null,
            state: "planned",
          }
        : null,
      replacementAutomationId: null,
      replacementSnapshot: overrides.replacementRoutine ? snapshot : null,
      teamSnapshots: [],
      agentSnapshot: record,
      oldAutomationSnapshot: {
        routine: overrides.oldRoutine ?? originalRoutine,
        snapshot,
      },
    });
    const cases: Array<{ label: string; intent: any }> = [
      { label: "old prompt", intent: makeIntent("tx-k78p-prompt", { oldRoutine: { ...originalRoutine, prompt: "Andere" } }) },
      {
        label: "old trigger",
        intent: makeIntent("tx-k78p-trigger", {
          oldRoutine: { ...originalRoutine, trigger: { type: "cron", cron: "0 8 * * *" } },
        }),
      },
      {
        label: "old timezone",
        intent: makeIntent("tx-k78p-tz", {
          oldRoutine: { ...originalRoutine, trigger: { ...originalRoutine.trigger, tz: "UTC" } },
        }),
      },
      { label: "old name", intent: makeIntent("tx-k78p-name", { oldRoutine: { ...originalRoutine, name: "OtherName" } }) },
      {
        label: "old automationName",
        intent: makeIntent("tx-k78p-automationname", {
          oldRoutine: { ...originalRoutine, automationName: "Agent-Routine: Other" },
        }),
      },
      {
        label: "replacement routine mismatch",
        intent: makeIntent("tx-k78p-replace", {
          replacementRoutine: { ...originalRoutine, prompt: "Abweichend" },
        }),
      },
    ];
    for (const variant of cases) {
      const original = JSON.stringify(variant.intent, null, 2);
      let h = await openHarness({
        files: {
          ...baseFiles,
          [`deletion-intents/${variant.intent.txId}.json`]: original,
        },
        sessions: baseSessions,
        automations: baseAutomations,
        reservedAutomationIDs: [automationID],
        reservedSessionIDs: [String(record.sessionID)],
      });
      const listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.txId === variant.intent.txId), variant.label).toBe(true);
      expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${variant.intent.txId}.json`), "utf8"), variant.label).toBe(original);
      expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8"), variant.label).toBe(baseFiles["agents.json"]);
      expect(h.automations.has(automationID), variant.label).toBe(true);
      expect(h.createdAutomations, variant.label).toHaveLength(0);
      h = await restartFrom(h);
      expect(h.createdAutomations, variant.label).toHaveLength(0);
      expect(h.automations.has(automationID), variant.label).toBe(true);
      expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8"), variant.label).toBe(baseFiles["agents.json"]);
      await closeHarness(h);
    }
  });

  it("H60 keeps truly absent optional session fields absent across restarts", async () => {
    let h = await openHarness({
      sessions: [{ id: "session-optional", agent: "foreign-agent" }],
    });
    const optionalKeys = ["title", "location", "metadata", "permissions", "archived", "time", "model"];
    const initial = h.sessions.get("session-optional") as any;
    expect(initial).toBeTruthy();
    for (const key of optionalKeys) expect(Object.prototype.hasOwnProperty.call(initial, key), key).toBe(false);
    h = await restartFrom(h);
    const after = h.sessions.get("session-optional") as any;
    expect(after).toBeTruthy();
    for (const key of optionalKeys) expect(Object.prototype.hasOwnProperty.call(after, key), key).toBe(false);
    h = await restartFrom(h);
    const after2 = h.sessions.get("session-optional") as any;
    for (const key of optionalKeys) expect(Object.prototype.hasOwnProperty.call(after2, key), key).toBe(false);
  });

  it("K90 keeps a durable repair when routine save ownership and cleanup both fail, and restores a missing old session without leaking a session", async () => {
    // routine save combined ownership + cleanup failure
    {
      let h = await openHarness();
      const agent = await saveAgent(h, makeAgent({ name: "K90RoutineCombined" }));
      await h.rpc("ensureSession", { id: agent.id });
      const oldSession = String(((await h.rpc("get", { id: agent.id })) as unknown as AgentView).sessionID);
      const agentsBefore = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
      const ownersBefore = await fs.readFile(path.join(h.dataDir, "session-owners.json"), "utf8");
      h.sessions.delete(oldSession);
      const originalRemove = h.ctx.session.remove;
      let ownerFails = false;
      h.ctx.session.remove = async (arg: any) => {
        if (String(arg?.sessionID) !== oldSession) throw new Error("Session cleanup kaputt");
        return originalRemove(arg);
      };
      await withPatch(
        "rename",
        (original) => async (from, to) => {
          if (!ownerFails && String(to).endsWith("/session-owners.json")) {
            ownerFails = true;
            throw new Error("Owners kaputt");
          }
          return original(from, to);
        },
        async () => {
          await expect(
            saveExisting(h, agent.id, makeAgent({ name: "K90RoutineCombined", routine: makeRoutine(true) })),
          ).rejects.toThrow(/Reparaturfall/);
        },
      );
      h.ctx.session.remove = originalRemove;
      expect(ownerFails).toBe(true);
      expect(h.sessions.size).toBe(1);
      expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).toBe(agentsBefore);
      expect(await fs.readFile(path.join(h.dataDir, "session-owners.json"), "utf8")).toBe(ownersBefore);
      expect(h.automations.size).toBe(0);
      expect(Object.keys(await dataFiles(h)).filter((name) => name.startsWith("routine-journals/"))).toEqual([]);
      const repairs = JSON.parse(await fs.readFile(path.join(h.dataDir, "session-repairs.json"), "utf8"));
      expect(repairs.items).toHaveLength(1);
      const repairSession = String(repairs.items[0].sessionID);
      expect(h.sessions.has(repairSession)).toBe(true);
      const listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.kind === "session")).toBe(true);
      const ownersFileBeforeRestart = await fs.readFile(path.join(h.dataDir, "session-owners.json"), "utf8");
      for (let round = 0; round < 2; round++) {
        h = await restartFrom(h);
        const listedAgain = (await h.rpc("list")) as unknown as ListResult;
        expect(listedAgain.repairs?.some((repair) => repair.kind === "session")).toBe(true);
        expect(h.sessions.has(repairSession)).toBe(true);
        expect(h.automations.size).toBe(0);
        expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).toBe(agentsBefore);
        expect(await fs.readFile(path.join(h.dataDir, "session-owners.json"), "utf8")).toBe(ownersFileBeforeRestart);
        expect(JSON.parse(await fs.readFile(path.join(h.dataDir, "session-repairs.json"), "utf8")).items).toHaveLength(1);
        expect(Object.keys(await dataFiles(h)).filter((name) => name.startsWith("routine-journals/"))).toEqual([]);
      }
      await closeHarness(h);
    }

    // restore of an old routine on a missing session: ownership-write failure during restoration leaves no leaked session
    {
      const h1 = await openHarness();
      const agent = await saveAgent(h1, makeAgent({ name: "K90Restore", routine: makeRoutine(true) }));
      const sessionID = String(agent.sessionID);
      const automationID = String(agent.routine?.automationId);
      const automations = automationsOf(h1);
      const files = await dataFiles(h1);
      const sessions = sessionsOf(h1);
      const h2 = await restartFrom(h1, {
        files,
        sessions: sessions.filter((session) => session.id !== sessionID),
        automations,
        reservedSessionIDs: [sessionID],
        reservedAutomationIDs: [automationID],
      });
      const originalCreate = h2.ctx.experimental.automation.create;
      let automationCreateFailed = false;
      h2.ctx.experimental.automation.create = async (payload: any) => {
        if (!automationCreateFailed) {
          automationCreateFailed = true;
          throw Object.assign(new Error("Neue Automation kaputt"), { status: 400 });
        }
        return originalCreate(payload);
      };
      let ownerWriteCount = 0;
      let injectionTriggered = false;
      await withPatch(
        "rename",
        (original) => async (from, to) => {
          if (String(to).endsWith("/session-owners.json")) {
            ownerWriteCount += 1;
            // #1: new chat session owner, #2: release after confirmed cleanup, #3: restored session owner.
            if (ownerWriteCount === 3) {
              injectionTriggered = true;
              throw new Error("Restore-Owners kaputt");
            }
          }
          return original(from, to);
        },
        async () => {
          await expect(h2.rpc("newChat", { id: agent.id })).rejects.toThrow(/Bisherige Routine|Eigentumsnachweis/);
        },
      );
      expect(automationCreateFailed).toBe(true);
      expect(ownerWriteCount).toBeGreaterThanOrEqual(3);
      expect(injectionTriggered).toBe(true);
      expect(h2.sessions.size).toBe(0);
      expect(h2.automations.size).toBe(0);
      expect(Object.keys(await dataFiles(h2)).filter((name) => name.startsWith("routine-journals/"))).toEqual([]);
      const after = (await h2.rpc("get", { id: agent.id })) as unknown as AgentView;
      expect(after.routine?.enabled).toBe(false);
      expect(after.routine?.automationId ?? null).toBeNull();
      const h3 = await restartFrom(h2);
      expect(h3.sessions.size).toBe(0);
      expect(h3.automations.size).toBe(0);
      expect(((await h3.rpc("list")) as unknown as ListResult).repairs ?? []).toEqual([]);
      await closeHarness(h3);
    }
  });
});
