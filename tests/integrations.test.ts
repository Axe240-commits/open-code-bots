import { afterEach, expect, it } from "vitest";
import { listIntegrations } from "../src/integrations.js";
import { createHarness, type Harness } from "./harness.js";

let h: Harness | null = null;
afterEach(async () => {
  await h?.cleanup();
  h = null;
});

const account = { type: "credential", id: "cred-geheim", label: "Privat", method: "oauth" };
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
      { name: "aus", title: null, status: "disabled", error: null, accounts: [] },
      { name: "fern", title: null, status: "needs_auth", error: "Bitte https://x.test/mcp öffnen", accounts: [{ label: "Privat", kind: "oauth", problem: null }] },
      { name: "neu", title: null, status: "unknown", error: null, accounts: [] },
      { name: "wetter", title: "Wetterdienst", status: "connected", error: null, accounts: [] },
    ],
    serversError: null,
    services: [
      { id: "firma", name: "Firma", accounts: [{ label: "Privat", kind: "key", problem: "abgelaufen" }], problem: null },
      { id: "openai", name: "OpenAI", accounts: [{ label: "OPENAI_API_KEY", kind: "env", problem: null }], problem: null },
    ],
    servicesError: null,
    available: 1,
  });
  expect(JSON.stringify(view)).not.toContain("cred-geheim");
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
