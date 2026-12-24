import { t } from "./i18n.js";
import type { OpenRequest } from "../types.js";

/** What a request asks for, in words; the exact command, files or targets are shown below it. */
export function requestTitle(request: OpenRequest): string {
  if (request.type === "form") return request.title || t("Has a question");
  switch (request.action) {
    case "shell":
      return t("Wants to run a command");
    case "edit":
      return t("Wants to change files");
    case "read":
      return t("Wants to read a file");
    case "grep":
    case "glob":
      return t("Wants to search files");
    case "external_directory":
      return t("Wants to access files outside its folder");
    case "webfetch":
      return t("Wants to open a web page");
    case "websearch":
      return t("Wants to search the web");
    case "subagent":
      return t("Wants to start a subagent");
    default:
      return t("Wants permission for “{{action}}”", { action: request.action });
  }
}

/** Everything the approval is about, never shortened: the user decides on what is shown here. */
export function requestDetails(request: OpenRequest): Array<{ label: string; text: string }> {
  if (request.type === "form") return [];
  return [
    ...(request.files ?? []).map((item) => ({ label: item.file, text: item.patch })),
    ...(request.input ?? []).map((item) => ({ label: item.name, text: item.value })),
    // What OpenCode itself asks for is always shown: it is what the answer applies to.
    ...(request.resources.length > 0 ? [{ label: t("OpenCode asks for"), text: request.resources.join("\n") }] : []),
    ...(request.metadata ?? []).map((item) => ({ label: t("OpenCode adds: {{name}}", { name: item.name }), text: item.value })),
  ];
}
