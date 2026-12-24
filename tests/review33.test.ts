import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { AgentInput, AgentView } from "../src/types.js";
import { createHarness, type Harness } from "./harness.js";
import { keepSingleRoutine } from "./single-routine.js";

// The code for the single routine from before the list; see src/single-routine.ts.
keepSingleRoutine([
  "K150 B missing -> stays open",
  "K150 B paused -> stays open",
  "K150 B unchanged -> completed",
  "K150 B with changed marker -> stays open",
  "K150 B with changed prompt -> stays open",
  "K150 B with other session -> stays open",
  "K150 C with the old signature -> stays open",
  "K150 C with the same marker -> stays open",
  "K150 C with the same signature only -> stays open",
  "K150 an unrelated automation appears -> completed",
  "K153 a hidden but existing original is removed before its routine is restored",
  "K153 keeps the case open when the repeated deletion cannot be confirmed",
  "K153 newChat: a single failed write after the confirmed deletion restores the old routine",
  "K153 newChat: lasting write failure keeps runtime and disk on the old state and is restored after restart",
  "K153 save: a single failed write after the confirmed deletion restores the old routine",
  "K153 save: lasting write failure keeps runtime and disk on the old state and is restored after restart",
  "K154 newChat: the first journal is guarded and a hidden original is neither recreated nor deleted",
  "K154 save: the first journal is guarded and a hidden original is neither recreated nor deleted",
  "K155 keeps exactly the confirmed automation of a new agent while it is hidden",
  "K155 keeps exactly the confirmed automation of an existing agent while it is hidden",
  "W172 treats cyclic and implausibly deep rejection chains as an unconfirmed outcome",
  "rejects a deletion phase without guard as contradictory",
]);

const activeHarnesses = new Set<Harness>();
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
/** H104: every ID ever used stays reserved across any number of restarts. */
const reserved = new WeakMap<Harness, { sessions: string[]; automations: string[] }>();
async function openHarness(options: any = {}): Promise<Harness> {
  const h = await createHarness(options);
  activeHarnesses.add(h);
  reserved.set(h, { sessions: options.reservedSessionIDs ?? [], automations: options.reservedAutomationIDs ?? [] });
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

function sessionsOf(h: Harness): any[] {
  return Array.from(h.sessions.values()).map((item) => cloneHost(item) as any);
}
function automationsOf(h: Harness): any[] {
  return Array.from(h.automations.values()).map((item) => cloneHost(item) as any);
}
async function restartFrom(h: Harness, options: Record<string, any> = {}): Promise<Harness> {
  const reservedSessionIDs = Array.from(new Set([...(reserved.get(h)?.sessions ?? []), ...(options.reservedSessionIDs ?? []), ...Array.from(h.sessions.keys()), ...h.createdSessions, ...h.removedSessions]));
  const reservedAutomationIDs = Array.from(new Set([...(reserved.get(h)?.automations ?? []), ...(options.reservedAutomationIDs ?? []), ...Array.from(h.automations.keys()), ...h.createdAutomations, ...h.deletedAutomations]));
  const files = options.files ?? (await readFiles(h));
  const sessions = options.sessions ?? sessionsOf(h);
  const automations = options.automations ?? automationsOf(h);
  await closeHarness(h);
  return openHarness({ ...options, files, sessions, automations, reservedSessionIDs, reservedAutomationIDs });
}
async function readFiles(h: Harness): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  const walk = async (dir: string, prefix: string): Promise<void> => {
    let entries: Array<import("node:fs").Dirent> = [];
    try { entries = await fs.readdir(dir, { withFileTypes: true }); } catch { return; }
    for (const entry of entries) {
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) await walk(`${dir}/${entry.name}`, rel);
      else if (entry.isFile()) result[rel] = await fs.readFile(`${dir}/${entry.name}`, "utf8");
    }
  };
  await walk(h.dataDir, "");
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
function makeRoutine(enabled = true, cron = "0 9 * * *", prompt = "Routine ausführen", name?: string) {
  return { enabled, trigger: { type: "cron" as const, cron }, prompt, ...(name ? { name } : {}) };
}
async function saveAgent(h: Harness, input: AgentInput): Promise<AgentView> {
  return (await h.rpc("save", { input })) as unknown as AgentView;
}
async function saveExisting(h: Harness, id: string, input: AgentInput): Promise<AgentView> {
  return (await h.rpc("save", { id, input })) as unknown as AgentView;
}

const JOURNALS = "routine-journals";
type Phase = "guard" | "started" | "open";
function phaseOf(journal: any): Phase {
  return journal.deleteStarted ? "started" : journal.abortGuard ? "guard" : "open";
}
/** Observes every durable journal write; a returned error makes exactly that write fail. */
async function withJournalWrites<T>(
  onWrite: (journal: any, phase: Phase) => Error | null | undefined,
  run: () => Promise<T>,
): Promise<T> {
  const original = fs.rename;
  (fs as any).rename = async (from: any, to: any) => {
    if (String(to).includes(`/${JOURNALS}/`) && String(to).endsWith(".json")) {
      const journal = JSON.parse(await fs.readFile(String(from), "utf8"));
      const failure = onWrite(journal, phaseOf(journal));
      if (failure) throw failure;
    }
    return original(from, to);
  };
  try {
    return await run();
  } finally {
    (fs as any).rename = original;
  }
}
async function journalsOf(h: Harness): Promise<any[]> {
  const files = await readFiles(h);
  return Object.keys(files)
    .filter((name) => name.startsWith(`${JOURNALS}/`))
    .map((name) => JSON.parse(files[name]));
}
async function diskAgent(h: Harness, id: string): Promise<any> {
  return JSON.parse(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).agents.find(
    (item: any) => item.id === id,
  );
}
type Operation = "save" | "newChat";
function change(h: Harness, agent: AgentView, operation: Operation): Promise<unknown> {
  return operation === "save"
    ? saveExisting(h, agent.id, makeAgent({ name: agent.name, routine: makeRoutine(true, "0 9 * * *", "Neu") }))
    : h.rpc("newChat", { id: agent.id });
}
async function withRoutine(name: string) {
  const h = await openHarness();
  const agent = await saveAgent(h, makeAgent({ name, routine: makeRoutine(true, "0 9 * * *", "Alt") }));
  return { h, agent, oldAuto: String(agent.routine?.automationId) };
}

describe("review33 K153/K154 guarded phases", () => {
  for (const operation of ["save", "newChat"] as const) {
    it(`K153 ${operation}: a single failed write after the confirmed deletion restores the old routine`, async () => {
      const { h, agent, oldAuto } = await withRoutine(`K153a-${operation}`);
      let failed = 0;
      await withJournalWrites(
        (_journal, phase) => {
          if (phase !== "open" || failed > 0) return null;
          failed += 1;
          expect(h.deletedAutomations).toEqual([oldAuto]);
          return new Error("Journal nicht schreibbar");
        },
        async () => expect(change(h, agent, operation)).rejects.toThrow(/Journal nicht schreibbar/),
      );
      expect(failed).toBe(1);
      expect(h.automations.size).toBe(1);
      const [liveID] = Array.from(h.automations.keys());
      const disk = await diskAgent(h, agent.id);
      expect(disk.sessionID).toBe(agent.sessionID);
      expect(disk.routine).toMatchObject({ enabled: true, prompt: "Alt", automationId: liveID });
      expect(await journalsOf(h)).toEqual([]);
    });

    it(`K153 ${operation}: lasting write failure keeps runtime and disk on the old state and is restored after restart`, async () => {
      const { h, agent, oldAuto } = await withRoutine(`K153b-${operation}`);
      await withJournalWrites(
        (_journal, phase) => (phase === "open" ? new Error("Datentraeger voll") : null),
        async () => expect(change(h, agent, operation)).rejects.toThrow(/Datentraeger voll/),
      );
      expect(h.deletedAutomations).toContain(oldAuto);
      expect(h.automations.size).toBe(0);
      expect((await journalsOf(h)).map(phaseOf)).toEqual(["started"]);
      // An unrelated save writes all records and must not persist the failed change.
      await saveAgent(h, makeAgent({ name: "Unabhaengig" }));
      const between = await diskAgent(h, agent.id);
      expect(between.sessionID).toBe(agent.sessionID);
      expect(between.routine).toMatchObject({ enabled: true, prompt: "Alt", automationId: oldAuto });

      let hr = await restartFrom(h);
      await hr.rpc("list");
      expect(hr.createdAutomations).toHaveLength(1);
      const restoredID = hr.createdAutomations[0];
      for (let round = 0; round < 2; round++) {
        expect(Array.from(hr.automations.keys())).toEqual([restoredID]);
        const disk = await diskAgent(hr, agent.id);
        expect(disk.sessionID).toBe(agent.sessionID);
        expect(disk.routine).toMatchObject({ enabled: true, prompt: "Alt", automationId: restoredID });
        expect(await journalsOf(hr)).toEqual([]);
        if (round === 0) {
          hr = await restartFrom(hr);
          await hr.rpc("list");
          expect(hr.createdAutomations).toEqual([]);
        }
      }
      // The agent is usable again instead of being locked by an open repair case.
      await saveExisting(hr, agent.id, makeAgent({ name: agent.name, routine: makeRoutine(true, "0 9 * * *", "Danach") }));
      expect(hr.automations.size).toBe(1);
    });

    it(`K154 ${operation}: the first journal is guarded and a hidden original is neither recreated nor deleted`, async () => {
      const { h, agent, oldAuto } = await withRoutine(`K154-${operation}`);
      const phases: Phase[] = [];
      await withJournalWrites(
        (_journal, phase) => {
          phases.push(phase);
          return phase === "started" ? new Error("Phase nicht schreibbar") : null;
        },
        async () => expect(change(h, agent, operation)).rejects.toThrow(/Phase nicht schreibbar/),
      );
      expect(phases[0]).toBe("guard");
      expect(phases).toContain("started");
      expect(phases).not.toContain("open");
      expect(h.deletedAutomations).toEqual([]);
      expect(h.automations.has(oldAuto)).toBe(true);

      let hr = h;
      for (let round = 0; round < 2; round++) {
        hr = await restartFrom(hr, { automationListResponses: Array.from({ length: 12 }, () => []) });
        await hr.rpc("list");
        expect(hr.createdAutomations).toEqual([]);
        expect(hr.deletedAutomations).toEqual([]);
        expect(Array.from(hr.automations.keys())).toEqual([oldAuto]);
        expect((await diskAgent(hr, agent.id)).sessionID).toBe(agent.sessionID);
        expect((await journalsOf(hr)).map(phaseOf)).toEqual(["guard"]);
      }
      // Once the original is visible again the untouched case closes without any host change.
      hr = await restartFrom(hr);
      await hr.rpc("list");
      expect(await journalsOf(hr)).toEqual([]);
      expect(hr.createdAutomations).toEqual([]);
      expect(Array.from(hr.automations.keys())).toEqual([oldAuto]);
      expect((await diskAgent(hr, agent.id)).routine.automationId).toBe(oldAuto);
    });
  }

  it("K153 a hidden but existing original is removed before its routine is restored", async () => {
    const { h, agent, oldAuto } = await withRoutine("K153c");
    const original = automationsOf(h);
    await withJournalWrites(
      (_journal, phase) => (phase === "open" ? new Error("Datentraeger voll") : null),
      async () => expect(change(h, agent, "save")).rejects.toThrow(),
    );
    // The host answered the deletion but still owns the automation and hides it once.
    const hr = await restartFrom(h, { automations: original, automationListResponses: [[]] });
    await hr.rpc("list");
    expect(hr.deletedAutomations).toEqual([oldAuto]);
    expect(hr.automations.size).toBe(1);
    expect(hr.automations.has(oldAuto)).toBe(false);
    expect(await journalsOf(hr)).toEqual([]);
  });

  it("K153 keeps the case open when the repeated deletion cannot be confirmed", async () => {
    const { h, agent } = await withRoutine("K153d");
    await withJournalWrites(
      (_journal, phase) => (phase === "open" ? new Error("Datentraeger voll") : null),
      async () => expect(change(h, agent, "save")).rejects.toThrow(),
    );
    let hr = await restartFrom(h, { automationDeleteFailures: [{ error: new Error("Zeitüberschreitung") }] });
    await hr.rpc("list");
    expect(hr.createdAutomations).toEqual([]);
    expect((await journalsOf(hr)).map(phaseOf)).toEqual(["started"]);
    hr = await restartFrom(hr);
    await hr.rpc("list");
    expect(hr.automations.size).toBe(1);
    expect(await journalsOf(hr)).toEqual([]);
  });

  it("rejects a deletion phase without guard as contradictory", async () => {
    const { h, agent, oldAuto } = await withRoutine("K153e");
    await withJournalWrites(
      (_journal, phase) => (phase === "open" ? new Error("Datentraeger voll") : null),
      async () => expect(change(h, agent, "save")).rejects.toThrow(),
    );
    const files = await readFiles(h);
    const name = Object.keys(files).find((item) => item.startsWith(`${JOURNALS}/`))!;
    const journal = JSON.parse(files[name]);
    delete journal.abortGuard;
    const hr = await restartFrom(h, { files: { ...files, [name]: JSON.stringify(journal) } });
    await hr.rpc("list");
    expect(hr.createdAutomations).toEqual([]);
    expect((await journalsOf(hr))[0].oldAutomationId).toBe(oldAuto);
  });
});

/** Runs a real A -> B change and returns the state of a crash directly after B was journaled. */
async function crashAfterCreate(name: string, fresh = false) {
  const h = await openHarness();
  const input = (prompt: string) => makeAgent({ name, routine: makeRoutine(true, "0 9 * * *", prompt) });
  const agent = fresh ? null : await saveAgent(h, input("Alt"));
  const before = await readFiles(h);
  const oldAutomations = automationsOf(h);
  let journalText = "";
  let journalName = "";
  await withJournalWrites(
    (journal) => {
      if (journal.newAutomationId && !journalText) {
        journalText = JSON.stringify(journal);
        journalName = `${JOURNALS}/${journal.txId}.json`;
      }
      return null;
    },
    async () => {
      if (agent) await saveExisting(h, agent.id, input("Neu"));
      else await saveAgent(h, input("Neu"));
    },
  );
  const journal = JSON.parse(journalText);
  return {
    h,
    agentId: String(journal.agentId),
    newID: String(journal.newAutomationId),
    oldAutomations,
    files: { ...before, [journalName]: journalText } as Record<string, string>,
  };
}

describe("review33 K155 confirmed new automation", () => {
  for (const fresh of [false, true]) {
    it(`K155 keeps exactly the confirmed automation of ${fresh ? "a new" : "an existing"} agent while it is hidden`, async () => {
      const { h, agentId, newID, files } = await crashAfterCreate(`K155-${fresh}`, fresh);
      let hr = await restartFrom(h, { files, automationListResponses: Array.from({ length: 12 }, () => []) });
      for (let round = 0; round < 2; round++) {
        await hr.rpc("list");
        expect(hr.createdAutomations).toEqual([]);
        expect(hr.deletedAutomations).toEqual([]);
        expect(Array.from(hr.automations.keys())).toEqual([newID]);
        expect((await journalsOf(hr)).map((item) => item.newAutomationId)).toEqual([newID]);
        hr = await restartFrom(hr, round === 0 ? { automationListResponses: Array.from({ length: 12 }, () => []) } : {});
      }
      await hr.rpc("list");
      expect(hr.createdAutomations).toEqual([]);
      expect(Array.from(hr.automations.keys())).toEqual([newID]);
      expect((await diskAgent(hr, agentId)).routine).toMatchObject({ enabled: true, prompt: "Neu", automationId: newID });
      expect(await journalsOf(hr)).toEqual([]);
    });
  }
});

describe("review33 K150 deletion confirmation lists", () => {
  const variants: Array<[string, (b: any, a: any) => any[], boolean]> = [
    ["B unchanged", (b) => [b], true],
    ["an unrelated automation appears", (b) => [b, { ...b, id: "aut-foreign", name: "Fremd", state: {}, action: { type: "prompt", prompt: "x", to: { session: "session-fremd" } } }], true],
    ["B missing", () => [], false],
    ["B paused", (b) => [{ ...b, status: "paused" }], false],
    ["B with changed prompt", (b) => [{ ...b, action: { ...b.action, prompt: "Anders" } }], false],
    ["B with other session", (b) => [{ ...b, action: { ...b.action, to: { session: "session-fremd" } } }], false],
    ["B with changed marker", (b) => [{ ...b, state: { agentSidebarCreateId: "anders" } }], false],
    ["C with the same marker", (b) => [b, { ...b, id: "aut-c" }], false],
    ["C with the same signature only", (b) => [b, { ...b, id: "aut-c", state: {} }], false],
    ["C with the old signature", (b, a) => [b, { ...a, id: "aut-c", state: {} }], false],
  ];
  for (const [label, confirmation, closes] of variants) {
    it(`K150 ${label} -> ${closes ? "completed" : "stays open"}`, async () => {
      const { h, agentId, newID, files, oldAutomations } = await crashAfterCreate("K150");
      const a = oldAutomations[0];
      const b = automationsOf(h)[0];
      const both = [a, b];
      const hr = await restartFrom(h, {
        files,
        automations: both,
        automationListResponses: [both, confirmation(b, a)],
      });
      await hr.rpc("list");
      expect(hr.deletedAutomations).toEqual([a.id]);
      expect(hr.createdAutomations).toEqual([]);
      const routine = (await diskAgent(hr, agentId)).routine;
      if (closes) {
        expect(routine.automationId).toBe(newID);
        expect(await journalsOf(hr)).toEqual([]);
      } else {
        expect(routine.automationId).toBe(a.id);
        expect((await journalsOf(hr)).map((item) => item.newAutomationId)).toEqual([newID]);
      }
    });
  }
});

describe("review33 W172/W175", () => {
  it("W172 treats cyclic and implausibly deep rejection chains as an unconfirmed outcome", async () => {
    const rejection = (cause?: unknown): any =>
      Object.assign(new Error("abgelehnt"), { status: 400 }, cause === undefined ? {} : { cause });
    let deep = rejection();
    for (let index = 0; index < 5_000; index++) deep = rejection(deep);
    const cyclic = rejection();
    cyclic.cause = cyclic;
    for (const [error, open] of [[rejection(rejection()), 0], [deep, 1], [cyclic, 1]] as const) {
      const h = await openHarness();
      h.setAutomationCreateHook(async () => {
        throw error;
      });
      await expect(saveAgent(h, makeAgent({ routine: makeRoutine() }))).rejects.toThrow(/Routine konnte nicht angelegt werden/);
      expect(await journalsOf(h)).toHaveLength(open);
      await closeHarness(h);
    }
  });

  it("W175 does not report a deletion as complete when staging fails but the source still exists", async () => {
    const h = await openHarness();
    const agent = await saveAgent(h, makeAgent({ name: "W175", memory: "Wichtig" }));
    const file = path.join(h.dataDir, "memory", `${agent.id}.md`);
    const original = fs.rename;
    (fs as any).rename = async (from: any, to: any) => {
      if (String(from) === file) throw Object.assign(new Error("Ziel fehlt"), { code: "ENOENT" });
      return original(from, to);
    };
    try {
      await expect(h.rpc("remove", { id: agent.id })).rejects.toThrow(/Ziel fehlt/);
    } finally {
      (fs as any).rename = original;
    }
    expect(await fs.readFile(file, "utf8")).toContain("Wichtig");
    expect((await diskAgent(h, agent.id)).name).toBe("W175");
  });
});
