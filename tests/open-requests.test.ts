import { afterEach, describe, expect, it } from "vitest";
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
const ask = (id: string, sessionID: string, extra: Record<string, unknown> = {}) =>
  harness!.openAtHost.permissions.push({ id, sessionID, action: "shell", resources: ["ls"], save: ["ls *"], ...extra });
const list = async () => (await harness!.rpc("listRequests")) as { requests: OpenRequest[]; incomplete: boolean };
const reply = (id: string, sessionID: string, decision = "once") => harness!.rpc("replyPermission", { id, sessionID, decision, locale: "de" });
const child = (id: string, parentID: string) => harness!.sessions.set(id, { ...harness!.sessions.get("ses-fremd")!, id, parentID } as any);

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

  it("adds the whole command and the changes, and marks shortened ones", async () => {
    await start();
    harness!.sessions.get("ses-eins")!.messages = [{ id: "msg-1", type: "assistant", content: [{ type: "tool", id: "call-1", state: { input: { command: "ls | wc" } } }] }] as any;
    ask("per-1", "ses-eins", { resources: ["ls", "wc"], source: { type: "tool", messageID: "msg-1", id: "call-1" } });
    ask("per-2", "ses-eins", { source: { type: "tool", messageID: "msg-fehlt", id: "call-1" } });
    ask("per-3", "ses-eins", { action: "edit", metadata: { files: [{ file: "a", patch: "+a" }, { file: "b", patch: "x".repeat(20_001) }] } });
    const [first, second, third] = (await list()).requests as any[];
    expect(first.command).toBe("ls | wc");
    expect(second.command).toBeUndefined();
    expect(third.files.map((item: any) => [item.file, item.patch.length, item.shortened])).toEqual([["a", 2, false], ["b", 20_000, true]]);
  });
});
