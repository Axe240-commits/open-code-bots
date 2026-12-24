import { describe, expect, it } from "vitest";
import { createSubagentGuard, type Evaluation } from "../src/subagent-permissions.js";
import type { Effect } from "../src/types.js";

type Sessions = Record<string, { parentID?: string; agent?: string }>;

/** Behaves like the host as measured: a denying rule ends the call before the hook, everything else passes it. */
function make(sessions: Sessions, rules: Record<string, Effect>) {
  const asked: string[] = [];
  const questions: any[] = [];
  const evaluate = async (event: Evaluation) => {
    if (guard.answer(event)) return;
    if (!event.agent?.startsWith("bot")) await guard.restrict(event);
  };
  const guard = createSubagentGuard({
    isBot: (agent) => agent.startsWith("bot") && agent in rules,
    name: (agent) => agent.toUpperCase(),
    session: async (id) => {
      if (id === "kaputt") throw new Error("offline");
      return sessions[id];
    },
    assert: async (input: any) => {
      questions.push(input);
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

  it("asks when it is unknown for whom the subagent works", async () => {
    const { decide } = make({ k: { parentID: "kaputt" }, w: { parentID: "weg" }, a: { parentID: "b" }, b: { parentID: "a" } }, { bot: "allow" });
    for (const id of ["k", "w", "a", "kaputt"]) expect((await decide(id)).effect, id).toBe("ask");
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
