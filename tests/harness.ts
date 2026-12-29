import { Agents } from "../src/rpc.js";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import plugin from "../src/index.js";

export type ToolExecute = (input: any, context: any) => Promise<any>;

export type SessionMessage = {
  type: string;
  time?: { created: number };
  content: Array<{ type: string; text?: string }>;
};

export type SessionRecord = {
  id: string;
  title: string;
  agent: string;
  model: any;
  location: { directory: string };
  metadata: Record<string, any>;
  permissions: any[] | undefined;
  messages: SessionMessage[];
  archived: boolean;
  time: { created: number; archived?: number };
};

export type HarnessOptions = {
  directory?: string;
  agents?: unknown;
  teams?: unknown;
  files?: Record<string, string>;
  automations?: Array<Record<string, any>>;
  sessions?: Array<Record<string, any>>;
  /** Runs right before the plugin starts. */
  beforeSetup?: (dataDir: string) => Promise<void>;
  /** Test-only: force createHarness to fail after the environment switch. */
  failSetup?: Error;
  /** Test-only: fail while building the harness root ("workdir" | "seed"). */
  failSetupStage?: "workdir" | "seed";
  /** Test-only: observe the actual temporary harness root before any setup step fails. */
  rootHook?: (root: string) => void;
  /** Simulates historical IDs that existed before a restart and must never be reissued. */
  reservedSessionIDs?: string[];
  reservedAutomationIDs?: string[];
  /** Pre-seeds automation delete failures that take effect during startup recovery. */
  automationDeleteFailures?: Array<{ skip?: number; error: Error }>;
  /** W82 regression helper: serve session.list in pages with cursor.next. */
  sessionListPageSize?: number;
  /** W82 regression helper: return a repeating cursor to simulate an incomplete pagination loop. */
  sessionListLoop?: boolean;
  /** K67 regression helper: create succeeds, response is lost, optionally breaking the next list. */
  automationCreateLostResponse?: { times?: number; listFailure?: Error | null };
  /** K119 regression helper: serve changing automation lists to one startup reconcile pass. */
  automationListResponses?: Array<Array<Record<string, any>> | { error: Error }>;
  /** Automations that exist but are missing from every list (incomplete host answer). */
  hiddenAutomations?: string[];
  /** Folders with disabled automations: the global list omits them and their own list fails. */
  disabledDirectories?: string[];
  /** Pre-seeded session.get failures for startup recovery tests. */
  sessionGetFailures?: Array<{ sessionID: string; error: Error }>;
  /** Pre-seeded instruction entries (`${sessionID}:${key}` -> value). */
  instructions?: Record<string, unknown>;
  /** Pre-seeded switchAgent failures (e.g. failed startup reconciliation rollback). */
  switchAgentFailures?: Array<{ sessionID: string; error: Error }>;
};

class RpcFailure {
  constructor(
    readonly type: string,
    readonly message: string,
    readonly data: unknown,
  ) {}
}

/** Like the host: thrown errors lose their message, only declared and returned errors keep it. */
async function callLikeHost(name: string, handler: (raw: any, callContext?: any) => Promise<any>, raw: any) {
  let result: any;
  try {
    result = await handler(raw, {
      signal: new AbortController().signal,
      error: (type: string, message: string, data: unknown) => new RpcFailure(type, message, data),
    });
  } catch {
    throw new Error("RPC call failed");
  }
  if (!(result instanceof RpcFailure)) return result;
  const errors = (Agents.methods as Record<string, { errors?: Record<string, unknown> }>)[name]?.errors;
  if (!errors || !Object.hasOwn(errors, result.type)) throw new Error("RPC call failed");
  throw new Error(result.message);
}

/** Mirrors the errors of the installed host (OpenCode 2.6.7): tagged, without an HTTP status. */
function notFound(label: "Session" | "Automation"): Error {
  const tag = label === "Session" ? "SessionNotFoundError" : "Automation.NotFoundError";
  const error = new Error(`${label} not found: test`) as Error & { _tag?: string };
  error.name = tag;
  error._tag = tag;
  return error;
}

export async function createHarness(options: HarnessOptions = {}) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "open-code-bots-test-"));
  const configHome = path.join(root, "config");
  const workdir = options.directory ?? path.join(root, "work");
  const dataDir = path.join(configHome, "opencode", "agent-sidebar");
  const hadConfigHome = Object.prototype.hasOwnProperty.call(process.env, "XDG_CONFIG_HOME");
  const originalConfigHome = process.env.XDG_CONFIG_HOME;
  const restoreConfigHome = () => {
    if (hadConfigHome) process.env.XDG_CONFIG_HOME = originalConfigHome;
    else delete process.env.XDG_CONFIG_HOME;
  };
  try {
    options.rootHook?.(root);
    if (options.failSetupStage === "workdir") throw new Error("Arbeitsordner-Setup fehlgeschlagen");
    await fs.mkdir(workdir, { recursive: true });
    await fs.mkdir(dataDir, { recursive: true });

    if (options.files) {
      for (const [name, content] of Object.entries(options.files)) {
        const target = path.join(dataDir, name);
        await fs.mkdir(path.dirname(target), { recursive: true });
        await fs.writeFile(target, content, "utf8");
      }
    } else {
      if (options.agents !== undefined) {
        await fs.writeFile(
          path.join(dataDir, "agents.json"),
          typeof options.agents === "string" ? options.agents : JSON.stringify({ version: 1, agents: options.agents }, null, 2),
          "utf8",
        );
      }
      if (options.teams !== undefined) {
        await fs.writeFile(
          path.join(dataDir, "teams.json"),
          typeof options.teams === "string" ? options.teams : JSON.stringify({ version: 1, teams: options.teams }, null, 2),
          "utf8",
        );
      }
    }
    if (options.failSetupStage === "seed") throw new Error("Seed-Setup fehlgeschlagen");
  } catch (error) {
    await fs.rm(root, { recursive: true, force: true }).catch(() => undefined);
    throw error;
  }

  process.env.XDG_CONFIG_HOME = configHome;

  const sessions = new Map<string, SessionRecord>();
  for (const raw of options.sessions ?? []) {
    if (!raw?.id) continue;
    const id = String(raw.id);
    const own = (key: string) => Object.prototype.hasOwnProperty.call(raw, key);
    // H60: optional host fields are only present when they were actually present in the seed.
    // A missing key must stay absent across restarts rather than becoming `undefined`/"".
    const session: any = {
      id,
      messages: own("messages") && Array.isArray(raw.messages) ? raw.messages.map((item: any) => item) : [],
    };
    if (own("title")) session.title = String(raw.title ?? "");
    if (own("agent")) session.agent = String(raw.agent ?? "");
    if (own("model")) session.model = raw.model ?? null;
    if (own("location")) session.location = raw.location;
    if (own("metadata")) session.metadata = raw.metadata;
    if (own("permissions")) {
      session.permissions = Array.isArray(raw.permissions) ? [...raw.permissions] : undefined;
    }
    if (own("archived")) session.archived = !!raw.archived;
    if (own("time")) session.time = raw.time;
    for (const key of ["cost", "tokens", "outcome"]) if (own(key)) session[key] = raw[key];
    sessions.set(id, session as SessionRecord);
  }
  const sessionGetFailures = new Map<string, Error[]>();
  for (const item of options.sessionGetFailures ?? []) {
    const list = sessionGetFailures.get(item.sessionID) ?? [];
    list.push(item.error);
    sessionGetFailures.set(item.sessionID, list);
  }
  const sessionRemoveFailures = new Map<string, Error[]>();
  const sessionCreateFailures: Error[] = [];
  const interruptFailures: Error[] = [];
  const switchAgentFailures = new Map<string, Error[]>();
  for (const item of options.switchAgentFailures ?? []) {
    const list = switchAgentFailures.get(item.sessionID) ?? [];
    list.push(item.error);
    switchAgentFailures.set(item.sessionID, list);
  }
  const moveFailures = new Map<string, Error[]>();
  const createdSessions: string[] = [];
  const removedSessions: string[] = [];
  const interruptedSessions: string[] = [];
  const automations = new Map<string, any>();
  for (const automation of options.automations ?? []) {
    if (automation?.id) automations.set(String(automation.id), { ...automation });
  }
  const createdAutomations: string[] = [];
  const deletedAutomations: string[] = [];
  const automationDeleteFailures: Array<{ skip: number; error: Error }> = (
    options.automationDeleteFailures ?? []
  ).map((item) => ({ skip: item.skip ?? 0, error: item.error }));
  const automationListFailures: Error[] = [];
  let automationCreateLostResponses = options.automationCreateLostResponse?.times ?? 0;
  const events: Array<{ name: string; data: any }> = [];
  const sessionUpdates: Array<Record<string, any>> = [];
  let automationCreateHook: (() => Promise<void>) | null = null;
  let sessionCreateHook: (() => Promise<void>) | null = null;
  let sessionMoveHook: (() => Promise<void>) | null = null;
  let sessionRemoveHook: (() => Promise<void>) | null = null;
  let sessionContextHook: (() => Promise<void>) | null = null;
  let switchAgentHook: ((input: { sessionID: string; agent: string }) => Promise<void>) | null = null;
  const tools = new Map<string, ToolExecute>();
  const toolDescriptions = new Map<string, string>();
  let reloadTools = () => {};
  const transformedAgents = new Map<string, any>();
  const addedSkills: any[] = [];
  const instructions = new Map<string, unknown>(Object.entries(options.instructions ?? {}));
  const deletedFiles: string[] = [];
  /** What waits for the user. Like the host, a location only lists what was asked in its own directory. */
  const openAtHost = { permissions: [] as any[], forms: [] as any[], replies: [] as any[], listFailure: null as Error | null, beforeList: null as ((directory: string) => Promise<void>) | null };
  let permissionHook: ((event: any) => void | Promise<void>) | null = null;
  let toolAfterHook: ((event: any) => void | Promise<void>) | null = null;
  let rpcHandlers: Record<string, (raw: any, callContext?: any) => Promise<any>> = {};
  let sessionCounter = 0;
  let automationCounter = 0;
  // H21: remember every ID ever handed out (including deleted seeds) so simulation tests can
  // never accidentally recreate an identical resource ID after its map entry was removed.
  const usedSessionIDs = new Set<string>();
  const usedAutomationIDs = new Set<string>();
  for (const id of sessions.keys()) usedSessionIDs.add(id);
  for (const id of automations.keys()) usedAutomationIDs.add(id);
  for (const id of options.reservedSessionIDs ?? []) usedSessionIDs.add(String(id));
  for (const id of options.reservedAutomationIDs ?? []) usedAutomationIDs.add(String(id));
  const nextSessionID = (): string => {
    let id = "";
    do {
      id = `session-${++sessionCounter}`;
    } while (sessions.has(id) || usedSessionIDs.has(id));
    usedSessionIDs.add(id);
    return id;
  };
  const nextAutomationID = (): string => {
    let id = "";
    do {
      id = `automation-${++automationCounter}`;
    } while (automations.has(id) || usedAutomationIDs.has(id));
    usedAutomationIDs.add(id);
    return id;
  };
  let onPrompt: ((session: SessionRecord, text: string) => void | Promise<void>) | null = null;
  let onWait: ((session: SessionRecord) => void | Promise<void>) | null = null;
  let agentTransform: ((editor: any) => void) | null = null;

  function applyAgentTransform() {
    if (!agentTransform) return;
    agentTransform({
      update: (id: string, fn: (agent: any) => void) => {
        const agent = transformedAgents.get(id) ?? {};
        fn(agent);
        transformedAgents.set(id, agent);
      },
      add: () => undefined,
      remove: () => undefined,
    });
  }

  function requireSession(sessionID: string): SessionRecord {
    const session = sessions.get(sessionID);
    if (!session) throw notFound("Session");
    return session;
  }

  function addAssistantMessage(session: SessionRecord, text: string) {
    session.messages.push({ type: "assistant", content: [{ type: "text", text }] });
  }

  type Stream = { push: (event: any) => void; end: (error?: Error) => void };
  const streams = new Set<Stream>();
  const eventApi = {
    subscribe: (input: { types?: string[]; signal?: AbortSignal } = {}) => ({
      [Symbol.asyncIterator]() {
        const queue: any[] = [];
        let wake: (() => void) | null = null;
        let ended = false;
        let failure: Error | undefined;
        const stream: Stream = {
          push: (event) => {
            if (!input.types || input.types.includes(event.type)) queue.push(event);
            wake?.();
          },
          end: (error) => {
            ended = true;
            failure = error;
            streams.delete(stream);
            wake?.();
          },
        };
        input.signal?.addEventListener("abort", () => stream.end(), { once: true });
        if (input.signal?.aborted) ended = true;
        return {
          // Like the host: the stream opens with the first request.
          next: async () => {
            if (!ended) streams.add(stream);
            while (queue.length === 0 && !ended) await new Promise<void>((resolve) => (wake = resolve));
            if (queue.length > 0) return { done: false, value: queue.shift() };
            if (failure) throw failure;
            return { done: true, value: undefined };
          },
        };
      },
    }),
  };

  const sessionApi = {
    form: { list: async ({ sessionID }: any) => openAtHost.forms.filter((item) => item.sessionID === sessionID) },
    create: async (input: any) => {
      const createFailure = sessionCreateFailures.shift();
      if (createFailure) throw createFailure;
      if (sessionCreateHook) await sessionCreateHook();
      const id = nextSessionID();
      const session: SessionRecord = {
        id,
        title: input?.title ?? "",
        agent: input?.agent ?? "",
        model: input?.model ?? null,
        location: input?.location ?? { directory: workdir },
        metadata: input?.metadata ?? {},
        permissions: Array.isArray(input?.permissions) ? [...input.permissions] : [],
        messages: [],
        archived: false,
        time: { created: Date.now() },
      };
      sessions.set(id, session);
      createdSessions.push(id);
      return { data: session };
    },
    list: async (input: any = {}) => {
      const all = Array.from(sessions.values()).map((session) => ({ ...session }));
      const pageSize = options.sessionListPageSize ?? 0;
      if (!pageSize) return { data: all };
      const start = Number(input?.cursor ?? 0) || 0;
      const page = all.slice(start, start + pageSize);
      const nextIndex = start + pageSize;
      if (options.sessionListLoop) return { data: page, cursor: { next: String(start) } };
      return {
        data: page,
        cursor: nextIndex < all.length ? { next: String(nextIndex) } : {},
      };
    },
    get: async ({ sessionID }: any) => {
      const failures = sessionGetFailures.get(sessionID);
      if (failures && failures.length > 0) {
        const failure = failures.shift()!;
        throw failure;
      }
      return { data: requireSession(sessionID) };
    },
    update: async (input: any) => {
      sessionUpdates.push(JSON.parse(JSON.stringify(input)));
      const session = requireSession(input.sessionID);
      if (input.title !== undefined) session.title = input.title;
      if (input.metadata !== undefined) session.metadata = { ...input.metadata };
      if (input.permissions !== undefined) session.permissions = [...input.permissions];
      if (input.archived !== undefined) {
        session.archived = !!input.archived;
        const currentTime = session.time ?? { created: Date.now() };
        session.time = { ...currentTime, archived: input.archived ? Date.now() : undefined };
      }
    },
    remove: async ({ sessionID }: any) => {
      if (!sessions.has(sessionID)) throw notFound("Session");
      const failures = sessionRemoveFailures.get(sessionID);
      if (failures && failures.length > 0) throw failures.shift()!;
      if (sessionRemoveHook) await sessionRemoveHook();
      sessions.delete(sessionID);
      removedSessions.push(sessionID);
    },
    switchAgent: async ({ sessionID, agent }: any) => {
      const session = requireSession(sessionID);
      if (switchAgentHook) await switchAgentHook({ sessionID, agent });
      const failures = switchAgentFailures.get(sessionID);
      if (failures && failures.length > 0) throw failures.shift()!;
      session.agent = agent;
    },
    switchModel: async ({ sessionID, model }: any) => {
      const session = requireSession(sessionID);
      session.model = model;
    },
    move: async ({ sessionID, directory }: any) => {
      const session = requireSession(sessionID);
      if (sessionMoveHook) await sessionMoveHook();
      const failures = moveFailures.get(sessionID);
      if (failures && failures.length > 0) throw failures.shift()!;
      session.location = { directory };
    },
    interrupt: async ({ sessionID }: any) => {
      requireSession(sessionID);
      const failure = interruptFailures.shift();
      if (failure) throw failure;
      interruptedSessions.push(sessionID);
    },
    prompt: async ({ sessionID, text }: any) => {
      const session = requireSession(sessionID);
      session.messages.push({ type: "user", time: { created: Date.now() }, content: [{ type: "text", text: String(text ?? "") }] });
      if (onPrompt) await onPrompt(session, String(text ?? ""));
      else addAssistantMessage(session, `Antwort von ${session.agent}: ${String(text ?? "").slice(0, 30)}`);
    },
    synthetic: async ({ sessionID, text, description, metadata }: any) => {
      requireSession(sessionID).messages.push({ type: "synthetic", time: { created: Date.now() }, text, description, metadata } as unknown as SessionMessage);
    },
    wait: async ({ sessionID }: any) => {
      const session = requireSession(sessionID);
      if (onWait) await onWait(session);
    },
    context: async ({ sessionID }: any) => {
      const session = requireSession(sessionID);
      if (sessionContextHook) await sessionContextHook();
      return [...session.messages];
    },
    instructions: {
      entry: {
        list: async ({ sessionID }: any) => {
          const prefix = `${sessionID}:`;
          return Array.from(instructions.entries())
            .filter(([entryKey]) => entryKey.startsWith(prefix))
            .map(([entryKey, value]) => ({ key: entryKey.slice(prefix.length), value }));
        },
        put: async ({ sessionID, key, value }: any) => {
          instructions.set(`${sessionID}:${key}`, value);
        },
        remove: async ({ sessionID, key }: any) => {
          instructions.delete(`${sessionID}:${key}`);
        },
      },
    },
  };

  const ctx: any = {
    app: {},
    location: { directory: workdir },
    options: {},
    agent: {
      transform: async (callback: (editor: any) => void) => {
        agentTransform = callback;
        applyAgentTransform();
        return { dispose: async () => undefined };
      },
      reload: async () => {
        applyAgentTransform();
      },
    },
    skill: {
      transform: async (callback: (editor: any) => void) => {
        callback({
          add: (skill: any) => addedSkills.push(skill),
          update: () => undefined,
          remove: () => undefined,
        });
        return { dispose: async () => undefined };
      },
      reload: async () => undefined,
      list: async () => [],
    },
    model: {
      default: async () => ({ data: { providerID: "test", id: "test-model" } }),
      list: async () => ({
        data: [
          {
            providerID: "test",
            id: "test-model",
            name: "Testmodell",
            variants: [],
            enabled: true,
            capabilities: { tools: true },
            type: "chat",
          },
        ],
      }),
    },
    tool: {
      hook: async (name: string, callback: (event: any) => void | Promise<void>) => {
        if (name === "execute.after") toolAfterHook = callback;
        return { dispose: async () => undefined };
      },
      reload: async () => reloadTools(),
      transform: async (callback: (editor: any) => void) => {
        reloadTools = () => {
          let namespace = "agent_sidebar";
          callback({
            namespace: (value: any) => {
              namespace = value?.name ?? namespace;
            },
            add: (definition: any) => {
              const ns = definition?.options?.namespace ?? namespace;
              tools.set(`${ns}_${definition.name}`, definition.execute);
              toolDescriptions.set(definition.name, definition.description);
            },
            update: () => undefined,
            remove: () => undefined,
          });
        };
        reloadTools();
        return { dispose: async () => undefined };
      },
    },
    permission: {
      hook: async (name: string, callback: (event: any) => void | Promise<void>) => {
        if (name === "evaluate") permissionHook = callback;
        return { dispose: async () => undefined };
      },
      list: async ({ sessionID }: any) => {
        if (openAtHost.listFailure) throw openAtHost.listFailure;
        return openAtHost.permissions.filter((item) => item.sessionID === sessionID && (item.directory ?? workdir) === workdir);
      },
      get: async () => [],
      reply: async (input: any) => void openAtHost.replies.push({ directory: workdir, ...input }),
    },
    rpc: {
      register: async (_definition: any, handlers: Record<string, (raw: any, callContext?: any) => Promise<any>>) => {
        rpcHandlers = handlers;
        return {
          events: {
            emit: async (name: string, data: any) => {
              events.push({ name, data });
            },
          },
          dispose: async () => undefined,
        };
      },
    },
    experimental: {
      // K13/H17: mirror the real server plugin adapter exactly: only create, list and delete.
      automation: {
        create: async (input: any) => {
          if (automationCreateHook) await automationCreateHook();
          const id = nextAutomationID();
          const info = { id, status: "active", ...input };
          automations.set(id, info);
          createdAutomations.push(id);
          if (automationCreateLostResponses > 0) {
            automationCreateLostResponses -= 1;
            const listFailure = options.automationCreateLostResponse?.listFailure;
            if (listFailure) automationListFailures.push(listFailure);
            throw new Error("Automation create response lost after create");
          }
          return { data: info };
        },
        list: async (input?: any) => {
          if (options.automationListResponses && options.automationListResponses.length > 0) {
            const next = options.automationListResponses.shift()!;
            if (!Array.isArray(next)) throw next.error;
            return { data: next.map((item) => JSON.parse(JSON.stringify(item))) };
          }
          const failure = automationListFailures.shift();
          if (failure) throw failure;
          const directory = input?.directory;
          if (directory && disabledDirectories.has(directory)) throw new Error("Automationen sind hier deaktiviert");
          const all = Array.from(automations.values()).filter(
            (item: any) => !hiddenAutomations.has(item.id) && !disabledDirectories.has(item.directory),
          );
          return { data: directory ? all.filter((item) => item.directory === directory) : all };
        },
        delete: async ({ automationID }: any) => {
          const failure = automationDeleteFailures[0];
          if (failure) {
            if (failure.skip > 0) {
              failure.skip--;
            } else {
              automationDeleteFailures.shift();
              throw failure.error;
            }
          }
          if (!automations.has(automationID)) throw notFound("Automation");
          automations.delete(automationID);
          deletedAutomations.push(automationID);
        },
      },
    },
    session: sessionApi,
    event: eventApi,
  };

  const hiddenAutomations = new Set(options.hiddenAutomations ?? []);
  const disabledDirectories = new Set(options.disabledDirectories ?? []);
  let cleanupPlugin: any;
  try {
    if (options.failSetup) throw options.failSetup;
    await options.beforeSetup?.(dataDir);
    cleanupPlugin = await (plugin as any).setup(ctx);
  } catch (error) {
    restoreConfigHome();
    await fs.rm(root, { recursive: true, force: true });
    throw error;
  }

  return {
    root,
    configHome,
    workdir,
    dataDir,
    ctx,
    sessions,
    openAtHost,
    automations,
    hiddenAutomations,
    createdSessions,
    createdAutomations,
    deletedAutomations,
    removedSessions,
    interruptedSessions,
    events,
    /** Open event streams of the plugin. */
    streams,
    emitHostEvent: (type: string, data: Record<string, any>, created = Date.now()) => {
      for (const stream of streams) stream.push({ id: "evt", type, created, data });
    },
    sessionUpdates,
    addedSkills,
    transformedAgents,
    toolDescriptions,
    instructions,
    deletedFiles,
    rpc: async (name: string, raw: any = {}) => {
      const handler = rpcHandlers[name];
      if (!handler) throw new Error(`Unbekannter RPC-Handler: ${name}`);
      return callLikeHost(name, handler, raw);
    },
    tool: async (name: string, input: any, context: any) => {
      const execute = tools.get(`agent_sidebar_${name}`);
      if (!execute) throw new Error(`Unbekanntes Tool: ${name}`);
      return execute(input, context);
    },
    hasTool: (name: string) => tools.has(`agent_sidebar_${name}`),
    permission: async (event: any) => {
      if (!permissionHook) throw new Error("Kein Permission-Hook registriert");
      const evaluation = { resources: [] as string[], effect: "ask", ...event };
      await permissionHook(evaluation);
      if (evaluation.message) event.message = evaluation.message;
      return evaluation.effect as "allow" | "ask" | "deny";
    },
    toolAfter: async (event: any) => {
      if (!toolAfterHook) throw new Error("Kein Tool-Hook registriert");
      const completed = { status: "completed", codemode: false, ...event };
      await toolAfterHook(completed);
      return completed.result;
    },
    hasPermissionHook: () => !!permissionHook,
    setPromptHandler: (handler: typeof onPrompt) => {
      onPrompt = handler;
    },
    setWaitHandler: (handler: typeof onWait) => {
      onWait = handler;
    },
    failNextSessionCreate: (error: Error = new Error("Session-Erstellung fehlgeschlagen")) => {
      sessionCreateFailures.push(error);
    },
    failNextInterrupt: (error: Error = new Error("Unterbrechung fehlgeschlagen")) => {
      interruptFailures.push(error);
    },
    setSessionRemoveHook: (hook: (() => Promise<void>) | null) => {
      sessionRemoveHook = hook;
    },
    failNextSessionGet: (sessionID: string, error: Error = new Error("Zeitüberschreitung")) => {
      const list = sessionGetFailures.get(sessionID) ?? [];
      list.push(error);
      sessionGetFailures.set(sessionID, list);
    },
    failNextSessionRemove: (sessionID: string, error: Error = new Error("Löschen fehlgeschlagen")) => {
      const list = sessionRemoveFailures.get(sessionID) ?? [];
      list.push(error);
      sessionRemoveFailures.set(sessionID, list);
    },
    failNextSwitchAgent: (sessionID: string, error: Error = new Error("Agentenwechsel fehlgeschlagen")) => {
      const list = switchAgentFailures.get(sessionID) ?? [];
      list.push(error);
      switchAgentFailures.set(sessionID, list);
    },
    failNextSessionMove: (sessionID: string, error: Error = new Error("Verschieben fehlgeschlagen")) => {
      const list = moveFailures.get(sessionID) ?? [];
      list.push(error);
      moveFailures.set(sessionID, list);
    },
    failNextAutomationDelete: (error: Error = new Error("Löschen fehlgeschlagen")) => {
      automationDeleteFailures.push({ skip: 0, error });
    },
    failAutomationDeleteAfter: (skip: number, error: Error = new Error("Löschen fehlgeschlagen")) => {
      automationDeleteFailures.push({ skip, error });
    },
    setAutomationCreateHook: (hook: (() => Promise<void>) | null) => {
      automationCreateHook = hook;
    },
    setSessionCreateHook: (hook: (() => Promise<void>) | null) => {
      sessionCreateHook = hook;
    },
    setSessionContextHook: (hook: (() => Promise<void>) | null) => {
      sessionContextHook = hook;
    },
    setSwitchAgentHook: (hook: ((input: { sessionID: string; agent: string }) => Promise<void>) | null) => {
      switchAgentHook = hook;
    },
    setSessionMoveHook: (hook: (() => Promise<void>) | null) => {
      sessionMoveHook = hook;
    },
    failNextAutomationList: (error: Error = new Error("Liste fehlgeschlagen")) => {
      automationListFailures.push(error);
    },
    addAssistantMessage,
    /** Opens a further location on the same data directory, like a second project in OpenCode. */
    joinLocation: async (directory: string, options: { failToolHook?: boolean; onAgents?: (agents: Map<string, any>) => void } = {}) => {
      let handlers: Record<string, (raw: any, callContext?: any) => Promise<any>> = {};
      let reloads = 0;
      const changed: any[] = [];
      const agents = new Map<string, any>();
      options.onAgents?.(agents);
      let transform: ((editor: any) => void) | null = null;
      const apply = () => {
        agents.clear();
        transform?.({ update: (id: string, fn: (agent: any) => void) => {
          const agent = {};
          fn(agent);
          agents.set(id, agent);
        } });
      };
      let hook: ((event: any) => void | Promise<void>) | null = null;
      const joined: any = {
        ...ctx,
        location: { directory },
        agent: {
          transform: async (callback: (editor: any) => void) => {
            transform = callback;
            apply();
          },
          reload: async () => {
            reloads += 1;
            apply();
          },
        },
        permission: {
          list: async ({ sessionID }: any) => {
            await openAtHost.beforeList?.(directory);
            return openAtHost.permissions.filter((item) => item.sessionID === sessionID && item.directory === directory);
          },
          reply: async (input: any) => void openAtHost.replies.push({ directory, ...input }),
          hook: async (_name: string, callback: typeof hook) => { hook = callback; },
        },
        tool: {
          reload: async () => undefined,
          transform: async () => undefined,
          hook: async () => {
            if (options.failToolHook) throw new Error("Hook nicht verfügbar");
          },
        },
        rpc: {
          register: async (_definition: any, registered: typeof handlers) => {
            handlers = registered;
            return { events: { emit: async (_name: string, data: any) => { changed.push(data); } } };
          },
        },
      };
      const leave = await (plugin as any).setup(joined);
      return {
        rpc: (name: string, raw: any = {}) => callLikeHost(name, handlers[name], raw),
        agents,
        changed,
        reloads: () => reloads,
        permission: async (event: any) => {
          const evaluation = { effect: "ask", ...event };
          await hook?.(evaluation);
          return evaluation.effect;
        },
        leave: leave as () => void | Promise<void>,
      };
    },
    leave: async () => {
      if (typeof cleanupPlugin === "function") await cleanupPlugin();
    },
    cleanup: async () => {
      try {
        if (typeof cleanupPlugin === "function") await cleanupPlugin();
      } finally {
        restoreConfigHome();
        await fs.rm(root, { recursive: true, force: true });
      }
    },
  };
}

export type Harness = Awaited<ReturnType<typeof createHarness>>;
