import { requestTitle } from "./requests.js";
import { t } from "./i18n.js";
import { reasonLabel } from "./runs.js";
import type { OpenRequest, RunInfo, RunOwner } from "../types.js";

export type Notice = { id: string; title: string; body: string; sessionId: string; variant?: "error" };
type Label = { emoji: string; name: string; team: boolean };

/** After a notice about an agent or team, further approvals wait this long before the next one. */
const QUIET = 120_000;

const requestKey = (request: OpenRequest) => `${request.sessionID}:${request.id}`;
/** A team and its members count as one: they work on the same thing. */
const groupKey = (owner: RunOwner) => (owner.teamId ? `team:${owner.teamId}` : `agent:${owner.agentId}`);
/** What a run is announced for: its kind of error or the limit that has stopped it. */
const causeOf = (run: RunInfo) => (run.outcome === "interrupted" ? (run.reason ?? "") : (run.error ?? ""));
const isLimited = (run: RunInfo) => run.outcome === "interrupted" && !!run.reason?.startsWith("limit-");
const finishedAt = (run: RunInfo) => run.ended ?? run.started;
/** The kind of an error may be added to a run a little later; the notice waits this long for it. */
const KIND_DELAY = 10_000;
/** Auto-allowed permissions vanish within milliseconds; wait briefly so they do not trigger a ghost notice. */
const REQUEST_DELAY = 1_500;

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
  const seenRequests = new Map<string, number>();
  let started = false;
  const toldAt = new Map<string, number>();
  /** `settled` is the kind of error the run was decided with; null while that is open. */
  const knownRuns = new Map<string, { since: number; settled: string | null; told: boolean }>();
  const unseen = new Set<string>();

  return {
    /** A request that came up just now, so it is new even if the first list already has it. */
    asked(sessionID: string, id: string): void {
      const key = `${sessionID}:${id}`;
      asked.add(key);
      earlier.delete(key);
      if (!seenRequests.has(key)) seenRequests.set(key, now());
    },
    /** One notice per agent or team, not per approval; nothing more while that one is still open. */
    requests(open: OpenRequest[], complete: boolean): void {
      const current = new Set(open.map(requestKey));
      for (const key of current) if (!seenRequests.has(key)) seenRequests.set(key, now());
      if (!started) for (const key of current) if (!asked.has(key)) earlier.add(key);
      if (complete) {
        started = true;
        for (const keys of [toldRequests, earlier, asked]) for (const key of keys) if (!current.has(key)) keys.delete(key);
        for (const key of seenRequests.keys()) if (!current.has(key)) seenRequests.delete(key);
      }
      const told = toldRequests;
      const owners = new Map<string, OpenRequest[]>();
      for (const request of open) owners.set(groupKey(request), [...(owners.get(groupKey(request)) ?? []), request]);
      for (const [key, requests] of owners) {
        const reminded = requests.some((request) => told.has(requestKey(request)));
        if (reminded) {
          for (const request of requests) told.add(requestKey(request));
          continue;
        }
        const first = requests.find(
          (request) =>
            !told.has(requestKey(request)) &&
            !earlier.has(requestKey(request)) &&
            now() - (seenRequests.get(requestKey(request)) ?? now()) >= REQUEST_DELAY,
        );
        if (!first) continue;
        // Kept as new, so that the notice follows if it is still open later.
        if (now() - (toldAt.get(key) ?? -Infinity) < QUIET) continue;
        for (const request of requests) told.add(requestKey(request));
        toldAt.set(key, now());
        const { emoji, name, team } = options.label(first);
        const targets = first.type === "permission" ? first.resources.slice(0, 3).join(", ") : "";
        options.notify({
          id: `as-request-${first.id}`,
          title: team ? t("{{emoji}} Team “{{name}}” needs you", { emoji, name }) : t("{{emoji}} {{name}} needs you", { emoji, name }),
          body: `${requestTitle(first)}${targets ? `: ${targets}` : ""}\n${t("In the control center at the top under “Needs you”.")}`,
          sessionId: first.sessionID,
        });
      }
    },
    /** The same error of an agent or team is announced once, until a run succeeds. */
    runs(runs: RunInfo[]): void {
      // An unreadable history is empty as well; its runs come back later and are not new then.
      if (runs.length === 0) return;
      const listed = new Set(runs.map((run) => run.id));
      for (const id of knownRuns.keys()) if (!listed.has(id)) knownRuns.delete(id);
      for (const id of unseen) if (!listed.has(id)) unseen.delete(id);
      const finished = runs.filter((run) => run.outcome === "succeeded" || run.outcome === "failed" || isLimited(run)).sort((a, b) => finishedAt(a) - finishedAt(b));
      /** Per agent or team: its failed runs since the last success before the current run. */
      const series = new Map<string, RunInfo[]>();
      const failures: Array<{ run: RunInfo; together: RunInfo[] }> = [];
      for (const run of finished) {
        const old = finishedAt(run) < startedAt;
        if (!knownRuns.has(run.id)) {
          knownRuns.set(run.id, { since: now(), settled: null, told: old });
          if (run.outcome !== "succeeded" && !old && !(isLimited(run) && run.kind === "member")) unseen.add(run.id);
        }
        // The lead deals with a failed subtask; if the team fails as well, that is a run of its own.
        if (run.kind === "member") continue;
        const together = (run.outcome !== "succeeded" && series.get(groupKey(run))) || [];
        series.set(groupKey(run), together);
        if (run.outcome === "succeeded") continue;
        together.push(run);
        failures.push({ run, together });
      }
      for (const { run, together } of failures) {
        const known = knownRuns.get(run.id)!;
        const error = causeOf(run);
        if (known.settled === error || (!error && !known.told && now() - known.since < KIND_DELAY)) continue;
        const repeated = together.some((other) => causeOf(other) === error && knownRuns.get(other.id)!.settled === error);
        known.settled = error;
        if (repeated || known.told) continue;
        known.told = true;
        const { emoji, name, team } = options.label(run);
        options.notify({
          id: `as-fail-${run.id}`,
          title: team ? t("{{emoji}} Team “{{name}}”: error", { emoji, name }) : t("{{emoji}} {{name}}: error", { emoji, name }),
          // Only what belongs to this run for certain; the chat shows the whole message.
          body: isLimited(run)
            ? t("Stopped: {{reason}}", { reason: reasonLabel(error) })
            : `${team ? t("The team run failed.") : t("The run failed.")}${error ? ` (${error})` : ""}`,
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
