#!/usr/bin/env node
// Host-Smoke-Test: prüft das Plugin gegen den echten OpenCode-Host statt gegen Mocks.
// Startet einen isolierten Server (eigene Config-, Daten-, State- und Cache-Ordner in einem
// temporären Verzeichnis) und ruft dieselben RPC-Methoden auf wie die GUI. Läufe beantwortet ein
// lokaler Ersatz-Modellserver; es werden keine echten Modelle aufgerufen und keine vorhandenen
// Bots, Chats oder Zugangsdaten gelesen.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import fs from "node:fs/promises";
import http from "node:http";
import { registerHooks } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "open-code-bots-host-")));
const dir = (name) => path.join(root, name);
const password = randomBytes(24).toString("hex");
const env = {
  PATH: process.env.PATH,
  HOME: dir("home"),
  TMPDIR: process.env.TMPDIR,
  XDG_CONFIG_HOME: dir("config"),
  XDG_DATA_HOME: dir("data"),
  XDG_STATE_HOME: dir("state"),
  XDG_CACHE_HOME: dir("cache"),
  OPENCODE_PASSWORD: password,
};
const work = dir("work");
const pluginData = path.join(dir("config"), "opencode", "agent-sidebar");
for (const name of ["home", "config/opencode/plugins", "data", "state", "cache", "work"]) {
  await fs.mkdir(dir(name), { recursive: true });
}
await fs.symlink(repo, path.join(dir("config"), "opencode/plugins/agent-sidebar"));

// Ersatz-Modell: 100 Tokens hinein, 20 heraus. „FEHLER“ und „LANGSAM“ im Auftrag steuern den Ausgang.
const instructionChecks = new Map();
const llm = http.createServer((req, res) => {
  let body = "";
  req.on("data", (chunk) => (body += chunk));
  req.on("end", async () => {
    const last = JSON.stringify(JSON.parse(body || "{}").messages?.at(-1) ?? "");
    for (const [marker, heading] of [["CHECK_EN", "Your task and role"], ["CHECK_DE", "Deine Aufgabe und Rolle"]]) {
      if (last.includes(marker)) instructionChecks.set(marker, body.includes(heading));
    }
    if (last.includes("FEHLER")) {
      res.writeHead(400, { "content-type": "application/json" });
      return res.end(JSON.stringify({ error: { message: "Ersatz-Modell defekt", type: "invalid_request_error" } }));
    }
    // „WERKZEUG{…}“ im Auftrag lässt das Modell genau diesen Werkzeugaufruf machen.
    const wanted = JSON.parse(body).messages?.at(-1);
    const call = wanted?.role === "user" && /WERKZEUG(\{.*\})/s.exec(typeof wanted.content === "string" ? wanted.content : (wanted.content ?? []).map((part) => part.text ?? "").join(""));
    if (call) {
      const { name, input } = JSON.parse(call[1]);
      // „SPÄTER“ gibt dem Test Zeit, bevor das Werkzeug benutzt wird; nur der Subagent selbst wartet.
      if (name === "shell" && call[1].includes("SPÄTER")) await new Promise((resolve) => setTimeout(resolve, 2_000));
      res.writeHead(200, { "content-type": "text/event-stream" });
      const base = { id: "x", object: "chat.completion.chunk", created: 1, model: "m" };
      const chunk = (data) => res.write(`data: ${JSON.stringify({ ...base, ...data })}\n\n`);
      chunk({ choices: [{ index: 0, delta: { role: "assistant", tool_calls: [{ index: 0, id: `call_${randomBytes(4).toString("hex")}`, type: "function", function: { name, arguments: JSON.stringify(input) } }] }, finish_reason: null }] });
      chunk({ choices: [{ index: 0, delta: {}, finish_reason: "tool_calls" }] });
      chunk({ choices: [], usage: { prompt_tokens: 100, completion_tokens: 20, total_tokens: 120 } });
      return res.end("data: [DONE]\n\n");
    }
    if (last.includes("LANGSAM")) await new Promise((resolve) => setTimeout(resolve, 20_000).unref());
    res.writeHead(200, { "content-type": "text/event-stream" });
    const send = (data) => res.write(`data: ${JSON.stringify({ id: "x", object: "chat.completion.chunk", created: 1, model: "m", ...data })}\n\n`);
    send({ choices: [{ index: 0, delta: { role: "assistant", content: "ok" }, finish_reason: null }] });
    send({ choices: [{ index: 0, delta: {}, finish_reason: "stop" }] });
    send({ choices: [], usage: { prompt_tokens: 100, completion_tokens: 20, total_tokens: 120 } });
    res.end("data: [DONE]\n\n");
  });
});
await new Promise((resolve) => llm.listen(0, "127.0.0.1", resolve));
// Kleiner MCP-Server mit einem Werkzeug; der zweite in der Konfiguration stürzt sofort ab.
await fs.writeFile(
  path.join(root, "mcp.mjs"),
  `import readline from "node:readline";
const results = {
  initialize: { protocolVersion: "2025-06-18", capabilities: { tools: {} }, serverInfo: { name: "probe", title: "Probe-Server", version: "1" } },
  "tools/list": { tools: [{ name: "ping", description: "Antwortet", inputSchema: { type: "object", properties: {} } }] },
  "tools/call": { content: [{ type: "text", text: "PONG" }] },
};
readline.createInterface({ input: process.stdin }).on("line", (line) => {
  const { id, method } = JSON.parse(line);
  if (id === undefined) return;
  const answer = results[method] ? { result: results[method] } : { error: { code: -32601, message: "unbekannt" } };
  process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id, ...answer }) + "\\n");
});
`,
);
await fs.writeFile(
  path.join(dir("config"), "opencode/opencode.json"),
  JSON.stringify({
    model: "ersatz/m",
    agents: { fragend: { mode: "subagent", description: "Fragt vor jedem Befehl", permissions: [{ action: "shell", resource: "*", effect: "ask" }] } },
    mcp: { servers: { probe: { type: "local", command: ["node", path.join(root, "mcp.mjs")] }, defekt: { type: "local", command: ["node", "-e", "process.exit(1)"] }, aus: { type: "local", command: ["node", "x"], disabled: true } } },
    providers: {
      ersatz: {
        package: "@opencode/ai/providers/openai-compatible",
        settings: { baseURL: `http://127.0.0.1:${llm.address().port}/v1`, apiKey: "x" },
        models: { m: { name: "m", cost: { input: 1000, output: 2000 }, limit: { context: 100_000, output: 1000 } } },
      },
    },
  }),
);

// Attrappen zum Verbinden: ein Dienst mit Schlüssel, Code und Befehl sowie ein MCP-Server mit Browser-Anmeldung.
await fs.mkdir(path.join(dir("config"), "opencode/plugins/attrappe"));
await fs.writeFile(
  path.join(dir("config"), "opencode/plugins/attrappe/index.js"),
  `export default { id: "attrappe", setup: (ctx) => ctx.integration.transform((editor) => {
  const integrationID = "attrappe";
  editor.update(integrationID, (item) => { item.name = "Attrappe"; });
  editor.method.update({ integrationID, method: { type: "key" } });
  editor.method.update({ integrationID, method: { id: "code", type: "oauth", label: "Code" }, authorize: async () => ({
    url: "https://example.invalid/anmelden", instructions: "Code holen", mode: "code",
    callback: async (code) => { if (code !== "RICHTIG") throw new Error("falscher Code " + code); return { type: "oauth", methodID: "code", access: "ATTRAPPE-CODE", refresh: "ATTRAPPE-R", expires: Date.now() + 3600000 }; },
  }) });
  editor.method.update({ integrationID, method: { id: "befehl", type: "command", label: "Befehl", command: ["sh", "-c", "echo hallo; sleep 1; echo ATTRAPPE-BEFEHL"] } });
}) };`,
);
const gate = http.createServer((req, res) => {
  let body = "";
  req.on("data", (chunk) => (body += chunk));
  req.on("end", () => {
    const origin = `http://127.0.0.1:${gate.address().port}`;
    const { pathname, searchParams } = new URL(req.url, origin);
    const json = (data, status = 200, headers = {}) => res.writeHead(status, { "content-type": "application/json", ...headers }).end(JSON.stringify(data));
    if (pathname.startsWith("/.well-known/oauth-protected-resource")) return json({ resource: `${origin}/mcp`, authorization_servers: [origin] });
    if (pathname.startsWith("/.well-known/")) {
      return json({ issuer: origin, authorization_endpoint: `${origin}/authorize`, token_endpoint: `${origin}/token`, registration_endpoint: `${origin}/register`, response_types_supported: ["code"], grant_types_supported: ["authorization_code"], code_challenge_methods_supported: ["S256"], token_endpoint_auth_methods_supported: ["none"] });
    }
    if (pathname === "/register") return json({ ...JSON.parse(body), client_id: "smoke" }, 201);
    if (pathname === "/authorize") {
      const back = new URL(searchParams.get("redirect_uri"));
      for (const [name, value] of [["code", "K"], ["state", searchParams.get("state") ?? ""], ["iss", origin]]) back.searchParams.set(name, value);
      return res.writeHead(302, { location: back.href }).end();
    }
    if (pathname === "/token") return json({ access_token: "ATTRAPPE-TOKEN", token_type: "Bearer", expires_in: 3600 });
    if (req.headers.authorization !== "Bearer ATTRAPPE-TOKEN") return json({ error: "unauthorized" }, 401, { "www-authenticate": `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource"` });
    if (req.method !== "POST") return res.writeHead(405).end();
    const { id, method } = JSON.parse(body);
    if (id === undefined) return res.writeHead(202).end();
    const result = { initialize: { protocolVersion: "2025-06-18", capabilities: { tools: {} }, serverInfo: { name: "tor", version: "1" } }, "tools/list": { tools: [] } }[method];
    return json({ jsonrpc: "2.0", id, ...(result ? { result } : { error: { code: -32601, message: "unbekannt" } }) });
  });
});
await new Promise((resolve) => gate.listen(0, "127.0.0.1", resolve));

let server = null;
let base = "";
async function start() {
  const child = spawn("opencode", ["serve", "--port", "0"], { cwd: work, env, stdio: ["ignore", "pipe", "pipe"] });
  server = child;
  base = await new Promise((resolve, reject) => {
    let log = "";
    const timer = setTimeout(() => reject(new Error("OpenCode-Server antwortet nicht")), 30_000);
    const onData = (chunk) => {
      log += chunk;
      const match = /listening on (http:\/\/[^\s]+)/.exec(log);
      if (match) {
        clearTimeout(timer);
        resolve(match[1]);
      }
    };
    child.stdout.on("data", onData);
    child.stderr.on("data", onData);
    child.once("error", reject);
    child.once("exit", (code) => reject(new Error(`OpenCode-Server beendet (Exit ${code})`)));
  });
  // Plugins werden erst nach dem Serverstart geladen.
  const deadline = Date.now() + 30_000;
  for (;;) {
    const { status, data } = await request("POST", "/api/rpc/agent-sidebar/list", { input: {} });
    if (status === 200) return;
    if (data?.type !== "rpc.unavailable" || Date.now() > deadline) {
      throw new Error(`Plugin nicht verfügbar: HTTP ${status} ${JSON.stringify(data)}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
}
async function stop(signal = "SIGTERM") {
  const child = server;
  server = null;
  if (!child || child.exitCode !== null) return;
  const done = new Promise((resolve) => child.once("exit", resolve));
  child.kill(signal);
  const timer = setTimeout(() => child.kill("SIGKILL"), 5_000);
  await done;
  clearTimeout(timer);
}
async function request(method, route, body, directory = work) {
  const url = new URL(route, base);
  url.searchParams.set("location[directory]", directory);
  const response = await fetch(url, {
    method,
    headers: {
      "content-type": "application/json",
      authorization: `Basic ${Buffer.from(`opencode:${password}`).toString("base64")}`,
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const text = await response.text();
  return { status: response.status, data: text ? JSON.parse(text) : null };
}
async function rpc(method, input = {}, locale = "de") {
  const { status, data } = await request("POST", `/api/rpc/agent-sidebar/${method}`, { input: { ...input, locale } });
  if (status !== 200) throw new Error(`${method}: HTTP ${status} ${JSON.stringify(data)}`);
  return data.output;
}
async function automations() {
  const { status, data } = await request("GET", "/api/experimental/automation");
  assert.equal(status, 200, `Automationsliste: HTTP ${status} ${JSON.stringify(data)}`);
  return data.data ?? data;
}
async function sessionExists(id) {
  const { status } = await request("GET", `/api/session/${id}`);
  assert.ok(status === 200 || status === 404, `Session ${id}: HTTP ${status}`);
  return status === 200;
}
async function step(name, run) {
  await run();
  console.log(`✓ ${name}`);
}

const agentInput = (name, extra = {}) => ({
  name,
  emoji: "🤖",
  avatar: null,
  color: "#7aa2ff",
  description: "Host-Smoke-Test",
  task: "Nichts tun",
  runPrompt: "Los",
  model: null,
  directory: null,
  preset: "readonly",
  customPermissions: { read: "allow", edit: "ask", shell: "ask", web: "allow", subagent: "ask", skill: "allow" },
  skills: [],
  customSkills: [],
  memory: "",
  routine: null,
  ...extra,
});
const routine = (prompt, enabled = true) => ({ enabled, trigger: { type: "cron", cron: "0 4 1 1 *" }, prompt });
const view = async (id) => (await rpc("list")).agents.find((item) => item.id === id);
// Welche Routine der Editor beim Öffnen gesehen hat.
const seen = async (id) => {
  const [first] = (await view(id)).routines;
  return first ? { id: first.id, routine: first } : null;
};
const targets = (list) => list.map((item) => item.action?.to?.session);

try {
  await start();
  let bot;
  let helper;
  let team;
  let teamSession;
  let memberSession;
  const chats = [];

  await step("Bot mit Skill, Memory und Routine anlegen", async () => {
    bot = await rpc("save", {
      input: agentInput("Smoke", {
        memory: "Merksatz",
        customSkills: [{ id: "probe", name: "Probe", description: "Probe", content: "Inhalt" }],
        routine: routine("Alt"),
      }),
    });
    const list = await automations();
    assert.equal(list.length, 1);
    assert.equal(list[0].id, bot.routine.automationId);
    assert.deepEqual(targets(list), [bot.sessionID]);
    assert.equal(list[0].state.agentSidebarRoutine, bot.routines[0].id);
    assert.ok(await sessionExists(bot.sessionID));
    chats.push(bot.sessionID);
  });

  await step("Routine ändern ersetzt genau eine Automation", async () => {
    const before = bot.routine.automationId;
    bot = await rpc("save", { id: bot.id, input: agentInput("Smoke", { memory: "Merksatz", routine: routine("Neu") }), routineBase: await seen(bot.id) });
    const list = await automations();
    assert.equal(list.length, 1);
    assert.notEqual(list[0].id, before);
    assert.equal(list[0].action.prompt, "Neu");
  });

  await step("Neuer Chat hängt die Routine um und behält den alten Chat", async () => {
    const result = await rpc("newChat", { id: bot.id });
    bot = await view(bot.id);
    assert.equal(bot.sessionID, result.sessionID);
    assert.deepEqual(targets(await automations()), [result.sessionID]);
    assert.deepEqual((await rpc("listChats", { id: bot.id })).chats.map((item) => item.id), chats);
    chats.push(result.sessionID);
  });

  await step("Zweite Routine: eigene Automation, zieht mit um, übersteht den Neustart, lässt sich einzeln entfernen", async () => {
    const { id, agent } = await rpc("saveRoutine", { agentId: bot.id, routine: { ...routine("Zweite"), name: "Zweite" } });
    assert.deepEqual(agent.routines.map((item) => [item.prompt, item.status]), [["Neu", "active"], ["Zweite", "active"]]);
    const { sessionID } = await rpc("newChat", { id: bot.id });
    chats.push(sessionID);
    assert.deepEqual(targets(await automations()), [sessionID, sessionID]);
    const ids = (await automations()).map((item) => item.id).sort();
    await stop();
    await start();
    assert.deepEqual((await automations()).map((item) => item.id).sort(), ids);
    bot = await view(bot.id);
    assert.deepEqual(bot.routines.map((item) => item.status), ["active", "active"]);
    assert.ok(bot.routines.every((item) => item.nextDueAt), JSON.stringify(bot.routines));
    bot = (await rpc("removeRoutine", { agentId: bot.id, routineId: id, base: bot.routines.find((item) => item.id === id) })).agent;
    assert.deepEqual((await automations()).map((item) => item.action.prompt), ["Neu"]);
  });

  await step("Memory-Konflikt wird erkannt", async () => {
    await rpc("setMemory", { id: bot.id, memory: "Zweiter Stand", base: "Merksatz" });
    await assert.rejects(rpc("setMemory", { id: bot.id, memory: "Dritter", base: "Merksatz" }), /inzwischen geändert/);
    await assert.rejects(rpc("setMemory", { id: bot.id, memory: "Dritter", base: "Merksatz" }, "en"), /has been changed in the meantime/);
    assert.equal((await rpc("get", { id: bot.id })).memory, "Zweiter Stand");
  });

  await step("Export, Import und Duplizieren ohne aktive Zweitroutine", async () => {
    const exported = await rpc("exportAgent", { id: bot.id });
    const file = path.join(work, "bot.json");
    await fs.writeFile(file, typeof exported.data === "string" ? exported.data : JSON.stringify(exported));
    helper = await rpc("importFile", { path: file });
    assert.equal(helper.routine?.enabled ?? false, false);
    const copy = await rpc("duplicate", { id: bot.id });
    assert.equal((await automations()).length, 1);
    await rpc("remove", { id: copy.id });
  });

  await step("Team mit Lead, Board und Team-Chat", async () => {
    team = await rpc("saveTeam", { input: { name: "Smoke-Team", memberIDs: [bot.id, helper.id], leadID: helper.id } });
    const { board } = await rpc("getTeamBoard", { id: team.id });
    await rpc("setTeamBoard", { id: team.id, board: "Aufgabe 1", base: board });
    assert.equal((await rpc("getTeamBoard", { id: team.id })).board.trim(), "Aufgabe 1");
    teamSession = (await rpc("teamSession", { id: team.id })).sessionID;
    assert.ok(await sessionExists(teamSession));
    memberSession = (await rpc("teamMemberSession", { id: team.id, memberId: bot.id })).sessionID;
    assert.ok(await sessionExists(memberSession));
  });

  await step("Neustart erhält alles ohne Reparaturfall oder Doppelanlage", async () => {
    const before = { bot: await view(bot.id), automations: (await automations()).map((item) => [item.id, item.state]) };
    await stop();
    await start();
    const list = await rpc("list");
    assert.deepEqual(list.repairs ?? [], []);
    const after = list.agents.find((item) => item.id === bot.id);
    assert.equal(after.sessionID, before.bot.sessionID);
    assert.equal(after.routine.automationId, before.bot.routine.automationId);
    // Die Kennung im Zustand der Automation übersteht den Neustart.
    assert.deepEqual((await automations()).map((item) => [item.id, item.state]), before.automations);
    assert.equal((await rpc("teamSession", { id: team.id })).sessionID, teamSession);
    assert.equal((await rpc("teamMemberSession", { id: team.id, memberId: bot.id })).sessionID, memberSession);
  });

  await step("Absturz nach der Löschung stellt die alte Routine genau einmal wieder her (K153) und übernimmt sie in die Liste", async () => {
    const old = await view(bot.id);
    const [live] = await automations();
    await stop();
    const stored = JSON.parse(await fs.readFile(path.join(pluginData, "agents.json"), "utf8"));
    const record = stored.agents.find((item) => item.id === bot.id);
    // Der Stand von vor der Liste: eine einzelne Routine in agents.json.
    const listed = JSON.parse(await fs.readFile(path.join(pluginData, "routines.json"), "utf8")).routines.find((item) => item.agentId === bot.id);
    assert.equal(record.routine, null);
    record.routine = { enabled: true, trigger: listed.trigger, prompt: listed.prompt, automationId: live.id, automationName: live.name };
    const snapshot = {
      sessionID: record.sessionID,
      sessionDirectory: record.sessionDirectory,
      previousSessions: record.previousSessions,
      name: record.name,
    };
    const txId = `${bot.id}-smoke`;
    await fs.mkdir(path.join(pluginData, "routine-journals"), { recursive: true });
    await start();
    // Der laufende Server hat noch kein Journal gesehen; Löschung und Journal bilden den Absturz nach.
    const removed = await request("DELETE", `/api/experimental/automation/${live.id}`);
    assert.ok(removed.status < 300, `Automation löschen: HTTP ${removed.status}`);
    await stop();
    await fs.rm(path.join(pluginData, "routines.json"));
    await fs.writeFile(path.join(pluginData, "agents.json"), JSON.stringify(stored));
    await fs.writeFile(
      path.join(pluginData, "routine-journals", `${txId}.json`),
      JSON.stringify({
        version: 3,
        txId,
        agentId: bot.id,
        createdAt: Date.now(),
        oldRecord: { ...snapshot, routine: record.routine },
        newRecord: { ...snapshot, routine: { ...record.routine, prompt: "Abgebrochen", automationId: null } },
        oldAutomationId: live.id,
        newAutomationId: null,
        createdRecord: null,
        recoveredOldAutomationId: null,
        abortGuard: true,
        deleteStarted: true,
      }),
    );
    await start();
    bot = await view(bot.id);
    const list = await automations();
    assert.equal(list.length, 1);
    assert.equal(list[0].id, bot.routine.automationId);
    assert.notEqual(list[0].id, live.id);
    assert.equal(list[0].action.prompt, old.routine.prompt);
    // Angelegt vom alten Code, also ohne Kennung der Liste, und trotzdem übernommen.
    assert.match(list[0].state.agentSidebarCreateId, /^aut-create-/);
    const saved = JSON.parse(await fs.readFile(path.join(pluginData, "agents.json"), "utf8")).agents.find((item) => item.id === bot.id);
    assert.equal(saved.routine, null);
    await stop();
    await start();
    bot = await view(bot.id);
    assert.deepEqual(bot.routines.map((item) => [item.automationId, item.status]), [[list[0].id, "active"]]);
    assert.deepEqual((await automations()).map((item) => item.id), [list[0].id]);
    assert.deepEqual(await fs.readdir(path.join(pluginData, "routine-journals")), []);
  });

  await step("Zwei offene Ordner teilen sich denselben Stand", async () => {
    const other = dir("other");
    await fs.mkdir(other);
    const inOther = async (method, input = {}) => {
      const deadline = Date.now() + 30_000;
      for (;;) {
        const { status, data } = await request("POST", `/api/rpc/agent-sidebar/${method}`, { input }, other);
        if (status === 200) return data.output;
        if (data?.type !== "rpc.unavailable" || Date.now() > deadline) {
          throw new Error(`${method}: HTTP ${status} ${JSON.stringify(data)}`);
        }
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
    };
    const count = (await rpc("list")).agents.length;
    assert.equal((await inOther("list")).agents.length, count);
    const second = await inOther("save", { input: agentInput("Zweiter Ordner") });
    const first = await rpc("save", { input: agentInput("Erster Ordner") });
    assert.equal((await inOther("list")).agents.length, count + 2);
    const disk = JSON.parse(await fs.readFile(path.join(pluginData, "agents.json"), "utf8")).agents.map((x) => x.id);
    assert.ok(disk.includes(first.id) && disk.includes(second.id));
    await inOther("remove", { id: first.id });
    await rpc("remove", { id: second.id });
    assert.equal((await inOther("list")).agents.length, count);
  });

  await step("Lead löschen übergibt den Team-Chat", async () => {
    await rpc("remove", { id: helper.id });
    const [remaining] = (await rpc("list")).teams;
    assert.deepEqual(remaining.memberIDs, [bot.id]);
    assert.ok(await sessionExists(teamSession));
  });

  await step("Team und Bot löschen räumt Chats und Automation auf", async () => {
    await rpc("removeTeam", { id: team.id });
    assert.equal(await sessionExists(teamSession), false);
    assert.equal(await sessionExists(memberSession), false);
    await rpc("remove", { id: bot.id });
    assert.deepEqual(await automations(), []);
    assert.equal(await sessionExists(bot.sessionID), false);
    const list = await rpc("list");
    assert.deepEqual([list.agents, list.teams, list.repairs ?? []], [[], [], []]);
  });

  await step("Integrationen: MCP-Server und Dienste mit Status, je Ordner", async () => {
    let view;
    const until = Date.now() + 20_000;
    do view = await rpc("listIntegrations");
    while (view.servers.some((item) => item.status === "pending") && Date.now() < until && (await new Promise((resolve) => setTimeout(resolve, 200)), true));
    assert.deepEqual([view.serversError, view.servicesError], [null, null]);
    assert.deepEqual(view.servers.map((item) => [item.name, item.title, item.status]), [["aus", null, "disabled"], ["defekt", null, "failed"], ["probe", "Probe-Server", "connected"]]);
    assert.ok(view.servers[1].error);
    assert.ok(view.available > 0);
    const other = dir("eigener-mcp");
    await fs.mkdir(other);
    await fs.writeFile(path.join(other, "opencode.json"), JSON.stringify({ mcp: { servers: { nurhier: { type: "local", command: ["node", "x"], disabled: true } } } }));
    assert.ok((await rpc("listIntegrations", { directory: other })).servers.some((item) => item.name === "nurhier"));
  });

  await step("MCP-Server je Bot: erlaubt, gesperrt, später hinzugefügt", async () => {
    const use = async (bot, code, locale = "de") => {
      const { sessionID } = await rpc("newChat", { id: bot.id }, locale);
      await request("POST", `/api/session/${sessionID}/prompt`, { text: `WERKZEUG${JSON.stringify({ name: "execute", input: { code } })}` });
      for (const until = Date.now() + 20_000; Date.now() < until; await new Promise((resolve) => setTimeout(resolve, 200))) {
        const { data } = await request("GET", `/api/session/${sessionID}/context`);
        const messages = data?.data ?? data;
        if (!Array.isArray(messages)) continue;
        const state = messages.flatMap((item) => item.content ?? []).find((part) => part?.type === "tool")?.state;
        if (state?.status === "completed" || state?.status === "error") return JSON.stringify([state.content, state.error]);
      }
      throw new Error("Werkzeug wurde nicht ausgeführt");
    };
    const make = (name, preset, mcpServers) => rpc("save", { input: agentInput(name, { preset, mcpServers }) });
    const ping = "return await tools.probe.ping({})";
    const [chosen, none, free, usual] = [await make("Gewählt", "balanced", ["probe"]), await make("Keine", "autonomous", []), await make("Frei", "autonomous", null), await make("Üblich", "balanced", null)];
    const catalog = `return search({ namespace: "agent_sidebar" }).items.map(item => item.description)`;
    assert.match(await use(free, catalog, "en"), /Read or update this agent's persistent memory/);
    assert.match(await use(free, catalog, "de"), /Lies oder aktualisiere dein dauerhaftes Gedächtnis/);
    assert.match(await use(chosen, ping), /PONG/);
    assert.match(await use(free, ping), /PONG/);
    assert.doesNotMatch(await use(none, ping), /PONG/);
    assert.doesNotMatch(await use(usual, ping), /PONG/);
    // Fragt OpenCode bei einem Werkzeug nach, steht das in der Zentrale: hier das Senden mit fetch aus Code Mode.
    const asking = use(chosen, `return (await fetch("${base}/api/health", { method: "POST" })).status`);
    let open = [];
    for (const until = Date.now() + 10_000; open.length === 0; await new Promise((resolve) => setTimeout(resolve, 100))) {
      assert.ok(Date.now() < until);
      open = (await rpc("listRequests")).requests.filter((item) => item.agentId === chosen.id);
    }
    assert.equal(open[0].action, "webfetch");
    await rpc("replyPermission", { sessionID: open[0].sessionID, id: open[0].id, token: open[0].token, decision: "reject" });
    await asking;
    // Ein Server, den beim Anlegen der Regeln noch niemand kannte.
    const added = await request("PUT", "/api/experimental/mcp/neu", { config: { type: "local", command: ["node", path.join(root, "mcp.mjs")] } });
    assert.ok(added.status < 300, JSON.stringify(added.data));
    const isConnected = async () => (await request("GET", "/api/mcp")).data.data.some((item) => item.name === "neu" && item.status.status === "connected");
    for (const until = Date.now() + 10_000; !(await isConnected()); await new Promise((resolve) => setTimeout(resolve, 100))) assert.ok(Date.now() < until);
    assert.match(await use(none, "return await tools.neu.ping({})"), /darf diesen MCP-Server nicht|may not use this MCP server/);
    assert.match(await use(none, "return await tools.neu.ping({})"), /Unknown tool/);
    assert.match(await use(free, "return await tools.neu.ping({})"), /PONG/);
    await request("DELETE", "/api/experimental/mcp/neu");
    // Ein Server, den es nur im Arbeitsordner des Bots gibt.
    const own = dir("nur-hier");
    await fs.mkdir(own);
    await fs.writeFile(path.join(own, "opencode.json"), JSON.stringify({ mcp: { servers: { fern: { type: "local", command: ["node", path.join(root, "mcp.mjs")] } } } }));
    const away = await rpc("save", { input: agentInput("Woanders", { preset: "autonomous", mcpServers: [], directory: own }) });
    const there = await rpc("save", { input: agentInput("Dort", { preset: "balanced", mcpServers: ["fern"], directory: own }) });
    for (const until = Date.now() + 20_000; !(await request("GET", "/api/mcp", undefined, own)).data.data.some((item) => item.name === "fern" && item.status.status === "connected"); await new Promise((resolve) => setTimeout(resolve, 100))) assert.ok(Date.now() < until);
    assert.match(await use(away, "return await tools.fern.ping({})"), /darf diesen MCP-Server nicht|may not use this MCP server/);
    assert.match(await use(there, "return await tools.fern.ping({})"), /PONG/);
    for (const bot of [away, there]) await rpc("remove", { id: bot.id });
    for (const bot of [chosen, none, free, usual]) await rpc("remove", { id: bot.id });
  });

  await step("Dienste verbinden und trennen, MCP-Server an- und abschalten (Code der Oberfläche)", async () => {
    // Der echte Verbindungscode aus gui/, nur Fenster und Browser sind ersetzt.
    registerHooks({ resolve: (name, context, next) => next(name.startsWith(".") && context.parentURL?.includes("/src/") ? name.replace(/\.js$/, ".ts") : name, context) });
    const { createConnector } = await import("../src/gui/connect.ts");
    const { useI18n } = await import("../src/gui/i18n.ts");
    useI18n({ T: (key, args) => key.replace(/\{\{(\w+)\}\}/g, (_, name) => args?.[name]), Locale: () => "en" });
    const log = [];
    const answers = {};
    const connector = createConnector({
      request: async (method, route, body, directory) => {
        const { status, data } = await request(method, route, body, directory);
        return { ok: status < 300, status, json: data };
      },
      openExternal: (url) => void (url.startsWith("http://127.0.0.1") ? fetch(url) : log.push(["Browser", url])),
      select: async ({ options }) => options.find((item) => item.label === answers.select)?.value ?? null,
      prompt: async () => answers.prompt,
      confirm: async () => true,
      wait: () => new Promise((resolve) => setTimeout(resolve, 100)),
      changed: () => undefined,
      done: (_, title, name) => log.push([title, name]),
      failed: (message) => log.push(["Fehler", message]),
    });
    const view = () => rpc("listIntegrations");
    const fake = async () => (await view()).services.find((item) => item.id === "attrappe")?.accounts ?? [];
    const settled = async (count) => {
      for (const until = Date.now() + 15_000; log.length < count; await new Promise((resolve) => setTimeout(resolve, 50))) assert.ok(Date.now() < until, JSON.stringify([log, connector.attempt()]));
    };
    const way = (select, prompt) => Object.assign(answers, { select, prompt });
    way("API key", "  ");
    await connector.connect("attrappe", work);
    assert.deepEqual(await fake(), []);
    way("API key", "sk-ATTRAPPE");
    await connector.connect("attrappe", work);
    assert.deepEqual((await fake()).map((item) => item.kind), ["key"]);
    const drop = async () => {
      for (const account of await fake()) await connector.disconnect("Attrappe", account, work);
      assert.deepEqual(await fake(), []);
      log.length = 0;
    };
    await drop();
    way("Code", "FALSCH");
    await connector.connect("attrappe", work);
    assert.deepEqual(log, [["Browser", "https://example.invalid/anmelden"]]);
    await connector.enterCode().catch((error) => log.push(["abgelehnt", error.message]));
    await settled(2);
    console.log("  Falscher Code:", JSON.stringify(log[1]), "Versuch offen:", !!connector.attempt());
    assert.ok(!log[1][1].includes("FALSCH"));
    await connector.cancel();
    log.length = 0;
    way("Code", "RICHTIG");
    await connector.connect("attrappe", work);
    await connector.enterCode();
    await settled(2);
    assert.deepEqual(log[1], ["Connected", "Attrappe"]);
    assert.deepEqual((await fake()).map((item) => item.kind), ["oauth"]);
    await drop();
    way("Befehl");
    await connector.connect("attrappe", work);
    await settled(1);
    assert.deepEqual(log, [["Connected", "Attrappe"]]);
    await drop();

    const status = async (name) => (await view()).servers.find((item) => item.name === name);
    const becomes = async (name, wanted) => {
      for (const until = Date.now() + 10_000; (await status(name))?.status !== wanted; await new Promise((resolve) => setTimeout(resolve, 100))) assert.ok(Date.now() < until, JSON.stringify(await status(name)));
    };
    await request("PUT", "/api/experimental/mcp/tor", { config: { type: "remote", url: `http://127.0.0.1:${gate.address().port}/mcp` } });
    await becomes("tor", "needs_auth");
    await connector.connect((await status("tor")).integrationId, work);
    await becomes("tor", "connected");
    await settled(1);
    const [account] = (await status("tor")).accounts;
    await connector.disconnect("tor", account, work);
    await becomes("tor", "needs_auth");
    await request("DELETE", "/api/experimental/mcp/tor");
    await connector.switchServer("probe", false, work);
    await becomes("probe", "disabled");
    await connector.switchServer("probe", true, work);
    await becomes("probe", "connected");
    // Kein Zugangsdatum darf beim Plugin landen.
    for (const file of await fs.readdir(pluginData, { recursive: true, withFileTypes: true })) {
      if (file.isFile()) assert.ok(!(await fs.readFile(path.join(file.parentPath, file.name))).includes("ATTRAPPE"), file.name);
    }
  });

  const runsOf = async (agentId) => {
    const { runs, error, interrupted, unreachable } = await rpc("listRuns", { agentId });
    assert.deepEqual([error, interrupted, unreachable], [null, false, []]);
    return runs;
  };
  const waitForRun = async (agentId, count, outcome) => {
    const deadline = Date.now() + 15_000;
    for (;;) {
      const runs = await runsOf(agentId);
      if (runs.length === count && runs[0].outcome === outcome) return runs[0];
      if (Date.now() > deadline) throw new Error(`Lauf ${count} (${outcome}) fehlt: ${JSON.stringify(runs)}`);
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  };
  await step("Sprachwechsel aktualisiert die Agentenanweisungen im echten Host", async () => {
    const bot = await rpc("save", { input: agentInput("Sprache") });
    for (const [locale, marker] of [["en", "CHECK_EN"], ["de", "CHECK_DE"]]) {
      await rpc("newChat", { id: bot.id }, locale);
      await rpc("run", { id: bot.id, prompt: marker }, locale);
      for (const until = Date.now() + 10_000; !instructionChecks.has(marker); await new Promise((resolve) => setTimeout(resolve, 100))) {
        assert.ok(Date.now() < until, `Anfrage fehlt: ${marker}`);
      }
      assert.equal(instructionChecks.get(marker), true, marker);
      await waitForRun(bot.id, locale === "en" ? 1 : 2, "succeeded");
    }
    await rpc("remove", { id: bot.id });
  });
  await step("Geänderte Dateien starten genau einen Lauf, die eigenen Änderungen des Bots keinen", async () => {
    const watched = dir("beobachtet");
    await fs.mkdir(path.join(watched, "docs"), { recursive: true });
    const watcher = await rpc("save", { input: agentInput("Wächter", { preset: "autonomous", directory: watched }) });
    const before = (await automations()).length;
    // Von Hand gestartet, ändert der Bot in seinem Lauf selbst eine beobachtete Datei. Das ist der erste Start,
    // also hält ihn auch kein Mindestabstand auf.
    const files = { enabled: true, name: "Bei Änderung", trigger: { type: "files", patterns: ["docs"] }, prompt: "Prüfe" };
    const writing = `WERKZEUG${JSON.stringify({ name: "write", input: { path: path.join(watched, "docs/antwort.md"), content: "neu" } })}`;
    const { id, agent } = await rpc("saveRoutine", { agentId: watcher.id, routine: { ...files, prompt: writing } });
    assert.equal((await automations()).length, before);
    await rpc("startRoutine", { agentId: watcher.id, routineId: id, base: agent.routines[0] });
    await waitForRun(watcher.id, 1, "succeeded");
    assert.equal(await fs.readFile(path.join(watched, "docs/antwort.md"), "utf8"), "neu");
    await new Promise((resolve) => setTimeout(resolve, 8_000));
    assert.equal((await runsOf(watcher.id)).length, 1);

    const [current] = (await rpc("list")).agents.find((item) => item.id === watcher.id).routines;
    await rpc("saveRoutine", { agentId: watcher.id, routineId: id, routine: files, base: current });
    for (const name of ["egal.txt", "docs/a.md", "docs/b.md"]) await fs.writeFile(path.join(watched, name), "x");
    assert.equal((await waitForRun(watcher.id, 2, "succeeded")).trigger, "routine");
    const { sessionID, routines: after } = (await rpc("list")).agents.find((item) => item.id === watcher.id);
    assert.deepEqual([after[0].status, after[0].error], ["active", null]);
    const context = await request("GET", `/api/session/${sessionID}/context`);
    const task = (context.data.data ?? context.data).findLast((item) => item.type === "synthetic");
    assert.match(task.text, /^Prüfe\n\n.*\n- "docs\/a\.md"\n- "docs\/b\.md"$/);
    await rpc("remove", { id: watcher.id });
  });

  await step("Ein Tippfehler im Zeitplan lässt die Routine stehen, ein gescheiterter Lauf ist an ihr zu sehen", async () => {
    const reporter = await rpc("save", { input: agentInput("Reporter") });
    const daily = { ...routine("FEHLER"), name: "Bericht" };
    const { id, agent } = await rpc("saveRoutine", { agentId: reporter.id, routine: daily });
    const [first] = agent.routines;
    for (const trigger of [{ type: "cron", cron: "99 9 * * *" }, { type: "every", every: "2 Stunden" }]) {
      await assert.rejects(rpc("saveRoutine", { agentId: reporter.id, routineId: id, routine: { ...daily, trigger }, base: first }), /Cron-Ausdruck|Intervall/);
    }
    assert.ok((await automations()).some((item) => item.id === first.automationId));
    // Was nur OpenCode als falsch erkennt, wird rückgängig gemacht.
    await assert.rejects(rpc("saveRoutine", { agentId: reporter.id, routineId: id, routine: { ...daily, trigger: { type: "cron", cron: "0 9 * FOO *" } }, base: first }), /nimmt diese Routine so nicht an/);
    const [restored] = (await view(reporter.id)).routines;
    assert.deepEqual([restored.status, restored.trigger], ["active", first.trigger]);
    Object.assign(first, restored);
    // Was hier als richtig gilt, nimmt auch OpenCode an.
    for (const trigger of [{ type: "cron", cron: "*/5 0-6,22 1,15 * MON-FRI", tz: "Europe/Berlin" }, { type: "every", every: "90 seconds" }, { type: "every", every: "1 day" }]) {
      const added = await rpc("saveRoutine", { agentId: reporter.id, routine: { ...daily, trigger } });
      const entry = added.agent.routines.find((item) => item.id === added.id);
      assert.deepEqual([entry.status, entry.error], ["active", null], JSON.stringify(trigger));
      await rpc("removeRoutine", { agentId: reporter.id, routineId: added.id, base: entry });
    }
    assert.equal((await request("POST", `/api/experimental/automation/${first.automationId}/run`, {})).status, 200);
    assert.equal((await waitForRun(reporter.id, 1, "failed")).trigger, "routine");
    const deadline = Date.now() + 10_000;
    while ((await view(reporter.id)).routines[0].lastOutcome !== "failed") {
      if (Date.now() > deadline) throw new Error(JSON.stringify((await view(reporter.id)).routines));
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    await rpc("remove", { id: reporter.id });
  });

  const waitForRequests = async (count) => {
    const deadline = Date.now() + 15_000;
    for (;;) {
      const { requests, incomplete } = await rpc("listRequests");
      assert.equal(incomplete, false);
      if (requests.length === count) return requests;
      if (Date.now() > deadline) throw new Error(`${count} offene Anfragen erwartet: ${JSON.stringify(requests)}`);
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  };
  const tool = (name, input) => `WERKZEUG${JSON.stringify({ name, input })}`;

  await step("Freigaben aus anderen Ordnern und Subagenten lassen sich beantworten", async () => {
    const other = dir("other");
    const asker = await rpc("save", { input: agentInput("Frager", { preset: "cautious", directory: other }) });
    const exists = (name) => fs.access(path.join(other, name)).then(() => true, () => false);
    const ask = async (prompt) => {
      await rpc("run", { id: asker.id, prompt });
      const [open] = await waitForRequests(1);
      assert.deepEqual([open.type, open.agentId, open.name], ["permission", asker.id, "Frager"]);
      return open;
    };
    const answer = async (open, decision) => {
      await rpc("replyPermission", { sessionID: open.sessionID, id: open.id, token: open.token, decision });
      await waitForRequests(0);
    };
    const inputOf = (open, name) => open.input?.find((item) => item.name === name)?.value;
    const shell = (command) => tool("shell", { command, description: "Probe" });

    const first = await ask(shell("touch a.txt && echo fertig > b.txt"));
    assert.deepEqual([first.reviewable, first.directory, inputOf(first, "command")], [true, other, "touch a.txt && echo fertig > b.txt"]);
    await assert.rejects(rpc("replyPermission", { sessionID: first.sessionID, id: first.id, token: "falsch", decision: "once" }), /hat sich geändert/);
    assert.deepEqual(first.save, ["touch *", "echo *"]);
    assert.equal(await exists("a.txt"), false);
    await answer(first, "once");
    await waitForRun(asker.id, 1, "succeeded");
    assert.equal(await exists("a.txt"), true);
    await assert.rejects(rpc("replyPermission", { sessionID: first.sessionID, id: first.id, token: first.token, decision: "once" }), /nicht mehr offen/);

    const edit = await ask(tool("write", { path: path.join(other, "c.txt"), content: "neu" }));
    assert.deepEqual([edit.reviewable, edit.files[0].file], [true, "c.txt"]);
    assert.match(edit.files[0].patch, /\+neu/);
    await answer(edit, "reject");
    assert.equal((await waitForRun(asker.id, 2, "interrupted")).reason, "user");
    assert.equal(await exists("c.txt"), false);

    // Bei einer Suche in geschützten Dateien muss die Dateiauswahl sichtbar sein, denn sie ist der Grund der Nachfrage.
    await fs.writeFile(path.join(other, ".env"), "GEHEIM=1");
    const search = await ask(tool("grep", { pattern: "GEHEIM", include: ".env" }));
    assert.deepEqual([search.action, search.reviewable, inputOf(search, "include")], ["grep", true, ".env"]);
    await answer(search, "reject");
    await waitForRun(asker.id, 3, "interrupted");

    // „Einmal“ hat nichts gespeichert, „Immer“ gilt für das ganze Projekt, also auch für andere Bots.
    await answer(await ask(shell("touch d.txt")), "always");
    await waitForRun(asker.id, 4, "succeeded");
    const second = await rpc("save", { input: agentInput("Nachbar", { preset: "cautious", directory: other }) });
    await rpc("run", { id: second.id, prompt: shell("touch e.txt") });
    await waitForRun(second.id, 1, "succeeded");
    assert.equal(await exists("e.txt"), true);
    await rpc("remove", { id: second.id });

    const start = await ask(tool("subagent", { agent: "fragend", description: "Teil", prompt: shell("mkdir unter") }));
    assert.deepEqual([start.action, start.subagent], ["subagent", false]);
    await rpc("replyPermission", { sessionID: start.sessionID, id: start.id, token: start.token, decision: "once" });
    const deadline = Date.now() + 15_000;
    let inner;
    while (inner?.subagent !== true) {
      if (Date.now() > deadline) throw new Error("Freigabe des Subagenten fehlt");
      [inner] = (await rpc("listRequests")).requests;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    assert.notEqual(inner.sessionID, start.sessionID);
    assert.deepEqual([inner.agentId, inner.reviewable, inputOf(inner, "command")], [asker.id, true, "mkdir unter"]);
    await answer(inner, "once");

    // Der eingebaute Subagent „general“ darf von sich aus alles, für einen Bot aber nur, was dieser darf.
    const free = dir("free");
    await fs.mkdir(free, { recursive: true });
    await fs.writeFile(path.join(free, ".env"), "GEHEIM=1");
    await fs.writeFile(path.join(free, "offen.txt"), "GEHEIM steht woanders");
    const made = (name) => fs.access(path.join(free, name)).then(() => true, () => false);
    const viaGeneral = (prompt) => tool("subagent", { agent: "general", description: "Teil", prompt });
    const rights = (shellEffect) => ({ preset: "custom", customPermissions: { read: "allow", edit: "allow", shell: shellEffect, web: "allow", subagent: "allow", skill: "allow" }, directory: free });
    const children = async (sessionID) => {
      const { data } = await request("GET", "/api/session?limit=100", undefined, free);
      return (data.data ?? data).filter((item) => item.parentID === sessionID);
    };
    /** Wartet, bis der jüngste Subagent fertig ist, und liefert, was er zuletzt gesehen hat. */
    const finished = async (sessionID, count) => {
      const deadline = Date.now() + 15_000;
      for (;;) {
        const all = (await children(sessionID)).sort((a, b) => b.time.created - a.time.created);
        if (all.length === count && all[0].time.idle && all[0].time.idle >= (all[0].time.busy ?? 0)) {
          return JSON.stringify((await request("GET", `/api/session/${all[0].id}/message`, undefined, free)).data);
        }
        if (Date.now() > deadline) throw new Error(`Subagent ${count} wird nicht fertig: ${JSON.stringify(all)}`);
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    };
    const strict = await rpc("save", { input: agentInput("Streng", rights("deny")) });
    const denied = await rpc("run", { id: strict.id, prompt: viaGeneral(shell("touch verboten.txt")) });
    assert.match(await finished(denied.sessionID, 1), /Permission denied|not allowed|darf das nicht/);
    assert.equal(await made("verboten.txt"), false);
    // Der Bot zählt vom Start des Subagenten an, auch wenn der Chat danach den Agenten wechselt.
    await rpc("run", { id: strict.id, prompt: viaGeneral(tool("shell", { command: "touch gewechselt.txt", description: "SPÄTER" })) });
    const limit = Date.now() + 10_000;
    while ((await children(denied.sessionID)).length < 2) {
      if (Date.now() > limit) throw new Error("Zweiter Subagent fehlt");
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
    const switched = await request("POST", `/api/session/${denied.sessionID}/agent`, { agent: "build" }, free);
    assert.ok(switched.status < 300, `Agentenwechsel: HTTP ${switched.status} ${JSON.stringify(switched.data)}`);
    assert.equal((await request("GET", `/api/session/${denied.sessionID}`, undefined, free)).data.data.agent, "build");
    await finished(denied.sessionID, 2);
    assert.equal(await made("gewechselt.txt"), false);
    await request("POST", `/api/session/${denied.sessionID}/agent`, { agent: strict.id }, free);
    await rpc("remove", { id: strict.id });

    const careful = await rpc("save", { input: agentInput("Nachfrager", rights("ask")) });
    const run = await rpc("run", { id: careful.id, prompt: viaGeneral(shell("cp offen.txt eins.txt")) });
    const [copy] = await waitForRequests(1);
    assert.deepEqual([copy.action, copy.subagent, copy.agentId, await made("eins.txt")], ["shell", true, careful.id, false]);
    await answer(copy, "always");
    await finished(run.sessionID, 1);
    assert.equal(await made("eins.txt"), true);
    // „Immer“ gilt auch für den nächsten Subagenten: keine zweite Frage.
    await rpc("run", { id: careful.id, prompt: viaGeneral(shell("cp offen.txt zwei.txt")) });
    await finished(run.sessionID, 2);
    assert.equal(await made("zwei.txt"), true);
    await rpc("remove", { id: careful.id });

    // Suchtreffer in geschützten Dateien bleiben auch über einen Subagenten verborgen.
    const seeker = await rpc("save", { input: agentInput("Sucher", { preset: "autonomous", directory: free }) });
    const seek = await rpc("run", { id: seeker.id, prompt: viaGeneral(tool("grep", { pattern: "GEHEIM" })) });
    const broad = await finished(seek.sessionID, 1);
    assert.ok(broad.includes("steht woanders") && !broad.includes("GEHEIM=1"), broad.slice(0, 2000));
    await rpc("run", { id: seeker.id, prompt: viaGeneral(tool("grep", { pattern: "GEHEIM", include: ".env" })) });
    const [secret] = await waitForRequests(1);
    assert.deepEqual([secret.action, secret.subagent], ["grep", true]);
    await answer(secret, "always");
    assert.ok((await finished(seek.sessionID, 2)).includes("GEHEIM=1"), "bestätigte Suche");
    // Geschützte Dateien sind die Ausnahme: Danach wird trotz „Immer“ jedes Mal gefragt.
    await rpc("run", { id: seeker.id, prompt: viaGeneral(tool("grep", { pattern: "GEHEIM", include: ".env" })) });
    await answer((await waitForRequests(1))[0], "once");
    await finished(seek.sessionID, 3);
    // Was der Bot ohne Nachfrage darf, darf auch sein Subagent.
    await rpc("run", { id: seeker.id, prompt: viaGeneral(shell("mkdir frei")) });
    await finished(seek.sessionID, 4);
    assert.equal(await made("frei"), true);
    await rpc("remove", { id: seeker.id });

    const { sessionID } = first;
    const form = await request("POST", `/api/session/${sessionID}/form`, { title: "Welche Farbe?", fields: [{ key: "farbe", type: "string" }] }, other);
    assert.equal(form.status, 200, JSON.stringify(form.data));
    const [question] = await waitForRequests(1);
    assert.deepEqual([question.type, question.title, question.sessionID], ["form", "Welche Farbe?", sessionID]);
    await request("DELETE", `/api/session/${sessionID}/form/${question.id}`, undefined, other);
    await waitForRequests(0);
    await rpc("remove", { id: asker.id });
  });

  const runner = await rpc("save", { input: agentInput("Läufer", { routine: routine("Routine") }) });

  await step("Lauf erscheint mit Auslöser, Zeiten, Tokens und Kosten in der Historie", async () => {
    const { sessionID } = await rpc("run", { id: runner.id });
    const first = await waitForRun(runner.id, 1, "succeeded");
    assert.deepEqual([first.kind, first.trigger, first.name, first.sessionID], ["agent", "manual", "Läufer", sessionID]);
    assert.ok(first.ended >= first.started && Date.now() - first.started < 60_000);
    assert.ok(first.usage.input >= 100 && first.usage.cost > 0, JSON.stringify(first.usage));
    await rpc("run", { id: runner.id });
    const second = await waitForRun(runner.id, 2, "succeeded");
    assert.deepEqual([second.usage.input, second.usage.output, second.usage.cost], [100, 20, 0.14]);
  });

  await step("Routine, Fehler und Abbruch werden erkannt", async () => {
    const [automation] = await automations();
    // Wie die Oberfläche: erst bestätigen lassen, dann bedienen.
    const [routine] = (await view(runner.id)).routines;
    const confirm = (expected) => rpc("confirmRoutine", { agentId: runner.id, routineId: routine.id, automationId: automation.id, status: expected });
    await confirm("active");
    assert.equal((await request("POST", `/api/experimental/automation/${automation.id}/pause`, {})).status, 200);
    await assert.rejects(confirm("active"));
    await confirm("paused");
    assert.equal((await request("POST", `/api/experimental/automation/${automation.id}/resume`, {})).status, 200);
    await confirm("active");
    const { status } = await request("POST", `/api/experimental/automation/${automation.id}/run`, {});
    assert.equal(status, 200);
    assert.equal((await waitForRun(runner.id, 3, "succeeded")).trigger, "routine");
    // Auch ein Lauf ändert die Kennung nicht; daran erkennt das Plugin seine Automationen wieder.
    const ran = (await automations()).find((item) => item.id === automation.id);
    assert.ok(ran.lastRunAt, JSON.stringify(ran));
    assert.match(ran.state.agentSidebarRoutine, /^routine-/);
    assert.deepEqual(ran.state, automation.state);
    await rpc("run", { id: runner.id, prompt: "FEHLER" });
    const { error } = await waitForRun(runner.id, 4, "failed");
    assert.ok(error && !error.includes("Ersatz-Modell"), String(error));
    console.log(`  Fehlerart: ${error}`);
    await rpc("run", { id: runner.id, prompt: "LANGSAM" });
    await waitForRun(runner.id, 5, "running");
    await rpc("stop", { id: runner.id });
    assert.equal((await waitForRun(runner.id, 5, "interrupted")).reason, "user");
  });

  await step("Limits stoppen Läufe samt Subagenten und verhindern neue Starts", async () => {
    const other = dir("other");
    await fs.writeFile(path.join(other, "bremse.txt"), "LANGSAM");
    // Ein Schritt braucht 120 Tokens. Der Schritt nach dem Lesen dauert lange, dort muss der Abbruch kommen.
    const slow = tool("read", { path: path.join(other, "bremse.txt") });
    const limited = await rpc("save", { input: agentInput("Begrenzt", { directory: other, routine: routine("LANGSAM") }) });
    const set = (limits) => rpc("setLimits", { agentId: limited.id, limits });
    const active = async (id) => {
      const { data } = await request("GET", `/api/session/${id}`);
      const { busy, idle } = (data.data ?? data).time;
      return !(idle >= busy);
    };
    await set({ runTokens: 100 });
    const { sessionID } = await rpc("run", { id: limited.id, prompt: slow });
    const stopped = await waitForRun(limited.id, 1, "interrupted");
    assert.equal(stopped.reason, "limit-runTokens");
    assert.ok(stopped.ended - stopped.started < 10_000);
    assert.equal(await active(sessionID), false);

    // Der Bot allein bleibt unter dem Limit, erst mit dem Subagenten im Hintergrund ist es erreicht.
    await set({ runTokens: 300 });
    await rpc("save", { id: limited.id, input: agentInput("Begrenzt", { directory: other, preset: "autonomous", routine: routine("LANGSAM") }), routineBase: await seen(limited.id) });
    const parent = await rpc("run", { id: limited.id, prompt: tool("subagent", { agent: "fragend", description: "Teil", prompt: slow }) });
    const deadline = Date.now() + 10_000;
    let subagent;
    while (subagent?.outcome !== "interrupted") {
      if (Date.now() > deadline) throw new Error(`Der Subagent wurde nicht gestoppt: ${JSON.stringify(subagent)}`);
      await new Promise((resolve) => setTimeout(resolve, 100));
      const { data } = await request("GET", `/api/session?parentID=${parent.sessionID}`, undefined, other);
      [subagent] = (data.data ?? data).filter((item) => item.parentID === parent.sessionID);
    }
    assert.equal(subagent.tokens.input, 100);
    // OpenCode meldet dem Bot das Ende des Subagenten; das kann einen weiteren Lauf auslösen.
    await new Promise((resolve) => setTimeout(resolve, 1500));

    // Ein Knopfdruck startet nichts mehr, eine Routine wird gleich gestoppt.
    const { used } = await rpc("getLimits", { agentId: limited.id });
    const count = (await runsOf(limited.id)).length;
    console.log(`  Heute gezählt: ${JSON.stringify(used)}, Läufe in der Historie: ${count}`);
    assert.equal(used.runs, count);
    // Der Subagent (120) steht nicht in der Historie des Bots.
    assert.equal(used.tokens, (await runsOf(limited.id)).reduce((sum, run) => sum + run.usage.input + run.usage.output, 120));
    await set({ dayRuns: count });
    await assert.rejects(rpc("run", { id: limited.id }), /Die Zahl der Läufe für heute ist erreicht/);
    assert.equal((await runsOf(limited.id)).length, count);
    const target = (await automations()).find((item) => JSON.stringify(item).includes("LANGSAM"));
    assert.equal((await request("POST", `/api/experimental/automation/${target.id}/run`, {}, other)).status, 200);
    const routineRun = await waitForRun(limited.id, count + 1, "interrupted");
    assert.deepEqual([routineRun.trigger, routineRun.reason], ["routine", "limit-dayRuns"]);
    await set({});
    await rpc("run", { id: limited.id });
    await waitForRun(limited.id, count + 2, "succeeded");
    await rpc("remove", { id: limited.id });

    // Beim Team zählt das Mitglied mit, und beide werden gestoppt. Der Lead steht noch bei 0, solange er wartet.
    const lead = await rpc("save", { input: agentInput("Leitung", { directory: other, preset: "autonomous" }) });
    const member = await rpc("save", { input: agentInput("Mitglied", { directory: other }) });
    const group = await rpc("saveTeam", { input: { name: "Begrenzt", emoji: "👥", color: "#7aa2ff", description: "", goal: "Ziel", memberIDs: [lead.id, member.id], leadID: lead.id, directory: other } });
    // Eine Team-Routine: Der Lead verteilt eine Teilaufgabe, beide Läufe stehen in der Historie.
    const others = (await automations()).length;
    const { team: withRoutine } = await rpc("saveRoutine", {
      teamId: group.id,
      routine: { enabled: true, trigger: { type: "cron", cron: "0 9 * * 1" }, prompt: tool("agent_sidebar_team_delegate", { member: member.id, task: "Hallo" }) },
    });
    const [teamRoutine] = withRoutine.routines;
    assert.equal(teamRoutine.status, "active", JSON.stringify(teamRoutine));
    await rpc("confirmRoutine", { teamId: group.id, routineId: teamRoutine.id, automationId: teamRoutine.automationId, status: "active" });
    assert.equal((await request("POST", `/api/experimental/automation/${teamRoutine.automationId}/run`, {}, other)).status, 200);
    const until = Date.now() + 15_000;
    let routineRuns = [];
    while (!(routineRuns.length === 2 && routineRuns.every((run) => run.outcome === "succeeded"))) {
      if (Date.now() > until) throw new Error(`Der Lauf der Team-Routine fehlt: ${JSON.stringify(routineRuns)}`);
      await new Promise((resolve) => setTimeout(resolve, 100));
      routineRuns = (await rpc("listRuns", { teamId: group.id })).runs;
    }
    assert.deepEqual(routineRuns.map((run) => [run.kind, run.trigger]).sort(), [["member", "delegation"], ["team", "routine"]]);
    await rpc("removeRoutine", { teamId: group.id, routineId: teamRoutine.id, base: teamRoutine });
    assert.equal((await automations()).length, others);
    const earlier = new Set(routineRuns.map((run) => run.id));
    await rpc("setLimits", { teamId: group.id, limits: { runTokens: 100 } });
    const before = (await rpc("getLimits", { teamId: group.id })).used;
    await rpc("runTeam", { id: group.id, prompt: tool("agent_sidebar_team_delegate", { member: member.id, task: slow }) });
    const end = Date.now() + 10_000;
    let teamRuns = [];
    while (!(teamRuns.length === 2 && teamRuns.every((run) => run.outcome === "interrupted"))) {
      if (Date.now() > end) throw new Error(`Der Team-Lauf wurde nicht gestoppt: ${JSON.stringify(teamRuns)}`);
      await new Promise((resolve) => setTimeout(resolve, 100));
      teamRuns = (await rpc("listRuns", { teamId: group.id })).runs.filter((run) => !earlier.has(run.id));
    }
    assert.deepEqual(teamRuns.map((run) => [run.kind, run.reason]).sort(), [["member", "limit-runTokens"], ["team", "limit-runTokens"]]);
    const { tokens, runs } = (await rpc("getLimits", { teamId: group.id })).used;
    console.log(`  Team heute: ${tokens} Tokens, ${runs} Lauf`);
    // Historie und Limits zählen getrennt und müssen sich einig sein.
    assert.deepEqual([tokens - before.tokens, runs - before.runs], [teamRuns.reduce((sum, run) => sum + run.usage.input + run.usage.output, 0), 1]);
    await rpc("removeTeam", { id: group.id });
    await rpc("remove", { id: member.id });
    await rpc("remove", { id: lead.id });
  });

  await step("Lauf in einem zweiten Ordner wird genau einmal erfasst", async () => {
    const elsewhere = await rpc("save", { input: agentInput("Woanders", { directory: dir("other") }) });
    await rpc("run", { id: elsewhere.id });
    await waitForRun(elsewhere.id, 1, "succeeded");
    await rpc("remove", { id: elsewhere.id });
    assert.equal((await runsOf(elsewhere.id)).length, 1);
  });

  await step("Absturz im Lauf: Historie bleibt, der Lauf gilt als abgebrochen", async () => {
    await rpc("run", { id: runner.id, prompt: "LANGSAM" });
    await waitForRun(runner.id, 6, "running");
    // Auch im allerersten Lauf eines Chats, der danach kein `time.idle` hat.
    const fresh = await rpc("save", { input: agentInput("Absturz") });
    const { sessionID: freshSession } = await rpc("run", { id: fresh.id, prompt: "LANGSAM" });
    await waitForRun(fresh.id, 1, "running");
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const before = await runsOf(runner.id);
    await stop("SIGKILL");
    await start();
    const last = await waitForRun(runner.id, 6, "interrupted");
    assert.deepEqual([last.id, last.reason, last.ended], [before[0].id, "shutdown", null]);
    assert.deepEqual((await runsOf(runner.id)).slice(1), before.slice(1));
    await rpc("run", { id: runner.id });
    assert.equal((await waitForRun(runner.id, 7, "succeeded")).usage.input, 100);
    const crashed = await waitForRun(fresh.id, 1, "interrupted");
    await rpc("run", { id: fresh.id });
    const next = await waitForRun(fresh.id, 2, "succeeded");
    const { data } = await request("GET", `/api/session/${freshSession}`);
    const all = (data.data ?? data).tokens.input;
    console.log(`  Erster Lauf ${crashed.usage?.input}, danach ${next.usage?.input}, Session ${all}`);
    assert.ok(next.usage === null || next.usage.input + (crashed.usage?.input ?? 0) === all);
    await rpc("remove", { id: fresh.id });
    await rpc("remove", { id: runner.id });
  });
  await step("Gesamtsicherung holt Gelöschtes zurück, mit ausgeschalteten Routinen", async () => {
    const lead = await rpc("save", { input: agentInput("Gesichert", { memory: "Merksatz", routine: routine("Los"), directory: work }) });
    const group = await rpc("saveTeam", { input: { name: "Gesichertes Team", emoji: "👥", color: "#7aa2ff", description: "", goal: "Ziel", memberIDs: [lead.id], leadID: lead.id, directory: work } });
    await rpc("saveRoutine", { teamId: group.id, routine: { ...routine("Team"), name: "T" } });
    await rpc("setLimits", { agentId: lead.id, limits: { dayRuns: 5 } });
    const file = path.join(root, "sicherung.json");
    await fs.writeFile(file, (await rpc("exportAll")).data);
    await rpc("removeTeam", { id: group.id });
    await rpc("remove", { id: lead.id });
    const rest = (await automations()).length;
    const { known, ...added } = await rpc("previewImport", { path: file });
    assert.deepEqual(added, { isBackup: true, agents: ["Gesichert"], teams: ["Gesichertes Team"], doubled: [] });
    assert.deepEqual(await rpc("importAll", { path: file }), { agents: 1, teams: 1, problems: [] });
    const { agents, teams } = await rpc("list");
    assert.equal(agents.length + teams.length, known.length + 2);
    const back = agents.find((item) => item.name === "Gesichert");
    const crew = teams.find((item) => item.name === "Gesichertes Team");
    assert.deepEqual([back.routines[0].status, crew.routines[0].status, crew.leadID], ["off", "off", back.id]);
    assert.equal((await automations()).length, rest);
    assert.deepEqual((await rpc("getLimits", { agentId: back.id })).limits, { dayRuns: 5 });
    await rpc("run", { id: back.id });
    await waitForRun(back.id, 1, "succeeded");
    await rpc("removeTeam", { id: crew.id });
    await rpc("remove", { id: back.id });
  });
  await step("50 Agenten mit je zwei Chats: Start und Abfragen bleiben im Budget", async () => {
    const text = "Absatz mit etwas Text. ".repeat(200);
    for (let k = 0; k < 50; k++) {
      const { id } = await rpc("save", { input: agentInput(`Menge ${k}`, { task: text, memory: text, directory: work }) });
      // Nach offenen Freigaben wird in jedem Chat gefragt, auch in früheren.
      for (let chat = 0; chat < 2; chat++) await rpc("newChat", { id });
    }
    await stop();
    const began = performance.now();
    await start();
    const started = Math.round(performance.now() - began);
    // Die Oberfläche fragt alle 30 Sekunden alle drei zugleich.
    const rounds = [];
    for (let k = 0; k < 15; k++) {
      const from = performance.now();
      await Promise.all([rpc("list"), rpc("listRuns"), rpc("listRequests")]);
      rounds.push(performance.now() - from);
    }
    const typical = Math.round(rounds.sort((a, b) => a - b)[7]);
    console.log(`  Start ${started} ms, Abfragerunde ${typical} ms`);
    assert.ok(started < 5_000, `Start dauert ${started} ms`);
    assert.ok(typical < 200, `Abfragerunde dauert ${typical} ms`);
    for (const item of (await rpc("list")).agents) if (item.name.startsWith("Menge ")) await rpc("remove", { id: item.id });
  });
  console.log("Host-Smoke-Test bestanden.");
} catch (error) {
  console.error(`✗ ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
} finally {
  await stop();
  llm.closeAllConnections();
  gate.closeAllConnections();
  gate.close();
  llm.close();
  await fs.rm(root, { recursive: true, force: true });
}
