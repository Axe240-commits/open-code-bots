import { describe, expect, it } from "vitest";
import { createSubagentGuard, type Evaluation } from "../src/subagent-permissions.js";
import type { Effect } from "../src/types.js";

type Sessions = Record<string, { parentID?: string; agent?: string; time?: { busy?: number; idle?: number } }>;

/** Behaves like the host as measured: a denying rule ends the call before the hook, everything else passes it. */
function make(sessions: Sessions, rules: Record<string, Effect>, late: { session?: Promise<void>; assert?: Promise<void>; patience?: number } = {}) {
  const asked: string[] = [];
  const questions: any[] = [];
  const evaluate = async (event: Evaluation) => {
    if (guard.answer(event)) return;
    if (!event.agent?.startsWith("bot")) await guard.restrict(event);
  };
  const guard = createSubagentGuard({
    isBot: (agent) => agent.startsWith("bot") && agent in rules,
    name: (agent) => agent.toUpperCase(),
    patience: late.patience ?? 30,
    session: async (id) => {
      await late.session;
      if (id === "kaputt") throw new Error("offline");
      return sessions[id];
    },
    assert: async (input: any) => {
      questions.push(input);
      await late.assert;
      const effect = rules[input.agent]!;
      if (effect === "deny") throw new Error("Permission denied");
      const event = { ...input, effect };
      await evaluate(event);
      if (event.effect === "deny") throw new Error(event.message);
      if (event.effect === "ask") asked.push(input.agent);
    },
  });
  const decide = async (sessionID: string, effect: Effect = "allow", extra: Partial<Evaluation> = {}) => {
    const event: Evaluation = { sessionID, agent: "general", action: "shell", resources: ["touch a"], effect, ...extra };
    await evaluate(event);
    return event;
  };
  return { asked, questions, decide, guard, rules, sessions };
}

const CHAIN: Sessions = { s: { agent: "bot" }, k: { agent: "general", parentID: "s" }, e: { agent: "general", parentID: "k" } };

describe("subagents of a bot", () => {
  it.each([
    ["allow", "allow", "allow"],
    ["allow", "ask", "ask"],
    ["allow", "deny", "deny"],
    ["ask", "allow", "ask"],
    ["ask", "deny", "deny"],
    ["deny", "allow", "deny"],
  ] as const)("the stricter decision counts: subagent %s, bot %s", async (own, bot, result) => {
    const { asked, decide } = make(CHAIN, { bot });
    expect((await decide("k", own)).effect).toBe(result);
    // Only the call itself may lead to a question, never the one about the bot.
    expect(asked).toEqual([]);
  });

  it("says why something is denied", async () => {
    expect((await make(CHAIN, { bot: "deny" }).decide("k")).message).toMatch(/BOT/);
  });

  it("covers subagents of subagents, and every bot above them", async () => {
    expect((await make(CHAIN, { bot: "ask" }).decide("e")).effect).toBe("ask");
    const nested = { s: { agent: "bot" }, k: { agent: "bot2", parentID: "s" }, e: { agent: "general", parentID: "k" } };
    expect((await make(nested, { bot: "deny", bot2: "allow" }).decide("e")).effect).toBe("deny");
  });

  it("asks about exactly the same call", async () => {
    const { questions, decide } = make(CHAIN, { bot: "allow" });
    const source = { type: "tool", messageID: "m", id: "c" };
    await decide("k", "allow", { action: "grep", resources: ["x"], metadata: { include: ".env" }, source });
    expect(questions).toHaveLength(1);
    expect(questions[0]).toMatchObject({ sessionID: "s", agent: "bot", action: "grep", resources: ["x"], metadata: { include: ".env" }, source });
  });

  it("leaves all other chats alone", async () => {
    const { questions, decide } = make({ s: { agent: "build" }, k: { agent: "general", parentID: "s" } }, { bot: "deny" });
    expect((await decide("k")).effect).toBe("allow");
    expect((await decide("s")).effect).toBe("allow");
    expect(questions).toEqual([]);
  });

  it("stays with the bot when its chat switches the agent or the bot is deleted", async () => {
    const { decide, rules, sessions } = make(structuredClone(CHAIN), { bot: "ask" });
    await decide("k");
    sessions.s!.agent = "build";
    expect((await decide("k")).effect).toBe("ask");
    rules.bot = "allow";
    expect((await decide("k")).effect).toBe("allow");
    delete rules.bot;
    expect((await decide("k")).effect).toBe("ask");
  });

  it("keeps the bot from the start, even if the chat switches the agent before the first check (K179)", async () => {
    const { decide, guard, sessions } = make(structuredClone(CHAIN), { bot: "deny", bot2: "allow" });
    guard.began("k", Date.now());
    await new Promise((resolve) => setTimeout(resolve, 5));
    sessions.s!.agent = "bot2";
    expect((await decide("k")).effect).toBe("deny");
    // One started by this subagent works for the same bot, one started now for the new one.
    expect((await decide("e")).effect).toBe("deny");
    sessions.neu = { parentID: "s" };
    expect((await decide("neu")).effect).toBe("allow");
  });

  it("never forgets a subagent at work, however many others are added (K179)", async () => {
    const { decide, guard, sessions } = make(structuredClone(CHAIN), { bot: "deny", bot2: "allow" }, { patience: 60_000 });
    guard.began("k", Date.now());
    await guard.starters("k");
    sessions.s!.agent = "bot2";
    const add = async (prefix: string) => {
      for (let i = 0; i < 5_100; i++) {
        sessions[`${prefix}${i}`] = { parentID: "s" };
        await guard.starters(`${prefix}${i}`);
      }
    };
    await add("x");
    expect((await decide("k")).effect).toBe("deny");
    guard.ended("k");
    await add("y");
    expect((await decide("k")).effect).toBe("allow");
  });

  it("uses the search from the start for a check that comes meanwhile (K179)", async () => {
    const sessions = structuredClone(CHAIN);
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    let reads = 0;
    const guard = createSubagentGuard({
      isBot: (agent) => agent.startsWith("bot"),
      name: (agent) => agent,
      session: async (id) => {
        const seen = { ...sessions[id]! };
        // The first search has seen the first bot, and is held up when it looks for the parents of that chat.
        if (id === "s" && ++reads === 2) await held;
        return seen;
      },
      assert: async () => undefined,
    });
    guard.began("k", Date.now());
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(reads).toBe(2);
    sessions.s!.agent = "bot2";
    const check = guard.starters("k");
    await new Promise((resolve) => setTimeout(resolve, 5));
    release();
    expect(await check).toEqual([{ sessionID: "s", agent: "bot" }]);
    expect(await guard.starters("k")).toEqual([{ sessionID: "s", agent: "bot" }]);
  });

  it.each(["late", "never", "fails"])("does not take the next agent of the chat after the time limit (K179), %s", async (how) => {
    const sessions = structuredClone(CHAIN);
    let release = () => {};
    const held = new Promise<void>((resolve, reject) => (release = how === "fails" ? () => reject(new Error("offline")) : resolve));
    held.catch(() => undefined);
    let reads = 0;
    const guard = createSubagentGuard({
      patience: 20,
      isBot: (agent) => agent.startsWith("bot"),
      name: (agent) => agent,
      session: async (id) => {
        const seen = { ...sessions[id]! };
        if (id === "s" && ++reads === 2) await held;
        return seen;
      },
      // The first bot must not do anything, the second one everything.
      assert: async (input) => {
        if (input.agent === "bot") throw new Error("Permission denied");
        guard.answer({ ...(input as any), effect: "allow" });
      },
    });
    const decide = async () => {
      const event: Evaluation = { sessionID: "k", agent: "general", action: "shell", resources: ["x"], effect: "allow" };
      await guard.restrict(event);
      return event.effect;
    };
    guard.began("k", Date.now());
    await new Promise((resolve) => setTimeout(resolve, 40));
    sessions.s!.agent = "bot2";
    expect(await decide()).toBe("ask");
    if (how !== "never") release();
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(await decide()).toBe(how === "late" ? "deny" : "ask");
    // Its next run is started by the new agent.
    if (how === "late") return;
    guard.ended("k");
    guard.ended("s");
    guard.began("k", Date.now());
    expect(await decide()).toBe("allow");
  });

  it("asks the bot that has started the current run, not the one before", async () => {
    const { decide, guard, sessions } = make(structuredClone(CHAIN), { bot: "allow", bot2: "deny" });
    guard.began("k", Date.now());
    expect((await decide("k")).effect).toBe("allow");
    guard.ended("k");
    sessions.s!.agent = "bot2";
    guard.began("k", Date.now());
    expect((await decide("k")).effect).toBe("deny");
  });

  it.each(["check first", "sync first", "start event"])("does not keep the bot of an earlier run whose end was missed (K179), %s", async (order) => {
    const { decide, guard, sessions } = make(structuredClone(CHAIN), { bot: "allow", bot2: "deny" });
    const at = Date.now();
    sessions.k!.time = { busy: at };
    guard.began("k", at);
    expect((await decide("k")).effect).toBe("allow");
    await new Promise((resolve) => setTimeout(resolve, 10));
    // While the stream was gone, the other bot has let the same subagent go on.
    sessions.s!.agent = "bot2";
    sessions.k!.time = { idle: at + 5, busy: Date.now() };
    if (order === "sync first") await guard.sync();
    if (order === "start event") guard.began("k", sessions.k!.time.busy!);
    expect((await decide("k")).effect).toBe("deny");
    await guard.sync();
    expect((await decide("k")).effect).toBe("deny");
  });

  it("asks until the end of the run if not even the subagent itself could be read in time (K179)", async () => {
    let release = () => {};
    const { decide, guard, sessions } = make(structuredClone(CHAIN), { bot: "deny", bot2: "allow" }, { session: new Promise<void>((resolve) => (release = resolve)) });
    guard.began("k", Date.now());
    await new Promise((resolve) => setTimeout(resolve, 40));
    sessions.s!.agent = "bot2";
    release();
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect((await decide("k")).effect).toBe("ask");
    expect((await decide("k")).effect).toBe("ask");
    guard.ended("k");
    expect((await decide("k")).effect).toBe("allow");
  });

  it.each(["late", "fails"])("counts the time from the first look, also without a start event (K179), %s", async (how) => {
    let release = () => {};
    const held = new Promise<void>((resolve, reject) => (release = how === "late" ? resolve : () => reject(new Error("offline"))));
    held.catch(() => undefined);
    const late: { session?: Promise<void> } = { session: held };
    const { decide, sessions } = make(structuredClone(CHAIN), { bot: "deny", bot2: "allow" }, late);
    sessions.k!.time = { busy: Date.now() };
    expect((await decide("k")).effect).toBe("ask");
    sessions.s!.agent = "bot2";
    release();
    await new Promise((resolve) => setTimeout(resolve, 10));
    late.session = undefined;
    expect((await decide("k")).effect).toBe("ask");
    expect((await decide("k")).effect).toBe("ask");
    // Its next run is certain again.
    sessions.k!.time = { busy: Date.now() + 5 };
    expect((await decide("k")).effect).toBe("allow");
  });

  it.each([5, 40])("does not let a second check decide while the first one still hangs (K179), after %i ms", async (wait) => {
    const late: { session?: Promise<void> } = { session: new Promise<void>(() => {}) };
    const { decide, sessions } = make(structuredClone(CHAIN), { bot: "deny", bot2: "allow" }, late);
    sessions.k!.time = { busy: Date.now() };
    const first = decide("k");
    await new Promise((resolve) => setTimeout(resolve, wait));
    late.session = undefined;
    sessions.s!.agent = "bot2";
    expect((await decide("k")).effect).toBe("ask");
    expect((await first).effect).toBe("ask");
    expect((await decide("k")).effect).toBe("ask");
    sessions.k!.time = { busy: Date.now() + 5 };
    expect((await decide("k")).effect).toBe("allow");
  });

  it.each(["hangs", "fails"])("does not rely on what is known if the current run cannot be confirmed (K179), %s", async (how) => {
    const late: { session?: Promise<void> } = {};
    const { decide, sessions } = make(structuredClone(CHAIN), { bot: "allow", bot2: "deny" }, late);
    sessions.k!.time = { busy: Date.now() };
    expect((await decide("k")).effect).toBe("allow");
    // The other bot has begun a new run; its start was missed and the host does not tell.
    sessions.s!.agent = "bot2";
    sessions.k!.time = { busy: Date.now() + 5 };
    late.session = how === "hangs" ? new Promise<void>(() => {}) : Promise.reject(new Error("offline"));
    late.session.catch(() => undefined);
    expect((await decide("k")).effect).toBe("ask");
    late.session = undefined;
    expect((await decide("k")).effect).toBe("deny");
  });

  it("protects only sessions that are still at work after an interrupted stream (H147)", async () => {
    const { decide, guard, sessions } = make(structuredClone(CHAIN), { bot: "deny", bot2: "allow" }, { patience: 60_000 });
    sessions.e!.parentID = "s";
    for (const id of ["k", "e"]) {
      sessions[id]!.time = { busy: 5 };
      guard.began(id, 5);
      await guard.starters(id);
    }
    sessions.s!.agent = "bot2";
    sessions.k!.time = { busy: 5, idle: 6 };
    await guard.sync();
    for (let i = 0; i < 5_100; i++) {
      sessions[`x${i}`] = { parentID: "s" };
      await guard.starters(`x${i}`);
    }
    expect((await decide("k")).effect).toBe("allow");
    expect((await decide("e")).effect).toBe("deny");
  });

  it.each(["session", "assert"] as const)("asks instead of hanging when the host does not answer (W234), %s", async (which) => {
    let release = () => {};
    const { asked, decide } = make(CHAIN, { bot: "ask" }, { [which]: new Promise<void>((resolve) => (release = resolve)) });
    const event = await decide("k");
    expect(event.effect).toBe("ask");
    release();
    await new Promise((resolve) => setTimeout(resolve, 10));
    // The late question does not reach the user either.
    expect(asked).toEqual([]);
  });

  it("asks when it is unknown for whom the subagent works", async () => {
    const { decide } = make({ k: { parentID: "kaputt" }, w: { parentID: "weg" }, a: { parentID: "b" }, b: { parentID: "a" } }, { bot: "allow" });
    for (const id of ["k", "w", "a", "kaputt", "fehlt"]) expect((await decide(id)).effect, id).toBe("ask");
    expect((await decide("k", "deny")).effect).toBe("deny");
  });

  it("does not take a foreign token for its own question", async () => {
    const { decide } = make(CHAIN, { bot: "allow" });
    const event = await decide("k", "allow", { metadata: { agentSidebarProbe: "geraten" } });
    expect(event.effect).toBe("allow");
  });

  it("answers parallel questions separately", async () => {
    const { decide } = make({ ...CHAIN, t: { agent: "bot2" }, l: { parentID: "t" } }, { bot: "ask", bot2: "deny" });
    const results = await Promise.all(["k", "l", "k", "l"].map((id) => decide(id)));
    expect(results.map((event) => event.effect)).toEqual(["ask", "deny", "ask", "deny"]);
  });
});
