import { say } from "./server-i18n.js";
import type { ConnectedAccount, IntegrationsView, McpServerView } from "./types.js";

type Location = { location: { directory: string } };
type Host = {
  mcp: { list: (input: Location) => Promise<unknown> };
  integration: { list: (input: Location) => Promise<unknown> };
};

/** A folder that OpenCode has only just opened has no servers at first; in ms. */
const SECOND_LOOK = 1_000;

const STATUSES: readonly McpServerView["status"][] = ["connected", "pending", "disabled", "failed", "needs_auth"];

const errorMessage = (error: unknown): string => (error instanceof Error ? error.message : String((error as { message?: unknown } | null)?.message ?? error));

const text = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);

/** Addresses may carry a password or a token, which is no use for understanding an error. */
const withoutSecrets = (value: string | null) =>
  value?.replace(/\b([a-z][a-z\d+.-]*:\/\/)(?:[^\s/?#@]*@)?([^\s?#"'<>)]*)(?:[?#][^\s"'<>)]*)?/gi, "$1$2") ?? null;

async function items(answer: Promise<unknown>): Promise<any[]> {
  const raw = (await answer) as { data?: unknown } | unknown[] | null;
  const list = Array.isArray(raw) ? raw : raw?.data;
  if (!Array.isArray(list)) throw new Error(say("The response of the host is unusable."));
  return list.filter((item) => item && typeof item === "object");
}

/** Only names and states: credentials stay in OpenCode and are never asked for. */
function accountsOf(integration: any): ConnectedAccount[] {
  const connections: any[] = Array.isArray(integration.connections) ? integration.connections : [];
  return connections.map((item) => ({
    label: text(item?.type === "env" ? item.name : item?.label) ?? "",
    kind: item?.type === "env" ? "env" : item?.method === "key" || item?.method === "oauth" || item?.method === "external" ? item.method : null,
    problem: item?.status ? withoutSecrets(text(item.status.message)) ?? "" : null,
  }));
}

/** MCP servers and connected services as OpenCode sees them in a folder. One list may fail without hiding the other. */
export async function listIntegrations(host: Host, directory: string): Promise<IntegrationsView> {
  const input = { location: { directory } };
  // A call that throws right away must not hide the other list either.
  const [servers, integrations] = await Promise.allSettled([
    (async () => {
      const found = await items(host.mcp.list(input));
      if (found.length > 0) return found;
      await new Promise((resolve) => setTimeout(resolve, SECOND_LOOK));
      return items(host.mcp.list(input));
    })(),
    (async () => items(host.integration.list(input)))(),
  ]);
  const known = integrations.status === "fulfilled" ? integrations.value : [];
  const byID = new Map(known.map((item) => [item.id, item]));
  const shown = servers.status === "fulfilled" ? servers.value.filter((item) => text(item.name)) : [];
  // Accounts of an MCP server stand at the server itself.
  const taken = new Set(shown.map((item) => item.integrationID).filter(Boolean));
  const services = known.filter((item) => text(item.id) && !taken.has(item.id));
  return {
    servers: shown
      .map((item): McpServerView => ({
        name: item.name,
        title: text(item.title),
        status: STATUSES.includes(item.status?.status) ? item.status.status : "unknown",
        error: withoutSecrets(text(item.status?.error)),
        accounts: accountsOf(byID.get(item.integrationID) ?? {}),
      }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    serversError: servers.status === "rejected" ? withoutSecrets(errorMessage(servers.reason)) : null,
    services: services
      .map((item) => ({ id: item.id, name: text(item.name) ?? item.id, accounts: accountsOf(item), problem: item.experimental?.status ? withoutSecrets(text(item.experimental.status.message)) ?? "" : null }))
      .filter((item) => item.accounts.length > 0 || item.problem !== null)
      .sort((a, b) => a.name.localeCompare(b.name)),
    servicesError: integrations.status === "rejected" ? withoutSecrets(errorMessage(integrations.reason)) : null,
    available: services.filter((item) => accountsOf(item).length === 0 && item.metadata?.source !== "mcp").length,
  };
}
