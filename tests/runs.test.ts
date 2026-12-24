import { beforeEach, describe, expect, it } from "vitest";
import { formatCost, useI18n } from "../src/gui/i18n.js";
import { formatDuration } from "../src/gui/runs.js";
import { hostI18n } from "./i18n.js";

describe("run texts", () => {
  beforeEach(() => useI18n(hostI18n("en")));

  it("writes durations with the two largest units", () => {
    expect([400, 59_400, 60_000, 3_599_000, 3_660_000, 90_000_000, -5].map(formatDuration)).toEqual(["0 s", "59 s", "1 min 0 s", "59 min 59 s", "1 h 1 min", "25 h 0 min", "0 s"]);
  });

  it("does not round small costs down to nothing", () => {
    expect(formatCost(1.234)).toBe("$1.23");
    for (const cost of [0.009, 0.0004, 0.000012, 0.0000000001]) expect(Number(formatCost(cost).slice(1))).toBeCloseTo(cost, 11);
  });
});
