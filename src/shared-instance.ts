import { AsyncLocalStorage } from "node:async_hooks";
import { isDeepStrictEqual } from "node:util";
import { say, withCallLocale } from "./server-i18n.js";
import type { Plugin } from "@opencode/plugin";

type Context = Parameters<Parameters<typeof Plugin.define>[0]["setup"]>[0];
type Cleanup = () => void | Promise<void>;

type Instance = {
  ctx: Context;
  live: boolean;
  /** Aborted when this location closes. */
  gone: AbortController;
  /** Hooks that protect files and commands; bots stay unavailable here until all of them are active. */
  guards: Set<string>;
  emit?: (name: string, data: unknown) => Promise<void>;
};

const REQUIRED_GUARDS = ["permission.evaluate", "tool.execute.after"];
const isGuarded = (instance: Instance) => REQUIRED_GUARDS.every((name) => instance.guards.has(name));

type Hub = {
  /** K165: the core failed after others had joined; it is never replaced within this process. */
  failed?: boolean;
  instances: Set<Instance>;
  attachments: Array<(instance: Instance) => Promise<unknown>>;
  /** Aborted when the last location has closed and the core ends. */
  closed: AbortController;
  /** Lets the core finish its last writes. */
  dispose?: Cleanup;
  /** Set while it does; the next core waits for it. */
  closing?: Promise<void>;
};

// The host may evaluate this module more than once, so the registry lives on globalThis.
const registry: Map<string, Hub> = ((globalThis as any)[Symbol.for("open-code-bots.shared-instances")] ??= new Map());
const caller: AsyncLocalStorage<Instance> = ((globalThis as any)[Symbol.for("open-code-bots.caller")] ??=
  new AsyncLocalStorage());

/** K165: a closed location or a core that failed to start must not act on its outdated state. */
function assertLive(instance: Instance): void {
  if (!instance.live) throw new Error(say("The bots are not active in this folder. Please restart OpenCode completely."));
}

function boundAction<Args extends unknown[], Result>(instance: Instance, fn: (...args: Args) => Result) {
  return async (...args: Args): Promise<Awaited<Result>> => {
    assertLive(instance);
    return await caller.run(instance, () => fn(...args));
  };
}

function inContext<Args extends unknown[], Result>(instance: Instance, fn: (...args: Args) => Result) {
  return (...args: Args): Result => caller.run(instance, () => fn(...args));
}

/** Tools run long after their registration, so each execution is bound to its own location again. */
function boundEditor(instance: Instance, editor: any): any {
  if (typeof editor?.add !== "function") return editor;
  return new Proxy(editor, {
    get(target, property) {
      if (property === "add") {
        return (item: any) =>
          target.add(typeof item?.execute === "function" ? { ...item, execute: boundAction(instance, item.execute) } : item);
      }
      const value = target[property];
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}

function createFacade(hub: Hub, first: Instance): Context {
  const current = (): any => {
    const active = caller.getStore();
    if (active?.live && hub.instances.has(active)) return active.ctx;
    for (const instance of hub.instances) if (instance.live) return instance.ctx;
    return first.ctx;
  };
  const live = () => Array.from(hub.instances).filter((instance) => instance.live);
  const register = async (attach: (instance: Instance) => Promise<unknown>) => {
    hub.attachments.push(attach);
    const targets = live();
    const results = await Promise.allSettled(targets.map((instance) => attach(instance)));
    const failure = results.find((result) => result.status === "rejected");
    if (failure && results.every((result) => result.status === "rejected")) throw failure.reason;
  };
  const entries = (answer: any): any[] => {
    const data = answer?.data ?? answer;
    if (!Array.isArray(data)) throw new Error(say("The response of the host is unusable."));
    return data;
  };
  // 2.6 lists requests by location; 2.7 can mirror the same request in multiple locations.
  const listEverywhere = async (list: (ctx: any) => Promise<any>): Promise<{ data: any[]; incomplete: boolean }> => {
    const asked = live();
    const answers = await Promise.allSettled(asked.map(async (instance) => entries(await list(instance.ctx))));
    // Nothing can wait any more in a location that has closed in the meantime.
    const failed = answers.filter((answer, index) => answer.status === "rejected" && asked[index]!.live) as PromiseRejectedResult[];
    if (failed.length > 0 && answers.every((answer) => answer.status === "rejected")) throw failed[0]!.reason;
    const items = new Map<unknown, unknown>();
    for (const answer of answers) if (answer.status === "fulfilled") for (const item of answer.value) if (!items.has(item?.id)) items.set(item?.id, item);
    return { data: [...items.values()], incomplete: failed.length > 0 };
  };
  const permissionCalls: Record<string, (...args: any[]) => Promise<unknown>> = {
    list: (input) => listEverywhere((ctx) => ctx.permission.list(input)),
    /** The open location that has this request, so that it is checked and answered at the same place. */
    locate: async (sessionID: string, requestID: string) => {
      const inspect = async () => {
        const asked = live();
        const found = await Promise.allSettled(asked.map(async (instance) => {
          const items = entries(await (instance.ctx as any).permission.list({ sessionID }));
          return items.filter((item) => item?.id === requestID && item.sessionID === sessionID);
        }));
        const holders: Array<{ instance: Instance; item: any }> = [];
        for (const [i, result] of found.entries()) {
          const instance = asked[i]!;
          if (!instance.live) continue;
          if (result.status === "rejected") throw result.reason;
          if (result.value.length > 1) return "several";
          if (result.value.length) holders.push({ instance, item: result.value[0] });
        }
        const first = holders[0];
        if (!first) return null;
        if (holders.length === 1) return first;
        // Never pick the first copy. Require identical full requests and a unique session location.
        if (holders.some(({ item }) => !isDeepStrictEqual(item, first.item))) return "several";
        const response = await current().session.get({ sessionID });
        const info = response?.data ?? response;
        const directory = info?.location?.directory;
        if (info?.id !== sessionID || !directory) return "several";
        const local = holders.filter(({ instance }) => instance.ctx.location.directory === directory);
        return local.length === 1 ? local[0]! : "several";
      };
      const located = await inspect();
      if (!located || located === "several") return located;
      const holder = located.instance;
      return {
        read: async () => {
          const again = await inspect();
          return again && again !== "several" && again.instance === holder ? again.item : null;
        },
        live: () => holder.live,
        reply: (decision: string) => (holder.ctx as any).permission.reply({ sessionID, requestID, decision }),
      };
    },
  };
  // Domains whose registrations and reloads belong to every open location.
  const shared = (domain: "agent" | "skill" | "tool" | "permission") =>
    new Proxy({} as any, {
      get(_target, property) {
        if (property === "transform") {
          return (callback: (editor: unknown) => void) =>
            register((instance) =>
              (instance.ctx as any)[domain].transform(
                inContext(instance, (editor: unknown) => {
                  // K162: without its protection hooks a location must not offer any bot.
                  if (domain === "agent" && (!instance.live || !isGuarded(instance))) return;
                  callback(boundEditor(instance, editor));
                }),
              ),
            );
        }
        if (property === "hook") {
          return (name: string, callback: (event: unknown) => unknown) =>
            register(async (instance) => {
              await (instance.ctx as any)[domain].hook(name, inContext(instance, callback));
              const before = isGuarded(instance);
              instance.guards.add(`${domain}.${name}`);
              if (!before && isGuarded(instance)) await instance.ctx.agent.reload();
            });
        }
        if (property === "reload") {
          return async () => {
            await Promise.all(live().map((instance) => (instance.ctx as any)[domain].reload()));
          };
        }
        if (domain === "permission" && typeof property === "string" && Object.hasOwn(permissionCalls, property)) return permissionCalls[property];
        const target = current()[domain];
        const value = target[property];
        return typeof value === "function" ? value.bind(target) : value;
      },
    });
  const domains: Record<string, unknown> = {
    agent: shared("agent"),
    skill: shared("skill"),
    tool: shared("tool"),
    permission: shared("permission"),
    session: new Proxy({} as any, {
      get(_target, property) {
        const session = current().session;
        if (property !== "form") return session[property];
        return { ...session.form, list: (input: unknown) => listEverywhere((ctx) => ctx.session.form.list(input)) };
      },
    }),
    event: {
      // Every location receives the events of all of them, so one stream is enough. It ends with the location
      // that carries it; the caller then subscribes again through another one.
      subscribe: (options: { signal?: AbortSignal } = {}) => {
        const instance = live()[0] ?? first;
        const signals = [instance.gone.signal, ...(options.signal ? [options.signal] : [])];
        return (instance.ctx as any).event.subscribe({ ...options, signal: AbortSignal.any(signals) });
      },
    },
    rpc: {
      register: async (definition: unknown, handlers: Record<string, (...args: unknown[]) => unknown>) => {
        await register(async (instance) => {
          const bound = Object.fromEntries(
            Object.entries(handlers).map(([name, handler]) => {
              const action = boundAction(instance, handler);
              return [name, (...args: unknown[]) => withCallLocale((args[0] as any)?.locale, () => action(...args))];
            }),
          );
          const registration = await (instance.ctx as any).rpc.register(definition, bound);
          instance.emit = (name, data) => registration.events.emit(name, data);
        });
        return {
          events: {
            emit: async (name: string, data: unknown) => {
              await Promise.allSettled(live().map((instance) => instance.emit?.(name, data)));
            },
          },
        };
      },
    },
  };
  return new Proxy({} as any, {
    get: (_target, property) =>
      typeof property === "string" && property in domains ? domains[property] : current()[property],
  }) as Context;
}

/**
 * OpenCode sets the plugin up once per open location, but all locations share the same agent, team
 * and journal files. Exactly one core per data directory therefore owns the state and its locks;
 * every location only attaches its registrations to that core.
 */
export function sharedSetup(dataKey: () => string, core: (ctx: Context, closed: AbortSignal) => Promise<Cleanup | void>) {
  return async (ctx: Context): Promise<Cleanup> => {
    const instance: Instance = { ctx, live: true, gone: new AbortController(), guards: new Set() };
    let key = dataKey();
    // Asked again after waiting: the core determines its folder itself, and both must be the same one.
    for (let hub = registry.get(key); hub?.closing; hub = registry.get(key)) {
      await hub.closing;
      key = dataKey();
    }
    const existing = registry.get(key);
    if (existing?.failed) {
      throw new Error(say("The bots could not be started. Please restart OpenCode completely."));
    }
    const hub: Hub = existing ?? { instances: new Set(), attachments: [], closed: new AbortController() };
    const leave = async () => {
      instance.live = false;
      hub.instances.delete(instance);
      instance.gone.abort();
      if (hub.instances.size > 0) return;
      hub.closed.abort();
      if (hub.failed || registry.get(key) !== hub) return;
      hub.closing ??= (async () => {
        try {
          await hub.dispose?.();
        } catch {
          // Nothing more can be done for a core that ends.
        }
        registry.delete(key);
      })();
      await hub.closing;
    };
    hub.instances.add(instance);
    try {
      if (existing) {
        // Never wait for a core that is still starting: it may itself be waiting for this location.
        // Registrations it makes later reach this instance through `register`.
        for (const attach of hub.attachments.slice()) await attach(instance);
      } else {
        registry.set(key, hub);
        hub.dispose = (await caller.run(instance, () => core(createFacade(hub, instance), hub.closed.signal))) ?? undefined;
      }
    } catch (error) {
      if (existing) {
        await leave();
        throw error;
      }
      // W182/K165: locations that joined meanwhile lose their bots. Their running actions may still
      // use this core, so no second one may start next to it.
      const joined = Array.from(hub.instances);
      if (joined.length > 1) hub.failed = true;
      else registry.delete(key);
      hub.instances.clear();
      for (const item of joined) {
        item.live = false;
        item.gone.abort();
      }
      hub.closed.abort();
      await Promise.allSettled(joined.map(async (item) => item.ctx.agent.reload()));
      throw error;
    }
    return leave;
  };
}
