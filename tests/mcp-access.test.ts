import fs from "node:fs/promises";
import { afterEach, describe, expect, it } from "vitest";
import { isRefused, normalizeServers, sendingEffect, serverRules } from "../src/mcp-access.js";
import type { AgentView } from "../src/types.js";
import { createHarness, type Harness } from "./harness.js";

let h: Harness | null = null;
afterEach(async () => {
  await h?.cleanup();
  h = null;
});

/** Like OpenCode: the last matching rule counts. */
const decide = (rules: ReturnType<typeof serverRules>, action: string, resource = "*") => {
  const matches = (pattern: string, value: string) => new RegExp(`^${pattern.replace(/[.+^${}()|[\]\\?]/g, "\\$&").replace(/\*/g, ".*")}$`, "s").test(value);
  return rules.filter((rule) => matches(rule.action, action) && matches(rule.resource, resource)).at(-1)?.effect ?? null;
};

describe("rules", () => {
  it("leaves everything as it is without a choice", () => {
    for (const preset of ["readonly", "autonomous"] as const) expect(serverRules(preset, null, ["a"])).toEqual([]);
    expect(serverRules("balanced", [], [])).toEqual([]);
  });

  it("opens exactly the chosen servers where everything else is closed", () => {
    const rules = serverRules("balanced", ["pro be"], ["pro be", "andere"]);
    expect(["execute", "pro_be_ping", "andere_ping", "agent_sidebar_memory"].map((action) => decide(rules, action))).toEqual(["allow", "allow", "deny", null]);
    expect([decide(rules, "opencode_read_mcp_resource", "pro be:x"), decide(rules, "opencode_read_mcp_resource", "andere:x")]).toEqual(["allow", null]);
    expect(decide(serverRules("balanced", ["*"], []), "opencode_read_mcp_resource", "andere:x")).toBe(null);
  });

  it("closes the others where everything else is open, but never the own tools of the bot", () => {
    const rules = serverRules("autonomous", ["b"], ["agent", "b"]);
    expect(["agent_x", "b_x", "agent_sidebar_memory", "agent_sidebar_team_board", "agent_sidebar_ping"].map((action) => decide(rules, action))).toEqual(["deny", null, "allow", "allow", "deny"]);
    // Nothing becomes allowed that was not before.
    expect(decide(serverRules("balanced", ["b"], ["agent"]), "agent_sidebar_team_board")).toBe("deny");
  });
});

describe("last word", () => {
  it.each<[string, string[], string[], string[] | null, boolean]>([
    ["wetter_heute", ["*"], ["wetter"], ["wetter", "neu"], false],
    ["neu_ping", ["*"], ["wetter"], ["wetter", "neu"], true],
    ["neu_ping", ["*"], [], ["neu"], true],
    ["generate_image", ["*"], [], ["neu"], false],
    ["shell", ["ls"], [], null, false],
    // OpenCode does not say which servers there are.
    ["neu_ping", ["*"], ["wetter"], null, true],
    ["wetter_extra_ping", ["*"], ["wetter"], null, true],
    ["opencode_list_mcp_resources", [], ["wetter"], null, true],
    ["browser_open", ["*"], ["wetter"], null, false],
    ["external_directory", ["/x"], [], null, false],
    ["agent_sidebar_memory", ["*"], [], ["agent"], false],
    ["agent_sidebar_ping", ["*"], [], ["agent"], true],
    ["agent_sidebar_ping", ["*"], [], ["agent_sidebar"], true],
    ["opencode_list_mcp_resources", [], ["wetter"], ["wetter", "neu"], true],
    ["opencode_list_mcp_resources", [], ["wetter"], ["wetter"], false],
    ["browser_open", ["*"], [], ["browser"], true],
    // Not to be told apart by the name of the tool.
    ["a_b_ping", ["*"], ["a b"], ["a b", "a_b"], true],
    ["a_b_ping", ["*"], ["a_b"], ["a", "a_b"], true],
    ["opencode_read_mcp_resource", ["wetter:x"], ["wetter"], ["wetter", "neu"], false],
    ["opencode_read_mcp_resource", ["neu:x"], ["wetter"], ["wetter", "neu"], true],
    ["opencode_list_mcp_resources", ["neu", "wetter"], ["wetter"], ["wetter", "neu"], true],
    ["opencode_list_mcp_resources", ["wetter"], ["wetter"], ["wetter", "neu"], false],
    ["opencode_read_mcp_resource", ["fremd:x"], ["wetter"], null, true],
  ])("%s %j, chosen %j of %j: refused %s", (action, resources, chosen, listed, expected) => {
    expect(isRefused(action, resources, chosen, listed)).toBe(expected);
  });

  it("falls back on the servers known from earlier when OpenCode does not say (K211)", () => {
    expect(isRefused("wetter_extra_ping", ["*"], ["wetter"], null, ["wetter_extra"])).toBe(true);
    expect(isRefused("browser_ping", ["*"], ["wetter"], null, ["browser"])).toBe(true);
    expect(isRefused("wetter_heute", ["*"], ["wetter"], null, ["wetter"])).toBe(false);
    // Seen empty is as good as never seen (W270).
    expect(isRefused("wetter_extra_ping", ["*"], ["wetter"], null, [])).toBe(true);
    // A server that has gone since does not count when OpenCode does say.
    expect(isRefused("wetter_extra_ping", ["*"], ["wetter"], ["wetter"], ["wetter_extra"])).toBe(false);
  });

  it("does not let a bot send data that may only read the web", () => {
    expect([sendingEffect("readonly", ["a"], "POST"), sendingEffect("balanced", ["a"], "PUT"), sendingEffect("balanced", ["a"], "get"), sendingEffect("readonly", ["a"], undefined), sendingEffect("autonomous", ["a"], "POST"), sendingEffect("readonly", null, "POST")]).toEqual(["deny", "ask", null, null, null, null]);
  });

  it("reads a broken choice as none allowed", () => {
    expect([normalizeServers(undefined), normalizeServers(null), normalizeServers("alle"), normalizeServers(["b", "a", "b", 5, " "])]).toEqual([null, null, [], ["a", "b"]]);
  });
});

describe("a bot with a choice", () => {
  const input = (extra: object = {}) => ({ name: "Bot", emoji: "🤖", color: "#7aa2ff", description: "", task: "", runPrompt: "Los", model: null, directory: null, preset: "autonomous", skills: [], customSkills: [], memory: "", routine: null, ...extra });
  const save = async (extra: object = {}, id?: string) => (await h!.rpc("save", { input: input(extra), ...(id ? { id } : {}) })) as AgentView;
  const evaluate = async (agent: string, action: string, extra: object = {}) => {
    const event = { sessionID: "", agent, action, resources: ["*"], effect: "allow", ...extra } as any;
    event.effect = await h!.permission(event);
    return event;
  };

  it("cannot use a server that was added later, and no longer sees it afterwards", async () => {
    h = await createHarness();
    let servers = ["wetter"];
    h.ctx.mcp = { list: async () => ({ data: servers.map((name) => ({ name, status: { status: "connected" } })) }) };
    const { id } = await save({ mcpServers: ["wetter"] });
    const free = await save({ name: "Frei" });
    expect((await evaluate(id, "wetter_heute")).effect).toBe("allow");
    servers = ["wetter", "neu"];
    expect(await evaluate(id, "neu_ping")).toMatchObject({ effect: "deny", message: expect.stringContaining("MCP") });
    expect((await evaluate(free.id, "neu_ping")).effect).toBe("allow");
    const rules = (agent: string) => (h!.transformedAgents.get(agent).permissions as Array<{ action: string }>).map((rule) => rule.action);
    expect(rules(id)).toContain("neu_*");
    expect(rules(free.id)).not.toContain("neu_*");
    h.ctx.mcp.list = async () => {
      throw new Error("weg");
    };
    expect([(await evaluate(id, "wetter_heute")).effect, (await evaluate(id, "ganz_neu")).effect, (await evaluate(id, "shell")).effect]).toEqual(["allow", "deny", "allow"]);
  });

  it("asks for the servers of the folder the chat is in (K210)", async () => {
    h = await createHarness();
    h.ctx.mcp = { list: async ({ location }: any) => ({ data: location.directory === "/woanders" ? [{ name: "neu", status: {} }] : [] }) };
    const { id } = await save({ mcpServers: ["wetter"] });
    const other = await h.joinLocation("/woanders");
    const event = { sessionID: "", agent: id, action: "neu_ping", resources: ["*"], effect: "allow" };
    expect(await other.permission(event)).toBe("deny");
    expect(await h.permission(event)).toBe("allow");
  });

  it("keeps the servers of two folders apart, also those of a bot saved from another one (W267, W268)", async () => {
    h = await createHarness();
    const work = h.ctx.location.directory;
    const own = `${h.root}/eigen`;
    await fs.mkdir(own);
    const asked: string[] = [];
    h.ctx.mcp = { list: async ({ location }: any) => (asked.push(location.directory), { data: [{ name: location.directory === own ? "github" : "github_enterprise", status: {} }] }) };
    const { id } = await save({ mcpServers: ["github_enterprise"], directory: own });
    await expect.poll(() => asked.includes(own) && asked.includes(work)).toBe(true);
    const other = await h.joinLocation(own);
    const denied = (agents: Map<string, any>) => agents.get(id).permissions.some((rule: any) => rule.action === "github_*");
    await expect.poll(() => denied(other.agents as any)).toBe(true);
    expect(denied(h.transformedAgents)).toBe(false);
  });

  it("asks again after a failure, and forgets a server that has gone (W269, W271)", async () => {
    h = await createHarness();
    let answer: () => string[] = () => {
      throw new Error("noch nicht");
    };
    h.ctx.mcp = { list: async () => ({ data: answer().map((name) => ({ name, status: {} })) }) };
    const { id } = await save({ mcpServers: ["a_b"] });
    answer = () => ["a", "a_b"];
    const isHidden = () => (h!.transformedAgents.get(id).permissions as Array<{ action: string }>).some((rule) => rule.action === "a_*");
    await expect.poll(isHidden, { timeout: 4_000 }).toBe(true);
    answer = () => ["a_b"];
    expect((await evaluate(id, "a_b_ping")).effect).toBe("allow");
    expect(isHidden()).toBe(false);
  });

  it("hides the other servers before the first call (W264)", async () => {
    h = await createHarness();
    h.ctx.mcp = { list: async () => ({ data: [{ name: "neu", status: {} }] }) };
    const { id } = await save({ mcpServers: [] });
    await expect.poll(() => (h!.transformedAgents.get(id).permissions as Array<{ action: string }>).some((rule) => rule.action === "neu_*")).toBe(true);
  });

  it("keeps the choice when an older interface saves without it, and in copies and exports", async () => {
    h = await createHarness();
    const { id, mcpServers } = await save({ mcpServers: ["b", "a"] });
    expect(mcpServers).toEqual(["a", "b"]);
    expect((await save({ description: "neu" }, id)).mcpServers).toEqual(["a", "b"]);
    expect(((await h.rpc("duplicate", { id })) as AgentView).mcpServers).toEqual(["a", "b"]);
    const { data } = (await h.rpc("exportAgent", { id })) as { data: string };
    expect(((await h.rpc("importAgent", { data })) as AgentView).mcpServers).toEqual(["a", "b"]);
    expect((await save({ mcpServers: null }, id)).mcpServers).toBeNull();
  });
});
