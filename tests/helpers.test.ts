import { describe, expect, it } from "vitest";
import {
  clone,
  CRON_PRESETS,
  defaultRoutine,
  describeTrigger,
  errorMessage,
  formatDateTime,
  routineSummary,
  triggerPresetId,
} from "../src/gui/helpers.js";
import { useI18n } from "../src/gui/i18n.js";
import type { AgentView } from "../src/types.js";
import { hostI18n } from "./i18n.js";

useI18n(hostI18n("de"));

function agent(overrides: Partial<AgentView> = {}): AgentView {
  return {
    id: "bot-test",
    name: "Test",
    emoji: "🤖",
    avatar: null,
    color: "#7aa2ff",
    description: "",
    task: "",
    runPrompt: "Auftrag",
    model: null,
    directory: null,
    preset: "balanced",
    customPermissions: { read: "allow", edit: "ask", shell: "ask", web: "allow", subagent: "ask", skill: "allow" },
    skills: [],
    customSkills: [],
    memory: "",
    routine: null,
    routines: [],
    templateId: "blank",
    created: 0,
    updated: 0,
    sessionID: null,
    sessionDirectory: null,
    previousSessions: [],
    ...overrides,
  };
}

describe("routine helpers", () => {
  it("maps triggers to presets and back", () => {
    expect(triggerPresetId({ type: "cron", cron: "0 9 * * 1" })).toBe("weekly-mon-9");
    expect(triggerPresetId({ type: "every", every: "1 hour" })).toBe("hourly");
    expect(triggerPresetId({ type: "cron", cron: "5 4 * * *" })).toBe("custom-cron");
    expect(triggerPresetId(undefined)).toBe("weekly-mon-9");
    expect(CRON_PRESETS.every((preset) => preset.label.length > 0)).toBe(true);
  });

  it("describes triggers in readable German", () => {
    expect(describeTrigger(undefined)).toBe("Kein Zeitplan");
    expect(describeTrigger({ type: "cron", cron: "0 9 * * 1-5" })).toBe("Werktags um 09:00");
    expect(describeTrigger({ type: "every", every: "30 minutes" })).toBe("Alle 30 Minuten");
    expect(describeTrigger({ type: "cron", cron: "1 2 3 4 5" })).toBe("Cron: 1 2 3 4 5");
    expect(describeTrigger({ type: "every", every: "7 minutes" })).toBe("Alle 7 minutes");
  });

  it("summarises routine state for cards", () => {
    expect(routineSummary(agent())).toBeUndefined();
    const routine = { enabled: true, trigger: { type: "cron" as const, cron: "0 9 * * 1" }, prompt: "Los", automationId: "a1" };
    expect(routineSummary(agent({ routine }))).toBe("Jeden Montag um 09:00");
    expect(routineSummary(agent({ routine: { ...routine, enabled: false } }))).toBe("Routine aus");
    expect(routineSummary(agent({ routine: { ...routine, status: "paused" } }))).toBe("Routine pausiert");
    expect(routineSummary(agent({ routine: { ...routine, status: "missing" } }))).toBe("Routine fehlt");
  });

  it("creates an enabled default routine with fallback prompt", () => {
    const routine = defaultRoutine({ runPrompt: "" });
    expect(routine.enabled).toBe(true);
    expect(routine.trigger).toEqual({ type: "cron", cron: "0 9 * * 1" });
    expect(routine.prompt.length).toBeGreaterThan(5);
  });
});

describe("misc helpers", () => {
  it("clones deeply and reports errors safely", () => {
    const source = { nested: { value: 1 } };
    const copy = clone(source);
    copy.nested.value = 2;
    expect(source.nested.value).toBe(1);
    expect(errorMessage(new Error("kaputt"))).toBe("kaputt");
    expect(errorMessage("text")).toBe("text");
    expect(errorMessage({ code: 1 })).toContain("code");
  });

  it("lets OpenCode write valid dates and leaves invalid values untouched", () => {
    expect(formatDateTime(undefined)).toBeUndefined();
    expect(formatDateTime("nicht-ein-datum")).toBe("nicht-ein-datum");
    useI18n({ ...hostI18n("de"), Date: (ms, style) => `${style}:${ms}` });
    expect(formatDateTime("1970-01-01T00:00:01.000Z")).toBe("monthDayTime:1000");
  });
});
