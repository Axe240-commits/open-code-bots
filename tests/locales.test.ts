import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { AVATARS } from "../src/avatars.js";
import { CRON_PRESETS, CUSTOM_LABELS, EFFECT_OPTIONS, PRESET_DESCRIPTIONS, PRESET_NAMES } from "../src/gui/helpers.js";
import { TEMPLATES, templateGroups } from "../src/templates.js";
import { TEMPLATE_TEXTS_EN } from "../src/templates.en.js";
import { catalog, hostI18n } from "./i18n.js";

const en = catalog("en");
const de = catalog("de");
const placeholders = (text: string) => (text.match(/\{\{\w+\}\}/g) ?? []).sort();
const GERMAN = /[äöüßÄÖÜ„]|\b(der|die|das|und|nicht|kein|keine|wird|bitte|ist|für|mit)\b/;

function guiStrings() {
  const keys: string[] = [];
  const texts: string[] = [];
  for (const file of ["gui/init.ts", "src/gui/helpers.ts", "src/gui/notifications.ts", "src/gui/runs.ts", "src/gui/requests.ts", "src/gui/integrations.ts", "src/gui/connect.ts"]) {
    const code = fs.readFileSync(path.resolve(import.meta.dirname, "..", file), "utf8");
    const visit = (node: ts.Node): void => {
      if (ts.isCallExpression(node) && node.expression.getText() === "t" && ts.isStringLiteral(node.arguments[0]!)) {
        keys.push(node.arguments[0].text);
      }
      // Validation errors are stored as keys and translated in the banner.
      if (ts.isBinaryExpression(node) && node.left.getText() === "state.error" && ts.isStringLiteral(node.right)) {
        keys.push(node.right.text);
      }
      if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddleOrTemplateTail(node)) texts.push(node.text);
      ts.forEachChild(node, visit);
    };
    visit(ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true));
  }
  return { keys, texts };
}

describe("interface languages", () => {
  it("has the same texts and placeholders in English and German", () => {
    expect(Object.keys(de)).toEqual(Object.keys(en));
    for (const key of Object.keys(en)) expect(placeholders(de[key]!), key).toEqual(placeholders(en[key]!));
  });

  it("has every text the interface uses, and none it does not use", () => {
    const used = new Set([
      ...guiStrings().keys,
      ...AVATARS.map((avatar) => `Avatar: ${avatar.name}`),
      ...CRON_PRESETS.map((preset) => preset.label),
      ...EFFECT_OPTIONS.map((option) => option.label),
      ...Object.values(CUSTOM_LABELS),
      ...Object.values(PRESET_NAMES),
      ...Object.values(PRESET_DESCRIPTIONS),
    ]);
    const known = new Set(Object.keys(en).map((key) => key.replace(/\.(one|other)$/, "")));
    expect([...used].filter((key) => !known.has(key))).toEqual([]);
    expect([...known].filter((key) => !used.has(key))).toEqual([]);
  });

  it("keeps German texts out of the interface code and the English catalog", () => {
    expect(guiStrings().texts.filter((text) => GERMAN.test(text))).toEqual([]);
    expect(Object.values(en).filter((text) => GERMAN.test(text))).toEqual([]);
  });

  it("falls back to English for other languages and picks the plural form", () => {
    expect(hostI18n("fr").T("Ready")).toBe("Ready");
    expect(hostI18n("de").T("{{count}} skills", { count: 1 })).toBe("1 Skill");
    expect(hostI18n("de").T("{{count}} members", { count: 2 })).toBe("2 Mitglieder");
  });

  it("offers every template in English with the same settings", () => {
    expect(Object.keys(TEMPLATE_TEXTS_EN).sort()).toEqual(TEMPLATES.map((template) => template.id).sort());
    const english = templateGroups("fr").flatMap((group) => group.templates);
    expect(english).toHaveLength(TEMPLATES.length);
    expect(GERMAN.test(JSON.stringify(english))).toBe(false);
    for (const template of english) {
      const german = TEMPLATES.find((item) => item.id === template.id)!;
      expect(template.agent.preset).toBe(german.agent.preset);
      expect(template.agent.customSkills.length).toBe(german.agent.customSkills.length);
      expect(template.agent.routine?.trigger).toEqual(german.agent.routine?.trigger);
    }
    expect(templateGroups("de").flatMap((group) => group.templates)[0]!.name).toBe("Leerer Agent");
  });
});
