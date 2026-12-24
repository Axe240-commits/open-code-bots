import type { AgentView, ListResult, MetaView, TeamView } from "../types.js";

type RpcClient = {
  list(input: Record<string, never>): Promise<unknown>;
};

export const EMPTY_META: MetaView = {
  skills: [],
  models: [],
  defaultDirectory: "",
};

// Module-level cache keeps object identity stable across polls. The host rebuilds only what changed.
let cachedAgents: AgentView[] = [];
let cachedTeams: TeamView[] = [];
let cachedMeta: MetaView = EMPTY_META;

function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return false;
  }
}

/**
 * Keeps the previous object references for unchanged entries so list rows and identity-keyed
 * subtrees are not rebuilt on every poll.
 */
export function reconcileEntries<T extends { id: string }>(previous: T[], next: T[]): T[] {
  if (previous.length === 0) return next;
  const previousById = new Map(previous.map((item) => [item.id, item]));
  let changed = previous.length !== next.length;
  const merged = next.map((item, index) => {
    const old = previousById.get(item.id);
    if (old && sameValue(old, item)) {
      if (previous[index] !== old) changed = true;
      return old;
    }
    changed = true;
    return item;
  });
  if (!changed) return previous;
  return merged;
}

export async function refreshAgents(rpc: RpcClient): Promise<ListResult> {
  const result = (await rpc.list({})) as ListResult;
  const nextAgents = Array.isArray(result?.agents) ? result.agents : [];
  const nextTeams = Array.isArray((result as any)?.teams) ? ((result as any).teams as TeamView[]) : [];
  const nextMeta: MetaView = {
    skills: Array.isArray(result?.meta?.skills) ? result.meta.skills : [],
    models: Array.isArray(result?.meta?.models) ? result.meta.models : [],
    defaultDirectory: result?.meta?.defaultDirectory ?? "",
  };
  const repairs = Array.isArray((result as any)?.repairs) ? (result as any).repairs : [];
  cachedAgents = reconcileEntries(cachedAgents, nextAgents);
  cachedTeams = reconcileEntries(cachedTeams, nextTeams);
  if (!sameValue(cachedMeta, nextMeta)) cachedMeta = nextMeta;
  return { agents: cachedAgents, teams: cachedTeams, meta: cachedMeta, repairs };
}

export function resetStateCache(): void {
  cachedAgents = [];
  cachedTeams = [];
  cachedMeta = EMPTY_META;
}
