import { requestTitle } from "./requests.js";
import { t } from "./i18n.js";
import type { OpenRequest, RunInfo, RunOwner } from "../types.js";

export type Notice = { id: string; title: string; body: string; sessionId: string; variant?: "error" };
type Label = { emoji: string; name: string; team: boolean };

/** After a notice about an agent or team, further approvals wait this long before the next one. */
const QUIET = 120_000;

const requestKey = (request: OpenRequest) => `${request.sessionID}:${request.id}`;
/** A team and its members count as one: they work on the same thing. */
const groupKey = (owner: RunOwner) => (owner.teamId ? `team:${owner.teamId}` : `agent:${owner.agentId}`);
const finishedAt = (run: RunInfo) => run.ended ?? run.started;
/** An error event reaches the window this soon after the end of the run (same computer, same clock). */
const MESSAGE_DELAY = 5_000;
/** The history is asked again within this time, after that a message is of no use. */
const MESSAGE_AGE = 120_000;

/**
 * Decides what is worth a notice. It works on the lists of the control center, so it covers subagents and earlier
 * chats and makes up for missed events. What was already there at the start is not announced.
 */
export function createNotices(options: { notify: (notice: Notice) => void; label: (owner: RunOwner) => Label; now?: () => number }) {
  const now = options.now ?? Date.now;
  const startedAt = now();
  const toldRequests = new Set<string>();
  /** Waiting since before the start, as far as known. Ends with the first complete list. */
  const earlier = new Set<string>();
  const asked = new Set<string>();
  let started = false;
  const toldAt = new Map<string, number>();
  const knownRuns = new Set<string>();
  /** Errors since the last success of an agent or team, with the time of the latest one. */
  const errors = new Map<string, Map<string, number>>();
  const unseen = new Set<string>();
  /** The history only keeps the kind of an error; its message comes with the event. */
  let messages: Array<{ sessionID: string; message: string; at: number }> = [];

  const messagesFor = (run: RunInfo) =>
    messages.filter((item) => item.sessionID === run.sessionID && run.ended !== null && item.at >= run.ended && item.at <= run.ended + MESSAGE_DELAY);
  /** Null unless exactly one message and one run belong together. */
  function messageOf(run: RunInfo, runs: RunInfo[]): string | null {
    const found = messagesFor(run);
    if (found.length !== 1) return null;
    return runs.some((other) => other.id !== run.id && other.outcome === "failed" && messagesFor(other).includes(found[0]!)) ? null : found[0]!.message;
  }

  return {
    /** A request that came up just now, so it is new even if the first list already has it. */
    asked(sessionID: string, id: string): void {
      asked.add(`${sessionID}:${id}`);
      earlier.delete(`${sessionID}:${id}`);
    },
    /** One notice per agent or team, not per approval; nothing more while that one is still open. */
    requests(open: OpenRequest[], complete: boolean): void {
      const current = new Set(open.map(requestKey));
      if (!started) for (const key of current) if (!asked.has(key)) earlier.add(key);
      if (complete) {
        started = true;
        for (const keys of [toldRequests, earlier, asked]) for (const key of keys) if (!current.has(key)) keys.delete(key);
      }
      const told = toldRequests;
      const groups = new Map<string, OpenRequest[]>();
      for (const request of open) groups.set(groupKey(request), [...(groups.get(groupKey(request)) ?? []), request]);
      for (const [key, requests] of groups) {
        const first = requests.find((request) => !told.has(requestKey(request)) && !earlier.has(requestKey(request)));
        if (!first) continue;
        const reminded = requests.some((request) => told.has(requestKey(request)));
        // Kept as new, so that the notice follows if it is still open later.
        if (!reminded && now() - (toldAt.get(key) ?? -Infinity) < QUIET) continue;
        for (const request of requests) told.add(requestKey(request));
        if (reminded) continue;
        toldAt.set(key, now());
        const { emoji, name, team } = options.label(first);
        const targets = first.type === "permission" ? first.resources.slice(0, 3).join(", ") : "";
        options.notify({
          id: `as-request-${first.id}`,
          title: team ? t("{{emoji}} Team “{{name}}” needs you", { emoji, name }) : t("{{emoji}} {{name}} needs you", { emoji, name }),
          body: `${requestTitle(first)}${targets ? `: ${targets}` : ""}`,
          sessionId: first.sessionID,
        });
      }
    },
    failed(sessionID: string, message: string): void {
      messages = [...messages.filter((item) => item.at > now() - MESSAGE_AGE), { sessionID, message, at: now() }].slice(-100);
    },
    /** The same error of an agent or team is announced once, until a run succeeds. */
    runs(runs: RunInfo[]): void {
      const listed = new Set(runs.map((run) => run.id));
      for (const id of unseen) if (!listed.has(id)) unseen.delete(id);
      const fresh = runs
        .filter((run) => (run.outcome === "succeeded" || run.outcome === "failed") && !knownRuns.has(run.id))
        .sort((a, b) => finishedAt(a) - finishedAt(b));
      for (const run of fresh) {
        knownRuns.add(run.id);
        const old = finishedAt(run) < startedAt;
        if (run.outcome === "failed" && !old) unseen.add(run.id);
        // The lead deals with a failed subtask; if the team fails as well, that is a run of its own.
        if (run.kind === "member") continue;
        const known = errors.get(groupKey(run)) ?? new Map<string, number>();
        errors.set(groupKey(run), known);
        if (run.outcome === "succeeded") {
          for (const [error, at] of known) if (at <= finishedAt(run)) known.delete(error);
          continue;
        }
        const error = run.error ?? "";
        const repeated = known.has(error);
        known.set(error, finishedAt(run));
        if (repeated || old) continue;
        const { emoji, name, team } = options.label(run);
        options.notify({
          id: `as-fail-${run.id}`,
          title: team ? t("{{emoji}} Team “{{name}}”: error", { emoji, name }) : t("{{emoji}} {{name}}: error", { emoji, name }),
          body: messageOf(run, runs) || (team ? t("The team run failed.") : t("The run failed.")),
          sessionId: run.sessionID,
          variant: "error",
        });
      }
    },
    /** Failed runs since the control center was last looked at. */
    unseen: () => unseen.size,
    seen(): boolean {
      const changed = unseen.size > 0;
      unseen.clear();
      return changed;
    },
  };
}
