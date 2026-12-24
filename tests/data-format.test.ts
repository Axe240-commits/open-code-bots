import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { type Migration, MIGRATIONS, migrateData, unknownFields } from "../src/data-format.js";
import { createHarness, type Harness } from "./harness.js";

const fixture = (name: string) => fs.readFile(path.resolve(import.meta.dirname, "fixtures", name), "utf8");

let harness: Harness | null = null;
afterEach(async () => {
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

  it("leaves damaged files as they are", async () => {
    const agents = '[{"id":"bot-alt"},{"id":"bot-alt"}]';
    await start({ "agents.json": agents, "teams.json": "{kaputt" });
    await expect(harness!.rpc("save", { input: { name: "X" } })).rejects.toThrow();
    expect(await stored("agents.json")).toBe(agents);
    expect(await stored("teams.json")).toBe("{kaputt");
    expect(await backups()).toEqual([]);
  });
});
