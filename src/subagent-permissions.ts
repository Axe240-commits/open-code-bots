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

type Session = { parentID?: unknown; agent?: unknown; time?: { busy?: unknown; idle?: unknown } };
type Starter = { sessionID: string; agent: string };

export type SubagentGuardOptions = {
  isBot(agent: string): boolean;
  name(agent: string): string;
  /** `undefined` when the session does not exist (any more). */
  session(sessionID: string): Promise<Session | undefined>;
  /** `ctx.permission.assert`: decides like for a tool call, asks the user if needed and rejects when it is denied. */
  assert(input: Record<string, unknown>): Promise<void>;
  /** How long the host may take for an answer, in milliseconds. */
  patience?: number;
};

const PROBE = "agentSidebarProbe";
const MAX_KNOWN = 5_000;
const PATIENCE = 5_000;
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
  /** Marks our own questions. One that is reached late is still recognized, so that it never gets to the user. */
  const secret = randomUUID();
  let counter = 0;
  const probes = new Map<string, (effect: Effect) => void>();
  /** Bots above a session, as they were when it began. A bot stays responsible if its chat switches the agent. */
  const known = new Map<string, Starter[]>();
  const searches = new Map<string, Promise<Starter[]>>();
  /** Sessions at work; what is known about them is never forgotten. */
  const active = new Map<string, number>();
  /** Sessions at work whose bot could not be found out at the start. */
  const unclear = new Set<string>();

  /** Rejects when the host takes too long: a tool call must never hang because of this check. */
  function inTime<T>(work: Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new UnknownStarter()), options.patience ?? PATIENCE);
      timer.unref?.();
      work.then(resolve, reject).finally(() => clearTimeout(timer));
    });
  }

  /** The bots that have led to this session, the nearest first. */
  const starters = (sessionID: string) => inTime(searchFor(sessionID));

  function searchFor(sessionID: string): Promise<Starter[]> {
    const before = known.get(sessionID);
    if (before) return Promise.resolve(before);
    if (unclear.has(sessionID)) return Promise.reject(new UnknownStarter());
    // Whoever asks meanwhile gets the same answer: a second look could already see another agent in the chat. The search
    // therefore also goes on when somebody has stopped waiting for it.
    let search = searches.get(sessionID);
    if (!search) {
      const started = find(sessionID);
      search = started;
      searches.set(sessionID, started);
      // An answer that arrives after the end of the run says nothing about the next one.
      const settle = (keep: () => void) => {
        if (searches.get(sessionID) !== started) return;
        searches.delete(sessionID);
        keep();
      };
      started.then(
        (found) => settle(() => found.length > 0 && remember(sessionID, found)),
        // Later on it may look different; until the end of this run nobody can say who has started it.
        () => settle(() => active.has(sessionID) && unclear.add(sessionID)),
      );
    }
    return search;
  }

  async function find(sessionID: string): Promise<Starter[]> {
    const session = await options.session(sessionID);
    // Deleting a chat deletes its subagents too, so this one is about to disappear.
    if (!session) throw new UnknownStarter();
    if (typeof session.parentID !== "string" || !session.parentID) return [];
    const parentID = session.parentID;
    const parent = await options.session(parentID);
    if (!parent) throw new UnknownStarter();
    const direct = typeof parent.agent === "string" && options.isBot(parent.agent) ? [{ sessionID: parentID, agent: parent.agent }] : [];
    return [...direct, ...(await searchFor(parentID))];
  }

  function remember(sessionID: string, found: Starter[]): void {
    if (known.size >= MAX_KNOWN) {
      for (const id of known.keys()) {
        if (active.has(id)) continue;
        known.delete(id);
        break;
      }
    }
    known.set(sessionID, found);
  }

  function effectFor(starter: Starter, event: Evaluation): Promise<Effect> {
    // Deleted meanwhile: nobody can say any more what it was allowed to do.
    if (!options.isBot(starter.agent)) return Promise.resolve("ask");
    const token = `${secret}:${++counter}`;
    const answer = new Promise<Effect>((resolve) => {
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
    });
    return inTime(answer).finally(() => probes.delete(token));
  }

  function ended(sessionID: string): void {
    active.delete(sessionID);
    // Its next run may be started by another bot.
    known.delete(sessionID);
    unclear.delete(sessionID);
    searches.delete(sessionID);
  }

  return {
    starters,
    /** A session begins to work: from now on it is known for whom, even if its chat switches the agent. */
    began(sessionID: string): void {
      active.set(sessionID, ++counter);
      void starters(sessionID).catch(() => undefined);
    },
    ended,
    /** After the event stream was interrupted: sessions whose end was missed are no longer at work. */
    async sync(): Promise<void> {
      await Promise.all(
        [...active].map(async ([sessionID, began]) => {
          const session = await inTime(options.session(sessionID)).catch(() => null);
          if (session === null || active.get(sessionID) !== began) return;
          const { busy, idle } = session?.time ?? {};
          if (!session || typeof busy !== "number" || (typeof idle === "number" && idle >= busy)) ended(sessionID);
        }),
      );
    },
    /** Takes the answer when the event is a question of `restrict`, and ends it there. */
    answer(event: Evaluation): boolean {
      const token = event.metadata?.[PROBE];
      if (typeof token !== "string" || !token.startsWith(`${secret}:`)) return false;
      probes.get(token)?.(event.effect);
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
        const bots = await starters(event.sessionID);
        const effects = await Promise.all(bots.map((bot) => effectFor(bot, event).catch((): Effect => "ask")));
        for (const effect of effects) tighten(effect);
        const denied = bots[effects.indexOf("deny")];
        if (denied) event.message = say("“{{name}}” has started this subagent and is not allowed to do this, so the subagent is not either.", { name: options.name(denied.agent) });
      } catch {
        // It is not known for whom the subagent works.
        tighten("ask");
      }
    },
  };
}
