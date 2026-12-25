import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, expect, it } from "vitest";
import type { AgentView } from "../src/types.js";
import { createBackup, restoreBackup } from "../src/backup.js";
import { createHarness, type Harness } from "./harness.js";

let h: Harness | null = null;
afterEach(async () => {
  await h?.cleanup();
  h = null;
});
const start = async () => (h = await createHarness());
const rpc = (method: string, input: object = {}) => h!.rpc(method, input as any) as Promise<any>;
const routine = { enabled: true, name: "Täglich", trigger: { type: "cron", cron: "0 9 * * *" }, prompt: "Los" };

async function fill() {
  await start();
  const directory = h!.workdir;
  const lead: AgentView = await rpc("save", { input: { name: "Chef", memory: "Merksatz", directory, preset: "autonomous", mcpServers: ["wetter"], customSkills: [{ id: "eigen", name: "Eigen", description: "x", content: "Inhalt" }] } });
  const helper: AgentView = await rpc("save", { input: { name: "Helfer", directory } });
  await rpc("saveRoutine", { agentId: lead.id, routine });
  await rpc("setLimits", { agentId: lead.id, limits: { dayRuns: 3 } });
  const team = await rpc("saveTeam", { input: { name: "Crew", goal: "Ziel", memberIDs: [helper.id, lead.id], leadID: lead.id, directory } });
  await rpc("saveRoutine", { teamId: team.id, routine });
  await rpc("setLimits", { teamId: team.id, limits: { runCost: 2 } });
  await rpc("setTeamBoard", { id: team.id, board: "Notiz" });
  const { data, filename } = await rpc("exportAll");
  return { lead, helper, team, data: data as string, filename: filename as string };
}
async function write(data: unknown) {
  const file = path.join(h!.workdir, "b.json");
  await fs.writeFile(file, typeof data === "string" ? data : JSON.stringify(data));
  return file;
}

it("brings everything to another computer, with routines switched off", async () => {
  const { lead, data, filename } = await fill();
  expect(filename).toMatch(/^opencode-bots-\d{4}-\d\d-\d\d\.backup\.json$/);
  for (const inner of ["automationId", "sessionID", "ses_"]) expect(data).not.toContain(inner);
  await h!.cleanup();
  await start();
  const moved = JSON.parse(data);
  for (const item of [...moved.agents, ...moved.teams]) item.directory = h!.workdir;
  const file = await write(moved);
  expect(await rpc("previewImport", { path: file })).toEqual({ isBackup: true, agents: ["Chef", "Helfer"], teams: ["Crew"], known: [], doubled: [] });
  expect(await rpc("importAll", { path: file })).toEqual({ agents: 2, teams: 1, problems: [] });
  const { agents, teams } = await rpc("list");
  const chef = agents.find((item: AgentView) => item.name === "Chef");
  expect(chef).toMatchObject({ preset: "autonomous", mcpServers: ["wetter"], customSkills: [{ content: "Inhalt" }], routines: [{ name: "Täglich", enabled: false, status: "off" }] });
  expect((await rpc("get", { id: chef.id })).memory ?? chef.memory).toBe("Merksatz");
  expect((await rpc("getLimits", { agentId: chef.id })).limits).toEqual({ dayRuns: 3 });
  const [team] = teams;
  expect(team).toMatchObject({ name: "Crew", goal: "Ziel", leadID: chef.id, routines: [{ enabled: false }] });
  expect(team.memberIDs).toHaveLength(2);
  expect((await rpc("getTeamBoard", { id: team.id })).board).toBe("Notiz");
  expect((await rpc("getLimits", { teamId: team.id })).limits).toEqual({ runCost: 2 });
  expect(h!.automations.size).toBe(0);
  expect(chef.id).not.toBe(lead.id);
});

it("leaves alone what is here, and brings back only what was deleted", async () => {
  const { lead, helper, team, data } = await fill();
  const file = await write(data);
  await rpc("setMemory", { id: lead.id, memory: "Neuer" });
  expect((await rpc("previewImport", { path: file })).known).toEqual(["Chef", "Helfer", "Crew"]);
  expect(await rpc("importAll", { path: file })).toEqual({ agents: 0, teams: 0, problems: [] });
  await rpc("removeTeam", { id: team.id });
  await rpc("remove", { id: helper.id });
  expect(await rpc("importAll", { path: file })).toEqual({ agents: 1, teams: 1, problems: [] });
  const { agents, teams } = await rpc("list");
  expect(agents.map((item: AgentView) => item.name).sort()).toEqual(["Chef", "Helfer"]);
  expect(teams[0].leadID).toBe(lead.id);
  expect(teams[0].memberIDs).toContain(agents.find((item: AgentView) => item.name === "Helfer").id);
  expect((await rpc("exportAgent", { id: lead.id })).data).toContain("Neuer");
});

it("restores the rest when something does not fit here", async () => {
  const { data } = await fill();
  await h!.cleanup();
  await start();
  const backup = JSON.parse(data);
  backup.agents.sort((a: AgentView, b: AgentView) => a.name.localeCompare(b.name));
  backup.agents[1].skills = ["../x"];
  backup.agents[1].directory = backup.teams[0].directory = h!.workdir;
  backup.agents[0].directory = "/gibt/es/nicht";
  const { agents, teams, problems } = await rpc("importAll", { path: await write(backup) });
  expect([agents, teams]).toEqual([1, 1]);
  expect(problems).toHaveLength(3);
  const chef = (await rpc("list")).agents[0] as AgentView;
  // The folder that is used now is named (W282).
  for (const text of ["Chef", "/gibt/es/nicht", chef.directory!]) expect(problems[0]).toContain(text);
  expect(problems[1]).toMatch(/^Helfer: /);
  expect(problems[2]).toMatch(/^Crew: /);
});

it.each([
  ["a newer version", (b: any) => ({ ...b, version: 2 }), /neueren Version|newer version/],
  ["entries without a name", (b: any) => ({ ...b, agents: [{ id: "x" }] }), /beschädigt|damaged/],
  ["the same ID twice", (b: any) => ({ ...b, agents: [b.agents[0], b.agents[0]] }), /beschädigt|damaged/],
  ["no list of teams", (b: any) => ({ ...b, teams: null }), /beschädigt|damaged/],
  ["no JSON", () => "{", /JSON/],
])("imports nothing from a file with %s", async (_, change, message) => {
  const { data } = await fill();
  const file = await write(change(JSON.parse(data)));
  await expect(rpc("previewImport", { path: file })).rejects.toThrow(message);
  await expect(rpc("importAll", { path: file })).rejects.toThrow(message);
  expect((await rpc("list")).agents).toHaveLength(2);
});

it("saves no incomplete backup, and knows the file of a single agent", async () => {
  const { lead } = await fill();
  const file = await write((await rpc("exportAgent", { id: lead.id })).data);
  expect((await rpc("previewImport", { path: file })).isBackup).toBe(false);
  await expect(rpc("importAll", { path: file })).rejects.toThrow();
  const memory = path.join(h!.dataDir, "memory", `${lead.id}.md`);
  await fs.rm(memory);
  await fs.mkdir(memory);
  await expect(rpc("exportAll")).rejects.toThrow();
});

it("goes on after single failures, and says when somebody else leads the team (W280)", async () => {
  const calls: string[] = [];
  const backup = createBackup(
    [{ id: "a", name: "A" }, { id: "b", name: "B" }],
    [{ id: "t", name: "T", memberIDs: ["a", "b"], leadID: "a", board: "Notiz", limits: { dayRuns: 1 }, routines: [routine, routine] }],
  );
  const { problems, ...counts } = await restoreBackup(backup, {
    agents: [],
    teams: [],
    isFolder: async () => true,
    call: async (method, input) => {
      calls.push(method);
      if (method === "setLimits" || input.data?.agent.name === "A") throw new Error("kaputt");
      return { id: "neu", directory: "/x" };
    },
  });
  expect(counts).toEqual({ agents: 1, teams: 1 });
  expect(calls).toEqual(["importAgent", "importAgent", "saveTeam", "setLimits", "setTeamBoard", "saveRoutine", "saveRoutine"]);
  expect(problems).toHaveLength(4);
  expect(problems[2]).toMatch(/lead|Leitung/);
});

it.each([
  ["open", {}, false],
  ["settled", { completed: true }, true],
])("saves a backup only when no change of a routine is left half done: %s (K213)", async (_, state, isSaved) => {
  const { lead } = await fill();
  const record = JSON.parse(await fs.readFile(path.join(h!.dataDir, "agents.json"), "utf8")).agents.find((item: AgentView) => item.id === lead.id);
  const { sessionID, sessionDirectory, previousSessions } = record;
  const before = { sessionID, sessionDirectory, previousSessions, routine: null, name: "Chef" };
  const journal = { version: 3, txId: "open-1", agentId: lead.id, createdAt: 1, oldRecord: before, newRecord: { ...before, routine: { ...routine, automationId: null } }, oldAutomationId: null, newAutomationId: null, createdRecord: null, recoveredOldAutomationId: null, ...state };
  const folder = path.join(h!.dataDir, "routine-journals");
  await fs.mkdir(folder, { recursive: true });
  await fs.writeFile(path.join(folder, "open-1.json"), JSON.stringify(journal));
  expect((await rpc("list")).repairs).toHaveLength(isSaved ? 0 : 1);
  if (isSaved) expect(JSON.parse((await rpc("exportAll")).data).agents).toHaveLength(2);
  else await expect(rpc("exportAll")).rejects.toThrow(/Reparaturfall|repair case/);
});

it("saves a backup after a finished change of the lead and finished deletions (H189)", async () => {
  const { lead, helper, team } = await fill();
  await rpc("teamSession", { id: team.id });
  await rpc("saveTeam", { id: team.id, input: { ...team, leadID: helper.id } });
  await rpc("remove", { id: lead.id });
  const saved = JSON.parse((await rpc("exportAll")).data);
  expect(saved.teams).toMatchObject([{ leadID: helper.id, memberIDs: [helper.id] }]);
  await rpc("removeTeam", { id: team.id });
  expect(JSON.parse((await rpc("exportAll")).data)).toMatchObject({ agents: [{ name: "Helfer" }], teams: [] });
});

it("saves no backup when it is unclear what was being deleted (H189)", async () => {
  await fill();
  const folder = path.join(h!.dataDir, "deletion-intents");
  await fs.mkdir(folder, { recursive: true });
  await fs.writeFile(path.join(folder, "del-1.json"), "{");
  await expect(rpc("exportAll")).rejects.toThrow(/del-1/);
});

it.each(["limits.json", "routines.json"])("saves no backup without a readable %s (H188)", async (name) => {
  await fill();
  const files: Record<string, string> = {};
  for (const file of ["agents.json", "teams.json", "limits.json", "routines.json"]) files[file] = await fs.readFile(path.join(h!.dataDir, file), "utf8");
  await h!.cleanup();
  h = await createHarness({ files: { ...files, [name]: "{" } });
  await expect(rpc("exportAll")).rejects.toThrow();
});

it.each([
  ["the chat is gone", true],
  ["the host gives no answer", false],
])("settles a change of the lead only when it is certain: %s (W283)", async (_, isGone) => {
  const { lead, helper, team } = await fill();
  const sessionID = "ses-team-weg";
  const files: Record<string, string> = {};
  for (const name of ["agents.json", "teams.json"]) files[name] = await fs.readFile(path.join(h!.dataDir, name), "utf8");
  const stored = JSON.parse(files["teams.json"]!);
  Object.assign(stored.teams[0], { sessionID, sessionDirectory: stored.teams[0].directory });
  files["teams.json"] = JSON.stringify(stored);
  const { memberIDs } = stored.teams[0];
  files["team-lead-journals.json"] = JSON.stringify({ version: 1, items: [{ txId: "lead-1", teamId: team.id, sessionID, fromLeadId: helper.id, toLeadId: lead.id, oldMemberIDs: memberIDs, newMemberIDs: memberIDs, createdAt: 1, state: "planned" }] });
  await h!.cleanup();
  h = await createHarness({ files, sessionGetFailures: isGone ? [] : Array.from({ length: 10 }, () => ({ sessionID, error: new Error("HTTP 500") })) });
  if (isGone) expect(JSON.parse((await rpc("exportAll")).data).teams).toHaveLength(1);
  else await expect(rpc("exportAll")).rejects.toThrow(/Reparaturfall|repair case/);
});
