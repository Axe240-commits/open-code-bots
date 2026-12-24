import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type Migration, MIGRATIONS, migrateData, unknownFields } from "../src/data-format.js";
import { createHarness, type Harness } from "./harness.js";
import { keepSingleRoutine } from "./single-routine.js";

// The code for the single routine from before the list; see src/single-routine.ts.
keepSingleRoutine([
  "completes a routine journal whose record has unknown fields",
]);

const fixture = (name: string) => fs.readFile(path.resolve(import.meta.dirname, "fixtures", name), "utf8");

let harness: Harness | null = null;
afterEach(async () => {
  vi.restoreAllMocks();
  await harness?.cleanup();
  harness = null;
});
const start = async (files: Record<string, string>) => (harness = await createHarness({ files }));
const stored = (name: string) => fs.readFile(path.join(harness!.dataDir, name), "utf8");
const backups = () => fs.readdir(path.join(harness!.dataDir, "backups")).catch(() => [] as string[]);

describe("migrations", () => {
  it("lifts version 1 to a later version without losing fields", async () => {
    const v1 = JSON.parse(await fixture("agents-v1.json"));
    const before = structuredClone(v1);
    const toV2: Migration = (raw) => {
      const data = raw as { agents: object[] };
      return { ...data, agents: data.agents.map((agent) => ({ limits: null, ...agent })) };
    };
    const v2 = migrateData("agents.json", v1, [...MIGRATIONS["agents.json"], toV2]);
    expect(v2).toEqual({ ...before, version: 2, agents: [{ ...before.agents[0], limits: null }] });
    expect(v1).toEqual(before);
    // Version 0 runs through both steps.
    const v0 = JSON.parse(await fixture("agents-v0.json"));
    expect(migrateData("agents.json", v0, [...MIGRATIONS["agents.json"], toV2])).toEqual({ version: 2, agents: before.agents.map((agent: object) => ({ ...agent, limits: null })) });
  });

  it("finds only the fields that are unknown", () => {
    expect(unknownFields({ id: "a", memory: "x", extra: 1 }, { id: "", optional: undefined }, ["memory"])).toEqual({ extra: 1 });
    expect(unknownFields([1], {})).toEqual({});
  });
});

describe("data files at startup", () => {
  it("migrates files without a version and keeps a byte-exact backup", async () => {
    const agents = await fixture("agents-v0.json");
    const teams = await fixture("teams-v0.json");
    await start({ "agents.json": agents, "teams.json": teams });
    expect(JSON.parse(await stored("agents.json"))).toEqual({ version: 1, agents: JSON.parse(agents) });
    expect(JSON.parse(await stored("teams.json"))).toEqual({ version: 1, ...JSON.parse(teams) });
    const names = (await backups()).sort();
    expect(names.map((name) => name.replace(/-v0-.*/, "-v0"))).toEqual(["agents-v0", "teams-v0"]);
    expect(await stored(`backups/${names[0]}`)).toBe(agents);
    expect(await stored(`backups/${names[1]}`)).toBe(teams);
    const list = await harness!.rpc("list");
    expect(list.agents.map((agent: any) => agent.name)).toEqual(["Alt"]);
    expect(list.teams[0].memberIDs).toEqual(["bot-alt"]);
  });

  it("leaves current files untouched and without a backup", async () => {
    const agents = await fixture("agents-v1.json");
    await start({ "agents.json": agents });
    expect(await stored("agents.json")).toBe(agents);
    expect(await backups()).toEqual([]);
  });

  it("keeps unknown fields of the file, the bots and the teams when saving", async () => {
    await start({ "agents.json": await fixture("agents-v1.json"), "teams.json": await fixture("teams-v0.json") });
    const { agents, teams } = await harness!.rpc("list");
    await harness!.rpc("save", { id: "bot-alt", input: { ...agents[0], name: "Neu" } });
    await harness!.rpc("saveTeam", { id: "team-alt", input: { ...teams[0], name: "Neuteam" } });
    const savedAgents = JSON.parse(await stored("agents.json"));
    expect(savedAgents).toMatchObject({ version: 1, futureSetting: "bleibt", agents: [{ name: "Neu", futureField: { a: 1 } }] });
    expect(savedAgents.agents[0]).not.toHaveProperty("memory");
    expect(JSON.parse(await stored("teams.json"))).toMatchObject({ version: 1, teams: [{ name: "Neuteam", futureField: [1, 2] }] });
  });

  it.each([
    ["agents.json", 2, "neueren Version"],
    ["teams.json", 2, "neueren Version"],
    ["agents.json", "1", "ungültige Versionsnummer"],
    ["teams.json", 0, "ungültige Versionsnummer"],
    ["agents.json", null, "ungültige Versionsnummer"],
  ])("blocks everything when %s has version %j", async (name, version, reason) => {
    // The other file is outdated: not even that one may be migrated.
    const other = name === "agents.json" ? "teams.json" : "agents.json";
    const files: Record<string, string> = {
      [name]: JSON.stringify({ version, agents: [], teams: [] }),
      [other]: await fixture(other === "agents.json" ? "agents-v0.json" : "teams-v0.json"),
    };
    await start(files);
    await expect(harness!.rpc("list")).rejects.toThrow(reason);
    await expect(harness!.rpc("save", { input: { name: "X" } })).rejects.toThrow(name);
    for (const [file, content] of Object.entries(files)) expect(await stored(file)).toBe(content);
    expect(await backups()).toEqual([]);
  });

  it("changes nothing when the backup fails", async () => {
    const agents = await fixture("agents-v0.json");
    await start({ "agents.json": agents, backups: "keine Ordner" });
    await expect(harness!.rpc("list")).rejects.toThrow("agents.json");
    expect(await stored("agents.json")).toBe(agents);
  });

  it.each([
    ["agents.json", '[{"id":"bot-alt"},{"id":"bot-alt"}]'],
    ["agents.json", "{kaputt"],
    ["teams.json", "{kaputt"],
    ["teams.json", '{"teams":[{"id":"../x"}]}'],
  ])("changes neither file when %s is damaged: %s", async (name, content) => {
    const other = name === "agents.json" ? "teams.json" : "agents.json";
    const valid = await fixture(other === "agents.json" ? "agents-v0.json" : "teams-v0.json");
    await start({ [name]: content, [other]: valid });
    await expect(harness!.rpc("save", { input: { name: "X" } })).rejects.toThrow(name);
    expect(await stored(name)).toBe(content);
    expect(await stored(other)).toBe(valid);
    expect(await backups()).toEqual([]);
  });

  it("changes nothing when a file cannot be read for a moment", async () => {
    const agents = await fixture("agents-v0.json");
    const teams = await fixture("teams-v0.json");
    const original = fs.readFile;
    let failed = false;
    vi.spyOn(fs, "readFile").mockImplementation((async (file: any, ...rest: any[]) => {
      if (!failed && String(file).endsWith("/teams.json")) {
        failed = true;
        throw Object.assign(new Error("EIO"), { code: "EIO" });
      }
      return (original as any)(file, ...rest);
    }) as any);
    await start({ "agents.json": agents, "teams.json": teams });
    expect(failed).toBe(true);
    await expect(harness!.rpc("list")).rejects.toThrow("teams.json");
    expect(await stored("agents.json")).toBe(agents);
    expect(await stored("teams.json")).toBe(teams);
  });

  it("does not overwrite a file that changes during the backup", async () => {
    const newer = JSON.stringify({ version: 2, agents: [] });
    const original = fs.writeFile;
    vi.spyOn(fs, "writeFile").mockImplementation((async (file: any, ...rest: any[]) => {
      await (original as any)(file, ...rest);
      const { dir, base } = path.parse(String(file));
      if (dir.endsWith("/backups") && base.startsWith("agents-v0-")) await original(path.join(dir, "../agents.json"), newer);
    }) as any);
    await start({ "agents.json": await fixture("agents-v0.json") });
    await expect(harness!.rpc("list")).rejects.toThrow("außerhalb");
    expect(await stored("agents.json")).toBe(newer);
    expect(await backups()).toHaveLength(1);
  });

  it.each(["migration", "save"])("does not overwrite a file that changes while the new one is written (%s)", async (step) => {
    const newer = JSON.stringify({ version: 2, agents: [] });
    const original = fs.writeFile;
    const change = () =>
      vi.spyOn(fs, "writeFile").mockImplementation((async (file: any, ...rest: any[]) => {
        await (original as any)(file, ...rest);
        if (String(file).includes("/agents.json.tmp-")) await original(String(file).replace(/\.tmp-.*/, ""), newer);
      }) as any);
    if (step === "migration") change();
    await start({ "agents.json": await fixture(step === "migration" ? "agents-v0.json" : "agents-v1.json") });
    if (step === "save") change();
    await expect(harness!.rpc("save", { input: { name: "X" } })).rejects.toThrow("außerhalb");
    expect(await stored("agents.json")).toBe(newer);
    expect((await fs.readdir(harness!.dataDir)).filter((name) => name.includes(".tmp-"))).toEqual([]);
  });

  it("finishes the migration after a crash between the two files", async () => {
    const teams = await fixture("teams-v0.json");
    const original = fs.rename;
    vi.spyOn(fs, "rename").mockImplementation(async (from, to) => {
      if (String(to).endsWith("/teams.json")) throw new Error("Absturz");
      return original(from, to);
    });
    await start({ "agents.json": await fixture("agents-v0.json"), "teams.json": teams });
    await expect(harness!.rpc("list")).rejects.toThrow("Absturz");
    expect(JSON.parse(await stored("agents.json")).version).toBe(1);
    expect(await stored("teams.json")).toBe(teams);
    vi.restoreAllMocks();
    await restart(await snapshot());
    expect((await harness!.rpc("list")).teams).toHaveLength(1);
    expect(JSON.parse(await stored("teams.json")).version).toBe(1);
  });
});

/** All files of the data folder, as they are right now. */
async function snapshot(): Promise<Record<string, string>> {
  const root = harness!.dataDir;
  const files: Record<string, string> = {};
  for (const entry of await fs.readdir(root, { recursive: true, withFileTypes: true })) {
    const file = path.join(entry.parentPath, entry.name);
    if (entry.isFile() && !entry.name.includes(".tmp-") && !entry.name.endsWith(".lock")) files[path.relative(root, file)] = await fs.readFile(file, "utf8");
  }
  return files;
}
async function restart(files: Record<string, string>) {
  const sessions = [...harness!.sessions.values()].map((item) => structuredClone(item));
  const automations = [...harness!.automations.values()].map((item) => structuredClone(item));
  await harness!.cleanup();
  harness = null;
  harness = await createHarness({ files, sessions, automations });
}

describe("saving damaged files", () => {
  const raw = (file?: unknown) => harness!.rpc("rawFile", file === undefined ? {} : { file });

  it("returns the unchanged bytes while loading fails, and changes nothing", async () => {
    await start({ "agents.json": "{kaputt", "teams.json": '{"version":1,"teams":[]}' });
    expect((await raw()).files).toEqual(["agents.json", "teams.json"]);
    expect(await raw("agents.json")).toEqual({ filename: "agents.json", bytes: [...Buffer.from("{kaputt")] });
    // Bytes that are not valid UTF-8 survive too.
    const bytes = Buffer.from([0x7b, 0xff, 0xfe, 0x00]);
    await fs.writeFile(path.join(harness!.dataDir, "agents.json"), bytes);
    expect(Buffer.from((await raw("agents.json")).bytes).equals(bytes)).toBe(true);
    await expect(harness!.rpc("save", { input: { name: "X" } })).rejects.toThrow("agents.json");
    expect((await fs.readFile(path.join(harness!.dataDir, "agents.json"))).equals(bytes)).toBe(true);
  });

  it("offers only the two data files and no symlinks", async () => {
    await start({ "agents.json": "{kaputt", "session-owners.json": "{}" });
    expect((await raw()).files).toEqual(["agents.json"]);
    for (const file of ["session-owners.json", "../agents.json", "memory/bot-alt.md", "teams.json", "toString", 1, null]) {
      await expect(raw(file), String(file)).rejects.toThrow("nicht exportiert");
    }
    const target = path.join(harness!.root, "fremd.json");
    await fs.writeFile(target, "geheim");
    await fs.symlink(target, path.join(harness!.dataDir, "teams.json"));
    expect((await raw()).files).toEqual(["agents.json"]);
    await expect(raw("teams.json")).rejects.toThrow("nicht exportiert");
    await fs.rm(path.join(harness!.dataDir, "teams.json"));
    await fs.link(target, path.join(harness!.dataDir, "teams.json"));
    await expect(raw("teams.json")).rejects.toThrow("nicht exportiert");
    await fs.rm(path.join(harness!.dataDir, "teams.json"));
    await fs.mkdir(path.join(harness!.dataDir, "teams.json"));
    expect((await raw()).files).toEqual(["agents.json"]);
  });

  it("neither takes over the data folder of another process nor reads there", async () => {
    const other = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { stdio: "ignore" });
    try {
      const agents = await fixture("agents-v0.json");
      await start({ "agents.json": agents, "instance-1.lock": JSON.stringify({ pid: other.pid, started: null, token: "fremd" }) });
      const before = await fs.readdir(harness!.dataDir);
      const write = vi.spyOn(fs, "writeFile");
      expect(await raw()).toEqual({ blocked: true, files: [] });
      await expect(raw("agents.json")).rejects.toThrow("nicht exportiert");
      const ended = new Promise((resolve) => other.once("exit", resolve));
      other.kill("SIGKILL");
      await ended;
      expect(await raw()).toEqual({ blocked: true, files: [] });
      expect(write).not.toHaveBeenCalled();
      expect(await fs.readdir(harness!.dataDir)).toEqual(before);
      expect(await stored("agents.json")).toBe(agents);
      // A regular call still takes over.
      expect((await harness!.rpc("list")).agents).toHaveLength(1);
      expect(await raw()).toEqual({ blocked: false, files: [] });
    } finally {
      other.kill("SIGKILL");
    }
  });

  it("stays closed when the owner of the data folder could not be checked", async () => {
    vi.spyOn(fs, "link").mockRejectedValue(Object.assign(new Error("EIO"), { code: "EIO" }));
    await start({ "agents.json": "{kaputt" });
    expect(await raw()).toEqual({ blocked: true, files: [] });
    await expect(raw("agents.json")).rejects.toThrow("nicht exportiert");
  });

  it("offers files up to 20 MB", async () => {
    await start({ "agents.json": "{kaputt" });
    const file = path.join(harness!.dataDir, "agents.json");
    await fs.truncate(file, 20 * 1024 * 1024);
    expect((await raw()).files).toEqual(["agents.json"]);
    await fs.truncate(file, 20 * 1024 * 1024 + 1);
    expect((await raw()).files).toEqual([]);
    await expect(raw("agents.json")).rejects.toThrow("nicht exportiert");
  });

  it("is closed while the data is loaded", async () => {
    await start({ "agents.json": await fixture("agents-v1.json") });
    expect((await raw()).files).toEqual([]);
    await expect(raw("agents.json")).rejects.toThrow("nicht exportiert");
  });
});

describe("unknown fields and repairs", () => {
  it("restores the unknown fields of a team after a crash while deleting its only bot", async () => {
    // A fixed folder, because every harness has its own default folder.
    const agents = (await fixture("agents-v1.json")).replace('"task"', '"directory": "/tmp", "task"');
    await start({ "agents.json": agents, "teams.json": await fixture("teams-v0.json") });
    const original = fs.rename;
    let crash: Record<string, string> | null = null;
    vi.spyOn(fs, "rename").mockImplementation(async (from, to) => {
      if (!crash && String(to).endsWith("/agents.json")) crash = await snapshot();
      return original(from, to);
    });
    await harness!.rpc("remove", { id: "bot-alt" });
    vi.restoreAllMocks();
    expect(JSON.parse(crash!["teams.json"]).teams).toEqual([]);
    expect(JSON.parse(crash!["agents.json"]).agents).toHaveLength(1);
    await restart(crash!);
    expect(JSON.parse(await stored("teams.json")).teams).toMatchObject([{ id: "team-alt", memberIDs: ["bot-alt"], futureField: [1, 2] }]);
    expect(await fs.readdir(path.join(harness!.dataDir, "deletion-intents"))).toEqual([]);
  });

  it("does not use the fields of a rejected deletion journal", async () => {
    const agents = (await fixture("agents-v1.json")).replace('"task"', '"directory": "/tmp", "task"');
    await start({ "agents.json": agents, "teams.json": await fixture("teams-v0.json") });
    const original = fs.rename;
    let crash: Record<string, string> | null = null;
    vi.spyOn(fs, "rename").mockImplementation(async (from, to) => {
      if (!crash && String(to).endsWith("/agents.json")) crash = await snapshot();
      return original(from, to);
    });
    await harness!.rpc("remove", { id: "bot-alt" });
    vi.restoreAllMocks();
    const name = Object.keys(crash!).find((file) => file.startsWith("deletion-intents/"))!;
    const { teamUnknownFields, ...journal } = JSON.parse(crash![name]);
    expect(teamUnknownFields).toEqual({ "team-alt": { futureField: [1, 2] } });
    delete crash![name];
    // The first journal restores the team as well, but contradicts the second team.
    const other = { ...journal.teamSnapshots[0], id: "team-b", name: "B" };
    const rejected = { ...journal, txId: "del-a", teamUnknownFields, teamSnapshots: [...journal.teamSnapshots, { ...other, name: "Anders" }] };
    await restart({
      ...crash!,
      "teams.json": JSON.stringify({ version: 1, teams: [other] }),
      "deletion-intents/del-a.json": JSON.stringify(rejected),
      "deletion-intents/del-b.json": JSON.stringify({ ...journal, txId: "del-b" }),
    });
    expect(await fs.readdir(path.join(harness!.dataDir, "deletion-intents"))).toEqual(["del-a.json"]);
    const teams = JSON.parse(await stored("teams.json")).teams;
    expect(teams.map((team: any) => team.id).sort()).toEqual(["team-alt", "team-b"]);
    for (const team of teams) expect(team).not.toHaveProperty("futureField");
  });

  it("does not give the fields of a deleted bot or team to a new one with the same ID", async () => {
    // Math.random() = 0.5 leads to the suffix "i".
    const agents = (await fixture("agents-v1.json")).replaceAll("bot-alt", "bot-alt-i");
    const teams = (await fixture("teams-v0.json")).replaceAll("bot-alt", "bot-alt-i").replaceAll("team-alt", "team-alt-i");
    await start({ "agents.json": agents, "teams.json": teams });
    const { agents: [agent], teams: [team] } = await harness!.rpc("list");
    await harness!.rpc("removeTeam", { id: "team-alt-i" });
    await harness!.rpc("remove", { id: "bot-alt-i" });
    const random = vi.spyOn(Math, "random").mockReturnValueOnce(0.5);
    const saved = await harness!.rpc("save", { input: { ...agent, name: "Alt" } });
    random.mockReturnValueOnce(0.5);
    await harness!.rpc("saveTeam", { input: { ...team, name: "Alt", memberIDs: [saved.id], leadID: saved.id } });
    expect(saved.id).not.toBe("bot-alt-i");
    expect(JSON.parse(await stored("agents.json")).agents[0]).not.toHaveProperty("futureField");
    expect(JSON.parse(await stored("teams.json")).teams[0]).not.toHaveProperty("futureField");
    expect(JSON.parse(await stored("teams.json")).teams[0].id).not.toBe("team-alt-i");
  });

  it("completes a routine journal whose record has unknown fields", async () => {
    await start({ "agents.json": await fixture("agents-v1.json") });
    const [agent] = (await harness!.rpc("list")).agents;
    const original = fs.rm;
    let crash: Record<string, string> | null = null;
    vi.spyOn(fs, "rm").mockImplementation(async (target, options) => {
      if (!crash && /\/routine-journals\/[^/]+\.json$/.test(String(target))) crash = await snapshot();
      return original(target, options);
    });
    await harness!.rpc("save", { id: "bot-alt", input: { ...agent, routine: { enabled: true, trigger: { type: "cron", cron: "0 9 * * *" }, prompt: "Los" } } });
    vi.restoreAllMocks();
    const name = Object.keys(crash!).find((file) => file.startsWith("routine-journals/"))!;
    const journal = JSON.parse(crash![name]);
    delete journal.completed;
    journal.finalState.record.futureField = { a: 1 };
    await restart({ ...crash!, [name]: JSON.stringify(journal) });
    const list = await harness!.rpc("list");
    expect(list.repairs ?? []).toEqual([]);
    expect(list.agents[0].repairTxId ?? null).toBeNull();
    expect(await fs.readdir(path.join(harness!.dataDir, "routine-journals"))).toEqual([]);
    expect(JSON.parse(await stored("agents.json")).agents[0].futureField).toEqual({ a: 1 });
  });
});
