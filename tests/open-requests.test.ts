import { afterEach, describe, expect, it } from "vitest";
import { createOpenRequests } from "../src/open-requests.js";
import type { OpenRequest } from "../src/types.js";
import { createHarness, type Harness, type HarnessOptions } from "./harness.js";

let harness: Harness | null = null;
afterEach(async () => {
  await harness?.cleanup();
  harness = null;
});

const BOT = "bot-eins";
const HELPER = "bot-zwei";
const TEAM = "team-eins";
const chat = (id: string, agent: string, metadata: Record<string, unknown> = { agentSidebarAgentId: agent }) => ({ id, agent, title: id, location: { directory: "/tmp" }, metadata });

async function start(options: HarnessOptions = {}) {
  harness = await createHarness({
    agents: [
      { id: BOT, name: "Eins", directory: "/tmp", sessionID: "ses-eins", sessionDirectory: "/tmp", previousSessions: ["ses-alt"] },
      { id: HELPER, name: "Zwei", directory: "/tmp" },
    ],
    teams: [{ id: TEAM, name: "Team", memberIDs: [BOT, HELPER], leadID: BOT, sessionID: "ses-team", sessionDirectory: "/tmp" }],
    sessions: [chat("ses-eins", BOT), chat("ses-alt", BOT), chat("ses-team", BOT, { agentSidebarTeamId: TEAM }), chat("ses-fremd", "build")],
    ...options,
  });
  return harness;
}
/** Asks like the host does: the request points to the tool call in the chat. */
const ask = (id: string, sessionID: string, extra: Record<string, unknown> = {}, input: unknown = { command: "ls | wc" }, name = String(extra.action ?? "shell")) => {
  const session = harness!.sessions.get(sessionID)!;
  session.messages = [...session.messages, { id: `msg-${id}`, type: "assistant", content: [{ type: "tool", id: `call-${id}`, name, state: { input } }] }] as any;
  const request = { id, sessionID, action: "shell", resources: ["ls", "wc"], save: ["ls *"], source: { type: "tool", messageID: `msg-${id}`, id: `call-${id}` }, ...extra };
  harness!.openAtHost.permissions.push(request);
  return request as any;
};
const list = async () => (await harness!.rpc("listRequests")) as { requests: OpenRequest[]; incomplete: boolean };
const shown = async (id: string) => (await list()).requests.find((item) => item.id === id) as any;
/** Answers with what is shown right now, unless another token is given. */
const reply = async (id: string, sessionID: string, decision = "once", token?: string) =>
  harness!.rpc("replyPermission", { id, sessionID, decision, token: token ?? (await shown(id))?.token, locale: "de" });
const child = (id: string, parentID: string) => harness!.sessions.set(id, { ...harness!.sessions.get("ses-fremd")!, id, parentID, messages: [] } as any);

describe("open approvals and forms", () => {
  it("lists those of current and earlier chats, teams and subagents, but none of other chats", async () => {
    await start();
    child("ses-kind", "ses-eins");
    child("ses-enkel", "ses-kind");
    for (const id of ["eins", "alt", "team", "enkel", "fremd"]) ask(`per-${id}`, `ses-${id}`);
    harness!.openAtHost.forms.push({ id: "frm-1", sessionID: "ses-eins", title: "Frage" });
    const { requests, incomplete } = await list();
    expect(incomplete).toBe(false);
    expect(requests.map((item) => [item.id, item.kind, item.agentId, item.teamId, item.subagent]).sort()).toEqual([
      ["frm-1", "agent", BOT, null, false],
      ["per-alt", "agent", BOT, null, false],
      ["per-eins", "agent", BOT, null, false],
      ["per-enkel", "agent", BOT, null, true],
      ["per-team", "team", BOT, TEAM, false],
    ]);
  });

  it("finds and answers what was asked in another open folder, once and at the right place", async () => {
    await start();
    const other = await harness!.joinLocation("/tmp/anderer");
    ask("per-1", "ses-eins", { directory: "/tmp/anderer" });
    expect((await list()).requests.map((item) => item.id)).toEqual(["per-1"]);
    await reply("per-1", "ses-eins");
    expect(harness!.openAtHost.replies).toEqual([{ directory: "/tmp/anderer", sessionID: "ses-eins", requestID: "per-1", decision: "once" }]);
    await other.leave();
  });

  it("does not show or answer a chat that the host attributes to someone else", async () => {
    await start();
    ask("per-1", "ses-eins");
    ask("per-2", "ses-fremd");
    harness!.sessions.get("ses-eins")!.agent = "build";
    expect((await list()).requests).toEqual([]);
    await expect(reply("per-1", "ses-eins")).rejects.toThrow("Diese Freigabe ist nicht mehr offen.");
    await expect(reply("per-2", "ses-fremd")).rejects.toThrow("Diese Freigabe ist nicht mehr offen.");
    expect(harness!.openAtHost.replies).toEqual([]);
  });

  it("answers only open approvals with a valid answer, and permanently only with a rule", async () => {
    await start();
    ask("per-1", "ses-eins", { save: undefined });
    await expect(reply("per-1", "ses-eins", "ja")).rejects.toThrow("Ungültige Antwort");
    await expect(reply("per-1", "ses-eins", "always")).rejects.toThrow("nicht dauerhaft");
    await expect(reply("per-1", "ses-alt")).rejects.toThrow("nicht mehr offen");
    expect(harness!.openAtHost.replies).toEqual([]);
    await reply("per-1", "ses-eins", "reject");
    expect(harness!.openAtHost.replies).toMatchObject([{ requestID: "per-1", decision: "reject" }]);
  });

  it("says when it could not ask, and then answers nothing", async () => {
    await start();
    ask("per-1", "ses-eins");
    harness!.openAtHost.listFailure = new Error("Zeitüberschreitung");
    expect(await list()).toEqual({ requests: [], incomplete: true });
    await expect(reply("per-1", "ses-eins")).rejects.toThrow("konnte nicht geprüft werden");
    expect(harness!.openAtHost.replies).toEqual([]);
  });

  it("shows everything the tool was given, and the folder", async () => {
    await start();
    ask("per-1", "ses-eins", {}, { command: "ls | wc", workdir: "/etc", timeout: 5 });
    ask("per-2", "ses-eins", { action: "grep", resources: ["KEY"], metadata: { include: ".env", path: "/tmp/x" } }, { pattern: "KEY", include: ".env" });
    ask("per-3", "ses-eins", { action: "edit", resources: ["a"], metadata: { files: [{ file: "a", patch: "+a" }] } });
    ask("per-4", "ses-eins", { action: "external_directory", resources: ["/etc/*"] }, { path: "/tmp/link" }, "read");
    expect(await shown("per-1")).toMatchObject({ reviewable: true, directory: "/tmp", input: [{ name: "command", value: "ls | wc" }, { name: "workdir", value: "/etc" }, { name: "timeout", value: "5" }] });
    expect(await shown("per-2")).toMatchObject({ reviewable: true, input: [{ name: "pattern", value: "KEY" }, { name: "include", value: ".env" }], resources: ["KEY"], metadata: [{ name: "include", value: ".env" }, { name: "path", value: "/tmp/x" }] });
    expect(await shown("per-3")).toMatchObject({ reviewable: true, files: [{ file: "a", patch: "+a" }] });
    expect(await shown("per-4")).toMatchObject({ reviewable: true, resources: ["/etc/*"], input: [{ name: "path", value: "/tmp/link" }] });
  });

  it("lets only be rejected what cannot be shown in full (K173–K176)", async () => {
    await start();
    ask("ohne-aufruf", "ses-eins", { source: undefined });
    ask("falscher-aufruf", "ses-eins", { source: { type: "tool", messageID: "msg-falscher-aufruf", id: "call-anders" } });
    ask("ohne-befehl", "ses-eins", {}, { text: "ls" });
    ask("skript", "ses-eins", { action: "grep" }, { code: "tools.grep(x)" }, "execute");
    ask("ohne-patch", "ses-eins", { action: "edit", resources: ["a", "b"], metadata: { files: [{ file: "a", patch: "+a" }, { file: "b" }] } });
    ask("weitere-datei", "ses-eins", { action: "edit", resources: ["a", "b"], metadata: { files: [{ file: "a", patch: "+a" }] } });
    ask("leere-suche", "ses-eins", { action: "grep", resources: ["KEY"], metadata: { include: ".env" } }, {});
    ask("andere-suche", "ses-eins", { action: "grep", resources: ["KEY"], metadata: { include: ".env" } }, { pattern: "KEY", include: "*.ts" });
    ask("suche-ohne-angaben", "ses-eins", { action: "grep", resources: ["KEY"] }, { pattern: "KEY" });
    ask("ohne-ziel", "ses-eins", { action: "external_directory", resources: [] }, { path: "x" }, "read");
    ask("ohne-dateien", "ses-eins", { action: "edit" });
    ask("leeres-ziel", "ses-eins", { action: "external_directory", resources: [""] }, { path: "x" }, "read");
    ask("nur-leerzeichen", "ses-eins", { action: "external_directory", resources: ["/etc", "   "] }, { path: "x" }, "read");
    ask("leere-regel", "ses-eins", { save: [" "] });
    ask("umgekehrt", "ses-eins", {}, { command: "ls \u202egnp.exe" });
    ask("ohne-breite", "ses-eins", { resources: ["r\u200bm"] });
    ask("steuerzeichen", "ses-eins", {}, { command: "rm x\u001b[2K" });
    ask("zu-lang", "ses-eins", { action: "edit", resources: ["a"], metadata: { files: [{ file: "a", patch: "x".repeat(200_001) }] } });
    const { requests } = await list();
    expect(requests).toHaveLength(18);
    for (const request of requests as any[]) {
      expect(request.reviewable, request.id).toBe(false);
      for (const decision of ["once", "always"]) await expect(reply(request.id, "ses-eins", decision)).rejects.toThrow("nicht vollständig anzeigen");
    }
    expect(harness!.openAtHost.replies).toEqual([]);
    await reply("skript", "ses-eins", "reject");
    expect(harness!.openAtHost.replies).toMatchObject([{ requestID: "skript", decision: "reject" }]);
  });

  it("lets nothing be allowed that looks different from what it is (K176)", async () => {
    await start();
    const hidden = ["\u200d", "\u061c", "\u00ad", "\u200b", "\u202e", "\u2066", "\u2800", "\u3164", "\ufe0f", "\ufeff", "\u{e0041}", "\u2028", "\u0000", "\u001b", "\u0085", "\r"];
    for (const [index, char] of [...hidden, "\u00a0", "\u3000"].entries()) {
      ask(`ziel-${index}`, "ses-eins", { action: "external_directory", resources: [char] }, { path: "x" }, "read");
      ask(`befehl-${index}`, "ses-eins", {}, { command: `ls a${char}b` });
    }
    for (const [index, char] of hidden.entries()) ask(`datei-${index}`, "ses-eins", { action: "edit", resources: ["a"], metadata: { files: [{ file: "a", patch: `+a${char}b` }] } });
    const { requests } = await list();
    expect(requests).toHaveLength(18 * 2 + 16);
    expect(requests.filter((request: any) => request.reviewable).map((request) => request.id)).toEqual([]);
  });

  it("still allows changes with emoji, tabs and Windows line ends, and commands over several lines", async () => {
    await start();
    ask("per-1", "ses-eins", { action: "edit", resources: ["ä.txt"], metadata: { files: [{ file: "ä.txt", patch: "+\t❤️ 👩‍💻 👩🏽‍💻 🏳️‍🌈 日本　語\r\n+b\n" }] } });
    ask("per-2", "ses-eins", {}, { command: "ls \\\n\t| wc" });
    expect((await list()).requests.map((request: any) => request.reviewable)).toEqual([true, true]);
  });

  it("counts an answer only for the content that was shown (W218)", async () => {
    await start();
    const request = ask("per-1", "ses-eins");
    const { token } = await shown("per-1");
    request.save = ["*"];
    await expect(reply("per-1", "ses-eins", "always", token)).rejects.toThrow("hat sich geändert");
    request.save = ["ls *"];
    (harness!.sessions.get("ses-eins")!.messages.at(-1) as any).content[0].state.input = { command: "rm x" };
    await expect(reply("per-1", "ses-eins", "once", token)).rejects.toThrow("hat sich geändert");
    expect(harness!.openAtHost.replies).toEqual([]);
  });

  it("checks the owner again right before the answer (W220)", async () => {
    await start();
    child("ses-kind", "ses-eins");
    ask("per-1", "ses-kind");
    const { token } = await shown("per-1");
    harness!.setSessionContextHook(async () => void (harness!.sessions.get("ses-eins")!.agent = "build"));
    await expect(reply("per-1", "ses-kind", "once", token)).rejects.toThrow("nicht mehr offen");
    expect(harness!.openAtHost.replies).toEqual([]);
  });

  it("answers nothing that changes after the check or is open in two folders (W218)", async () => {
    await start();
    await harness!.joinLocation("/tmp/anderer");
    const request = ask("per-1", "ses-eins", { directory: "/tmp/anderer" });
    const { token } = await shown("per-1");
    let lists = 0;
    // Located, read and described, then read once more.
    harness!.openAtHost.beforeList = async () => {
      if (++lists === 3) request.save = ["*"];
    };
    await expect(reply("per-1", "ses-eins", "always", token)).rejects.toThrow("hat sich geändert");
    expect(lists).toBe(3);
    harness!.openAtHost.beforeList = null;
    harness!.openAtHost.permissions.push({ ...request, directory: undefined });
    await expect(reply("per-1", "ses-eins", "once")).rejects.toThrow("in mehreren Ordnern offen");
    expect(harness!.openAtHost.replies).toEqual([]);
  });

  it("answers identical 2.7 mirrors once at the confirmed session location", async () => {
    const h = await start();
    await h.joinLocation("/tmp/other");
    const request = ask("per-1", "ses-eins", { directory: "/tmp/other" });
    h.ctx.permission.list = async ({ sessionID }: any) => sessionID === request.sessionID ? [structuredClone(request)] : [];
    h.sessions.get("ses-eins")!.location.directory = "/tmp/other";
    expect((await list()).requests).toHaveLength(1);
    await reply("per-1", "ses-eins");
    expect(h.openAtHost.replies).toEqual([{ directory: "/tmp/other", sessionID: "ses-eins", requestID: "per-1", decision: "once" }]);
  });

  it("refuses mirrors without a unique location or with conflicting data, including at the last read", async () => {
    const h = await start();
    await h.joinLocation("/tmp/other");
    const request = ask("per-1", "ses-eins", { directory: "/tmp/other" });
    const copy = structuredClone(request);
    h.ctx.permission.list = async ({ sessionID }: any) => sessionID === request.sessionID ? [copy] : [];
    await expect(reply("per-1", "ses-eins")).rejects.toThrow("in mehreren Ordnern");
    h.sessions.get("ses-eins")!.location.directory = "/tmp/other";
    copy.save = ["*"];
    await expect(reply("per-1", "ses-eins")).rejects.toThrow("in mehreren Ordnern");
    copy.save = request.save;
    const { token } = await shown("per-1");
    let checks = 0;
    h.openAtHost.beforeList = async () => { if (++checks === 3) copy.save = ["*"]; };
    await expect(reply("per-1", "ses-eins", "once", token)).rejects.toThrow();
    expect(checks).toBe(3);
    expect(h.openAtHost.replies).toEqual([]);
  });

  it("says when the host does not confirm the answer (H134)", async () => {
    const item = { id: "per-1", sessionID: "ses-1", action: "edit", resources: ["a"], metadata: { files: [{ file: "a", patch: "+a" }] } };
    const all = async (items: any[] = []) => ({ items, complete: true });
    const requests = createOpenRequests({
      sessions: () => ["ses-1"],
      owner: () => ({ kind: "agent", agentId: "a", teamId: null, name: "A" }),
      session: async (id) => ({ id, directory: "/tmp", confirmed: true }),
      children: () => all(), forms: () => all(), permissions: () => all([item]),
      toolCall: async () => undefined,
      locate: async () => ({ read: async () => item, live: () => true, reply: () => new Promise(() => undefined) }),
      isMissing: () => false,
      patience: 20,
    });
    const [{ token }] = (await requests.list()).requests as any[];
    await expect(requests.reply({ sessionID: "ses-1", id: "per-1", decision: "once", token })).rejects.toThrow("nicht bestätigt");
  });

  it("does not answer through a folder that closes meanwhile (W221)", async () => {
    await start();
    const other = await harness!.joinLocation("/tmp/anderer");
    ask("per-1", "ses-eins", { directory: "/tmp/anderer" });
    const { token } = await shown("per-1");
    let lists = 0;
    // Located, read and described, then read once more right before the answer.
    harness!.openAtHost.beforeList = async (directory: string) => {
      if (directory === "/tmp/anderer" && ++lists === 3) await other.leave();
    };
    await expect(reply("per-1", "ses-eins", "once", token)).rejects.toThrow("nicht mehr offen");
    expect(lists).toBe(3);
    expect(harness!.openAtHost.replies).toEqual([]);
  });

  it("follows all pages of subagents and says when it stops too early (W222)", async () => {
    await start({ sessionListPageSize: 2 });
    for (let index = 0; index < 5; index++) child(`ses-kind-${index}`, "ses-eins");
    ask("per-1", "ses-kind-4");
    expect(await list()).toMatchObject({ requests: [{ id: "per-1", subagent: true }], incomplete: false });
    let parent = "ses-kind-0";
    for (let depth = 0; depth < 6; depth++) {
      child(`ses-tief-${depth}`, parent);
      parent = `ses-tief-${depth}`;
    }
    expect((await list()).incomplete).toBe(true);
  });

  it("keeps the answers of other folders when one cannot be asked (H133)", async () => {
    await start();
    await harness!.joinLocation("/tmp/anderer");
    ask("per-1", "ses-eins", { directory: "/tmp/anderer" });
    harness!.openAtHost.listFailure = new Error("Zeitüberschreitung");
    expect(await list()).toMatchObject({ requests: [{ id: "per-1" }], incomplete: true });
  });

  it("does not wait forever for the host (H134)", async () => {
    const never = () => new Promise<never>(() => undefined);
    const requests = createOpenRequests({
      sessions: () => ["ses-1"],
      owner: () => ({ kind: "agent", agentId: "a", teamId: null, name: "A" }),
      session: never, children: never, permissions: never, forms: never, toolCall: never, locate: never,
      isMissing: () => false,
      patience: 5,
    });
    expect(await requests.list()).toEqual({ requests: [], incomplete: true });
  });
});
