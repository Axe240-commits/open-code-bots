import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { AgentInput, AgentView, ListResult, TeamView } from "../src/types.js";
import { createHarness, type Harness } from "./harness.js";
import { singleRoutine } from "../src/single-routine.js";
import { keepSingleRoutine } from "./single-routine.js";

// The code for the single routine from before the list; see src/single-routine.ts.
keepSingleRoutine([
  "accepts only exact automation not-found tags/codes when removing routines",
  "compensates a failed normal save and keeps the journal when cleanup delete fails (K12)",
  "does not recreate or unpause a routine when its status cannot be determined (K8)",
  "does not swallow automation deletion errors",
  "keeps chat history, routine and disk state unchanged when session creation fails in newChat (W35)",
  "keeps the journal and leaked automation after a failed newChat persist and adopts it on restart (K12)",
  "keeps the old routine mapping when automation deletion fails during newChat (K5)",
  "keeps unknown when only the supplementary directory list succeeds (W27)",
  "leaves memory and session unchanged when a routine change fails before memory is written (W34)",
  "recovers a never-persisted agent with its session, survives missing agents.json and avoids duplicates",
  "recreates the old active routine after a final persist failure and keeps runtime, disk and restart consistent (W41)",
  "refuses to change or replace a paused routine instead of risking its paused state (K13)",
  "repairs a confirmed missing automation but not an inconclusive query (W16)",
  "reports a failed move rollback after an automation deletion failure with the actual session state",
  "restores an existing routine when newChat persist fails but cleanup succeeds (K12/W41)",
  "restores automation and session together on newChat persist failure and keeps history consistent (K15)",
  "reverts the session move when deleting the old routine fails during agent save",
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

function makeRoutine(enabled = true, cron = "0 9 * * *") {
  return { enabled, trigger: { type: "cron" as const, cron }, prompt: "Routine ausführen" };
}

async function saveAgent(h: Harness, input: AgentInput): Promise<AgentView> {
  return (await h.rpc("save", { input })) as unknown as AgentView;
}

async function saveExisting(h: Harness, id: string, input: AgentInput): Promise<AgentView> {
  if (singleRoutine.kept) return (await h.rpc("save", { id, input })) as unknown as AgentView;
  const { routines } = (await h.rpc("get", { id }).catch(() => ({ routines: [] }))) as unknown as AgentView;
  const routineBase = routines[0] ? { id: routines[0].id, routine: routines[0] } : null;
  return (await h.rpc("save", { id, input, routineBase })) as unknown as AgentView;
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

describe("emoji picker persistence", () => {
  it("keeps a complete joined emoji on bots and teams when saved and listed", async () => {
    const h = await createHarness();
    harness = h;
    const bot = await saveAgent(h, makeAgent({ emoji: "👩‍💻" }));
    await h.rpc("saveTeam", { input: { name: "Orbit", memberIDs: [bot.id], emoji: "🧑🏽‍🚀" } });
    const listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.agents[0]?.emoji).toBe("👩‍💻");
    expect(listed.teams[0]?.emoji).toBe("🧑🏽‍🚀");
  });

  it("preserves short labels, bounds pasted text and falls back on empty input", async () => {
    const h = await createHarness();
    harness = h;
    const bot = await saveAgent(h, makeAgent({ emoji: " QA " }));
    expect(bot.emoji).toBe("QA");
    const updated = await saveExisting(h, bot.id, makeAgent({ emoji: "abc".repeat(1000) }));
    expect(updated.emoji).toBe("ab");
    const oversized = await saveExisting(h, bot.id, makeAgent({ emoji: `a${"\u0301".repeat(1000)}` }));
    expect(oversized.emoji).toBe("🤖");
    const team = await h.rpc("saveTeam", { input: { name: "Orbit", memberIDs: [bot.id], emoji: "  " } });
    expect(team).toMatchObject({ emoji: "👥" });
  });

  it("never saves part of a second joined emoji or a long combining sequence", async () => {
    const h = await createHarness();
    harness = h;
    const bot = await saveAgent(h, makeAgent({ emoji: "🍌👩‍💻" }));
    expect(bot.emoji).toBe("🍌");
    const team = await h.rpc("saveTeam", { input: { name: "QA", memberIDs: [bot.id], emoji: `a${"\u0301".repeat(30)}` } });
    expect(team).toMatchObject({ emoji: "👥" });
  });
});

describe("load failures (K3)", () => {
  it("blocks RPC and tools when agents.json is corrupt and never overwrites it", async () => {
    const h = await createHarness({ files: { "agents.json": "{ broken" } });
    harness = h;

    await expect(h.rpc("list")).rejects.toThrow(/konnten nicht geladen/);
    await expect(h.rpc("save", { input: makeAgent() })).rejects.toThrow(/konnten nicht geladen/);
    const toolResult = await h.tool("memory", { action: "read" }, { agent: "bot-x" });
    expect(toolResult.content).toMatch(/konnten nicht geladen/);
    expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).toBe("{ broken");
  });

  it("blocks RPC when teams.json is corrupt", async () => {
    const h = await createHarness({ files: { "teams.json": "{ broken" } });
    harness = h;

    await expect(h.rpc("list")).rejects.toThrow(/teams\.json/);
    await expect(h.rpc("saveTeam", { input: { name: "Team", memberIDs: [] } })).rejects.toThrow(
      /konnten nicht geladen/,
    );
    expect(await fs.readFile(path.join(h.dataDir, "teams.json"), "utf8")).toBe("{ broken");
  });

  it("blocks when a data file cannot be read", async () => {
    const h = await createHarness({ files: { "agents.json/placeholder": "not a file" } });
    harness = h;

    await expect(h.rpc("list")).rejects.toThrow(/konnte nicht gelesen werden/);
  });

  it("rejects unsafe persisted IDs before touching the filesystem", async () => {
    const payload = {
      version: 1,
      agents: [
        {
          ...makeAgent(),
          id: "../escape",
          created: 1,
          updated: 1,
          sessionID: null,
          sessionDirectory: null,
          previousSessions: [],
        },
      ],
    };
    const h = await createHarness({ files: { "agents.json": JSON.stringify(payload) } });
    harness = h;

    await expect(h.rpc("list")).rejects.toThrow(/ungültige Agent-ID/);
    expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).toBe(JSON.stringify(payload));
  });

  it("blocks when skill files cannot be written during load", async () => {
    const payload = {
      version: 1,
      agents: [
        {
          ...makeAgent({
            name: "Skillbot",
            customSkills: [{ id: "mein-skill", name: "Mein Skill", description: "", content: "Inhalt" }],
          }),
          id: "bot-skillbot-1",
          created: 1,
          updated: 1,
          sessionID: null,
          sessionDirectory: null,
          previousSessions: [],
        },
      ],
    };
    const h = await createHarness({
      files: {
        "skills/bot-skillbot-1": "blocked",
        "agents.json": JSON.stringify(payload),
      },
    });
    harness = h;

    await expect(h.rpc("list")).rejects.toThrow(/Skill-Dateien von bot-skillbot-1/);
    expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).toBe(JSON.stringify(payload));
  });
});

describe("permission hook (K1/W1)", () => {
  it("applies the strict shell policy for readonly and review agents", async () => {
    const h = await createHarness();
    harness = h;
    const review = await saveAgent(h, makeAgent({ name: "Reviewer", preset: "review" }));
    const readonly = await saveAgent(h, makeAgent({ name: "Leser", preset: "readonly" }));

    expect(await h.permission({ action: "shell", resources: ["git status"], agent: review.id, sessionID: "s1" })).toBe(
      "allow",
    );
    expect(await h.permission({ action: "shell", resources: ["npm test"], agent: review.id, sessionID: "s1" })).toBe(
      "allow",
    );
    expect(await h.permission({ action: "shell", resources: ["mv a b"], agent: review.id, sessionID: "s1" })).toBe(
      "ask",
    );
    expect(await h.permission({ action: "shell", resources: ["git push origin main"], agent: review.id, sessionID: "s1" })).toBe(
      "ask",
    );

    expect(await h.permission({ action: "shell", resources: ["git status"], agent: readonly.id, sessionID: "s2" })).toBe(
      "allow",
    );
    expect(await h.permission({ action: "shell", resources: ["mv a b"], agent: readonly.id, sessionID: "s2" })).toBe(
      "deny",
    );
    expect(await h.permission({ action: "shell", resources: ["npm test"], agent: readonly.id, sessionID: "s2" })).toBe(
      "deny",
    );

    // Unknown agents keep the host default instead of being upgraded.
    expect(await h.permission({ action: "shell", resources: ["git status"], agent: "unknown", sessionID: "s3" })).toBe(
      "ask",
    );

    // K4: sensitive gh options and extra test arguments must not be auto-allowed.
    expect(
      await h.permission({ action: "shell", resources: ["gh auth status --show-token"], agent: review.id, sessionID: "s1" }),
    ).toBe("ask");
    expect(
      await h.permission({ action: "shell", resources: ["npm test -- -u"], agent: review.id, sessionID: "s1" }),
    ).toBe("ask");
    expect(
      await h.permission({ action: "shell", resources: ["gh pr view 1 --json number"], agent: review.id, sessionID: "s1" }),
    ).toBe("allow");

    // W26: hook works with the actual base effect and never loosens an existing host deny.
    expect(
      await h.permission({ action: "shell", resources: ["git status"], effect: "ask", agent: readonly.id, sessionID: "s2" }),
    ).toBe("allow");
    expect(
      await h.permission({ action: "shell", resources: ["git status"], effect: "deny", agent: readonly.id, sessionID: "s2" }),
    ).toBe("deny");
    expect(
      await h.permission({ action: "shell", resources: ["git status"], effect: "deny", agent: review.id, sessionID: "s1" }),
    ).toBe("deny");
  });

  it("registers a restrictive skill rule even without assigned skills", async () => {
    const h = await createHarness();
    harness = h;
    const agent = await saveAgent(h, makeAgent({ name: "OhneSkills" }));
    const rules = (h.transformedAgents.get(agent.id)?.permissions ?? []) as Array<{
      action: string;
      resource: string;
      effect: string;
    }>;

    expect(rules.some((rule) => rule.action === "skill" && rule.resource === "*" && rule.effect === "deny")).toBe(
      true,
    );
    expect(rules.some((rule) => rule.action === "skill" && rule.effect === "allow")).toBe(false);
  });
});

describe("routine lifecycle (W2/W3)", () => {
  it("keeps an unchanged routine, disables it via enabled=false and recreates only on relevant changes", async () => {
    const h = await createHarness();
    harness = h;
    const created = await saveAgent(h, makeAgent({ name: "Routiner", routine: makeRoutine() }));
    const firstAutomation = created.routine?.automationId;
    expect(firstAutomation).toBeTruthy();
    expect(h.automations.size).toBe(1);

    const unchanged = await saveExisting(h, created.id, makeAgent({ name: "Routiner", routine: makeRoutine(), memory: "neu" }));
    expect(unchanged.routine?.automationId).toBe(firstAutomation);
    expect(h.deletedAutomations).toHaveLength(0);
    expect(h.automations.size).toBe(1);

    const paused = await saveExisting(h, created.id, makeAgent({ name: "Routiner", routine: makeRoutine(false) }));
    expect(paused.routine?.automationId).toBeNull();
    expect(h.automations.size).toBe(0);
    expect(h.deletedAutomations).toContain(firstAutomation);

    await saveExisting(h, created.id, makeAgent({ name: "Routiner", routine: makeRoutine(false), memory: "pause" }));
    expect(h.automations.size).toBe(0);
    expect(h.deletedAutomations).toHaveLength(1);

    const reenabled = await saveExisting(
      h,
      created.id,
      makeAgent({ name: "Routiner", routine: makeRoutine(true, "30 8 * * *") }),
    );
    expect(reenabled.routine?.automationId).toBeTruthy();
    expect(reenabled.routine?.automationId).not.toBe(firstAutomation);
    expect(h.automations.size).toBe(1);
  });

  it("does not swallow automation deletion errors", async () => {
    const h = await createHarness();
    harness = h;
    const created = await saveAgent(h, makeAgent({ name: "Routiner", routine: makeRoutine() }));
    const automationID = created.routine?.automationId;
    expect(automationID).toBeTruthy();

    h.failNextAutomationDelete(new Error("Löschen kaputt"));
    await expect(
      saveExisting(h, created.id, makeAgent({ name: "Routiner", routine: makeRoutine(true, "0 10 * * *") })),
    ).rejects.toThrow(/Routine konnte nicht entfernt werden/);

    const after = (await h.rpc("get", { id: created.id })) as unknown as AgentView;
    expect(after.routine?.automationId).toBe(automationID);
    expect(h.automations.has(automationID!)).toBe(true);
  });

  it("repoints the routine to the new chat and keeps the old chat available", async () => {
    const h = await createHarness();
    harness = h;
    const created = await saveAgent(h, makeAgent({ name: "Chatter", routine: makeRoutine() }));
    const oldSession = created.sessionID;
    const oldAutomation = created.routine?.automationId;
    expect(oldSession).toBeTruthy();
    expect(oldAutomation).toBeTruthy();

    const next = (await h.rpc("newChat", { id: created.id })) as { sessionID: string };
    expect(next.sessionID).not.toBe(oldSession);

    const after = (await h.rpc("get", { id: created.id })) as unknown as AgentView;
    expect(after.sessionID).toBe(next.sessionID);
    expect(after.previousSessions).toContain(oldSession);
    expect(after.routine?.automationId).toBeTruthy();
    expect(after.routine?.automationId).not.toBe(oldAutomation);
    expect(h.deletedAutomations).toContain(oldAutomation);
    expect(h.automations.get(after.routine!.automationId!)?.action?.to?.session).toBe(next.sessionID);

    const chats = (await h.rpc("listChats", { id: created.id })) as { chats: Array<{ id: string }> };
    expect(chats.chats.map((chat) => chat.id)).toContain(oldSession);
  });

  it("keeps the old routine mapping when automation deletion fails during newChat (K5)", async () => {
    const h = await createHarness();
    harness = h;
    const created = await saveAgent(h, makeAgent({ name: "Chatter", routine: makeRoutine() }));
    const oldAutomation = created.routine?.automationId;
    expect(oldAutomation).toBeTruthy();

    h.failNextAutomationDelete(new Error("Löschen vorübergehend kaputt"));
    await expect(h.rpc("newChat", { id: created.id })).rejects.toThrow(/Routine konnte nicht auf den neuen Chat/);

    const after = (await h.rpc("get", { id: created.id })) as unknown as AgentView;
    expect(after.routine?.enabled).toBe(true);
    expect(after.routine?.automationId).toBe(oldAutomation);
    expect(h.automations.has(oldAutomation!)).toBe(true);
    expect(h.automations.get(oldAutomation!)?.action?.to?.session).toBe(created.sessionID);
    // W28: the session switch is rolled back together with the routine mapping.
    expect(after.sessionID).toBe(created.sessionID);
    expect(after.previousSessions).toEqual(created.previousSessions);

    const persisted = JSON.parse(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8"));
    const stored = persisted.agents.find((item: any) => item.id === created.id);
    expect(stored.routine.automationId).toBe(oldAutomation);
    expect(stored.routine.enabled).toBe(true);
    expect(stored.sessionID).toBe(created.sessionID);
  });

  it("does not recreate or unpause a routine when its status cannot be determined (K8)", async () => {
    const h = await createHarness();
    harness = h;
    const created = await saveAgent(h, makeAgent({ name: "Pauser", routine: makeRoutine() }));
    const oldAutomation = created.routine?.automationId;
    expect(oldAutomation).toBeTruthy();
    h.automations.get(oldAutomation!)!.status = "paused";

    // newChat: unknown pause state aborts before deleting the old automation.
    h.failNextAutomationList();
    h.failNextAutomationList();
    await expect(h.rpc("newChat", { id: created.id })).rejects.toThrow(/Pausenzustand/);
    let after = (await h.rpc("get", { id: created.id })) as unknown as AgentView;
    expect(after.routine?.automationId).toBe(oldAutomation);
    expect(after.sessionID).toBe(created.sessionID);
    expect(h.automations.has(oldAutomation!)).toBe(true);
    expect(h.automations.get(oldAutomation!)?.status).toBe("paused");
    expect(h.deletedAutomations).toHaveLength(0);

    // Normal save with a routine change: same protection.
    h.failNextAutomationList();
    h.failNextAutomationList();
    await expect(
      saveExisting(h, created.id, makeAgent({ name: "Pauser", routine: makeRoutine(true, "15 7 * * *") })),
    ).rejects.toThrow(/Pausenzustand/);
    after = (await h.rpc("get", { id: created.id })) as unknown as AgentView;
    expect(after.routine?.automationId).toBe(oldAutomation);
    expect(h.automations.has(oldAutomation!)).toBe(true);
    expect(h.deletedAutomations).toHaveLength(0);
  });

  it("exposes only the real server automation contract (K13)", async () => {
    const h = await createHarness();
    harness = h;
    expect(Object.keys(h.ctx.experimental.automation).sort()).toEqual(["create", "delete", "list"]);
  });

  it("refuses to change or replace a paused routine instead of risking its paused state (K13)", async () => {
    const h = await createHarness();
    harness = h;
    const created = await saveAgent(h, makeAgent({ name: "Pauser", routine: makeRoutine(), memory: "Alt" }));
    const oldAutomation = created.routine?.automationId;
    expect(oldAutomation).toBeTruthy();
    h.automations.get(oldAutomation!)!.status = "paused";
    const oldSession = created.sessionID;

    // newChat must leave the paused automation, session and memory untouched.
    await expect(h.rpc("newChat", { id: created.id })).rejects.toThrow(/pausiert/);
    let after = (await h.rpc("get", { id: created.id })) as unknown as AgentView;
    expect(after.sessionID).toBe(oldSession);
    expect(after.previousSessions).toEqual(created.previousSessions);
    expect(after.routine?.automationId).toBe(oldAutomation);
    expect(after.memory).toBe("Alt");
    expect(h.automations.has(oldAutomation!)).toBe(true);
    expect(h.automations.get(oldAutomation!)?.status).toBe("paused");
    expect(h.deletedAutomations).toHaveLength(0);
    expect(h.createdAutomations).toHaveLength(1);
    expect(h.createdSessions).toHaveLength(1);

    // Changing the schedule must be refused before the first destructive call.
    await expect(
      saveExisting(
        h,
        created.id,
        makeAgent({ name: "Pauser", routine: makeRoutine(true, "15 7 * * *"), memory: "Neu" }),
      ),
    ).rejects.toThrow(/pausiert/);
    after = (await h.rpc("get", { id: created.id })) as unknown as AgentView;
    expect(after.routine?.automationId).toBe(oldAutomation);
    expect(after.memory).toBe("Alt");
    expect(h.automations.has(oldAutomation!)).toBe(true);
    expect(h.automations.get(oldAutomation!)?.status).toBe("paused");
    expect(h.deletedAutomations).toHaveLength(0);
    expect(h.createdAutomations).toHaveLength(1);

    // Saving unrelated fields on a paused routine is still allowed.
    const renamed = await saveExisting(
      h,
      created.id,
      makeAgent({ name: "Pauser Neu", routine: makeRoutine(), memory: "Alt" }),
    );
    expect(renamed.name).toBe("Pauser Neu");
    expect(renamed.routine?.automationId).toBe(oldAutomation);
    expect(h.automations.get(oldAutomation!)?.status).toBe("paused");

    // Active routines keep working normally.
    const active = await saveAgent(h, makeAgent({ name: "Aktiv", routine: makeRoutine() }));
    expect(active.routine?.enabled).toBe(true);
    const next = (await h.rpc("newChat", { id: active.id })) as { sessionID: string };
    const activeAfter = (await h.rpc("get", { id: active.id })) as unknown as AgentView;
    expect(activeAfter.sessionID).toBe(next.sessionID);
    expect(activeAfter.routine?.automationId).toBeTruthy();
    expect(h.automations.get(activeAfter.routine!.automationId!)?.action?.to?.session).toBe(next.sessionID);
  });

  it("repairs a confirmed missing automation but not an inconclusive query (W16)", async () => {
    const h = await createHarness();
    harness = h;
    const created = await saveAgent(h, makeAgent({ name: "Repair", routine: makeRoutine() }));
    const firstAutomation = created.routine?.automationId;
    expect(firstAutomation).toBeTruthy();

    // Inconclusive API failure: no duplicate may be created.
    h.failNextAutomationList();
    h.failNextAutomationList();
    const unchanged = await saveExisting(h, created.id, makeAgent({ name: "Repair", routine: makeRoutine() }));
    expect(unchanged.routine?.automationId).toBe(firstAutomation);
    expect(h.automations.size).toBe(1);
    expect(h.deletedAutomations).toHaveLength(0);

    // Confirmed missing automation (gone from the API): recreate it on save.
    h.automations.delete(firstAutomation!);
    const repaired = await saveExisting(h, created.id, makeAgent({ name: "Repair", routine: makeRoutine() }));
    expect(repaired.routine?.automationId).toBeTruthy();
    expect(repaired.routine?.automationId).not.toBe(firstAutomation);
    expect(h.automations.size).toBe(1);
  });

  it("keeps unknown when only the supplementary directory list succeeds (W27)", async () => {
    const h = await createHarness();
    harness = h;
    const created = await saveAgent(h, makeAgent({ name: "Mixed", routine: makeRoutine() }));
    const firstAutomation = created.routine?.automationId;
    expect(firstAutomation).toBeTruthy();
    // The directory-scoped supplementary list does not see this automation.
    h.automations.get(firstAutomation!)!.directory = "/other-directory";

    // The authoritative global list fails; only the directory-scoped list succeeds empty.
    h.failNextAutomationList();
    const unchanged = await saveExisting(h, created.id, makeAgent({ name: "Mixed", routine: makeRoutine() }));
    expect(unchanged.routine?.automationId).toBe(firstAutomation);
    expect(h.automations.size).toBe(1);
    expect(h.deletedAutomations).toHaveLength(0);

    // The agent view must expose the inconclusive state instead of pretending the routine is active.
    h.failNextAutomationList();
    const view = (await h.rpc("get", { id: created.id })) as unknown as AgentView;
    expect(view.routine?.status).toBe("unknown");
  });

  it("preserves concurrent memory appends while a save is in flight (K10)", async () => {
    const h = await createHarness();
    harness = h;
    const created = await saveAgent(h, makeAgent({ name: "Editor", routine: makeRoutine(), memory: "Stand A" }));

    const newDir = await fs.mkdtemp(path.join(h.dataDir, "work-"));
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let entered: () => void = () => undefined;
    const waiting = new Promise<void>((resolve) => {
      entered = resolve;
    });
    // Pause after the early memory check but before the locked memory write.
    h.setSessionMoveHook(async () => {
      entered();
      await gate;
    });

    const saving = h.rpc("save", {
      id: created.id,
      input: makeAgent({ name: "Editor", routine: makeRoutine(), directory: newDir, memory: "Stand A" }),
      memoryBase: "Stand A",
      routineBase: { id: created.routines[0]!.id, routine: created.routines[0] },
    });
    await waiting;
    await h.tool("memory", { action: "append", text: "neue Notiz" }, { agent: created.id });
    h.setSessionMoveHook(null);
    release();

    await expect(saving).rejects.toThrow(/Gedächtnis wurde inzwischen geändert/);
    const after = (await h.rpc("get", { id: created.id })) as unknown as AgentView;
    expect(after.memory).toContain("neue Notiz");
    expect(after.name).toBe("Editor");
    // The failed save must not have moved the session directory either.
    expect(after.sessionDirectory).toBe(created.sessionDirectory);
    const moved = h.sessions.get(created.sessionID!);
    expect(moved?.location.directory).not.toBe(newDir);
  });
});

describe("session handling (W4)", () => {
  it("keeps the session on temporary errors and recreates only on confirmed not-found", async () => {
    const h = await createHarness();
    harness = h;
    const agent = await saveAgent(h, makeAgent({ name: "Sessionbot" }));
    const first = ((await h.rpc("ensureSession", { id: agent.id })) as { sessionID: string }).sessionID;

    h.failNextSessionGet(first, new Error("Zeitüberschreitung"));
    await expect(h.rpc("ensureSession", { id: agent.id })).rejects.toThrow(/Chat konnte nicht geprüft werden/);
    const kept = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(kept.sessionID).toBe(first);

    const notFound = Object.assign(new Error("Session not found"), { status: 404 });
    h.failNextSessionGet(first, notFound);
    const second = ((await h.rpc("ensureSession", { id: agent.id })) as { sessionID: string }).sessionID;
    expect(second).not.toBe(first);

    h.failNextSessionGet(second, new Error("Zeitüberschreitung"));
    await expect(h.rpc("newChat", { id: agent.id })).rejects.toThrow(/Chat konnte nicht geprüft werden/);
    const still = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(still.sessionID).toBe(second);

    // W24: generic "not found" text without a resource-specific signal is not treated as a deleted session.
    h.failNextSessionGet(second, new Error("file not found"));
    await expect(h.rpc("ensureSession", { id: agent.id })).rejects.toThrow(/Chat konnte nicht geprüft werden/);
    const unchanged = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(unchanged.sessionID).toBe(second);
  });
});

describe("team delegation (K2/W11)", () => {
  it("uses a dedicated session, allows board access only inside the run and cleans up", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const member = await saveAgent(h, makeAgent({ name: "Member" }));
    const team = await saveTeam(h, "Alpha", [lead.id, member.id], lead.id);
    const leadSession = await teamSession(h, team.id);
    const personal = ((await h.rpc("ensureSession", { id: member.id })) as { sessionID: string }).sessionID;

    let boardInside = "";
    h.setPromptHandler(async (session) => {
      if (session.agent !== member.id) return;
      const board = await h.tool("team_board", { action: "read" }, { sessionID: session.id, agent: member.id });
      boardInside = board.content;
      h.addAssistantMessage(session, "Recherche fertig");
    });

    const result = await h.tool(
      "team_delegate",
      { member: "Member", task: "Recherche" },
      { sessionID: leadSession, agent: lead.id, messageID: "run-1" },
    );
    expect(result.content).toContain("Recherche fertig");
    expect(boardInside).toMatch(/Team-Board|noch leer/);
    expect(h.removedSessions).toHaveLength(1);
    expect(h.sessions.has(personal)).toBe(true);
    expect(h.sessions.get(personal)?.permissions).toEqual([]);

    const denied = await h.tool(
      "team_board",
      { action: "read" },
      { sessionID: personal, agent: member.id },
    );
    expect(denied.content).toMatch(/nur innerhalb eines Team-Laufs/);

    const board = (await h.rpc("getTeamBoard", { id: team.id })) as { board: string };
    expect(board.board).toContain("Recherche fertig");
  });

  it("revokes board access as soon as the member is removed mid-run", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const member = await saveAgent(h, makeAgent({ name: "Member" }));
    const team = await saveTeam(h, "Alpha", [lead.id, member.id], lead.id);
    const leadSession = await teamSession(h, team.id);

    let firstBoard = "";
    let secondBoard = "";
    let delegationSessions: Array<{ sessionID: string; memberId: string }> = [];
    let delegationEventSeen = false;
    h.setPromptHandler(async (session) => {
      if (session.agent !== member.id) return;
      delegationEventSeen = h.events.some(
        (event) => event.name === "changed" && event.data?.teamId === team.id && event.data?.source === "delegation",
      );
      firstBoard = (await h.tool("team_board", { action: "read" }, { sessionID: session.id, agent: member.id })).content;
      const listed = (await h.rpc("list")) as unknown as ListResult;
      delegationSessions = listed.teams[0]?.delegationSessions ?? [];
      await h.rpc("saveTeam", {
        id: team.id,
        input: { name: "Alpha", memberIDs: [lead.id], leadID: lead.id },
      });
      secondBoard = (await h.tool("team_board", { action: "read" }, { sessionID: session.id, agent: member.id })).content;
      h.addAssistantMessage(session, "Fertig");
    });

    const result = await h.tool(
      "team_delegate",
      { member: "Member", task: "Prüfen" },
      { sessionID: leadSession, agent: lead.id, messageID: "run-1" },
    );
    expect(firstBoard).not.toMatch(/nur innerhalb eines Team-Laufs/);
    expect(secondBoard).toMatch(/nur innerhalb eines Team-Laufs/);
    // W20: the temporary delegation session is exposed to the GUI while it runs.
    expect(delegationSessions).toHaveLength(1);
    expect(delegationSessions[0].memberId).toBe(member.id);
    expect(delegationSessions[0].sessionID).toContain("session-");
    // W31: registering the delegation session is pushed to the GUI immediately (no polling wait).
    expect(delegationEventSeen).toBe(true);
    // W18: a removed member's late result is not written to the board.
    const board = (await h.rpc("getTeamBoard", { id: team.id })) as { board: string };
    expect(board.board).not.toContain("Fertig");
    expect(result.content).toMatch(/nicht auf das Board übernommen/);
  });

  it("handles two teams delegating to the same member at the same time", async () => {
    const h = await createHarness();
    harness = h;
    const leadA = await saveAgent(h, makeAgent({ name: "Lead A" }));
    const leadB = await saveAgent(h, makeAgent({ name: "Lead B" }));
    const member = await saveAgent(h, makeAgent({ name: "Member" }));
    const teamA = await saveTeam(h, "Alpha", [leadA.id, member.id], leadA.id);
    const teamB = await saveTeam(h, "Beta", [leadB.id, member.id], leadB.id);
    const sessionA = await teamSession(h, teamA.id);
    const sessionB = await teamSession(h, teamB.id);
    const personal = ((await h.rpc("ensureSession", { id: member.id })) as { sessionID: string }).sessionID;

    let started = 0;
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    h.setPromptHandler(async (session) => {
      if (session.agent !== member.id) return;
      started += 1;
      if (started === 2) release();
      await gate;
      h.addAssistantMessage(session, `Antwort für ${session.title}`);
    });

    const [resultA, resultB] = await Promise.all([
      h.tool(
        "team_delegate",
        { member: "Member", task: "Aufgabe A" },
        { sessionID: sessionA, agent: leadA.id, messageID: "run-a" },
      ),
      h.tool(
        "team_delegate",
        { member: "Member", task: "Aufgabe B" },
        { sessionID: sessionB, agent: leadB.id, messageID: "run-b" },
      ),
    ]);

    expect(resultA.content).toContain("Alpha");
    expect(resultB.content).toContain("Beta");
    expect(h.removedSessions).toHaveLength(2);
    expect(h.sessions.has(personal)).toBe(true);
    expect(h.sessions.get(personal)?.permissions).toEqual([]);
  });

  it("limits delegations per run and resets for a new run", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const member = await saveAgent(h, makeAgent({ name: "Member" }));
    const team = await saveTeam(h, "Alpha", [lead.id, member.id], lead.id);
    const leadSession = await teamSession(h, team.id);

    h.setPromptHandler(async (session) => {
      if (session.agent !== member.id) return;
      h.addAssistantMessage(session, "Antwort");
    });

    for (let index = 0; index < 8; index++) {
      const result = await h.tool(
        "team_delegate",
        { member: "Member", task: `Aufgabe ${index}` },
        { sessionID: leadSession, agent: lead.id, messageID: `message-${index}` },
      );
      expect(result.content).toContain("Antwort");
    }
    // W21: the limit holds across model steps/messages of the same run.
    const blocked = await h.tool(
      "team_delegate",
      { member: "Member", task: "Zu viel" },
      { sessionID: leadSession, agent: lead.id, messageID: "message-after-8" },
    );
    expect(blocked.content).toMatch(/Delegationslimit/);

    // A new team run (started via runTeam) resets the budget.
    await h.rpc("runTeam", { id: team.id, prompt: "Neuer Lauf" });
    const fresh = await h.tool(
      "team_delegate",
      { member: "Member", task: "Neuer Lauf" },
      { sessionID: leadSession, agent: lead.id, messageID: "message-fresh" },
    );
    expect(fresh.content).toContain("Antwort");
  });

  it("interrupts running delegation sessions on stopTeam (W19)", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const member = await saveAgent(h, makeAgent({ name: "Member" }));
    const team = await saveTeam(h, "Alpha", [lead.id, member.id], lead.id);
    const leadSession = await teamSession(h, team.id);

    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let started: () => void = () => undefined;
    const waiting = new Promise<void>((resolve) => {
      started = resolve;
    });
    h.setPromptHandler(async (session) => {
      if (session.agent !== member.id) return;
      h.addAssistantMessage(session, "Antwort");
    });
    h.setWaitHandler(async (session) => {
      if (session.agent !== member.id) return;
      started();
      await gate;
    });

    const delegation = h.tool(
      "team_delegate",
      { member: "Member", task: "Lange Aufgabe" },
      { sessionID: leadSession, agent: lead.id, messageID: "run-1" },
    );
    await waiting;
    const delegationSessionID = Array.from(h.sessions.values()).find((session) => session.agent === member.id)?.id;
    expect(delegationSessionID).toBeTruthy();

    await h.rpc("stopTeam", { id: team.id });
    expect(h.interruptedSessions).toContain(delegationSessionID);
    expect(h.interruptedSessions).toContain(leadSession);

    release();
    const stopped = await delegation;
    expect(stopped.content).toMatch(/abgebrochen/);
    expect(h.sessions.has(delegationSessionID!)).toBe(false);
    const board = (await h.rpc("getTeamBoard", { id: team.id })) as { board: string };
    expect(board.board).not.toContain("Antwort");
  });

  it("aborts a delegation stopped during session creation or via AbortSignal (W30)", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const member = await saveAgent(h, makeAgent({ name: "Member" }));
    const team = await saveTeam(h, "Alpha", [lead.id, member.id], lead.id);
    const leadSession = await teamSession(h, team.id);

    // Stop while createDelegationSession is still in flight.
    let releaseCreate: () => void = () => undefined;
    const createGate = new Promise<void>((resolve) => {
      releaseCreate = resolve;
    });
    let createEntered: () => void = () => undefined;
    const createWaiting = new Promise<void>((resolve) => {
      createEntered = resolve;
    });
    h.setSessionCreateHook(async () => {
      createEntered();
      await createGate;
    });
    h.setPromptHandler(async (session) => {
      if (session.agent === member.id) h.addAssistantMessage(session, "Nie übernommen");
    });
    const stoppedDuringCreate = h.tool(
      "team_delegate",
      { member: "Member", task: "Während Erstellung stoppen" },
      { sessionID: leadSession, agent: lead.id, messageID: "run-create" },
    );
    await createWaiting;
    await h.rpc("stopTeam", { id: team.id });
    releaseCreate();
    const createdResult = await stoppedDuringCreate;
    h.setSessionCreateHook(null);
    expect(createdResult.content).toMatch(/abgebrochen/);
    expect(h.removedSessions.length).toBeGreaterThan(0);

    // Abort through the SDK tool signal.
    const controller = new AbortController();
    let abortStarted: () => void = () => undefined;
    const abortWaiting = new Promise<void>((resolve) => {
      abortStarted = resolve;
    });
    h.setWaitHandler(async (session) => {
      if (session.agent !== member.id) return;
      abortStarted();
      await new Promise<void>((resolve) => setTimeout(resolve, 5));
    });
    const abortedCall = h.tool(
      "team_delegate",
      { member: "Member", task: "Per Signal abbrechen" },
      { sessionID: leadSession, agent: lead.id, messageID: "run-signal", signal: controller.signal },
    );
    await abortWaiting;
    controller.abort();
    const abortedResult = await abortedCall;
    expect(abortedResult.content).toMatch(/abgebrochen/);
    const board = (await h.rpc("getTeamBoard", { id: team.id })) as { board: string };
    expect(board.board).not.toContain("Nie übernommen");
    expect(board.board).not.toContain("Antwort");
  });
});

describe("parallel writes (W5)", () => {
  it("keeps all concurrent memory appends", async () => {
    const h = await createHarness();
    harness = h;
    const agent = await saveAgent(h, makeAgent({ name: "Memorybot" }));

    await Promise.all(
      Array.from({ length: 10 }, (_, index) =>
        h.tool("memory", { action: "append", text: `notiz-${index}` }, { agent: agent.id }),
      ),
    );

    const after = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
    for (let index = 0; index < 10; index++) expect(after.memory).toContain(`notiz-${index}`);
  });

  it("keeps all concurrent board appends", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const team = await saveTeam(h, "Alpha", [lead.id], lead.id);
    const leadSession = await teamSession(h, team.id);

    await Promise.all(
      Array.from({ length: 10 }, (_, index) =>
        h.tool(
          "team_board",
          { action: "append", text: `board-${index}` },
          { sessionID: leadSession, agent: lead.id },
        ),
      ),
    );

    const board = (await h.rpc("getTeamBoard", { id: team.id })) as { board: string };
    for (let index = 0; index < 10; index++) expect(board.board).toContain(`board-${index}`);
  });
});

describe("export/import (W9)", () => {
  it("round-trips avatar, skills, custom skills and disables imported routines", async () => {
    const h = await createHarness();
    harness = h;
    const created = await saveAgent(
      h,
      makeAgent({
        name: "Exporter",
        avatar: "data:image/png;base64,AAAA",
        skills: ["global-skill"],
        customSkills: [{ id: "eigener-skill", name: "Eigener", description: "d", content: "Inhalt" }],
        routine: makeRoutine(true),
      }),
    );
    expect(created.routine?.enabled).toBe(true);
    expect(h.automations.size).toBe(1);

    const exported = (await h.rpc("exportAgent", { id: created.id })) as { data: string };
    const payload = JSON.parse(exported.data);
    expect(payload.agent.avatar).toBe("data:image/png;base64,AAAA");
    expect(payload.agent.skills).toEqual(["global-skill"]);
    expect(payload.agent.customSkills[0].id).toBe("eigener-skill");
    expect(payload.agent.routine.enabled).toBe(true);

    const imported = (await h.rpc("importAgent", { data: exported.data })) as unknown as AgentView;
    expect(imported.id).not.toBe(created.id);
    expect(imported.avatar).toBe("data:image/png;base64,AAAA");
    expect(imported.skills).toEqual(["global-skill"]);
    expect(imported.customSkills[0].content).toBe("Inhalt");
    expect(imported.routine?.enabled).toBe(false);
    // H4: importing an active routine must not create a second automation.
    expect(h.automations.size).toBe(1);
    expect(imported.routine?.automationId).toBeNull();
  });

  it("rejects invalid or wildcard skill IDs on import (W17)", async () => {
    const h = await createHarness();
    harness = h;
    for (const skill of ["*", "as-foreign-agent-skill", "../escape"]) {
      const data = JSON.stringify({ format: "opencode-agent-sidebar", version: 1, agent: makeAgent({ name: "Bad", skills: [skill] }) });
      await expect(h.rpc("importAgent", { data })).rejects.toThrow(/Ungültige Skill-ID/);
    }
    const listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.agents).toHaveLength(0);
  });
});

describe("team deletion (W7)", () => {
  it("keeps the team chat when the lead is removed and deletes the team with its last member", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const member = await saveAgent(h, makeAgent({ name: "Member" }));
    const team = await saveTeam(h, "Alpha", [lead.id, member.id], lead.id);
    const sessionID = await teamSession(h, team.id);

    await h.rpc("remove", { id: lead.id });
    const afterLeadRemoval = (await h.rpc("list")) as unknown as ListResult;
    expect(afterLeadRemoval.teams).toHaveLength(1);
    expect(afterLeadRemoval.teams[0].leadID).toBe(member.id);
    expect(afterLeadRemoval.teams[0].sessionID).toBe(sessionID);
    expect(h.sessions.get(sessionID)?.agent).toBe(member.id);
    expect(h.instructions.get(`${sessionID}:agents-sidebar-team`)).toContain("Member");

    await h.rpc("remove", { id: member.id });
    const afterMemberRemoval = (await h.rpc("list")) as unknown as ListResult;
    expect(afterMemberRemoval.teams).toHaveLength(0);
    expect(h.removedSessions).toContain(sessionID);
    await expect(fs.access(path.join(h.dataDir, "teams", team.id))).rejects.toThrow();
  });

  it("keeps the team chat and aborts removal when the lead handoff fails (K6)", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const member = await saveAgent(h, makeAgent({ name: "Member" }));
    const team = await saveTeam(h, "Alpha", [lead.id, member.id], lead.id);
    const sessionID = await teamSession(h, team.id);

    h.failNextSwitchAgent(sessionID, new Error("Agentenwechsel vorübergehend kaputt"));
    await expect(h.rpc("remove", { id: lead.id })).rejects.toThrow(/nicht an den neuen Lead übergeben/);

    expect(h.sessions.has(sessionID)).toBe(true);
    expect(h.removedSessions).not.toContain(sessionID);
    const listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.agents.some((agent) => agent.id === lead.id)).toBe(true);
    expect(listed.teams[0].sessionID).toBe(sessionID);
    expect(listed.teams[0].leadID).toBe(lead.id);
    expect(h.sessions.get(sessionID)?.agent).toBe(lead.id);
  });
});

describe("stale editors, paths and session moves (W22/W23/W25)", () => {
  it("rejects stale editor saves instead of overwriting newer memory or board content", async () => {
    const h = await createHarness();
    harness = h;
    const agent = await saveAgent(h, makeAgent({ name: "Editor" }));
    await h.tool("memory", { action: "append", text: "neue Notiz" }, { agent: agent.id });

    await expect(
      h.rpc("save", {
        id: agent.id,
        input: makeAgent({ name: "Umbenannt", memory: "" }),
        memoryBase: "",
      }),
    ).rejects.toThrow(/Gedächtnis wurde inzwischen geändert/);
    const afterConflict = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(afterConflict.name).toBe("Editor");
    expect(afterConflict.memory).toContain("neue Notiz");

    const saved = (await h.rpc("save", {
      id: agent.id,
      input: makeAgent({ name: "Umbenannt", memory: afterConflict.memory }),
      memoryBase: afterConflict.memory,
    })) as unknown as AgentView;
    expect(saved.name).toBe("Umbenannt");
    expect(saved.memory).toContain("neue Notiz");

    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const team = await saveTeam(h, "Alpha", [lead.id], lead.id);
    const leadSession = await teamSession(h, team.id);
    await h.rpc("setTeamBoard", { id: team.id, board: "Stand A", base: "" });
    await h.tool("team_board", { action: "append", text: "Stand B" }, { sessionID: leadSession, agent: lead.id });
    await expect(
      h.rpc("setTeamBoard", { id: team.id, board: "Veraltet", base: "Stand A" }),
    ).rejects.toThrow(/Team-Board wurde inzwischen geändert/);
    const board = (await h.rpc("getTeamBoard", { id: team.id })) as { board: string };
    expect(board.board).toContain("Stand B");
    expect(board.board).not.toContain("Veraltet");
  });

  it("refuses writes through symlinks that escape the data directory", async () => {
    const h = await createHarness();
    harness = h;
    const agent = await saveAgent(h, makeAgent({ name: "Symlink" }));
    const outside = await fs.mkdtemp(path.join(h.root, "outside-"));
    try {
      const memoryPath = path.join(h.dataDir, "memory");
      await fs.rm(memoryPath, { recursive: true, force: true });
      await fs.symlink(outside, memoryPath);
      await expect(
        h.tool("memory", { action: "append", text: "geheim" }, { agent: agent.id }),
      ).rejects.toThrow(/Symlink/);
      await expect(fs.access(path.join(outside, `${agent.id}.md`))).rejects.toThrow();
    } finally {
      await fs.rm(outside, { recursive: true, force: true });
    }
  });

  it("surfaces failed directory moves and keeps stored team/agent directories unchanged", async () => {
    const h = await createHarness();
    harness = h;
    const otherDir = path.join(h.root, "other");
    await fs.mkdir(otherDir, { recursive: true });

    const agent = await saveAgent(h, makeAgent({ name: "Mover" }));
    const agentSession = ((await h.rpc("ensureSession", { id: agent.id })) as { sessionID: string }).sessionID;
    h.failNextSessionMove(agentSession, new Error("Verschieben kaputt"));
    await expect(
      saveExisting(h, agent.id, makeAgent({ name: "Mover", directory: otherDir })),
    ).rejects.toThrow(/neuen Arbeitsordner/);
    const afterAgent = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(afterAgent.directory).not.toBe(otherDir);

    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const team = await saveTeam(h, "Alpha", [lead.id], lead.id);
    const teamChat = await teamSession(h, team.id);
    h.failNextSessionMove(teamChat, new Error("Verschieben kaputt"));
    await expect(
      h.rpc("saveTeam", {
        id: team.id,
        input: { name: "Alpha", memberIDs: [lead.id], leadID: lead.id, directory: otherDir },
      }),
    ).rejects.toThrow(/neuen Arbeitsordner/);
    const listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.teams[0].directory).not.toBe(otherDir);
    expect(listed.teams[0].sessionDirectory).not.toBe(otherDir);
  });
});

describe("symlink boundary checks for reads and deletes (K9)", () => {
  it("blocks symlinked memory, skills and teams paths without touching outside files", async () => {
    const h = await createHarness();
    harness = h;
    const agent = await saveAgent(h, makeAgent({ name: "Symlink" }));
    const team = await saveTeam(h, "Alpha", [agent.id], agent.id);
    await teamSession(h, team.id);
    const outside = await fs.mkdtemp(path.join(h.root, "outside-"));
    try {
      // Memory file symlink: reads, saves and agent removal must reject.
      const outsideMemory = path.join(outside, "memory.md");
      await fs.writeFile(outsideMemory, "extern geheim", "utf8");
      const memoryPath = path.join(h.dataDir, "memory", `${agent.id}.md`);
      await fs.rm(memoryPath, { force: true });
      await fs.symlink(outsideMemory, memoryPath);
      await expect(h.rpc("get", { id: agent.id })).rejects.toThrow(/Symlink/);
      await expect(h.tool("memory", { action: "read" }, { agent: agent.id })).rejects.toThrow(/Symlink/);
      await expect(
        h.rpc("save", {
          id: agent.id,
          input: makeAgent({ name: "Symlink", memory: "neu" }),
          memoryBase: "extern geheim",
        }),
      ).rejects.toThrow(/Symlink/);
      await expect(h.rpc("remove", { id: agent.id })).rejects.toThrow(/Symlink/);
      expect(await fs.readFile(outsideMemory, "utf8")).toBe("extern geheim");
      await fs.rm(memoryPath, { force: true });
      await fs.writeFile(memoryPath, "", "utf8");
      let listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.agents.some((item) => item.id === agent.id)).toBe(true);

      // Skills directory symlink: saving and agent removal must reject.
      const outsideSkills = path.join(outside, "skills");
      await fs.mkdir(outsideSkills, { recursive: true });
      const outsideSkillFile = path.join(outsideSkills, "keep.txt");
      await fs.writeFile(outsideSkillFile, "unversehrt", "utf8");
      const skillPath = path.join(h.dataDir, "skills", agent.id);
      await fs.rm(skillPath, { recursive: true, force: true });
      await fs.symlink(outsideSkills, skillPath);
      await expect(
        h.rpc("save", {
          id: agent.id,
          input: makeAgent({ name: "Symlink" }),
          memoryBase: "",
        }),
      ).rejects.toThrow(/Symlink/);
      await expect(h.rpc("remove", { id: agent.id })).rejects.toThrow(/Symlink/);
      expect(await fs.readFile(outsideSkillFile, "utf8")).toBe("unversehrt");
      listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.agents.some((item) => item.id === agent.id)).toBe(true);

      // Teams directory symlink: board read, team save and team removal must reject.
      const outsideTeams = path.join(outside, "teams");
      await fs.mkdir(outsideTeams, { recursive: true });
      const outsideBoard = path.join(outsideTeams, "BOARD.md");
      await fs.writeFile(outsideBoard, "externes Board", "utf8");
      const teamPath = path.join(h.dataDir, "teams", team.id);
      await fs.rm(teamPath, { recursive: true, force: true });
      await fs.symlink(outsideTeams, teamPath);
      await expect(h.rpc("getTeamBoard", { id: team.id })).rejects.toThrow(/Symlink/);
      await expect(
        h.rpc("saveTeam", {
          id: team.id,
          input: { name: "Alpha", memberIDs: [agent.id], leadID: agent.id },
        }),
      ).rejects.toThrow(/Symlink/);
      await expect(h.rpc("removeTeam", { id: team.id })).rejects.toThrow(/Symlink/);
      expect(await fs.readFile(outsideBoard, "utf8")).toBe("externes Board");
      listed = (await h.rpc("list")) as unknown as ListResult;
      expect(listed.teams.some((item) => item.id === team.id)).toBe(true);
    } finally {
      await fs.rm(outside, { recursive: true, force: true });
    }
  });
});

describe("rollback on partial multi-step changes (W29)", () => {
  it("reverts earlier team handoffs when a later handoff fails during agent removal", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const m1 = await saveAgent(h, makeAgent({ name: "M1" }));
    const m2 = await saveAgent(h, makeAgent({ name: "M2" }));
    const alpha = await saveTeam(h, "Alpha", [lead.id, m1.id], lead.id);
    const beta = await saveTeam(h, "Beta", [lead.id, m2.id], lead.id);
    const alphaSession = await teamSession(h, alpha.id);
    const betaSession = await teamSession(h, beta.id);

    h.failNextSwitchAgent(betaSession, new Error("Wechsel kaputt"));
    await expect(h.rpc("remove", { id: lead.id })).rejects.toThrow(/Teamchat/);
    expect(h.sessions.get(alphaSession)?.agent).toBe(lead.id);
    expect(h.sessions.get(betaSession)?.agent).toBe(lead.id);
    const listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.agents.some((agent) => agent.id === lead.id)).toBe(true);
    expect(listed.teams.find((team) => team.id === alpha.id)?.leadID).toBe(lead.id);
    expect(listed.teams.find((team) => team.id === beta.id)?.leadID).toBe(lead.id);
  });

  it("reverts a lead switch when moving the team chat fails", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const next = await saveAgent(h, makeAgent({ name: "Next" }));
    const team = await saveTeam(h, "Alpha", [lead.id, next.id], lead.id);
    const sessionID = await teamSession(h, team.id);
    const otherDir = path.join(h.root, "other");
    await fs.mkdir(otherDir, { recursive: true });

    h.failNextSessionMove(sessionID, new Error("Move kaputt"));
    await expect(
      h.rpc("saveTeam", {
        id: team.id,
        input: { name: "Alpha", memberIDs: [lead.id, next.id], leadID: next.id, directory: otherDir },
      }),
    ).rejects.toThrow(/Arbeitsordner/);
    expect(h.sessions.get(sessionID)?.agent).toBe(lead.id);
    const listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.teams[0].leadID).toBe(lead.id);
    expect(listed.teams[0].directory).not.toBe(otherDir);
    expect(listed.teams[0].sessionDirectory).not.toBe(otherDir);
  });

  it("reverts the session move when deleting the old routine fails during agent save", async () => {
    const h = await createHarness();
    harness = h;
    const created = await saveAgent(h, makeAgent({ name: "Mover", routine: makeRoutine() }));
    const sessionID = created.sessionID!;
    const beforeLocation = h.sessions.get(sessionID)?.location.directory;
    const otherDir = path.join(h.root, "other");
    await fs.mkdir(otherDir, { recursive: true });

    h.failNextAutomationDelete(new Error("Löschen kaputt"));
    await expect(
      saveExisting(
        h,
        created.id,
        makeAgent({ name: "Mover", routine: makeRoutine(true, "5 5 * * *"), directory: otherDir }),
      ),
    ).rejects.toThrow(/entfernt/);
    const after = (await h.rpc("get", { id: created.id })) as unknown as AgentView;
    expect(after.directory).toBe(created.directory);
    expect(after.sessionDirectory).toBe(created.sessionDirectory);
    expect(after.routine?.automationId).toBe(created.routine?.automationId);
    expect(h.automations.has(created.routine!.automationId!)).toBe(true);
    expect(h.sessions.get(sessionID)?.location.directory).toBe(beforeLocation);
  });
});

describe("resource-specific not-found detection (W32)", () => {
  it("does not treat an ambiguous 404 as a missing session", async () => {
    const h = await createHarness();
    harness = h;
    const agent = await saveAgent(h, makeAgent({ name: "Chat" }));
    await h.rpc("ensureSession", { id: agent.id });
    const created = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(created.sessionID).toBeTruthy();
    const ambiguous = Object.assign(new Error("session message not found"), { status: 404 });
    h.failNextSessionGet(created.sessionID!, ambiguous);
    await expect(h.rpc("newChat", { id: created.id })).rejects.toThrow(/Chat konnte nicht geprüft werden/);
    const after = (await h.rpc("get", { id: created.id })) as unknown as AgentView;
    expect(after.sessionID).toBe(created.sessionID);
    expect(after.previousSessions).toEqual(created.previousSessions);

    const missing = Object.assign(new Error("Session not found"), { status: 404 });
    h.failNextSessionGet(created.sessionID!, missing);
    const next = (await h.rpc("newChat", { id: created.id })) as { sessionID: string };
    expect(next.sessionID).not.toBe(created.sessionID);
    const afterNext = (await h.rpc("get", { id: created.id })) as unknown as AgentView;
    expect(afterNext.sessionID).toBe(next.sessionID);
  });
});

describe("routine persistence failure compensation (K12)", () => {
  async function replaceAgentsWithDirectory(h: Harness, agentsPath: string) {
    await fs.rm(agentsPath, { force: true });
    await fs.mkdir(agentsPath, { recursive: true });
  }

  async function readJournals(h: Harness): Promise<Array<{ name: string; text: string; journal: any }>> {
    const dir = path.join(h.dataDir, "routine-journals");
    let entries: string[] = [];
    try {
      entries = await fs.readdir(dir);
    } catch {
      return [];
    }
    const result: Array<{ name: string; text: string; journal: any }> = [];
    for (const name of entries.filter((entry) => entry.endsWith(".json"))) {
      const text = await fs.readFile(path.join(dir, name), "utf8");
      result.push({ name, text, journal: JSON.parse(text) });
    }
    return result;
  }

  function journalFiles(h: Harness, journals: Array<{ name: string; text: string }>): Record<string, string> {
    const files: Record<string, string> = {};
    for (const journal of journals) files[`routine-journals/${journal.name}`] = journal.text;
    return files;
  }

  it("keeps the journal and leaked automation after a failed newChat persist and adopts it on restart (K12)", async () => {
    const h = await createHarness();
    const created = await saveAgent(h, makeAgent({ name: "Chatter", routine: makeRoutine() }));
    const oldAutomation = created.routine?.automationId;
    expect(oldAutomation).toBeTruthy();
    const agentsPath = path.join(h.dataDir, "agents.json");
    const originalAgents = await fs.readFile(agentsPath, "utf8");

    h.setAutomationCreateHook(() => replaceAgentsWithDirectory(h, agentsPath));
    // First delete (old automation) succeeds; the cleanup delete of the replacement fails.
    h.failAutomationDeleteAfter(1, new Error("Aufräumen kaputt"));
    await expect(h.rpc("newChat", { id: created.id })).rejects.toThrow(/Chat konnte nicht gespeichert werden/);

    const journals = await readJournals(h);
    expect(journals).toHaveLength(1);
    const journal = journals[0].journal;
    const leakedID = String(journal.newAutomationId ?? "");
    expect(leakedID).toBeTruthy();
    expect(leakedID).not.toBe(oldAutomation);
    expect(h.automations.has(leakedID)).toBe(true);
    expect(h.automations.get(leakedID)?.status).toBe("active");
    const view = (await h.rpc("get", { id: created.id })) as unknown as AgentView;
    expect(view.routine?.automationId).toBe(leakedID);
    expect(view.sessionID).not.toBe(created.sessionID);
    expect(journal.newRecord.sessionID).toBe(view.sessionID);

    // Simulate a restart with the old agents.json, the journal and the leftover automation.
    const leftover = JSON.parse(JSON.stringify(h.automations.get(leakedID)));
    const sessions = Array.from(h.sessions.values()).map((item) => JSON.parse(JSON.stringify(item)));
    await h.cleanup();
    const h2 = await createHarness({
      files: { "agents.json": originalAgents, ...journalFiles(h, journals) },
      automations: [leftover],
      sessions,
    });
    harness = h2;
    const reloaded = (await h2.rpc("get", { id: created.id })) as unknown as AgentView;
    expect(reloaded.routine?.automationId).toBe(leakedID);
    expect(reloaded.routine?.enabled).toBe(true);
    expect(reloaded.sessionID).toBe(view.sessionID);
    expect(reloaded.previousSessions).toEqual([created.sessionID]);
    expect(reloaded.sessionDirectory).toBe(view.sessionDirectory);
    expect(h2.automations.size).toBe(1);
    expect(h2.deletedAutomations).toHaveLength(0);
    await expect(fs.access(path.join(h2.dataDir, "routine-journals", journals[0].name))).rejects.toThrow();
  });

  it("restores an existing routine when newChat persist fails but cleanup succeeds (K12/W41)", async () => {
    const h = await createHarness();
    harness = h;
    const created = await saveAgent(h, makeAgent({ name: "Chatter", routine: makeRoutine() }));
    const agentsPath = path.join(h.dataDir, "agents.json");
    const originalAgents = await fs.readFile(agentsPath, "utf8");
    let creates = 0;
    h.setAutomationCreateHook(async () => {
      creates += 1;
      if (creates === 1) {
        await replaceAgentsWithDirectory(h, agentsPath);
      } else {
        // Second create is the compensation of the old routine: repair agents.json again.
        await fs.rm(agentsPath, { recursive: true, force: true });
        await fs.writeFile(agentsPath, originalAgents, "utf8");
      }
    });

    await expect(h.rpc("newChat", { id: created.id })).rejects.toThrow(/Chat konnte nicht gespeichert werden/);
    const after = (await h.rpc("get", { id: created.id })) as unknown as AgentView;
    expect(after.sessionID).toBe(created.sessionID);
    expect(after.previousSessions).toEqual(created.previousSessions);
    expect(after.routine?.enabled).toBe(true);
    expect(after.routine?.automationId).toBeTruthy();
    expect(after.routine?.automationId).not.toBe(created.routine?.automationId);
    expect(h.automations.size).toBe(1);
    expect(h.automations.get(after.routine!.automationId!)?.action?.to?.session).toBe(created.sessionID);
    expect(await readJournals(h)).toHaveLength(0);
    const persisted = JSON.parse(await fs.readFile(agentsPath, "utf8"));
    const stored = persisted.agents.find((item: any) => item.id === created.id);
    expect(stored.routine.enabled).toBe(true);
    expect(stored.routine.automationId).toBe(after.routine?.automationId);
    expect(stored.sessionID).toBe(created.sessionID);
  });

  it("compensates a failed normal save and keeps the journal when cleanup delete fails (K12)", async () => {
    const h = await createHarness();
    harness = h;
    const agent = await saveAgent(h, makeAgent({ name: "Saver" }));
    const agentsPath = path.join(h.dataDir, "agents.json");

    // Cleanup succeeds: no routine remains, no journal, no automation.
    h.setAutomationCreateHook(() => replaceAgentsWithDirectory(h, agentsPath));
    await expect(
      saveExisting(h, agent.id, makeAgent({ name: "Saver", routine: makeRoutine() })),
    ).rejects.toThrow(/Speichern fehlgeschlagen/);
    let after = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(after.routine).toBeNull();
    expect(h.automations.size).toBe(0);
    expect(await readJournals(h)).toHaveLength(0);

    // Start a fresh harness for the cleanup-delete-failure scenario.
    await h.cleanup();
    const h2 = await createHarness();
    harness = h2;
    const agent2 = await saveAgent(h2, makeAgent({ name: "Saver2" }));
    const agentsPath2 = path.join(h2.dataDir, "agents.json");
    const originalAgents = await fs.readFile(agentsPath2, "utf8");
    h2.setAutomationCreateHook(() => replaceAgentsWithDirectory(h2, agentsPath2));
    h2.failNextAutomationDelete(new Error("Löschen kaputt"));
    await expect(
      saveExisting(h2, agent2.id, makeAgent({ name: "Saver2", routine: makeRoutine() })),
    ).rejects.toThrow(/Speichern fehlgeschlagen/);

    const journals = await readJournals(h2);
    expect(journals).toHaveLength(1);
    const journal = journals[0].journal;
    const leakedID = String(journal.newAutomationId ?? "");
    expect(leakedID).toBeTruthy();
    expect(h2.automations.has(leakedID)).toBe(true);
    const view = (await h2.rpc("get", { id: agent2.id })) as unknown as AgentView;
    expect(view.routine?.automationId).toBe(leakedID);
    expect(view.routine?.enabled).toBe(true);

    const leftover = JSON.parse(JSON.stringify(h2.automations.get(leakedID)));
    const sessions2 = Array.from(h2.sessions.values()).map((item) => JSON.parse(JSON.stringify(item)));
    await h2.cleanup();
    const h3 = await createHarness({
      files: { "agents.json": originalAgents, ...journalFiles(h2, journals) },
      automations: [leftover],
      sessions: sessions2,
    });
    harness = h3;
    const reloaded = (await h3.rpc("get", { id: agent2.id })) as unknown as AgentView;
    expect(reloaded.routine?.automationId).toBe(leakedID);
    expect(reloaded.routine?.enabled).toBe(true);
    expect(h3.automations.size).toBe(1);
    expect(h3.deletedAutomations).toHaveLength(0);
    expect(await readJournals(h3)).toHaveLength(0);
  });
});

describe("memory and routine consistency (W34/W35)", () => {
  it("leaves memory and session unchanged when a routine change fails before memory is written (W34)", async () => {
    const h = await createHarness();
    harness = h;
    const created = await saveAgent(
      h,
      makeAgent({ name: "Gedächtnis", routine: makeRoutine(), memory: "Alter Stand" }),
    );
    const oldAutomation = created.routine?.automationId;
    h.failNextAutomationDelete(new Error("Löschen kaputt"));
    await expect(
      saveExisting(
        h,
        created.id,
        makeAgent({ name: "Gedächtnis", routine: makeRoutine(true, "0 6 * * *"), memory: "Neuer Stand" }),
      ),
    ).rejects.toThrow(/Löschen kaputt/);

    const after = (await h.rpc("get", { id: created.id })) as unknown as AgentView;
    expect(after.memory).toBe("Alter Stand");
    expect(after.memory).not.toContain("Neuer Stand");
    expect(after.routine?.automationId).toBe(oldAutomation);
    expect(after.sessionID).toBe(created.sessionID);
    const memoryText = await fs.readFile(path.join(h.dataDir, "memory", `${created.id}.md`), "utf8");
    expect(memoryText).toBe("Alter Stand");
    expect(h.automations.has(oldAutomation!)).toBe(true);
  });

  it("keeps chat history, routine and disk state unchanged when session creation fails in newChat (W35)", async () => {
    const h = await createHarness();
    const created = await saveAgent(h, makeAgent({ name: "Chatter", routine: makeRoutine() }));
    const oldAutomation = created.routine?.automationId;
    const agentsPath = path.join(h.dataDir, "agents.json");
    const agentsBefore = await fs.readFile(agentsPath, "utf8");

    h.failNextSessionCreate(new Error("Session kaputt"));
    await expect(h.rpc("newChat", { id: created.id })).rejects.toThrow(/Session kaputt/);
    const after = (await h.rpc("get", { id: created.id })) as unknown as AgentView;
    expect(after.sessionID).toBe(created.sessionID);
    expect(after.sessionDirectory).toBe(created.sessionDirectory);
    expect(after.previousSessions).toEqual(created.previousSessions);
    expect(after.routine?.automationId).toBe(oldAutomation);
    expect(h.automations.size).toBe(1);
    expect(await fs.readFile(agentsPath, "utf8")).toBe(agentsBefore);

    const leftover = Array.from(h.automations.values()).map((item) => JSON.parse(JSON.stringify(item)));
    await h.cleanup();
    const h2 = await createHarness({
      files: { "agents.json": agentsBefore },
      automations: leftover,
    });
    harness = h2;
    const reloaded = (await h2.rpc("get", { id: created.id })) as unknown as AgentView;
    expect(reloaded.sessionID).toBe(created.sessionID);
    expect(reloaded.sessionDirectory).toBe(created.sessionDirectory);
    expect(reloaded.previousSessions).toEqual(created.previousSessions);
    expect(reloaded.routine?.automationId).toBe(oldAutomation);
    expect(h2.automations.size).toBe(1);
  });
});

describe("visible rollback failures (W36)", () => {
  it("reports a failed rollback of the first team handoff with the actual session state", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const m1 = await saveAgent(h, makeAgent({ name: "M1" }));
    const m2 = await saveAgent(h, makeAgent({ name: "M2" }));
    const alpha = await saveTeam(h, "Alpha", [lead.id, m1.id], lead.id);
    const beta = await saveTeam(h, "Beta", [lead.id, m2.id], lead.id);
    const alphaSession = await teamSession(h, alpha.id);
    const betaSession = await teamSession(h, beta.id);

    h.failNextSwitchAgent(betaSession, new Error("Wechsel kaputt"));
    h.setSwitchAgentHook(async ({ sessionID }) => {
      if (sessionID === betaSession) h.sessions.delete(alphaSession);
    });
    let message = "";
    try {
      await h.rpc("remove", { id: lead.id });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toMatch(/Rücknahme fehlgeschlagen/);
    expect(message).toMatch(/Session nicht abfragbar|Session-Agent/);
    const listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.agents.some((agent) => agent.id === lead.id)).toBe(true);
  });

  it("reports a failed lead rollback together with the actual session state when moving a team fails", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const next = await saveAgent(h, makeAgent({ name: "Next" }));
    const team = await saveTeam(h, "Alpha", [lead.id, next.id], lead.id);
    const sessionID = await teamSession(h, team.id);
    const otherDir = path.join(h.root, "other");
    await fs.mkdir(otherDir, { recursive: true });

    h.failNextSessionMove(sessionID, new Error("Move kaputt"));
    h.setSwitchAgentHook(async ({ agent }) => {
      if (agent === lead.id) throw new Error("Rückwechsel kaputt");
    });
    let message = "";
    try {
      await h.rpc("saveTeam", {
        id: team.id,
        input: { name: "Alpha", memberIDs: [lead.id, next.id], leadID: next.id, directory: otherDir },
      });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toMatch(/Rücknahme des Lead-Wechsels fehlgeschlagen/);
    expect(message).toMatch(new RegExp(`Session-Agent: ${next.id}`));
    const listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.teams[0].leadID).toBe(lead.id);
  });

  it("reports a failed move rollback after an automation deletion failure with the actual session state", async () => {
    const h = await createHarness();
    harness = h;
    const created = await saveAgent(h, makeAgent({ name: "Mover", routine: makeRoutine() }));
    const sessionID = created.sessionID!;
    const otherDir = path.join(h.root, "other");
    await fs.mkdir(otherDir, { recursive: true });
    let moveCalls = 0;
    h.setSessionMoveHook(async () => {
      moveCalls += 1;
      if (moveCalls === 2) throw new Error("Rückmove kaputt");
    });
    h.failNextAutomationDelete(new Error("Löschen kaputt"));
    let message = "";
    try {
      await saveExisting(
        h,
        created.id,
        makeAgent({ name: "Mover", routine: makeRoutine(true, "5 5 * * *"), directory: otherDir }),
      );
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toMatch(/Rückverschieben in den alten Arbeitsordner fehlgeschlagen/);
    expect(message).toMatch(/Rückmove kaputt/);
    expect(message).toMatch(new RegExp(`Session-Agent: ${created.id}`));
    expect(message).toContain(otherDir);
    expect(h.sessions.get(sessionID)?.location.directory).toBe(otherDir);
    expect(h.automations.has(created.routine!.automationId!)).toBe(true);
  });
});

describe("late delegation stop (W37)", () => {
  it("adopts no board result when stopTeam runs during the final context fetch", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const member = await saveAgent(h, makeAgent({ name: "Member" }));
    const team = await saveTeam(h, "Alpha", [lead.id, member.id], lead.id);
    const leadSession = await teamSession(h, team.id);

    let contextCalls = 0;
    h.setPromptHandler(async (session) => {
      if (session.agent === member.id) h.addAssistantMessage(session, "Spätes Ergebnis");
    });
    h.setSessionContextHook(async () => {
      contextCalls += 1;
      if (contextCalls === 2) await h.rpc("stopTeam", { id: team.id });
    });
    const result = await h.tool(
      "team_delegate",
      { member: "Member", task: "Spät stoppen" },
      { sessionID: leadSession, agent: lead.id, messageID: "run-late-context" },
    );
    expect(result.content).toMatch(/abgebrochen/);
    const board = (await h.rpc("getTeamBoard", { id: team.id })) as { board: string };
    expect(board.board).not.toContain("Spätes Ergebnis");
    expect(h.removedSessions.length).toBeGreaterThan(0);
  });

  it("adopts no board result when stopTeam runs during member session cleanup", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const member = await saveAgent(h, makeAgent({ name: "Member" }));
    const team = await saveTeam(h, "Alpha", [lead.id, member.id], lead.id);
    const leadSession = await teamSession(h, team.id);

    h.setPromptHandler(async (session) => {
      if (session.agent === member.id) h.addAssistantMessage(session, "Spätes Ergebnis");
    });
    let stopped = false;
    h.setSessionRemoveHook(async () => {
      if (stopped) return;
      stopped = true;
      await h.rpc("stopTeam", { id: team.id });
    });
    const result = await h.tool(
      "team_delegate",
      { member: "Member", task: "Beim Aufräumen stoppen" },
      { sessionID: leadSession, agent: lead.id, messageID: "run-late-remove" },
    );
    expect(result.content).toMatch(/abgebrochen/);
    const board = (await h.rpc("getTeamBoard", { id: team.id })) as { board: string };
    expect(board.board).not.toContain("Spätes Ergebnis");
    expect(h.removedSessions.length).toBeGreaterThan(0);
  });

  it("surfaces failed interrupt calls from stopTeam", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const member = await saveAgent(h, makeAgent({ name: "Member" }));
    const team = await saveTeam(h, "Alpha", [lead.id, member.id], lead.id);
    const leadSession = await teamSession(h, team.id);

    h.failNextInterrupt(new Error("Interrupt kaputt"));
    let message = "";
    try {
      await h.rpc("stopTeam", { id: team.id });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toMatch(/nicht vollständig gestoppt/);
    expect(message).toContain("Interrupt kaputt");
    expect(message).toContain(leadSession);
  });
});

describe("cross-team symlink isolation (W38)", () => {
  it("rejects cross-team board symlinks for reads, writes, saves and removals without touching foreign content", async () => {
    const h = await createHarness();
    harness = h;
    const leadA = await saveAgent(h, makeAgent({ name: "Lead A" }));
    const leadB = await saveAgent(h, makeAgent({ name: "Lead B" }));
    const teamA = await saveTeam(h, "Alpha", [leadA.id], leadA.id);
    const teamB = await saveTeam(h, "Beta", [leadB.id], leadB.id);
    await teamSession(h, teamA.id);
    await teamSession(h, teamB.id);
    await h.rpc("setTeamBoard", { id: teamA.id, board: "Eigenes Board A", base: "" });
    await h.rpc("setTeamBoard", { id: teamB.id, board: "Fremdes Board B", base: "" });

    const boardA = path.join(h.dataDir, "teams", teamA.id, "BOARD.md");
    const boardB = path.join(h.dataDir, "teams", teamB.id, "BOARD.md");
    await fs.rm(boardA, { force: true });
    await fs.symlink(boardB, boardA);

    await expect(h.rpc("getTeamBoard", { id: teamA.id })).rejects.toThrow(/Symlink/);
    await expect(
      h.rpc("setTeamBoard", { id: teamA.id, board: "Überschrieben", base: "" }),
    ).rejects.toThrow(/Symlink/);
    await expect(
      h.rpc("saveTeam", {
        id: teamA.id,
        input: { name: "Alpha Neu", memberIDs: [leadA.id], leadID: leadA.id },
      }),
    ).rejects.toThrow(/Symlink/);
    await expect(h.rpc("removeTeam", { id: teamA.id })).rejects.toThrow(/Symlink/);
    const leadSession = await teamSession(h, teamA.id);
    await expect(
      h.tool("team_board", { action: "append", text: "Fremd" }, { sessionID: leadSession, agent: leadA.id }),
    ).rejects.toThrow(/Symlink/);

    expect(await fs.readFile(boardB, "utf8")).toBe("Fremdes Board B");
    const listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.teams.some((team) => team.id === teamA.id)).toBe(true);
    expect(listed.teams.find((team) => team.id === teamA.id)?.name).toBe("Alpha");
    const board = (await h.rpc("getTeamBoard", { id: teamB.id })) as { board: string };
    expect(board.board).toBe("Fremdes Board B");
  });
});

describe("memory is never duplicated in agents.json (W39)", () => {
  it("omits memory from agents.json when saving, replacing or clearing memory", async () => {
    const h = await createHarness();
    harness = h;
    const agentsPath = path.join(h.dataDir, "agents.json");
    const saved = await saveAgent(h, makeAgent({ name: "Memorybot", memory: "Erste Geheimnotiz" }));
    let raw = await fs.readFile(agentsPath, "utf8");
    let stored = JSON.parse(raw).agents.find((item: any) => item.id === saved.id);
    expect(stored).not.toHaveProperty("memory");
    expect(raw).not.toContain("Erste Geheimnotiz");

    await saveExisting(h, saved.id, makeAgent({ name: "Memorybot", memory: "Zweite Notiz" }));
    raw = await fs.readFile(agentsPath, "utf8");
    stored = JSON.parse(raw).agents.find((item: any) => item.id === saved.id);
    expect(stored).not.toHaveProperty("memory");
    expect(raw).not.toContain("Erste Geheimnotiz");
    expect(raw).not.toContain("Zweite Notiz");
    expect(((await h.rpc("get", { id: saved.id })) as unknown as AgentView).memory).toBe("Zweite Notiz");

    await saveExisting(h, saved.id, makeAgent({ name: "Memorybot", memory: "" }));
    raw = await fs.readFile(agentsPath, "utf8");
    stored = JSON.parse(raw).agents.find((item: any) => item.id === saved.id);
    expect(stored).not.toHaveProperty("memory");
    expect(raw).not.toContain("Erste Geheimnotiz");
    expect(raw).not.toContain("Zweite Notiz");
    expect(((await h.rpc("get", { id: saved.id })) as unknown as AgentView).memory).toBe("");
  });

  it("strips a legacy memory field when loading and saving an old agents.json", async () => {
    const legacy = {
      ...makeAgent({ name: "Legacy", memory: "Alte Geheimnotiz" }),
      id: "bot-legacy-1",
      created: 1,
      updated: 1,
      sessionID: null,
      sessionDirectory: null,
      previousSessions: [],
      routine: null,
    };
    const h = await createHarness({
      files: { "agents.json": JSON.stringify({ version: 1, agents: [legacy] }) },
    });
    harness = h;
    const view = (await h.rpc("get", { id: "bot-legacy-1" })) as unknown as AgentView;
    expect(view.memory).toBe("");
    await saveExisting(h, "bot-legacy-1", makeAgent({ name: "Legacy" }));
    const raw = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
    expect(raw).not.toContain("Alte Geheimnotiz");
    expect(JSON.parse(raw).agents[0]).not.toHaveProperty("memory");
  });
});

describe("anchored not-found detection (W40)", () => {
  it("accepts only exact session not-found tags/codes and rejects longer or unknown 404s", async () => {
    const h = await createHarness();
    harness = h;
    const agent = await saveAgent(h, makeAgent({ name: "Chat" }));
    const first = ((await h.rpc("ensureSession", { id: agent.id })) as { sessionID: string }).sessionID;

    // Exact tag is accepted.
    h.failNextSessionGet(first, Object.assign(new Error("kaputt"), { status: 404, _tag: "SessionNotFound" }));
    const second = ((await h.rpc("ensureSession", { id: agent.id })) as { sessionID: string }).sessionID;
    expect(second).not.toBe(first);

    // Longer tag containing the same substring is rejected.
    h.failNextSessionGet(
      second,
      Object.assign(new Error("kaputt"), { status: 404, _tag: "SessionNotFoundButDifferent" }),
    );
    await expect(h.rpc("ensureSession", { id: agent.id })).rejects.toThrow(/Chat konnte nicht geprüft werden/);
    let after = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(after.sessionID).toBe(second);

    // Exact code is accepted.
    h.failNextSessionGet(second, Object.assign(new Error("kaputt"), { status: 404, code: "SESSION_NOT_FOUND" }));
    const third = ((await h.rpc("ensureSession", { id: agent.id })) as { sessionID: string }).sessionID;
    expect(third).not.toBe(second);

    // Longer code is rejected.
    h.failNextSessionGet(third, Object.assign(new Error("kaputt"), { status: 404, code: "SESSION_NOT_FOUND_EXTRA" }));
    await expect(h.rpc("ensureSession", { id: agent.id })).rejects.toThrow(/Chat konnte nicht geprüft werden/);

    // Exact tag with a non-404 status is rejected.
    h.failNextSessionGet(third, Object.assign(new Error("kaputt"), { status: 500, _tag: "SessionNotFound" }));
    await expect(h.rpc("ensureSession", { id: agent.id })).rejects.toThrow(/Chat konnte nicht geprüft werden/);

    // Subordinate and unknown 404 messages are rejected.
    h.failNextSessionGet(third, Object.assign(new Error("session message not found"), { status: 404 }));
    await expect(h.rpc("ensureSession", { id: agent.id })).rejects.toThrow(/Chat konnte nicht geprüft werden/);
    h.failNextSessionGet(third, Object.assign(new Error("something else not found"), { status: 404 }));
    await expect(h.rpc("ensureSession", { id: agent.id })).rejects.toThrow(/Chat konnte nicht geprüft werden/);
    after = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(after.sessionID).toBe(third);
  });

  it("accepts only exact automation not-found tags/codes when removing routines", async () => {
    const h = await createHarness();
    harness = h;

    const originalAutomationDelete = h.ctx.experimental.automation.delete;
    h.ctx.experimental.automation.delete = async ({ automationID }: any) => {
      h.automations.delete(automationID);
      throw Object.assign(new Error("weg"), { status: 404, _tag: "AutomationNotFound" });
    };
    const exactTagAgent = await saveAgent(h, makeAgent({ name: "TagOk", routine: makeRoutine() }));
    let view = (await saveExisting(
      h,
      exactTagAgent.id,
      makeAgent({ name: "TagOk", routine: makeRoutine(false) }),
    )) as AgentView;
    expect(view.routine?.enabled).toBe(false);
    expect(view.routine?.automationId).toBeNull();
    h.ctx.experimental.automation.delete = originalAutomationDelete;

    const longerTagAgent = await saveAgent(h, makeAgent({ name: "TagBad", routine: makeRoutine() }));
    const longerTagAutomation = longerTagAgent.routine?.automationId;
    h.failNextAutomationDelete(
      Object.assign(new Error("weg"), { status: 404, _tag: "AutomationNotFoundButDifferent" }),
    );
    await expect(
      saveExisting(h, longerTagAgent.id, makeAgent({ name: "TagBad", routine: makeRoutine(false) })),
    ).rejects.toThrow(/Routine konnte nicht entfernt werden/);
    view = (await h.rpc("get", { id: longerTagAgent.id })) as unknown as AgentView;
    expect(view.routine?.automationId).toBe(longerTagAutomation);
    expect(h.automations.has(longerTagAutomation!)).toBe(true);

    h.ctx.experimental.automation.delete = async ({ automationID }: any) => {
      h.automations.delete(automationID);
      throw Object.assign(new Error("weg"), { status: 404, code: "AUTOMATION_NOT_FOUND" });
    };
    const exactCodeAgent = await saveAgent(h, makeAgent({ name: "CodeOk", routine: makeRoutine() }));
    view = (await saveExisting(
      h,
      exactCodeAgent.id,
      makeAgent({ name: "CodeOk", routine: makeRoutine(false) }),
    )) as AgentView;
    expect(view.routine?.automationId).toBeNull();
    h.ctx.experimental.automation.delete = originalAutomationDelete;

    const longerCodeAgent = await saveAgent(h, makeAgent({ name: "CodeBad", routine: makeRoutine() }));
    const longerCodeAutomation = longerCodeAgent.routine?.automationId;
    h.failNextAutomationDelete(
      Object.assign(new Error("weg"), { status: 404, code: "AUTOMATION_NOT_FOUND_EXTRA" }),
    );
    await expect(
      saveExisting(h, longerCodeAgent.id, makeAgent({ name: "CodeBad", routine: makeRoutine(false) })),
    ).rejects.toThrow(/Routine konnte nicht entfernt werden/);
    view = (await h.rpc("get", { id: longerCodeAgent.id })) as unknown as AgentView;
    expect(view.routine?.automationId).toBe(longerCodeAutomation);
    expect(h.automations.has(longerCodeAutomation!)).toBe(true);
  });
});

describe("routine journal recovery, sessions and collaboration (K14/K15/W41/H17)", () => {
  it("recovers a never-persisted agent with its session, survives missing agents.json and avoids duplicates", async () => {
    const h = await createHarness();
    harness = h;
    const base = await saveAgent(h, makeAgent({ name: "Basis" }));
    const agentsPath = path.join(h.dataDir, "agents.json");
    const originalAgents = await fs.readFile(agentsPath, "utf8");

    // 1. New agent with routine: final persist fails and cleanup of the new automation fails too.
    h.setAutomationCreateHook(async () => {
      await fs.rm(agentsPath, { force: true });
      await fs.mkdir(agentsPath, { recursive: true });
    });
    h.failNextAutomationDelete(new Error("Aufräumen kaputt"));
    await expect(saveAgent(h, makeAgent({ name: "Geist", routine: makeRoutine() }))).rejects.toThrow(
      /Speichern fehlgeschlagen/,
    );

    const journals = await readJournalFiles(h);
    expect(Object.keys(journals)).toHaveLength(1);
    const journalName = Object.keys(journals)[0];
    const journal = JSON.parse(journals[journalName]);
    const leakedID = String(journal.newAutomationId ?? "");
    const ghostSession = String(journal.newRecord.sessionID ?? "");
    expect(journal.agentId).toBeTruthy();
    expect(leakedID).toBeTruthy();
    expect(ghostSession).toBeTruthy();
    expect(journal.createdRecord?.name).toBe("Geist");
    expect(h.automations.get(leakedID)?.status).toBe("active");
    expect(h.automations.get(leakedID)?.action?.to?.session).toBe(ghostSession);
    expect(h.sessions.has(ghostSession)).toBe(true);

    // The runtime list must not contain the new agent twice.
    let listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.agents.filter((agent) => agent.id === journal.agentId)).toHaveLength(1);

    // 2. Restore agents.json and save another agent while the repair journal is still open.
    await fs.rm(agentsPath, { recursive: true, force: true });
    await fs.writeFile(agentsPath, originalAgents, "utf8");
    await expect(
      saveExisting(h, journal.agentId, makeAgent({ name: "Geist", routine: makeRoutine() })),
    ).rejects.toThrow(/offenen Routine-Reparaturfall/);
    const second = await saveAgent(h, makeAgent({ name: "Zweiter" }));
    expect(second.id).toBeTruthy();
    expect(Object.keys(await readJournalFiles(h))).toContain(journalName);
    listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.agents.some((agent) => agent.id === base.id)).toBe(true);
    expect(listed.agents.some((agent) => agent.id === second.id)).toBe(true);
    expect(h.automations.has(leakedID)).toBe(true);

    // 3. Restart with the journal and the leftover automation/session.
    const persistedBeforeRestart = await fs.readFile(agentsPath, "utf8");
    const sessions = snapshotSessions(h);
    const automations = snapshotAutomations(h);
    await h.cleanup();
    harness = undefined;

    // Review 43: a field from a newer version has its only copy in the journal.
    journal.createdRecord.futureField = { a: 1 };
    const h2 = await createHarness({
      files: { "agents.json": persistedBeforeRestart, ...journals, [journalName]: JSON.stringify(journal) },
      automations,
      sessions,
    });
    harness = h2;
    const reloaded = (await h2.rpc("get", { id: journal.agentId })) as unknown as AgentView;
    expect(reloaded.name).toBe("Geist");
    expect(reloaded.routine?.enabled).toBe(true);
    expect(reloaded.routine?.automationId).toBe(leakedID);
    expect(reloaded.sessionID).toBe(ghostSession);
    expect(reloaded.sessionDirectory).toBe(journal.newRecord.sessionDirectory);
    expect(reloaded.previousSessions).toEqual([]);
    expect(h2.automations.get(leakedID)?.action?.to?.session).toBe(ghostSession);
    expect(h2.automations.size).toBe(1);
    expect(Object.keys(await readJournalFiles(h2))).toHaveLength(0);

    // Ensure the restored chat exists and no additional session/automation is created.
    const ensured = (await h2.rpc("ensureSession", { id: journal.agentId })) as { sessionID: string };
    expect(ensured.sessionID).toBe(ghostSession);
    expect(h2.createdSessions).toHaveLength(0);

    const resaved = await saveExisting(h2, journal.agentId, makeAgent({ name: "Geist", routine: makeRoutine() }));
    expect(resaved.routine?.automationId).toBe(leakedID);
    expect(h2.createdAutomations).toHaveLength(0);
    expect(h2.automations.size).toBe(1);
    const postResaveDirectory = resaved.sessionDirectory;
    const persistedAfterRecovery = JSON.parse(await fs.readFile(path.join(h2.dataDir, "agents.json"), "utf8"));
    const storedGhosts = persistedAfterRecovery.agents.filter((item: any) => item.id === journal.agentId);
    expect(storedGhosts).toHaveLength(1);
    expect(storedGhosts[0].futureField).toEqual({ a: 1 });
    expect(storedGhosts[0]).not.toHaveProperty("memory");
    expect(storedGhosts[0].routine.automationId).toBe(leakedID);
    expect(storedGhosts[0].sessionID).toBe(ghostSession);
    expect(storedGhosts[0].routine.enabled).toBe(true);

    // 4. Second restart without journal keeps the same consistent state.
    const agentsAfterRecovery = await fs.readFile(path.join(h2.dataDir, "agents.json"), "utf8");
    const sessions2 = snapshotSessions(h2);
    const automations2 = snapshotAutomations(h2);
    await h2.cleanup();
    harness = undefined;
    const h3 = await createHarness({
      files: { "agents.json": agentsAfterRecovery },
      automations: automations2,
      sessions: sessions2,
    });
    harness = h3;
    const reloadedAgain = (await h3.rpc("get", { id: journal.agentId })) as unknown as AgentView;
    expect(reloadedAgain.routine?.automationId).toBe(leakedID);
    expect(reloadedAgain.routine?.enabled).toBe(true);
    expect(reloadedAgain.sessionID).toBe(ghostSession);
    expect(reloadedAgain.sessionDirectory).toBe(postResaveDirectory);
    expect(reloadedAgain.previousSessions).toEqual([]);
    expect(h3.automations.size).toBe(1);
    expect(h3.createdAutomations).toHaveLength(0);
    await h3.cleanup();
    harness = undefined;

    // 5. Restart with agents.json completely missing still adopts the journaled new agent.
    const h4 = await createHarness({
      files: { ...journals },
      automations: [{ ...(automations.find((item) => item.id === leakedID) as Record<string, any>) }],
      sessions,
    });
    harness = h4;
    const fromMissingFile = (await h4.rpc("get", { id: journal.agentId })) as unknown as AgentView;
    expect(fromMissingFile.routine?.automationId).toBe(leakedID);
    expect(fromMissingFile.routine?.enabled).toBe(true);
    expect(fromMissingFile.sessionID).toBe(ghostSession);
    expect(fromMissingFile.sessionDirectory).toBe(journal.newRecord.sessionDirectory);
    expect(h4.automations.size).toBe(1);
    expect(Object.keys(await readJournalFiles(h4))).toHaveLength(0);
    const generatedAgents = JSON.parse(await fs.readFile(path.join(h4.dataDir, "agents.json"), "utf8"));
    expect(generatedAgents.agents.filter((item: any) => item.id === journal.agentId)).toHaveLength(1);
  });

  it("restores automation and session together on newChat persist failure and keeps history consistent (K15)", async () => {
    const h = await createHarness();
    const created = await saveAgent(h, makeAgent({ name: "Chatter", routine: makeRoutine() }));
    const oldAutomation = String(created.routine?.automationId);
    const oldSession = String(created.sessionID);
    const agentsPath = path.join(h.dataDir, "agents.json");
    const originalAgents = await fs.readFile(agentsPath, "utf8");

    h.setAutomationCreateHook(async () => {
      await fs.rm(agentsPath, { force: true });
      await fs.mkdir(agentsPath, { recursive: true });
    });
    // First delete (old automation) succeeds; cleanup delete of replacement fails.
    h.failAutomationDeleteAfter(1, new Error("Aufräumen kaputt"));
    await expect(h.rpc("newChat", { id: created.id })).rejects.toThrow(/Chat konnte nicht gespeichert werden/);

    const journals = await readJournalFiles(h);
    expect(Object.keys(journals)).toHaveLength(1);
    const journal = JSON.parse(Object.values(journals)[0]);
    const newAutomation = String(journal.newAutomationId ?? "");
    const newSession = String(journal.newRecord.sessionID ?? "");
    expect(newAutomation).toBeTruthy();
    expect(newSession).toBeTruthy();
    expect(newSession).not.toBe(oldSession);
    expect(journal.newRecord.previousSessions).toEqual([oldSession]);
    const view = (await h.rpc("get", { id: created.id })) as unknown as AgentView;
    expect(view.sessionID).toBe(newSession);
    expect(view.previousSessions).toEqual([oldSession]);
    expect(view.routine?.automationId).toBe(newAutomation);
    expect(h.automations.get(newAutomation)?.action?.to?.session).toBe(newSession);

    const sessions = snapshotSessions(h);
    const automations = snapshotAutomations(h);
    await h.cleanup();
    harness = undefined;

    const h2 = await createHarness({
      files: { "agents.json": originalAgents, ...journals },
      automations,
      sessions,
    });
    harness = h2;
    const reloaded = (await h2.rpc("get", { id: created.id })) as unknown as AgentView;
    expect(reloaded.sessionID).toBe(newSession);
    expect(reloaded.sessionDirectory).toBe(view.sessionDirectory);
    expect(reloaded.previousSessions).toEqual([oldSession]);
    expect(reloaded.previousSessions.filter((id) => id === oldSession)).toHaveLength(1);
    expect(reloaded.routine?.automationId).toBe(newAutomation);
    expect(reloaded.routine?.enabled).toBe(true);
    expect(h2.automations.get(newAutomation)?.action?.to?.session).toBe(newSession);
    expect(h2.automations.has(oldAutomation)).toBe(false);
    expect(h2.automations.size).toBe(1);
    expect(Object.keys(await readJournalFiles(h2))).toHaveLength(0);

    const ensured = (await h2.rpc("ensureSession", { id: created.id })) as { sessionID: string };
    expect(ensured.sessionID).toBe(newSession);
    expect(h2.createdSessions).toHaveLength(0);

    const resaved = await saveExisting(h2, created.id, makeAgent({ name: "Chatter", routine: makeRoutine() }));
    expect(resaved.routine?.automationId).toBe(newAutomation);
    expect(h2.createdAutomations).toHaveLength(0);
    expect(h2.automations.size).toBe(1);
    const postResaveDirectory = resaved.sessionDirectory;

    const restoredAgents = await fs.readFile(path.join(h2.dataDir, "agents.json"), "utf8");
    const sessions2 = snapshotSessions(h2);
    const automations2 = snapshotAutomations(h2);
    await h2.cleanup();
    harness = undefined;
    const h3 = await createHarness({
      files: { "agents.json": restoredAgents },
      automations: automations2,
      sessions: sessions2,
    });
    harness = h3;
    const reloadedAgain = (await h3.rpc("get", { id: created.id })) as unknown as AgentView;
    expect(reloadedAgain.sessionID).toBe(newSession);
    expect(reloadedAgain.sessionDirectory).toBe(postResaveDirectory);
    expect(reloadedAgain.previousSessions).toEqual([oldSession]);
    expect(reloadedAgain.routine?.automationId).toBe(newAutomation);
  });

  it("recreates the old active routine after a final persist failure and keeps runtime, disk and restart consistent (W41)", async () => {
    const h = await createHarness();
    harness = h;
    const created = await saveAgent(h, makeAgent({ name: "Saver", routine: makeRoutine(true, "0 9 * * *") }));
    const oldAutomation = String(created.routine?.automationId);
    const oldSession = String(created.sessionID);
    const agentsPath = path.join(h.dataDir, "agents.json");
    const originalAgents = await fs.readFile(agentsPath, "utf8");
    let creates = 0;
    h.setAutomationCreateHook(async () => {
      creates += 1;
      if (creates === 1) {
        await fs.rm(agentsPath, { force: true });
        await fs.mkdir(agentsPath, { recursive: true });
      } else {
        await fs.rm(agentsPath, { recursive: true, force: true });
        await fs.writeFile(agentsPath, originalAgents, "utf8");
      }
    });

    let message = "";
    try {
      await saveExisting(
        h,
        created.id,
        makeAgent({ name: "Saver", routine: makeRoutine(true, "5 9 * * *"), memory: "Neu" }),
      );
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toMatch(/Speichern fehlgeschlagen/);
    expect(message).toContain("Bisherige Routine wurde wiederhergestellt");
    expect(creates).toBe(2);

    const after = (await h.rpc("get", { id: created.id })) as unknown as AgentView;
    const restoredID = after.routine?.automationId;
    expect(after.routine?.enabled).toBe(true);
    expect(restoredID).toBeTruthy();
    expect(restoredID).not.toBe(oldAutomation);
    expect(after.sessionID).toBe(oldSession);
    expect(after.memory).toBe("");
    const storedMemory = await fs.readFile(path.join(h.dataDir, "memory", `${created.id}.md`), "utf8").catch(() => "");
    expect(storedMemory).toBe("");
    expect(h.automations.has(restoredID!)).toBe(true);
    expect(h.automations.has(oldAutomation)).toBe(false);
    expect(h.automations.get(restoredID!)?.action?.to?.session).toBe(oldSession);
    expect(h.automations.get(restoredID!)?.action?.prompt).toBe("Routine ausführen");
    expect(h.automations.size).toBe(1);
    expect(Object.keys(await readJournalFiles(h))).toHaveLength(0);

    const storedDisk = JSON.parse(await fs.readFile(agentsPath, "utf8"));
    const stored = storedDisk.agents.find((item: any) => item.id === created.id);
    expect(stored.routine.enabled).toBe(true);
    expect(stored.routine.automationId).toBe(restoredID);
    expect(stored.sessionID).toBe(oldSession);
    expect(stored.routine.trigger.cron).toBe("0 9 * * *");

    const sessions = snapshotSessions(h);
    const automations = snapshotAutomations(h);
    const diskAgents = await fs.readFile(agentsPath, "utf8");
    await h.cleanup();
    harness = undefined;
    const h2 = await createHarness({
      files: { "agents.json": diskAgents },
      automations,
      sessions,
    });
    harness = h2;
    const reloaded = (await h2.rpc("get", { id: created.id })) as unknown as AgentView;
    expect(reloaded.routine?.automationId).toBe(restoredID);
    expect(reloaded.routine?.enabled).toBe(true);
    expect(reloaded.sessionID).toBe(oldSession);
    expect(h2.automations.size).toBe(1);

    const resaved = await saveExisting(h2, created.id, makeAgent({ name: "Saver", routine: makeRoutine(true, "0 9 * * *") }));
    expect(resaved.routine?.automationId).toBe(restoredID);
    expect(h2.createdAutomations).toHaveLength(0);
    expect(h2.automations.size).toBe(1);
  });

  it("uses collision-free session and automation IDs after restart and logs creations (H17)", async () => {
    const h = await createHarness({
      automations: [{ id: "automation-1", status: "active", name: "Alt", trigger: { type: "cron", cron: "0 9 * * *" }, action: { type: "prompt", prompt: "x", to: { session: "session-0" } } }],
      sessions: [{ id: "session-1", agent: "unrelated", title: "Alt" }],
    });
    harness = h;
    const created = await saveAgent(h, makeAgent({ name: "Neu", routine: makeRoutine() }));
    expect(created.sessionID).toBe("session-2");
    expect(created.routine?.automationId).toBe("automation-2");
    expect(h.createdSessions).toEqual(["session-2"]);
    expect(h.createdAutomations).toEqual(["automation-2"]);
    expect(h.automations.size).toBe(2);
    expect(h.automations.get("automation-1")?.name).toBe("Alt");
  });
});

describe("memory rollback on failed saves (W42)", () => {
  it("restores memory on runtime and disk when the final persist fails and keeps it after restart", async () => {
    const h = await createHarness();
    harness = h;
    const agent = await saveAgent(h, makeAgent({ name: "Gedächtnis", memory: "Stand-Alt" }));
    const agentsPath = path.join(h.dataDir, "agents.json");
    const memoryPath = path.join(h.dataDir, "memory", `${agent.id}.md`);
    let failed = false;
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (!failed && String(to) === agentsPath) {
          failed = true;
          throw new Error("agents.json Schreiben kaputt");
        }
        return original(from, to);
      },
      async () => {
        await expect(
          h.rpc("save", {
            id: agent.id,
            input: makeAgent({ name: "Gedächtnis", memory: "Stand-Neu" }),
            memoryBase: "Stand-Alt",
          }),
        ).rejects.toThrow(/Speichern fehlgeschlagen/);
      },
    );
    expect(failed).toBe(true);
    const after = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(after.memory).toBe("Stand-Alt");
    expect(await fs.readFile(memoryPath, "utf8")).toBe("Stand-Alt");
    expect(Object.keys(await readJournalFiles(h))).toHaveLength(0);

    const agentsText = await fs.readFile(agentsPath, "utf8");
    await h.cleanup();
    harness = undefined;
    const h2 = await createHarness({
      files: { "agents.json": agentsText, [`memory/${agent.id}.md`]: "Stand-Alt" },
    });
    harness = h2;
    const reloaded = (await h2.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(reloaded.memory).toBe("Stand-Alt");
  });

  it("preserves a concurrent tool append during memory rollback", async () => {
    const h = await createHarness();
    harness = h;
    const agent = await saveAgent(h, makeAgent({ name: "Gedächtnis", memory: "Stand-Alt" }));
    const agentsPath = path.join(h.dataDir, "agents.json");
    let failed = false;
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (!failed && String(to) === agentsPath) {
          failed = true;
          await h.tool("memory", { action: "append", text: "Tool-Notiz" }, { agent: agent.id });
          throw new Error("agents.json Schreiben kaputt");
        }
        return original(from, to);
      },
      async () => {
        await expect(
          h.rpc("save", {
            id: agent.id,
            input: makeAgent({ name: "Gedächtnis", memory: "Stand-Neu" }),
            memoryBase: "Stand-Alt",
          }),
        ).rejects.toThrow(/Speichern fehlgeschlagen/);
      },
    );
    const after = (await h.rpc("get", { id: agent.id })) as unknown as AgentView;
    expect(after.memory).toContain("Stand-Alt");
    expect(after.memory).toContain("Tool-Notiz");
    expect(after.memory).not.toContain("Stand-Neu");
    const disk = await fs.readFile(path.join(h.dataDir, "memory", `${agent.id}.md`), "utf8");
    expect(disk).toBe(after.memory);
  });

  it("removes a newly written memory file when creating a new agent fails at the final persist", async () => {
    const h = await createHarness();
    harness = h;
    const agentsPath = path.join(h.dataDir, "agents.json");
    let failed = false;
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (!failed && String(to) === agentsPath) {
          failed = true;
          throw new Error("agents.json Schreiben kaputt");
        }
        return original(from, to);
      },
      async () => {
        await expect(saveAgent(h, makeAgent({ name: "Neu-Mit-Memory", memory: "Frischer Stand" }))).rejects.toThrow(
          /Speichern fehlgeschlagen/,
        );
      },
    );
    expect(failed).toBe(true);
    const listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.agents).toHaveLength(0);
    const memoryEntries = await fs.readdir(path.join(h.dataDir, "memory")).catch(() => []);
    expect(memoryEntries).toHaveLength(0);
    expect(Object.keys(await readJournalFiles(h))).toHaveLength(0);
  });
});

describe("delegation abort during board adoption (W43)", () => {
  it("adopts no board result when stopTeam fires while the board read waits inside the lock", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const member = await saveAgent(h, makeAgent({ name: "Member" }));
    const team = await saveTeam(h, "Alpha", [lead.id, member.id], lead.id);
    const leadSession = await teamSession(h, team.id);
    const boardPath = path.join(h.dataDir, "teams", team.id, "BOARD.md");

    let armed = false;
    let enteredResolve: () => void = () => undefined;
    const entered = new Promise<void>((resolve) => {
      enteredResolve = resolve;
    });
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    h.setPromptHandler(async (session) => {
      if (session.agent !== member.id) return;
      armed = true;
      h.addAssistantMessage(session, "Spätes Board-Ergebnis");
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
          { sessionID: leadSession, agent: lead.id, messageID: "run-board-stop" },
        );
        await entered;
        try {
          await h.rpc("stopTeam", { id: team.id });
        } finally {
          release();
        }
        result = await delegation;
      },
    );
    expect(result?.content).toMatch(/abgebrochen/);
    const board = (await h.rpc("getTeamBoard", { id: team.id })) as { board: string };
    expect(board.board).not.toContain("Spätes Board-Ergebnis");
    expect(h.interruptedSessions).toContain(leadSession);
  });

  it("adopts no board result when the AbortSignal fires during the board read", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const member = await saveAgent(h, makeAgent({ name: "Member" }));
    const team = await saveTeam(h, "Alpha", [lead.id, member.id], lead.id);
    const leadSession = await teamSession(h, team.id);
    const boardPath = path.join(h.dataDir, "teams", team.id, "BOARD.md");
    const controller = new AbortController();

    let armed = false;
    let enteredResolve: () => void = () => undefined;
    const entered = new Promise<void>((resolve) => {
      enteredResolve = resolve;
    });
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    h.setPromptHandler(async (session) => {
      if (session.agent !== member.id) return;
      armed = true;
      h.addAssistantMessage(session, "Signal-Ergebnis");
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
          { member: "Member", task: "Signal-Verzögerung" },
          { sessionID: leadSession, agent: lead.id, messageID: "run-board-signal", signal: controller.signal },
        );
        await entered;
        try {
          controller.abort();
        } finally {
          release();
        }
        result = await delegation;
      },
    );
    expect(result?.content).toMatch(/abgebrochen/);
    const board = (await h.rpc("getTeamBoard", { id: team.id })) as { board: string };
    expect(board.board).not.toContain("Signal-Ergebnis");
  });

  it("tolerates confirmed missing sessions in stopTeam but still surfaces real interrupt errors", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const member = await saveAgent(h, makeAgent({ name: "Member" }));
    const team = await saveTeam(h, "Alpha", [lead.id, member.id], lead.id);
    const leadSession = await teamSession(h, team.id);

    // Missing team chat: confirmed not-found is tolerated.
    h.sessions.delete(leadSession);
    await expect(h.rpc("stopTeam", { id: team.id })).resolves.toEqual({});

    // Missing active delegation session: confirmed not-found is tolerated and delegation still aborts.
    const freshLeadSession = await teamSession(h, team.id);
    let started: () => void = () => undefined;
    const waiting = new Promise<void>((resolve) => {
      started = resolve;
    });
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    h.setPromptHandler(async (session) => {
      if (session.agent === member.id) h.addAssistantMessage(session, "Nicht übernehmen");
    });
    h.setWaitHandler(async (session) => {
      if (session.agent !== member.id) return;
      started();
      await gate;
    });
    const delegation = h.tool(
      "team_delegate",
      { member: "Member", task: "Fehlende Session" },
      { sessionID: freshLeadSession, agent: lead.id, messageID: "run-missing-session" },
    );
    await waiting;
    const memberSession = Array.from(h.sessions.values()).find((session) => session.agent === member.id)?.id;
    expect(memberSession).toBeTruthy();
    h.sessions.delete(memberSession!);
    await expect(h.rpc("stopTeam", { id: team.id })).resolves.toEqual({});
    release();
    const result = await delegation;
    expect(result.content).toMatch(/abgebrochen/);
    h.setWaitHandler(null);

    // Real errors still surface.
    h.failNextInterrupt(new Error("Interrupt kaputt"));
    await expect(h.rpc("stopTeam", { id: team.id })).rejects.toThrow(/nicht vollständig gestoppt/);
  });
});

describe("team save preflight and rollback (W44)", () => {
  it("rejects symlink boards before changing lead, title or directory of an existing team session", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const next = await saveAgent(h, makeAgent({ name: "Next" }));
    const otherLead = await saveAgent(h, makeAgent({ name: "Other" }));
    const team = await saveTeam(h, "Alpha", [lead.id, next.id], lead.id);
    const otherTeam = await saveTeam(h, "Beta", [otherLead.id], otherLead.id);
    const sessionID = await teamSession(h, team.id);
    await teamSession(h, otherTeam.id);
    await h.rpc("setTeamBoard", { id: team.id, board: "Eigenes Board", base: "" });
    await h.rpc("setTeamBoard", { id: otherTeam.id, board: "Fremdes Board", base: "" });
    const boardA = path.join(h.dataDir, "teams", team.id, "BOARD.md");
    const boardB = path.join(h.dataDir, "teams", otherTeam.id, "BOARD.md");
    await fs.rm(boardA, { force: true });
    await fs.symlink(boardB, boardA);

    const sessionBefore = JSON.parse(JSON.stringify(h.sessions.get(sessionID)));
    const listedBefore = (await h.rpc("list")) as unknown as ListResult;
    const teamBefore = listedBefore.teams.find((item) => item.id === team.id)!;
    const otherDir = path.join(h.root, "other-team-dir");
    await fs.mkdir(otherDir, { recursive: true });

    await expect(
      h.rpc("saveTeam", {
        id: team.id,
        input: {
          name: "Alpha Neu",
          memberIDs: [lead.id, next.id],
          leadID: next.id,
          directory: otherDir,
        },
      }),
    ).rejects.toThrow(/Symlink/);

    const sessionAfter = h.sessions.get(sessionID)!;
    expect(sessionAfter.title).toBe(sessionBefore.title);
    expect(sessionAfter.agent).toBe(lead.id);
    expect(sessionAfter.location.directory).toBe(sessionBefore.location.directory);
    const listedAfter = (await h.rpc("list")) as unknown as ListResult;
    const teamAfter = listedAfter.teams.find((item) => item.id === team.id)!;
    expect(teamAfter.name).toBe(teamBefore.name);
    expect(teamAfter.leadID).toBe(lead.id);
    expect(teamAfter.directory).toBe(teamBefore.directory);
    expect(teamAfter.sessionDirectory).toBe(teamBefore.sessionDirectory);
    expect(await fs.readFile(boardB, "utf8")).toBe("Fremdes Board");
  });

  it("rolls back lead, directory and title when teams.json persistence fails after session changes", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const next = await saveAgent(h, makeAgent({ name: "Next" }));
    const team = await saveTeam(h, "Alpha", [lead.id, next.id], lead.id);
    const sessionID = await teamSession(h, team.id);
    const otherDir = path.join(h.root, "other");
    await fs.mkdir(otherDir, { recursive: true });
    const teamsPath = path.join(h.dataDir, "teams.json");
    const originalTeams = await fs.readFile(teamsPath, "utf8");
    const sessionBefore = JSON.parse(JSON.stringify(h.sessions.get(sessionID)));

    let failed = false;
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (!failed && String(to) === teamsPath) {
          failed = true;
          throw new Error("teams.json Schreiben kaputt");
        }
        return original(from, to);
      },
      async () => {
        await expect(
          h.rpc("saveTeam", {
            id: team.id,
            input: { name: "Alpha Neu", memberIDs: [lead.id, next.id], leadID: next.id, directory: otherDir },
          }),
        ).rejects.toThrow(/Team konnte nicht gespeichert werden/);
      },
    );
    expect(failed).toBe(true);
    const sessionAfter = h.sessions.get(sessionID)!;
    expect(sessionAfter.title).toBe(sessionBefore.title);
    expect(sessionAfter.agent).toBe(lead.id);
    expect(sessionAfter.location.directory).toBe(sessionBefore.location.directory);
    const listed = (await h.rpc("list")) as unknown as ListResult;
    const stored = listed.teams.find((item) => item.id === team.id)!;
    expect(stored.name).toBe("Alpha");
    expect(stored.leadID).toBe(lead.id);
    expect(stored.directory).not.toBe(otherDir);
    expect(stored.sessionDirectory).not.toBe(otherDir);
    expect(await fs.readFile(teamsPath, "utf8")).toBe(originalTeams);
  });
});

describe("deletion cleanup errors and retries (W45)", () => {
  it("reports a failed session removal, keeps the agent and succeeds on retry", async () => {
    const h = await createHarness();
    harness = h;
    const agent = await saveAgent(h, makeAgent({ name: "Löschbot", memory: "Bleibt" }));
    const sessionID = ((await h.rpc("ensureSession", { id: agent.id })) as { sessionID: string }).sessionID;
    h.failNextSessionRemove(sessionID, new Error("Session-Löschung kaputt"));
    await expect(h.rpc("remove", { id: agent.id })).rejects.toThrow(/Agent konnte nicht vollständig gelöscht werden/);
    const listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.agents.some((item) => item.id === agent.id)).toBe(true);

    await expect(h.rpc("remove", { id: agent.id })).resolves.toEqual({});
    const after = (await h.rpc("list")) as unknown as ListResult;
    expect(after.agents.some((item) => item.id === agent.id)).toBe(false);
    expect(h.sessions.has(sessionID)).toBe(false);
    await expect(fs.access(path.join(h.dataDir, "memory", `${agent.id}.md`))).rejects.toThrow();
  });

  it("reports failed memory cleanup, keeps memory intact and succeeds on retry", async () => {
    const h = await createHarness();
    harness = h;
    const agent = await saveAgent(h, makeAgent({ name: "Memorybot", memory: "Wichtig" }));
    const memoryPath = path.join(h.dataDir, "memory", `${agent.id}.md`);
    let failed = false;
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (!failed && String(from) === memoryPath && String(to).includes("deletion-trash")) {
          failed = true;
          throw new Error("Memory-Löschung kaputt");
        }
        return original(from, to);
      },
      async () => {
        await expect(h.rpc("remove", { id: agent.id })).rejects.toThrow(/Memory konnte nicht gelöscht werden/);
      },
    );
    expect(failed).toBe(true);
    let listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.agents.some((item) => item.id === agent.id)).toBe(true);
    expect(((await h.rpc("get", { id: agent.id })) as unknown as AgentView).memory).toBe("Wichtig");

    await expect(h.rpc("remove", { id: agent.id })).resolves.toEqual({});
    listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.agents.some((item) => item.id === agent.id)).toBe(false);
    await expect(fs.access(memoryPath)).rejects.toThrow();
  });

  it("restores the agent record and memory when persistence fails after partial deletion and allows retry", async () => {
    const h = await createHarness();
    harness = h;
    const agent = await saveAgent(h, makeAgent({ name: "Persistbot", memory: "Bleibt" }));
    const sessionID = ((await h.rpc("ensureSession", { id: agent.id })) as { sessionID: string }).sessionID;
    const agentsPath = path.join(h.dataDir, "agents.json");
    const originalAgents = await fs.readFile(agentsPath, "utf8");
    let failed = false;
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (!failed && String(to) === agentsPath) {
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
    const listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.agents.some((item) => item.id === agent.id)).toBe(true);
    expect(((await h.rpc("get", { id: agent.id })) as unknown as AgentView).memory).toBe("Bleibt");
    expect(await fs.readFile(path.join(h.dataDir, "memory", `${agent.id}.md`), "utf8")).toBe("Bleibt");
    expect(await fs.readFile(agentsPath, "utf8")).toBe(originalAgents);
    expect(h.sessions.has(sessionID)).toBe(false);

    await expect(h.rpc("remove", { id: agent.id })).resolves.toEqual({});
    const after = (await h.rpc("list")) as unknown as ListResult;
    expect(after.agents.some((item) => item.id === agent.id)).toBe(false);
  });

  it("reports team session and team directory cleanup failures and allows retry", async () => {
    const h = await createHarness();
    harness = h;
    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const team = await saveTeam(h, "Alpha", [lead.id], lead.id);
    const sessionID = await teamSession(h, team.id);
    h.failNextSessionRemove(sessionID, new Error("Teamchat-Löschung kaputt"));
    await expect(h.rpc("removeTeam", { id: team.id })).rejects.toThrow(
      /Team konnte nicht vollständig gelöscht werden/,
    );
    let listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.teams.some((item) => item.id === team.id)).toBe(true);

    await expect(h.rpc("removeTeam", { id: team.id })).resolves.toEqual({});
    listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.teams.some((item) => item.id === team.id)).toBe(false);
    expect(h.sessions.has(sessionID)).toBe(false);

    const team2 = await saveTeam(h, "Beta", [lead.id], lead.id);
    const session2 = await teamSession(h, team2.id);
    const teamDir = path.join(h.dataDir, "teams", team2.id);
    let dirFailed = false;
    await withFsPatch(
      "rename",
      (original) => async (from, to) => {
        if (!dirFailed && String(from) === teamDir && String(to).includes("deletion-trash")) {
          dirFailed = true;
          throw new Error("Teamordner-Löschung kaputt");
        }
        return original(from, to);
      },
      async () => {
        await expect(h.rpc("removeTeam", { id: team2.id })).rejects.toThrow(
          /Team-Dateien konnten nicht gelöscht werden/,
        );
      },
    );
    expect(dirFailed).toBe(true);
    listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.teams.some((item) => item.id === team2.id)).toBe(true);
    await expect(fs.access(teamDir)).resolves.toBeUndefined();
    // Local staging happens before external session deletion, so the session is still intact.
    expect(h.sessions.has(session2)).toBe(true);

    await expect(h.rpc("removeTeam", { id: team2.id })).resolves.toEqual({});
    listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.teams.some((item) => item.id === team2.id)).toBe(false);
    await expect(fs.access(teamDir)).rejects.toThrow();
  });
});

describe("stale editors and custom skill IDs (W46/W47)", () => {
  it("rejects saving deleted agent and team IDs without creating records, sessions or automations", async () => {
    const h = await createHarness();
    harness = h;
    const agent = await saveAgent(h, makeAgent({ name: "Weg", routine: makeRoutine() }));
    await h.rpc("remove", { id: agent.id });
    const sessionsBefore = [...h.createdSessions];
    const automationsBefore = [...h.createdAutomations];
    await expect(
      h.rpc("save", { id: agent.id, input: makeAgent({ name: "Geist", routine: makeRoutine() }) }),
    ).rejects.toThrow(/Agent nicht gefunden oder inzwischen gelöscht/);
    let listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.agents).toHaveLength(0);
    expect(h.createdSessions).toEqual(sessionsBefore);
    expect(h.createdAutomations).toEqual(automationsBefore);
    expect(h.automations.size).toBe(0);

    const lead = await saveAgent(h, makeAgent({ name: "Lead" }));
    const team = await saveTeam(h, "Alpha", [lead.id], lead.id);
    await h.rpc("removeTeam", { id: team.id });
    await expect(
      h.rpc("saveTeam", {
        id: team.id,
        input: { name: "Geist-Team", memberIDs: [lead.id], leadID: lead.id },
      }),
    ).rejects.toThrow(/Team nicht gefunden oder inzwischen gelöscht/);
    listed = (await h.rpc("list")) as unknown as ListResult;
    expect(listed.teams).toHaveLength(0);
    await expect(fs.access(path.join(h.dataDir, "teams", team.id))).rejects.toThrow();
  });

  it("keeps custom skill IDs unique for numeric suffixes and long shared prefixes across reload and resave", async () => {
    const h = await createHarness();
    const prefix = "a".repeat(40);
    const saved = await saveAgent(
      h,
      makeAgent({
        name: "Skills",
        customSkills: [
          { id: "analyse", name: "A", description: "d", content: "Inhalt-A" },
          { id: "analyse", name: "B", description: "d", content: "Inhalt-B" },
          { id: "analyse-2", name: "C", description: "d", content: "Inhalt-C" },
        ],
      }),
    );
    expect(saved.customSkills.map((skill) => skill.id)).toEqual(["analyse", "analyse-2", "analyse-2-2"]);
    for (const skill of saved.customSkills) {
      const file = path.join(h.dataDir, "skills", saved.id, skill.id, "SKILL.md");
      const content = await fs.readFile(file, "utf8");
      expect(content).toContain(`Inhalt-${skill.name}`);
    }

    const longAgent = await saveAgent(
      h,
      makeAgent({
        name: "LongSkills",
        customSkills: [
          { id: `${prefix}aaaa`, name: "L1", description: "d", content: "Lang-1" },
          { id: `${prefix}bbbb`, name: "L2", description: "d", content: "Lang-2" },
        ],
      }),
    );
    const longIDs = longAgent.customSkills.map((skill) => skill.id);
    expect(new Set(longIDs).size).toBe(2);
    for (const id of longIDs) expect(id.length).toBeLessThanOrEqual(40);
    expect(longIDs[0]).toBe(prefix);
    expect(longIDs[1]).toMatch(/-2$/);
    for (const skill of longAgent.customSkills) {
      const file = path.join(h.dataDir, "skills", longAgent.id, skill.id, "SKILL.md");
      expect(await fs.readFile(file, "utf8")).toContain(`Lang-${skill.name === "L1" ? "1" : "2"}`);
    }

    const agentsText = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
    await h.cleanup();
    harness = undefined;
    const h2 = await createHarness({ files: { "agents.json": agentsText } });
    harness = h2;
    const added = h2.addedSkills;
    expect(added).toHaveLength(5);
    expect(new Set(added.map((skill: any) => skill.id)).size).toBe(5);
    expect(new Set(added.map((skill: any) => skill.path)).size).toBe(5);
    expect(new Set(added.map((skill: any) => skill.content)).size).toBe(5);

    const reloaded = (await h2.rpc("get", { id: saved.id })) as unknown as AgentView;
    expect(reloaded.customSkills.map((skill) => skill.id)).toEqual(["analyse", "analyse-2", "analyse-2-2"]);
    const resaved = await saveExisting(
      h2,
      saved.id,
      makeAgent({
        name: "Skills",
        customSkills: reloaded.customSkills.map((skill) => ({
          id: skill.id,
          name: skill.name,
          description: skill.description,
          content: skill.content,
        })),
      }),
    );
    expect(resaved.customSkills.map((skill) => skill.id)).toEqual(["analyse", "analyse-2", "analyse-2-2"]);
    for (const skill of resaved.customSkills) {
      const file = path.join(h2.dataDir, "skills", saved.id, skill.id, "SKILL.md");
      expect(await fs.readFile(file, "utf8")).toContain(`Inhalt-${skill.name}`);
    }
  });
});

describe("duplicate", () => {
  it("uses the name in the interface language and falls back without one", async () => {
    const h = await createHarness();
    harness = h;
    const source = (await h.rpc("save", { input: { ...makeAgent(), name: "Alpha" } })) as unknown as AgentView;

    const named = (await h.rpc("duplicate", { id: source.id, name: "Alpha (copy)" })) as unknown as AgentView;
    const unnamed = (await h.rpc("duplicate", { id: source.id })) as unknown as AgentView;

    expect(named.name).toBe("Alpha (copy)");
    expect(unnamed.name).toBe("Alpha (Kopie)");
    expect(new Set([source.id, named.id, unnamed.id]).size).toBe(3);
  });
});
