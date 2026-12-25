import { describe, expect, it } from "vitest";
import { scheduleProblem } from "../src/schedule.js";

describe("checking a schedule", () => {
  it.each(["0 9 * * *", "*/5 0-6,22 1,15 * 1-5", "0 9 * * MON-FRI", "0 9 * JAN *", "0 9 29 2 *", "0 9 31 2 1", "0 0 * * 7", " 0  9 * * * "])("accepts the cron %s", (cron) => {
    expect(scheduleProblem({ type: "cron", cron })).toBeNull();
  });

  it.each(["", "kaputt", "@daily", "* * * * * *", "60 9 * * *", "0 24 * * *", "0 9 0 * *", "0 9 1-32 * *", "0 9 * 13 *", "0 9 * * 8", "0 9 31 2 *", "0 9 31 4 *"])("rejects the cron %s", (cron) => {
    expect(scheduleProblem({ type: "cron", cron })).not.toBeNull();
  });

  it.each(["1 minute", "60 seconds", "90s", "2 Hours", "1.5 hours", "1 day", "2 weeks", "1 hour 30 minutes"])("accepts the interval %s", (every) => {
    expect(scheduleProblem({ type: "every", every })).toBeNull();
  });

  it.each(["", "bald", "2 Stunden", "0 minutes", "-5 minutes", "59 seconds", "5000 ms"])("rejects the interval %s", (every) => {
    expect(scheduleProblem({ type: "every", every })).not.toBeNull();
  });

  it("checks the time zone", () => {
    expect(scheduleProblem({ type: "cron", cron: "0 9 * * *", tz: "Europe/Berlin" })).toBeNull();
    expect(scheduleProblem({ type: "cron", cron: "0 9 * * *", tz: "Mars/X" })).toContain("Mars/X");
  });
});
