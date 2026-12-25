import fs from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { MESSAGES_DE } from "../src/messages.de.js";

const root = path.resolve(import.meta.dirname, "..");
const read = (file: string) => fs.readFileSync(path.join(root, file), "utf8");
const DOCS = ["README.md", "README.de.md", "CHANGELOG.md", "docs/THIRD-PARTY.md", "docs/TROUBLESHOOTING.md", "docs/TROUBLESHOOTING.de.md"];

it.each([
  ["docs/TROUBLESHOOTING.md", [...Object.keys(MESSAGES_DE), ...Object.values(JSON.parse(read("locales/en.json")) as Record<string, string>)]],
  ["docs/TROUBLESHOOTING.de.md", [...Object.values(MESSAGES_DE), ...Object.values(JSON.parse(read("locales/de.json")) as Record<string, string>)]],
])("%s quotes only messages that exist", (file, messages) => {
  const shown = messages.map((text) => text.replace(/\{\{\w+\}\}/g, "…"));
  const quotes = [...read(file).matchAll(/^> (.+)$/gm)].map((match) => match[1]!);
  expect(quotes.length).toBeGreaterThan(2);
  expect(quotes.filter((quote) => !shown.some((text) => text.includes(quote)))).toEqual([]);
});

it("has no links to files or headings that do not exist", () => {
  const anchors = (text: string) => [...text.matchAll(/^#+ (.+)$/gm)].map((match) => match[1]!.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/\s/g, "-"));
  const broken: string[] = [];
  for (const file of DOCS) {
    for (const [, target] of read(file).matchAll(/\]\((?!https?:)([^)\s]+)\)/g)) {
      const [to, anchor] = target!.split("#") as [string, string?];
      const full = to ? path.join(root, path.dirname(file), to) : path.join(root, file);
      if (!fs.existsSync(full) || (anchor && !anchors(fs.readFileSync(full, "utf8")).includes(decodeURIComponent(anchor)))) broken.push(`${file}: ${target}`);
    }
  }
  expect(broken).toEqual([]);
});
