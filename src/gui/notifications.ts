import { t } from "./i18n.js";
import type { AgentView, TeamView } from "../types.js";

export type PermissionTarget = { kind: "team"; team: TeamView } | { kind: "agent"; agent: AgentView } | null;

export type PermissionNotification = {
  title: string;
  message: string;
  session: { server: string; id: string };
  id: string;
};

export type PermissionNotificationInput = {
  event: { id?: string; data?: { id?: string; sessionID?: string; action?: string; resources?: unknown } };
  serverID: string;
  teams: () => TeamView[];
  agents: () => AgentView[];
  refresh: () => Promise<unknown>;
  getSessionTeamId?: (sessionID: string) => Promise<string | undefined> | string | undefined;
  notify: (notification: PermissionNotification) => void;
};

/**
 * Resolves a permission request to a team or agent and emits exactly one notification. A delegation
 * session may be registered after the last poll, so a stale list triggers one refresh and re-check,
 * followed by the session-metadata fallback (H14).
 */
export async function handlePermissionAsked(input: PermissionNotificationInput): Promise<PermissionNotification | null> {
  const sessionID = String(input.event?.data?.sessionID ?? "");
  if (!sessionID) return null;
  // W56: the real permission.asked payload carries the request ID in event.data.id.
  const requestID = String(input.event?.data?.id ?? input.event?.id ?? sessionID);
  const action = String(input.event?.data?.action ?? t("Action"));
  const resources = Array.isArray(input.event?.data?.resources)
    ? input.event.data.resources.slice(0, 3).join(", ")
    : "";

  const teamForSession = () =>
    input.teams().find(
      (team) =>
        team.sessionID === sessionID ||
        (team.delegationSessions ?? []).some((item) => item.sessionID === sessionID),
    );
  const agentForSession = () => input.agents().find((agent) => agent.sessionID === sessionID);

  let team = teamForSession();
  let agent = agentForSession();
  if (!team && !agent) {
    await input.refresh().catch(() => undefined);
    team = teamForSession();
    agent = agentForSession();
  }
  if (!team && input.getSessionTeamId) {
    try {
      const teamId = await input.getSessionTeamId(sessionID);
      if (teamId) team = input.teams().find((item) => item.id === teamId);
    } catch {
      // metadata unavailable
    }
  }

  let notification: PermissionNotification | null = null;
  if (team) {
    notification = {
      title: t("{{emoji}} Team “{{name}}” needs you", { emoji: team.emoji, name: team.name }),
      message: `${action}${resources ? `: ${resources}` : ""}`,
      session: { server: input.serverID, id: sessionID },
      id: `as-team-perm-${requestID}`,
    };
  } else if (agent) {
    notification = {
      title: t("{{emoji}} {{name}} needs you", { emoji: agent.emoji, name: agent.name }),
      message: `${action}${resources ? `: ${resources}` : ""}`,
      session: { server: input.serverID, id: sessionID },
      id: `as-perm-${requestID}`,
    };
  }
  if (notification) input.notify(notification);
  return notification;
}
