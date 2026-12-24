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
const runKey = (run: RunInfo) => `${run.kind}:${run.agentId}:${run.teamId}`;

/**
 * Decides what is worth a notice. It works on the lists of the control center, so it covers subagents and earlier
 * chats and makes up for missed events. What is already there at the start is not announced.
 */
export function createNotices(options: { notify: (notice: Notice) => void; label: (owner: RunOwner) => Label; now?: () => number }) {
  const now = options.now ?? Date.now;
  let toldRequests: Set<string> | null = null;
  const toldAt = new Map<string, number>();
  let knownRuns: Set<string> | null = null;
  const unseen = new Set<string>();
  /** The history only keeps the kind of an error; its message comes with the event. */
  const messages = new Map<string, string>();

  return {
    /** One notice per agent or team, not per approval; nothing more while that one is still open. */
    requests(open: OpenRequest[], complete: boolean): void {
      if (!toldRequests) {
        toldRequests = new Set(open.map(requestKey));
        return;
      }
      const told = toldRequests;
      if (complete) {
        const current = new Set(open.map(requestKey));
        for (const key of told) if (!current.has(key)) told.delete(key);
      }
      const groups = new Map<string, OpenRequest[]>();
      for (const request of open) groups.set(groupKey(request), [...(groups.get(groupKey(request)) ?? []), request]);
      for (const [key, requests] of groups) {
        const first = requests.find((request) => !told.has(requestKey(request)));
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
      messages.set(sessionID, message);
    },
    /** `runs` is ordered from new to old. The same error again and again is announced once, until a run succeeds. */
    runs(runs: RunInfo[]): void {
      const finished = runs.filter((run) => run.outcome === "succeeded" || run.outcome === "failed");
      const known = knownRuns;
      knownRuns = new Set(finished.map((run) => run.id));
      for (const id of unseen) if (!knownRuns.has(id)) unseen.delete(id);
      if (!known) return;
      // From old to new, so that the order of the notices matches.
      for (let index = finished.length - 1; index >= 0; index--) {
        const run = finished[index]!;
        if (known.has(run.id)) continue;
        const message = messages.get(run.sessionID);
        messages.delete(run.sessionID);
        if (run.outcome !== "failed") continue;
        unseen.add(run.id);
        // The lead deals with a failed subtask; if the team fails as well, that is a run of its own.
        if (run.kind === "member") continue;
        const previous = finished.slice(index + 1).find((item) => runKey(item) === runKey(run));
        if (previous?.outcome === "failed" && previous.error === run.error) continue;
        const { emoji, name, team } = options.label(run);
        options.notify({
          id: `as-fail-${run.id}`,
          title: team ? t("{{emoji}} Team “{{name}}”: error", { emoji, name }) : t("{{emoji}} {{name}}: error", { emoji, name }),
          body: message || (team ? t("The team run failed.") : t("The run failed.")),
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
