import { say } from "./server-i18n.js";
import type { OpenRequest, PermissionDecision, RunOwner } from "./types.js";

/** Subagents of subagents are followed this deep. */
const MAX_DEPTH = 5;
const PARALLEL = 8;
/** Longer changes are cut; the chat shows them in full. */
const MAX_PATCH = 20_000;

type Options = {
  /** Every chat that belongs to a bot, team or running subtask. */
  sessions: () => string[];
  owner: (sessionID: string) => RunOwner | null;
  /** Whether the host confirms that the chat belongs to its owner. Throws when it cannot be read. */
  confirmed: (owner: RunOwner, sessionID: string) => Promise<boolean>;
  /** Sessions that subagents of this session run in. */
  children: (sessionID: string) => Promise<string[]>;
  permissions: (sessionID: string) => Promise<any[]>;
  forms: (sessionID: string) => Promise<any[]>;
  /** What the model has passed to the tool that asks. */
  toolInput: (sessionID: string, source: { messageID?: string; id?: string }) => Promise<any>;
  reply: (input: { sessionID: string; requestID: string; decision: PermissionDecision }) => Promise<void>;
  isMissing: (error: unknown) => boolean;
};

const texts = (value: unknown): string[] => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []);

function changedFiles(metadata: any): Array<{ file: string; patch: string; shortened: boolean }> {
  if (!Array.isArray(metadata?.files)) return [];
  return metadata.files
    .filter((item: any) => typeof item?.file === "string")
    .map((item: any) => {
      const patch = typeof item.patch === "string" ? item.patch : "";
      return { file: item.file, patch: patch.slice(0, MAX_PATCH), shortened: patch.length > MAX_PATCH };
    });
}

/** What waits for the user in the chats of bots and teams. The host is asked every time, so nothing outdated is kept. */
export function createOpenRequests(options: Options) {
  async function ofSession(root: string): Promise<OpenRequest[]> {
    const owner = options.owner(root);
    if (!owner) return [];
    const found: OpenRequest[] = [];
    const visited = new Set<string>();
    let level = [root];
    for (let depth = 0; level.length > 0 && depth <= MAX_DEPTH; depth++) {
      const next: string[] = [];
      for (const sessionID of level) {
        if (visited.has(sessionID)) continue;
        visited.add(sessionID);
        const base = { ...owner, sessionID, subagent: sessionID !== root };
        try {
          for (const item of await options.permissions(sessionID)) {
            if (typeof item?.id !== "string" || typeof item.action !== "string") continue;
            const input = item.action === "shell" && item.source?.type === "tool" ? await options.toolInput(sessionID, item.source).catch(() => null) : null;
            const files = changedFiles(item.metadata);
            found.push({
              ...base,
              type: "permission",
              id: item.id,
              action: item.action,
              resources: texts(item.resources),
              save: texts(item.save),
              ...(typeof item.message === "string" && item.message ? { message: item.message } : {}),
              ...(typeof input?.command === "string" ? { command: input.command } : {}),
              ...(files.length > 0 ? { files } : {}),
            });
          }
          for (const item of await options.forms(sessionID)) {
            if (typeof item?.id === "string") found.push({ ...base, type: "form", id: item.id, title: String(item.title ?? "") });
          }
          next.push(...(await options.children(sessionID)));
        } catch (error) {
          // Deleted in the meantime: nothing can wait there any more.
          if (!options.isMissing(error)) throw error;
        }
      }
      level = next;
    }
    // Only read when something is open. A chat that belongs to someone else is not shown.
    return found.length > 0 && (await options.confirmed(owner, root)) ? found : [];
  }

  async function list(): Promise<{ requests: OpenRequest[]; incomplete: boolean }> {
    const waiting = [...new Set(options.sessions())];
    const results = new Map<string, OpenRequest[]>();
    const order = [...waiting];
    let incomplete = false;
    const work = async () => {
      for (let sessionID = waiting.shift(); sessionID !== undefined; sessionID = waiting.shift()) {
        try {
          results.set(sessionID, await ofSession(sessionID));
        } catch {
          incomplete = true;
        }
      }
    };
    await Promise.all(Array.from({ length: PARALLEL }, work));
    return { requests: order.flatMap((sessionID) => results.get(sessionID) ?? []), incomplete };
  }

  return {
    list,
    /** Answers only what is still open in a chat of a bot or team, and `always` only where the host offers a rule. */
    async reply(input: { sessionID?: unknown; id?: unknown; decision?: unknown }): Promise<void> {
      const decision = (["once", "always", "reject"] as const).find((item) => item === input.decision);
      if (!decision) throw new Error(say("Invalid answer to the approval."));
      const { requests, incomplete } = await list();
      const request = requests.find((item) => item.type === "permission" && item.id === input.id && item.sessionID === input.sessionID);
      if (!request || request.type !== "permission") {
        if (incomplete) throw new Error(say("The approval could not be checked; nothing was answered. Please try again."));
        throw new Error(say("This approval is no longer open."));
      }
      if (decision === "always" && request.save.length === 0) throw new Error(say("This approval cannot be granted permanently."));
      await options.reply({ sessionID: request.sessionID, requestID: request.id, decision });
    },
  };
}
