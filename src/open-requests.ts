import { createHash } from "node:crypto";
import { say } from "./server-i18n.js";
import type { OpenRequest, PermissionDecision, RunOwner } from "./types.js";

/** Subagents of subagents are followed this deep. */
const MAX_DEPTH = 5;
const PARALLEL = 8;
/** Characters of one request; what is longer is left to the chat instead of being cut. */
const MAX_SHOWN = 200_000;
const PATIENCE = 10_000;

/** What the host has answered; not complete when a part of it could not be asked. */
export type Listing<T> = { items: T[]; complete: boolean };
type Session = { id: string; parentID?: string | null; directory: string | null };

type Options = {
  /** Every chat that belongs to a bot, team or running subtask. */
  sessions: () => string[];
  owner: (sessionID: string) => RunOwner | null;
  /** The chat, with whether the host confirms that it belongs to this owner; null when it is gone. */
  session: (sessionID: string, owner: RunOwner | null) => Promise<(Session & { confirmed: boolean }) | null>;
  /** Sessions that subagents of this session run in. */
  children: (sessionID: string) => Promise<Listing<string>>;
  permissions: (sessionID: string) => Promise<Listing<any>>;
  forms: (sessionID: string) => Promise<Listing<any>>;
  /** The tool call that asks, with what the model has passed to it. */
  toolCall: (sessionID: string, source: { messageID?: string; id?: string }) => Promise<{ name?: unknown; input?: unknown } | undefined>;
  reply: (input: { sessionID: string; requestID: string; decision: PermissionDecision }) => Promise<void>;
  isMissing: (error: unknown) => boolean;
  patience?: number;
};

type Permission = Extract<OpenRequest, { type: "permission" }>;

const texts = (value: unknown): string[] => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []);

/** Null unless every change can be shown in full. */
function changedFiles(metadata: any): Permission["files"] | null {
  if (!Array.isArray(metadata?.files) || metadata.files.length === 0) return null;
  const files = metadata.files.map((item: any) => ({ file: item?.file, patch: item?.patch }));
  return files.every((item: any) => typeof item.file === "string" && item.file && typeof item.patch === "string" && item.patch) ? files : null;
}

/** What waits for the user in the chats of bots and teams. The host is asked every time, so nothing outdated is kept. */
export function createOpenRequests(options: Options) {
  async function patient<T>(work: Promise<T>): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => reject(new Error(say("The host does not answer."))), options.patience ?? PATIENCE);
    });
    try {
      return await Promise.race([work, late]);
    } finally {
      clearTimeout(timer);
    }
  }

  /** `reviewable` only when everything the approval is about is part of the result. */
  async function describe(item: any, base: Omit<Permission, "type" | "id" | "action" | "resources" | "save" | "reviewable" | "token">): Promise<Permission> {
    const request: Omit<Permission, "token"> = {
      ...base,
      type: "permission",
      id: item.id,
      action: item.action,
      resources: texts(item.resources),
      save: texts(item.save),
      reviewable: false,
      ...(typeof item.message === "string" && item.message ? { message: item.message } : {}),
    };
    if (item.action === "edit") {
      const files = changedFiles(item.metadata);
      if (files) Object.assign(request, { files, reviewable: true });
    } else if (item.source?.type === "tool") {
      const call = await patient(options.toolCall(base.sessionID, item.source)).catch(() => undefined);
      const input = call?.input;
      // A script can call tools with values that only arise while it runs, so its text does not tell what is asked.
      const direct = call?.name === item.action || (item.action === "external_directory" && call?.name !== "execute");
      if (direct && input && typeof input === "object" && !Array.isArray(input)) {
        // All of it: for example the folder of a command or the files of a search may be the reason for asking.
        request.input = Object.entries(input).map(([name, value]) => ({ name, value: typeof value === "string" ? value : (JSON.stringify(value, null, 2) ?? "") }));
        request.reviewable = item.action !== "shell" || typeof (input as any).command === "string";
      }
    }
    if (!base.directory) request.reviewable = false;
    if (JSON.stringify(request).length > MAX_SHOWN) {
      delete request.files;
      delete request.input;
      request.reviewable = false;
    }
    return { ...request, token: createHash("sha256").update(JSON.stringify(request)).digest("hex") };
  }

  async function ofSession(root: string): Promise<Listing<OpenRequest>> {
    const owner = options.owner(root);
    if (!owner) return { items: [], complete: true };
    let complete = true;
    const open: Array<{ sessionID: string; permissions: any[]; forms: any[] }> = [];
    const visited = new Set<string>();
    let level = [root];
    for (let depth = 0; level.length > 0; depth++) {
      if (depth > MAX_DEPTH) {
        complete = false;
        break;
      }
      const next: string[] = [];
      for (const sessionID of level) {
        if (visited.has(sessionID)) continue;
        visited.add(sessionID);
        const ask = async (list: (sessionID: string) => Promise<Listing<any>>): Promise<any[]> => {
          try {
            const answer = await patient(list(sessionID));
            if (!answer.complete) complete = false;
            return answer.items;
          } catch (error) {
            // Deleted in the meantime: nothing can wait there any more.
            if (!options.isMissing(error)) complete = false;
            return [];
          }
        };
        const own = (item: any) => typeof item?.id === "string" && item.sessionID === sessionID;
        const permissions = (await ask(options.permissions)).filter((item) => own(item) && typeof item.action === "string");
        const forms = (await ask(options.forms)).filter(own);
        if (permissions.length + forms.length > 0) open.push({ sessionID, permissions, forms });
        next.push(...(await ask(options.children)));
      }
      level = next;
    }
    if (open.length === 0) return { items: [], complete };
    // Only read when something is open. A chat that belongs to someone else is not shown.
    const chat = await patient(options.session(root, owner));
    if (!chat?.confirmed) return { items: [], complete };
    const items: OpenRequest[] = [];
    for (const { sessionID, permissions, forms } of open) {
      const session = sessionID === root ? chat : await patient(options.session(sessionID, null)).catch(() => null);
      const base = { ...owner, sessionID, subagent: sessionID !== root, directory: session?.directory ?? null };
      for (const item of permissions) items.push(await describe(item, base));
      for (const item of forms) items.push({ ...base, type: "form", id: item.id, title: String(item.title ?? "") });
    }
    return { items, complete };
  }

  /** The owner of a chat, or of the chat whose subagent it belongs to, as the host confirms it right now. */
  async function confirmedOwner(sessionID: string): Promise<{ owner: RunOwner; directory: string | null; subagent: boolean } | null> {
    let current = sessionID;
    let directory: string | null = null;
    for (let depth = 0; depth <= MAX_DEPTH; depth++) {
      const owner = options.owner(current);
      const session = await patient(options.session(current, owner));
      if (!session) return null;
      if (depth === 0) directory = session.directory;
      if (owner) return session.confirmed ? { owner, directory, subagent: depth > 0 } : null;
      if (!session.parentID) return null;
      current = session.parentID;
    }
    return null;
  }

  return {
    async list(): Promise<{ requests: OpenRequest[]; incomplete: boolean }> {
      const order = [...new Set(options.sessions())];
      const waiting = [...order];
      const results = new Map<string, OpenRequest[]>();
      let incomplete = false;
      const work = async () => {
        for (let sessionID = waiting.shift(); sessionID !== undefined; sessionID = waiting.shift()) {
          try {
            const { items, complete } = await ofSession(sessionID);
            results.set(sessionID, items);
            if (!complete) incomplete = true;
          } catch {
            incomplete = true;
          }
        }
      };
      await Promise.all(Array.from({ length: PARALLEL }, work));
      return { requests: order.flatMap((sessionID) => results.get(sessionID) ?? []), incomplete };
    },

    /** Answers an approval exactly as it was shown; `token` stands for everything the user has seen. */
    async reply(input: { sessionID?: unknown; id?: unknown; decision?: unknown; token?: unknown }): Promise<void> {
      const decision = (["once", "always", "reject"] as const).find((item) => item === input.decision);
      if (!decision || typeof input.sessionID !== "string") throw new Error(say("Invalid answer to the approval."));
      const sessionID = input.sessionID;
      const closed = () => new Error(say("This approval is no longer open."));
      const unchecked = () => new Error(say("The approval could not be checked; nothing was answered. Please try again."));
      const failure = (error: unknown) => (options.isMissing(error) ? closed() : unchecked());
      const { items, complete } = await patient(options.permissions(sessionID)).catch((error) => {
        throw failure(error);
      });
      const item = items.find((entry) => entry?.id === input.id && entry.sessionID === sessionID && typeof entry.action === "string");
      if (!item) throw complete ? closed() : unchecked();
      const before = await confirmedOwner(sessionID).catch((error) => {
        throw failure(error);
      });
      if (!before) throw closed();
      const request = await describe(item, { ...before.owner, sessionID, subagent: before.subagent, directory: before.directory });
      if (request.token !== input.token) throw new Error(say("This approval has changed. Please check it again; nothing was answered."));
      if (decision !== "reject" && !request.reviewable) throw new Error(say("This approval cannot be shown in full here. Please decide in the chat."));
      if (decision === "always" && request.save.length === 0) throw new Error(say("This approval cannot be granted permanently."));
      // Asked last: the chat may have been handed over while the request was being read.
      const now = await confirmedOwner(sessionID).catch((error) => {
        throw failure(error);
      });
      if (!now || JSON.stringify(now) !== JSON.stringify(before)) throw closed();
      await options.reply({ sessionID, requestID: request.id, decision });
    },
  };
}
