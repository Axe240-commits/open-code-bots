import { afterEach, expect, it, vi } from "vitest";
import { listIntegrations } from "../src/integrations.js";
import { createHarness, type Harness } from "./harness.js";

let h: Harness | null = null;
afterEach(async () => {
  vi.useRealTimers();
  await h?.cleanup();
  h = null;
});

const account = { type: "credential", id: "cred-1", label: "Privat", method: "oauth" };
const SERVERS = [
  { name: "wetter", title: "Wetterdienst", status: { status: "connected" } },
  { name: "aus", status: { status: "disabled" } },
  { name: "fern", status: { status: "needs_auth", error: "Bitte https://ich:pw@x.test/mcp?token=abc#d öffnen" }, integrationID: "mcp_1" },
  { name: "neu", status: { status: "anders" } },
];
const INTEGRATIONS = [
  { id: "openai", name: "OpenAI", methods: [{ type: "key" }], connections: [{ type: "env", name: "OPENAI_API_KEY" }] },
  { id: "mcp_1", name: "fern", metadata: { source: "mcp" }, methods: [], connections: [account] },
  { id: "mcp_alt", name: "alt", metadata: { source: "mcp" }, methods: [], connections: [] },
  { id: "anthropic", name: "Anthropic", methods: [], connections: [] },
  { id: "firma", name: "Firma", methods: [], connections: [{ ...account, method: "key", status: { status: "needs_auth", message: "abgelaufen" } }] },
];
const host = (servers: () => unknown, integrations: () => unknown) => ({ mcp: { list: async () => servers() }, integration: { list: async () => integrations() } });

it("lists servers and connected services without any credential", async () => {
  const view = await listIntegrations(host(() => ({ data: SERVERS }), () => ({ data: INTEGRATIONS })), "/tmp");
  expect(view).toEqual({
    servers: [
      { name: "aus", title: null, status: "disabled", error: null, integrationId: null, accounts: [] },
      { name: "fern", title: null, status: "needs_auth", error: "Bitte https://x.test/mcp öffnen", integrationId: "mcp_1", accounts: [{ id: "cred-1", label: "Privat", kind: "oauth", problem: null }] },
      { name: "neu", title: null, status: "unknown", error: null, integrationId: null, accounts: [] },
      { name: "wetter", title: "Wetterdienst", status: "connected", error: null, integrationId: null, accounts: [] },
    ],
    serversError: null,
    services: [
      { id: "firma", name: "Firma", accounts: [{ id: "cred-1", label: "Privat", kind: "key", problem: "abgelaufen" }], problem: null },
      { id: "openai", name: "OpenAI", accounts: [{ id: null, label: "OPENAI_API_KEY", kind: "env", problem: null }], problem: null },
    ],
    servicesError: null,
    available: 1,
  });
});

it("shows one list when the other one fails", async () => {
  const broken = () => {
    throw new Error("weg");
  };
  expect(await listIntegrations(host(broken, () => INTEGRATIONS), "/tmp")).toMatchObject({ servers: [], serversError: "weg", services: [{ id: "mcp_1" }, { id: "firma" }, { id: "openai" }], servicesError: null });
  expect(await listIntegrations(host(() => SERVERS, () => ({ data: null })), "/tmp")).toMatchObject({ servers: [{}, {}, {}, {}], serversError: null, services: [], servicesError: expect.any(String), available: 0 });
});

it("looks a second time before it says that there are no servers", async () => {
  const answers = [[], SERVERS];
  expect((await listIntegrations(host(() => answers.shift(), () => []), "/tmp")).servers).toHaveLength(4);
  expect(await listIntegrations(host(() => [], () => []), "/tmp")).toMatchObject({ servers: [], serversError: null });
});

it("asks for the folder of the panel, or else for its own", async () => {
  h = await createHarness();
  const asked: string[] = [];
  h.ctx.mcp = { list: async (input: any) => (asked.push(input.location.directory), { data: SERVERS }) };
  h.ctx.integration = { list: async () => ({ data: [] }) };
  expect(await h.rpc("listIntegrations", { directory: "/anderswo" })).toMatchObject({ servers: [{}, {}, {}, {}] });
  await h.rpc("listIntegrations", { directory: 5 });
  expect(asked).toEqual(["/anderswo", h.ctx.location.directory]);
});

it("shows one list when the other one never comes (K205)", async () => {
  vi.useFakeTimers();
  const never = () => new Promise(() => undefined);
  const views = Promise.all([listIntegrations(host(never, () => INTEGRATIONS), "/tmp"), listIntegrations(host(() => SERVERS, never), "/tmp")]);
  await vi.advanceTimersByTimeAsync(10_000);
  const [first, second] = await views;
  expect(first).toMatchObject({ servers: [], serversError: "OpenCode antwortet nicht.", services: [{}, {}, {}], servicesError: null });
  expect(second).toMatchObject({ servers: [{}, {}, {}, {}], serversError: null, services: [], servicesError: "OpenCode antwortet nicht." });
});

it.each([
  ["Authorization: Bearer sk-abcdefgh123 refused", "Authorization: Bearer … refused"],
  ["user:geheim@host.test/mcp?token=abc failed", "host.test/mcp failed"],
  ["https://host.test/a)/mcp?token=abc&x=1 failed", "https://host.test/a)/mcp failed"],
  ["//u:geheim@host.test/mcp#key=abc", "//host.test/mcp"],
  ['{"api_key":"abc","code":401}', '{"api_key":…,"code":401}'],
  ["https://sk-geheim@host.test/mcp", "https://host.test/mcp"],
  ["https://:geheim@host.test/mcp", "https://host.test/mcp"],
  ["Authorization: Bearer abc", "Authorization: Bearer …"],
  ["Authorization: geheim", "Authorization: …"],
  ["got Bearer abc123", "got Bearer …"],
  ['{"password": "mein \\"altes\\" geheim"}', '{"password": …}'],
  ["Basic authentication failed, ask admin@host.test", "Basic authentication failed, ask admin@host.test"],
  ["ECONNREFUSED: Unable to connect. Is the computer able to access the url?", "ECONNREFUSED: Unable to connect. Is the computer able to access the url?"],
  ["connect ECONNREFUSED http://127.0.0.1:9/mcp", "connect ECONNREFUSED http://127.0.0.1:9/mcp"],
])("keeps secrets out of errors: %s (K207)", async (error, expected) => {
  const view = await listIntegrations(host(() => [{ name: "a", status: { status: "failed", error } }], () => []), "/tmp");
  expect(view.servers[0]!.error).toBe(expected);
});

it("sees a problem only where OpenCode names one (W258)", async () => {
  const item = { id: "a", name: "A", experimental: { status: { status: "connected" } }, connections: [{ ...account, status: { status: "connected" } }] };
  const view = await listIntegrations(host(() => SERVERS, () => [item, { ...item, id: "b", connections: [] }]), "/tmp");
  expect(view).toMatchObject({ services: [{ id: "a", problem: null, accounts: [{ problem: null }] }], available: 1 });
});

it("does not look a second time when it has given up (W259)", async () => {
  vi.useFakeTimers();
  let asked = 0;
  const slow = () => (asked++, new Promise((resolve) => setTimeout(() => resolve([]), 10_500)));
  const view = listIntegrations(host(slow, () => []), "/tmp");
  await vi.advanceTimersByTimeAsync(30_000);
  expect((await view).serversError).toBe("OpenCode antwortet nicht.");
  expect(asked).toBe(1);
});
