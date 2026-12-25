import { t } from "./i18n.js";
import type { ConnectedAccount, IntegrationsView, McpServerView } from "../types.js";

export function serverStatus(status: McpServerView["status"]): { kind: string; label: string } {
  switch (status) {
    case "connected":
      return { kind: "done", label: t("Connected") };
    case "pending":
      return { kind: "working", label: t("Connecting …") };
    case "disabled":
      return { kind: "idle", label: t("Switched off") };
    case "failed":
      return { kind: "error", label: t("Error") };
    case "needs_auth":
      return { kind: "needs", label: t("Sign-in needed") };
    default:
      return { kind: "idle", label: t("Status unknown") };
  }
}

export function serviceStatus(service: { accounts: ConnectedAccount[]; problem: string | null }): { kind: string; label: string } {
  return service.problem !== null || service.accounts.some((item) => item.problem !== null)
    ? { kind: "needs", label: t("Sign-in needed") }
    : { kind: "done", label: t("Connected") };
}

export function accountText(account: ConnectedAccount): string {
  const kind =
    account.kind === "env"
      ? t("Environment variable")
      : account.kind === "key"
        ? t("API key")
        : account.kind === "oauth"
          ? t("Signed in")
          : account.kind === "external"
            ? t("External credentials")
            : t("Credentials");
  return account.label ? `${kind} · ${account.label}` : kind;
}

/** What does not work and needs the user; a server that is switched off is meant to be. */
export function integrationProblems(view: IntegrationsView): Array<{ key: string; name: string; status: { kind: string; label: string }; error: string | null }> {
  return [
    ...view.servers
      .filter((item) => item.status !== "disabled")
      .filter((item) => item.status === "failed" || item.status === "needs_auth" || item.accounts.some((account) => account.problem !== null))
      .map((item) => ({
        key: `mcp:${item.name}`,
        name: item.name,
        status: serverStatus(item.status === "failed" ? "failed" : "needs_auth"),
        error: item.error || item.accounts.find((account) => account.problem)?.problem || null,
      })),
    ...view.services
      .map((item) => ({ item, status: serviceStatus(item) }))
      .filter(({ status }) => status.kind === "needs")
      .map(({ item, status }) => ({ key: `service:${item.id}`, name: item.name, status, error: item.problem || item.accounts.find((account) => account.problem)?.problem || null })),
  ];
}
