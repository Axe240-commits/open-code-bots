import { say } from "./server-i18n.js";
import type { BackupPreview, RestoreResult } from "./types.js";

const FORMAT = "opencode-agent-sidebar-backup";
const VERSION = 1;

type Data = Record<string, any>;
export type Backup = { format: typeof FORMAT; version: number; exportedAt: string; agents: Data[]; teams: Data[] };

export type RestoreOptions = {
  /** What is here already. The same ID means the same agent or team. */
  agents: Array<{ id: string; name: string }>;
  teams: Array<{ id: string; name: string }>;
  /** The same way an agent or team gets here from the interface, with the same checks. */
  call(method: "importAgent" | "saveTeam" | "setTeamBoard" | "saveRoutine" | "setLimits", input: Data): Promise<Data>;
  isFolder(directory: string): Promise<boolean>;
};

const isObject = (value: unknown): value is Data => !!value && typeof value === "object" && !Array.isArray(value);

export const createBackup = (agents: Data[], teams: Data[]): Backup => ({ format: FORMAT, version: VERSION, exportedAt: new Date().toISOString(), agents, teams });

/** `null` for any other file, such as that of a single agent. Throws if it is a backup that cannot be used. */
export function parseBackup(data: unknown): Backup | null {
  if (!isObject(data) || data.format !== FORMAT) return null;
  if (typeof data.version === "number" && data.version > VERSION) throw new Error(say("This backup comes from a newer version of the plugin. Please update the plugin first."));
  const isEntry = (item: unknown) => isObject(item) && typeof item.id === "string" && item.id !== "" && typeof item.name === "string" && item.name.trim() !== "";
  if (data.version !== VERSION || ![data.agents, data.teams].every((list) => Array.isArray(list) && list.every(isEntry) && new Set(list.map((item) => item.id)).size === list.length)) {
    throw new Error(say("The backup is damaged; nothing was imported."));
  }
  return data as Backup;
}

export function previewBackup(backup: Backup | null, here: Pick<RestoreOptions, "agents" | "teams">): BackupPreview {
  const view: BackupPreview = { isBackup: !!backup, agents: [], teams: [], known: [], doubled: [] };
  for (const kind of ["agents", "teams"] as const) {
    for (const { id, name } of backup?.[kind] ?? []) {
      if (here[kind].some((item) => item.id === id)) view.known.push(name);
      else {
        view[kind].push(name);
        if (here[kind].some((item) => item.name === name)) view.doubled.push(name);
      }
    }
  }
  return view;
}

/** Only adds: whatever is here stays as it is. One entry that fails does not keep the others from being restored. */
export async function restoreBackup(backup: Backup, options: RestoreOptions): Promise<RestoreResult> {
  const result: RestoreResult = { agents: 0, teams: 0, problems: [] };
  const attempt = async (name: string, work: () => Promise<unknown>): Promise<boolean> => {
    try {
      await work();
      return true;
    } catch (error) {
      result.problems.push(`${name}: ${error instanceof Error ? error.message : String(error)}`);
      return false;
    }
  };
  /** Often another computer, where the folder may be missing. */
  const folderFor = async (item: Data): Promise<string | null> => (typeof item.directory === "string" && item.directory && (await options.isFolder(item.directory)) ? item.directory : null);
  const tellFolder = (item: Data, wanted: string | null, created: Data): void => {
    if (item.directory && !wanted) result.problems.push(say("{{name}}: The working folder {{directory}} does not exist here; {{used}} is used instead. You can change that in the editor.", { name: item.name, directory: String(item.directory), used: String(created.directory) }));
  };
  const setLimits = async (item: Data, target: Data) => {
    if (isObject(item.limits) && Object.keys(item.limits).length > 0) await attempt(item.name, () => options.call("setLimits", { ...target, limits: item.limits }));
  };

  /** IDs in the backup and what they are here. */
  const ids = new Map<string, string>();
  for (const item of backup.agents) {
    if (options.agents.some(({ id }) => id === item.id)) {
      ids.set(item.id, item.id);
      continue;
    }
    const { id, limits: _, ...agent } = item;
    const directory = await folderFor(item);
    await attempt(item.name, async () => {
      const created = await options.call("importAgent", { data: { agent: { ...agent, directory } } });
      ids.set(id, created.id);
      result.agents++;
      tellFolder(item, directory, created);
      await setLimits(item, { agentId: created.id });
      if (created.routineError) throw new Error(created.routineError);
    });
  }

  for (const item of backup.teams) {
    if (options.teams.some(({ id }) => id === item.id)) continue;
    const members: unknown[] = Array.isArray(item.memberIDs) ? item.memberIDs : [];
    const memberIDs = members.flatMap((id) => ids.get(id as string) ?? []);
    if (memberIDs.length < members.length) result.problems.push(say("{{name}}: {{count}} members are missing.", { name: item.name, count: members.length - memberIDs.length }));
    const directory = await folderFor(item);
    await attempt(item.name, async () => {
      const { name, emoji, color, description, goal } = item;
      const chatMode = item.chatMode === "mentions" ? "mentions" : "all";
      const noLead = item.noLead === true;
      const leadID = ids.get(item.leadID) ?? null;
      const created = await options.call("saveTeam", { input: { name, emoji, color, description, goal, memberIDs, leadID, noLead, chatMode, directory } });
      const { id } = created;
      result.teams++;
      tellFolder(item, directory, created);
      if (!noLead && !leadID) result.problems.push(say("{{name}}: The lead is missing, so another member leads the team now.", { name }));
      await setLimits(item, { teamId: id });
      if (typeof item.board === "string" && item.board) await attempt(name, () => options.call("setTeamBoard", { id, board: item.board }));
      for (const routine of Array.isArray(item.routines) ? item.routines : []) {
        await attempt(name, () => options.call("saveRoutine", { teamId: id, routine: { ...routine, enabled: false } }));
      }
    });
  }
  return result;
}
