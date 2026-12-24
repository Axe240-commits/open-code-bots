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
/** The kind of an error may be added to a run a little later; the notice waits this long for it. */
const KIND_DELAY = 10_000;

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
  /** `error` is what the run was counted as; null while its kind is awaited. */
  const knownRuns = new Map<string, { since: number; error: string | null; told: boolean }>();
  /** Per agent or team: the kinds of errors since its last success, with the time of the latest one. */
  const groups = new Map<string, { errors: Map<string, number>; success: number }>();
  const unseen = new Set<string>();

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
      const owners = new Map<string, OpenRequest[]>();
      for (const request of open) owners.set(groupKey(request), [...(owners.get(groupKey(request)) ?? []), request]);
      for (const [key, requests] of owners) {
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
    /** The same error of an agent or team is announced once, until a run succeeds. */
    runs(runs: RunInfo[]): void {
      const listed = new Set(runs.map((run) => run.id));
      // An unreadable history is empty; its runs come back later and are not new then.
      if (runs.length > 0) for (const id of knownRuns.keys()) if (!listed.has(id)) knownRuns.delete(id);
      for (const id of unseen) if (!listed.has(id)) unseen.delete(id);
      const finished = runs.filter((run) => run.outcome === "succeeded" || run.outcome === "failed").sort((a, b) => finishedAt(a) - finishedAt(b));
      for (const run of finished) {
        const old = finishedAt(run) < startedAt;
        let known = knownRuns.get(run.id);
        const first = !known;
        if (!known) knownRuns.set(run.id, (known = { since: now(), error: null, told: old }));
        if (first && run.outcome === "failed" && !old) unseen.add(run.id);
        // The lead deals with a failed subtask; if the team fails as well, that is a run of its own.
        if (run.kind === "member") continue;
        const group = groups.get(groupKey(run)) ?? { errors: new Map<string, number>(), success: -Infinity };
        groups.set(groupKey(run), group);
        if (run.outcome === "succeeded") {
          if (!first) continue;
          group.success = Math.max(group.success, finishedAt(run));
          for (const [error, at] of group.errors) if (at <= group.success) group.errors.delete(error);
          continue;
        }
        const error = run.error ?? "";
        if (known.error === error || (!error && !old && now() - known.since < KIND_DELAY)) continue;
        // Counted as unknown so far.
        if (known.error === "" && group.errors.get("") === finishedAt(run)) group.errors.delete("");
        known.error = error;
        const repeated = group.errors.has(error);
        if (finishedAt(run) > group.success) group.errors.set(error, Math.max(group.errors.get(error) ?? 0, finishedAt(run)));
        if (repeated || known.told) continue;
        known.told = true;
        const { emoji, name, team } = options.label(run);
        options.notify({
          id: `as-fail-${run.id}`,
          title: team ? t("{{emoji}} Team “{{name}}”: error", { emoji, name }) : t("{{emoji}} {{name}}: error", { emoji, name }),
          // Only what belongs to this run for certain; the chat shows the whole message.
          body: `${team ? t("The team run failed.") : t("The run failed.")}${error ? ` (${error})` : ""}`,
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
