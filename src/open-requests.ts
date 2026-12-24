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
export type Place = {
  /** The request as this place lists it right now. */
  read: () => Promise<any>;
  live: () => boolean;
  reply: (decision: PermissionDecision) => Promise<unknown>;
};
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
  /** The one open place where this approval can be answered; null when there is none. */
  locate: (sessionID: string, requestID: string) => Promise<Place | "several" | null>;
  isMissing: (error: unknown) => boolean;
  patience?: number;
};

type Permission = Extract<OpenRequest, { type: "permission" }>;

const texts = (value: unknown): string[] => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []);

/** Characters that are invisible or change the reading direction: the text shown would not be the real one. U+2800 is an empty Braille cell. */
const DECEPTIVE = /(?![\t\n\r])\p{Cc}|\r(?!\n)|[\p{Default_Ignorable_Code_Point}\p{Bidi_Control}\p{Zl}\p{Zp}\u2800]/u;
/** Spaces that look like one but do not separate anything in a command. */
const ODD_SPACE = /(?! )\p{Zs}/u;
/** Changed files may contain emoji, whose parts are joined by such characters. */
const EMOJI_JOINS = /(?<=\p{Extended_Pictographic})\ufe0f|(?<=[\p{Extended_Pictographic}\p{Emoji_Modifier}\ufe0f])\u200d(?=\p{Extended_Pictographic})/gu;
const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const fields = (value: Record<string, unknown>) =>
  Object.entries(value).map(([name, item]) => ({ name, value: typeof item === "string" ? item : (JSON.stringify(item, null, 2) ?? "") }));

/** Whether what the model has passed fits what the host asks for. Without a match only the chat tells what it is about. */
function matches(item: any, tool: unknown, input: Record<string, unknown>): boolean {
  if (item.action === "external_directory") return tool !== "execute";
  // A script can call tools with values that only arise while it runs, so its text does not tell what is asked.
  if (tool !== item.action) return false;
  if (item.action === "shell") return typeof input.command === "string";
  if (item.action === "grep") {
    // The files of a search decide whether it asks at all.
    return isRecord(item.metadata) && input.pattern === item.resources[0] && (input.include ?? null) === (item.metadata.include ?? null);
  }
  return true;
}

/** Null unless every change can be shown in full and covers exactly the files the host asks for. */
function changedFiles({ metadata, resources }: any): Permission["files"] | null {
  if (!Array.isArray(metadata?.files) || metadata.files.length === 0) return null;
  const files = metadata.files.map((item: any) => ({ file: item?.file, patch: item?.patch }));
  if (!files.every((item: any) => typeof item.file === "string" && item.file && typeof item.patch === "string" && item.patch)) return null;
  const names = new Set(files.map((item: any) => item.file));
  return names.size === new Set(resources).size && resources.every((resource: unknown) => names.has(resource)) ? files : null;
}

/** What waits for the user in the chats of bots and teams. The host is asked every time, so nothing outdated is kept. */
export function createOpenRequests(options: Options) {
  async function patient<T>(work: Promise<T>, onLate?: () => void): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => {
        onLate?.();
        reject(new Error(say("The host does not answer.")));
      }, options.patience ?? PATIENCE);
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
    const known = request.resources.length > 0 && request.resources.length === item.resources.length && [...request.resources, ...request.save].every((text) => text.trim());
    if (isRecord(item.metadata)) {
      const { files: _files, ...rest } = item.metadata;
      const metadata = fields(item.action === "edit" ? rest : item.metadata);
      if (metadata.length > 0) request.metadata = metadata;
    }
    if (item.action === "edit") {
      const files = known ? changedFiles(item) : null;
      if (files) Object.assign(request, { files, reviewable: true });
    } else if (item.source?.type === "tool") {
      const call = await patient(options.toolCall(base.sessionID, item.source)).catch(() => undefined);
      if (isRecord(call?.input)) {
        // All of it: for example the folder of a command may be the reason for asking.
        request.input = fields(call.input);
        request.reviewable = known && request.input.length > 0 && matches(item, call.name, call.input);
      }
    }
    const shown = [
      request.action,
      base.directory ?? "",
      request.message ?? "",
      ...request.resources,
      ...request.save,
      ...[...(request.input ?? []), ...(request.metadata ?? [])].flatMap((field) => [field.name, field.value]),
      ...(request.files ?? []).map((file) => file.file),
    ];
    const patches = (request.files ?? []).map((file) => file.patch.replace(EMOJI_JOINS, ""));
    if (!base.directory || shown.some((text) => DECEPTIVE.test(text) || ODD_SPACE.test(text)) || patches.some((text) => DECEPTIVE.test(text))) request.reviewable = false;
    if (JSON.stringify(request).length > MAX_SHOWN) {
      delete request.files;
      delete request.input;
      delete request.metadata;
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
      const changed = () => new Error(say("This approval has changed. Please check it again; nothing was answered."));
      const closed = () => new Error(say("This approval is no longer open."));
      const unchecked = () => new Error(say("The approval could not be checked; nothing was answered. Please try again."));
      const failure = (error: unknown) => (options.isMissing(error) ? closed() : unchecked());
      const place = await patient(options.locate(sessionID, String(input.id))).catch((error) => {
        throw failure(error);
      });
      if (!place) throw closed();
      if (place === "several") throw new Error(say("This approval is open in several folders. Please decide in the chat."));
      const read = () =>
        patient(place.read()).catch((error) => {
          throw failure(error);
        });
      const item = await read();
      const checked = JSON.stringify(item);
      if (item?.id !== input.id || item.sessionID !== sessionID || typeof item.action !== "string") throw closed();
      const before = await confirmedOwner(sessionID).catch((error) => {
        throw failure(error);
      });
      if (!before) throw closed();
      const request = await describe(item, { ...before.owner, sessionID, subagent: before.subagent, directory: before.directory });
      if (request.token !== input.token) throw changed();
      if (decision !== "reject" && !request.reviewable) throw new Error(say("This approval cannot be shown in full here. Please decide in the chat."));
      if (decision === "always" && request.save.length === 0) throw new Error(say("This approval cannot be granted permanently."));
      // Both asked last: meanwhile the chat may have been handed over or the request may have changed.
      const [latest, now] = await Promise.all([
        read(),
        confirmedOwner(sessionID).catch((error) => {
          throw failure(error);
        }),
      ]);
      if (!latest || !now || JSON.stringify(now) !== JSON.stringify(before) || !place.live()) throw closed();
      if (JSON.stringify(latest) !== checked) throw changed();
      let late = false;
      await patient(place.reply(decision), () => (late = true)).catch((error) => {
        if (late) throw new Error(say("The host has not confirmed the answer. Please check in the chat whether it arrived."));
        throw error;
      });
    },
  };
}
