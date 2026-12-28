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
    time += 2_000;
    notices.requests(open, true);
    notices.requests(open, true);
    expect(sent).toEqual([
      { id: "as-request-p1", title: "🤖 A braucht dich", body: "Möchte einen Befehl ausführen: ls\nIn der Zentrale ganz oben unter „Braucht dich“.", sessionId: "ses-kind" },
      { id: "as-request-p3", title: "👥 Team „Team“ braucht dich", body: "Möchte einen Befehl ausführen: ls\nIn der Zentrale ganz oben unter „Braucht dich“.", sessionId: "ses-a" },
    ]);
  });

  it("stays quiet about more approvals while one is open or was just answered, but does not forget them", () => {
    notices.requests([], true);
    notices.requests([ask("p1")], true);
    time += 2_000;
    notices.requests([ask("p1")], true);
    time += 500_000;
    notices.requests([ask("p1"), ask("p2")], true);
    expect(ids()).toEqual(["as-request-p1"]);
    notices.requests([], true);
    notices.requests([ask("p3")], true);
    time += 2_000;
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
    time += 2_000;
    notices.requests([ask("p0", { agentId: "bot-b" }), ask("p1")], false);
    expect(ids()).toEqual(["as-request-p1"]);
    // Only now readable, but without an event: it was there before.
    notices.requests([ask("p0", { agentId: "bot-b" }), ask("p1"), ask("alt", { agentId: "bot-c" })], true);
    expect(ids()).toEqual(["as-request-p1"]);
    notices.requests([ask("p0", { agentId: "bot-b" }), ask("p2", { agentId: "bot-b" })], true);
    time += 2_000;
    notices.requests([ask("p0", { agentId: "bot-b" }), ask("p2", { agentId: "bot-b" })], true);
    expect(ids()).toEqual(["as-request-p1", "as-request-p2"]);
  });

  it("announces an approval whose event arrives after the first list (W225)", () => {
    notices.requests([ask("p1")], true);
    notices.asked("ses-a", "p1");
    time += 2_000;
    notices.requests([ask("p1")], true);
    expect(ids()).toEqual(["as-request-p1"]);
  });

  it("does not repeat a notice when a chat could not be asked for a moment", () => {
    notices.requests([], true);
    notices.requests([ask("p1")], true);
    time += 2_000;
    notices.requests([ask("p1")], true);
    time += 500_000;
    notices.requests([], false);
    notices.requests([ask("p1")], true);
    expect(ids()).toEqual(["as-request-p1"]);
  });

  it("does not announce an approval that disappears right away (auto-allowed)", () => {
    notices.requests([], true);
    notices.asked("ses-a", "fast");
    notices.requests([ask("fast")], true);
    expect(sent).toEqual([]);
    time += 50;
    notices.requests([], true);
    time += 2_000;
    notices.requests([], true);
    expect(sent).toEqual([]);
  });

  it("announces a second approval that keeps waiting after the first one was answered (K219)", () => {
    notices.requests([], true);
    notices.requests([ask("p1")], true);
    time += 2_000;
    notices.requests([ask("p1")], true);
    expect(ids()).toEqual(["as-request-p1"]);
    // p2 arrives while p1 is still open: stays quiet as long as p1 is open.
    notices.requests([ask("p1"), ask("p2")], true);
    time += 500_000;
    notices.requests([ask("p1"), ask("p2")], true);
    expect(ids()).toEqual(["as-request-p1"]);
    // p1 is answered, p2 keeps waiting: now p2 is announced.
    notices.requests([ask("p2")], true);
    expect(ids()).toEqual(["as-request-p1", "as-request-p2"]);
  });
});

describe("notices about errors", () => {
  const old = (id: string, patch: Partial<RunInfo> = {}) => run(id, "failed", { started: 1, ended: 2, ...patch });

  it("does not announce old errors, and new ones once with their kind", () => {
    notices.runs([old("r1")]);
    expect(notices.unseen()).toBe(0);
    const failed = run("r2", "failed", { agentId: "bot-b", name: "B", sessionID: "ses-b" });
    notices.runs([failed, old("r1")]);
    notices.runs([failed, old("r1")]);
    expect(sent).toEqual([{ id: "as-fail-r2", title: "🤖 B: Fehler", body: "Der Lauf ist fehlgeschlagen. (provider.auth)", sessionId: "ses-b", variant: "error" }]);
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

  it("uses the kind of an error that is added later (W223)", () => {
    const failed = (id: string, error?: string) => run(id, "failed", { error });
    const first = failed("r1", "a");
    notices.runs([first]);
    time += 1000;
    const second = failed("r2");
    notices.runs([second, first]);
    expect(notices.unseen()).toBe(2);
    second.error = "a";
    time += 2000;
    notices.runs([second, first]);
    time += 60_000;
    notices.runs([second, first]);
    expect(ids()).toEqual(["as-fail-r1"]);
    expect(notices.unseen()).toBe(2);
  });

  it("announces an error without a kind after a moment, and does not mix up two of them (W223)", () => {
    const first = run("r1", "failed", { error: undefined });
    notices.runs([first]);
    expect(sent).toEqual([]);
    time += 10_000;
    notices.runs([first]);
    expect(sent).toMatchObject([{ id: "as-fail-r1", body: "Der Lauf ist fehlgeschlagen." }]);
    const second = run("r2", "failed", { error: undefined });
    notices.runs([second, first]);
    time += 10_000;
    notices.runs([second, first]);
    expect(ids()).toEqual(["as-fail-r1"]);
    first.error = "a";
    second.error = "b";
    notices.runs([second, first]);
    notices.runs([second, first]);
    expect(ids()).toEqual(["as-fail-r1", "as-fail-r2"]);
    const third = run("r3", "failed", { error: "a" });
    notices.runs([third, second, first]);
    expect(ids()).toHaveLength(2);
  });

  it("does not repeat an error whose kind is added only after a success (W223)", () => {
    const first = run("r1", "failed", { error: "a" });
    time += 1000;
    const second = run("r2", "failed", { error: undefined });
    notices.runs([second, first]);
    time += 1000;
    const succeeded = run("r3", "succeeded");
    notices.runs([succeeded, second, first]);
    second.error = "a";
    notices.runs([succeeded, second, first]);
    expect(ids()).toEqual(["as-fail-r1"]);
  });

  it("does not hold an error against a later success, and keeps quiet after an unreadable history", () => {
    const failed = run("r1", "failed", { error: undefined });
    time += 1000;
    const succeeded = run("r2", "succeeded");
    notices.runs([succeeded, failed]);
    failed.error = "a";
    notices.runs([succeeded, failed]);
    time += 1000;
    const again = run("r3", "failed", { error: "a" });
    notices.runs([again, succeeded, failed]);
    notices.runs([]);
    notices.runs([again, succeeded, failed]);
    expect(ids()).toEqual(["as-fail-r1", "as-fail-r3"]);
    // Not looked at yet, so they still count (W227).
    expect(notices.unseen()).toBe(2);
  });

  it("announces a run that was stopped at a limit once, but no other interruption", () => {
    const limited = (id: string, patch = {}) => run(id, "interrupted", { reason: "limit-dayRuns", ...patch });
    const first = limited("r1");
    const runs = [limited("r4", { kind: "member", teamId: "team-1" }), run("r3", "interrupted", { reason: "user" }), limited("r2"), first];
    notices.runs([first]);
    notices.runs(runs);
    expect(sent).toMatchObject([{ id: "as-fail-r1", body: "Gestoppt: Zahl der Läufe pro Tag erreicht" }]);
    expect(notices.unseen()).toBe(2);
  });

  it("leaves failed subtasks to the lead but counts them", () => {
    const member = run("r1", "failed", { kind: "member", teamId: "team-1", sessionID: "ses-m" });
    notices.runs([member]);
    expect(sent).toEqual([]);
    expect(notices.unseen()).toBe(1);
    notices.runs([run("r2", "failed", { kind: "team", teamId: "team-1", sessionID: "ses-m" }), member]);
    expect(sent).toMatchObject([{ id: "as-fail-r2", title: "👥 Team „Team“: Fehler", body: "Der Team-Lauf ist fehlgeschlagen. (provider.auth)" }]);
  });
});
