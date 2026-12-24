import { describe, expect, it } from "vitest";
import { refreshAgents } from "../src/gui/state.js";
import type { AgentView, ListResult, TeamView } from "../src/types.js";

function agent(id: string, name: string, previousSessions: string[] = []): AgentView {
  return {
    id,
    name,
    emoji: "🤖",
    avatar: null,
    color: "#7aa2ff",
    description: "",
    task: "Aufgabe",
    runPrompt: "Los",
    model: null,
    directory: null,
    preset: "balanced",
    customPermissions: { read: "allow", edit: "ask", shell: "ask", web: "allow", subagent: "ask", skill: "allow" },
    skills: [],
    customSkills: [],
    memory: "",
    routine: null,
    routines: [],
    templateId: "blank",
    created: 1,
    updated: 1,
    sessionID: `ses-current-${id}`,
    sessionDirectory: null,
    previousSessions,
  };
}

function team(id: string): TeamView {
  return {
    id,
    name: "Team",
    emoji: "👥",
    color: "#a78bfa",
    description: "",
    goal: "",
    memberIDs: ["a"],
    leadID: "a",
    directory: null,
    created: 1,
    updated: 1,
    sessionID: null,
    sessionDirectory: null,
    memberSessions: {},
    delegationSessions: [],
    routines: [],
  };
}

function server(agents: AgentView[], teams: TeamView[] = []) {
  const result: ListResult = {
    agents,
    teams,
    meta: { skills: [], models: [], defaultDirectory: "/tmp" },
  };
  return { list: async () => result };
}

describe("poll reconciliation", () => {
  it("keeps object identity for unchanged agents and teams to avoid remounting cards", async () => {
    const first = await refreshAgents(server([agent("a", "Alpha")], [team("t1")]));
    const second = await refreshAgents(server([agent("a", "Alpha")], [team("t1")]));
    expect(second.agents[0]).toBe(first.agents[0]);
    expect(second.teams[0]).toBe(first.teams[0]);
  });

  it("replaces only changed agents, e.g. after a new chat adds a previous session", async () => {
    const first = await refreshAgents(server([agent("a", "Alpha"), agent("b", "Beta")]));
    const second = await refreshAgents(
      server([agent("a", "Alpha", ["ses-old"]), agent("b", "Beta")]),
    );
    expect(second.agents[0]).not.toBe(first.agents[0]);
    expect(second.agents[0].previousSessions).toEqual(["ses-old"]);
    expect(second.agents[1]).toBe(first.agents[1]);
  });

  it("handles empty or malformed list payloads without throwing", async () => {
    const result = await refreshAgents({ list: async () => ({}) } as never);
    expect(result.agents).toEqual([]);
    expect(result.teams).toEqual([]);
    expect(result.meta).toEqual({ skills: [], models: [], defaultDirectory: "" });
  });
});
