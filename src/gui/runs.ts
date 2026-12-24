import { formatCost, formatDate, formatNumber, t } from "./i18n.js";
import type { LimitKind, Limits, LimitUsage, RunInfo } from "../types.js";

/** Texts for the run history. What the history does not know is named as unknown, never guessed. */

export function triggerLabel(run: RunInfo): string {
  switch (run.trigger) {
    case "manual":
      return t("Started by hand");
    case "chat":
      return t("Message in chat");
    case "routine":
      return t("Routine");
    case "delegation":
      return t("Team subtask");
    default:
      return t("Trigger unknown");
  }
}

export function outcomeStatus(run: RunInfo): { kind: string; label: string } {
  switch (run.outcome) {
    case "running":
      return { kind: "working", label: t("Working …") };
    case "succeeded":
      return { kind: "done", label: t("Done") };
    case "failed":
      return { kind: "error", label: t("Error") };
    case "interrupted":
      return { kind: "needs", label: t("Interrupted") };
    default:
      return { kind: "idle", label: t("Result unknown") };
  }
}

export function reasonLabel(reason: string): string {
  switch (reason) {
    case "user":
      return t("Stopped by the user");
    case "shutdown":
      return t("OpenCode was closed");
    case "superseded":
      return t("Replaced by another run");
    case "inactivity":
      return t("No activity for too long");
    case "limit-runTokens":
      return t("Token limit per run reached");
    case "limit-runCost":
      return t("Cost limit per run reached");
    case "limit-dayTokens":
      return t("Token limit per day reached");
    case "limit-dayCost":
      return t("Cost limit per day reached");
    case "limit-dayRuns":
      return t("Number of runs per day reached");
    default:
      return reason;
  }
}

export function formatDuration(ms: number): string {
  const seconds = Math.max(0, Math.round(ms / 1000));
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ${seconds % 60} s`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

/** A damaged entry may hold a number that is no date; the other runs stay readable. */
export function formatTime(ms: number): string {
  return Number.isNaN(new Date(ms).getTime()) ? t("Time unknown") : formatDate(ms);
}

/** Null when the end was not observed or a time is damaged. */
export function runDuration(run: RunInfo): string | null {
  if (run.ended === null || [run.started, run.ended].some((ms) => Number.isNaN(new Date(ms).getTime()))) return null;
  return formatDuration(run.ended - run.started);
}

/** Many models report the price 0 although they are not free, so 0 is not shown as an amount. */
export function costLabel(run: RunInfo): string {
  if (!run.usage) return t("Not available");
  return run.usage.cost > 0 ? formatCost(run.usage.cost) : t("No price reported");
}

export function usageSummary(run: RunInfo): string {
  if (!run.usage) return t("Usage not available");
  const tokens = t("{{input}} tokens in, {{output}} out", { input: formatNumber(run.usage.input), output: formatNumber(run.usage.output) });
  return run.usage.cost > 0 ? `${tokens} · ${formatCost(run.usage.cost)}` : tokens;
}

/** Null for an empty field. Separators are only accepted where they cannot be mistaken for decimals. */
export function readLimit(kind: LimitKind, text: string): number | null {
  const value = text.trim();
  if (!value) return null;
  const cost = kind.endsWith("Cost");
  const valid = cost ? /^\d{1,9}([.,]\d{1,2})?$/.test(value) : /^\d{1,15}$|^\d{1,3}([., '’\u00a0\u202f])\d{3}(\1\d{3}){0,3}$/.test(value);
  const number = Number(cost ? value.replace(",", ".") : value.replace(/\D/g, ""));
  if (!valid || !(number > 0)) throw new Error(t("Please enter positive numbers, for example 200000 tokens or 2.50 dollars. Leave a field empty for no limit."));
  return number;
}

export function limitText(limits: Limits, kind: LimitKind): string {
  return limits[kind] === undefined ? "" : String(limits[kind]);
}

export function usedToday(used: LimitUsage): string {
  const text = t("Used today: {{tokens}} tokens, {{runs}} runs", { tokens: formatNumber(used.tokens), runs: formatNumber(used.runs) });
  return used.cost > 0 ? `${text}, ${formatCost(used.cost)}` : text;
}
