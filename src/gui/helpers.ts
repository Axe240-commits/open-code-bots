import { formatDate, t } from "./i18n.js";
import type { AgentView, CustomPermissions, Effect, PresetId, RoutineEntry, RoutineInput, Trigger } from "../types.js";

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
}

export function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export type CronPreset = {
  id: string;
  label: string;
  trigger: Trigger;
};

export const CRON_PRESETS: CronPreset[] = [
  { id: "daily-9", label: "Every day at 09:00", trigger: { type: "cron", cron: "0 9 * * *" } },
  { id: "weekdays-9", label: "Weekdays at 09:00", trigger: { type: "cron", cron: "0 9 * * 1-5" } },
  { id: "weekly-mon-9", label: "Every Monday at 09:00", trigger: { type: "cron", cron: "0 9 * * 1" } },
  { id: "weekly-fri-16", label: "Every Friday at 16:00", trigger: { type: "cron", cron: "0 16 * * 5" } },
  { id: "every-15m", label: "Every 15 minutes", trigger: { type: "every", every: "15 minutes" } },
  { id: "every-30m", label: "Every 30 minutes", trigger: { type: "every", every: "30 minutes" } },
  { id: "hourly", label: "Hourly", trigger: { type: "every", every: "1 hour" } },
  { id: "every-6h", label: "Every 6 hours", trigger: { type: "every", every: "6 hours" } },
  { id: "every-24h", label: "Once a day (every 24 hours)", trigger: { type: "every", every: "24 hours" } },
  { id: "custom-cron", label: "Custom cron expression", trigger: { type: "cron", cron: "0 9 * * *" } },
];

export function triggerPresetId(trigger: Trigger | undefined): string {
  if (!trigger) return "weekly-mon-9";
  if (trigger.type === "files") return "files";
  if (trigger.type === "every") {
    const match = CRON_PRESETS.find((preset) => preset.trigger.type === "every" && preset.trigger.every === trigger.every);
    return match?.id ?? "custom-cron";
  }
  const match = CRON_PRESETS.find(
    (preset) => preset.trigger.type === "cron" && preset.trigger.cron === trigger.cron && preset.id !== "custom-cron",
  );
  return match?.id ?? "custom-cron";
}

export function describeTrigger(trigger: Trigger | undefined): string {
  if (!trigger) return t("No schedule");
  if (trigger.type === "files") return t("When files change: {{patterns}}", { patterns: trigger.patterns.join(", ") });
  if (trigger.type === "every") {
    const preset = CRON_PRESETS.find((item) => item.trigger.type === "every" && item.trigger.every === trigger.every);
    return preset ? t(preset.label) : t("Every {{interval}}", { interval: trigger.every });
  }
  const preset = CRON_PRESETS.find(
    (item) => item.trigger.type === "cron" && item.trigger.cron === trigger.cron && item.id !== "custom-cron",
  );
  if (preset) return t(preset.label);
  return `Cron: ${trigger.cron}`;
}

export function formatDateTime(iso: string | undefined): string | undefined {
  if (!iso) return undefined;
  const ms = new Date(iso).getTime();
  return Number.isNaN(ms) ? iso : formatDate(ms);
}

export function defaultRoutine(agent: { runPrompt: string }): RoutineInput {
  return {
    enabled: true,
    trigger: { type: "cron", cron: "0 9 * * 1" },
    prompt: agent.runPrompt || t("Carry out your task and report the result."),
  };
}

// The texts in these tables are message keys; pass them through `t` where they are shown.
export const PRESET_NAMES: Record<PresetId, string> = {
  readonly: "Read only",
  review: "Review (Git & GitHub)",
  cautious: "Cautious",
  balanced: "Balanced",
  autonomous: "Autonomous",
  custom: "Custom",
};

export const PRESET_DESCRIPTIONS: Record<PresetId, string> = {
  readonly:
    "May read, search and look things up on the web. Changing files is blocked; the shell only allows vetted read commands (git status/diff/log …, ls, pwd, wc, date).",
  review:
    "Like “Read only”, plus without asking: vetted read commands (git status/diff/log …, gh for reading) and project tests/checks (npm test, npm run check, …; may write build artifacts). All other shell commands, including writes, ask first. Ideal for repo reviewers.",
  cautious: "Reading is allowed. Writing, shell and web ask every time.",
  balanced: "Reading and web research are free. Writing, shell and subagents ask first. A good default.",
  autonomous:
    "Works in the working folder on its own without asking. Known risky commands, file access outside the folder and reading protected files still ask first; other shell commands do not.",
  custom: "Set the permissions for each area yourself.",
};

export const CUSTOM_LABELS: Record<keyof CustomPermissions, string> = {
  read: "Read & search",
  edit: "Change files",
  shell: "Shell commands",
  web: "Web (search & fetch)",
  subagent: "Start subagents",
  skill: "Load skills",
};

export const EFFECT_OPTIONS: { value: Effect; label: string }[] = [
  { value: "allow", label: "Allowed" },
  { value: "ask", label: "Ask" },
  { value: "deny", label: "Denied" },
];

/** Routines without a name of their own are called by their schedule. */
export function ownRoutineName(name: string | undefined): string {
  const own = name?.trim() ?? "";
  return /^(Agent|Team)-Routine: /.test(own) ? "" : own;
}

export function routineTitle(routine: { name?: string; trigger: Trigger }): string {
  return ownRoutineName(routine.name) || describeTrigger(routine.trigger);
}

/** The part of a routine that can be edited. */
export function routineInput(routine: RoutineInput): RoutineInput {
  return { enabled: routine.enabled, trigger: clone(routine.trigger), prompt: routine.prompt, ...(routine.name ? { name: routine.name } : {}) };
}

export function routineStatus(routine: RoutineEntry): { kind: string; label: string } {
  switch (routine.status) {
    case "active":
      return { kind: "done", label: t("Active") };
    case "paused":
      return { kind: "idle", label: t("Paused") };
    case "done":
      return { kind: "idle", label: t("Finished") };
    case "off":
      return { kind: "idle", label: t("Off") };
    case "waiting":
      return { kind: "working", label: t("Being set up") };
    case "missing":
      return { kind: "error", label: t("Missing") };
    case "error":
      return { kind: "error", label: t("Error") };
  }
}

function outcomeNote(outcome: string | undefined): string | undefined {
  switch (outcome) {
    case "late":
      return t("started late");
    case "skipped":
      return t("skipped");
    case "failed":
      return t("failed");
    case "interrupted":
      return t("stopped");
    case "expired":
      return t("expired");
    case "disabled":
      return t("switched off");
  }
  return undefined;
}

/** When a routine runs, has run and will run next. */
export function routineTimes(routine: RoutineEntry): string {
  const last = formatDateTime(routine.lastRunAt);
  const next = routine.status === "active" ? formatDateTime(routine.nextDueAt) : undefined;
  const note = outcomeNote(routine.lastOutcome);
  return [
    ...(ownRoutineName(routine.name) ? [describeTrigger(routine.trigger)] : []),
    ...(next ? [t("Next run: {{date}}", { date: next })] : []),
    ...(last ? [t("Last run: {{date}}", { date: last }) + (note ? ` (${note})` : "")] : []),
  ].join(" · ");
}

export function routineSummary(agent: Pick<AgentView, "routines" | "removingRoutines"> & Partial<Pick<AgentView, "routine">>): string | undefined {
  const routines: Array<RoutineInput & { status?: string; error?: string | null }> = agent.routines.length > 0 ? agent.routines : agent.routine ? [agent.routine] : [];
  const parts: string[] = [];
  if (agent.removingRoutines?.length) parts.push(t("Removed routine may still run"));
  if (routines.length > 1) parts.push(t("{{count}} routines", { count: routines.length }));
  if (routines.some((item) => item.status === "error" || item.error)) parts.push(t("Routine with an error"));
  else if (routines.some((item) => item.enabled && item.status === "missing")) parts.push(t("Routine missing"));
  else if (routines.length === 1) {
    const [routine] = routines;
    if (!routine!.enabled) parts.push(t("Routine off"));
    else parts.push(routine!.status === "paused" ? t("Routine paused") : describeTrigger(routine!.trigger));
  }
  return parts.join(" · ") || undefined;
}
