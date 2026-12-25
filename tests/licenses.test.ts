import fs from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";

/** None of them requires publishing the code that uses the package; see docs/THIRD-PARTY.md. */
const ALLOWED = ["MIT", "ISC", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "0BSD", "BlueOak-1.0.0", "CC0-1.0", "CC-BY-3.0", "(AFL-2.1 OR BSD-3-Clause)"];

it("uses only packages with a permissive licence", () => {
  const { packages } = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, "../package-lock.json"), "utf8")) as { packages: Record<string, { license?: string }> };
  const others = Object.entries(packages).filter(([name, { license }]) => name && !ALLOWED.includes(license ?? ""));
  expect(others.map(([name, { license }]) => `${name}: ${license}`)).toEqual([]);
});
