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
type Search = { since: number; bots: Promise<Starter[]> };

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
/** The host sets the time of an event and the one of the session a moment apart. */
const EVENT_DELAY = 1;
const TIMER_DELAY = 2;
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
  /** For whom a session works, as looked up at `since`. That holds for the run that was going on then. */
  const known = new Map<string, Search>();
  /** Sessions at work, with the time their run was seen; what is known about them is never displaced. */
  const active = new Map<string, number>();
  const patience = options.patience ?? PATIENCE;

  /** Rejects when the host takes too long: a tool call must never hang because of this check. */
  function inTime<T>(work: Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new UnknownStarter()), patience);
      timer.unref?.();
      work.then(resolve, reject).finally(() => clearTimeout(timer));
    });
  }

  /** Whether the session has begun another run since then, perhaps for another bot. */
  const isOver = (since: number, session: Session) => typeof session.time?.busy === "number" && session.time.busy > since + EVENT_DELAY;

  /** The bots that have led to this session, the nearest first. */
  function starters(sessionID: string): Promise<Starter[]> {
    const since = Date.now();
    // Noted at once, so that a second check cannot come to another answer while this one is still waiting.
    if (!known.has(sessionID)) return inTime(search(sessionID, since));
    // What is known only counts if the host confirms that the same run is still going on.
    return inTime(
      read(sessionID).then((session) => {
        const before = known.get(sessionID);
        if (before && isOver(before.since, session)) known.delete(sessionID);
        return search(sessionID, since);
      }),
    );
  }

  /**
   * Whoever asks meanwhile gets the same answer: a second look could already see another agent in the chat. The search
   * therefore also goes on when somebody has stopped waiting for it.
   */
  function search(sessionID: string, since: number): Promise<Starter[]> {
    const before = known.get(sessionID);
    if (before) return before.bots;
    const entry: Search = { since, bots: find(sessionID, since) };
    if (known.size >= MAX_KNOWN) {
      for (const id of known.keys()) {
        if (active.has(id)) continue;
        known.delete(id);
        break;
      }
    }
    known.set(sessionID, entry);
    entry.bots.then(
      (found) => {
        if (found.length === 0 && known.get(sessionID) === entry) known.delete(sessionID);
      },
      // Stays: a later look may show another agent. Until its next run nobody can say for whom this session works.
      () => undefined,
    );
    return entry.bots;
  }

  async function read(sessionID: string): Promise<Session> {
    const session = await options.session(sessionID);
    // Deleting a chat deletes its subagents too, so this one is about to disappear.
    if (!session) throw new UnknownStarter();
    return session;
  }

  async function find(sessionID: string, since: number): Promise<Starter[]> {
    const { parentID } = await read(sessionID);
    if (typeof parentID !== "string" || !parentID) return [];
    const parent = await read(parentID);
    // Too late: the chat may have switched the agent in the meantime. Timers may end a moment early.
    if (Date.now() - since >= patience - TIMER_DELAY) throw new UnknownStarter();
    const direct = typeof parent.agent === "string" && options.isBot(parent.agent) ? [{ sessionID: parentID, agent: parent.agent }] : [];
    const above = known.get(parentID);
    if (above && isOver(above.since, parent)) known.delete(parentID);
    return [...direct, ...(await search(parentID, since))];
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
  }

  function began(sessionID: string, at: number): void {
    const before = known.get(sessionID);
    if (before && at > before.since + EVENT_DELAY) known.delete(sessionID);
    active.set(sessionID, at);
    void inTime(search(sessionID, Date.now())).catch(() => undefined);
  }

  return {
    starters,
    /** A run has begun: from now on it is known for whom, even if its chat switches the agent. */
    began,
    ended,
    /** After the event stream was interrupted: catches up on missed ends and starts. */
    async sync(): Promise<void> {
      await Promise.all(
        [...active].map(async ([sessionID, at]) => {
          const session = await inTime(options.session(sessionID)).catch(() => null);
          if (session === null || active.get(sessionID) !== at) return;
          const { busy, idle } = session?.time ?? {};
          if (!session || typeof busy !== "number" || (typeof idle === "number" && idle >= busy)) ended(sessionID);
          else if (isOver(at, session)) began(sessionID, busy);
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
