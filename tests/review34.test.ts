import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { AgentInput, AgentView } from "../src/types.js";
import { claimDataDirectory } from "../src/data-owner.js";
import { sharedSetup } from "../src/shared-instance.js";
import { createHarness, type Harness } from "./harness.js";
import { keepSingleRoutine } from "./single-routine.js";

// The code for the single routine from before the list; see src/single-routine.ts.
keepSingleRoutine([
  "K156 never duplicates or forgets the unjournaled automation of a new agent",
  "K156 never duplicates or forgets the unjournaled automation of an existing agent",
  "K157 newChat: a failed deletion of a hidden original creates no replacement",
  "K157 newChat: a hidden original is really deleted before its replacement exists",
  "K157 save: a failed deletion of a hidden original creates no replacement",
  "K157 save: a hidden original is really deleted before its replacement exists",
  "K158 restores the routine after a crash although the original chat was archived",
  "K161 keeps the agent and its assignment when the deletion is not confirmed",
  "W179 moves the chat back when a crash follows the folder change",
  "W183 never deletes a hidden automation that belongs to another agent",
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
  const { routines } = (await h.rpc("get", { id }).catch(() => ({ routines: [] }))) as unknown as AgentView;
  const routineBase = routines[0] ? { id: routines[0].id, routine: routines[0] } : null;
  return (await h.rpc("save", { id, input, routineBase })) as unknown as AgentView;
}

const JOURNALS = "routine-journals";
type Phase = "guard" | "started" | "open";
function phaseOf(journal: any): Phase {
  return journal.deleteStarted ? "started" : journal.abortGuard ? "guard" : "open";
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

/** Disk and host state immediately before the first journal write that matches: a crash at that point. */
async function crashBefore(
  h: Harness,
  matches: (journal: any, phase: Phase) => boolean,
  run: () => Promise<unknown>,
): Promise<{ files: Record<string, string>; sessions: any[]; automations: any[] }> {
  let state: { files: Record<string, string>; sessions: any[]; automations: any[] } | null = null;
  const original = fs.rename;
  (fs as any).rename = async (from: any, to: any) => {
    if (!state && String(to).includes(`/${JOURNALS}/`) && String(to).endsWith(".json")) {
      const journal = JSON.parse(await fs.readFile(String(from), "utf8"));
      if (matches(journal, phaseOf(journal))) {
        const files = await readFiles(h);
        delete files[path.relative(h.dataDir, String(from))];
        state = { files, sessions: sessionsOf(h), automations: automationsOf(h) };
      }
    }
    return original(from, to);
  };
  try {
    await run();
  } finally {
    (fs as any).rename = original;
  }
  expect(state).not.toBeNull();
  return state!;
}

describe("review34 K156 creation without a journaled ID", () => {
  for (const fresh of [false, true]) {
    it(`K156 never duplicates or forgets the unjournaled automation of ${fresh ? "a new" : "an existing"} agent`, async () => {
      const h = await openHarness();
      const input = (prompt: string) => makeAgent({ name: "K156", routine: makeRoutine(true, "0 9 * * *", prompt) });
      const agent = fresh ? null : await saveAgent(h, input("Alt"));
      const crash = await crashBefore(
        h,
        (journal) => !!journal.newAutomationId,
        () => (agent ? saveExisting(h, agent.id, input("Neu")) : saveAgent(h, input("Neu"))),
      );
      expect(crash.automations).toHaveLength(1);
      const [created] = crash.automations;
      let hr = await restartFrom(h, { ...crash, disabledDirectories: [created.directory] });
      await hr.rpc("list");
      expect(hr.createdAutomations).toEqual([]);
      expect(Array.from(hr.automations.keys())).toEqual([created.id]);
      expect(await journalsOf(hr)).toHaveLength(1);
      hr = await restartFrom(hr);
      await hr.rpc("list");
      expect(hr.automations.size).toBeLessThanOrEqual(1);
      expect(await journalsOf(hr)).toEqual([]);
      if (agent) {
        const [live] = Array.from(hr.automations.keys());
        expect((await diskAgent(hr, agent.id)).routine).toMatchObject({ enabled: true, automationId: live });
      }
    });
  }
});

describe("review34 K157 hidden original automation", () => {
  for (const operation of ["save", "newChat"] as const) {
    it(`K157 ${operation}: a hidden original is really deleted before its replacement exists`, async () => {
      const { h, agent, oldAuto } = await withRoutine(`K157a-${operation}`);
      h.hiddenAutomations.add(oldAuto);
      await change(h, agent, operation);
      expect(h.deletedAutomations).toEqual([oldAuto]);
      expect(h.automations.size).toBe(1);
      expect(h.automations.has(oldAuto)).toBe(false);
    });

    it(`K157 ${operation}: a failed deletion of a hidden original creates no replacement`, async () => {
      const { h, agent, oldAuto } = await withRoutine(`K157b-${operation}`);
      h.hiddenAutomations.add(oldAuto);
      const created = h.createdAutomations.length;
      const original = h.ctx.experimental.automation.delete;
      h.ctx.experimental.automation.delete = async () => {
        throw new Error("Zeitüberschreitung");
      };
      try {
        await expect(change(h, agent, operation)).rejects.toThrow();
      } finally {
        h.ctx.experimental.automation.delete = original;
      }
      expect(h.createdAutomations).toHaveLength(created);
      expect(Array.from(h.automations.keys())).toEqual([oldAuto]);
    });
  }

  it("K157 disabling a routine deletes its hidden automation", async () => {
    const { h, agent, oldAuto } = await withRoutine("K157c");
    h.hiddenAutomations.add(oldAuto);
    await saveExisting(h, agent.id, makeAgent({ name: agent.name, routine: makeRoutine(false, "0 9 * * *", "Alt") }));
    expect(h.automations.size).toBe(0);
  });
});

describe("review34 K158/W179 rollback of the chat", () => {
  it("K158 restores the routine after a crash although the original chat was archived", async () => {
    const { h, agent } = await withRoutine("K158");
    const session = h.sessions.get(String(agent.sessionID))!;
    session.archived = true;
    session.time = { ...session.time, archived: 2 };
    const crash = await crashBefore(
      h,
      (_journal, phase) => phase === "open",
      () => h.rpc("newChat", { id: agent.id }),
    );
    expect(crash.automations).toEqual([]);
    let hr = await restartFrom(h, crash);
    await hr.rpc("list");
    hr = await restartFrom(hr);
    await hr.rpc("list");
    expect(hr.automations.size).toBe(1);
    const [live] = Array.from(hr.automations.keys());
    expect((await diskAgent(hr, agent.id)).routine).toMatchObject({ enabled: true, prompt: "Alt", automationId: live });
    expect(await journalsOf(hr)).toEqual([]);
  });

  it("W179 moves the chat back when a crash follows the folder change", async () => {
    const h = await openHarness();
    const oldDirectory = path.join(h.workdir, "alt");
    const newDirectory = path.join(h.workdir, "neu");
    await fs.mkdir(oldDirectory);
    await fs.mkdir(newDirectory);
    const input = (directory: string, prompt: string) =>
      makeAgent({ name: "W179", directory, routine: makeRoutine(true, "0 9 * * *", prompt) });
    const agent = await saveAgent(h, input(oldDirectory, "Alt"));
    const place = (sessions: any[]) => sessions.find((item) => item.id === agent.sessionID).location.directory;
    const before = place(sessionsOf(h));
    const crash = await crashBefore(
      h,
      (_journal, phase) => phase === "started",
      () => saveExisting(h, agent.id, input(newDirectory, "Neu")),
    );
    expect(place(crash.sessions)).not.toBe(before);
    const hr = await restartFrom(h, crash);
    await hr.rpc("list");
    expect(place(sessionsOf(hr))).toBe(before);
    expect((await diskAgent(hr, agent.id)).sessionDirectory).toBe(before);
    expect(hr.automations.size).toBe(1);
    expect(await journalsOf(hr)).toEqual([]);
  });
});

describe("review34 W180", () => {
  it("W180 an unreadable source is not reported as deleted", async () => {
    const h = await openHarness();
    const agent = await saveAgent(h, makeAgent({ name: "W180", memory: "Wichtig" }));
    const file = path.join(h.dataDir, "memory", `${agent.id}.md`);
    const { rename, lstat } = fs;
    let renamed = false;
    (fs as any).rename = async (from: any, to: any) => {
      if (String(from) !== file) return rename(from, to);
      renamed = true;
      throw Object.assign(new Error("Ziel fehlt"), { code: "ENOENT" });
    };
    (fs as any).lstat = async (target: any, ...rest: any[]) => {
      if (renamed && String(target) === file) throw Object.assign(new Error("Lesefehler"), { code: "EIO" });
      return (lstat as any)(target, ...rest);
    };
    try {
      await expect(h.rpc("remove", { id: agent.id })).rejects.toThrow();
    } finally {
      Object.assign(fs, { rename, lstat });
    }
    expect(renamed).toBe(true);
    expect(await fs.readFile(file, "utf8")).toContain("Wichtig");
    expect((await diskAgent(h, agent.id)).name).toBe("W180");
  });
});

describe("review34 several open folders and processes", () => {
  const names = async (target: { rpc: (name: string, raw?: any) => Promise<any> }) =>
    (await target.rpc("list")).agents.map((item: any) => item.name).sort();

  it("shares one state between all open folders", async () => {
    const h = await openHarness();
    const directory = path.join(h.root, "zweites-projekt");
    await fs.mkdir(directory);
    const other = await h.joinLocation(directory);
    const first = await saveAgent(h, makeAgent({ name: "Aus A" }));
    const second = await other.rpc("save", { input: makeAgent({ name: "Aus B" }) });
    await saveAgent(h, makeAgent({ name: "Wieder A" }));
    expect(await names(h)).toEqual(["Aus A", "Aus B", "Wieder A"]);
    expect(await names(other)).toEqual(["Aus A", "Aus B", "Wieder A"]);
    expect(await diskAgent(h, second.id)).toBeTruthy();
    expect(other.agents.has(first.id)).toBe(true);
    expect(other.changed.length).toBeGreaterThan(0);
    expect(await other.permission({ action: "read", agent: first.id, resources: [".env"], effect: "allow" })).toBe("ask");
    await h.leave();
    await other.rpc("save", { input: makeAgent({ name: "Nach dem Schließen" }) });
    expect(await names(other)).toHaveLength(4);
    await other.leave();
  });

  it("never overwrites changes of another process", async () => {
    const h = await openHarness();
    const agent = await saveAgent(h, makeAgent({ name: "Eigen" }));
    const file = path.join(h.dataDir, "agents.json");
    const foreign = JSON.parse(await fs.readFile(file, "utf8"));
    foreign.agents[0].description = "von außen";
    await fs.writeFile(file, JSON.stringify(foreign));
    await expect(saveExisting(h, agent.id, makeAgent({ name: "Überschrieben" }))).rejects.toThrow(/außerhalb dieser OpenCode-Instanz/);
    expect(JSON.parse(await fs.readFile(file, "utf8"))).toEqual(foreign);
  });
});

describe("review35 K159/K160 one process per data directory", () => {
  const lockFile = (h: Harness) => path.join(h.dataDir, "instance-2.lock");

  it("blocks every action while another process owns the data and takes over after it ended", async () => {
    const first = await openHarness();
    await saveAgent(first, makeAgent({ name: "Vorhanden" }));
    const files = await readFiles(first);
    const other = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { stdio: "ignore" });
    try {
      const h = await restartFrom(first, {
        files: { ...files, "instance-1.lock": JSON.stringify({ pid: other.pid, started: null, token: "fremd" }) },
      });
      const before = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
      await expect(h.rpc("list")).rejects.toThrow(/anderer OpenCode-Prozess/);
      await expect(saveAgent(h, makeAgent({ name: "Neu" }))).rejects.toThrow(/anderer OpenCode-Prozess/);
      expect(h.createdSessions).toEqual([]);
      expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).toBe(before);
      const ended = new Promise((resolve) => other.once("exit", resolve));
      other.kill("SIGKILL");
      await ended;
      const listed = (await h.rpc("list")) as { agents: Array<{ name: string }> };
      expect(listed.agents.map((item) => item.name)).toEqual(["Vorhanden"]);
      expect(JSON.parse(await fs.readFile(lockFile(h), "utf8")).pid).toBe(process.pid);
    } finally {
      other.kill("SIGKILL");
    }
  });

  it("ignores the claim of a crashed process, also when its process ID was reused", async () => {
    for (const claim of [
      { pid: 2_000_000_000, started: null, token: "tot" },
      { pid: process.ppid, started: "Thu Jan  1 00:00:00 1970", token: "wiederverwendet" },
    ]) {
      const h = await openHarness({ files: { "instance-1.lock": JSON.stringify(claim) } });
      await saveAgent(h, makeAgent({ name: "Geht" }));
      expect(JSON.parse(await fs.readFile(lockFile(h), "utf8")).pid).toBe(process.pid);
      expect((await fs.readdir(h.dataDir)).filter((name) => name.includes("instance-"))).toEqual(["instance-2.lock"]);
      await closeHarness(h);
    }
  });
});

describe("review35 K161 removing an agent with a hidden automation", () => {
  it("K161 deletes the hidden automation together with the agent", async () => {
    const { h, agent, oldAuto } = await withRoutine("K161a");
    h.automations.get(oldAuto)!.status = "active";
    h.hiddenAutomations.add(oldAuto);
    await h.rpc("remove", { id: agent.id });
    expect(h.deletedAutomations).toEqual([oldAuto]);
    expect(await diskAgent(h, agent.id)).toBeUndefined();
  });

  it("K161 keeps the agent and its assignment when the deletion is not confirmed", async () => {
    const { h, agent, oldAuto } = await withRoutine("K161b");
    h.hiddenAutomations.add(oldAuto);
    h.ctx.experimental.automation.delete = async () => {
      throw new Error("Zeitüberschreitung");
    };
    await expect(h.rpc("remove", { id: agent.id })).rejects.toThrow();
    expect(h.automations.has(oldAuto)).toBe(true);
    expect((await diskAgent(h, agent.id)).routine.automationId).toBe(oldAuto);
    expect(h.sessions.has(String(agent.sessionID))).toBe(true);
  });
});

describe("review35 K162 missing protection hook", () => {
  it("K162 offers no bots in a folder whose result filter could not be registered", async () => {
    const h = await openHarness();
    const agent = await saveAgent(h, makeAgent({ name: "K162" }));
    const good = await h.joinLocation(h.workdir);
    expect(good.agents.has(agent.id)).toBe(true);
    const seen: Array<Map<string, any>> = [];
    await expect(h.joinLocation(h.workdir, { failToolHook: true, onAgents: (agents: Map<string, any>) => seen.push(agents) })).rejects.toThrow(/Hook nicht verfügbar/);
    expect(seen).toHaveLength(1);
    expect(seen[0].size).toBe(0);
    await saveAgent(h, makeAgent({ name: "Danach" }));
    expect(seen[0].size).toBe(0);
    expect(good.agents.size).toBe(2);
  });
});

describe("review36 K163 concurrent takeover", () => {
  for (const winner of [2, 3]) {
    it(`K163 never touches the valid claim ${winner} of a faster process`, async () => {
      const h = await openHarness();
      const directory = path.join(h.root, "besitz");
      await fs.mkdir(directory);
      const abandoned = JSON.stringify({ pid: 2_000_000_000, started: null, token: "tot" });
      await fs.writeFile(path.join(directory, "instance-1.lock"), abandoned);
      const other = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { stdio: "ignore" });
      const valid = JSON.stringify({ pid: other.pid, started: null, token: "gültig" });
      const file = path.join(directory, `instance-${winner}.lock`);
      const original = fs.link;
      let raced = false;
      (fs as any).link = async (from: any, to: any) => {
        if (!raced) {
          raced = true;
          await fs.writeFile(file, valid);
          await fs.rm(path.join(directory, "instance-1.lock"));
        }
        return original(from, to);
      };
      try {
        expect(await claimDataDirectory(directory)).toBe(false);
      } finally {
        (fs as any).link = original;
        other.kill("SIGKILL");
      }
      expect(raced).toBe(true);
      expect(await fs.readdir(directory)).toEqual([`instance-${winner}.lock`]);
      expect(await fs.readFile(file, "utf8")).toBe(valid);
    });
  }
});

describe("review36 K164 actions during a takeover", () => {
  it("K164 a parallel save never overwrites the agents when loading fails", async () => {
    const first = await openHarness();
    const agent = await saveAgent(first, makeAgent({ name: "Bestand", memory: "Wichtig" }));
    const files = await readFiles(first);
    const other = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { stdio: "ignore" });
    const claim = JSON.stringify({ pid: other.pid, started: null, token: "fremd" });
    const h = await restartFrom(first, { files: { ...files, "instance-9.lock": claim } });
    const ended = new Promise((resolve) => other.once("exit", resolve));
    other.kill("SIGKILL");
    await ended;
    const before = await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8");
    const memory = path.join(h.dataDir, "memory", `${agent.id}.md`);
    const original = fs.readFile;
    let started = () => {};
    let release = () => {};
    const reading = new Promise<void>((resolve) => (started = resolve));
    const gate = new Promise<void>((resolve) => (release = resolve));
    (fs as any).readFile = async (target: any, ...rest: any[]) => {
      if (String(target) !== memory) return (original as any)(target, ...rest);
      started();
      await gate;
      throw Object.assign(new Error("Lesefehler"), { code: "EIO" });
    };
    try {
      const list = h.rpc("list").then(() => "ok", () => "blockiert");
      await reading;
      const save = saveAgent(h, makeAgent({ name: "Neu" })).then(() => "ok", () => "blockiert");
      await new Promise((resolve) => setTimeout(resolve, 20));
      release();
      expect(await Promise.all([list, save])).toEqual(["blockiert", "blockiert"]);
    } finally {
      (fs as any).readFile = original;
    }
    expect(await fs.readFile(path.join(h.dataDir, "agents.json"), "utf8")).toBe(before);
  });
});

describe("review36 K165 failed start with a joined folder", () => {
  it("K165 disables the joined folder and never starts a second core", async () => {
    const context = (registerRpc: (handlers: any) => Promise<any>) => {
      const agents: string[] = [];
      let transform: ((editor: any) => void) | null = null;
      const reload = async () => {
        agents.length = 0;
        transform?.({ update: (id: string) => agents.push(id) });
      };
      const hook = async () => undefined;
      const ctx: any = {
        agent: { transform: async (callback: any) => { transform = callback; await reload(); }, reload },
        permission: { hook },
        tool: { hook },
        rpc: { register: (_definition: any, registered: any) => registerRpc(registered) },
      };
      return { ctx, agents };
    };
    let cores = 0;
    let calls = 0;
    const setup = sharedSetup(() => `k165-${process.pid}`, async (ctx: any) => {
      cores += 1;
      await ctx.agent.transform((editor: any) => editor.update("bot"));
      await ctx.permission.hook("evaluate", () => undefined);
      await ctx.tool.hook("execute.after", () => undefined);
      await ctx.rpc.register({}, { save: async () => (calls += 1) });
      throw new Error("Start fehlgeschlagen");
    });
    let reached = () => {};
    let release = () => {};
    const registering = new Promise<void>((resolve) => (reached = resolve));
    const gate = new Promise<void>((resolve) => (release = resolve));
    const first = context(async () => {
      reached();
      await gate;
      throw new Error("RPC nicht verfügbar");
    });
    let handlers: any;
    const second = context(async (registered) => {
      handlers = registered;
      return { events: { emit: async () => undefined } };
    });
    const start = (setup as any)(first.ctx);
    await registering;
    await (setup as any)(second.ctx);
    expect(second.agents).toEqual(["bot"]);
    await handlers.save();
    release();
    await expect(start).rejects.toThrow();
    await expect(handlers.save()).rejects.toThrow(/nicht aktiv/);
    expect(calls).toBe(1);
    expect(second.agents).toEqual([]);
    await expect((setup as any)(context(async () => undefined).ctx)).rejects.toThrow(/vollständig neu starten/);
    expect(cores).toBe(1);
  });
});

describe("review36 W183", () => {
  it("W183 never deletes a hidden automation that belongs to another agent", async () => {
    const { h, agent, oldAuto } = await withRoutine("W183");
    const files = await readFiles(h);
    const data = JSON.parse(files["agents.json"]);
    data.agents.push({ ...cloneHost(data.agents[0]), id: "zweiter-bot", name: "Zweiter", sessionID: null, previousSessions: [] });
    const hr = await restartFrom(h, {
      files: { ...files, "agents.json": JSON.stringify(data) },
      hiddenAutomations: [oldAuto],
    });
    await expect(hr.rpc("remove", { id: "zweiter-bot" })).rejects.toThrow();
    expect(hr.automations.has(oldAuto)).toBe(true);
    expect((await diskAgent(hr, agent.id)).routine.automationId).toBe(oldAuto);
  });
});
