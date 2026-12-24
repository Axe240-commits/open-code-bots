import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { afterEach, describe, expect, it } from "vitest";
import { MESSAGES_DE } from "../src/messages.de.js";
import { say, setServerLocale, withCallLocale } from "../src/server-i18n.js";
import type { AgentView } from "../src/types.js";
import { createHarness, type Harness } from "./harness.js";

const placeholders = (text: string) => [...new Set(text.match(/\{\{\w+\}\}/g) ?? [])].sort();
const isText = (node: ts.Node): node is ts.StringLiteralLike | ts.TemplateExpression =>
  ts.isStringLiteralLike(node) || ts.isTemplateExpression(node);

function serverSources() {
  return ["index", "data-owner", "permissions", "shared-instance", "shell-policy"].map((name) => {
    const file = path.resolve(import.meta.dirname, `../src/${name}.ts`);
    return ts.createSourceFile(name, fs.readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);
  });
}

function walk(visit: (node: ts.Node, source: ts.SourceFile) => void) {
  for (const source of serverSources()) {
    const step = (node: ts.Node): void => {
      visit(node, source);
      ts.forEachChild(node, step);
    };
    step(source);
  }
}

let harness: Harness | null = null;
afterEach(async () => {
  await harness?.cleanup();
  harness = null;
});

describe("server messages", () => {
  it("has a German text with the same placeholders for every message, and none unused", () => {
    const used = new Set<string>();
    walk((node) => {
      if (!ts.isCallExpression(node) || node.expression.getText() !== "say") return;
      const [key, args] = node.arguments;
      expect(key && ts.isStringLiteral(key), node.getText()).toBe(true);
      const text = (key as ts.StringLiteral).text;
      used.add(text);
      const given = args && ts.isObjectLiteralExpression(args) ? args.properties.map((item) => `{{${item.name!.getText()}}}`) : [];
      expect(given.sort(), text).toEqual(placeholders(text));
    });
    expect([...used].filter((key) => !(key in MESSAGES_DE))).toEqual([]);
    expect(Object.keys(MESSAGES_DE).filter((key) => !used.has(key))).toEqual([]);
    for (const [key, german] of Object.entries(MESSAGES_DE)) expect(placeholders(german), key).toEqual(placeholders(key));
    expect(Object.keys(MESSAGES_DE).filter((key) => /[äöüßÄÖÜ„]|\b(der|die|nicht|konnte|ist)\b/.test(key))).toEqual([]);
  });

  it("does not write error texts, tool results or repair labels around the translation", () => {
    const found: string[] = [];
    const report = (node: ts.Node | undefined, source: ts.SourceFile) => {
      if (!node || !isText(node)) return;
      const own = ts.isTemplateExpression(node) ? [node.head.text, ...node.templateSpans.map((span) => span.literal.text)] : [node.text];
      // "not a directory" is caught right away and never shown.
      if (own.some((text) => /[a-zäöüß]{3,}/i.test(text) && !["not a directory", "Session "].includes(text))) found.push(`${source.fileName}: ${node.getText().slice(0, 80)}`);
    };
    walk((node, source) => {
      if (ts.isNewExpression(node) && node.expression.getText() === "Error") report(node.arguments?.[0], source);
      if (ts.isCallExpression(node) && node.expression.getText() === "codedError") report(node.arguments[1], source);
      if (ts.isCallExpression(node) && /([eE]rrors|[nN]otes|problems)\??\.push$/.test(node.expression.getText())) report(node.arguments[0], source);
      if (source.fileName === "index" && ts.isPropertyAssignment(node) && ["content", "label"].includes(node.name.getText())) report(node.initializer, source);
    });
    expect(found).toEqual([]);
  });

  it("never decides by the text of its own messages", () => {
    const found: string[] = [];
    walk((node) => {
      if (ts.isCallExpression(node) && /[mM]essage\.(includes|startsWith|endsWith|match)$/.test(node.expression.getText())) found.push(node.getText());
    });
    expect(found).toEqual([]);
  });

  it("uses the language of the call, keeps it for later work and falls back to English", async () => {
    expect(say("Agent not found.")).toBe("Agent nicht gefunden.");
    expect(withCallLocale("de-AT", () => say("Agent not found."))).toBe("Agent nicht gefunden.");
    expect(withCallLocale("fr", () => say("Agent not found."))).toBe("Agent not found.");
    expect(say("Agent not found.")).toBe("Agent not found.");
    expect(withCallLocale({ bad: true }, () => say("Agent not found."))).toBe("Agent not found.");

    // Two windows in different languages do not mix, even when their calls overlap.
    const texts = await Promise.all(
      ["en", "de"].map((locale) =>
        withCallLocale(locale, async () => {
          await new Promise((resolve) => setTimeout(resolve, 5));
          return say("Team not found.");
        }),
      ),
    );
    expect(texts).toEqual(["Team not found.", "Team nicht gefunden."]);
  });

  it("answers interface calls in their language", async () => {
    harness = await createHarness();
    await expect(harness.rpc("get", { id: "bot-none", locale: "en" })).rejects.toThrow("Agent not found.");
    await expect(harness.rpc("get", { id: "bot-none", locale: "de" })).rejects.toThrow("Agent nicht gefunden.");
  });

  it.each([
    ["en", /^(Error: )?Chat \S+ could not be confirmed as this agent's own chat; no new chat was created\.$/],
    ["de", /^(Error: )?Chat \S+ konnte nicht als eigener Agentenchat bestätigt werden; neuer Chat wurde nicht erstellt\.$/],
  ])("recognizes a foreign chat in %s without wrapping the message again", async (locale, expected) => {
    const h = await createHarness();
    harness = h;
    const input = { name: "Alpha", task: "Test", preset: "balanced" };
    const agent = (await h.rpc("save", { input, locale })) as unknown as AgentView;
    const { sessionID } = (await h.rpc("ensureSession", { id: agent.id, locale })) as { sessionID: string };
    const session = h.sessions.get(sessionID) as any;
    session.agent = "someone-else";
    session.metadata = {};
    const error = await h.rpc("newChat", { id: agent.id, locale }).then(
      () => null,
      (reason: Error) => reason,
    );
    expect(error?.message).toMatch(expected);
  });

  it.each([
    ["en", /^A deletion journal is damaged/],
    ["de", /^Ein Löschjournal ist beschädigt/],
  ])("returns an open repair case to the memory tool as text in %s", async (locale, expected) => {
    const h = await createHarness();
    harness = h;
    const agent = (await h.rpc("save", { input: { name: "Alpha", task: "Test", preset: "balanced" } })) as unknown as AgentView;
    fs.mkdirSync(path.join(h.dataDir, "deletion-intents"), { recursive: true });
    fs.writeFileSync(path.join(h.dataDir, "deletion-intents", "del-broken.json"), "{ broken");
    setServerLocale(locale);
    const result = await h.tool("memory", { action: "append", text: "Note" }, { agent: agent.id });
    expect(result.content).toMatch(expected);
  });
});
