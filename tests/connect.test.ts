import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createConnector } from "../src/gui/connect.js";
import { useI18n } from "../src/gui/i18n.js";
import { hostI18n } from "./i18n.js";

beforeEach(() => useI18n(hostI18n("en") as any));
afterEach(() => void vi.restoreAllMocks());

const oauth = { id: "web", type: "oauth", label: "Web" };
const service = (methods: object[], extra: object = {}) => ({ id: "a/b", name: "Dienst", methods, connections: [], ...extra });

function setUp(methods: object[], answers: { prompt?: string | null; select?: string | null; confirm?: boolean; start?: object; status?: () => any; fail?: (method: string, path: string) => any } = {}) {
  const log: any[] = [];
  const waits: Array<() => void> = [];
  const connector = createConnector({
    request: async (method, path, body, directory) => {
      log.push([method, path, body, directory]);
      const failure = answers.fail?.(method, path);
      if (failure) return failure;
      if (method === "GET" && /connect\/(oauth|command)\//.test(path)) {
        const state = answers.status?.() ?? { status: "pending" };
        return state.http ? { ok: false, status: state.http, json: { message: "weg" } } : { ok: true, status: 200, json: { data: state } };
      }
      if (method === "GET") return { ok: true, status: 200, json: { data: path === "/api/integration" ? [service(methods), service([], { id: "leer" }), service(methods, { id: "m", metadata: { source: "mcp" } }), service([{ type: "env" }], { id: "nur-env" })] : service(methods) } };
      if (/connect\/(oauth|command)$/.test(path)) return { ok: true, status: 200, json: { data: { attemptID: `con_${log.length}`, url: "https://x.test/", instructions: "Los", mode: "auto", time: { expires: Date.now() + 60_000 }, ...answers.start } } };
      return { ok: true, status: 204 };
    },
    openExternal: (url) => log.push(["open", url]),
    select: async (spec) => (log.push(["select", spec.options.map((item) => item.value)]), answers.select ?? null),
    prompt: async (spec) => (log.push(["prompt", spec.secret]), answers.prompt ?? null),
    confirm: async (spec) => (log.push(["confirm", spec.body]), answers.confirm ?? true),
    wait: () => new Promise<void>((resolve) => waits.push(resolve)),
    changed: () => undefined,
    done: (directory, title, name) => log.push(["done", directory, title, name]),
    failed: (message) => log.push(["failed", message]),
  });
  /** Lets every waiting look at the state happen. */
  const tick = async () => {
    for (const go of waits.splice(0)) go();
    await new Promise((resolve) => setTimeout(resolve, 0));
  };
  return { connector, log, tick, calls: (method: string) => log.filter(([name]) => name === method) };
}

it("sends a key only to OpenCode, hidden while typing, and never an empty one", async () => {
  const w = setUp([{ type: "key" }, { type: "env" }], { prompt: " geheim " });
  await w.connector.connect("a/b", "/w");
  expect(w.log).toEqual([
    ["GET", "/api/integration/a%2Fb", undefined, "/w"],
    ["prompt", true],
    ["POST", "/api/integration/a%2Fb/connect/key", { key: "geheim" }, "/w"],
    ["done", "/w", "Key saved", "Dienst"],
  ]);
  for (const prompt of ["  ", null]) {
    const empty = setUp([{ type: "key" }], { prompt });
    await empty.connector.connect("a/b", "/w");
    expect(empty.calls("POST")).toEqual([]);
  }
});

it("keeps the key out of an error that repeats it", async () => {
  const w = setUp([{ type: "key" }], { prompt: "geheim", fail: (method) => method === "POST" && { ok: false, status: 400, json: { message: "bad key geheim" } } });
  await expect(w.connector.connect("a/b", "/w")).rejects.toThrow("bad key …");
});

it("offers only services that can be connected here", async () => {
  const w = setUp([{ type: "key" }], { select: null });
  await w.connector.connectAny("/w");
  expect(w.calls("select")).toEqual([["select", ["a/b"]]]);
  const more = setUp([{ type: "key", form: [{}] }]);
  await expect(more.connector.connect("a/b", "/w")).rejects.toThrow("needs more details");
});

it("follows a sign-in in the browser until it is complete", async () => {
  let state: any = { status: "pending" };
  const w = setUp([oauth], { status: () => state });
  await w.connector.connect("a/b", "/w");
  expect(w.calls("open")).toEqual([["open", "https://x.test/"]]);
  await w.tick();
  // A short interruption does not end it.
  state = { http: 500 };
  await w.tick();
  expect(w.connector.attempt()).not.toBeNull();
  state = { status: "complete" };
  await w.tick();
  expect(w.connector.attempt()).toBeNull();
  expect(w.calls("done")).toEqual([["done", "/w", "Connected", "Dienst"]]);
});

it.each([
  [{ status: "failed", message: "abgelehnt" }, "abgelehnt"],
  [{ http: 404 }, "The time for signing in is over."],
])("says why it was not connected: %j", async (state, reason) => {
  const w = setUp([oauth], { status: () => state });
  await w.connector.connect("a/b", "/w");
  await w.tick();
  expect(w.calls("failed")).toEqual([["failed", `Dienst was not connected: ${reason}`]]);
  expect(w.connector.attempt()).toBeNull();
});

it("gives up when the time is over, even if OpenCode still waits", async () => {
  const w = setUp([oauth], { start: { time: { expires: Date.now() - 1 } } });
  await w.connector.connect("a/b", "/w");
  await w.tick();
  expect(w.calls("failed")).toHaveLength(1);
});

it("cancels at OpenCode, and does not report a result that comes later", async () => {
  const w = setUp([oauth], { status: () => ({ status: "complete" }) });
  await w.connector.connect("a/b", "/w");
  const { id } = w.connector.attempt()!;
  await w.connector.cancel();
  await w.tick();
  expect(w.calls("DELETE")).toEqual([["DELETE", `/api/integration/a%2Fb/connect/oauth/${id}`, undefined, "/w"]]);
  expect([w.calls("done"), w.calls("failed")]).toEqual([[], []]);
});

it("ends a waiting sign-in when another one begins", async () => {
  const w = setUp([oauth]);
  await w.connector.connect("a/b", "/w");
  await w.connector.connect("a/b", "/w");
  expect(w.calls("DELETE")).toHaveLength(1);
  expect(w.connector.attempt()).not.toBeNull();
});

it("opens nothing but web pages", async () => {
  const w = setUp([oauth], { start: { url: "file:///etc/passwd" } });
  await w.connector.connect("a/b", "/w");
  expect(w.calls("open")).toEqual([]);
});

it("runs a command only after it was shown and confirmed", async () => {
  const command = { id: "cli", type: "command", label: "CLI", command: ["tool", "login"] };
  const no = setUp([command], { confirm: false });
  await no.connector.connect("a/b", "/w");
  expect([no.calls("confirm"), no.calls("POST")]).toEqual([[["confirm", "tool login"]], []]);
  let state: any = { status: "pending", message: "Code 123" };
  const yes = setUp([command], { status: () => state });
  await yes.connector.connect("a/b", "/w");
  await yes.tick();
  expect(yes.connector.attempt()!.instructions).toBe("Code 123");
  state = { status: "complete" };
  await yes.tick();
  expect(yes.calls("done")).toHaveLength(1);
});

it("deletes credentials only after confirmation", async () => {
  const no = setUp([], { confirm: false });
  await no.connector.disconnect("Dienst", { id: "cred_1", label: "Privat" }, "/w");
  expect(no.calls("DELETE")).toEqual([]);
  const yes = setUp([]);
  await yes.connector.disconnect("Dienst", { id: "cred_1", label: "Privat" }, "/w");
  expect(yes.calls("DELETE")).toEqual([["DELETE", "/api/credential/cred_1", undefined, "/w"]]);
});

it("uses existing credentials, and switches servers", async () => {
  const w = setUp([{ id: "vorhanden", type: "external", label: "X" }]);
  await w.connector.connect("a/b", "/w");
  await w.connector.switchServer("mein server", true, "/w");
  await w.connector.switchServer("mein server", false, "/w");
  expect(w.calls("POST")).toEqual([
    ["POST", "/api/integration/a%2Fb/connect/external", { methodID: "vorhanden" }, "/w"],
    ["POST", "/api/experimental/mcp/mein%20server/connect", {}, "/w"],
    ["POST", "/api/experimental/mcp/mein%20server/disconnect", {}, "/w"],
  ]);
  expect(w.calls("done").map(([, , title]) => title)).toEqual(["Connected", "Connecting …", "Switched off"]);
});

it("keeps tokens out of any error (W273)", async () => {
  const w = setUp([oauth], { fail: (method) => method === "POST" && { ok: false, status: 500, json: { message: "GET https://x.test/a?token=abc failed" } } });
  await expect(w.connector.switchServer("s", true, "/w")).rejects.toThrow("GET https://x.test/a failed");
  const later = setUp([oauth], { status: () => ({ status: "failed", message: "Authorization: Bearer abc" }) });
  await later.connector.connect("a/b", "/w");
  await later.tick();
  expect(later.calls("failed")[0][1]).toBe("Dienst was not connected: Authorization: Bearer …");
});
