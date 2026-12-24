import { beforeEach, describe, expect, it } from "vitest";
import { useI18n } from "../src/gui/i18n.js";
import { createNotices, type Notice } from "../src/gui/notifications.js";
import type { OpenRequest, RunInfo } from "../src/types.js";
import { hostI18n } from "./i18n.js";

let sent: Notice[];
let time: number;
let notices: ReturnType<typeof createNotices>;
beforeEach(() => {
  useI18n(hostI18n("de"));
  sent = [];
  time = 1_000_000;
  notices = createNotices({
    notify: (notice) => sent.push(notice),
    label: (owner) => (owner.teamId ? { emoji: "👥", name: "Team", team: true } : { emoji: "🤖", name: owner.name, team: false }),
    now: () => time,
  });
});
const ids = () => sent.map((notice) => notice.id);

const ask = (id: string, patch: Record<string, unknown> = {}) =>
  ({ type: "permission", id, kind: "agent", agentId: "bot-a", teamId: null, name: "A", sessionID: "ses-a", subagent: false, directory: "/tmp", action: "shell", resources: ["ls"], save: [], reviewable: true, token: "x", ...patch }) as OpenRequest;
const run = (id: string, outcome: RunInfo["outcome"], patch: Partial<RunInfo> = {}): RunInfo => ({
  id, kind: "agent", agentId: "bot-a", teamId: null, name: "A", sessionID: "ses-a", trigger: "routine", started: time, ended: time, outcome, usage: null,
  ...(outcome === "failed" ? { error: "provider.auth" } : {}),
  ...patch,
});

describe("notices about approvals", () => {
  it("does not announce what was already waiting at the start", () => {
    notices.requests([ask("p1")], true);
    notices.requests([ask("p1")], true);
    expect(sent).toEqual([]);
  });

  it("announces once per agent or team, also for subagents, and says what it is about", () => {
    notices.requests([], true);
    const open = [ask("p1", { subagent: true, sessionID: "ses-kind" }), ask("p2"), ask("p3", { kind: "member", agentId: "bot-b", teamId: "team-1" }), ask("p4", { kind: "team", teamId: "team-1" })];
    notices.requests(open, true);
    notices.requests(open, true);
    expect(sent).toEqual([
      { id: "as-request-p1", title: "🤖 A braucht dich", body: "Möchte einen Befehl ausführen: ls", sessionId: "ses-kind" },
      { id: "as-request-p3", title: "👥 Team „Team“ braucht dich", body: "Möchte einen Befehl ausführen: ls", sessionId: "ses-a" },
    ]);
  });

  it("stays quiet about more approvals while one is open or was just answered, but does not forget them", () => {
    notices.requests([], true);
    notices.requests([ask("p1")], true);
    time += 500_000;
    notices.requests([ask("p1"), ask("p2")], true);
    expect(ids()).toEqual(["as-request-p1"]);
    notices.requests([], true);
    notices.requests([ask("p3")], true);
    expect(ids()).toEqual(["as-request-p1", "as-request-p3"]);
    notices.requests([ask("p4")], true);
    time += 60_000;
    notices.requests([ask("p4")], true);
    expect(ids()).toHaveLength(2);
    time += 60_000;
    notices.requests([ask("p4")], true);
    expect(ids()).toEqual(["as-request-p1", "as-request-p3", "as-request-p4"]);
  });

  it("tells new approvals from earlier ones even if the first list is late or incomplete (W225)", () => {
    notices.asked("ses-a", "p1");
    notices.requests([ask("p0", { agentId: "bot-b" }), ask("p1")], false);
    expect(ids()).toEqual(["as-request-p1"]);
    // Only now readable, but without an event: it was there before.
    notices.requests([ask("p0", { agentId: "bot-b" }), ask("p1"), ask("alt", { agentId: "bot-c" })], true);
    expect(ids()).toEqual(["as-request-p1"]);
    notices.requests([ask("p0", { agentId: "bot-b" }), ask("p2", { agentId: "bot-b" })], true);
    expect(ids()).toEqual(["as-request-p1", "as-request-p2"]);
  });

  it("announces an approval whose event arrives after the first list (W225)", () => {
    notices.requests([ask("p1")], true);
    notices.asked("ses-a", "p1");
    notices.requests([ask("p1")], true);
    expect(ids()).toEqual(["as-request-p1"]);
  });

  it("does not repeat a notice when a chat could not be asked for a moment", () => {
    notices.requests([], true);
    notices.requests([ask("p1")], true);
    time += 500_000;
    notices.requests([], false);
    notices.requests([ask("p1")], true);
    expect(ids()).toEqual(["as-request-p1"]);
  });
});

describe("notices about errors", () => {
  const old = (id: string, patch: Partial<RunInfo> = {}) => run(id, "failed", { started: 1, ended: 2, ...patch });

  it("does not announce old errors, and new ones once with their message", () => {
    notices.runs([old("r1")]);
    expect(notices.unseen()).toBe(0);
    const failed = run("r2", "failed", { agentId: "bot-b", name: "B", sessionID: "ses-b" });
    time += 50;
    notices.failed("ses-b", "Anmeldung abgelaufen");
    notices.runs([failed, old("r1")]);
    notices.runs([failed, old("r1")]);
    expect(sent).toEqual([{ id: "as-fail-r2", title: "🤖 B: Fehler", body: "Anmeldung abgelaufen", sessionId: "ses-b", variant: "error" }]);
    expect(notices.unseen()).toBe(1);
    expect(notices.seen()).toBe(true);
    expect(notices.seen()).toBe(false);
  });

  it("announces an error from the time before the first list arrived (W225)", () => {
    time += 40_000;
    notices.runs([run("r1", "failed"), old("r0", { error: "anderer" })]);
    expect(ids()).toEqual(["as-fail-r1"]);
    expect(notices.unseen()).toBe(1);
  });

  it("announces each kind of error again only after a success (W223)", () => {
    let runs: RunInfo[] = [];
    const next = (id: string, outcome: RunInfo["outcome"], patch = {}) => {
      time += 1000;
      notices.runs((runs = [run(id, outcome, patch), ...runs]));
    };
    next("r1", "failed");
    next("r2", "failed");
    next("r3", "interrupted");
    next("r4", "failed", { error: "provider.rate-limit" });
    next("r5", "failed");
    expect(ids()).toEqual(["as-fail-r1", "as-fail-r4"]);
    next("r6", "succeeded");
    next("r7", "failed");
    expect(ids()).toEqual(["as-fail-r1", "as-fail-r4", "as-fail-r7"]);
    expect(notices.unseen()).toBe(5);
  });

  it("knows the error of a team even after its lead has changed (W223)", () => {
    const team = (id: string, agentId: string) => run(id, "failed", { kind: "team", teamId: "team-1", agentId });
    notices.runs([team("r1", "bot-a")]);
    notices.runs([team("r2", "bot-b"), team("r1", "bot-a")]);
    expect(ids()).toEqual(["as-fail-r1"]);
  });

  it("uses a message only if it clearly belongs to the run (W224)", () => {
    const bodies = () => sent.map((notice) => notice.body);
    const first = run("r1", "failed", { error: "a" });
    time += 10;
    notices.failed("ses-a", "erste");
    time += 1000;
    const second = run("r2", "failed", { error: "b" });
    time += 10;
    notices.failed("ses-a", "zweite");
    notices.runs([second, first]);
    // Two messages fit the first run, and the second message fits both runs.
    expect(bodies()).toEqual(["Der Lauf ist fehlgeschlagen.", "Der Lauf ist fehlgeschlagen."]);
    time += 60_000;
    notices.runs([run("r3", "failed", { error: "c" }), second, first]);
    expect(bodies()[2]).toBe("Der Lauf ist fehlgeschlagen.");
    time += 60_000;
    const last = run("r4", "failed", { error: "d" });
    time += 10;
    notices.failed("ses-a", "vierte");
    notices.runs([last, second, first]);
    expect(bodies()[3]).toBe("vierte");
  });

  it("leaves failed subtasks to the lead but counts them", () => {
    const member = run("r1", "failed", { kind: "member", teamId: "team-1", sessionID: "ses-m" });
    notices.runs([member]);
    expect(sent).toEqual([]);
    expect(notices.unseen()).toBe(1);
    notices.runs([run("r2", "failed", { kind: "team", teamId: "team-1", sessionID: "ses-m" }), member]);
    expect(sent).toMatchObject([{ id: "as-fail-r2", title: "👥 Team „Team“: Fehler", body: "Der Team-Lauf ist fehlgeschlagen." }]);
  });
});
