import { t } from "./i18n.js";
import type { ConnectedAccount, McpServerView } from "../types.js";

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
