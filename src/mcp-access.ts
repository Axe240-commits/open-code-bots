import type { Effect, PresetId, Rule } from "./types.js";

/** Tools of OpenCode whose names look like the tool of a server. They count as such only if there is a server of that name. */
const OWN_TOOLS = /^(?:external_directory$|opencode_|automation_|browser_)/;
/** Tools of this plugin. */
const PLUGIN_TOOLS = [
  "agent_sidebar_memory",
  "agent_sidebar_team_board",
  "agent_sidebar_team_chat_post",
  "agent_sidebar_team_chat_read",
  "agent_sidebar_team_members",
  "agent_sidebar_team_delegate",
  "agent_sidebar_team_message",
];
const RESOURCE_TOOLS = /^opencode_(?:read|list)_mcp_resources?$/;

/** Presets that forbid everything they do not name. */
export const isClosedPreset = (preset: PresetId): boolean => preset !== "autonomous" && preset !== "custom";

/** How OpenCode names the tools of a server: `<server>_<tool>`. */
const prefix = (server: string) => `${server.replace(/[^\w-]/g, "_")}_`;

export function normalizeServers(value: unknown): string[] | null {
  if (value === undefined || value === null) return null;
  // Something unreadable must not open what was closed.
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((item): item is string => typeof item === "string" && !!item.trim() && item.length <= 200))].sort().slice(0, 200);
}

/**
 * Rules for the MCP servers a bot may use; `null` leaves it to its preset. They hide the tools of the servers that are
 * known by now. What really counts is `isRefused`: a rule cannot name a server that is added later.
 */
export function serverRules(preset: PresetId, chosen: string[] | null, known: Iterable<string>): Rule[] {
  if (!chosen) return [];
  const rules: Rule[] = [];
  if (isClosedPreset(preset) && chosen.length > 0) {
    // OpenCode offers the tools of most servers only inside of this one. Each of them is still checked on its own.
    rules.push({ action: "execute", resource: "*", effect: "allow" });
    for (const server of chosen) {
      rules.push({ action: `${prefix(server)}*`, resource: "*", effect: "allow" });
      if (/[*?]/.test(server)) continue;
      rules.push({ action: "opencode_read_mcp_resource", resource: `${server}:*`, effect: "allow" }, { action: "opencode_list_mcp_resources", resource: server, effect: "allow" });
    }
  }
  const others = [...known].filter((server) => !chosen.includes(server));
  for (const server of others) rules.push({ action: `${prefix(server)}*`, resource: "*", effect: "deny" });
  // A server may be called "agent". What the preset does not allow stays closed.
  for (const tool of isClosedPreset(preset) ? PLUGIN_TOOLS.slice(0, 1) : PLUGIN_TOOLS) {
    if (others.some((server) => tool.startsWith(prefix(server)))) rules.push({ action: tool, resource: "*", effect: "allow" });
  }
  return rules;
}

/** Whether a decision may be about an MCP server at all, so that the servers have to be looked up. */
export const mayBeServer = (action: string): boolean => RESOURCE_TOOLS.test(action) || (action.includes("_") && !PLUGIN_TOOLS.includes(action));

/**
 * Whether a bot with this choice must not do this. `listed` are the servers there are now, `null` if OpenCode does not
 * say; then those `known` from earlier count, and without them nothing is certain enough. If two servers cannot be told apart by the name of the tool, the bot needs both.
 */
export function isRefused(action: string, resources: readonly string[], chosen: string[], listed: string[] | null, known: string[] | null = null): boolean {
  if (!mayBeServer(action)) return false;
  if (!listed && !known?.length) return RESOURCE_TOOLS.test(action) || !OWN_TOOLS.test(action);
  const servers = [...new Set([...(listed ?? known ?? []), ...chosen])];
  if (RESOURCE_TOOLS.test(action)) {
    // Without a server it is about all of them.
    if (resources.length === 0) return servers.some((server) => !chosen.includes(server));
    return resources.some((resource) => {
      const named = servers.filter((server) => resource === server || resource.startsWith(`${server}:`));
      return named.length === 0 || named.some((server) => !chosen.includes(server));
    });
  }
  const named = servers.filter((server) => action.startsWith(prefix(server)));
  if (named.length === 0) return listed === null && !OWN_TOOLS.test(action);
  return named.some((server) => !chosen.includes(server));
}

/** `execute` also lets a bot send data with `fetch`, which the tool for web pages does not. */
export function sendingEffect(preset: PresetId, chosen: string[] | null, method: unknown): Effect | null {
  if (!chosen?.length || !isClosedPreset(preset) || typeof method !== "string" || /^(?:get|head)$/i.test(method)) return null;
  return preset === "readonly" || preset === "review" ? "deny" : "ask";
}
