import { say } from "./server-i18n.js";
import type { Trigger } from "./types.js";

const FIELDS: Array<[min: number, max: number]> = [[0, 59], [0, 23], [1, 31], [1, 12], [0, 7]];
const LONGEST_MONTHS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
/** In seconds. */
const UNITS: Array<[name: RegExp, seconds: number]> = [
  [/^(ms|msecs?|millis?|milliseconds?)$/, 0.001],
  [/^(s|secs?|seconds?)$/, 1],
  [/^(m|mins?|minutes?)$/, 60],
  [/^(h|hrs?|hours?)$/, 3_600],
  [/^(d|days?)$/, 86_400],
  [/^(w|wks?|weeks?)$/, 604_800],
];

/**
 * Says what is certainly wrong with a schedule. OpenCode has the last word, but only when the old automation is gone
 * already, so a slip of the pen would stop a routine that works. What is not understood here is left to OpenCode.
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
    const [, amount, name] = /^([+-]?\d+(?:\.\d+)?)\s*(\p{L}+)$/u.exec(text) ?? [];
    const unit = name && UNITS.find(([known]) => known.test(name.toLowerCase()));
    // Something like "1 hour 30 minutes" has more than one number.
    if ((name && !unit) || !/\d/.test(text)) return say("The interval “{{interval}}” is not understood. Please write it like “30 minutes”, “2 hours” or “1 day”.", { interval: text });
    if (unit && Number(amount) * unit[1] < 60) return say("The interval must be at least 1 minute.");
    return null;
  }
  const fields = trigger.cron.trim().split(/\s+/);
  if (fields.length !== FIELDS.length) return say("The cron expression “{{cron}}” needs exactly 5 parts: minute, hour, day, month and weekday.", { cron: trigger.cron });
  for (const [i, field] of fields.entries()) {
    const [min, max] = FIELDS[i]!;
    // The number after a slash is a step.
    const numbers = field.split(",").flatMap((part) => part.split("/")[0]!.split("-")).filter((part) => /^\d+$/.test(part));
    const wrong = numbers.find((part) => Number(part) < min || Number(part) > max);
    if (wrong !== undefined) return say("The cron expression “{{cron}}” contains {{value}}, but only {{min}} to {{max}} is possible there.", { cron: trigger.cron, value: wrong, min, max });
  }
  const [, , day, month, weekday] = fields;
  if (weekday === "*" && /^\d+$/.test(day!) && /^\d+$/.test(month!) && Number(day) > LONGEST_MONTHS[Number(month) - 1]!) {
    return say("The cron expression “{{cron}}” names a day that never comes.", { cron: trigger.cron });
  }
  return null;
}
