import { describe, expect, it } from "vitest";
import { handlePermissionAsked, type PermissionNotification } from "../src/gui/notifications.js";
import { useI18n } from "../src/gui/i18n.js";
import type { AgentView, TeamView } from "../src/types.js";
import { hostI18n } from "./i18n.js";

useI18n(hostI18n("de"));

function team(overrides: Partial<TeamView> = {}): TeamView {
  return {
    id: "team-alpha",
    name: "Alpha",
    emoji: "👥",
    color: "#a78bfa",
    description: "",
    goal: "",
    memberIDs: ["bot-lead"],
    leadID: "bot-lead",
    directory: null,
    created: 1,
    updated: 1,
    sessionID: "session-team",
    sessionDirectory: null,
    memberSessions: {},
    delegationSessions: [],
    ...overrides,
  } as TeamView;
}

function agent(overrides: Partial<AgentView> = {}): AgentView {
  return {
    id: "bot-lead",
    name: "Lead",
    emoji: "🤖",
    sessionID: "session-lead",
    ...overrides,
  } as AgentView;
}

describe("permission notifications (H14/W31)", () => {
  it("refreshes a stale team list once and notifies exactly once for the right delegation session", async () => {
    const delegation = team({
      delegationSessions: [{ sessionID: "session-delegation", memberId: "bot-member" }],
    });
    let currentTeams: TeamView[] = [team({ delegationSessions: [] })];
    let refreshCalls = 0;
    const notifications: PermissionNotification[] = [];

    const result = await handlePermissionAsked({
      event: {
        id: "evt-1",
        data: { sessionID: "session-delegation", action: "shell", resources: ["npm test"] },
      },
      serverID: "server-1",
      teams: () => currentTeams,
      agents: () => [agent()],
      refresh: async () => {
        refreshCalls += 1;
        currentTeams = [delegation];
        return {};
      },
      notify: (notification) => notifications.push(notification),
    });

    expect(refreshCalls).toBe(1);
    expect(notifications).toHaveLength(1);
    expect(notifications[0]).toEqual({
      title: "👥 Team „Alpha“ braucht dich",
      message: "shell: npm test",
      session: { server: "server-1", id: "session-delegation" },
      id: "as-team-perm-evt-1",
    });
    expect(result?.title).toContain("Alpha");
  });

  it("uses session metadata as fallback and still emits one notification", async () => {
    const notifications: PermissionNotification[] = [];
    let refreshCalls = 0;
    const result = await handlePermissionAsked({
      event: { id: "evt-2", data: { sessionID: "session-delegation", action: "read", resources: [] } },
      serverID: "server-1",
      teams: () => [team()],
      agents: () => [],
      refresh: async () => {
        refreshCalls += 1;
        return {};
      },
      getSessionTeamId: () => "team-alpha",
      notify: (notification) => notifications.push(notification),
    });

    expect(refreshCalls).toBe(1);
    expect(notifications).toHaveLength(1);
    expect(notifications[0].title).toContain("Alpha");
    expect(notifications[0].session.id).toBe("session-delegation");
    expect(result?.id).toBe("as-team-perm-evt-2");
  });

  it("does not notify for unknown sessions", async () => {
    const notifications: PermissionNotification[] = [];
    const result = await handlePermissionAsked({
      event: { id: "evt-3", data: { sessionID: "session-unknown", action: "read" } },
      serverID: "server-1",
      teams: () => [],
      agents: () => [],
      refresh: async () => ({}),
      notify: (notification) => notifications.push(notification),
    });
    expect(result).toBeNull();
    expect(notifications).toHaveLength(0);
  });
  it("uses the permission request id from event.data.id so requests of one session stay distinct (W56)", async () => {
    const notifications: PermissionNotification[] = [];
    for (const requestID of ["per-1", "per-2"]) {
      await handlePermissionAsked({
        event: {
          data: { id: requestID, sessionID: "session-lead", action: "write", resources: ["README.md"] },
        },
        serverID: "local",
        teams: () => [],
        agents: () => [agent()],
        refresh: async () => ({}),
        notify: (notification) => notifications.push(notification),
      });
    }
    expect(notifications.map((item) => item.id)).toEqual(["as-perm-per-1", "as-perm-per-2"]);
    expect(notifications[0].session).toEqual({ server: "local", id: "session-lead" });
    expect(new Set(notifications.map((item) => item.id)).size).toBe(2);
  });
});
