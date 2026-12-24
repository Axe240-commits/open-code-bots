import { randomUUID } from "node:crypto";
import { say } from "./server-i18n.js";
import type { Effect } from "./types.js";

/** One decision of the host that its `evaluate` hook may still change. */
export type Evaluation = {
  readonly sessionID: string;
  readonly agent?: string;
  readonly action: string;
  readonly resources: ReadonlyArray<string>;
  readonly metadata?: Record<string, unknown>;
  readonly source?: unknown;
  effect: Effect;
  message?: string;
};

type Session = { parentID?: unknown; agent?: unknown };
type Starter = { sessionID: string; agent: string };

export type SubagentGuardOptions = {
  isBot(agent: string): boolean;
  name(agent: string): string;
  /** `undefined` when the session does not exist (any more). */
  session(sessionID: string): Promise<Session | undefined>;
  /** `ctx.permission.assert`: decides like for a tool call, asks the user if needed and rejects when it is denied. */
  assert(input: Record<string, unknown>): Promise<void>;
};

const PROBE = "agentSidebarProbe";
const MAX_DEPTH = 20;
const STRICTNESS: Record<Effect, number> = { allow: 0, ask: 1, deny: 2 };

/** It cannot be said for whom a subagent works. Never shown; the decision becomes stricter instead. */
class UnknownStarter extends Error {}

/**
 * A subagent has permissions of its own, which may go further than those of the bot that has started it. Every decision
 * for a subagent is therefore also made for that bot, and the stricter one counts. The host itself decides for the bot:
 * only it knows the approvals the user has given with "always". That question ends in our own hook, before anybody is
 * asked.
 */
export function createSubagentGuard(options: SubagentGuardOptions) {
  const probes = new Map<string, (effect: Effect) => void>();
  /** Bots above a session. Its parents never change, and a bot stays responsible if its chat switches the agent. */
  const known = new Map<string, Starter[]>();

  /** The bots that have led to this session, the nearest first. */
  async function starters(sessionID: string): Promise<Starter[]> {
    const before = known.get(sessionID);
    if (before) return before;
    const found: Starter[] = [];
    let id: unknown = (await options.session(sessionID))?.parentID;
    for (let depth = 0; typeof id === "string" && id; depth++) {
      if (depth >= MAX_DEPTH) throw new UnknownStarter();
      const parent = await options.session(id);
      // Deleting a chat deletes its subagents too, so this one is about to disappear.
      if (!parent) throw new UnknownStarter();
      if (typeof parent.agent === "string" && options.isBot(parent.agent)) found.push({ sessionID: id, agent: parent.agent });
      id = parent.parentID;
    }
    if (found.length > 0) {
      if (known.size > 2_000) known.clear();
      known.set(sessionID, found);
    }
    return found;
  }

  function effectFor(starter: Starter, event: Evaluation): Promise<Effect> {
    // Deleted meanwhile: nobody can say any more what it was allowed to do.
    if (!options.isBot(starter.agent)) return Promise.resolve("ask");
    const token = randomUUID();
    return new Promise<Effect>((resolve) => {
      probes.set(token, resolve);
      options
        .assert({
          sessionID: starter.sessionID,
          agent: starter.agent,
          action: event.action,
          resources: [...event.resources],
          metadata: { ...event.metadata, [PROBE]: token },
          ...(event.source ? { source: event.source } : {}),
        })
        // A rule that denies ends the call before any hook sees it. Being allowed without the hook is not expected.
        .then(
          () => resolve("ask"),
          () => resolve("deny"),
        );
    }).finally(() => probes.delete(token));
  }

  return {
    starters,
    /** Takes the answer when the event is a question of `restrict`, and ends it there. */
    answer(event: Evaluation): boolean {
      const token = event.metadata?.[PROBE];
      const resolve = typeof token === "string" ? probes.get(token) : undefined;
      if (!resolve) return false;
      resolve(event.effect);
      event.effect = "deny";
      return true;
    },
    /** Only ever tightens the decision. */
    async restrict(event: Evaluation): Promise<void> {
      if (event.effect === "deny") return;
      const tighten = (effect: Effect) => {
        if (STRICTNESS[effect] > STRICTNESS[event.effect]) event.effect = effect;
      };
      try {
        for (const starter of await starters(event.sessionID)) {
          tighten(await effectFor(starter, event));
          // TypeScript does not see that `tighten` changes the effect.
          if ((event.effect as Effect) !== "deny") continue;
          event.message = say("“{{name}}” has started this subagent and is not allowed to do this, so the subagent is not either.", { name: options.name(starter.agent) });
          return;
        }
      } catch {
        // It is not known for whom the subagent works.
        tighten("ask");
      }
    },
  };
}
