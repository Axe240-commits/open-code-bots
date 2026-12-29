import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import ts from "typescript";
import { afterEach, describe, expect, it } from "vitest";
import { MESSAGES_DE } from "../src/messages.de.js";
import { say, setServerLocale, withCallLocale } from "../src/server-i18n.js";
import type { AgentView } from "../src/types.js";
import { createHarness, type Harness } from "./harness.js";
import { keepSingleRoutine } from "./single-routine.js";

// The code for the single routine from before the list; see src/single-routine.ts.
keepSingleRoutine([
  "does not call an automation active when only its deletion is unconfirmed (W188, de)",
  "does not call an automation active when only its deletion is unconfirmed (W188, en)",
  "reports only the journal error when the automation was removed again (de)",
  "reports only the journal error when the automation was removed again (en)",
]);

const placeholders = (text: string) => [...new Set(text.match(/\{\{\w+\}\}/g) ?? [])].sort();
const isText = (node: ts.Node): node is ts.StringLiteralLike | ts.TemplateExpression =>
  ts.isStringLiteralLike(node) || ts.isTemplateExpression(node);

function serverSources() {
  return ["index", "backup", "data-format", "data-owner", "file-watch", "integrations", "limits", "mcp-access", "open-requests", "permissions", "routines", "run-history", "schedule", "shared-instance", "shell-policy", "subagent-permissions", "team-chat"].map((name) => {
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

/** Names given to `say`, also through a shared `const args = {...}` or a spread of it. */
function argumentNames(node: ts.Expression): string[] {
  if (ts.isObjectLiteralExpression(node)) {
    return node.properties.flatMap((item) => (ts.isSpreadAssignment(item) ? argumentNames(item.expression) : [`{{${item.name!.getText()}}}`]));
  }
  for (let scope: ts.Node | undefined = node.parent; scope; scope = scope.parent) {
    if (!ts.isBlock(scope)) continue;
    for (const statement of scope.statements) {
      if (!ts.isVariableStatement(statement)) continue;
      const found = statement.declarationList.declarations.find((item) => item.name.getText() === node.getText());
      if (found?.initializer) return argumentNames(found.initializer);
    }
  }
  throw new Error(`cannot resolve the arguments ${node.getText()}`);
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
      const given = args ? argumentNames(args) : [];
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
    expect(withCallLocale("de_AT", () => say("Agent not found."))).toBe("Agent nicht gefunden.");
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

  it("switches all seven tool descriptions and generated instructions without rewriting user text", async () => {
    const h = await createHarness();
    harness = h;
    const task = "Eigene Aufgabe {{name}}";
    const input = { name: "Alpha", task, memory: "Merksatz" };
    const agent = await h.rpc("save", { input, locale: "de-CH" });
    const german = new Map(h.toolDescriptions);
    expect(german.size).toBe(7);
    expect(german.get("memory")).toContain("Gedächtnis");
    const en = await h.rpc("get", { id: agent.id, locale: "en-US" });
    expect(en.runPrompt).toBe(agent.runPrompt);
    expect(en.task).toBe(task);
    const instructions = h.transformedAgents.get(agent.id).instructions;
    for (const text of ["Your task and role", task, "Merksatz", "agent_sidebar_memory", "user's language"]) expect(instructions).toContain(text);
    for (const [key, text] of german) expect(h.toolDescriptions.get(key)).not.toBe(text);
    expect(h.toolDescriptions.get("team_chat_post")).toContain("Post a visible message");
    const peer = await h.rpc("save", { input: { name: "Beta" }, locale: "fr" });
    expect(peer.runPrompt).toBe("Carry out your task and report the result.");
    const team = await h.rpc("saveTeam", { input: { name: "Crew", memberIDs: [agent.id, peer.id], leadID: agent.id }, locale: "en" });
    const lead = await h.rpc("teamSession", { id: team.id, locale: "en" });
    expect(h.instructions.get(`${lead.sessionID}:agents-sidebar-team`)).toContain("You coordinate");
    const member = await h.rpc("teamMemberSession", { id: team.id, memberId: peer.id, locale: "en" });
    expect(h.instructions.get(`${member.sessionID}:agents-sidebar-team`)).toContain("Your lead is @Alpha");
    await h.rpc("teamMemberSession", { id: team.id, memberId: peer.id, locale: "de" });
    expect(h.instructions.get(`${member.sessionID}:agents-sidebar-team`)).toContain("Leitung: @Alpha");
    expect(h.transformedAgents.get(agent.id).instructions).toContain("Deine Aufgabe und Rolle");
    expect(h.toolDescriptions).toEqual(german);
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

  it("keeps a call without a language in one language while others run", async () => {
    setServerLocale("de");
    const slow = withCallLocale(undefined, async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
      return say("Team not found.");
    });
    withCallLocale("en", () => undefined);
    expect(await slow).toBe("Team nicht gefunden.");
  });

  it("never mixes languages in a startup error and keeps IDs unchanged (W190/W191)", async () => {
    setServerLocale("de");
    const h = await createHarness({ files: { "agents.json": JSON.stringify({ agents: [{ id: "none" }, { id: "none" }] }) } });
    harness = h;
    withCallLocale("en", () => say("none"));
    for (const locale of ["en", "de"]) {
      await expect(h.rpc("list", { locale })).rejects.toThrow(
        /^Agent-Daten konnten nicht geladen werden: agents\.json: doppelte Agent-ID „none“\.$/,
      );
    }
  });

  it.each([
    ["en", /^The team chat could not be switched to the lead: Wechsel kaputt$/],
    ["de", /^Team-Chat konnte nicht auf den Lead umgestellt werden: Wechsel kaputt$/],
  ])("reports a failed lead switch once in %s", async (locale, expected) => {
    const h = await createHarness();
    harness = h;
    const lead = (await h.rpc("save", { input: { name: "Lead", task: "Test", preset: "balanced" } })) as unknown as AgentView;
    const team = (await h.rpc("saveTeam", { input: { name: "Team", memberIDs: [lead.id], leadID: lead.id } })) as { id: string };
    const { sessionID } = (await h.rpc("teamSession", { id: team.id })) as { sessionID: string };
    h.failNextSwitchAgent(sessionID, new Error("Wechsel kaputt"));
    await expect(h.rpc("teamSession", { id: team.id, locale })).rejects.toThrow(expected);
  });

  it.each([
    ["en", "team_board", /^A deletion journal is damaged/],
    ["de", "team_board", /^Ein Löschjournal ist beschädigt/],
    ["en", "team_message", /^A deletion journal is damaged/],
    ["de", "team_message", /^Ein Löschjournal ist beschädigt/],
  ])("returns an open repair case as text in %s from %s", async (locale, tool, expected) => {
    const h = await createHarness();
    harness = h;
    const lead = (await h.rpc("save", { input: { name: "Lead", task: "Test", preset: "balanced" } })) as unknown as AgentView;
    const team = (await h.rpc("saveTeam", { input: { name: "Team", memberIDs: [lead.id], leadID: lead.id } })) as { id: string };
    const { sessionID } = (await h.rpc("teamSession", { id: team.id })) as { sessionID: string };
    fs.mkdirSync(path.join(h.dataDir, "deletion-intents"), { recursive: true });
    fs.writeFileSync(path.join(h.dataDir, "deletion-intents", "del-broken.json"), "{ broken");
    setServerLocale(locale);
    const result = await h.tool(tool, { action: "append", text: "Note", message: "Note" }, { agent: lead.id, sessionID });
    expect(result.content).toMatch(expected);
  });

  /** Runs `act` while `intercept` may fail single renames. */
  async function withRename(intercept: (from: string, to: string) => Promise<void> | void, act: () => Promise<void>) {
    const target = fsp as unknown as { rename: (...args: any[]) => Promise<any> };
    const original = target.rename;
    target.rename = async (from, to) => {
      await intercept(String(from), String(to));
      return original(from, to);
    };
    try {
      await act();
    } finally {
      target.rename = original;
    }
  }

  it.each([
    ["en", /The state of automation \S+ is unconfirmed; routine repair case \S+ stays open/, /stays active/],
    ["de", /Der Zustand der Automation \S+ ist unbestätigt; der Routine-Reparaturfall \S+ bleibt offen/, /bleibt aktiv/],
  ])("does not call an automation active when only its deletion is unconfirmed (W188, %s)", async (locale, expected, wrong) => {
    const h = await createHarness();
    harness = h;
    const input = { name: "Alpha", task: "Test", preset: "balanced" };
    const agent = (await h.rpc("save", { input })) as unknown as AgentView;
    const routine = { enabled: true, trigger: { type: "cron", cron: "0 9 * * *" }, prompt: "Los" };
    let writes = 0;
    let message = "";
    await withRename(
      (_from, to) => {
        if (!to.includes("/routine-journals/")) return;
        writes += 1;
        if (writes !== 4) return;
        h.failNextAutomationList();
        throw new Error("Journal kaputt");
      },
      async () => {
        message = await h.rpc("save", { id: agent.id, input: { ...input, routine }, locale }).then(
          () => "",
          (error: Error) => error.message,
        );
      },
    );
    expect(h.automations.size).toBe(0);
    expect(message).toMatch(expected);
    expect(message).not.toMatch(wrong);
  });

  it.each([
    ["en", true, /skill backup \S+ is missing; there is no backup, the new version is at \S+/],
    ["de", true, /Skill-Sicherung \S+ fehlt; es gibt keine Sicherung, der neue Stand liegt unter \S+/],
    ["en", false, /could not be restored: Rücknahme kaputt; the backup should be at \S+, the new version is at \S+/],
    ["de", false, /konnte nicht zurückgeholt werden: Rücknahme kaputt; die Sicherung sollte unter \S+ liegen, der neue Stand liegt unter \S+/],
  ])("describes the skill backup truthfully (W189, %s, missing: %s)", async (locale, missing, expected) => {
    const h = await createHarness();
    harness = h;
    const skill = { id: "skill", name: "Skill", description: "d", content: "Alt" };
    const input = { name: "Alpha", task: "Test", preset: "balanced", customSkills: [skill] };
    const agent = (await h.rpc("save", { input })) as unknown as AgentView;
    const skills = path.join(h.dataDir, "skills");
    let failed = false;
    await withRename(
      (from, to) => {
        if (!failed && to.endsWith("/agents.json")) {
          failed = true;
          if (missing) {
            for (const name of fs.readdirSync(skills)) if (name.startsWith(".backup-")) fs.rmSync(path.join(skills, name), { recursive: true });
          }
          throw new Error("agents.json kaputt");
        }
        if (failed && from.includes("/.backup-") && to === path.join(skills, agent.id)) throw new Error("Rücknahme kaputt");
      },
      async () => {
        const save = h.rpc("save", { id: agent.id, input: { ...input, customSkills: [{ ...skill, content: "Neu" }] }, locale });
        const message = await save.then(
          () => "",
          (error: Error) => error.message,
        );
        expect(message).toMatch(expected);
        expect(message.match(/skill-files|Skill-Dateien konnten nicht zurückgesetzt|skill files could not be reset/g)).toHaveLength(1);
      },
    );
  });

  it.each([
    ["en", /The routine journal could not be written: Journal kaputt/g, /cleanup failed|unconfirmed/],
    ["de", /Routine-Journal konnte nicht geschrieben werden: Journal kaputt/g, /Bereinigung fehlgeschlagen|unbestätigt/],
  ])("reports only the journal error when the automation was removed again (%s)", async (locale, expected, wrong) => {
    const h = await createHarness();
    harness = h;
    const input = { name: "Alpha", task: "Test", preset: "balanced" };
    const agent = (await h.rpc("save", { input })) as unknown as AgentView;
    const routine = { enabled: true, trigger: { type: "cron", cron: "0 9 * * *" }, prompt: "Los" };
    let writes = 0;
    let message = "";
    await withRename(
      (_from, to) => {
        if (to.includes("/routine-journals/") && ++writes === 4) throw new Error("Journal kaputt");
      },
      async () => {
        message = await h.rpc("save", { id: agent.id, input: { ...input, routine }, locale }).then(
          () => "",
          (error: Error) => error.message,
        );
      },
    );
    expect(h.automations.size).toBe(0);
    expect(message.match(expected)).toHaveLength(1);
    expect(message).not.toMatch(wrong);
  });
});
