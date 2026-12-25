import { say } from "./server-i18n.js";
import type { Trigger } from "./types.js";

const FIELDS: Array<[min: number, max: number]> = [[0, 59], [0, 23], [1, 31], [1, 12], [0, 7]];
const LONGEST_MONTHS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
/** In seconds; OpenCode knows no short forms such as "2h", and no more than one number. */
const UNITS: Record<string, number> = { second: 1, minute: 60, hour: 3_600, day: 86_400, week: 604_800 };
const PART = /^(?:\*|([\da-z]+)(?:-([\da-z]+))?)(?:\/0*[1-9]\d*)?$/i;

/**
 * Says what is certainly wrong with a schedule. OpenCode has the last word, but only when the old automation is gone
 * already, and in English. So whatever is certain is said here first.
 */
export function scheduleProblem(trigger: Trigger): string | null {
  if (trigger.type === "files") return null;
  if (trigger.tz) {
    try {
      new Intl.DateTimeFormat("en", { timeZone: trigger.tz });
    } catch {
      return say("The time zone “{{zone}}” does not exist.", { zone: trigger.tz });
    }
  }
  if (trigger.type === "every") {
    const text = trigger.every.trim();
    const [, amount, name] = /^(\d+(?:\.\d+)?)\s+([a-z]+?)s?$/i.exec(text) ?? [];
    const unit = UNITS[name?.toLowerCase() ?? ""];
    if (!unit) return say("The interval “{{interval}}” is not understood. Please write it like “30 minutes”, “2 hours” or “1 day”.", { interval: text });
    if (Number(amount) * unit < 60) return say("The interval must be at least 1 minute.");
    return null;
  }
  const fields = trigger.cron.trim().split(/\s+/);
  if (fields.length !== FIELDS.length) return say("The cron expression “{{cron}}” needs exactly 5 parts: minute, hour, day, month and weekday.", { cron: trigger.cron });
  for (const [i, field] of fields.entries()) {
    const [min, max] = FIELDS[i]!;
    for (const part of field.split(",")) {
      const [, first, last] = PART.exec(part) ?? [];
      const isRange = /^\d+$/.test(first ?? "") && /^\d+$/.test(last ?? "");
      if (!PART.test(part) || (isRange && Number(first) > Number(last))) return say("“{{part}}” in the cron expression “{{cron}}” is not understood.", { part, cron: trigger.cron });
      const wrong = [first, last].find((value) => value && /^\d+$/.test(value) && (Number(value) < min || Number(value) > max));
      if (wrong) return say("The cron expression “{{cron}}” contains {{value}}, but only {{min}} to {{max}} is possible there.", { cron: trigger.cron, value: wrong, min, max });
    }
  }
  const [, , day, month, weekday] = fields;
  if (weekday === "*" && /^\d+$/.test(day!) && /^\d+$/.test(month!) && Number(day) > LONGEST_MONTHS[Number(month) - 1]!) {
    return say("The cron expression “{{cron}}” names a day that never comes.", { cron: trigger.cron });
  }
  return null;
}
