import { expect, it } from "vitest";
import { emojiGroups } from "../src/gui/emojis.js";

it("offers the same unique emoji and stable categories in both languages", () => {
  const de = emojiGroups("de-DE", "");
  const en = emojiGroups("en", "  ");
  expect(emojiGroups("fr", "")).toEqual(en);
  expect(de.map((group) => group.id)).toEqual(en.map((group) => group.id));
  expect(new Set(de.map((group) => group.id)).size).toBe(8);
  const glyphs = de.flatMap((group) => group.items.map((item) => item.emoji));
  expect(glyphs).toEqual(en.flatMap((group) => group.items.map((item) => item.emoji)));
  expect(new Set(glyphs).size).toBe(glyphs.length);
  expect(glyphs.length).toBeGreaterThanOrEqual(160);
  const segmenter = new Intl.Segmenter();
  for (const group of [...de, ...en]) {
    expect(group.label.trim()).toBeTruthy();
    for (const item of group.items) {
      expect(item.name.trim()).toBeTruthy();
      expect([...segmenter.segment(item.emoji)]).toHaveLength(1);
    }
  }
});

it("searches across categories by name, alias, glyph and German transliteration", () => {
  const matches = (query: string) => emojiGroups("de", query).flatMap((group) => group.items.map((item) => item.emoji));
  expect(matches("  RAKETE ")).toEqual(["🚀"]);
  expect(matches("banana")).toEqual(["🍌"]);
  expect(matches("buecher")).toContain("📚");
  expect(matches("KI robot")).toContain("🤖");
  expect(matches("❤")).toContain("❤️");
  expect(matches("Herz")).toEqual(expect.arrayContaining(["😍", "🫶", "❤️"]));
  expect(emojiGroups("en", "Banane")).toEqual([{ id: "food", label: "Food", items: [{ emoji: "🍌", name: "Banana" }] }]);
  expect(emojiGroups("de", "no-such-emoji")).toEqual([]);
});
