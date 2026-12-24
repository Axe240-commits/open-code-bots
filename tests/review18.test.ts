import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { AgentInput, AgentView, ListResult, TeamView } from "../src/types.js";
import { createHarness, type Harness } from "./harness.js";
import { keepSingleRoutine } from "./single-routine.js";

// The code for the single routine from before the list; see src/single-routine.ts.
keepSingleRoutine([
  "K96 never adopts or deletes a pre-existing matching automation, and keeps only genuinely new resources",
  "W123 keeps conflicting ownership entries through independent session writes and restarts",
  "W127 matches the installed automation contract for code args and prompt target unions",
  "W128 accepts an already persisted replacement state without agentSnapshot after a crash before journal cleanup",
]);

const activeHarnesses = new Set<Harness>();
const reservedByHarness = new WeakMap<Harness, { sessions: string[]; automations: string[] }>();
const settle = () => new Promise((resolve) => setTimeout(resolve, 40));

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
    directory: options.directory,
    reservedSessionIDs,
    reservedAutomationIDs,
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

describe("review18 K94-K97 critical fixes", () => {
  it("K94 persists a regular lead switch while preserving independent open lead journals and raw cache updates", async () => {
    // Base team T with existing chat; restart once so the team is loaded from disk.
    let h1 = await openHarness();
    const a = await saveAgent(h1, makeAgent({ name: "LeadA" }));
    const b = await saveAgent(h1, makeAgent({ name: "LeadB" }));
    const c = await saveAgent(h1, makeAgent({ name: "LeadC" }));
    const d = await saveAgent(h1, makeAgent({ name: "LeadD" }));
    const savedT = (await h1.rpc("saveTeam", {
      input: { name: "Team T", memberIDs: [a.id, b.id], leadID: a.id, description: "Erste Änderung" },
    })) as unknown as TeamView;
    const teamSid = ((await h1.rpc("teamSession", { id: savedT.id })) as { sessionID: string }).sessionID;
    const baseFiles = await dataFiles(h1);
    const baseSessions = sessionsOf(h1);
    const baseAutomations = automationsOf(h1);
    const baseOwners = baseFiles["session-owners.json"];
    await closeHarness(h1);

    // Independent team U with a raw missing/null lead and an open lead journal.
    const teamU = teamRecord("team-u-k94", "Team U", [c.id, d.id], null, "session-u-k94");
    const teamUWithoutLead: any = { ...teamU };
    delete teamUWithoutLead.leadID;
    const journal = {
      version: 1,
      items: [
        {
          txId: "teamlead-u-k94",
          teamId: teamU.id,
          sessionID: teamU.sessionID,
          fromLeadId: c.id,
          toLeadId: d.id,
          oldMemberIDs: [c.id, d.id],
          newMemberIDs: [c.id, d.id],
          createdAt: 1,
          state: "planned",
        },
      ],
    };
    const filesWithU = { ...baseFiles };
    const teamsPayload = JSON.parse(filesWithU["teams.json"]);
    teamsPayload.teams.push(teamUWithoutLead);
    filesWithU["teams.json"] = JSON.stringify(teamsPayload, null, 2);
    filesWithU["team-lead-journals.json"] = JSON.stringify(journal, null, 2);
    if (baseOwners) filesWithU["session-owners.json"] = baseOwners;
    const sessionsWithU = [
      ...baseSessions,
      {
        id: "session-u-k94",
        agent: d.id,
        title: "Team U individuell",
        metadata: { agentSidebarTeamId: teamU.id },
        location: { directory: "/tmp/work" },
      },
    ];
    let h = await openHarness({
      files: filesWithU,
      sessions: sessionsWithU,
      automations: baseAutomations,
      reservedSessionIDs: [teamSid, "session-u-k94"],
    });
    const newDirectory = path.join(h.workdir, "k94-neu");
    await fs.mkdir(newDirectory, { recursive: true });
    let listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.repairs?.some((repair) => repair.kind === "team" && repair.txId === "teamlead-u-k94")).toBe(true);
    expect(h.sessions.get(teamSid)?.agent).toBe(a.id);
    const updated = (await h.rpc("saveTeam", {
      id: savedT.id,
      input: {
        name: "Team T neu",
        emoji: "🚀",
        color: "#123456",
        description: "Nachher",
        goal: "Neues Ziel",
        memberIDs: [b.id],
        leadID: b.id,
        directory: newDirectory,
      },
    })) as unknown as TeamView;
    expect(updated.leadID).toBe(b.id);
    expect(updated.memberIDs).toEqual([b.id]);
    const diskTeams = JSON.parse(await fs.readFile(path.join(h.dataDir, "teams.json"), "utf8"));
    const diskT = diskTeams.teams.find((team: any) => team.id === savedT.id);
    expect(diskT.name).toBe("Team T neu");
    expect(diskT.emoji).toBe("🚀");
    expect(diskT.color).toBe("#123456");
    expect(diskT.description).toBe("Nachher");
    expect(diskT.goal).toBe("Neues Ziel");
    expect(diskT.memberIDs).toEqual([b.id]);
    expect(diskT.leadID).toBe(b.id);
    expect(diskT.directory).toBe(newDirectory);
    const diskU = diskTeams.teams.find((team: any) => team.id === teamU.id);
    expect(diskU.memberIDs).toEqual([c.id, d.id]);
    expect(Object.prototype.hasOwnProperty.call(diskU, "leadID")).toBe(false);
    const journalOnDisk = JSON.parse(await fs.readFile(path.join(h.dataDir, "team-lead-journals.json"), "utf8"));
    expect(journalOnDisk.items).toHaveLength(1);
    expect(journalOnDisk.items[0].txId).toBe("teamlead-u-k94");
    expect(h.sessions.get(teamSid)?.agent).toBe(b.id);
    expect(h.sessions.get(teamSid)?.title).toContain("Team T neu");
    expect(h.sessions.get(teamSid)?.location?.directory).toBe(newDirectory);
    expect(h.sessions.get("session-u-k94")?.agent).toBe(d.id);
    expect(h.sessions.get("session-u-k94")?.title).toBe("Team U individuell");
    for (let round = 0; round < 2; round++) {
      h = await restartFrom(h);
      listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.kind === "team" && repair.txId === "teamlead-u-k94")).toBe(true);
      expect(h.sessions.get(teamSid)?.agent).toBe(b.id);
      expect(h.sessions.get("session-u-k94")?.agent).toBe(d.id);
      const teamsAgain = JSON.parse(await fs.readFile(path.join(h.dataDir, "teams.json"), "utf8"));
      const tAgain = teamsAgain.teams.find((team: any) => team.id === savedT.id);
      const uAgain = teamsAgain.teams.find((team: any) => team.id === teamU.id);
      expect(tAgain.name).toBe("Team T neu");
      expect(tAgain.description).toBe("Nachher");
      expect(tAgain.memberIDs).toEqual([b.id]);
      expect(tAgain.leadID).toBe(b.id);
      expect(tAgain.directory).toBe(newDirectory);
      expect(h.sessions.get(teamSid)?.location?.directory).toBe(newDirectory);
      expect(uAgain.memberIDs).toEqual([c.id, d.id]);
      expect(Object.prototype.hasOwnProperty.call(uAgain, "leadID")).toBe(false);
    }
    await closeHarness(h);

    // Stored raw cache must be updated after a successful persist even while the own journal stays open.
    let h2 = await openHarness({
      files: { ...filesWithU, "teams.json": JSON.stringify({ version: 1, teams: [teamUWithoutLead, JSON.parse(baseFiles["teams.json"]).teams[0]] }, null, 2) },
      sessions: sessionsWithU,
      automations: baseAutomations,
      reservedSessionIDs: [teamSid, "session-u-k94"],
    });
    let blockedClear = false;
    await withPatch(
      "rename",
      (original) => async (from, to) => {
        if (!blockedClear && String(to).endsWith("/team-lead-journals.json")) {
          const text = await fs.readFile(String(from), "utf8").catch(() => "");
          try {
            const parsed = JSON.parse(text);
            if (
              Array.isArray(parsed.items) &&
              parsed.items.some((item: any) => item.teamId === "team-u-k94") &&
              !parsed.items.some((item: any) => item.teamId === savedT.id)
            ) {
              blockedClear = true;
              throw new Error("Journal-Abschluss kaputt");
            }
          } catch (error) {
            if (error instanceof Error && error.message === "Journal-Abschluss kaputt") throw error;
          }
        }
        return original(from, to);
      },
      async () => {
        await h2.rpc("saveTeam", {
          id: savedT.id,
          input: { name: "Team T dritte", memberIDs: [a.id, b.id], leadID: b.id, description: "Dritte" },
        });
      },
    );
    expect(blockedClear).toBe(true);
    const teamsAfterOwn = JSON.parse(await fs.readFile(path.join(h2.dataDir, "teams.json"), "utf8"));
    const ownAfter = teamsAfterOwn.teams.find((team: any) => team.id === savedT.id);
    expect(ownAfter.leadID).toBe(b.id);
    expect(ownAfter.description).toBe("Dritte");
    const journalStill = JSON.parse(await fs.readFile(path.join(h2.dataDir, "team-lead-journals.json"), "utf8"));
    expect(journalStill.items.length).toBeGreaterThanOrEqual(1);
    // Saving an independent team must not resurrect the pre-save representation of T.
    await h2.rpc("saveTeam", {
      input: { name: "Unabhängig V", memberIDs: [c.id, d.id], leadID: c.id },
    });
    const teamsAfterIndependent = JSON.parse(await fs.readFile(path.join(h2.dataDir, "teams.json"), "utf8"));
    const ownFinal = teamsAfterIndependent.teams.find((team: any) => team.id === savedT.id);
    expect(ownFinal.leadID).toBe(b.id);
    expect(ownFinal.description).toBe("Dritte");
    expect(ownFinal.memberIDs).toEqual([a.id, b.id]);
    expect(h2.sessions.get(teamSid)?.agent).toBe(b.id);
  });

  it("K95 ignores foreign valid create IDs, uses the marker-verified session, and never deletes foreign chats", async () => {
    // foreign valid string ID for an agent session, with and without an existing ownership proof
    for (const withProof of [true, false]) {
      const base = await openHarness();
      const foreign = await saveAgent(base, makeAgent({ name: "K95Foreign" }));
      await base.rpc("ensureSession", { id: foreign.id });
      const foreignSid = String(((await base.rpc("get", { id: foreign.id })) as unknown as AgentView).sessionID);
      const target = await saveAgent(base, makeAgent({ name: "K95Target" }));
      const baseFiles = await dataFiles(base);
      const baseSessions = sessionsOf(base);
      const baseAutomations = automationsOf(base);
      await closeHarness(base);
      const files = { ...baseFiles };
      if (!withProof) {
        const owners = JSON.parse(files["session-owners.json"]);
        owners.entries = owners.entries.filter((entry: any) => entry.sessionID !== foreignSid);
        files["session-owners.json"] = JSON.stringify(owners, null, 2);
      }
      let h = await openHarness({
        files,
        sessions: baseSessions,
        automations: baseAutomations,
        reservedSessionIDs: [foreignSid],
      });
      const originalCreate = h.ctx.session.create;
      let returnedForeign = false;
      h.ctx.session.create = async (input: any) => {
        await originalCreate(input);
        returnedForeign = true;
        return { data: { id: foreignSid } } as any;
      };
      const created = (await h.rpc("newChat", { id: target.id })) as { sessionID: string };
      expect(returnedForeign).toBe(true);
      expect(created.sessionID).not.toBe(foreignSid);
      expect(h.sessions.has(foreignSid)).toBe(true);
      expect(h.sessions.get(foreignSid)?.agent).toBe(foreign.id);
      expect(h.sessions.get(foreignSid)?.title).not.toBe("");
      expect(h.sessions.get(created.sessionID)?.agent).toBe(target.id);
      expect(((await h.rpc("get", { id: target.id })) as unknown as AgentView).sessionID).toBe(created.sessionID);
      expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).not.toContain('"sessionID": null');
      const owners = JSON.parse(await fs.readFile(path.join(h.dataDir, "session-owners.json"), "utf8"));
      expect(owners.entries.some((entry: any) => entry.sessionID === created.sessionID && entry.agentId === target.id)).toBe(true);
      if (!withProof) {
        expect(owners.entries.some((entry: any) => entry.sessionID === foreignSid)).toBe(false);
      }
      await closeHarness(h);
    }

    // team create returns a foreign regular agent session as valid string ID
    {
      const h = await openHarness();
      const lead = await saveAgent(h, makeAgent({ name: "K95Lead" }));
      await h.rpc("ensureSession", { id: lead.id });
      const foreignSid = String(((await h.rpc("get", { id: lead.id })) as unknown as AgentView).sessionID);
      const foreignBefore = cloneHost(h.sessions.get(foreignSid));
      h.instructions.set(`${foreignSid}:agents-sidebar-team`, "Fremde Anweisung bleibt");
      const team = (await h.rpc("saveTeam", {
        input: { name: "K95Team", memberIDs: [lead.id], leadID: lead.id },
      })) as unknown as TeamView;
      const originalCreate = h.ctx.session.create;
      let returnedForeign = false;
      h.ctx.session.create = async (input: any) => {
        await originalCreate(input);
        returnedForeign = true;
        return { data: { id: foreignSid } } as any;
      };
      const teamSid = ((await h.rpc("teamSession", { id: team.id })) as { sessionID: string }).sessionID;
      expect(returnedForeign).toBe(true);
      expect(teamSid).not.toBe(foreignSid);
      expect(h.sessions.has(foreignSid)).toBe(true);
      expect(h.sessions.get(foreignSid)?.agent).toBe(foreignBefore?.agent);
      expect(h.sessions.get(foreignSid)?.title).toBe(foreignBefore?.title);
      expect(h.sessions.get(foreignSid)?.permissions).toEqual(foreignBefore?.permissions);
      expect(h.instructions.get(`${foreignSid}:agents-sidebar-team`)).toBe("Fremde Anweisung bleibt");
      expect(h.sessions.get(teamSid)?.metadata?.agentSidebarTeamId).toBe(team.id);
      expect(h.sessions.get(teamSid)?.agent).toBe(lead.id);
      await closeHarness(h);
    }

    // wrong valid ID combined with an ownership conflict on the actually created session
    {
      const base = await openHarness();
      const foreign = await saveAgent(base, makeAgent({ name: "K95ConflictForeign" }));
      await base.rpc("ensureSession", { id: foreign.id });
      const foreignSid = String(((await base.rpc("get", { id: foreign.id })) as unknown as AgentView).sessionID);
      const agent = await saveAgent(base, makeAgent({ name: "K95Conflict" }));
      const baseFiles = await dataFiles(base);
      const baseSessions = sessionsOf(base);
      const baseAutomations = automationsOf(base);
      await closeHarness(base);
      const files = { ...baseFiles };
      const owners = JSON.parse(files["session-owners.json"]);
      owners.entries.push({ sessionID: "session-2", agentId: "other-owner-k95" });
      files["session-owners.json"] = JSON.stringify(owners, null, 2);
      const h = await openHarness({
        files,
        sessions: baseSessions,
        automations: baseAutomations,
        reservedSessionIDs: [foreignSid],
      });
      const originalCreate = h.ctx.session.create;
      h.ctx.session.create = async (input: any) => {
        await originalCreate(input);
        return { data: { id: foreignSid } } as any;
      };
      await expect(h.rpc("newChat", { id: agent.id })).rejects.toThrow(/Eigentumsnachweis|widerspricht/);
      expect(h.sessions.has(foreignSid)).toBe(true);
      expect(h.sessions.get(foreignSid)?.agent).toBe(foreign.id);
      expect(h.sessions.has("session-2")).toBe(true);
      expect(h.removedSessions).toEqual([]);
      const listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.kind === "session")).toBe(true);
      const agentsDisk = JSON.parse(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8"));
      expect(agentsDisk.agents.find((item: any) => item.id === agent.id).sessionID).toBeNull();
      const repairs = JSON.parse(await fs.readFile(path.join(h.dataDir, "session-repairs.json"), "utf8"));
      expect(repairs.items.some((item: any) => item.sessionID === "session-2")).toBe(true);
    }
  });

  it("K96 never adopts or deletes a pre-existing matching automation, and keeps only genuinely new resources", async () => {
    const makeBase = async (status = "active") => {
      const dir = await fs.mkdtemp(path.join(process.env.TMPDIR ?? "/tmp", "open-code-bots-k96-"));
      const h = await openHarness({ directory: dir });
      const agent = await saveAgent(h, makeAgent({ name: "K96" }));
      await h.rpc("ensureSession", { id: agent.id });
      const sid = String(((await h.rpc("get", { id: agent.id })) as unknown as AgentView).sessionID);
      const files = await dataFiles(h);
      const sessions = sessionsOf(h);
      await closeHarness(h);
      const existing = snapshotAutomation({
        id: "aut-existing-k96",
        name: "Agent-Routine: K96",
        status,
        trigger: { type: "cron", cron: "0 9 * * *" },
        action: { type: "prompt", prompt: "Rout", to: { session: sid } },
      });
      return { agent, sid, files, sessions, existing, dir };
    };

    // create fails before actually creating; the pre-existing matching automation stays untouched
    {
      const base = await makeBase();
      const h = await openHarness({
        directory: base.dir,
        files: base.files,
        sessions: base.sessions,
        automations: [base.existing],
        reservedAutomationIDs: [base.existing.id],
        reservedSessionIDs: [base.sid],
      });
      h.ctx.experimental.automation.create = async () => {
        throw new Error("Create kaputt");
      };
      const before = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
      await expect(
        saveExisting(h, base.agent.id, makeAgent({ name: "K96", directory: base.dir, routine: makeRoutine(true, "0 9 * * *", "Rout") })),
      ).rejects.toThrow(/Create kaputt|Routine konnte/);
      expect(h.automations.has(base.existing.id)).toBe(true);
      expect(h.automations.get(base.existing.id)?.action?.prompt).toBe("Rout");
      expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).toBe(before);
      expect(h.createdAutomations).toHaveLength(0);
      await closeHarness(h);
    }

    // malformed create response without actual creation: old automation preserved, no invalid ID stored
    {
      const base = await makeBase();
      const h = await openHarness({
        directory: base.dir,
        files: base.files,
        sessions: base.sessions,
        automations: [base.existing],
        reservedAutomationIDs: [base.existing.id],
        reservedSessionIDs: [base.sid],
      });
      h.ctx.experimental.automation.create = async () => ({ data: { id: "fake-new-id" } }) as any;
      const before = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
      await expect(
        saveExisting(h, base.agent.id, makeAgent({ name: "K96", directory: base.dir, routine: makeRoutine(true, "0 9 * * *", "Rout") })),
      ).rejects.toThrow(/Routine konnte|unbestätigt|Create-ID/);
      expect(h.automations.has(base.existing.id)).toBe(true);
      expect(h.automations.has("fake-new-id")).toBe(false);
      expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).toBe(before);
      await closeHarness(h);
    }

    // pre-existing X plus genuinely created Y: Y is adopted and X stays untouched
    {
      const base = await makeBase();
      const h = await openHarness({
        directory: base.dir,
        files: base.files,
        sessions: base.sessions,
        automations: [base.existing],
        reservedAutomationIDs: [base.existing.id],
        reservedSessionIDs: [base.sid],
      });
      const saved = await saveExisting(
        h,
        base.agent.id,
        makeAgent({ name: "K96", directory: base.dir, routine: makeRoutine(true, "0 9 * * *", "Rout") }),
      );
      expect(saved.routine?.automationId).toBeTruthy();
      expect(saved.routine?.automationId).not.toBe(base.existing.id);
      expect(h.automations.has(base.existing.id)).toBe(true);
      expect(h.automations.has(String(saved.routine?.automationId))).toBe(true);
      expect(h.automations.size).toBe(2);
      await closeHarness(h);
    }

    // downstream journal failure deletes only the genuinely new automation Y and keeps X
    {
      const base = await makeBase();
      const h = await openHarness({
        directory: base.dir,
        files: base.files,
        sessions: base.sessions,
        automations: [base.existing],
        reservedAutomationIDs: [base.existing.id],
        reservedSessionIDs: [base.sid],
      });
      const before = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
      let failed = false;
      await withPatch(
        "rename",
        (original) => async (from, to) => {
          if (!failed && String(to).includes("/routine-journals/") && String(to).endsWith(".json")) {
            const text = await fs.readFile(String(from), "utf8").catch(() => "");
            try {
              const parsed = JSON.parse(text);
              if (parsed && typeof parsed.newAutomationId === "string" && parsed.newAutomationId) {
                failed = true;
                throw new Error("Journal nach Anlage kaputt");
              }
            } catch (error) {
              if (error instanceof Error && error.message === "Journal nach Anlage kaputt") throw error;
            }
          }
          return original(from, to);
        },
        async () => {
          await expect(
            saveExisting(h, base.agent.id, makeAgent({ name: "K96", directory: base.dir, routine: makeRoutine(true, "0 9 * * *", "Rout") })),
          ).rejects.toThrow(/Routine konnte/);
        },
      );
      expect(failed).toBe(true);
      expect(h.automations.has(base.existing.id)).toBe(true);
      expect(h.automations.size).toBe(1);
      expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).toBe(before);
      await closeHarness(h);
    }

    // post-create list failure with malformed response leaves an open journal; X stays untouched
    {
      const base = await makeBase();
      const h = await openHarness({
        directory: base.dir,
        files: base.files,
        sessions: base.sessions,
        automations: [base.existing],
        reservedAutomationIDs: [base.existing.id],
        reservedSessionIDs: [base.sid],
      });
      const originalCreate = h.ctx.experimental.automation.create;
      const originalList = h.ctx.experimental.automation.list;
      let afterCreate = false;
      h.ctx.experimental.automation.create = async (input: any) => {
        await originalCreate(input);
        afterCreate = true;
        return { data: { id: 123 } } as any;
      };
      h.ctx.experimental.automation.list = async (arg: any) => {
        if (afterCreate) throw new Error("Liste nach Anlage kaputt");
        return originalList(arg);
      };
      await expect(
        saveExisting(h, base.agent.id, makeAgent({ name: "K96", directory: base.dir, routine: makeRoutine(true, "0 9 * * *", "Rout") })),
      ).rejects.toThrow(/unbestätigt|Reparaturfall/);
      expect(h.automations.has(base.existing.id)).toBe(true);
      const files = await dataFiles(h);
      const journals = Object.keys(files).filter((name) => name.startsWith("routine-journals/") && name.endsWith(".json"));
      expect(journals).toHaveLength(1);
      const parsedJournal = JSON.parse(files[journals[0]]);
      expect(parsedJournal.baselineAutomationIDs).toContain(base.existing.id);
      expect(Object.values(files).some((content) => content.includes('"newAutomationId": 123'))).toBe(false);
      const h2 = await restartFrom(h, { files, directory: base.dir });
      expect(h2.automations.has(base.existing.id)).toBe(true);
      const recoveredView = (await h2.rpc("get", { id: base.agent.id })) as unknown as AgentView;
      expect(recoveredView.routine).toBeNull();
      expect(h2.createdAutomations).toHaveLength(0);
      expect(h2.automations.has(base.existing.id)).toBe(true);
      expect(h2.automations.get(base.existing.id)?.action?.prompt).toBe("Rout");
      expect(h2.automations.size).toBe(2);
      const h2Files = await dataFiles(h2);
      const h2JournalEntries = Object.keys(h2Files).filter((name) => name.startsWith("routine-journals/"));
      expect(h2JournalEntries).toHaveLength(1);
      const h2Journal = JSON.parse(h2Files[h2JournalEntries[0]]);
      expect(h2Journal.baselineAutomationIDs).toContain(base.existing.id);
      expect(h2Journal.automationCreateMarker).toBeTruthy();
      expect(JSON.parse(h2Files["agents.json"]).agents.find((item: any) => item.id === base.agent.id).routine).toBeNull();
      expect(((await h2.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.kind === "routine")).toBe(true);
      await closeHarness(h2);
    }
  });

  it("K97 blocks explicit confirmed deletion steps when ownership proof is conflicting", async () => {
    const sessionID = "session-k97";
    const automationID = "aut-k97";
    const routine = routineConfig({
      automationId: automationID,
      automationName: "Agent-Routine: Gone",
      prompt: "Rout",
    });
    const snapshot = { sessionID, sessionDirectory: "/tmp/work", previousSessions: [] };
    const txId = "tx-k97";
    const intent = (overrides: Record<string, any> = {}) => ({
      version: 2,
      txId,
      kind: "agent",
      id: "lead-k97",
      createdAt: 1,
      phase: "preparing",
      entries: [],
      deletedSessions: [sessionID],
      missingTeamSessions: [],
      sessionSteps: [{ sessionID, ownerKind: "agent", state: "confirmed" }],
      handoffSteps: [],
      sessionUpdates: [],
      automationDeletes: [{ automationId: automationID, state: "planned" }],
      replacement: null,
      replacementAutomationId: null,
      replacementSnapshot: null,
      teamSnapshots: [],
      agentSnapshot: storedAgent("lead-k97", "Lead K97", { routine, ...snapshot }),
      oldAutomationSnapshot: { routine, snapshot },
      ...overrides,
    });
    const live = snapshotAutomation({
      id: automationID,
      name: "Agent-Routine: Gone",
      action: { type: "prompt", prompt: "Rout", to: { session: sessionID } },
    });
    const variants: Array<{ label: string; files: Record<string, string>; expectOpen: boolean }> = [
      {
        label: "positive legacy control without register or competing refs",
        files: { "agents.json": JSON.stringify({ version: 1, agents: [] }) },
        expectOpen: false,
      },
      {
        label: "conflict register AB",
        files: {
          "agents.json": JSON.stringify({ version: 1, agents: [] }),
          "session-owners.json": JSON.stringify(
            {
              version: 1,
              entries: [
                { sessionID, agentId: "lead-k97" },
                { sessionID, agentId: "other-k97" },
              ],
            },
            null,
            2,
          ),
        },
        expectOpen: true,
      },
      {
        label: "conflict register BA",
        files: {
          "agents.json": JSON.stringify({ version: 1, agents: [] }),
          "session-owners.json": JSON.stringify(
            {
              version: 1,
              entries: [
                { sessionID, agentId: "other-k97" },
                { sessionID, agentId: "lead-k97" },
              ],
            },
            null,
            2,
          ),
        },
        expectOpen: true,
      },
      {
        label: "competing current agent session",
        files: {
          "agents.json": JSON.stringify({
            version: 1,
            agents: [storedAgent("other-k97", "Other", { sessionID })],
          }),
        },
        expectOpen: true,
      },
      {
        label: "competing previous agent session",
        files: {
          "agents.json": JSON.stringify({
            version: 1,
            agents: [storedAgent("other-k97", "Other", { previousSessions: [sessionID] })],
          }),
        },
        expectOpen: true,
      },
      {
        label: "competing team session",
        files: {
          "agents.json": JSON.stringify({ version: 1, agents: [] }),
          "teams.json": JSON.stringify({
            version: 1,
            teams: [
              teamRecord("other-team-k97", "OtherTeam", [], null, sessionID, {
                leadID: null,
              }),
            ],
          }),
        },
        expectOpen: true,
      },
    ];
    for (const variant of variants) {
      const original = JSON.stringify(intent(), null, 2);
      let h = await openHarness({
        files: {
          ...variant.files,
          [`deletion-intents/${txId}.json`]: original,
        },
        automations: [live],
        reservedAutomationIDs: [automationID],
        reservedSessionIDs: [sessionID],
      });
      const listed = (await h.rpc("list")) as unknown as ListResult;
      if (variant.expectOpen) {
        expect(listed.repairs?.some((repair) => repair.txId === txId), variant.label).toBe(true);
        expect(h.automations.has(automationID), variant.label).toBe(true);
        expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${txId}.json`), "utf8"), variant.label).toBe(original);
        for (let round = 0; round < 2; round++) {
          h = await restartFrom(h);
          expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.txId === txId), variant.label).toBe(true);
          expect(h.automations.has(automationID), variant.label).toBe(true);
          expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${txId}.json`), "utf8"), variant.label).toBe(original);
        }
      } else {
        expect(listed.repairs?.some((repair) => repair.txId === txId), variant.label).toBe(false);
        expect(h.automations.has(automationID), variant.label).toBe(false);
        expect(await fs.readdir(path.join(h.dataDir, "deletion-intents")).catch(() => []), variant.label).toEqual([]);
      }
      await closeHarness(h);
    }
  });
});

describe("review18 W123-W128 warnings", () => {
  it("W123 keeps conflicting ownership entries through independent session writes and restarts", async () => {
    const base = await openHarness();
    const conflicted = await saveAgent(base, makeAgent({ name: "W123Conflict", routine: makeRoutine(true) }));
    const independent = await saveAgent(base, makeAgent({ name: "W123Independent" }));
    const sessionID = String(conflicted.sessionID);
    const automationID = String(conflicted.routine?.automationId);
    const baseFiles = await dataFiles(base);
    const sessions = sessionsOf(base).filter((session) => session.id !== sessionID);
    const automations = automationsOf(base);
    await closeHarness(base);
    const entries = [
      { sessionID, agentId: conflicted.id },
      { sessionID, agentId: "other-w123" },
    ];
    const files = {
      ...baseFiles,
      "session-owners.json": JSON.stringify({ version: 1, entries }, null, 2),
    };
    let h = await openHarness({
      files,
      sessions,
      automations,
      reservedSessionIDs: [sessionID],
      reservedAutomationIDs: [automationID],
    });
    const created = (await h.rpc("newChat", { id: independent.id })) as { sessionID: string };
    expect(created.sessionID).toBeTruthy();
    const ownersAfter = JSON.parse(await fs.readFile(path.join(h.dataDir, "session-owners.json"), "utf8"));
    const conflictedEntries = ownersAfter.entries.filter((entry: any) => entry.sessionID === sessionID);
    expect(conflictedEntries).toEqual(entries);
    expect(ownersAfter.entries.some((entry: any) => entry.sessionID === created.sessionID && entry.agentId === independent.id)).toBe(true);
    for (let round = 0; round < 2; round++) {
      h = await restartFrom(h);
      const listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.kind === "session" && /widersprüch/i.test(repair.label))).toBe(true);
      const diskOwners = JSON.parse(await fs.readFile(path.join(h.dataDir, "session-owners.json"), "utf8"));
      expect(diskOwners.entries.filter((entry: any) => entry.sessionID === sessionID)).toEqual(entries);
      await expect(h.rpc("remove", { id: conflicted.id })).rejects.toThrow(/Pausenzustand|bestätigt/);
      expect(h.automations.has(automationID)).toBe(true);
    }
  });

  it("W124 compensates new host sessions when agents.json or teams.json persistence fails, with durable repair on cleanup failure", async () => {
    // ensureSession: agents.json persistence fails, cleanup succeeds
    {
      const h = await openHarness();
      const agent = await saveAgent(h, makeAgent({ name: "W124Agent" }));
      await h.rpc("ensureSession", { id: agent.id });
      const oldSid = String(((await h.rpc("get", { id: agent.id })) as unknown as AgentView).sessionID);
      h.sessions.delete(oldSid);
      const agentsBefore = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
      const ownersBefore = await fs.readFile(path.join(h.dataDir, "session-owners.json"), "utf8");
      let failed = false;
      await withPatch(
        "rename",
        (original) => async (from, to) => {
          if (!failed && String(to).endsWith("/agents.json")) {
            failed = true;
            throw new Error("agents.json kaputt");
          }
          return original(from, to);
        },
        async () => {
          await expect(h.rpc("ensureSession", { id: agent.id })).rejects.toThrow(/Agentendaten|Session entfernt/);
        },
      );
      expect(failed).toBe(true);
      expect(h.sessions.size).toBe(0);
      expect(h.createdSessions).toHaveLength(2);
      expect(h.removedSessions).toContain(h.createdSessions[1]);
      expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).toBe(agentsBefore);
      expect(await fs.readFile(path.join(h.dataDir, "session-owners.json"), "utf8")).toBe(ownersBefore);
      expect(((await h.rpc("get", { id: agent.id })) as unknown as AgentView).sessionID).toBe(oldSid);
      expect(((await h.rpc("list")) as unknown as ListResult).repairs ?? []).toEqual([]);
      await closeHarness(h);
    }

    // ensureSession: agents.json persistence and cleanup both fail -> durable repair
    {
      const h = await openHarness();
      const agent = await saveAgent(h, makeAgent({ name: "W124AgentCombined" }));
      await h.rpc("ensureSession", { id: agent.id });
      const oldSid = String(((await h.rpc("get", { id: agent.id })) as unknown as AgentView).sessionID);
      h.sessions.delete(oldSid);
      const agentsBefore = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
      const originalRemove = h.ctx.session.remove;
      let newSid = "";
      h.ctx.session.remove = async (arg: any) => {
        if (String(arg?.sessionID) !== oldSid) {
          newSid = String(arg?.sessionID);
          throw new Error("Session cleanup kaputt");
        }
        return originalRemove(arg);
      };
      let failed = false;
      await withPatch(
        "rename",
        (original) => async (from, to) => {
          if (!failed && String(to).endsWith("/agents.json")) {
            failed = true;
            throw new Error("agents.json kaputt kombiniert");
          }
          return original(from, to);
        },
        async () => {
          await expect(h.rpc("ensureSession", { id: agent.id })).rejects.toThrow(/Reparaturfall/);
        },
      );
      h.ctx.session.remove = originalRemove;
      expect(failed).toBe(true);
      expect(newSid).toBeTruthy();
      expect(h.sessions.has(newSid)).toBe(true);
      const repairs = JSON.parse(await fs.readFile(path.join(h.dataDir, "session-repairs.json"), "utf8"));
      expect(repairs.items).toHaveLength(1);
      expect(repairs.items[0].sessionID).toBe(newSid);
      expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).toBe(agentsBefore);
      let listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.kind === "session")).toBe(true);
      let h2 = await restartFrom(h);
      for (let round = 0; round < 2; round++) {
        listed = (await h2.rpc("list")) as unknown as ListResult;
        expect(listed.repairs?.some((repair) => repair.kind === "session")).toBe(true);
        expect(h2.sessions.has(newSid)).toBe(true);
        expect(await fs.readFile(path.join(h2.dataDir, "agents.json"), "utf8")).toBe(agentsBefore);
        if (round === 0) h2 = await restartFrom(h2);
      }
    }

    // ensureTeamSession: teams.json persistence fails, cleanup succeeds; original missing session ID is restored
    {
      const h = await openHarness();
      const lead = await saveAgent(h, makeAgent({ name: "W124Lead" }));
      const team = (await h.rpc("saveTeam", {
        input: { name: "W124Team", memberIDs: [lead.id], leadID: lead.id },
      })) as unknown as TeamView;
      const sid = ((await h.rpc("teamSession", { id: team.id })) as { sessionID: string }).sessionID;
      h.sessions.delete(sid);
      const teamsBefore = await fs.readFile(path.join(h.dataDir, "teams.json"), "utf8");
      let failed = false;
      await withPatch(
        "rename",
        (original) => async (from, to) => {
          if (!failed && String(to).endsWith("/teams.json")) {
            failed = true;
            throw new Error("teams.json kaputt");
          }
          return original(from, to);
        },
        async () => {
          await expect(h.rpc("teamSession", { id: team.id })).rejects.toThrow(/Team konnte nach neuer Session nicht gespeichert|Team-Session/);
        },
      );
      expect(failed).toBe(true);
      expect(h.sessions.size).toBe(0);
      expect(await fs.readFile(path.join(h.dataDir, "teams.json"), "utf8")).toBe(teamsBefore);
      const listed = (await h.rpc("list")) as unknown as ListResult;
      const teamView = listed.teams.find((item) => item.id === team.id);
      expect(teamView?.sessionID).toBe(sid);
      expect(listed.repairs ?? []).toEqual([]);
      await closeHarness(h);
    }

    // ensureTeamSession: teams.json persistence and cleanup both fail -> durable repair, team fields restored
    {
      const h = await openHarness();
      const lead = await saveAgent(h, makeAgent({ name: "W124LeadCombined" }));
      const team = (await h.rpc("saveTeam", {
        input: { name: "W124TeamCombined", memberIDs: [lead.id], leadID: lead.id },
      })) as unknown as TeamView;
      const originalRemove = h.ctx.session.remove;
      let newSid = "";
      h.ctx.session.remove = async (arg: any) => {
        newSid = String(arg?.sessionID);
        throw new Error("Team session cleanup kaputt");
      };
      let failed = false;
      await withPatch(
        "rename",
        (original) => async (from, to) => {
          if (!failed && String(to).endsWith("/teams.json")) {
            failed = true;
            throw new Error("teams.json kaputt kombiniert");
          }
          return original(from, to);
        },
        async () => {
          await expect(h.rpc("teamSession", { id: team.id })).rejects.toThrow(/Reparaturfall/);
        },
      );
      h.ctx.session.remove = originalRemove;
      expect(failed).toBe(true);
      expect(newSid).toBeTruthy();
      expect(h.sessions.has(newSid)).toBe(true);
      const listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.kind === "session")).toBe(true);
      expect(listed.teams.find((item) => item.id === team.id)?.sessionID).toBeNull();
      const repairs = JSON.parse(await fs.readFile(path.join(h.dataDir, "session-repairs.json"), "utf8"));
      expect(repairs.items).toHaveLength(1);
      expect(repairs.items[0].sessionID).toBe(newSid);
      const teamsFileBeforeRestart = await fs.readFile(path.join(h.dataDir, "teams.json"), "utf8");
      const creationBeforeRestart = await fs.readFile(path.join(h.dataDir, "session-creations.json"), "utf8");
      let h2 = await restartFrom(h);
      for (let round = 0; round < 2; round++) {
        const listedAgain = (await h2.rpc("list")) as unknown as ListResult;
        expect(listedAgain.repairs?.some((repair) => repair.kind === "session")).toBe(true);
        expect(h2.sessions.has(newSid)).toBe(true);
        expect(listedAgain.teams.find((item) => item.id === team.id)?.sessionID).toBeNull();
        expect(h2.automations.size).toBe(0);
        expect(await fs.readFile(path.join(h2.dataDir, "teams.json"), "utf8")).toBe(teamsFileBeforeRestart);
        expect(await fs.readFile(path.join(h2.dataDir, "session-creations.json"), "utf8")).toBe(creationBeforeRestart);
        const repairAgain = JSON.parse(await fs.readFile(path.join(h2.dataDir, "session-repairs.json"), "utf8"));
        expect(repairAgain.items).toHaveLength(1);
        expect(repairAgain.items[0].sessionID).toBe(newSid);
        if (round === 0) h2 = await restartFrom(h2);
      }
    }
  });

  it("W125 keeps a durable creation marker after lost responses and unresolved marker lookup", async () => {
    const failureModes = ["list throws", "multiple marker matches", "cursor loop"] as const;
    for (const mode of failureModes) {
      const h = await openHarness();
      const agent = await saveAgent(h, makeAgent({ name: `W125-${mode}` }));
      const originalCreate = h.ctx.session.create;
      const originalList = h.ctx.session.list;
      let created = false;
      h.ctx.session.create = async (input: any) => {
        await originalCreate(input);
        created = true;
        throw new Error("Create-Antwort verloren");
      };
      h.ctx.session.list = async (arg: any) => {
        if (created) {
          if (mode === "list throws") throw new Error("Liste kaputt");
          if (mode === "cursor loop") return { data: [], cursor: { next: "same-cursor" } } as any;
          const real = await originalList(arg);
          const items = Array.isArray(real) ? real : (real as any)?.data ?? [];
          const markerSession = items.find((item: any) => item?.metadata?.agentSidebarCreateId);
          if (markerSession) {
            return { data: [...items, { ...markerSession, id: "session-marker-ghost" }] } as any;
          }
        }
        return originalList(arg);
      };
      await expect(h.rpc("newChat", { id: agent.id })).rejects.toThrow(/Erstellungsreparaturfall|nicht sicher zugeordnet/);
      expect(created).toBe(true);
      expect(h.sessions.size).toBe(1);
      const creationFile = JSON.parse(await fs.readFile(path.join(h.dataDir, "session-creations.json"), "utf8"));
      expect(creationFile.items).toHaveLength(1);
      expect(creationFile.items[0].targetId).toBe(agent.id);
      const marker = String(creationFile.items[0].marker);
      let listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.kind === "session" && repair.label.includes(marker))).toBe(true);
      const createdBefore = h.createdSessions.length;
      const agentsBefore = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
      await expect(h.rpc("newChat", { id: agent.id })).rejects.toThrow(/Erstellungsreparaturfall|weitere Session/);
      expect(h.createdSessions.length).toBe(createdBefore);
      expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).toBe(agentsBefore);

      // Restart with working list: pending marker resolves to a visible session repair with the actual ID.
      h.ctx.session.list = originalList;
      let h2 = await restartFrom(h);
      listed = (await h2.rpc("list")) as unknown as ListResult;
      expect(listed.repairs?.some((repair) => repair.kind === "session" && /Unbestätigte Session-Erstellung/.test(repair.label))).toBe(true);
      const creationAfter = JSON.parse(await fs.readFile(path.join(h2.dataDir, "session-creations.json"), "utf8"));
      expect(creationAfter.items).toEqual([]);
      const repairAfter = JSON.parse(await fs.readFile(path.join(h2.dataDir, "session-repairs.json"), "utf8"));
      expect(repairAfter.items).toHaveLength(1);
      const orphanSid = String(repairAfter.items[0].sessionID);
      expect(h2.sessions.has(orphanSid)).toBe(true);
      expect(await fs.readFile(path.join(h2.dataDir, "agents.json"), "utf8")).toBe(agentsBefore);

      // Remove the confirmed orphan on the host: next restart clears the repair entry.
      h2.sessions.delete(orphanSid);
      h2 = await restartFrom(h2);
      listed = (await h2.rpc("list")) as unknown as ListResult;
      expect(listed.repairs ?? []).toEqual([]);
      const finalRepairs = JSON.parse(await fs.readFile(path.join(h2.dataDir, "session-repairs.json"), "utf8"));
      expect(finalRepairs.items).toEqual([]);
      await closeHarness(h2);
    }
  });

  function w126Fixture(foreignOriginal: boolean, replacementSnapshot: any) {
    const leadSid = "session-original-w126";
    const teamSid = "session-team-w126";
    const lead = storedAgent("lead-w126", "Lead", {
      routine: routineConfig({
        automationId: "aut-w126",
        automationName: "Agent-Routine: Lead",
        prompt: "Rout",
      }),
      sessionID: leadSid,
      sessionDirectory: "/tmp/work",
    });
    const member = storedAgent("member-w126", "Member", { sessionID: "session-member-w126" });
    const team = teamRecord("team-w126", "W126", [lead.id, member.id], lead.id, teamSid);
    const txId = "tx-w126";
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
          previousInstruction: "AltInstruktion W126",
          previousInstructionPresent: true,
          previousPermissions: [{ action: "read", resource: "*", effect: "allow" }],
          previousTitle: "AltTitel W126",
          state: "confirmed",
        },
      ],
      sessionUpdates: [],
      automationDeletes: [{ automationId: "aut-w126", state: "confirmed" }],
      replacement: null,
      replacementAutomationId: null,
      replacementSnapshot,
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
          agent: foreignOriginal ? "foreign-agent-w126" : lead.id,
          title: "Originalchat W126",
          metadata: {},
          location: { directory: "/tmp/work" },
        },
        {
          id: teamSid,
          agent: member.id,
          title: "Individueller W126 Titel",
          permissions: [{ action: "edit", resource: "*", effect: "ask" }],
          metadata: { agentSidebarTeamId: team.id },
          location: { directory: "/tmp/work" },
        },
      ],
      instructions: { [`${teamSid}:agents-sidebar-team`]: "Aktuelle W126 Anweisung" },
    };
  }

  it("W126 treats truly empty and incomplete replacement snapshots consistently in preflight and execution", async () => {
    const variants: Array<[string, any]> = [
      ["empty object", {}],
      ["missing previousSessions", { sessionID: null, sessionDirectory: null }],
      ["directory only", { sessionDirectory: "/tmp/only-dir-w126" }],
      ["full empty structure", { sessionID: null, sessionDirectory: null, previousSessions: [] }],
    ];
    for (const [label, replacementSnapshot] of variants) {
      const foreign = w126Fixture(true, replacementSnapshot);
      const original = JSON.stringify(foreign.intent, null, 2);
      let h = await openHarness({
        files: foreign.files,
        sessions: foreign.sessions,
        instructions: foreign.instructions,
        automations: [],
        reservedAutomationIDs: ["aut-w126"],
        reservedSessionIDs: [foreign.leadSid, foreign.teamSid],
      });
      await settle();
      expect(((await h.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.txId === foreign.txId), label).toBe(true);
      expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${foreign.txId}.json`), "utf8"), label).toBe(original);
      expect(h.sessions.get(foreign.teamSid)?.agent, label).toBe(foreign.member.id);
      expect(h.sessions.get(foreign.teamSid)?.title, label).toBe("Individueller W126 Titel");
      expect(h.sessions.get(foreign.teamSid)?.permissions, label).toEqual([{ action: "edit", resource: "*", effect: "ask" }]);
      expect(h.instructions.get(`${foreign.teamSid}:agents-sidebar-team`), label).toBe("Aktuelle W126 Anweisung");
      expect(h.sessionUpdates.filter((update) => update.sessionID === foreign.teamSid), label).toHaveLength(0);
      h = await restartFrom(h);
      await settle();
      expect(h.sessions.get(foreign.teamSid)?.agent, label).toBe(foreign.member.id);
      expect(await fs.readFile(path.join(h.dataDir, "deletion-intents", `${foreign.txId}.json`), "utf8"), label).toBe(original);
      await closeHarness(h);

      const positive = w126Fixture(false, replacementSnapshot);
      const hp = await openHarness({
        files: positive.files,
        sessions: positive.sessions,
        instructions: positive.instructions,
        automations: [],
        reservedAutomationIDs: ["aut-w126"],
        reservedSessionIDs: [positive.leadSid, positive.teamSid],
      });
      await settle();
      expect(hp.createdAutomations.length, label).toBeGreaterThanOrEqual(1);
      expect(((await hp.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.txId === positive.txId), label).toBe(false);
      expect(hp.sessions.get(positive.teamSid)?.agent, label).toBe(positive.lead.id);
      expect(hp.sessions.get(positive.teamSid)?.title, label).toBe("AltTitel W126");
      expect(hp.sessions.get(positive.teamSid)?.permissions, label).toEqual([{ action: "read", resource: "*", effect: "allow" }]);
      expect(hp.instructions.get(`${positive.teamSid}:agents-sidebar-team`), label).toBe("AltInstruktion W126");
      expect(await fs.readdir(path.join(hp.dataDir, "deletion-intents")).catch(() => []), label).toEqual([]);
      await closeHarness(hp);
    }
  });

  it("W127 matches the installed automation contract for code args and prompt target unions", async () => {
    const base = await openHarness();
    const agent = await saveAgent(base, makeAgent({ name: "W127", routine: makeRoutine(true) }));
    const files = await dataFiles(base);
    const sessions = sessionsOf(base);
    const automations = automationsOf(base);
    const automationID = String(agent.routine?.automationId);
    const sessionID = String(agent.sessionID);
    await closeHarness(base);
    const valid = automations.find((item) => item.id === automationID);
    const validAux = [
      {
        id: "aut-code-array",
        name: "Code Array",
        status: "active",
        trigger: { type: "every", every: "1h" },
        action: { type: "code", code: "x", args: [1, 2] },
      },
      {
        id: "aut-code-number",
        name: "Code Number",
        status: "active",
        trigger: { type: "every", every: "1h" },
        action: { type: "code", code: "x", args: 5 },
      },
      {
        id: "aut-code-string",
        name: "Code String",
        status: "active",
        trigger: { type: "every", every: "1h" },
        action: { type: "code", code: "x", args: "payload" },
      },
      {
        id: "aut-code-boolean",
        name: "Code Boolean",
        status: "active",
        trigger: { type: "every", every: "1h" },
        action: { type: "code", code: "x", args: true },
      },
      {
        id: "aut-subagent-valid",
        name: "Subagent",
        status: "active",
        trigger: { type: "every", every: "1h" },
        action: { type: "prompt", prompt: "x", to: { subagent: "agent-x", model: "provider/model" } },
      },
    ];
    const hp = await openHarness({
      files,
      sessions,
      automations,
      reservedSessionIDs: [sessionID],
      reservedAutomationIDs: [automationID],
    });
    hp.ctx.experimental.automation.list = async () => [valid, ...validAux] as any;
    const view = (await hp.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(view.routine?.status).toBe("active");
    expect(view.routine?.automationId).toBe(automationID);
    await closeHarness(hp);

    const malformedTo: Array<[string, any]> = [
      ["session with empty subagent", { session: sessionID, subagent: "" }],
      ["subagent with empty session", { subagent: "agent-x", session: "" }],
      ["subagent with empty model", { subagent: "agent-x", model: "" }],
      ["subagent with numeric model", { subagent: "agent-x", model: 42 }],
      ["session with model", { session: sessionID, model: "provider/model" }],
    ];
    for (const [label, to] of malformedTo) {
      const h = await openHarness({
        files,
        sessions,
        automations,
        reservedSessionIDs: [sessionID],
        reservedAutomationIDs: [automationID],
      });
      h.ctx.experimental.automation.list = async () =>
        [{ ...valid, action: { type: "prompt", prompt: "Routine ausführen", to } }] as any;
      const v = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
      expect(v.routine?.status, label).toBe("unknown");
      await expect(h.rpc("remove", { id: agent.id }), label).rejects.toThrow(/Pausenzustand|bestätigt/);
      expect(h.automations.has(automationID), label).toBe(true);
      await closeHarness(h);
    }

    // A malformed/conflicting prompt action makes the whole list unknown instead of being skipped in conflict scans.
    const routine = routineConfig({
      automationId: "aut-w127",
      automationName: "Agent-Routine: W127",
      prompt: "Rout",
    });
    const snapshot = { sessionID: "session-w127", sessionDirectory: "/tmp/work", previousSessions: [] };
    const intent = {
      version: 2,
      txId: "tx-w127",
      kind: "agent",
      id: "lead-w127",
      createdAt: 1,
      phase: "preparing",
      entries: [],
      deletedSessions: ["session-w127"],
      missingTeamSessions: [],
      sessionSteps: [{ sessionID: "session-w127", ownerKind: "agent", state: "confirmed" }],
      handoffSteps: [],
      sessionUpdates: [],
      automationDeletes: [{ automationId: "aut-w127", state: "planned" }],
      replacement: null,
      replacementAutomationId: null,
      replacementSnapshot: null,
      teamSnapshots: [],
      agentSnapshot: storedAgent("lead-w127", "W127Agent", { routine, ...snapshot }),
      oldAutomationSnapshot: { routine, snapshot },
    };
    const original = JSON.stringify(intent, null, 2);
    const hbad = await openHarness({
      files: {
        "agents.json": JSON.stringify({ version: 1, agents: [] }),
        [`deletion-intents/${intent.txId}.json`]: original,
      },
      automations: [
        snapshotAutomation({
          id: "aut-w127",
          name: "Agent-Routine: W127",
          action: { type: "prompt", prompt: "Rout", to: { session: "session-w127", subagent: "" } },
        }),
      ],
      reservedAutomationIDs: ["aut-w127"],
      reservedSessionIDs: ["session-w127"],
    });
    expect(((await hbad.rpc("list")) as unknown as ListResult).repairs?.some((repair) => repair.txId === intent.txId)).toBe(true);
    expect(hbad.automations.has("aut-w127")).toBe(true);
    expect(await fs.readFile(path.join(hbad.dataDir, "deletion-intents", `${intent.txId}.json`), "utf8")).toBe(original);
  });

  it("W128 accepts an already persisted replacement state without agentSnapshot after a crash before journal cleanup", async () => {
    for (const omitAutomationName of [false, true]) {
      const base = await openHarness();
      const agent = await saveAgent(
        base,
        makeAgent({ name: "W128", routine: makeRoutine(true, "0 9 * * *", "Original") }),
      );
      const baseFiles = await dataFiles(base);
      const record = JSON.parse(baseFiles["agents.json"]).agents[0];
      const oldSession = String(record.sessionID);
      const oldAutomation = String(record.routine.automationId);
      await closeHarness(base);
      const oldRoutine = JSON.parse(JSON.stringify(record.routine));
      if (omitAutomationName) delete oldRoutine.automationName;
      const snapshot = {
        sessionID: oldSession,
        sessionDirectory: record.sessionDirectory,
        previousSessions: [...(record.previousSessions ?? [])],
      };
      const txId = `tx-w128-${omitAutomationName ? "legacy" : "normal"}`;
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
        automationDeletes: [{ automationId: oldAutomation, state: "confirmed" }],
        replacement: null,
        replacementAutomationId: null,
        replacementSnapshot: null,
        teamSnapshots: [],
        agentSnapshot: null,
        oldAutomationSnapshot: { routine: oldRoutine, snapshot },
      };
      const original = JSON.stringify(intent, null, 2);
      // Simulate crash after the agent was persisted with S2/X2 but before the journal was removed.
      let filesAfter: Record<string, string> = {};
      let sessionsAfter: any[] = [];
      let automationsAfter: any[] = [];
      let persisted: any = null;
      let hp: Harness | null = null;
      await withPatch(
        "rm",
        (originalRm) => async (target: any, options?: any) => {
          if (String(target).includes("/deletion-intents/") && String(target).endsWith(".json")) {
            throw new Error("Journalbereinigung abgebrochen");
          }
          return originalRm(target, options);
        },
        async () => {
          hp = await openHarness({
            files: {
              "agents.json": baseFiles["agents.json"],
              [`memory/${agent.id}.md`]: baseFiles[`memory/${agent.id}.md`] ?? "",
              [`deletion-intents/${txId}.json`]: original,
            },
            sessions: [],
            automations: [],
            reservedAutomationIDs: [oldAutomation],
            reservedSessionIDs: [oldSession],
          });
          await settle();
          const journalAfter = JSON.parse(await fs.readFile(path.join(hp.dataDir, "deletion-intents", `${txId}.json`), "utf8"));
          expect(journalAfter.replacement?.automationId, omitAutomationName ? "legacy" : "normal").toBeTruthy();
          expect(journalAfter.replacement?.snapshot?.sessionID, omitAutomationName ? "legacy" : "normal").toBeTruthy();
          expect(hp.createdAutomations.length, omitAutomationName ? "legacy" : "normal").toBeGreaterThanOrEqual(1);
          const agentsDisk = JSON.parse(await fs.readFile(path.join(hp.dataDir, "agents.json"), "utf8"));
          persisted = agentsDisk.agents[0];
          expect(persisted.routine?.enabled).toBe(true);
          expect(persisted.routine?.automationId).not.toBe(oldAutomation);
          filesAfter = await dataFiles(hp);
          sessionsAfter = sessionsOf(hp);
          automationsAfter = automationsOf(hp);
        },
      );
      // Restart normally from the same failed harness with the persisted replacement and leftover journal.
      let hr = await restartFrom(hp!, {
        files: filesAfter,
        sessions: sessionsAfter,
        automations: automationsAfter,
      });
      for (let round = 0; round < 2; round++) {
        await settle();
        const listed = (await hr.rpc("list")) as unknown as ListResult;
        expect(listed.repairs?.some((repair) => repair.txId === txId)).toBe(false);
        expect(hr.createdAutomations).toHaveLength(0);
        expect(Array.from(hr.automations.keys())).toContain(String(persisted.routine.automationId));
        expect(hr.automations.has(oldAutomation)).toBe(false);
        const view = (await hr.rpc("get", { id: agent.id })) as unknown as AgentView;
        expect(view.sessionID).toBe(persisted.sessionID);
        expect(view.routine?.automationId).toBe(persisted.routine.automationId);
        expect(await fs.readdir(path.join(hr.dataDir, "deletion-intents")).catch(() => [])).toEqual([]);
        if (round === 0) hr = await restartFrom(hr);
      }
      await closeHarness(hr);
    }
  });
});
