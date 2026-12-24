import type { AgentView, CustomPermissions, Effect, PresetId, RoutineInput, Trigger } from "../types.js";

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
  { id: "daily-9", label: "Jeden Tag um 09:00", trigger: { type: "cron", cron: "0 9 * * *" } },
  { id: "weekdays-9", label: "Werktags um 09:00", trigger: { type: "cron", cron: "0 9 * * 1-5" } },
  { id: "weekly-mon-9", label: "Jeden Montag um 09:00", trigger: { type: "cron", cron: "0 9 * * 1" } },
  { id: "weekly-fri-16", label: "Jeden Freitag um 16:00", trigger: { type: "cron", cron: "0 16 * * 5" } },
  { id: "every-15m", label: "Alle 15 Minuten", trigger: { type: "every", every: "15 minutes" } },
  { id: "every-30m", label: "Alle 30 Minuten", trigger: { type: "every", every: "30 minutes" } },
  { id: "hourly", label: "Stündlich", trigger: { type: "every", every: "1 hour" } },
  { id: "every-6h", label: "Alle 6 Stunden", trigger: { type: "every", every: "6 hours" } },
  { id: "every-24h", label: "Einmal am Tag (alle 24 Stunden)", trigger: { type: "every", every: "24 hours" } },
  { id: "custom-cron", label: "Benutzerdefinierter Cron-Ausdruck", trigger: { type: "cron", cron: "0 9 * * *" } },
];

export function triggerPresetId(trigger: Trigger | undefined): string {
  if (!trigger) return "weekly-mon-9";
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
  if (!trigger) return "Kein Zeitplan";
  if (trigger.type === "every") {
    const preset = CRON_PRESETS.find((item) => item.trigger.type === "every" && item.trigger.every === trigger.every);
    return preset ? preset.label : `Alle ${trigger.every}`;
  }
  const preset = CRON_PRESETS.find(
    (item) => item.trigger.type === "cron" && item.trigger.cron === trigger.cron && item.id !== "custom-cron",
  );
  if (preset) return preset.label;
  return `Cron: ${trigger.cron}`;
}

export function formatDateTime(iso: string | undefined, timeZone?: string): string | undefined {
  if (!iso) return undefined;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat("de-DE", {
      weekday: "short",
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      ...(timeZone ? { timeZone } : {}),
    }).format(date);
  } catch {
    return iso;
  }
}

export function defaultRoutine(agent: { runPrompt: string }): RoutineInput {
  return {
    enabled: true,
    trigger: { type: "cron", cron: "0 9 * * 1" },
    prompt: agent.runPrompt || "Führe deine Aufgabe aus und berichte das Ergebnis.",
  };
}

export const PRESET_DESCRIPTIONS: Record<PresetId, string> = {
  readonly:
    "Darf lesen, suchen und im Web nachsehen. Dateien ändern ist gesperrt; Shell erlaubt nur geprüfte Lese-Befehle (git status/diff/log …, ls, pwd, wc, date).",
  review:
    "Nur Lesen wie „Nur Lesen“, zusätzlich ohne Nachfrage: geprüfte Lese-Befehle (git status/diff/log …, gh lesend) und Projekt-Tests/-Prüfungen (npm test, npm run check, …; können Build-Artefakte schreiben). Alle anderen Shell-Befehle einschließlich Schreiboperationen fragen nach. Ideal für Repo-Reviewer.",
  cautious: "Lesen erlaubt. Schreiben, Shell und Web fragen jedes Mal nach.",
  balanced: "Lesen und Web-Recherche frei. Schreiben, Shell und Subagents fragen nach. Guter Standard.",
  autonomous:
    "Arbeitet im Arbeitsordner selbstständig ohne Rückfragen. Schutzregeln bleiben aktiv: destruktive Befehle, Zugriff außerhalb des Ordners und Secrets fragen weiterhin nach.",
  custom: "Rechte pro Bereich selbst festlegen.",
};

export const CUSTOM_LABELS: Record<keyof CustomPermissions, string> = {
  read: "Lesen & Suchen",
  edit: "Dateien ändern",
  shell: "Shell-Befehle",
  web: "Web (Suchen & Abrufen)",
  subagent: "Subagenten starten",
  skill: "Skills laden",
};

export const EFFECT_OPTIONS: { value: Effect; label: string }[] = [
  { value: "allow", label: "Erlaubt" },
  { value: "ask", label: "Fragen" },
  { value: "deny", label: "Verboten" },
];

export function routineSummary(agent: AgentView): string | undefined {
  if (!agent.routine) return undefined;
  const status = agent.routine.status;
  if (!agent.routine.enabled) return "Routine aus";
  if (status === "paused") return "Routine pausiert";
  if (status === "missing") return "Routine fehlt";
  return describeTrigger(agent.routine.trigger);
}
