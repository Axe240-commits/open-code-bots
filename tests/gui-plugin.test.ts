import { hostI18n } from "./i18n.js";
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it, vi } from "vitest";
import { AVATARS } from "../src/avatars.js";
import type { AgentView, RoutineEntry, RunInfo, TeamView } from "../src/types.js";

vi.mock("@opencode/plugin", () => ({
  default: {
    defineWindow: (setup: (ctx: any) => void) => ({ half: "window", setup }),
  },
}));

const repoRoot = path.resolve(import.meta.dirname, "..");

function readToml(): Record<string, string> {
  const text = fs.readFileSync(path.join(repoRoot, "plugin.toml"), "utf8");
  const result: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^([a-zA-Z_]+)\s*=\s*(.+)$/);
    if (match) result[match[1]] = match[2];
  }
  return result;
}

describe("Psychoscript GUI manifest (OpenCode 2.6)", () => {
  it("declares the OpenCode Bots manifest and points at an existing entry", () => {
    const manifest = readToml();
    expect(manifest.id).toBe('"agent-sidebar"');
    expect(manifest.contract).toBe('"1.23"');
    expect(manifest.entry).toBe('"gui/init.ts"');
    expect(manifest.capabilities).toContain('"server-write"');
    expect(manifest.capabilities).toContain('"workspace-write"');
    expect(fs.existsSync(path.join(repoRoot, "gui/init.ts"))).toBe(true);
    const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, "package.json"), "utf8"));
    expect(pkg.exports["."]).toBe("./src/index.ts");
    expect(pkg.exports["./gui-experimental"]).toBe("./plugin.toml");
    expect(fs.existsSync(path.join(repoRoot, "gui-experimental.cjs"))).toBe(false);
  });

  it("ships an animated SVG icon for every catalog avatar", () => {
    for (const avatar of AVATARS) {
      const file = path.join(repoRoot, "icons", `avatar-${avatar.id}.svg`);
      expect(fs.existsSync(file)).toBe(true);
      const svg = fs.readFileSync(file, "utf8");
      expect(svg).toContain("<svg");
      expect(svg).toContain('viewBox="0 0 40 40"');
      expect(svg).toContain("animateTransform");
      expect(svg).not.toMatch(/<script/i);
    }
  });
});

function agent(id: string, name: string): AgentView {
  return {
    id,
    name,
    emoji: "🤖",
    avatar: "spark",
    color: "#7aa2ff",
    description: "Testagent",
    task: "Aufgabe",
    runPrompt: "Los",
    model: null,
    directory: null,
    preset: "balanced",
    customPermissions: { read: "allow", edit: "ask", shell: "ask", web: "allow", subagent: "ask", skill: "allow" },
    skills: [],
    customSkills: [],
    memory: "",
    routine: null,
    routines: [],
    templateId: "blank",
    created: 1,
    updated: 1,
    sessionID: "ses-test",
    sessionDirectory: null,
    previousSessions: [],
  };
}

function entry(extra: Partial<RoutineEntry> = {}): RoutineEntry {
  return { id: "routine-1", name: "Agent-Routine: Alpha", enabled: true, trigger: { type: "cron", cron: "0 9 * * *" }, prompt: "Los", automationId: "aut-1", status: "active", error: null, ...extra };
}

function team(id: string, name: string, leadID: string): TeamView {
  return {
    id,
    name,
    emoji: "👥",
    color: "#a78bfa",
    description: "",
    goal: "",
    memberIDs: [leadID],
    leadID,
    directory: null,
    created: 1,
    updated: 1,
    sessionID: null,
    sessionDirectory: null,
    memberSessions: {},
    delegationSessions: [],
    routines: [],
  };
}

function makeSignal<Args extends unknown[] = []>() {
  const listeners: Array<(...args: Args) => void> = [];
  return {
    Connect: (fn?: (...args: Args) => void) => {
      if (fn) listeners.push(fn);
      return { Disconnect: () => undefined };
    },
    Once: () => ({ Disconnect: () => undefined }),
    Wait: async () => undefined,
    Fire: (...args: Args) => {
      for (const fn of listeners) fn(...args);
    },
  };
}

type FakeEditor = {
  Text: () => string;
  SetText: (text: string) => void;
  Version: () => number;
  Focus: () => void;
  Blur: () => void;
  Focused: () => boolean;
  Changed: ReturnType<typeof makeSignal<[string]>>;
  FocusChanged: ReturnType<typeof makeSignal<[boolean]>>;
};

function makeEditor(initial = "", editors?: FakeEditor[]): FakeEditor {
  let text = initial;
  let version = 0;
  let focused = false;
  const editor: FakeEditor = {
    Text: () => text,
    SetText: (next: string) => {
      text = next;
      version += 1;
      editor.Changed.Fire(text);
    },
    Version: () => version,
    Focus: () => {
      if (focused) return;
      focused = true;
      version += 1;
      editor.FocusChanged.Fire(true);
    },
    Blur: () => {
      if (!focused) return;
      focused = false;
      version += 1;
      editor.FocusChanged.Fire(false);
    },
    Focused: () => focused,
    Changed: makeSignal<[string]>(),
    FocusChanged: makeSignal<[boolean]>(),
  };
  editors?.push(editor);
  return editor;
}

type FakeRpcHandler = (input: any) => any | Promise<any>;
type FakeHostOptions = {
  /** Whether the user is writing in a field of the panel. */
  typing?: () => boolean;
  /** Whether the user is writing in the chat. */
  writing?: boolean;
  locale?: string;
  platform?: "macos" | "windows" | "linux" | "web";
  agents?: AgentView[];
  teams?: TeamView[];
  skills?: Array<{ id: string; name: string; description: string }>;
  models?: Array<{ providerID: string; id: string; name: string; variants: string[] }>;
  rpc?: Record<string, FakeRpcHandler>;
  confirm?: () => Promise<boolean>;
  select?: (opts: any) => Promise<string | null>;
  prompt?: (opts: any) => any;
  menu?: (opts: any) => Promise<string | null>;
  workspace?: Partial<{ pickFile: () => Promise<string[] | null>; pickDirectory: () => Promise<string | null>; saveFile: (name: string, content: any) => Promise<boolean> }>;
  sessionGet?: (sessionID: string, server?: string) => any;
  repairs?: Array<{ kind: string; id: string; label: string; agentId?: string; teamId?: string; txId?: string }>;
  list?: (data: any) => any;
  request?: (method: string, path: string) => any;
};

function installTaskStub() {
  (globalThis as any).task = {
    wait: () => new Promise(() => undefined),
    spawn: (fn: (...args: any[]) => any, ...args: any[]) => fn(...args),
    defer: (fn: (...args: any[]) => any, ...args: any[]) => fn(...args),
    delay: () => undefined,
    cancel: () => undefined,
    signal: new AbortController().signal,
  };
}

function setupFakeHost(options: FakeHostOptions = {}) {
  const i18n = hostI18n(options.locale ?? "de");
  let version = 0;
  const data = {
    agents: options.agents ?? [agent("agent-alpha", "Alpha")],
    teams: options.teams ?? [team("team-alpha", "Alpha-Team", "agent-alpha")],
    meta: { skills: options.skills ?? [], models: options.models ?? [], defaultDirectory: "/tmp/work" },
    repairs: options.repairs ?? [],
  };
  const sessionsChanged = makeSignal();
  const focusCallbacks: Array<(inFront: boolean) => void> = [];
  /** The session whose panel is on screen. */
  let visible: string | null = null;
  const opened: string[] = [];
  const openSpecs: any[] = [];
  const calls: string[] = [];
  const externalUrls: string[] = [];
  const rpcCalls: Array<{ method: string; input: any }> = [];
  const panels: any[] = [];
  const windows: any[] = [];
  const dialogs: any[] = [];
  const commands: any[] = [];
  const menuItems: any[] = [];
  const titlebar: any[] = [];
  const editors: FakeEditor[] = [];
  const toasts: Array<{ title: string; description?: string; variant?: string }> = [];
  const notifications: any[] = [];
  const dialogCalls: Array<{ method: string; args: any[] }> = [];
  const workspaceCalls: Array<{ method: string; args: any[] }> = [];
  const sessionLookups: Array<{ sessionID: string; server?: string }> = [];
  const eventSubscriptions: Array<{ prefix: string; options: any }> = [];
  const eventCallbacks = new Map<string, Array<(event: any) => void>>();
  const requestCalls: Array<{ method: string; path: string; body?: any; options?: any }> = [];
  let menuHandler = options.menu ?? (async () => null);

  const eventSignal = (prefix: string, optionsArg?: any) => {
    eventSubscriptions.push({ prefix, options: optionsArg });
    return {
      Connect: (callback: (event: any) => void) => {
        const list = eventCallbacks.get(prefix) ?? [];
        list.push(callback);
        eventCallbacks.set(prefix, list);
        return { Disconnect: () => undefined };
      },
      Once: (_callback: (event: any) => void) => ({ Disconnect: () => undefined }),
      Wait: async () => undefined,
    };
  };

  const defaultRpc: Record<string, FakeRpcHandler> = {
    listIntegrations: () => ({ servers: [], serversError: null, services: [], servicesError: null, available: 0 }),
    save: (input) => ({ id: input?.id ?? "agent-new", ...input?.input }),
    saveTeam: (input) => ({ id: input?.id ?? "team-new", ...input?.input }),
    newChat: () => ({ sessionID: "session-new", directory: "/tmp/work" }),
    ensureSession: () => ({ sessionID: "session-new", directory: "/tmp/work" }),
    run: () => ({ sessionID: "session-new", directory: "/tmp/work" }),
    runTeam: () => ({ sessionID: "team-session-new", directory: "/tmp/work" }),
    teamSession: () => ({ sessionID: "team-session-new", directory: "/tmp/work" }),
    getTeamBoard: () => ({ board: "Standard-Board", messages: "Standard-Nachrichten" }),
    setTeamBoard: (input) => ({ board: input?.board ?? "", messages: "" }),
    listChats: () => ({ chats: [] }),
    getLimits: () => ({ limits: {}, used: null, error: null }),
    exportAgent: () => ({ filename: "agent.json", data: "{}" }),
    importAgent: () => ({ id: "agent-imported", name: "Importiert" }),
    previewImport: () => ({ isBackup: false, agents: [], teams: [], known: [], doubled: [] }),
    importFile: () => ({ id: "agent-imported", name: "Importiert" }),
  };

  const ctx: any = {
    id: "agent-sidebar",
    half: "window",
    contract: "1.23",
    options: {},
    CreateSignal: () => ({
      Version: () => version,
      Fire: () => {
        version += 1;
      },
      Connect: makeSignal().Connect,
      Once: makeSignal().Once,
      Wait: makeSignal().Wait,
    }),
    FocusChanged: { Connect: (callback: (inFront: boolean) => void) => focusCallbacks.push(callback) },
    CreateEditor: (initial = "") => {
      const editor = makeEditor(initial);
      if (options.typing) {
        const own = editor.Focused;
        editor.Focused = () => own() || !!options.typing?.();
      }
      editors.push(editor);
      return editor;
    },
    BindHotState: () => undefined,
    GetService: (name: string) => {
      if (name === "I18n") return i18n;
      if (name === "Server") {
        return {
          RpcAsync: async (_rpc: string, method: string, input: any = {}) => {
            calls.push(method);
            rpcCalls.push({ method, input });
            if (method === "list") {
              const override = options.list ? await options.list(data) : undefined;
              if (override !== undefined) return override;
              return { ok: true, status: 200, json: { output: data }, text: "" };
            }
            const handler = options.rpc?.[method] ?? defaultRpc[method];
            if (!handler) return { ok: true, status: 200, json: { output: {} }, text: "" };
            const result = await handler(input);
            if (result && typeof result === "object" && typeof result.ok === "boolean") return result;
            return { ok: true, status: 200, json: { output: result }, text: "" };
          },
          RequestAsync: async (method: string, path: string, body?: any, requestOptions?: any) => {
            requestCalls.push({ method, path, body, options: requestOptions });
            return options.request?.(method, path) ?? { ok: true, status: 200, json: {}, text: "" };
          },
          OnEvent: (prefix: string, eventOptions?: any) => eventSignal(prefix, eventOptions),
          Connected: makeSignal(),
        };
      }
      if (name === "Sessions") {
        return {
          Get: (sessionID: string, server?: string) => {
            sessionLookups.push({ sessionID, server });
            return options.sessionGet ? options.sessionGet(sessionID, server) : null;
          },
          Routed: () => (visible ? { id: visible, directory: "/tmp/work" } : null),
          Changed: sessionsChanged,
          RoutedChanged: makeSignal(),
        };
      }
      if (name === "Tabs") {
        return {
          Open: (spec: any) => {
            opened.push(spec.sessionId);
            openSpecs.push(spec);
            return "tab-1";
          },
        };
      }
      if (name === "Composer") return { Focused: () => !!options.writing };
      if (name === "Layout") {
        return {
          PanelState: () => (visible ? "visible" : "closed"),
          TogglePanel: (panelId: string, opts: any) => dialogCalls.push({ method: "TogglePanel", args: [panelId, opts] }),
          OpenPanel: (panelId: string, opts: any) => dialogCalls.push({ method: "OpenPanel", args: [panelId, opts] }),
          Focus: (key: string) => dialogCalls.push({ method: "Focus", args: [key] }),
        };
      }
      if (name === "Dialog") {
        return {
          Open: (id: string) => {
            dialogCalls.push({ method: "Open", args: [id] });
          },
          Close: () => {
            dialogCalls.push({ method: "Close", args: [] });
          },
          ConfirmAsync: async (opts: any) => {
            dialogCalls.push({ method: "ConfirmAsync", args: [opts] });
            return options.confirm ? options.confirm() : false;
          },
          SelectAsync: async (opts: any) => {
            dialogCalls.push({ method: "SelectAsync", args: [opts] });
            return options.select ? options.select(opts) : null;
          },
          PromptAsync: async (opts: any) => {
            dialogCalls.push({ method: "PromptAsync", args: [opts] });
            return options.prompt ? options.prompt(opts) : null;
          },
        };
      }
      if (name === "Toast") {
        return {
          Show: (spec: any) => {
            toasts.push(spec);
            return { Dismiss: () => undefined, Update: () => undefined };
          },
        };
      }
      if (name === "Menu") {
        return {
          OpenAsync: async (spec: any) => {
            dialogCalls.push({ method: "MenuOpenAsync", args: [spec] });
            return menuHandler(spec);
          },
        };
      }
      if (name === "Notifications") {
        return {
          Notify: (spec: any) => {
            notifications.push(spec);
          },
        };
      }
      if (name === "App") return { Platform: options.platform ?? "linux" };
      if (name === "System") return { OpenExternal: (url: string) => void externalUrls.push(url) };
      if (name === "Windows") {
        return {
          Open: (id: string, opts: any) => dialogCalls.push({ method: "WindowsOpen", args: [id, opts] }),
          Close: (id: string) => dialogCalls.push({ method: "WindowsClose", args: [id] }),
          SetTitle: (id: string, title: string) => dialogCalls.push({ method: "WindowsSetTitle", args: [id, title] }),
          IsOpen: () => false,
        };
      }
      if (name === "Workspace") {
        return {
          PickFileAsync: async (...args: any[]) => {
            workspaceCalls.push({ method: "PickFile", args });
            return options.workspace?.pickFile ? options.workspace.pickFile() : null;
          },
          PickDirectoryAsync: async (...args: any[]) => {
            workspaceCalls.push({ method: "PickDirectory", args });
            return options.workspace?.pickDirectory ? options.workspace.pickDirectory() : null;
          },
          SaveFileAsAsync: async (...args: any[]) => {
            workspaceCalls.push({ method: "SaveFile", args });
            return options.workspace?.saveFile ? options.workspace.saveFile(args[0], args[1]) : false;
          },
        };
      }
      throw new Error(`unexpected service ${name}`);
    },
    AddPanel: (spec: any) => {
      panels.push(spec);
      return { Withdraw: () => undefined, Refresh: () => undefined };
    },
    AddWindow: (spec: any) => {
      windows.push(spec);
      return { Withdraw: () => undefined, Refresh: () => undefined };
    },
    AddDialog: (spec: any) => {
      dialogs.push(spec);
      return { Withdraw: () => void dialogs.splice(dialogs.indexOf(spec), 1), Refresh: () => undefined };
    },
    AddCommand: (spec: any) => {
      commands.push(spec);
      return { Withdraw: () => void commands.splice(commands.indexOf(spec), 1), Refresh: () => undefined };
    },
    AddMenuItem: (spec: any) => {
      menuItems.push(spec);
      return { Withdraw: () => undefined, Refresh: () => undefined };
    },
    AddTitlebarItem: (spec: any) => {
      titlebar.push(spec);
      return { Withdraw: () => undefined, Refresh: () => undefined };
    },
  };

  const memos = new Map<string, { version: string; node: any }>();
  const view = {
    dark: false,
    reducedMotion: false,
    // Like the host: built again only when the version changes.
    Memo: (key: string, version: string, build: () => any) => {
      const known = memos.get(key);
      if (known?.version === version) return known.node;
      const node = build();
      memos.set(key, { version, node });
      return node;
    },
    Handler: (fn: any) => fn,
  };
  const props = {
    sessionId: "ses-test",
    directory: "/tmp/work",
    active: true,
    placement: "side",
    width: 400,
    height: 700,
  };
  return {
    ctx,
    i18n,
    view,
    props,
    data,
    panels,
    windows,
    dialogs,
    commands,
    menuItems,
    titlebar,
    editors,
    opened,
    openSpecs,
    calls,
    rpcCalls,
    toasts,
    notifications,
    dialogCalls,
    workspaceCalls,
    sessionLookups,
    eventSubscriptions,
    externalUrls,
    requestCalls,
    focus(inFront: boolean) {
      for (const callback of focusCallbacks) callback(inFront);
    },
    emitSessionsChanged() {
      sessionsChanged.Fire();
    },
    version: () => version,
    show(sessionID: string | null) {
      visible = sessionID;
    },
    emitEvent(prefix: string, event: any) {
      // Like the host: a subscription gets every event whose type starts with its prefix.
      for (const [subscribed, callbacks] of eventCallbacks) if (prefix.startsWith(subscribed)) for (const callback of callbacks) callback(event);
    },
    setMenuHandler(handler: (opts: any) => Promise<string | null>) {
      menuHandler = handler;
    },
  };
}

async function loadGui(): Promise<any> {
  const modulePath = "../gui/init.js";
  const mod = await import(/* @vite-ignore */ modulePath);
  return mod.default;
}

async function flushPromises(times = 4): Promise<void> {
  for (let i = 0; i < times; i++) await new Promise((resolve) => setTimeout(resolve, 0));
}

function findButton(host: any, text: string): any {
  const tree = host.panels[0].render(host.view, host.props);
  const node = collect(tree).find(
    (item) =>
      (item.type === "button" && item.args?.[0]?.text === text) ||
      (item.type === "iconButton" && item.args?.[0]?.label === text) ||
      ((item.type === "frame" || item.type === "box") && item.args?.[0]?.label === text),
  );
  if (!node) throw new Error(`control not found: ${text}`);
  return node.args[0];
}

function collect(node: any, out: any[] = []): any[] {
  if (!node || typeof node !== "object") return out;
  if (Array.isArray(node)) {
    for (const child of node) collect(child, out);
    return out;
  }
  if (typeof node.type === "string") out.push(node);
  for (const arg of node.args ?? []) {
    collect(arg, out);
  }
  return out;
}

describe("Psychoscript GUI smoke test", () => {
  it("registers panel, command, menu, titlebar and dialog and renders list, templates and editor", async () => {
    const modulePath = "../gui/init.js";
    const { default: gui } = await import(/* @vite-ignore */ modulePath);
    const host = setupFakeHost();
    (globalThis as any).task = {
      wait: () => new Promise(() => undefined),
      spawn: (fn: (...args: any[]) => any, ...args: any[]) => fn(...args),
      defer: (fn: (...args: any[]) => any, ...args: any[]) => fn(...args),
      delay: () => undefined,
      cancel: () => undefined,
      signal: new AbortController().signal,
    };
    gui.setup(host.ctx);
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(host.panels).toHaveLength(1);
    expect(host.commands.map((item) => item.id)).toContain("open");
    expect(host.menuItems.map((item) => item.id)).toContain("agents");
    expect(host.titlebar.map((item) => item.id)).toContain("agents");
    expect(host.dialogs.map((item) => item.id)).toContain("skill-editor");
    expect(host.calls).toContain("list");

    const panel = host.panels[0];
    const tree = panel.render(host.view, host.props);
    expect(JSON.stringify(tree)).toContain("Alpha");

    const tabsNode = collect(tree).find((node) => node.type === "tabs");
    expect(tabsNode).toBeTruthy();
    tabsNode.args[0].onChange({ value: "teams" });
    const teamsTree = panel.render(host.view, host.props);
    expect(JSON.stringify(teamsTree)).toContain("Alpha-Team");
    collect(teamsTree)
      .find((node) => node.type === "tabs")
      .args[0].onChange({ value: "agents" });

    const agentsTree = panel.render(host.view, host.props);
    const newAgent = collect(agentsTree).find((node) => node.type === "iconButton" && node.args[0]?.label === "Neuer Agent");
    expect(newAgent).toBeTruthy();
    newAgent.args[0].onPress();
    const templatesTree = panel.render(host.view, host.props);
    expect(JSON.stringify(templatesTree)).toContain("Vorlage wählen");

    const templateNode = collect(templatesTree).find((node) => node.type === "frame" && node.args[0]?.label === "Vorlage Team-Lead");
    expect(templateNode).toBeTruthy();
    templateNode.args[0].onPress();
    const editorTree = panel.render(host.view, host.props);
    expect(JSON.stringify(editorTree)).toContain("Neuer Agent");
    expect(JSON.stringify(editorTree)).toContain("Aufgabe / System-Prompt");
  });
});

describe("Psychoscript GUI actions (H23/W53/W54/W56)", () => {
  it("saves an edited agent with the expected payload and shows failures inline", async () => {
    const gui = await loadGui();
    const saved: any[] = [];
    const host = setupFakeHost({
      rpc: {
        save: (input) => {
          saved.push(input);
          return { id: input.id, ...input.input };
        },
      },
    });
    installTaskStub();
    gui.setup(host.ctx);
    await flushPromises();

    findButton(host, "Details").onPress();
    const nameEditor = host.editors.find((editor: any) => editor.Text() === "Alpha");
    expect(nameEditor).toBeTruthy();
    nameEditor!.SetText("Alpha Neu");
    findButton(host, "Speichern").onPress();
    await flushPromises();
    expect(saved).toHaveLength(1);
    expect(saved[0].id).toBe("agent-alpha");
    expect(saved[0].input.name).toBe("Alpha Neu");
    expect(saved[0]).toHaveProperty("memoryBase");
    expect(host.toasts.some((toast: any) => toast.title === "Agent gespeichert")).toBe(true);
    expect(JSON.stringify(host.panels[0].render(host.view, host.props))).toContain("Agenten");

    // Failure keeps the editor open and shows the RPC error.
    const failing = setupFakeHost({
      rpc: {
        save: () => ({ ok: false, status: 500, json: { message: "Speichern kaputt" }, text: "Speichern kaputt" }),
      },
    });
    installTaskStub();
    gui.setup(failing.ctx);
    await flushPromises();
    findButton(failing, "Details").onPress();
    failing.editors.find((editor: any) => editor.Text() === "Alpha")!.SetText("Kaputt");
    findButton(failing, "Speichern").onPress();
    await flushPromises();
    expect(JSON.stringify(failing.panels[0].render(failing.view, failing.props))).toContain("Speichern kaputt");
    expect(JSON.stringify(failing.panels[0].render(failing.view, failing.props))).toContain("Agent bearbeiten");
  });

  it("opens and creates chats on the local server and surfaces chat errors", async () => {
    const gui = await loadGui();
    const host = setupFakeHost({
      rpc: {
        newChat: () => ({ sessionID: "session-new", directory: "/tmp/work" }),
        ensureSession: () => ({ sessionID: "session-open", directory: "/tmp/work" }),
      },
    });
    installTaskStub();
    gui.setup(host.ctx);
    await flushPromises();
    findButton(host, "Neuer Chat").onPress();
    await flushPromises();
    expect(host.rpcCalls.some((item) => item.method === "newChat" && item.input.id === "agent-alpha")).toBe(true);
    expect(host.opened).toContain("session-new");
    expect(host.openSpecs[0]).toMatchObject({ sessionId: "session-new", server: "local" });
    expect(host.toasts.some((toast: any) => toast.title === "Neuer Chat")).toBe(true);

    const failing = setupFakeHost({
      rpc: {
        newChat: () => ({ ok: false, status: 500, json: { message: "Chat kaputt" }, text: "Chat kaputt" }),
      },
    });
    installTaskStub();
    gui.setup(failing.ctx);
    await flushPromises();
    findButton(failing, "Neuer Chat").onPress();
    await flushPromises();
    expect(failing.toasts.some((toast: any) => toast.variant === "error" && toast.description === "Chat kaputt")).toBe(true);
  });

  it("loads the team board without accepting stale answers and saves the board with its base", async () => {
    const gui = await loadGui();
    const boardRequests: Array<{ id: string; resolve: (value: any) => void }> = [];
    const host = setupFakeHost({
      teams: [
        { ...team("team-a", "Team A", "agent-alpha") },
        { ...team("team-b", "Team B", "agent-alpha") },
      ],
      rpc: {
        getTeamBoard: (input) =>
          new Promise((resolve) => {
            boardRequests.push({ id: input.id, resolve });
          }),
        setTeamBoard: (input) => ({ board: input.board, messages: "" }),
      },
    });
    installTaskStub();
    gui.setup(host.ctx);
    await flushPromises();
    const tree = host.panels[0].render(host.view, host.props);
    const tabs = collect(tree).find((node) => node.type === "tabs");
    tabs.args[0].onChange({ value: "teams" });
    findButton(host, "Team Team A bearbeiten").onPress();
    await flushPromises();
    expect(boardRequests.map((item) => item.id)).toEqual(["team-a"]);
    // Open Team B before Team A's board response arrives.
    findButton(host, "Zurück").onPress();
    findButton(host, "Team Team B bearbeiten").onPress();
    await flushPromises();
    expect(boardRequests.map((item) => item.id)).toEqual(["team-a", "team-b"]);
    boardRequests[1].resolve({ board: "Board B", messages: "Nachrichten B" });
    await flushPromises();
    boardRequests[0].resolve({ board: "Board A", messages: "Nachrichten A" });
    await flushPromises();
    const editorText = JSON.stringify(host.panels[0].render(host.view, host.props));
    expect(editorText).toContain("Nachrichten B");
    expect(editorText).not.toContain("Nachrichten A");
    expect(host.editors.some((item: any) => item.Text() === "Board B")).toBe(true);
    expect(host.editors.some((item: any) => item.Text() === "Board A")).toBe(false);
    const boardEditor = host.editors.find((item: any) => item.Text() === "Board B");
    expect(boardEditor).toBeTruthy();
    boardEditor!.SetText("Board B neu");
    findButton(host, "Team-Board speichern").onPress();
    await flushPromises();
    const setCall = host.rpcCalls.find((item) => item.method === "setTeamBoard");
    expect(setCall?.input).toMatchObject({ id: "team-b", board: "Board B neu", base: "Board B" });
  });

  it("preserves interval and timezone triggers when only unrelated fields are edited (W53)", async () => {
    const gui = await loadGui();
    const saved: any[] = [];
    const intervalAgent = {
      ...agent("agent-interval", "Intervall"),
      routine: {
        enabled: true,
        trigger: { type: "every" as const, every: "2 hours", tz: "Europe/Berlin" },
        prompt: "Alle zwei Stunden",
        automationId: "aut-1",
        status: "active",
      },
    };
    const cronAgent = {
      ...agent("agent-cron", "Cron"),
      routine: {
        enabled: true,
        trigger: { type: "cron" as const, cron: "15 6 * * *", tz: "UTC" },
        prompt: "Cron Prompt",
        automationId: "aut-2",
        status: "active",
      },
    };
    const host = setupFakeHost({
      agents: [intervalAgent, cronAgent],
      rpc: {
        save: (input) => {
          saved.push(input);
          return { id: input.id, ...input.input };
        },
      },
    });
    installTaskStub();
    gui.setup(host.ctx);
    await flushPromises();

    const trees = () => host.panels[0].render(host.view, host.props);
    const detailButtons = collect(trees()).filter((node) => node.type === "button" && node.args[0]?.text === "Details");
    detailButtons[0].args[0].onPress();
    host.editors.find((item: any) => item.Text() === "Intervall")!.SetText("Intervall Neu");
    findButton(host, "Speichern").onPress();
    await flushPromises();
    expect(saved[0].input.routine.trigger).toEqual({ type: "every", every: "2 hours", tz: "Europe/Berlin" });

    const detailButtons2 = collect(trees()).filter((node) => node.type === "button" && node.args[0]?.text === "Details");
    detailButtons2[1].args[0].onPress();
    host.editors.find((item: any) => item.Text() === "Cron")!.SetText("Cron Neu");
    findButton(host, "Speichern").onPress();
    await flushPromises();
    expect(saved[1].input.routine.trigger).toEqual({ type: "cron", cron: "15 6 * * *", tz: "UTC" });
  });

  it("subscribes to events only on the local server and announces approvals and errors sparingly (W56)", async () => {
    const gui = await loadGui();
    let unreadable: string | null = null;
    const lists: { requests: any[]; runs: any[] } = { requests: [], runs: [] };
    const host = setupFakeHost({
      agents: [{ ...agent("agent-alpha", "Alpha"), sessionID: "session-shared" }],
      teams: [],
      rpc: { listRequests: () => ({ requests: lists.requests, incomplete: false }), listRuns: () => ({ runs: lists.runs, error: unreadable }) },
    });
    installTaskStub();
    const waits: Array<() => void> = [];
    let clock = Date.now();
    const nowSpy = vi.spyOn(Date, "now").mockImplementation(() => clock);
    (globalThis as any).task.wait = (seconds?: number) =>
      seconds === 2 ? new Promise<number>((resolve) => waits.push(() => resolve(2))) : new Promise(() => undefined);
    const owner = { kind: "agent", agentId: "agent-alpha", teamId: null, name: "Alpha" };
    try {
      gui.setup(host.ctx);
      await flushPromises();
      expect(host.eventSubscriptions.length).toBeGreaterThanOrEqual(3);
      for (const subscription of host.eventSubscriptions) {
        expect(subscription.options).toMatchObject({ server: "local" });
        expect(subscription.options.allServers).toBeUndefined();
      }
      const request = (id: string) => ({ ...owner, type: "permission", id, sessionID: "session-kind", subagent: true, directory: "/tmp", action: "shell", resources: ["rm"], save: [], reviewable: true, token: id });
      for (const id of ["per-1", "per-2"]) {
        lists.requests = [...lists.requests, request(id)];
        host.emitEvent("permission.asked", { type: "permission.asked", serverId: "local", data: { id, sessionID: "session-kind", action: "shell", resources: ["rm"] } });
        await flushPromises();
      }
      // Not announced right away: auto-allowed permissions disappear within milliseconds.
      expect(host.notifications).toEqual([]);
      clock += 2_000;
      for (const done of waits.splice(0)) done();
      await flushPromises();
      expect(host.notifications).toMatchObject([{ id: "as-request-per-1", server: "local", sessionId: "session-kind" }]);
    } finally {
      nowSpy.mockRestore();
    }
    expect(host.notifications[0].body).toContain("In der Zentrale ganz oben unter „Braucht dich“.");
    expect(typeof host.notifications[0].onClick).toBe("function");
    const scrollKey = () => collect(host.panels[0].render(host.view, host.props)).find((node) => node.args?.[0]?.scrollY)?.args[0].key;
    const beforeScroll = scrollKey();
    host.notifications[0].onClick();
    expect(collect(host.panels[0].render(host.view, host.props)).find((node) => node.type === "tabs").args[0].value).toBe("control");
    expect(scrollKey()).not.toBe(beforeScroll);
    expect(host.dialogCalls).toContainEqual({ method: "OpenPanel", args: ["agents", { sessionId: "session-kind" }] });
    expect(host.dialogCalls).toContainEqual({ method: "Focus", args: ["request-per-1"] });
    // Back to agents and open an editor: clicking a notice must not discard unsaved edits (K218).
    collect(host.panels[0].render(host.view, host.props)).find((node) => node.type === "tabs").args[0].onChange({ value: "agents" });
    findButton(host, "Details").onPress();
    await flushPromises();
    host.notifications[0].onClick();
    expect(findButton(host, "Speichern")).toBeTruthy();
    findButton(host, "Abbrechen").onPress();
    await flushPromises();
    expect(host.titlebar[0].show().label).toBe("Agents · 2 offen");
    lists.requests = [];
    lists.runs = [{ ...owner, id: "run-1", sessionID: "session-shared", trigger: "chat", started: Date.now(), ended: Date.now(), outcome: "failed", error: "x", usage: null }];
    host.emitEvent("session.execution.failed", { type: "session.execution.failed", serverId: "local", data: { sessionID: "session-shared", error: { message: "Guthaben leer" } } });
    await flushPromises();
    expect(host.notifications.slice(1)).toMatchObject([{ id: "as-fail-run-1", body: "Der Lauf ist fehlgeschlagen. (x)", variant: "error", server: "local" }]);
    const beforeFailScroll = scrollKey();
    host.notifications[1].onClick();
    expect(scrollKey()).not.toBe(beforeFailScroll);
    expect(host.dialogCalls).toContainEqual({ method: "Focus", args: ["run-run-1"] });
    collect(host.panels[0].render(host.view, host.props)).find((node) => node.type === "tabs").args[0].onChange({ value: "agents" });
    const badge = () => collect(host.panels[0].render(host.view, host.props)).find((node) => node.type === "tabs").args[0].items[2].badge;
    expect(badge()).toBe("1 Fehler");
    expect(host.titlebar[0].show().label).toBe("Agents · 1 Fehler");
    // Selecting the tab is not enough while the panel is hidden.
    collect(host.panels[0].render(host.view, host.props)).find((node) => node.type === "tabs").args[0].onChange({ value: "control" });
    expect(badge()).toBe("1 Fehler");
    // Nor is an open control center behind another window (W226).
    host.focus(false);
    host.show("session-shared");
    host.emitEvent("session.execution.succeeded", { type: "session.execution.succeeded", serverId: "local", data: { sessionID: "session-other" } });
    await flushPromises();
    expect(badge()).toBe("1 Fehler");
    // Nor while the history cannot be read (H140).
    unreadable = "kaputt";
    host.emitEvent("session.execution.succeeded", { type: "session.execution.succeeded", serverId: "local", data: { sessionID: "session-other" } });
    await flushPromises();
    host.focus(true);
    expect(badge()).toBe("1 Fehler");
    unreadable = null;
    host.emitEvent("session.execution.succeeded", { type: "session.execution.succeeded", serverId: "local", data: { sessionID: "session-other" } });
    await flushPromises();
    expect(badge()).toBeUndefined();
    expect(host.titlebar[0].show().label).toBe("Agents");
    // session lookup is bound to the local server as well
    const tree = host.panels[0].render(host.view, host.props);
    expect(tree).toBeTruthy();
    expect(host.sessionLookups.every((item) => item.server === "local")).toBe(true);
  });
});

function makeSaved(base: AgentView, name: string): AgentView {
  return { ...base, name };
}


describe("Psychoscript GUI review-8 coverage (W64/W65/H24/H26)", () => {
  it("opens an existing chat via ensureSession and surfaces failures", async () => {
    const gui = await loadGui();
    const host = setupFakeHost({
      rpc: { ensureSession: () => ({ sessionID: "session-existing", directory: "/tmp/work" }) },
    });
    installTaskStub();
    gui.setup(host.ctx);
    await flushPromises();
    findButton(host, "Alpha öffnen").onPress();
    await flushPromises();
    expect(host.rpcCalls.some((item) => item.method === "ensureSession" && item.input.id === "agent-alpha")).toBe(true);
    expect(host.openSpecs[0]).toMatchObject({ sessionId: "session-existing", server: "local" });

    const failing = setupFakeHost({
      rpc: { ensureSession: () => ({ ok: false, status: 500, json: { message: "Chat weg" }, text: "Chat weg" }) },
    });
    installTaskStub();
    gui.setup(failing.ctx);
    await flushPromises();
    findButton(failing, "Alpha öffnen").onPress();
    await flushPromises();
    expect(failing.toasts.some((toast: any) => toast.variant === "error" && toast.description === "Chat weg")).toBe(true);
  });

  it("keeps the board editor disabled after a failed load, retries and surfaces save conflicts", async () => {
    const gui = await loadGui();
    let boardCalls = 0;
    let saveCalls = 0;
    const host = setupFakeHost({
      teams: [team("team-a", "Team A", "agent-alpha")],
      rpc: {
        getTeamBoard: () => {
          boardCalls += 1;
          if (boardCalls === 1) return { ok: false, status: 500, json: { message: "Board-Laden kaputt" }, text: "Board-Laden kaputt" };
          return { board: "Board gut", messages: "Nachricht gut" };
        },
        setTeamBoard: (input) => {
          saveCalls += 1;
          if (saveCalls === 1) return { ok: false, status: 409, json: { message: "Board-Konflikt" }, text: "Board-Konflikt" };
          return { board: input.board, messages: "" };
        },
      },
    });
    installTaskStub();
    gui.setup(host.ctx);
    await flushPromises();
    const tabs = collect(host.panels[0].render(host.view, host.props)).find((node) => node.type === "tabs");
    tabs.args[0].onChange({ value: "teams" });
    findButton(host, "Team Team A bearbeiten").onPress();
    await flushPromises();
    let tree = collect(host.panels[0].render(host.view, host.props));
    expect(JSON.stringify(tree)).toContain("Board-Laden kaputt");
    const boardField = () => collect(host.panels[0].render(host.view, host.props)).find((node) => node.type === "field" && node.args[0]?.multiline && node.args[0]?.mono);
    expect(boardField().args[0].disabled).toBe(true);
    expect(collect(host.panels[0].render(host.view, host.props)).find((node) => node.type === "button" && node.args[0]?.text === "Team-Board speichern").args[0].disabled).toBe(true);

    findButton(host, "Erneut laden").onPress();
    await flushPromises();
    expect(boardField().args[0].disabled).toBe(false);
    const boardEditor = host.editors.find((item: any) => item.Text() === "Board gut");
    expect(boardEditor).toBeTruthy();
    boardEditor!.SetText("Board neu");
    findButton(host, "Team-Board speichern").onPress();
    await flushPromises();
    expect(JSON.stringify(collect(host.panels[0].render(host.view, host.props)))).toContain("Board-Konflikt");
    findButton(host, "Team-Board speichern").onPress();
    await flushPromises();
    const saveCallsList = host.rpcCalls.filter((item) => item.method === "setTeamBoard");
    expect(saveCallsList).toHaveLength(2);
    expect(saveCallsList[1].input).toMatchObject({ id: "team-a", board: "Board neu", base: "Board gut" });
    expect(host.toasts.some((toast: any) => toast.title === "Team-Board gespeichert")).toBe(true);
    expect(JSON.stringify(host.panels[0].render(host.view, host.props))).not.toContain("Board-Konflikt");
  });

  it("ignores delayed save success or failure responses after switching to another editor (W64)", async () => {
    const gui = await loadGui();
    const alpha = agent("agent-alpha", "Alpha");
    const beta = agent("agent-beta", "Beta");
    let resolveSave: (value: any) => void = () => undefined;
    let rejectSave: (value: any) => void = () => undefined;
    let pendingMode: "resolve" | "fail" = "resolve";
    const host = setupFakeHost({
      agents: [alpha, beta],
      teams: [],
      rpc: {
        save: () =>
          new Promise((resolve) => {
            if (pendingMode === "resolve") resolveSave = resolve;
            else rejectSave = resolve;
          }),
      },
    });
    installTaskStub();
    gui.setup(host.ctx);
    await flushPromises();
    collect(host.panels[0].render(host.view, host.props))
      .filter((node) => node.type === "button" && node.args[0]?.text === "Details")[0]
      .args[0].onPress();
    findButton(host, "Speichern").onPress();
    await flushPromises();
    findButton(host, "Zurück").onPress();
    collect(host.panels[0].render(host.view, host.props))
      .filter((node) => node.type === "button" && node.args[0]?.text === "Details")[1]
      .args[0].onPress();
    resolveSave({ ok: true, status: 200, json: { output: makeSaved(alpha, "Alpha Neu") }, text: "" });
    await flushPromises();
    expect(host.editors.some((item: any) => item.Text() === "Beta")).toBe(true);
    expect(JSON.stringify(host.panels[0].render(host.view, host.props))).toContain("Agent bearbeiten");
    expect(host.toasts.some((toast: any) => toast.title === "Agent gespeichert")).toBe(false);

    pendingMode = "fail";
    findButton(host, "Speichern").onPress();
    await flushPromises();
    findButton(host, "Zurück").onPress();
    collect(host.panels[0].render(host.view, host.props))
      .filter((node) => node.type === "button" && node.args[0]?.text === "Details")[0]
      .args[0].onPress();
    rejectSave({ ok: false, status: 500, json: { message: "Verspäteter Fehler" }, text: "Verspäteter Fehler" });
    await flushPromises();
    const text = JSON.stringify(host.panels[0].render(host.view, host.props));
    expect(text).not.toContain("Verspäteter Fehler");
    expect(host.editors.some((item: any) => item.Text() === "Alpha")).toBe(true);
  });

  it("shows open repair cases from list even when no agent record exists (H26)", async () => {
    const gui = await loadGui();
    const host = setupFakeHost({
      agents: [],
      teams: [],
      repairs: [{ kind: "routine", id: "tx-orphan", agentId: "bot-orphan", label: "Offener Routine-Reparaturfall tx-orphan (Agent bot-orphan)" }],
    });
    installTaskStub();
    gui.setup(host.ctx);
    await flushPromises();
    const text = JSON.stringify(host.panels[0].render(host.view, host.props));
    expect(text).toContain("Offene Reparaturfälle");
    expect(text).toContain("tx-orphan");
  });
});

function findDialogButton(host: any, dialogId: string, text: string): any {
  const dialog = host.dialogs.find((item: any) => item.id === dialogId);
  if (!dialog) throw new Error(`dialog not found: ${dialogId}`);
  const node = collect(dialog.render()).find(
    (item) =>
      (item.type === "button" && item.args?.[0]?.text === text) ||
      (item.type === "iconButton" && item.args?.[0]?.label === text),
  );
  if (!node) throw new Error(`dialog control not found: ${text}`);
  return node.args[0];
}

describe("Psychoscript GUI review-9 coverage (H29/W73)", () => {
  it("clears stale board errors after a successful retry and documents loading states", async () => {
    const gui = await loadGui();
    let loadCount = 0;
    const host = setupFakeHost({
      teams: [team("team-a", "Team A", "agent-alpha")],
      rpc: {
        getTeamBoard: () => {
          loadCount += 1;
          if (loadCount === 1) return { ok: false, status: 500, json: { message: "Alt geladen kaputt" }, text: "Alt geladen kaputt" };
          return { board: "Board gut", messages: "Nachricht gut" };
        },
      },
    });
    installTaskStub();
    gui.setup(host.ctx);
    await flushPromises();
    collect(host.panels[0].render(host.view, host.props)).find((node) => node.type === "tabs").args[0].onChange({ value: "teams" });
    findButton(host, "Team Team A bearbeiten").onPress();
    await flushPromises();
    let text = JSON.stringify(host.panels[0].render(host.view, host.props));
    expect(text).toContain("Alt geladen kaputt");
    findButton(host, "Erneut laden").onPress();
    await flushPromises();
    text = JSON.stringify(host.panels[0].render(host.view, host.props));
    expect(text).not.toContain("Alt geladen kaputt");
    expect(host.editors.some((item: any) => item.Text() === "Board gut")).toBe(true);
  });

  it("ignores a stale board load error and delayed board save results after navigation", async () => {
    const gui = await loadGui();
    let resolveA: (value: any) => void = () => undefined;
    let rejectA: (value: any) => void = () => undefined;
    let resolveBoardSave: (value: any) => void = () => undefined;
    let boardSaveCalls = 0;
    const host = setupFakeHost({
      teams: [team("team-a", "Team A", "agent-alpha"), team("team-b", "Team B", "agent-alpha")],
      rpc: {
        getTeamBoard: (input) => {
          if (input.id === "team-a") {
            return new Promise((resolve, reject) => {
              // First call is used for the delayed success/error test below.
              if (rejectA) {
                resolveA = resolve;
                rejectA = reject;
              } else resolve({ board: "Board A", messages: "" });
              rejectA = reject;
            });
          }
          return { board: "Board B", messages: "Nachrichten B" };
        },
        setTeamBoard: () =>
          new Promise((resolve) => {
            boardSaveCalls += 1;
            resolveBoardSave = resolve;
          }),
      },
    });
    installTaskStub();
    gui.setup(host.ctx);
    await flushPromises();
    collect(host.panels[0].render(host.view, host.props)).find((node) => node.type === "tabs").args[0].onChange({ value: "teams" });
    findButton(host, "Team Team A bearbeiten").onPress();
    await flushPromises();
    // Navigate away before Team A's delayed error answer arrives.
    findButton(host, "Zurück").onPress();
    findButton(host, "Team Team B bearbeiten").onPress();
    await flushPromises();
    rejectA({ ok: false, status: 500, json: { message: "Verspäteter Board-Fehler" }, text: "Verspäteter Board-Fehler" });
    await flushPromises();
    let text = JSON.stringify(host.panels[0].render(host.view, host.props));
    expect(text).not.toContain("Verspäteter Board-Fehler");
    expect(host.editors.some((item: any) => item.Text() === "Board B")).toBe(true);

    // Start a delayed board save for Team B, then leave the editor before it resolves.
    findButton(host, "Team-Board speichern").onPress();
    await flushPromises();
    expect(boardSaveCalls).toBe(1);
    findButton(host, "Zurück").onPress();
    resolveBoardSave({ board: "Board B gespeichert", messages: "" });
    await flushPromises();
    text = JSON.stringify(host.panels[0].render(host.view, host.props));
    expect(text).not.toContain("Team-Board gespeichert");
    expect(host.toasts.some((toast: any) => toast.title === "Team-Board gespeichert")).toBe(false);
    void resolveA;
  });

  it("ignores a delayed failed board save response after navigation and clears nothing globally", async () => {
    const gui = await loadGui();
    let rejectSave: (value: any) => void = () => undefined;
    const host = setupFakeHost({
      teams: [team("team-a", "Team A", "agent-alpha"), team("team-b", "Team B", "agent-alpha")],
      rpc: {
        getTeamBoard: (input) => ({ board: `Board ${input.id}`, messages: "" }),
        setTeamBoard: () =>
          new Promise((_resolve, reject) => {
            rejectSave = reject;
          }),
      },
    });
    installTaskStub();
    gui.setup(host.ctx);
    await flushPromises();
    collect(host.panels[0].render(host.view, host.props)).find((node) => node.type === "tabs").args[0].onChange({ value: "teams" });
    findButton(host, "Team Team A bearbeiten").onPress();
    await flushPromises();
    findButton(host, "Team-Board speichern").onPress();
    await flushPromises();
    findButton(host, "Zurück").onPress();
    rejectSave({ ok: false, status: 409, json: { message: "Verspäteter Board-Speicherfehler" }, text: "Verspäteter Board-Speicherfehler" });
    await flushPromises();
    const text = JSON.stringify(host.panels[0].render(host.view, host.props));
    expect(text).not.toContain("Verspäteter Board-Speicherfehler");
    expect(host.toasts.some((toast: any) => String(toast.description ?? "").includes("Verspäteter"))).toBe(false);
  });

  it("ignores delayed team save success and failure after leaving the team editor", async () => {
    const gui = await loadGui();
    let resolveSave: (value: any) => void = () => undefined;
    let rejectSave: (value: any) => void = () => undefined;
    let mode: "resolve" | "reject" = "resolve";
    let calls = 0;
    const host = setupFakeHost({
      teams: [team("team-a", "Team A", "agent-alpha")],
      rpc: {
        saveTeam: () =>
          new Promise((resolve, reject) => {
            calls += 1;
            if (mode === "resolve") resolveSave = resolve;
            else rejectSave = reject;
          }),
      },
    });
    installTaskStub();
    gui.setup(host.ctx);
    await flushPromises();
    collect(host.panels[0].render(host.view, host.props)).find((node) => node.type === "tabs").args[0].onChange({ value: "teams" });
    findButton(host, "Team Team A bearbeiten").onPress();
    await flushPromises();
    findButton(host, "Speichern").onPress();
    await flushPromises();
    findButton(host, "Zurück").onPress();
    resolveSave({ id: "team-a", name: "Team A Neu", memberIDs: ["agent-alpha"], leadID: "agent-alpha" });
    await flushPromises();
    expect(calls).toBe(1);
    expect(host.toasts.some((toast: any) => toast.title === "Team gespeichert")).toBe(false);
    expect(JSON.stringify(host.panels[0].render(host.view, host.props))).toContain("Team A");

    mode = "reject";
    findButton(host, "Team Team A bearbeiten").onPress();
    await flushPromises();
    findButton(host, "Speichern").onPress();
    await flushPromises();
    findButton(host, "Zurück").onPress();
    rejectSave({ ok: false, status: 500, json: { message: "Verspäteter Team-Fehler" }, text: "Verspäteter Team-Fehler" });
    await flushPromises();
    expect(calls).toBe(2);
    expect(JSON.stringify(host.panels[0].render(host.view, host.props))).not.toContain("Verspäteter Team-Fehler");
    expect(host.toasts.some((toast: any) => toast.description === "Verspäteter Team-Fehler")).toBe(false);
  });

  it("validates the skill dialog, edits a custom skill and saves it in the payload", async () => {
    const gui = await loadGui();
    const saved: any[] = [];
    const host = setupFakeHost({
      rpc: {
        save: (input) => {
          saved.push(input);
          return { id: input.id, ...input.input };
        },
      },
    });
    installTaskStub();
    gui.setup(host.ctx);
    await flushPromises();
    findButton(host, "Details").onPress();
    findButton(host, "Eigenen Skill hinzufügen").onPress();
    expect(host.dialogCalls.some((call: any) => call.method === "Open" && call.args[0] === "skill-editor")).toBe(true);
    // Empty name is rejected and the dialog stays open.
    host.editors[19].SetText("Inhalt");
    findDialogButton(host, "skill-editor", "Übernehmen").onPress();
    expect(host.toasts.some((toast: any) => toast.variant === "error" && /Namen/.test(toast.description))).toBe(true);
    expect(host.dialogCalls.some((call: any) => call.method === "Close")).toBe(false);
    // Empty content is rejected as well.
    host.editors[16].SetText("Mein Skill");
    host.editors[19].SetText("");
    findDialogButton(host, "skill-editor", "Übernehmen").onPress();
    expect(host.toasts.some((toast: any) => toast.variant === "error" && /Inhalt/.test(toast.description))).toBe(true);
    expect(host.dialogCalls.some((call: any) => call.method === "Close")).toBe(false);
    host.editors[17].SetText("mein-skill");
    host.editors[18].SetText("Beschreibung");
    host.editors[19].SetText("Anleitung");
    findDialogButton(host, "skill-editor", "Übernehmen").onPress();
    expect(host.dialogCalls.some((call: any) => call.method === "Close")).toBe(true);
    let text = JSON.stringify(host.panels[0].render(host.view, host.props));
    expect(text).toContain("Mein Skill");
    findButton(host, "Skill bearbeiten").onPress();
    host.editors[16].SetText("Mein Skill Neu");
    findDialogButton(host, "skill-editor", "Übernehmen").onPress();
    findButton(host, "Speichern").onPress();
    await flushPromises();
    expect(saved).toHaveLength(1);
    expect(saved[0].input.customSkills).toEqual([
      { id: "mein-skill", name: "Mein Skill Neu", description: "Beschreibung", content: "Anleitung" },
    ]);
  });

  it.each([
    ["de", "Mit „Recherche-Bote“ anfangen", "Speichern", "Recherche-Bote ist bereit", "Chat öffnen", "Es wurde kein Modell gefunden"],
    ["en", "Start with “Research Scout”", "Save", "Research Scout is ready", "Open chat", "No model was found"],
  ])("leads from no agents to the first chat (%s)", async (locale, begin, save, ready, chat, noModel) => {
    const saved: any[] = [];
    const host = setupFakeHost({
      locale,
      agents: [],
      teams: [],
      rpc: {
        save: ({ input }: any) => {
          saved.push(input);
          const created = { ...agent("agent-new", input.name), sessionID: null };
          host.data.agents = [created];
          return created;
        },
        ensureSession: () => {
          host.data.agents = [{ ...host.data.agents[0]!, sessionID: "session-new" }];
          return { sessionID: "session-new", directory: "/tmp/work" };
        },
      },
    });
    installTaskStub();
    (await loadGui()).setup(host.ctx);
    await flushPromises();
    const view = () => JSON.stringify(host.panels[0].render(host.view, host.props));
    const press = async (label: string) => {
      findButton(host, label).onPress();
      await flushPromises(8);
    };
    expect(view()).toContain(noModel);
    await press(begin);
    await press(save);
    expect(saved).toMatchObject([{ preset: "readonly", templateId: "research" }]);
    expect(view()).toContain(ready);
    await press(chat);
    expect(host.opened).toContain("session-new");
    expect(view()).not.toContain(ready);
  });

  it("opens a chat with the panel when none is open yet", async () => {
    const created = { ...agent("agent-new", "Neu"), sessionID: null };
    let agrees = false;
    const host = setupFakeHost({
      confirm: async () => agrees,
      select: (options: any) => options.options.at(-1).value,
      agents: [],
      teams: [],
      rpc: { save: () => ((host.data.agents = [created]), created), ensureSession: ({ id }: any) => ({ sessionID: `chat-${id}`, directory: "/tmp" }), teamSession: ({ id }: any) => ({ sessionID: `chat-${id}`, directory: "/tmp" }) },
    });
    installTaskStub();
    (await loadGui()).setup(host.ctx);
    await flushPromises();
    const press = async () => {
      host.titlebar[0].run();
      await flushPromises(8);
    };
    const panels = () => host.dialogCalls.filter((call: any) => call.method === "OpenPanel").map((call: any) => call.args);
    const saves = () => host.rpcCalls.filter((call) => call.method === "save");
    await press();
    expect(saves()).toEqual([]);
    agrees = true;
    await press();
    expect(saves()).toMatchObject([{ input: { input: { templateId: "research", preset: "readonly" }, routines: [] } }]);
    expect(host.opened).toEqual(["chat-agent-new"]);
    expect(panels()).toEqual([["agents", { sessionId: "chat-agent-new" }]]);

    // From now on there is something to choose from.
    host.data.teams = [team("team-alpha", "Crew", "agent-new")];
    findButton(host, "Aktualisieren").onPress();
    await flushPromises(8);
    host.commands.find((item: any) => item.id === "open").run();
    await flushPromises(8);
    expect(saves()).toHaveLength(1);
    const select = host.dialogCalls.find((call: any) => call.method === "SelectAsync")!;
    expect(select.args[0].options.map((item: any) => item.value)).toEqual(["create-agent", "create-team", "ensureSession:agent-new", "teamSession:team-alpha"]);
    expect(host.opened.at(-1)).toBe("chat-team-alpha");
    expect(panels().at(-1)).toEqual(["agents", { sessionId: "chat-team-alpha" }]);
  });

  it.each([
    ["de", "Neuen Bot erstellen", "Neues Team erstellen", "Chat öffnen oder neu erstellen", "Neu erstellen", "Agenten"],
    ["en", "Create a new bot", "Create a new team", "Open or create a chat", "Create new", "Agents"],
  ])("groups actions before agents and teams in the %s chat picker without changing the active chat shortcut", async (locale, bot, crew, title, create, agents) => {
    const host = setupFakeHost({ locale, select: async () => null });
    installTaskStub();
    (await loadGui()).setup(host.ctx);
    await flushPromises();
    host.titlebar[0].run();
    await flushPromises();
    const picker = host.dialogCalls.find((call) => call.method === "SelectAsync")!.args[0];
    expect(picker.options).toMatchObject([
      { value: "create-agent", label: expect.stringContaining(bot), group: create },
      { value: "create-team", label: expect.stringContaining(crew), group: create },
      { value: "ensureSession:agent-alpha", label: expect.stringContaining("Alpha"), group: agents },
      { value: "teamSession:team-alpha", label: expect.stringContaining("Alpha-Team"), group: "Teams" },
    ]);
    expect(picker.title).toBe(title);
    expect(picker.placeholder).toBe(locale === "de" ? "Agent oder Team wählen …" : "Choose an agent or team …");
    expect(host.opened).toEqual([]);
    expect(host.calls.filter((name) => ["save", "saveTeam", "ensureSession", "teamSession"].includes(name))).toEqual([]);
    host.show("existing");
    host.commands.find((item) => item.id === "open").run();
    host.titlebar[0].run();
    await flushPromises();
    expect(host.dialogCalls.filter((call) => call.method === "SelectAsync")).toHaveLength(1);
    expect(host.dialogCalls.filter((call) => call.method === "TogglePanel").map((call) => call.args)).toEqual([
      ["agents", { sessionId: "existing" }], ["agents", { sessionId: "existing" }],
    ]);
  });

  it.each(["macos", "windows", "linux"] as const)("reserves space for window controls only on macOS in the %s creation window", async (platform) => {
    const host = setupFakeHost({ platform, select: async () => "create-agent" });
    installTaskStub();
    (await loadGui()).setup(host.ctx);
    await flushPromises();
    host.titlebar[0].run();
    await flushPromises();
    const win = host.windows.find((item) => item.id === "create-entry");
    const render = () => win.render(host.view, host.props);
    const checkPage = () => {
      const root = render();
      expect(render()).toBe(root);
      expect(root.args[0].pt ?? 0).toBe(platform === "macos" ? 32 : 0);
      expect(root.args[0].scrollY).not.toBe(true);
      const nodes = collect(root);
      expect(nodes.some((node) => node.args[0]?.label === "Zurück")).toBe(true);
      return nodes;
    };
    checkPage().find((node) => node.args[0]?.label === "Vorlage Leerer Agent").args[0].onPress();
    checkPage().find((node) => node.args[0]?.text === "Eigenen Skill hinzufügen").args[0].onPress();
    expect(checkPage().some((node) => node.args[0]?.key === "field-skill-name")).toBe(true);
    expect(host.panels[0].render(host.view, host.props).args[0].pt ?? 0).toBe(0);
  });

  it.each(["create-agent", "create-team"])("opens %s from the chat picker and only opens the new chat after one save", async (choice) => {
    const bot = choice === "create-agent";
    const host = setupFakeHost({ platform: "macos", select: async () => choice });
    installTaskStub();
    (await loadGui()).setup(host.ctx);
    await flushPromises();
    if (bot) host.titlebar[0].run();
    else host.commands.find((item) => item.id === "open").run();
    await flushPromises();
    const editor = host.windows.find((item) => item.id === "create-entry");
    expect(host.dialogCalls.some((call) => call.method === "WindowsOpen" && call.args[0] === "create-entry")).toBe(true);
    const render = () => editor.render(host.view, host.props);
    expect(render().args[0].pt).toBe(32);
    const control = (key: string) => collect(render()).find((node) => node.args[0]?.key === key)?.args[0];
    if (bot) collect(render()).find((node) => node.args[0]?.label === "Vorlage Team-Lead").args[0].onPress();
    const name = control(bot ? "field-agent-name" : "field-team-name").editor;
    const before = render();
    name.Focus();
    expect(render()).not.toBe(before);
    name.SetText("Nova");
    if (!bot) control("member-agent-alpha").onChange({ checked: true });
    const writes = () => host.rpcCalls.filter(({ method }) => ["save", "saveTeam", "ensureSession", "teamSession", "newChat"].includes(method));
    expect(writes()).toEqual([]);
    expect(host.opened).toEqual([]);
    const save = collect(render()).find((node) => node.type === "button" && node.args[0]?.text === "Speichern").args[0];
    save.onPress();
    save.onPress();
    await flushPromises(8);
    expect(writes()).toMatchObject([
      { method: bot ? "save" : "saveTeam", input: { input: { name: "Nova", ...(bot ? {} : { memberIDs: ["agent-alpha"] }) } } },
      { method: bot ? "ensureSession" : "teamSession", input: { id: bot ? "agent-new" : "team-new" } },
    ]);
    const sessionId = bot ? "session-new" : "team-session-new";
    expect(host.opened).toEqual([sessionId]);
    expect(host.dialogCalls).toContainEqual({ method: "OpenPanel", args: ["agents", { sessionId }] });
    expect(host.dialogCalls).toContainEqual({ method: "WindowsClose", args: ["create-entry"] });
  });

  it.each(["window", "dialog", "panel"])("types only in the newly focused team field in the %s even if the host misses blur", async (surface) => {
    const host = setupFakeHost({ platform: "macos", select: async () => "create-team" });
    if (surface === "dialog") host.ctx.AddWindow = undefined;
    installTaskStub();
    (await loadGui()).setup(host.ctx);
    await flushPromises();
    const panel = host.panels[0];
    if (surface === "panel") {
      host.show("existing");
      collect(panel.render(host.view, host.props)).find((node) => node.type === "tabs").args[0].onChange({ value: "teams" });
      findButton(host, "Neues Team").onPress();
    } else {
      host.titlebar[0].run();
    }
    await flushPromises();
    const form = surface === "panel" ? panel : (surface === "window" ? host.windows : host.dialogs).find((item) => item.id === "create-entry");
    const nodes = () => collect(form.render(host.view, host.props));
    const control = (key: string) => nodes().find((node) => node.args[0]?.key === key).args[0];
    const emoji: FakeEditor = control("field-team-emoji").editor;
    const name: FakeEditor = control("field-team-name").editor;
    const desc: FakeEditor = control("field-team-desc").editor;
    // Reproduce two blue focus rings: focus the next field without first blurring the previous one.
    const type = (text: string) => {
      for (const ed of [emoji, name, desc]) if (ed.Focused()) ed.SetText(ed.Text() + text);
    };
    emoji.Focus();
    emoji.SetText("🍌");
    name.Focus();
    type("Bananen");
    expect(emoji.Text()).toBe("🍌");
    expect(name.Text()).toBe("Bananen");
    desc.Focus();
    type("Obst");
    emoji.Focus();
    emoji.SetText("🍎");
    name.Focus();
    // A delayed signal from the old field must not clear the current focus.
    emoji.FocusChanged.Fire(true);
    type("team");
    expect([emoji.Focused(), name.Focused(), desc.Focused()]).toEqual([false, true, false]);
    name.Blur();
    type("ignored");
    control("member-agent-alpha").onChange({ checked: true });
    nodes().find((node) => node.type === "button" && node.args[0]?.text === "Speichern").args[0].onPress();
    await flushPromises(8);
    expect(host.rpcCalls.filter(({ method }) => method === "saveTeam")).toMatchObject([
      { input: { input: { name: "Bananenteam", emoji: "🍎", description: "Obst" } } },
    ]);
  });

  it.each(["window", "dialog"])("chooses a team emoji from the preview in the %s without losing other fields", async (surface) => {
    const host = setupFakeHost({ platform: "macos", select: async () => "create-team" });
    if (surface === "dialog") host.ctx.AddWindow = undefined;
    installTaskStub();
    (await loadGui()).setup(host.ctx);
    await flushPromises();
    host.titlebar[0].run();
    await flushPromises();
    const form = (surface === "dialog" ? host.dialogs : host.windows).find((item) => item.id === "create-entry");
    const nodes = () => collect(form.render(host.view, host.props));
    const control = (key: string) => nodes().find((node) => node.args[0]?.key === key)?.args[0];
    const name: FakeEditor = control("field-team-name").editor;
    name.Focus();
    name.SetText("Bananenteam");
    expect(control("emoji-preview")).toMatchObject({ role: "button", label: "Emoji auswählen" });
    control("emoji-preview").onPress();
    const search: FakeEditor = control("field-emoji-search").editor;
    search.Focus();
    expect(name.Focused()).toBe(false);
    expect(control("emoji-category").options).toContainEqual({ value: "food", label: "Essen" });
    control("emoji-category").onChange({ value: "food" });
    expect(control("emoji-choice-🍌")).toMatchObject({ role: "button", label: "Banane", help: "Banane" });
    const stale = control("emoji-choice-🍌");
    search.SetText("gibt-es-nicht");
    expect(control("emoji-choice-🍌")).toBeUndefined();
    expect(JSON.stringify(nodes())).toContain("Keine passenden Emojis gefunden.");
    expect(control("open-emoji-picker").text).toBe("Auswahl schließen");
    control("open-emoji-picker").onPress();
    expect(search.Focused()).toBe(false);
    expect(control("field-team-emoji").editor.Text()).toBe("👥");
    control("open-emoji-picker").onPress();
    expect(search.Text()).toBe("");
    stale.onPress();
    expect(control("field-team-emoji").editor.Text()).toBe("👥");
    search.SetText("banana");
    control("emoji-choice-🍌").onPress();
    expect(control("emoji-picker")).toBeUndefined();
    expect(control("field-team-emoji").editor.Text()).toBe("🍌");
    expect(name.Text()).toBe("Bananenteam");
    expect(host.calls).not.toContain("saveTeam");
    control("member-agent-alpha").onChange({ checked: true });
    nodes().find((node) => node.type === "button" && node.args[0]?.text === "Speichern").args[0].onPress();
    await flushPromises(8);
    expect(host.rpcCalls.find((call) => call.method === "saveTeam")?.input.input).toMatchObject({ name: "Bananenteam", emoji: "🍌" });
  });

  it("switches from an animated bot avatar to a searched emoji only on selection in the panel", async () => {
    const host = setupFakeHost();
    installTaskStub();
    (await loadGui()).setup(host.ctx);
    await flushPromises();
    host.show("active");
    findButton(host, "Details").onPress();
    await flushPromises();
    const nodes = () => collect(host.panels[0].render(host.view, host.props));
    const control = (key: string) => nodes().find((node) => node.args[0]?.key === key)?.args[0];
    const preview = () => nodes().find((node) => node.args[0]?.key === "emoji-preview");
    expect(JSON.stringify(preview())).toContain("avatar-spark");
    control("open-emoji-picker").onPress();
    const search: FakeEditor = control("field-emoji-search").editor;
    search.SetText("entwicklerin");
    host.i18n.change("en");
    expect(control("field-emoji-search").label).toBe("Search emoji");
    expect(control("emoji-choice-👩‍💻").label).toBe("Woman developer");
    control("emoji-preview").onPress();
    expect(JSON.stringify(preview())).toContain("avatar-spark");
    expect(control("open-emoji-picker").text).toBe("Choose emoji");
    control("emoji-preview").onPress();
    control("emoji-choice-👩‍💻").onPress();
    expect(JSON.stringify(preview())).toContain("👩‍💻");
    expect(control("field-agent-emoji").editor.Text()).toBe("👩‍💻");
    expect(host.calls).not.toContain("save");
    findButton(host, "Save").onPress();
    await flushPromises(8);
    expect(host.rpcCalls.find((call) => call.method === "save")?.input).toMatchObject({ id: "agent-alpha", input: { emoji: "👩‍💻", avatar: null } });
  });

  it.each(["team", "agent"])("keeps long %s emoji previews inside their tiles without changing the draft", async (kind) => {
    const host = setupFakeHost({ platform: "macos", select: async () => `create-${kind}` });
    installTaskStub();
    (await loadGui()).setup(host.ctx);
    await flushPromises();
    host.titlebar[0].run();
    await flushPromises();
    const win = host.windows.find((item) => item.id === "create-entry");
    const nodes = () => collect(win.render(host.view, host.props));
    if (kind === "agent") {
      nodes().find((node) => node.args[0]?.label === "Vorlage Leerer Agent").args[0].onPress();
      nodes().find((node) => node.args[0]?.key === "avatar-emoji").args[0].onPress();
    }
    const emoji: FakeEditor = nodes().find((node) => node.args[0]?.key === `field-${kind}-emoji`).args[0].editor;
    const previews = () => nodes().filter((node) => node.type === "frame" && (node.args[0]?.w === 52 || node.args[0]?.key === "avatar-emoji"));
    emoji.SetText("Banaaaaaaaaaaaaaaaaaana");
    expect(previews()).toHaveLength(kind === "agent" ? 2 : 1);
    for (const frame of previews()) {
      expect(frame.args[0].clip).toBe(true);
      expect(collect(frame).find((node) => node.type === "text")?.args[1]).toMatchObject({ noWrap: true, truncate: true });
    }
    expect(emoji.Text()).toBe("Banaaaaaaaaaaaaaaaaaana");
    emoji.SetText("👩🏽‍💻");
    for (const frame of previews()) expect(collect(frame).some((node) => node.type === "text" && node.args[0] === "👩🏽‍💻")).toBe(true);
  });

  it("keeps a failed chat picker team draft editable and cancels without creating a session", async () => {
    const host = setupFakeHost({
      select: async () => "create-team",
      rpc: { saveTeam: () => { throw new Error("Speichern fehlgeschlagen"); } },
    });
    installTaskStub();
    (await loadGui()).setup(host.ctx);
    await flushPromises();
    host.titlebar[0].run();
    await flushPromises();
    const editor = host.windows.find((item) => item.id === "create-entry");
    expect(editor).toBeDefined();
    const nodes = () => collect(editor.render(host.view, host.props));
    const byKey = (key: string) => nodes().find((node) => node.args[0]?.key === key).args[0];
    byKey("field-team-name").editor.SetText("Entwurf");
    byKey("member-agent-alpha").onChange({ checked: true });
    nodes().find((node) => node.type === "button" && node.args[0]?.text === "Speichern").args[0].onPress();
    await flushPromises(8);
    expect(JSON.stringify(nodes())).toContain("Speichern fehlgeschlagen");
    expect(byKey("field-team-name").editor.Text()).toBe("Entwurf");
    byKey("cancel").onPress();
    await flushPromises();
    expect(host.dialogCalls).toContainEqual({ method: "WindowsClose", args: ["create-entry"] });
    expect(host.calls.filter((method) => ["saveTeam", "teamSession", "ensureSession"].includes(method))).toEqual(["saveTeam"]);
    expect(host.opened).toEqual([]);
  });

  it("resumes a dismissed chat picker dialog with the skill draft intact and cancels without writing", async () => {
    const host = setupFakeHost({ platform: "macos", select: async () => "create-agent" });
    host.ctx.AddWindow = undefined;
    installTaskStub();
    (await loadGui()).setup(host.ctx);
    await flushPromises();
    host.titlebar[0].run();
    await flushPromises();
    expect(host.dialogCalls).toContainEqual({ method: "Open", args: ["create-entry"] });
    const dialog = () => host.dialogs.find((item) => item.id === "create-entry");
    expect(dialog().render(host.view, {}).args[0].pt ?? 0).toBe(0);
    const nodes = () => collect(dialog().render(host.view, {}));
    const button = (text: string) => nodes().find((node) => [node.args[0]?.label, node.args[0]?.text].includes(text)).args[0];
    const field = (key: string) => nodes().find((node) => node.args[0]?.key === key).args[0].editor;
    button("Vorlage Leerer Agent").onPress();
    field("field-agent-name").SetText("Nova");
    button("Eigenen Skill hinzufügen").onPress();
    button("Übernehmen").onPress();
    expect(collect(dialog().render(host.view, {})).some((node) => node.args[0]?.role === "alert")).toBe(true);
    field("field-skill-name").SetText("Prüfen");
    field("field-skill-content").SetText("Testinhalt");
    dialog().onDismiss();
    host.show("existing");
    expect(() => findButton(host, "Neuer Agent")).toThrow("control not found");
    findButton(host, "Erstellung fortsetzen").onPress();
    expect(field("field-skill-name").Text()).toBe("Prüfen");
    host.i18n.change("en");
    expect(field("field-skill-content").Text()).toBe("Testinhalt");
    button("Apply").onPress();
    expect(field("field-agent-name").Text()).toBe("Nova");
    expect(JSON.stringify(nodes())).toContain("Prüfen");
    button("Cancel").onPress();
    expect(host.dialogCalls.at(-1)?.method).toBe("Close");
    expect(host.opened).toEqual([]);
    expect(host.calls.filter((method) => ["save", "ensureSession", "newChat"].includes(method))).toEqual([]);
    expect(findButton(host, "New agent")).toBeTruthy();
  });

  it("resumes the chat picker window after closing and translates its title without losing the draft", async () => {
    const host = setupFakeHost({ select: async () => "create-team" });
    installTaskStub();
    (await loadGui()).setup(host.ctx);
    await flushPromises();
    host.titlebar[0].run();
    await flushPromises();
    const win = host.windows.find((item) => item.id === "create-entry");
    expect(win).toBeDefined();
    const name = () => collect(win.render(host.view, host.props)).find((node) => node.args[0]?.key === "field-team-name").args[0].editor;
    name().SetText("Nova");
    host.i18n.change("en");
    expect(host.dialogCalls).toContainEqual({ method: "WindowsSetTitle", args: ["create-entry", "New team"] });
    win.onClose();
    expect(win.render(host.view, host.props)).toBeNull();
    host.titlebar[0].run();
    await flushPromises();
    expect(host.dialogCalls.filter((call) => call.method === "SelectAsync")).toHaveLength(1);
    expect(host.dialogCalls.filter((call) => call.method === "WindowsOpen").map((call) => call.args)).toEqual([
      ["create-entry", { title: "Neues Team" }], ["create-entry", { title: "New team" }],
    ]);
    expect(name().Text()).toBe("Nova");
    expect(host.opened).toEqual([]);
    expect(host.calls).not.toContain("saveTeam");
  });

  it("does not overwrite an existing panel draft from the chat picker", async () => {
    const host = setupFakeHost({ select: async () => "create-team" });
    installTaskStub();
    (await loadGui()).setup(host.ctx);
    await flushPromises();
    host.show("existing");
    findButton(host, "Details").onPress();
    await flushPromises();
    host.editors.find((item) => item.Text() === "Alpha")!.SetText("Nicht gespeichert");
    host.show(null);
    host.titlebar[0].run();
    await flushPromises();
    expect(host.dialogCalls.some((call) => call.method === "WindowsOpen")).toBe(false);
    expect(host.toasts.at(-1)?.description).toContain("Entwurf");
    host.show("existing");
    findButton(host, "Speichern").onPress();
    await flushPromises(8);
    expect(host.rpcCalls.find((call) => call.method === "save")?.input).toMatchObject({ id: "agent-alpha", input: { name: "Nicht gespeichert" } });
  });

  it("does not create the first agent twice when its chat fails to open", async () => {
    const host = setupFakeHost({
      confirm: async () => true,
      agents: [],
      teams: [],
      rpc: {
        save: () => {
          const created = { ...agent("agent-new", "Neu"), sessionID: null };
          host.data.agents = [created];
          return created;
        },
        ensureSession: () => {
          throw new Error("Kein Chat");
        },
      },
    });
    installTaskStub();
    (await loadGui()).setup(host.ctx);
    await flushPromises();
    for (let click = 0; click < 2; click += 1) {
      host.titlebar[0].run();
      await flushPromises(8);
    }
    expect(host.toasts.some((toast: any) => toast.description === "Kein Chat")).toBe(true);
    expect(host.rpcCalls.filter((call) => call.method === "save")).toHaveLength(1);
  });

  it("creates nothing when another window was faster", async () => {
    const host = setupFakeHost({
      agents: [],
      teams: [],
      confirm: async () => {
        host.data.agents = [agent("agent-other", "Schneller")];
        return true;
      },
      select: async () => null,
    });
    installTaskStub();
    (await loadGui()).setup(host.ctx);
    await flushPromises();
    host.titlebar[0].run();
    await flushPromises(8);
    expect(host.rpcCalls.filter((call) => call.method === "save")).toEqual([]);
    expect(host.dialogCalls.some((call: any) => call.method === "SelectAsync")).toBe(true);
  });

  it("saves a new agent once on a double click", async () => {
    const host = setupFakeHost({ agents: [], teams: [] });
    installTaskStub();
    (await loadGui()).setup(host.ctx);
    await flushPromises();
    findButton(host, "Mit „Recherche-Bote“ anfangen").onPress();
    await flushPromises();
    const save = findButton(host, "Speichern");
    save.onPress();
    save.onPress();
    await flushPromises(8);
    expect(host.rpcCalls.filter((call) => call.method === "save")).toHaveLength(1);
  });

  it("shows the first steps only to those who need them", async () => {
    const fresh = (id: string) => ({ ...agent(id, id), sessionID: null });
    const model = { providerID: "p", id: "m", name: "M", variants: [] };
    const shown = async (options: FakeHostOptions) => {
      const host = setupFakeHost({ teams: [], models: [model], ...options });
      installTaskStub();
      (await loadGui()).setup(host.ctx);
      await flushPromises();
      return JSON.stringify(host.panels[0].render(host.view, host.props));
    };
    expect(await shown({ agents: [] })).not.toContain("kein Modell gefunden");
    expect(await shown({ agents: [fresh("a")] })).toContain("a ist bereit");
    expect(await shown({ agents: [fresh("a"), fresh("b")] })).not.toContain("ist bereit");
    expect(await shown({ agents: [agent("a", "a")] })).not.toContain("ist bereit");
  });

  it("decides sizes, colors and spacing of text and frames in one place (docs/DESIGN.md)", () => {
    const read = (file: string) => fs.readFileSync(path.resolve(import.meta.dirname, "..", file), "utf8");
    const views = read("gui/init.ts");
    // Buttons, avatars and color dots are not frames of this kind.
    expect(views.match(/fill: "(surface|status)-[^"]*",? border|radius: (8|9)\b|ui\.text\([^\n]*color: "text-/g)).toBeNull();
    expect(views.match(/ui\.loader\(|ui\.divider\(|scrollY: true/g)).toEqual(["scrollY: true"]);
    // Measured against the backgrounds in use: text-weak 2.7–3.7:1, text-weaker 1.5–2.7:1, status-warning 2.2–2.5:1 in the light scheme. 4.5:1 is needed.
    for (const source of [views, read("gui/parts.ts")]) expect(source.match(/color: "(text-weak|text-weaker|text-faint|status-warning|status-danger)"/g)).toBeNull();
    // text-base only reaches 4.49:1 there.
    expect(views + read("gui/parts.ts")).not.toContain('fill: "surface-2"');
  });

  it("continues with the keyboard at the right entry after saving and deleting", async () => {
    const entries = [agent("a", "Anna"), agent("b", "Bert"), agent("c", "Carl")];
    const setup = async (options: FakeHostOptions = {}) => {
      const host: ReturnType<typeof setupFakeHost> = setupFakeHost({
        agents: [...entries],
        teams: [],
        confirm: async () => true,
        rpc: {
          save: ({ id, input }: any) => {
            const saved = { ...agent(id ?? "new", input.name), sessionID: null };
            if (!id) host.data.agents = [...host.data.agents, saved];
            return saved;
          },
          remove: ({ id }: any) => void (host.data.agents = host.data.agents.filter((item: any) => item.id !== id)),
        },
        ...options,
      });
      installTaskStub();
      (await loadGui()).setup(host.ctx);
      await flushPromises();
      host.show("session-a");
      const press = async (label: string, index = 0) => {
        const buttons = collect(host.panels[0].render(host.view, host.props)).filter((node) => node.type === "button" && node.args?.[0]?.text === label);
        buttons[index]!.args[0].onPress();
        await flushPromises(8);
      };
      const focused = () => host.dialogCalls.filter((call: any) => call.method === "Focus").map((call: any) => call.args[0]);
      return { host, press, focused };
    };

    const { press, focused } = await setup();
    await press("Details", 1);
    await press("Speichern");
    await press("Details", 1);
    await press("Löschen");
    await press("Details", 1);
    await press("Löschen");
    await press("Details");
    await press("Löschen");
    // The one that moved up, then the one before, and finally the button for a new one.
    expect(focused()).toEqual(["edit-b", "edit-c", "edit-a", "new-entry"]);

    const first = await setup({ agents: [] });
    await first.press("Mit „Recherche-Bote“ anfangen");
    await first.press("Speichern");
    expect(first.focused()).toEqual(["first-chat"]);

    // Whoever writes in the chat in the meantime is not interrupted.
    const elsewhere = await setup({ writing: true });
    await elsewhere.press("Details");
    await elsewhere.press("Speichern");
    expect(elsewhere.focused()).toEqual([]);
  });

  it("does the same for teams and routines (H208, W297, H207, H210)", async () => {
    const alpha = { ...agent("a", "Anna"), sessionID: null, routines: [entry()] };
    const host = setupFakeHost({
      agents: [alpha],
      teams: [],
      confirm: async () => true,
      rpc: {
        get: () => alpha,
        getTeamBoard: () => ({ board: "" }),
        saveRoutine: ({ routineId }: any) => ({ id: routineId ?? "routine-2", agent: alpha }),
        removeRoutine: () => ({ agent: alpha }),
        save: ({ id, input }: any) => ({ ...alpha, id: id ?? "new", name: input.name }),
        saveTeam: ({ id }: any) => {
          const saved = team(id ?? "team-new", "Crew", "a");
          host.data.teams = [saved];
          return saved;
        },
        removeTeam: () => void (host.data.teams = []),
      },
    });
    installTaskStub();
    (await loadGui()).setup(host.ctx);
    await flushPromises();
    host.show("session-a");
    const press = async (label: string) => {
      findButton(host, label).onPress();
      await flushPromises(8);
    };
    const target = () => host.dialogCalls.filter((call: any) => call.method === "Focus").at(-1)?.args[0];
    const keys = () => collect(host.panels[0].render(host.view, host.props)).map((node) => node.args?.[0]?.key);

    // The only agent has no chat yet, but it is not new.
    await press("Details");
    await press("Speichern");
    expect(target()).toBe("edit-a");

    await press("Details");
    await press("Bearbeiten");
    await press("Speichern");
    expect(target()).toBe("edit-routine-1");
    await press("Bearbeiten");
    await press("Entfernen");
    expect(target()).toBe("add-routine");
    await press("Routine hinzufügen");
    await press("Speichern");
    expect(target()).toBe("edit-routine-2");
    await press("Zurück");

    // Routines of an agent that is not saved yet have no id.
    await press("Neuer Agent");
    collect(host.panels[0].render(host.view, host.props)).find((node) => /Leerer/.test(node.args?.[0]?.label ?? ""))!.args[0].onPress();
    await flushPromises();
    await press("Routine hinzufügen");
    await press("Übernehmen");
    expect(target()).toBe("edit-new-0");
    expect(keys()).toContain("edit-new-0");
    await press("Bearbeiten");
    expect(findButton(host, "Abbrechen").focusReturn).toBe("edit-new-0");
    await press("Entfernen");
    expect(target()).toBe("add-routine");
    await press("Zurück");

    collect(host.panels[0].render(host.view, host.props)).find((node) => node.type === "tabs")!.args[0].onChange({ value: "teams" });
    host.data.teams = [team("team-new", "Crew", "a")];
    await press("Aktualisieren");
    await press("Team Crew bearbeiten");
    await press("Speichern");
    expect(target()).toBe("edit-team-new");
    await press("Team Crew bearbeiten");
    await press("Team löschen");
    expect(target()).toBe("new-entry");
  });

  it("gives the keyboard back to a button that was disabled in the meantime, and tells equal buttons apart", async () => {
    const alpha = agent("a", "Anna");
    alpha.routines = [entry()];
    const server = (name: string, status: string) => ({ name, title: null, status, error: null, integrationId: null, accounts: [] });
    let typing = false;
    let services = [{ id: "openai", name: "OpenAI", problem: null, accounts: [{ id: "cred_1", label: "privat", problem: null }] }];
    const host = setupFakeHost({
      agents: [alpha],
      typing: () => typing,
      confirm: async () => true,
      rpc: { get: () => alpha, listIntegrations: () => ({ servers: [server("eins", "connected"), server("zwei", "connected")], serversError: null, services, servicesError: null, available: 0 }) },
      request: () => ({ ok: true, status: 200, json: {}, text: "" }),
    } as any);
    installTaskStub();
    // Only the short waits end; the others would keep asking.
    (globalThis as any).task.wait = (seconds = 0) => (seconds < 1 ? Promise.resolve(0) : new Promise(() => undefined));
    (await loadGui()).setup(host.ctx);
    await flushPromises();
    host.show("session-a");
    const target = () => host.dialogCalls.filter((call: any) => call.method === "Focus").at(-1)?.args[0];
    findButton(host, "Integrationen").onPress();
    await flushPromises();
    const groups = collect(host.panels[0].render(host.view, host.props)).filter((node) => node.args?.[0]?.role === "group").map((node) => node.args[0].label);
    expect(groups).toEqual(["eins", "zwei", "OpenAI"]);
    findButton(host, "Ausschalten").onPress();
    await flushPromises(8);
    expect(target()).toBe("server:eins");
    // The service and its buttons are gone afterwards.
    const disconnect = findButton(host, "Trennen");
    services = [];
    disconnect.onPress();
    await flushPromises(12);
    expect(target()).toBe("connect");
    findButton(host, "Zurück").onPress();
    await flushPromises();
    findButton(host, "Details").onPress();
    await flushPromises();
    findButton(host, "Pausieren").onPress();
    await flushPromises(8);
    expect(target()).toBe("edit-routine-1");
    // Whoever writes in a field in the meantime stays there (W298).
    const before = host.dialogCalls.length;
    typing = true;
    findButton(host, "Pausieren").onPress();
    await flushPromises(8);
    expect(host.dialogCalls.slice(before).filter((call: any) => call.method === "Focus")).toEqual([]);
  });

  it("gives every control a name for screen readers", async () => {
    const alpha = agent("agent-alpha", "Alpha");
    alpha.preset = "custom";
    alpha.routines = [entry()];
    const host = setupFakeHost({ agents: [alpha], rpc: { get: () => alpha, getTeamBoard: () => ({ board: "" }) } });
    installTaskStub();
    (await loadGui()).setup(host.ctx);
    await flushPromises();
    const nodes = () => collect(host.panels[0].render(host.view, host.props));
    const seen = new Set<string>();
    const check = (where: string, tree = nodes()) => {
      for (const node of tree) {
        const props = node.type === "text" ? {} : (node.args?.[0] ?? {});
        const isControl = ["field", "select", "switch", "checkbox", "button", "iconButton"].includes(node.type) || !!props.onPress;
        if (!isControl) continue;
        seen.add(node.type);
        expect(props.label || props.text, `${where}: ${node.type} ${JSON.stringify(props).slice(0, 120)}`).toBeTruthy();
      }
    };
    const press = async (label: string) => {
      findButton(host, label).onPress();
      await flushPromises();
    };
    check("agents");
    await press("Neuer Agent");
    check("templates");
    await press("Zurück");
    await press("Details");
    check("agent");
    const names = nodes().map((node) => node.args?.[0]?.label ?? "");
    expect(names.filter((name) => /^(Farbe|Avatar|Emoji).*, ausgewählt$/.test(name))).toHaveLength(2);
    // The host names a text field after its placeholder, so each one needs a group with its name. It makes that group itself for `mono`.
    const groups = nodes().filter((node) => node.args?.[0]?.role === "group");
    for (const field of nodes().filter((node) => node.type === "field" && !node.args[0].mono)) {
      expect(groups.some((group) => group.args[0].label === field.args[0].label && collect(group.args[1]).some((node) => node.args[0].editor === field.args[0].editor)), field.args[0].label).toBe(true);
    }
    check("skill", collect(host.dialogs.find((item: any) => item.id === "skill-editor").render()));
    await press("Routine hinzufügen");
    for (const value of ["custom-every", "files", "custom-cron"]) {
      nodes().find((node) => node.type === "select")!.args[0].onChange({ value });
      check(`routine ${value}`);
    }
    await press("Abbrechen");
    await press("Zurück");
    nodes().find((node) => node.type === "tabs")!.args[0].onChange({ value: "teams" });
    check("teams");
    await press("Team Alpha-Team bearbeiten");
    check("team");
    await press("Zurück");
    nodes().find((node) => node.type === "tabs")!.args[0].onChange({ value: "control" });
    check("control");
    await press("Integrationen");
    check("integrations");
    expect([...seen]).toEqual(expect.arrayContaining(["field", "select", "switch", "checkbox", "button", "iconButton", "frame", "box"]));
  });

  it("sends the keyboard back to the card a view was opened from", async () => {
    const host = setupFakeHost({ rpc: { getTeamBoard: () => ({ board: "" }) } });
    installTaskStub();
    (await loadGui()).setup(host.ctx);
    await flushPromises();
    const nodes = () => collect(host.panels[0].render(host.view, host.props));
    const keys = () => nodes().map((node) => node.args?.[0]?.key).filter(Boolean);
    for (const [tab, open] of [["agents", "Details"], ["teams", "Team Alpha-Team bearbeiten"]] as const) {
      for (const leave of ["Zurück", "Abbrechen"]) {
        nodes().find((node) => node.type === "tabs")!.args[0].onChange({ value: tab });
        findButton(host, open).onPress();
        await flushPromises();
        // Without a key of its own the host ignores where the button points.
        for (const label of ["Zurück", "Abbrechen"]) expect(findButton(host, label)).toMatchObject({ key: expect.any(String), focusReturn: expect.any(String) });
        const { focusReturn, onPress } = findButton(host, leave);
        onPress();
        await flushPromises();
        expect(keys()).toContain(focusReturn);
        expect(findButton(host, open).key).toBe(focusReturn);
      }
    }
  });

  it("does not leave the keyboard on the Cancel button of the agent after canceling a routine", async () => {
    const alpha = agent("agent-alpha", "Alpha");
    alpha.routines = [entry()];
    const host = setupFakeHost({ agents: [alpha], rpc: { get: () => alpha } });
    installTaskStub();
    (await loadGui()).setup(host.ctx);
    await flushPromises();
    findButton(host, "Details").onPress();
    await flushPromises();
    const editor = ["Zurück", "Abbrechen"].map((label) => findButton(host, label).key);
    const { key, onPress } = findButton(host, "Bearbeiten");
    onPress();
    for (const [index, label] of ["Zurück", "Abbrechen"].entries()) {
      expect(findButton(host, label).focusReturn).toBe(key);
      expect(findButton(host, label).key).not.toBe(editor[index]);
    }
  });

  it("saves damaged data files unchanged when loading fails", async () => {
    const gui = await loadGui();
    const saved: Array<{ name: string; content: any }> = [];
    let broken = true;
    let saveError: Error | null = null;
    let cancelled = false;
    let offline = false;
    const host = setupFakeHost({
      list: async () => {
        if (offline) throw new Error("Verbindung weg");
        if (broken) throw new Error("agents.json enthält kein gültiges JSON");
        return undefined;
      },
      workspace: {
        saveFile: async (name: string, content: any) => {
          if (saveError) throw saveError;
          if (cancelled) return false;
          saved.push({ name, content });
          return true;
        },
      },
      rpc: {
        rawFile: (input) => {
          if (offline) throw new Error("Verbindung weg");
          return input.file ? { filename: input.file, bytes: [0x7b, 0xff, 0xfe, 0x00] } : { blocked: true, files: ["agents.json"] };
        },
      },
    });
    installTaskStub();
    gui.setup(host.ctx);
    await flushPromises();
    const view = () => JSON.stringify(host.panels[0].render(host.view, host.props));
    expect(view()).toContain("kein gültiges JSON");
    expect(view()).toContain("Sichere eine Kopie");
    expect(view()).not.toContain("teams.json");
    findButton(host, "agents.json speichern …").onPress();
    await flushPromises();
    expect(saved).toHaveLength(1);
    expect(saved[0].name).toBe("agents.json");
    expect([...saved[0].content]).toEqual([0x7b, 0xff, 0xfe, 0x00]);
    expect(host.toasts.some((toast: any) => toast.title === "Datei gespeichert")).toBe(true);
    // The reason and the other actions stay visible, also when saving fails.
    expect(view()).toContain("kein gültiges JSON");
    saveError = new Error("Kein Platz");
    findButton(host, "agents.json speichern …").onPress();
    await flushPromises();
    expect(host.toasts.some((toast: any) => toast.description === "Kein Platz" && toast.variant === "error")).toBe(true);
    expect(view()).toContain("kein gültiges JSON");
    saveError = null;
    cancelled = true;
    findButton(host, "agents.json speichern …").onPress();
    await flushPromises();
    expect(host.toasts.some((toast: any) => toast.title === "Die Datei wurde nicht gespeichert")).toBe(true);
    // Nothing can be created or imported, and there are no tabs to leave the view by.
    expect(collect(host.panels[0].render(host.view, host.props)).some((item) => item.type === "tabs")).toBe(false);
    for (const name of ["Importieren und exportieren", "Neuer Agent", "Neues Team"]) expect(() => findButton(host, name), name).toThrow("control not found");
    // A lost connection does not lift the confirmed block.
    offline = true;
    findButton(host, "Erneut laden").onPress();
    await flushPromises();
    expect(host.toasts.some((toast: any) => toast.description === "Verbindung weg")).toBe(true);
    expect(view()).toContain("kein gültiges JSON");
    findButton(host, "agents.json speichern …");
    expect(() => findButton(host, "Neuer Agent")).toThrow("control not found");
    offline = false;
    broken = false;
    findButton(host, "Erneut laden").onPress();
    await flushPromises();
    expect(view()).not.toContain("Sichere eine Kopie");
    expect(view()).not.toContain("kein gültiges JSON");
    expect(view()).toContain("Alpha");
    findButton(host, "Importieren und exportieren");
  });

  it("replaces a loaded list when the bots are blocked later, but not after a connection problem", async () => {
    const gui = await loadGui();
    let failure: "none" | "connection" | "blocked" = "none";
    const paused = agent("agent-alpha", "Alpha");
    paused.routines = [entry()];
    const host = setupFakeHost({
      agents: [paused],
      list: async () => {
        if (failure !== "none") throw new Error(failure === "blocked" ? "Daten gesperrt" : "Verbindung weg");
        return undefined;
      },
      rpc: {
        rawFile: () => {
          if (failure === "connection") throw new Error("Verbindung weg");
          return { blocked: failure === "blocked", files: failure === "blocked" ? ["agents.json"] : [] };
        },
        confirmRoutine: () => {
          if (failure !== "none") throw new Error("Daten gesperrt");
          return {};
        },
        duplicate: () => {
          throw new Error("Daten gesperrt");
        },
      },
    });
    installTaskStub();
    gui.setup(host.ctx);
    await flushPromises();
    const view = () => JSON.stringify(host.panels[0].render(host.view, host.props));
    host.setMenuHandler(async () => "toggle-routine");
    findButton(host, "Mehr").onPress();
    await flushPromises();
    const posts = () => host.requestCalls.filter((call: any) => call.method === "POST").length;
    expect(posts()).toBe(1);

    failure = "connection";
    findButton(host, "Aktualisieren").onPress();
    await flushPromises();
    expect(view()).toContain("Verbindung weg");
    expect(view()).toContain("Alpha");
    failure = "none";
    findButton(host, "Aktualisieren").onPress();
    await flushPromises();
    expect(view()).not.toContain("Verbindung weg");

    // The list is still the old one; the routine request must not get past the block.
    failure = "blocked";
    findButton(host, "Mehr").onPress();
    await flushPromises(8);
    expect(posts()).toBe(1);
    expect(view()).toContain("agents.json speichern …");
    expect(view()).not.toContain("Alpha");
    // One reason, one message.
    expect(host.toasts.filter((toast: any) => toast.description === "Daten gesperrt")).toHaveLength(1);
    failure = "none";
    findButton(host, "Erneut laden").onPress();
    await flushPromises();
    expect(view()).toContain("Alpha");
    expect(view()).not.toContain("Daten gesperrt");

    // Another action fails first, then the block is noticed: its message goes away with the block.
    host.setMenuHandler(async () => "duplicate");
    failure = "blocked";
    findButton(host, "Mehr").onPress();
    await flushPromises();
    expect(view()).toContain("Daten gesperrt");
    findButton(host, "Aktualisieren").onPress();
    await flushPromises();
    findButton(host, "agents.json speichern …");
    failure = "none";
    findButton(host, "Erneut laden").onPress();
    await flushPromises();
    expect(view()).toContain("Alpha");
    expect(view()).not.toContain("Daten gesperrt");
  });

  it("says quietly that the lists are outdated while OpenCode does not answer", async () => {
    const gui = await loadGui();
    let isDown = false;
    const down = () => {
      if (isDown) throw new Error("Verbindung weg");
    };
    const host = setupFakeHost({
      list: async () => {
        down();
        return undefined;
      },
      rpc: {
        rawFile: () => {
          down();
          return { blocked: false, files: [] };
        },
      },
    });
    installTaskStub();
    let tick = () => {};
    (globalThis as any).task.wait = (seconds: number) => new Promise<void>((resolve) => {
      if (seconds === 30) tick = resolve;
    });
    const tree = () => host.panels[0].render(host.view, host.props);
    const view = () => JSON.stringify(tree());
    const next = async () => {
      tick();
      await flushPromises(8);
    };
    const hint = "OpenCode antwortet gerade nicht";
    gui.setup(host.ctx);
    await flushPromises();
    isDown = true;
    await next();
    expect(view()).not.toContain(hint);
    await next();
    expect(view()).toContain(hint);
    expect(view()).toContain("Alpha");
    const tab = (value: string) => collect(tree()).find((item) => item.type === "tabs")!.args[0].onChange({ value });
    tab("teams");
    expect(view()).toContain(hint);
    // It has its own messages.
    tab("control");
    expect(view()).not.toContain(hint);
    tab("agents");
    expect(host.toasts).toEqual([]);
    // After asking by hand the reason is shown instead, not both.
    findButton(host, "Aktualisieren").onPress();
    await flushPromises(8);
    expect(view()).toContain("Verbindung weg");
    expect(view()).not.toContain(hint);
    isDown = false;
    await next();
    expect(view()).not.toContain(hint);
    expect(view()).not.toContain("Verbindung weg");
    isDown = true;
    await next();
    expect(view()).not.toContain(hint);
  });

  it("shows no number of agents and teams before they are loaded", async () => {
    const gui = await loadGui();
    const host = setupFakeHost({ list: () => new Promise(() => undefined) });
    installTaskStub();
    gui.setup(host.ctx);
    await flushPromises();
    const tabs = collect(host.panels[0].render(host.view, host.props)).find((item) => item.type === "tabs")!.args[0];
    expect(tabs.items.slice(0, 2).map((item: any) => item.badge)).toEqual([undefined, undefined]);
  });

  it("keeps the error of the first load after changing the tab", async () => {
    const gui = await loadGui();
    const host = setupFakeHost({
      list: async () => {
        throw new Error("Verbindung weg");
      },
    });
    installTaskStub();
    gui.setup(host.ctx);
    await flushPromises();
    const tree = () => host.panels[0].render(host.view, host.props);
    collect(tree()).find((item) => item.type === "tabs")!.args[0].onChange({ value: "teams" });
    expect(JSON.stringify(tree())).toContain("Verbindung weg");
    findButton(host, "Erneut laden");
  });

  it("ignores late answers from before the block and keeps the input of an open editor", async () => {
    const gui = await loadGui();
    let blocked = false;
    let held: Array<() => void> | null = null;
    const hold = async () => {
      if (held) await new Promise<void>((resolve) => held!.push(resolve));
    };
    const alpha = agent("agent-alpha", "Alpha");
    alpha.routines = [entry()];
    const host = setupFakeHost({
      agents: [alpha],
      list: async () => {
        if (blocked) throw new Error("Daten gesperrt");
        await hold();
        return undefined;
      },
      rpc: {
        rawFile: () => ({ blocked, files: blocked ? ["agents.json"] : [] }),
        confirmRoutine: async () => {
          await hold();
          return {};
        },
      },
    });
    installTaskStub();
    gui.setup(host.ctx);
    await flushPromises();
    const view = () => JSON.stringify(host.panels[0].render(host.view, host.props));
    host.setMenuHandler(async () => "toggle-routine");
    const reload = findButton(host, "Aktualisieren").onPress;
    held = [];
    findButton(host, "Mehr").onPress();
    reload();
    await flushPromises();
    expect(held).toHaveLength(2);
    findButton(host, "Neuer Agent").onPress();
    expect(view()).not.toContain("Daten gesperrt");
    const editor = view();
    blocked = true;
    reload();
    await flushPromises();
    // The block replaces the open view as well.
    expect(view()).toContain("Daten gesperrt");
    findButton(host, "agents.json speichern …");
    for (const release of held) release();
    held = null;
    await flushPromises();
    expect(view()).toContain("Daten gesperrt");
    findButton(host, "agents.json speichern …");
    expect(host.requestCalls.filter((call: any) => call.method === "POST")).toEqual([]);
    blocked = false;
    findButton(host, "Erneut laden").onPress();
    await flushPromises();
    expect(view()).toBe(editor);
  });

  it("does not pause a routine that the server does not confirm (K191)", async () => {
    const gui = await loadGui();
    const alpha = agent("agent-alpha", "Alpha");
    alpha.routines = [entry()];
    const host = setupFakeHost({
      agents: [alpha],
      rpc: {
        confirmRoutine: () => {
          throw new Error("inzwischen geändert");
        },
      },
    });
    installTaskStub();
    gui.setup(host.ctx);
    await flushPromises();
    host.setMenuHandler(async () => "toggle-routine");
    findButton(host, "Mehr").onPress();
    await flushPromises();
    expect(host.requestCalls.filter((call: any) => call.method === "POST")).toEqual([]);
    expect(JSON.stringify(host.panels[0].render(host.view, host.props))).toContain("inzwischen geändert");
  });

  it("exports and imports agents through workspace capabilities and handles cancellations and errors", async () => {
    const gui = await loadGui();
    let saveFileOk = true;
    let importFail = false;
    let pick: string[] | null = ["/tmp/agent.json"];
    const host = setupFakeHost({
      workspace: {
        saveFile: async () => saveFileOk,
        pickFile: async () => pick,
      },
      rpc: {
        exportAgent: () => ({ filename: "alpha.json", data: "{\"name\":\"Alpha\"}" }),
        importFile: (input) => {
          if (importFail) return { ok: false, status: 500, json: { message: "Import kaputt" }, text: "Import kaputt" };
          return { id: "agent-imported", name: "Importiert", input };
        },
      },
    });
    installTaskStub();
    gui.setup(host.ctx);
    await flushPromises();
    host.setMenuHandler(async () => "export");
    findButton(host, "Mehr").onPress();
    await flushPromises();
    expect(host.workspaceCalls.some((call: any) => call.method === "SaveFile")).toBe(true);
    expect(host.rpcCalls.some((call: any) => call.method === "exportAgent" && call.input.id === "agent-alpha")).toBe(true);
    expect(host.toasts.some((toast: any) => toast.title === "Agent exportiert")).toBe(true);
    // Cancelled save reports no export toast.
    saveFileOk = false;
    findButton(host, "Mehr").onPress();
    await flushPromises();
    expect(host.toasts.filter((toast: any) => toast.title === "Agent exportiert")).toHaveLength(1);
    // A rejected Workspace save surfaces as an error instead of a success toast.
    const failingExport = setupFakeHost({
      workspace: {
        saveFile: async () => {
          throw new Error("Workspace-Speichern verweigert");
        },
      },
      rpc: { exportAgent: () => ({ filename: "alpha.json", data: "{}" }) },
    });
    installTaskStub();
    gui.setup(failingExport.ctx);
    await flushPromises();
    failingExport.setMenuHandler(async () => "export");
    findButton(failingExport, "Mehr").onPress();
    await flushPromises();
    expect(JSON.stringify(failingExport.panels[0].render(failingExport.view, failingExport.props))).toContain(
      "Workspace-Speichern verweigert",
    );

    host.setMenuHandler(async () => "import");
    findButton(host, "Importieren und exportieren").onPress();
    await flushPromises();
    expect(host.rpcCalls.some((call: any) => call.method === "importFile" && call.input.path === "/tmp/agent.json")).toBe(true);
    expect(host.toasts.some((toast: any) => toast.title === "Agent importiert")).toBe(true);

    // Cancelled picker and RPC failures surface cleanly.
    pick = null;
    await findButton(host, "Importieren und exportieren").onPress();
    await flushPromises();
    const before = host.rpcCalls.filter((call: any) => call.method === "importFile").length;
    expect(before).toBe(1);
    pick = ["/tmp/kaputt.json"];
    importFail = true;
    await findButton(host, "Importieren und exportieren").onPress();
    await flushPromises();
    expect(JSON.stringify(host.panels[0].render(host.view, host.props))).toContain("Import kaputt");
  });

  it("respects confirm dialogs for agent and team deletion", async () => {
    const gui = await loadGui();
    let confirmed = false;
    const host = setupFakeHost({
      teams: [team("team-a", "Team A", "agent-alpha")],
      confirm: async () => confirmed,
      rpc: {
        remove: () => ({ ok: true }),
        removeTeam: () => ({ ok: true }),
      },
    });
    installTaskStub();
    gui.setup(host.ctx);
    await flushPromises();
    host.setMenuHandler(async () => "delete");
    findButton(host, "Mehr").onPress();
    await flushPromises();
    expect(host.dialogCalls.some((call: any) => call.method === "ConfirmAsync")).toBe(true);
    expect(host.rpcCalls.some((call: any) => call.method === "remove")).toBe(false);
    confirmed = true;
    findButton(host, "Mehr").onPress();
    await flushPromises();
    expect(host.rpcCalls.some((call: any) => call.method === "remove" && call.input.id === "agent-alpha")).toBe(true);
    expect(host.toasts.some((toast: any) => toast.title === "Agent gelöscht")).toBe(true);

    collect(host.panels[0].render(host.view, host.props)).find((node) => node.type === "tabs").args[0].onChange({ value: "teams" });
    confirmed = false;
    findButton(host, "Mehr").onPress();
    await flushPromises();
    expect(host.rpcCalls.some((call: any) => call.method === "removeTeam")).toBe(false);
    confirmed = true;
    findButton(host, "Mehr").onPress();
    await flushPromises();
    expect(host.rpcCalls.some((call: any) => call.method === "removeTeam" && call.input.id === "team-a")).toBe(true);
    expect(host.toasts.some((toast: any) => toast.title === "Team gelöscht")).toBe(true);
  });

  it("shows a rejected host capability as an error banner without losing the panel or actions", async () => {
    const gui = await loadGui();
    const host = setupFakeHost({
      list: () => ({ ok: false, status: 403, json: { message: "Capability server-write wurde verweigert" }, text: "" }),
    });
    installTaskStub();
    gui.setup(host.ctx);
    await flushPromises();
    expect(host.panels).toHaveLength(1);
    const text = JSON.stringify(host.panels[0].render(host.view, host.props));
    expect(text).toContain("Capability server-write wurde verweigert");
    expect(text).toContain("Agents");
    expect(text).toContain("Neuer Agent");
    // A workspace capability rejection is surfaced too instead of throwing out of the GUI.
    const gui2 = await loadGui();
    const workspaceHost = setupFakeHost({
      workspace: {
        pickFile: async () => {
          throw new Error("Capability workspace-write verweigert");
        },
      },
    });
    installTaskStub();
    gui2.setup(workspaceHost.ctx);
    await flushPromises();
    workspaceHost.setMenuHandler(async () => "import");
    await findButton(workspaceHost, "Importieren und exportieren").onPress();
    await flushPromises();
    expect(JSON.stringify(workspaceHost.panels[0].render(workspaceHost.view, workspaceHost.props))).toContain(
      "Capability workspace-write verweigert",
    );
  });
});

describe("GUI language", () => {
  it("shows English for an unknown language and follows a language change", async () => {
    const host = setupFakeHost({ locale: "fr" });
    const gui = await loadGui();
    gui.setup(host.ctx);
    await flushPromises();
    expect(findButton(host, "New agent")).toBeTruthy();
    expect(host.commands.map((command) => command.title)).toEqual(["Open agents panel"]);

    host.i18n.change("de");
    expect(host.rpcCalls[0]).toMatchObject({ method: "list", input: { locale: "fr" } });
    expect(findButton(host, "Neuer Agent")).toBeTruthy();
    expect(host.commands.map((command) => command.title)).toEqual(["Agents-Panel öffnen"]);
    expect(host.dialogs.filter((dialog) => dialog.id === "skill-editor").map((dialog) => dialog.title)).toEqual(["Eigener Skill"]);
  });

  it("translates a visible validation error after a language change (W186)", async () => {
    const host = setupFakeHost({ locale: "en" });
    const gui = await loadGui();
    installTaskStub();
    gui.setup(host.ctx);
    await flushPromises();
    collect(host.panels[0].render(host.view, host.props)).find((node) => node.type === "tabs").args[0].onChange({ value: "teams" });
    findButton(host, "New team").onPress();
    await flushPromises();
    findButton(host, "Save").onPress();
    await flushPromises();
    const panel = () => JSON.stringify(host.panels[0].render(host.view, host.props));
    expect(panel()).toMatch(/Please give the team a name\.|Choose at least one member for the team\./);
    host.i18n.change("de");
    expect(panel()).toMatch(/Bitte gib dem Team einen Namen\.|Wähle mindestens ein Mitglied für das Team aus\./);
  });

  it.each([
    ["en", "More", ["another member takes over as lead", "are deleted with their chat and board: Solo", "This cannot be undone."], "Alpha (copy)"],
    ["de", "Mehr", ["übernimmt ein anderes Mitglied die Team-Leitung", "samt Team-Chat und Board gelöscht: Solo", "Das lässt sich nicht rückgängig machen."], "Alpha (Kopie)"],
  ])("warns about all consequences and names copies in %s", async (locale, more, warnings, copyName) => {
    const pair = { ...team("team-pair", "Pair", "agent-alpha"), memberIDs: ["agent-alpha", "agent-beta"] };
    const host = setupFakeHost({
      locale,
      agents: [agent("agent-alpha", "Alpha")],
      teams: [pair, { ...team("team-solo", "Solo", "agent-alpha"), memberIDs: ["agent-alpha"] }],
      confirm: async () => false,
      rpc: { duplicate: () => agent("agent-copy", copyName) },
    });
    const gui = await loadGui();
    installTaskStub();
    gui.setup(host.ctx);
    await flushPromises();
    host.setMenuHandler(async () => "delete");
    findButton(host, more).onPress();
    await flushPromises();
    const dialog = JSON.stringify(host.dialogCalls.find((call: any) => call.method === "ConfirmAsync"));
    for (const warning of warnings) expect(dialog).toContain(warning);
    host.setMenuHandler(async () => "duplicate");
    findButton(host, more).onPress();
    await flushPromises();
    expect(host.rpcCalls.find((call: any) => call.method === "duplicate")?.input.name).toBe(copyName);
  });
});

describe("control center", () => {
  const run = (id: string, patch: Partial<RunInfo> = {}): RunInfo => ({
    id,
    kind: "agent",
    agentId: "agent-alpha",
    teamId: null,
    name: `Lauf ${id}`,
    sessionID: `session-${id}`,
    trigger: "manual",
    started: Date.UTC(2026, 11, 24, 8, 0, 0),
    ended: Date.UTC(2026, 11, 24, 8, 1, 5),
    outcome: "succeeded",
    usage: { cost: 0, input: 12345, output: 678, reasoning: 9, cacheRead: 11, cacheWrite: 12 },
    ...patch,
  });
  const running = (id: string, patch: Partial<RunInfo> = {}) => run(id, { outcome: "running", ended: null, usage: null, ...patch });
  const render = (host: any) => host.panels[0].render(host.view, host.props);
  const texts = (host: any): string[] =>
    collect(render(host)).flatMap((node) => (node.type === "text" ? [node.args[0]] : node.type === "badge" ? [node.args[0].text] : []));
  const tabs = (host: any) => collect(render(host)).find((node) => node.type === "tabs").args[0];

  async function open(options: FakeHostOptions) {
    installTaskStub();
    const gui = await loadGui();
    const host = setupFakeHost(options);
    gui.setup(host.ctx);
    await flushPromises();
    tabs(host).onChange({ value: "control" });
    return host;
  }

  it("lists running and finished runs apart and counts the running ones on the tab", async () => {
    const host = await open({ rpc: { listRuns: () => ({ runs: [running("a", { trigger: "routine" }), run("b")], error: null }) } });
    expect(tabs(host).items.find((item: any) => item.id === "control")).toEqual({ id: "control", label: "Zentrale", badge: "1" });
    const shown = texts(host);
    const at = (text: string) => shown.findIndex((item) => item.includes(text));
    expect(at("Läuft gerade")).toBeLessThan(at("Lauf a"));
    expect(at("Lauf a")).toBeLessThan(at("Letzte Läufe"));
    expect(at("Letzte Läufe")).toBeLessThan(at("Lauf b"));
    expect(shown.some((text) => text.startsWith("Routine · "))).toBe(true);
    expect(shown.some((text) => text.startsWith("Von Hand gestartet · ") && text.endsWith(" · 1 min 5 s"))).toBe(true);
    expect(shown).toContain("12.345 Token rein, 678 raus");
  });

  it("names what is unknown and never shows a price of 0 as an amount", async () => {
    const host = await open({
      rpc: { listRuns: () => ({ runs: [run("a"), run("b", { trigger: null, outcome: "unknown", ended: null, usage: null })], error: null }) },
    });
    findButton(host, "Details zu Lauf a anzeigen").onPress();
    expect(texts(host)).toContain("Kein Preis gemeldet");
    expect(texts(host).join("|")).not.toContain("$");
    findButton(host, "Details zu Lauf b anzeigen").onPress();
    const shown = texts(host);
    for (const text of ["Ergebnis unbekannt", "Auslöser unbekannt", "Nicht beobachtet", "Nicht verfügbar", "Verbrauch nicht verfügbar"]) expect(shown).toContain(text);
    expect(shown).not.toContain("Kein Preis gemeldet");
  });

  it("says when events are missing, and shows nothing outdated as current", async () => {
    let answer: any = { runs: [running("a"), run("b")], error: null, interrupted: true, unreachable: ["session-a"] };
    const host = await open({ rpc: { listRuns: () => answer } });
    const shown = texts(host);
    expect(shown.filter((text) => text.startsWith("Die Verbindung zu den Ereignissen von OpenCode ist unterbrochen."))).toHaveLength(1);
    for (const text of ["Nicht aktuell", "Beim letzten Stand aktiv", "Lauf b"]) expect(shown).toContain(text);
    expect(shown).not.toContain("Arbeitet …");
    expect(tabs(host).items.find((item: any) => item.id === "control").badge).toBeFalsy();
    answer = { runs: [running("a"), run("b")], error: null, interrupted: false, unreachable: [] };
    findButton(host, "Aktualisieren").onPress();
    await flushPromises();
    expect(texts(host).join("|")).not.toContain("unterbrochen");
    expect(texts(host)).toContain("Arbeitet …");
  });

  it("updates on its own when the server reports a change (W238)", async () => {
    let interrupted = false;
    let loads = 0;
    const host = await open({ rpc: { listRuns: () => (loads++, { runs: [run("a")], error: null, interrupted, unreachable: [] }) } });
    const waits: Array<() => void> = [];
    (globalThis as any).task.wait = () => new Promise<void>((resolve) => waits.push(resolve));
    const before = loads;
    interrupted = true;
    // Two open folders report it; other changes are none of the history.
    for (const source of ["limits", "runs", "runs"]) host.emitEvent("rpc.agent-sidebar.changed", { type: "rpc.agent-sidebar.changed", serverId: "local", data: { source } });
    for (const go of waits.splice(0)) go();
    await flushPromises();
    expect(loads).toBe(before + 1);
    expect(texts(host).join("|")).toContain("Die Verbindung zu den Ereignissen von OpenCode ist unterbrochen.");
  });

  it("marks only the running run whose chat cannot be reached", async () => {
    const host = await open({ rpc: { listRuns: () => ({ runs: [running("a"), running("b"), run("c")], error: null, unreachable: ["session-a", "session-c"] }) } });
    expect(texts(host).filter((text) => text === "Chat nicht erreichbar")).toHaveLength(1);
    expect(texts(host).filter((text) => text === "Arbeitet …")).toHaveLength(1);
    const hint = "OpenCode gibt zu diesem Chat keine Auskunft. Ob der Lauf noch arbeitet, ist unbekannt.";
    findButton(host, "Details zu Lauf b anzeigen").onPress();
    expect(texts(host)).not.toContain(hint);
    findButton(host, "Details zu Lauf a anzeigen").onPress();
    expect(texts(host)).toContain(hint);
    // Not worth a notice: it may be over in a moment.
    expect(host.notifications ?? []).toEqual([]);
  });

  it("explains a missing usage, but not a missing price", async () => {
    const host = await open({ rpc: { listRuns: () => ({ runs: [run("a"), run("b", { usage: null })], error: null }) } });
    const hint = "Der Verbrauch ließ sich nicht sicher ermitteln, etwa weil die Verbindung zu OpenCode unterbrochen war.";
    findButton(host, "Details zu Lauf a anzeigen").onPress();
    expect(texts(host)).not.toContain(hint);
    findButton(host, "Details zu Lauf b anzeigen").onPress();
    expect(texts(host)).toContain(hint);
  });

  it("shows reason and kind of error, and that a run waits for the user", async () => {
    const host = await open({
      rpc: {
        listRuns: () => ({
          runs: [running("a"), run("b", { outcome: "interrupted", reason: "user" }), run("c", { outcome: "failed", error: "ProviderError" })],
          error: null,
        }),
      },
      sessionGet: (id) => (id === "session-a" ? { status: "waiting-permission" } : null),
    });
    expect(texts(host)).toContain("Braucht dich");
    findButton(host, "Details zu Lauf b anzeigen").onPress();
    expect(texts(host)).toContain("Vom Nutzer gestoppt");
    findButton(host, "Details zu Lauf c anzeigen").onPress();
    expect(texts(host)).toContain("ProviderError");
  });

  it("opens the chat of a run, but not one that is gone or of a finished subtask", async () => {
    const host = await open({
      rpc: { listRuns: () => ({ runs: [run("a"), run("gone"), run("sub", { kind: "member", trigger: "delegation" })], error: null }) },
      request: (_method, path) => (path.endsWith("session-gone") ? { ok: false, status: 404, json: {}, text: "" } : undefined),
    });
    findButton(host, "Details zu Lauf a anzeigen").onPress();
    findButton(host, "Chat öffnen").onPress();
    await flushPromises();
    expect(host.opened).toEqual(["session-a"]);
    findButton(host, "Details zu Lauf gone anzeigen").onPress();
    findButton(host, "Chat öffnen").onPress();
    await flushPromises();
    expect(host.opened).toEqual(["session-a"]);
    expect(texts(host)).toContain("Diesen Chat gibt es nicht mehr.");
    findButton(host, "Details zu Lauf sub anzeigen").onPress();
    expect(() => findButton(host, "Chat öffnen")).toThrow();
  });

  it("asks again when any run starts or ends, and once more shortly after", async () => {
    let runs = [run("a")];
    const host = await open({ rpc: { listRuns: () => ({ runs, error: null }) } });
    let later: (() => void) | undefined;
    (globalThis as any).task.wait = () => new Promise<void>((resolve) => (later = resolve));
    host.emitEvent("session.execution.started", { type: "session.execution.started", serverId: "local", data: { sessionID: "session-b" } });
    await flushPromises();
    expect(texts(host)).not.toContain("Lauf b");
    runs = [running("b"), ...runs];
    later!();
    await flushPromises();
    expect(texts(host)).toContain("Lauf b");
  });

  it("ignores an older answer that arrives late", async () => {
    const answers: Array<(value: any) => void> = [];
    const host = await open({ rpc: { listRuns: () => new Promise((resolve) => answers.push(resolve)) } });
    findButton(host, "Aktualisieren").onPress();
    await flushPromises();
    answers[1]!({ runs: [run("new")], error: null });
    await flushPromises();
    answers[0]!({ runs: [run("old")], error: null });
    await flushPromises();
    expect(texts(host)).toContain("Lauf new");
    expect(texts(host)).not.toContain("Lauf old");
  });

  it("says when the history cannot be fetched and keeps what it knows", async () => {
    let fail = true;
    const host = await open({
      rpc: {
        listRuns: () => {
          if (fail) throw new Error("offline");
          return { runs: [run("a")], error: "disk full" };
        },
      },
    });
    const message = "Die Laufhistorie konnte nicht geladen werden: offline";
    expect(texts(host)).toContain(message);
    expect(texts(host)).not.toContain("Gerade läuft nichts.");
    fail = false;
    findButton(host, "Aktualisieren").onPress();
    await flushPromises();
    expect(texts(host)).not.toContain(message);
    expect(texts(host)).toContain("Die Datei der Laufhistorie ist gerade nicht nutzbar: disk full");
    fail = true;
    findButton(host, "Aktualisieren").onPress();
    await flushPromises();
    expect(texts(host)).toEqual(expect.arrayContaining([message, "Lauf a"]));
  });

  it("removes the error of an older request when the newer one brings back the same runs", async () => {
    const answers: Array<{ resolve: (value: any) => void; reject: (error: Error) => void }> = [];
    let direct = true;
    const same = { runs: [run("a")], error: null };
    const host = await open({ rpc: { listRuns: () => (direct ? same : new Promise((resolve, reject) => answers.push({ resolve, reject }))) } });
    direct = false;
    const refresh = findButton(host, "Aktualisieren");
    refresh.onPress();
    refresh.onPress();
    await flushPromises();
    answers[0]!.reject(new Error("offline"));
    await flushPromises();
    expect(texts(host).join("|")).toContain("offline");
    answers[1]!.resolve(same);
    await flushPromises();
    expect(texts(host).join("|")).not.toContain("offline");
  });

  it("does not present an outdated history as the current state", async () => {
    let answer: () => any = () => ({ runs: [], error: null });
    const host = await open({ rpc: { listRuns: () => answer() } });
    const badge = () => tabs(host).items.find((item: any) => item.id === "control").badge;
    const update = async (next: () => any) => {
      answer = next;
      findButton(host, "Aktualisieren").onPress();
      await flushPromises();
      return texts(host);
    };
    const offline = () => {
      throw new Error("offline");
    };
    expect(texts(host)).toContain("Gerade läuft nichts.");
    let shown = await update(offline);
    expect(shown).toContain("Beim letzten Stand aktiv");
    expect(shown).toContain("Keine laufenden Aufträge in der verfügbaren Historie.");
    expect(shown).not.toContain("Läuft gerade");
    expect(shown).not.toContain("Gerade läuft nichts.");
    shown = await update(() => ({ runs: [running("a")], error: null }));
    expect(shown).toEqual(expect.arrayContaining(["Läuft gerade", "Arbeitet …"]));
    expect(badge()).toBe("1");
    shown = await update(offline);
    expect(shown).toEqual(expect.arrayContaining(["Lauf a", "Nicht aktuell"]));
    expect(shown).not.toContain("Arbeitet …");
    expect(badge()).toBeUndefined();
    shown = await update(() => ({ runs: [], error: "damaged" }));
    expect(shown).not.toContain("Gerade läuft nichts.");
    expect(shown).toContain("Keine beendeten Läufe in der verfügbaren Historie.");
  });

  it.each(["waiting-permission", "waiting-question"])("does not blame an outdated run for a chat that is %s", async (status) => {
    let fail = false;
    const host = await open({
      rpc: {
        listRuns: () => {
          if (fail) throw new Error("offline");
          return { runs: [running("a")], error: null };
        },
      },
      sessionGet: () => ({ status }),
    });
    // Once as the heading of the section, once at the run.
    const needsYou = () => texts(host).filter((text) => text === "Braucht dich").length;
    expect(needsYou()).toBe(2);
    fail = true;
    findButton(host, "Aktualisieren").onPress();
    await flushPromises();
    expect(texts(host)).toContain("Nicht aktuell");
    expect(needsYou()).toBe(1);
  });

  it("opens the chat of a running subtask", async () => {
    const host = await open({ rpc: { listRuns: () => ({ runs: [running("a", { kind: "member", trigger: "delegation" })], error: null }) } });
    findButton(host, "Details zu Lauf a anzeigen").onPress();
    findButton(host, "Chat öffnen").onPress();
    await flushPromises();
    expect(host.opened).toEqual(["session-a"]);
  });

  it("opens no chat when the check fails", async () => {
    let status = 0;
    const host = await open({
      rpc: { listRuns: () => ({ runs: [running("a", { kind: "member", trigger: "delegation" })], error: null }) },
      request: () => ({ ok: false, status, json: null, text: "" }),
    });
    findButton(host, "Details zu Lauf a anzeigen").onPress();
    expect(texts(host)).toContain("Nach dem Ende wird der Verbrauch angezeigt, sofern er ermittelt werden konnte.");
    for (status of [0, 403, 404, 500]) {
      findButton(host, "Chat öffnen").onPress();
      await flushPromises();
      expect(texts(host)).toContain(status === 404 ? "Diesen Chat gibt es nicht mehr." : `Der Chat konnte nicht geprüft werden: ${status}`);
    }
    expect(host.opened).toEqual([]);
  });

  it("keeps the history readable when an entry has an impossible time", async () => {
    const host = await open({ rpc: { listRuns: () => ({ runs: [run("a", { started: 1e300, ended: 1e300 }), run("b")], error: null }) } });
    expect(texts(host)).toContain("Lauf b");
    expect(texts(host)).toContain("Von Hand gestartet · Zeitpunkt unbekannt");
  });

  const approval = (id: string, patch: Record<string, unknown> = {}) => ({
    type: "permission",
    id,
    kind: "agent",
    agentId: "agent-alpha",
    teamId: null,
    name: "Alpha",
    sessionID: `session-${id}`,
    subagent: false,
    action: "shell",
    resources: ["touch a", "rm b"],
    save: ["touch *", "rm *"],
    input: [{ name: "command", value: "touch a && rm b" }],
    directory: "/tmp/work",
    reviewable: true,
    token: `token-${id}`,
    ...patch,
  });

  it("shows approvals with the whole command and answers them without opening the chat", async () => {
    let requests: any[] = [approval("p1"), approval("p2", { kind: "member", teamId: "team-alpha", subagent: true, input: undefined, reviewable: false })];
    const host = await open({
      rpc: {
        listRequests: () => ({ requests, incomplete: false }),
        replyPermission: (input) => {
          requests = requests.filter((item) => item.id !== input.id);
          return {};
        },
      },
    });
    expect(tabs(host).items.find((item: any) => item.id === "control").badge).toBe("2 offen");
    expect(texts(host)).toEqual(expect.arrayContaining(["touch a && rm b", "touch a\nrm b", "Alpha · Alpha-Team · Subagent"]));
    findButton(host, "Einmal erlauben").onPress();
    await flushPromises();
    expect(host.rpcCalls.filter((call) => call.method === "replyPermission").map((call) => call.input)).toMatchObject([{ sessionID: "session-p1", id: "p1", token: "token-p1", decision: "once" }]);
    expect(host.opened).toEqual([]);
    // What cannot be shown in full can only be rejected here.
    expect(texts(host)).toContain("Hier lässt sich nicht alles anzeigen. Öffne zum Erlauben den Chat.");
    for (const button of ["Einmal erlauben", "Immer erlauben …"]) expect(() => findButton(host, button)).toThrow();
    findButton(host, "Ablehnen").onPress();
    await flushPromises();
    expect(host.rpcCalls.at(-2)).toMatchObject({ method: "replyPermission", input: { id: "p2", decision: "reject" } });
    expect(texts(host)).toContain("Gerade wartet nichts auf dich.");
  });

  it("allows permanently only after showing which rule applies to the whole project", async () => {
    let confirm = false;
    const host = await open({ rpc: { listRequests: () => ({ requests: [approval("p1")], incomplete: false }) }, confirm: async () => confirm });
    const replies = () => host.rpcCalls.filter((call) => call.method === "replyPermission");
    findButton(host, "Immer erlauben …").onPress();
    await flushPromises();
    const dialog = host.dialogCalls.find((call) => call.method === "ConfirmAsync")!.args[0];
    expect(dialog.body).toContain("Ordner: /tmp/work\n• shell: touch *\n• shell: rm *");
    expect(dialog.body).toContain("auch für andere Agenten");
    expect(replies()).toEqual([]);
    confirm = true;
    findButton(host, "Immer erlauben …").onPress();
    await flushPromises();
    expect(replies()).toMatchObject([{ input: { id: "p1", decision: "always" } }]);
  });

  it("names every changed file and warns no longer that a subagent may do more than its bot", async () => {
    const files = [{ file: "a.txt", patch: "+neu" }, { file: "b.txt", patch: "-alt" }];
    const requests = [approval("p1", { action: "edit", resources: ["a.txt"], input: undefined, files }), approval("p2", { action: "subagent", save: [] })];
    const host = await open({ rpc: { listRequests: () => ({ requests, incomplete: false }) } });
    const shown = texts(host);
    expect(shown.slice(shown.indexOf("a.txt"), shown.indexOf("a.txt") + 4)).toEqual(["a.txt", "+neu", "b.txt", "-alt"]);
    expect(shown).toEqual(expect.arrayContaining(["Ordner: /tmp/work", "OpenCode fragt an für", "a.txt"]));
    expect(shown.join("|")).not.toContain("Ein Subagent hat eigene Rechte");
  });

  it("does not allow anything while the list is outdated, and marks partial numbers (H136)", async () => {
    let answer: () => any = () => ({ requests: [approval("p1")], incomplete: true });
    const host = await open({ rpc: { listRequests: () => answer() } });
    expect(tabs(host).items.find((item: any) => item.id === "control").badge).toBe("1+ offen");
    expect(findButton(host, "Einmal erlauben").disabled).toBe(false);
    answer = () => {
      throw new Error("offline");
    };
    findButton(host, "Aktualisieren").onPress();
    await flushPromises();
    for (const button of ["Einmal erlauben", "Immer erlauben …"]) expect(findButton(host, button).disabled).toBe(true);
    expect(findButton(host, "Ablehnen").disabled).toBe(false);
  });

  it("shows a question and leads to its chat", async () => {
    const form = { type: "form", id: "f1", kind: "agent", agentId: "agent-alpha", teamId: null, name: "Alpha", sessionID: "session-f1", subagent: false, title: "Welche Farbe?" };
    const host = await open({ rpc: { listRequests: () => ({ requests: [form], incomplete: false }) } });
    expect(texts(host)).toContain("Welche Farbe?");
    expect(() => findButton(host, "Einmal erlauben")).toThrow();
    findButton(host, "Im Chat beantworten").onPress();
    await flushPromises();
    expect(host.opened).toEqual(["session-f1"]);
  });

  it("never claims that nothing is waiting when it does not know", async () => {
    let answer: () => any = () => ({ requests: [], incomplete: true });
    const host = await open({ rpc: { listRequests: () => answer() } });
    const nothing = "Gerade wartet nichts auf dich.";
    expect(texts(host)).toContain("Einige Chats konnten nicht geprüft werden. Dort können weitere Freigaben warten.");
    expect(texts(host)).not.toContain(nothing);
    answer = () => {
      throw new Error("offline");
    };
    host.emitEvent("permission.replied", { type: "permission.replied", serverId: "local", data: {} });
    await flushPromises();
    expect(texts(host)).toContain("Offene Freigaben konnten nicht geladen werden: offline");
    expect(texts(host)).not.toContain(nothing);
    answer = () => ({ requests: [], incomplete: false });
    host.emitEvent("form.created", { type: "form.created", serverId: "local", data: {} });
    await flushPromises();
    expect(texts(host)).toContain(nothing);
  });

  it("looks again when an approval was already answered elsewhere", async () => {
    let requests = [approval("p1")];
    const host = await open({
      rpc: {
        listRequests: () => ({ requests, incomplete: false }),
        replyPermission: () => {
          requests = [];
          throw new Error("Diese Freigabe ist nicht mehr offen.");
        },
      },
    });
    findButton(host, "Einmal erlauben").onPress();
    await flushPromises();
    expect(texts(host)).toEqual(expect.arrayContaining(["Diese Freigabe ist nicht mehr offen.", "Gerade wartet nichts auf dich."]));
  });

  it("shows older runs step by step", async () => {
    const host = await open({ rpc: { listRuns: () => ({ runs: Array.from({ length: 25 }, (_, index) => run(`r${index}`)), error: null }) } });
    expect(texts(host).filter((text) => text.startsWith("Lauf r"))).toHaveLength(20);
    findButton(host, "Mehr anzeigen").onPress();
    expect(texts(host).filter((text) => text.startsWith("Lauf r"))).toHaveLength(25);
    expect(() => findButton(host, "Mehr anzeigen")).toThrow();
  });
});

describe("limits of bots and teams", () => {
  it("shows, checks and saves them on their own", async () => {
    const gui = await loadGui();
    const saved: any[] = [];
    let failure = true;
    const host = setupFakeHost({
      agents: [agent("agent-alpha", "Alpha")],
      teams: [team("team-a", "Team A", "agent-alpha")],
      rpc: {
        getLimits: (input) => {
          if (failure) return { ok: false, status: 500, json: { message: "Datei kaputt" }, text: "Datei kaputt" };
          return input.teamId ? { limits: { dayRuns: 3 }, used: { tokens: 0, cost: 0, runs: 0 }, error: null } : { limits: { runTokens: 5000 }, used: { tokens: 1200, cost: 0, runs: 2 }, error: null };
        },
        setLimits: (input) => (saved.push(input), { limits: input.limits, used: { tokens: 1200, cost: 0, runs: 2 }, error: null }),
      },
    });
    installTaskStub();
    gui.setup(host.ctx);
    await flushPromises();
    const nodes = () => collect(host.panels[0].render(host.view, host.props));
    const field = (label: string) => nodes().find((node) => node.type === "col" && node.args[1]?.[0]?.args?.[0] === label).args[1][1].args[0];
    findButton(host, "Details").onPress();
    await flushPromises();
    expect(JSON.stringify(nodes())).toContain("Datei kaputt");
    expect(field("Tokens pro Lauf").disabled).toBe(true);
    failure = false;
    findButton(host, "Erneut laden").onPress();
    await flushPromises();
    expect(field("Tokens pro Lauf").editor.Text()).toBe("5000");
    expect(JSON.stringify(nodes())).toContain("Heute verbraucht: 1.200 Tokens, 2 Läufe");
    field("Kosten pro Tag in US-Dollar").editor.SetText("1.000");
    findButton(host, "Limits speichern").onPress();
    await flushPromises();
    expect(saved).toEqual([]);
    expect(JSON.stringify(nodes())).toContain("Bitte gib positive Zahlen ein");
    field("Kosten pro Tag in US-Dollar").editor.SetText("2,50");
    field("Tokens pro Lauf").editor.SetText("200.000");
    findButton(host, "Limits speichern").onPress();
    await flushPromises();
    expect(saved).toEqual([{ agentId: "agent-alpha", limits: { runTokens: 200000, dayCost: 2.5 }, locale: "de" }]);
    nodes().find((node) => node.type === "iconButton" && node.args[0].label === "Zurück").args[0].onPress();
    nodes().find((node) => node.type === "tabs").args[0].onChange({ value: "teams" });
    findButton(host, "Team Team A bearbeiten").onPress();
    await flushPromises();
    expect([field("Läufe pro Tag").editor.Text(), field("Tokens pro Lauf").editor.Text()]).toEqual(["3", ""]);
  });
});

describe("limits of the desktop app", () => {
  const files = ["gui/init.ts", ...fs.readdirSync(path.join(repoRoot, "src/gui")).filter((name) => name.endsWith(".ts")).map((name) => `src/gui/${name}`)];
  const parse = (file: string) => ts.createSourceFile(file, fs.readFileSync(path.join(repoRoot, file), "utf8"), ts.ScriptTarget.Latest, true);

  it("uses only icons that OpenCode or the plugin has; others appear as a folder", () => {
    const contract = fs.readFileSync(path.join(repoRoot, "node_modules/@opencode/plugin/gui-experimental/opencode.d.ts"), "utf8");
    const builtin = contract.slice(contract.indexOf("type BuiltinIconName")).split(";")[0]!;
    const known = new Set([...builtin.matchAll(/"([^"]+)"/g)].map((match) => match[1]!));
    for (const file of fs.readdirSync(path.join(repoRoot, "icons"))) known.add(file.replace(/\.svg$/, ""));
    const used = new Set<string>();
    const names = (node: ts.Node): void => {
      // The parts of a comparison are no icon names.
      if (ts.isBinaryExpression(node)) return;
      if (ts.isStringLiteral(node)) used.add(node.text);
      ts.forEachChild(node, names);
    };
    const visit = (node: ts.Node): void => {
      if (ts.isPropertyAssignment(node) && node.name.getText() === "icon") names(node.initializer);
      if (ts.isCallExpression(node) && node.expression.getText() === "ui.icon") names(node.arguments[0]!);
      ts.forEachChild(node, visit);
    };
    visit(parse("gui/init.ts"));
    expect([...used]).toEqual(expect.arrayContaining(["bolt", "brain", "status", "chevron-right"]));
    expect([...used].filter((name) => !known.has(name))).toEqual([]);
  });

  it("does not use Intl, which is missing there", () => {
    for (const file of files) {
      const visit = (node: ts.Node): void => {
        if (ts.isIdentifier(node)) expect(/^(Intl|toLocale\w*)$/.test(node.text), `${file}: ${node.text}`).toBe(false);
        ts.forEachChild(node, visit);
      };
      visit(parse(file));
    }
  });
});

describe("several routines", () => {
  async function open(routines: RoutineEntry[], options: FakeHostOptions = {}) {
    const alpha = agent("agent-alpha", "Alpha");
    alpha.routines = routines;
    const host = setupFakeHost({ ...options, agents: [alpha], rpc: { get: () => alpha, ...options.rpc } });
    installTaskStub();
    (await loadGui()).setup(host.ctx);
    await flushPromises();
    const nodes = () => collect(host.panels[0].render(host.view, host.props));
    return {
      host,
      alpha,
      shown: () => nodes().filter((node) => node.type === "text").map((node) => node.args[0]),
      has: (label: string) => nodes().some((node) => node.type === "button" && node.args[0].text === label),
      type: (value: string, to: string) => nodes().find((node) => node.type === "field" && node.args[0].editor.Text() === value).args[0].editor.SetText(to),
      press: async (label: string) => {
        await findButton(host, label).onPress();
        await flushPromises();
      },
      menu: async (picked: string) => {
        host.setMenuHandler(async () => picked);
        findButton(host, "Mehr").onPress();
        await flushPromises();
      },
      posts: () => host.requestCalls.filter((call) => call.method === "POST").map((call) => call.path.split("/").slice(-2).join(" ")),
      sent: (method: string) => host.rpcCalls.filter((call) => call.method === method).map(({ input }) => { const { locale, ...rest } = input; void locale; return rest; }),
    };
  }
  const answer = (routine: RoutineEntry) => ({ id: routine.id, agent: { ...agent("agent-alpha", "Alpha"), routines: [routine] } });

  it("shows every routine with its state, error and dates", async () => {
    const w = await open([
      entry({ name: "Bericht", nextDueAt: "2026-12-25T08:00:00.000Z", lastRunAt: "2026-12-24T08:00:00.000Z", lastOutcome: "failed" }),
      entry({ id: "routine-2", status: "error", error: "Cron ungültig", automationId: null }),
      entry({ id: "routine-3", status: "missing", automationId: null }),
    ]);
    expect(w.shown().some((text) => text.includes("3 Routinen · Routine mit Fehler"))).toBe(true);
    await w.menu("routines");
    const shown = w.shown();
    expect(shown).toEqual(expect.arrayContaining(["Bericht", "Jeden Tag um 09:00", "Cron ungültig", "Ihre Automation wurde in OpenCode gelöscht."]));
    expect(shown.find((text) => text.includes("Nächster Lauf"))).toMatch(/^Jeden Tag um 09:00 · .*Letzter Lauf: .*\(fehlgeschlagen\)$/);
  });

  it("tells an empty list of routines from one that could not be loaded (W287)", async () => {
    const empty = await open([]);
    await empty.menu("routines");
    expect(empty.shown()).toContain("Noch keine Routinen.");
    expect(empty.has("Routine hinzufügen")).toBe(true);

    const broken = await open([], { repairs: [{ kind: "routines", id: "routines.json", label: "Nicht lesbar" }] });
    expect(broken.shown().some((text) => text.includes("Nicht lesbar"))).toBe(true);
    await broken.menu("routines");
    expect(broken.shown()).toContain("Nicht lesbar");
    expect(broken.shown()).not.toContain("Noch keine Routinen.");
    expect(broken.has("Routine hinzufügen")).toBe(false);
  });

  it("lets a new agent be created without its routine while routines cannot be loaded (W288)", async () => {
    const w = await open([], { repairs: [{ kind: "routines", id: "routines.json", label: "Nicht lesbar" }] });
    await w.press("Neuer Agent");
    const template = collect(w.host.panels[0].render(w.host.view, w.host.props)).find((node) => node.args?.[0]?.onPress && JSON.stringify(node).includes("Routine vorbereitet"));
    template.args[0].onPress();
    expect(w.shown()).toContain("Nicht lesbar");
    expect(w.has("Routine hinzufügen")).toBe(false);
    await w.press("Bearbeiten");
    await w.press("Entfernen");
    expect(w.has("Bearbeiten")).toBe(false);
    await w.press("Speichern");
    expect(w.sent("save")).toMatchObject([{ routines: [] }]);
  });

  it("starts, pauses and resumes exactly the chosen routine", async () => {
    const w = await open([entry({ status: "off", enabled: false, automationId: null }), entry({ id: "routine-2", automationId: "aut-2" })]);
    await w.menu("routines");
    await w.press("Jetzt starten");
    await w.press("Pausieren");
    w.alpha.routines[1]!.status = "paused";
    await w.press("Zurück");
    await w.menu("routines");
    expect(w.has("Jetzt starten")).toBe(false);
    await w.press("Fortsetzen");
    expect(w.posts()).toEqual(["aut-2 run", "aut-2 pause", "aut-2 resume"]);
    expect(w.sent("confirmRoutine")).toEqual(["active", "active", "paused"].map((status) => ({ agentId: "agent-alpha", routineId: "routine-2", automationId: "aut-2", status })));
    expect(w.host.toasts.map((item) => item.title)).toEqual(["Routine gestartet"]);
  });

  it("offers a routine for changed files its own way to start and switch off", async () => {
    const files = entry({ automationId: null, trigger: { type: "files", patterns: ["docs", "*.md"] }, error: "Zu oft" });
    const w = await open([files], { rpc: { saveRoutine: () => answer(files), startRoutine: () => ({}) } });
    expect(w.shown().some((text) => text.includes("Routine mit Fehler"))).toBe(true);
    await w.menu("routines");
    expect(w.shown()).toEqual(expect.arrayContaining(["Wenn sich Dateien ändern: docs, *.md", "Zu oft"]));
    await w.press("Jetzt starten");
    await w.press("Ausschalten");
    expect(w.posts()).toEqual([]);
    expect(w.sent("startRoutine")).toMatchObject([{ agentId: "agent-alpha", routineId: files.id, base: { trigger: files.trigger } }]);
    expect(w.sent("saveRoutine")).toMatchObject([{ routine: { enabled: false, trigger: files.trigger }, base: { enabled: true } }]);
    await w.press("Bearbeiten");
    w.type("docs\n*.md", " docs \n\nsrc/**");
    await w.press("Speichern");
    expect(w.sent("saveRoutine")[1]).toMatchObject({ routine: { trigger: { type: "files", patterns: ["docs", "src/**"] } } });
  });

  it("changes one routine from the editor of its bot and keeps the input there", async () => {
    const second = entry({ id: "routine-2", name: "Bericht", prompt: "Berichte", trigger: { type: "every", every: "2 hours", tz: "Europe/Berlin" } });
    const w = await open([entry(), second], { rpc: { saveRoutine: () => answer(second) } });
    findButton(w.host, "Details").onPress();
    w.host.editors[0]!.SetText("Neuer Name");
    const edit = collect(w.host.panels[0].render(w.host.view, w.host.props)).filter((node) => node.type === "button" && node.args[0].text === "Bearbeiten");
    expect(edit).toHaveLength(2);
    edit[1].args[0].onPress();
    w.type("Berichte", "Berichte kurz");
    await w.press("Speichern");
    const base = { name: "Bericht", enabled: true, prompt: "Berichte", trigger: second.trigger };
    expect(w.sent("saveRoutine")).toEqual([{ agentId: "agent-alpha", routineId: "routine-2", base, routine: { ...base, prompt: "Berichte kurz" } }]);
    // Back in the editor of the bot; saving it leaves the routines alone.
    expect(w.host.editors[0]!.Text()).toBe("Neuer Name");
    await w.press("Speichern");
    const [saved] = w.sent("save");
    expect(saved).toMatchObject({ id: "agent-alpha", input: { name: "Neuer Name" } });
    expect([JSON.parse(JSON.stringify(saved.input)).routine, saved.routineBase, saved.routines]).toEqual([undefined, undefined, undefined]);
  });

  it("adds a routine without a base and keeps a given name out of sight", async () => {
    const w = await open([entry()], { rpc: { saveRoutine: () => answer(entry({ id: "routine-2" })) } });
    await w.menu("routines");
    await w.press("Routine hinzufügen");
    await w.press("Speichern");
    const [added] = w.sent("saveRoutine");
    expect(Object.keys(added)).toEqual(["agentId", "routine"]);
    expect(added.routine.name).toBeUndefined();
    await w.press("Bearbeiten");
    expect(w.host.editors.some((item) => item.Text().startsWith("Agent-Routine"))).toBe(false);
    await w.press("Speichern");
    expect(w.sent("saveRoutine")[1].routine).toEqual(w.sent("saveRoutine")[1].base);
  });

  it("keeps the input when saving fails, and tells when a stored routine does not run", async () => {
    let fail = true;
    const w = await open([entry()], {
      rpc: {
        saveRoutine: () => {
          if (fail) throw new Error("inzwischen geändert");
          return answer(entry({ status: "error", error: "Cron ungültig" }));
        },
      },
    });
    await w.menu("routines");
    await w.press("Bearbeiten");
    w.type("Los", "Anders");
    await w.press("Speichern");
    expect(w.shown()).toEqual(expect.arrayContaining(["Routine bearbeiten", "inzwischen geändert"]));
    expect(w.host.editors.some((item) => item.Text() === "Anders")).toBe(true);
    fail = false;
    await w.press("Speichern");
    expect(w.shown()).toContain("Routinen – Alpha");
    expect(w.host.toasts.at(-1)).toMatchObject({ variant: "error", description: "Cron ungültig" });
  });

  it("does not disturb what was opened while a routine was being saved", async () => {
    let finish: (reason: unknown) => void = () => {};
    const w = await open([entry()], { rpc: { saveRoutine: () => new Promise((_, reject) => (finish = reject)) } });
    await w.menu("routines");
    await w.press("Bearbeiten");
    findButton(w.host, "Speichern").onPress();
    findButton(w.host, "Zurück").onPress();
    await w.press("Bearbeiten");
    finish(new Error("Kein Platz"));
    await flushPromises();
    expect(w.shown()).toContain("Routine bearbeiten");
    expect(w.shown()).not.toContain("Kein Platz");
    expect(w.host.toasts).toMatchObject([{ title: "Die Routine wurde nicht geändert", description: "Kein Platz" }]);
  });

  it("removes a routine only after a confirmation", async () => {
    let confirmed = false;
    let left: unknown[] = [{ id: "routine-1", name: "Bericht", trigger: entry().trigger, error: "Keine Antwort" }];
    const w = await open([entry()], { confirm: async () => confirmed, rpc: { removeRoutine: () => ({ agent: { ...agent("agent-alpha", "Alpha"), removingRoutines: left } }) } });
    await w.menu("routines");
    await w.press("Bearbeiten");
    await w.press("Entfernen");
    expect(w.sent("removeRoutine")).toEqual([]);
    confirmed = true;
    left = [];
    await w.press("Entfernen");
    expect(w.host.toasts).toMatchObject([{ title: "Routine entfernt", variant: "success" }]);
    const { name, enabled, trigger, prompt } = entry();
    expect(w.sent("removeRoutine")).toEqual([{ agentId: "agent-alpha", routineId: "routine-1", base: { name, enabled, trigger, prompt } }]);
    expect(w.shown()).toContain("Routinen – Alpha");
  });

  it("says when a removed or switched off routine may still run (K192)", async () => {
    const left = { id: "routine-9", name: "Bericht", trigger: entry().trigger, error: "Keine Antwort" };
    const off = entry({ enabled: false, status: "error", error: "Kein Zugriff", automationId: null });
    const w = await open([entry()], {
      confirm: async () => true,
      rpc: { saveRoutine: () => answer(off), removeRoutine: () => ({ agent: { ...agent("agent-alpha", "Alpha"), removingRoutines: [{ ...left, id: "routine-1" }] } }) },
    });
    await w.menu("routines");
    await w.press("Bearbeiten");
    collect(w.host.panels[0].render(w.host.view, w.host.props)).find((node) => node.type === "switch").args[0].onChange({ checked: false });
    await w.press("Speichern");
    await w.press("Bearbeiten");
    await w.press("Entfernen");
    expect(w.host.toasts).toMatchObject([
      { title: "Die Routine ist ausgeschaltet, läuft aber möglicherweise noch", description: "Kein Zugriff", variant: "error" },
      { title: "Die Routine läuft möglicherweise noch", description: "Keine Antwort", variant: "error" },
    ]);
    Object.assign(w.alpha, { routines: [off], removingRoutines: [left] });
    await w.press("Zurück");
    await w.press("Aktualisieren");
    expect(w.shown().some((text) => text.includes("Entfernte Routine läuft evtl. noch"))).toBe(true);
    await w.menu("routines");
    const shown = w.shown();
    for (const part of ["Bericht", "bestätigt. Das Plugin versucht es automatisch noch einmal. Keine Antwort", "ausgeschaltet, läuft aber möglicherweise noch. Das Plugin versucht es automatisch noch einmal. Kein Zugriff"]) {
      expect(shown.some((text) => text.includes(part)), part).toBe(true);
    }
  });

  it("offers no more routines than can be saved (W246)", async () => {
    const many = (count: number) => Array.from({ length: count }, (_, i) => entry({ id: `routine-${i}` }));
    const w = await open(many(19));
    await w.menu("routines");
    expect(w.has("Routine hinzufügen")).toBe(true);
    w.alpha.routines = many(20);
    await w.press("Zurück");
    await w.press("Aktualisieren");
    await w.menu("routines");
    expect(w.has("Routine hinzufügen")).toBe(false);
    await w.press("Zurück");
    await w.press("Neuer Agent");
    const template = collect(w.host.panels[0].render(w.host.view, w.host.props)).find((node) => node.args?.[0]?.onPress && JSON.stringify(node).includes("Routine vorbereitet"));
    template.args[0].onPress();
    for (let i = 1; i < 20; i++) {
      await w.press("Routine hinzufügen");
      await w.press("Übernehmen");
    }
    expect(w.has("Routine hinzufügen")).toBe(false);
  });

  it("offers no routines for a bot that is gone (H163)", async () => {
    const w = await open([entry()]);
    const reload = findButton(w.host, "Aktualisieren").onPress;
    findButton(w.host, "Details").onPress();
    w.host.data.agents = [];
    reload();
    await flushPromises();
    expect(w.shown()).toContain("Diesen Agenten gibt es nicht mehr.");
    expect(w.has("Routine hinzufügen")).toBe(false);
  });

  it("switches a routine on and sets one up again after an error", async () => {
    const w = await open([entry({ status: "off", enabled: false, automationId: null })], { rpc: { saveRoutine: () => answer(entry()) } });
    await w.menu("routines");
    await w.press("Einschalten");
    w.alpha.routines = [entry({ status: "missing", automationId: null })];
    await w.press("Zurück");
    findButton(w.host, "Aktualisieren").onPress();
    await flushPromises();
    await w.menu("routines");
    await w.press("Neu einrichten");
    expect(w.sent("saveRoutine").map((item) => [item.routineId, item.base.enabled, item.routine.enabled])).toEqual([["routine-1", false, true], ["routine-1", true, true]]);
  });

  it("saves the routines of a new bot together with it", async () => {
    const w = await open([]);
    await w.press("Neuer Agent");
    const template = collect(w.host.panels[0].render(w.host.view, w.host.props)).find((node) => node.args?.[0]?.onPress && JSON.stringify(node).includes("Routine vorbereitet") && !JSON.stringify(node.args[0]).includes("Zurück"));
    template.args[0].onPress();
    await w.press("Routine hinzufügen");
    w.type("", "Zweite");
    await w.press("Übernehmen");
    await w.press("Speichern");
    const [saved] = w.sent("save");
    expect(saved.routines).toHaveLength(2);
    expect(saved.routines[1].name).toBe("Zweite");
    expect(saved.input.routine).toBeUndefined();
    expect(w.sent("saveRoutine")).toEqual([]);
  });

  it("leaves a routine alone that has not been taken over yet", async () => {
    const w = await open([]);
    w.alpha.routine = { enabled: true, trigger: { type: "cron", cron: "0 9 * * *" }, prompt: "Los", automationId: "aut-1", status: "active" };
    findButton(w.host, "Aktualisieren").onPress();
    await flushPromises();
    findButton(w.host, "Details").onPress();
    expect(w.has("Routine hinzufügen")).toBe(false);
    await w.press("Speichern");
    expect(w.sent("save")[0].input.routine).toMatchObject({ enabled: true, prompt: "Los" });
  });

  it("shows and changes routines of a team in its own view and in its editor", async () => {
    const alpha = team("team-alpha", "Alpha-Team", "agent-alpha");
    alpha.goal = "Wochenbericht";
    alpha.routines = [entry({ name: "Team-Routine: Alpha-Team" })];
    let board: (value: unknown) => void = () => {};
    const w = await open([], {
      teams: [alpha],
      rpc: {
        saveRoutine: () => ({ id: "routine-1", team: alpha }),
        getTeamBoard: () => new Promise((resolve) => (board = resolve)),
      },
    });
    collect(w.host.panels[0].render(w.host.view, w.host.props)).find((node) => node.type === "tabs").args[0].onChange({ value: "teams" });
    expect(w.shown()).toContain("Jeden Tag um 09:00");
    await w.menu("routines");
    expect(w.shown()).toContain("Routinen – Alpha-Team");
    await w.press("Jetzt starten");
    expect(w.sent("confirmRoutine")).toEqual([{ teamId: "team-alpha", routineId: "routine-1", automationId: "aut-1", status: "active" }]);
    expect(w.posts()).toEqual(["aut-1 run"]);
    await w.press("Zurück");
    findButton(w.host, "Team Alpha-Team bearbeiten").onPress();
    w.type("Alpha-Team", "Neuer Name");
    await w.press("Routine hinzufügen");
    // The board arrives meanwhile and must be there when the user comes back.
    board({ board: "Fortschritt", messages: "" });
    await w.press("Speichern");
    expect(w.sent("saveRoutine")).toMatchObject([{ teamId: "team-alpha", routine: { prompt: "Wochenbericht" } }]);
    expect(w.host.editors.map((item) => item.Text())).toEqual(expect.arrayContaining(["Neuer Name", "Fortschritt"]));
    expect(findButton(w.host, "Team-Board speichern").disabled).toBe(false);
  });
});

describe("integrations", () => {
  const texts = (host: any): string[] =>
    collect(host.panels[0].render(host.view, host.props)).flatMap((node) => (node.type === "text" ? [node.args[0]] : node.type === "badge" ? [node.args[0].text] : []));
  const view = {
    servers: [
      { name: "wetter", title: "Wetterdienst", status: "connected", error: null, integrationId: null, accounts: [] },
      { name: "defekt", title: null, status: "failed", error: "Verbindung geschlossen", integrationId: null, accounts: [] },
    ],
    serversError: null,
    services: [{ id: "openai", name: "OpenAI", accounts: [{ id: "cred_1", label: "Privat", kind: "oauth", problem: "abgelaufen" }], problem: null }],
    servicesError: null,
    available: 340,
  };

  async function open(answer: () => any) {
    installTaskStub();
    const gui = await loadGui();
    const inputs: any[] = [];
    const host = setupFakeHost({ rpc: { listIntegrations: (input: any) => (inputs.push(input), answer()) } });
    gui.setup(host.ctx);
    await flushPromises();
    expect(inputs).toEqual([]);
    findButton(host, "Integrationen").onPress();
    return { host, inputs };
  }

  it("shows servers and services with their state", async () => {
    const { host, inputs } = await open(() => view);
    expect(texts(host)).toContain("Integrationen werden geladen …");
    await flushPromises();
    expect(inputs).toHaveLength(1);
    const shown = texts(host);
    for (const text of ["wetter", "Wetterdienst", "Verbunden", "defekt", "Fehler", "Verbindung geschlossen", "OpenAI", "Angemeldet · Privat", "Anmeldung nötig", "abgelaufen"]) expect(shown).toContain(text);
    expect(shown.some((text) => text.startsWith("OpenCode kennt 340 weitere Dienste"))).toBe(true);
    findButton(host, "Zurück").onPress();
    expect(texts(host)).not.toContain("wetter");
  });

  it("says when nothing is there, and keeps what is shown when asking again fails", async () => {
    let answer: () => any = () => ({ ...view, servers: [], services: [], available: 0 });
    const { host } = await open(() => answer());
    await flushPromises();
    for (const text of ["In diesem Ordner sind keine MCP-Server eingerichtet.", "Es sind keine Dienste verbunden."]) expect(texts(host)).toContain(text);
    answer = () => ({ ...view, servers: [], serversError: "weg" });
    findButton(host, "Aktualisieren").onPress();
    await flushPromises();
    expect(texts(host)).toContain("Die MCP-Server konnten nicht geladen werden: weg");
    expect(texts(host)).not.toContain("In diesem Ordner sind keine MCP-Server eingerichtet.");
    answer = () => {
      throw new Error("kaputt");
    };
    findButton(host, "Aktualisieren").onPress();
    await flushPromises();
    expect(texts(host)).toContain("OpenAI");
    expect(texts(host)).toContain("Die Integrationen konnten nicht geladen werden: kaputt");
  });

  it("never shows another folder than the one of the panel (K206)", async () => {
    const answers: Record<string, (value: any) => void> = {};
    const order = ["eins", "zwei"];
    const { host, inputs } = await open(() => new Promise((resolve) => (answers[order.shift()!] = resolve)));
    await flushPromises();
    host.props.directory = "/zwei";
    expect(texts(host)).toContain("Integrationen werden geladen …");
    await flushPromises();
    expect(inputs.map((input) => input.directory).at(-1)).toBe("/zwei");
    answers.eins!(view);
    await flushPromises();
    expect(texts(host)).not.toContain("wetter");
    answers.zwei!({ ...view, servers: [{ ...view.servers[0], name: "anderer" }] });
    await flushPromises();
    expect(texts(host)).toContain("anderer");
    expect(texts(host)).not.toContain("wetter");
    expect(inputs).toHaveLength(2);
  });

  it("asks only for the folder on screen, and again after coming back (K208)", async () => {
    const { host, inputs } = await open(() => view);
    host.show("session-a");
    const first = inputs[0].directory;
    await flushPromises();
    host.props.directory = "/zwei";
    texts(host);
    await flushPromises();
    const waits: Array<() => void> = [];
    (globalThis as any).task.wait = () => new Promise<void>((resolve) => waits.push(resolve));
    host.emitEvent("mcp.status.changed", { type: "mcp.status.changed", serverId: "local", data: { server: "wetter" } });
    for (const go of waits.splice(0)) go();
    await flushPromises();
    expect(inputs.map((input) => input.directory)).toEqual([first, "/zwei", "/zwei"]);
    const now = vi.spyOn(Date, "now").mockReturnValue(Date.now() + 60_000);
    host.props.directory = first;
    texts(host);
    await flushPromises();
    expect(inputs.at(-1).directory).toBe(first);
    expect(inputs).toHaveLength(4);
    now.mockRestore();
  });

  it("lets the user choose the servers of a bot", async () => {
    installTaskStub();
    const gui = await loadGui();
    const saved: any[] = [];
    const inputs: any[] = [];
    const host = setupFakeHost({
      agents: [agent("agent-alpha", "Alpha")],
      rpc: {
        listIntegrations: (input: any) => (inputs.push(input), view),
        save: (input: any) => (saved.push(input.input), { ...agent("agent-alpha", "Alpha"), ...input.input }),
      },
    });
    gui.setup(host.ctx);
    await flushPromises();
    findButton(host, "Details").onPress();
    const box = (text: string) => collect(host.panels[0].render(host.view, host.props)).find((node) => node.type === "checkbox" && node.args[0].text === text)?.args[0];
    expect(box("MCP-Server selbst auswählen").checked).toBe(false);
    expect(box("wetter")).toBeUndefined();
    expect(inputs).toEqual([]);
    box("MCP-Server selbst auswählen").onChange({ checked: true });
    texts(host);
    await flushPromises();
    expect([box("wetter").checked, box("defekt").checked]).toEqual([false, false]);
    expect(box("wetter").description).toBe("Wetterdienst · Verbunden");
    // A change of state shows up here too (W265).
    host.show("session-a");
    const waits: Array<() => void> = [];
    (globalThis as any).task.wait = () => new Promise<void>((resolve) => waits.push(resolve));
    host.emitEvent("mcp.status.changed", { type: "mcp.status.changed", serverId: "local", data: { server: "wetter" } });
    for (const go of waits.splice(0)) go();
    await flushPromises();
    expect(inputs).toHaveLength(2);
    box("wetter").onChange({ checked: true });
    expect(box("wetter").checked).toBe(true);
    findButton(host, "Speichern").onPress();
    await flushPromises();
    expect(saved[0].mcpServers).toEqual(["wetter"]);
  });

  it("offers what fits the state of a server or service, and passes it on to OpenCode", async () => {
    installTaskStub();
    const gui = await loadGui();
    const login = { name: "tor", title: null, status: "needs_auth", error: "Unauthorized", integrationId: "mcp_1", accounts: [] };
    let isCommand = false;
    const env = { id: "e", name: "Umgebung", accounts: [{ id: null, label: "X_KEY", kind: "env", problem: null }], problem: null };
    const host = setupFakeHost({
      rpc: { listIntegrations: () => ({ ...view, servers: [...view.servers, login], services: [...view.services, env] }) },
      confirm: async () => true,
      request: (method: string, path: string) => {
        if (path === "/api/integration/mcp_1") return { ok: true, status: 200, json: { data: { id: "mcp_1", name: "tor", methods: [isCommand ? { id: "c", type: "command", label: "tor", command: ["x"] } : { id: "o", type: "oauth", label: "tor" }] } }, text: "" };
        if (path.endsWith("/connect/command")) return { ok: true, status: 200, json: { data: { attemptID: "con_2", time: { expires: Date.now() + 60_000 } } }, text: "" };
        if (method === "POST" && path.endsWith("/connect/oauth")) return { ok: true, status: 200, json: { data: { attemptID: "con_1", url: "https://x.test/", instructions: "", mode: "auto", paste: true, time: { expires: Date.now() + 60_000 } } }, text: "" };
        return undefined;
      },
    } as any);
    gui.setup(host.ctx);
    await flushPromises();
    findButton(host, "Integrationen").onPress();
    await flushPromises();
    const all = () => collect(host.panels[0].render(host.view, host.props)).filter((node) => node.type === "button").map((node) => node.args[0].text);
    expect(all()).toEqual(["Ausschalten", "Erneut versuchen", "Anmelden", "Erneut versuchen", "Neu anmelden", "Trennen", "Dienst verbinden"]);
    const sent = () => host.requestCalls.filter((call: any) => call.method !== "GET").map((call: any) => [call.method, call.path, call.options.server]);
    findButton(host, "Ausschalten").onPress();
    await flushPromises();
    findButton(host, "Trennen").onPress();
    await flushPromises();
    expect(sent()).toEqual([["POST", "/api/experimental/mcp/wetter/disconnect", "local"], ["DELETE", "/api/credential/cred_1", "local"]]);
    expect(host.requestCalls.every((call: any) => call.options.directory === "/tmp/work" && call.options.timeout === 30)).toBe(true);
    expect(host.toasts.map((toast: any) => [toast.title, toast.description])).toEqual([["Ausgeschaltet", "wetter"], ["Getrennt", "OpenAI"]]);
    findButton(host, "Anmelden").onPress();
    await flushPromises();
    expect(host.externalUrls).toEqual(["https://x.test/"]);
    expect(texts(host)).toContain("tor wird verbunden …");
    expect(all().slice(0, 3)).toEqual(["Browser erneut öffnen", "Code eingeben", "Abbrechen"]);
    findButton(host, "Abbrechen").onPress();
    await flushPromises();
    expect(texts(host)).not.toContain("tor wird verbunden …");
    expect(sent().at(-1)).toEqual(["DELETE", "/api/integration/mcp_1/connect/oauth/con_1", "local"]);
    // A command has nothing to do with the browser (W272).
    isCommand = true;
    findButton(host, "Anmelden").onPress();
    await flushPromises();
    expect(texts(host)).toContain("Der Befehl läuft …");
    expect(texts(host)).not.toContain("Bitte schließe die Anmeldung im Browser ab.");
  });

  it("shows in the control center only what does not work, without a notice or a number", async () => {
    installTaskStub();
    const gui = await loadGui();
    // Switched off is no problem, even if its sign-in has expired (W274).
    const off = { name: "aus", title: null, status: "disabled", error: null, integrationId: "mcp_2", accounts: [{ id: "cred_2", label: "Alt", kind: "oauth", problem: "vorbei" }] };
    let answer: any = { ...view, servers: [...view.servers, off] };
    let asked = 0;
    const host = setupFakeHost({ rpc: { listIntegrations: () => (asked++, answer) } });
    gui.setup(host.ctx);
    await flushPromises();
    const tabsOf = () => collect(host.panels[0].render(host.view, host.props)).find((node) => node.type === "tabs").args[0];
    texts(host);
    expect(asked).toBe(0);
    tabsOf().onChange({ value: "control" });
    texts(host);
    await flushPromises();
    const shown = texts(host);
    for (const text of ["Integrationen mit Problemen", "defekt", "Verbindung geschlossen", "OpenAI", "abgelaufen", "Anmeldung nötig"]) expect(shown).toContain(text);
    for (const text of ["wetter", "aus"]) expect(shown).not.toContain(text);
    expect(tabsOf().items.find((item: any) => item.id === "control").badge).toBeFalsy();
    expect(host.notifications).toEqual([]);
    // Repaired meanwhile.
    host.show("session-a");
    answer = { ...view, servers: [view.servers[0], off], services: [] };
    const waits: Array<() => void> = [];
    (globalThis as any).task.wait = () => new Promise<void>((resolve) => waits.push(resolve));
    host.emitEvent("mcp.status.changed", { type: "mcp.status.changed", serverId: "local", data: { server: "defekt" } });
    for (const go of waits.splice(0)) go();
    await flushPromises();
    expect(texts(host)).not.toContain("Integrationen mit Problemen");
    answer = { ...view, servers: [], services: [], serversError: "weg" };
    host.emitEvent("mcp.status.changed", { type: "mcp.status.changed", serverId: "local", data: { server: "defekt" } });
    for (const go of waits.splice(0)) go();
    await flushPromises();
    expect(texts(host)).toContain("Nicht alle Integrationen konnten geprüft werden: weg");
    // Something breaks while another tab is open: coming back asks again at once (W275).
    tabsOf().onChange({ value: "agents" });
    answer = { ...view, services: [] };
    const before = asked;
    host.emitEvent("mcp.status.changed", { type: "mcp.status.changed", serverId: "local", data: { server: "defekt" } });
    for (const go of waits.splice(0)) go();
    await flushPromises();
    expect(asked).toBe(before);
    tabsOf().onChange({ value: "control" });
    await flushPromises();
    expect(texts(host)).toContain("defekt");
    expect(asked).toBe(before + 1);
    // Nobody looks at a closed panel (W276).
    host.show(null);
    host.emitEvent("mcp.status.changed", { type: "mcp.status.changed", serverId: "local", data: { server: "defekt" } });
    for (const go of waits.splice(0)) go();
    await flushPromises();
    expect(asked).toBe(before + 1);
    findButton(host, "Integrationen öffnen").onPress();
    await flushPromises();
    expect(texts(host)).toContain("MCP-Server");
  });
});

describe("backup", () => {
  async function open(preview: object, result: object, confirm = true) {
    installTaskStub();
    const gui = await loadGui();
    const host = setupFakeHost({
      agents: [agent("agent-alpha", "Alpha")],
      workspace: { pickFile: async () => ["/tmp/b.json"], saveFile: async () => true },
      confirm: async () => confirm,
      rpc: { previewImport: () => ({ isBackup: true, agents: [], teams: [], known: [], doubled: [], ...preview }), importAll: () => result, exportAll: () => ({ filename: "x.backup.json", data: "{}" }) },
    } as any);
    gui.setup(host.ctx);
    await flushPromises();
    const choose = async (id: string) => {
      host.setMenuHandler(async () => id);
      findButton(host, "Importieren und exportieren").onPress();
      await flushPromises();
    };
    return { host, choose, calls: (method: string) => host.rpcCalls.filter((call: any) => call.method === method) };
  }

  it("saves everything as one file", async () => {
    const { host, choose } = await open({}, {});
    await choose("export");
    expect(host.workspaceCalls.at(-1)).toEqual({ method: "SaveFile", args: ["x.backup.json", "{}"] });
    expect(host.toasts.at(-1)!.title).toBe("Sicherung gespeichert");
  });

  it("shows what a backup adds before it does so", async () => {
    const preview = { agents: ["Beta"], teams: ["Crew"], known: ["Alpha"], doubled: ["Beta"] };
    const no = await open(preview, {}, false);
    await no.choose("import");
    const { body } = no.host.dialogCalls.find((call: any) => call.method === "ConfirmAsync")!.args[0];
    for (const text of ["Neue Agenten: Beta.", "Neue Teams: Crew.", "Schon da und unverändert: Alpha.", "danach doppelt: Beta.", "ausgeschaltet"]) expect(body).toContain(text);
    expect(no.calls("importAll")).toEqual([]);
    const yes = await open(preview, { agents: 1, teams: 1, problems: [] });
    await yes.choose("import");
    expect(yes.calls("importAll")[0].input.path).toBe("/tmp/b.json");
    expect(yes.calls("importFile")).toEqual([]);
    expect(yes.host.toasts.at(-1)).toMatchObject({ title: "Sicherung importiert", description: "Agenten: 1, Teams: 1" });
  });

  it("names what went wrong, and asks nothing when there is nothing new", async () => {
    const bad = await open({ agents: ["Beta"] }, { agents: 0, teams: 0, problems: ["Beta: kaputt"] });
    await bad.choose("import");
    expect(JSON.stringify(bad.host.panels[0].render(bad.host.view, bad.host.props))).toContain("Beta: kaputt");
    const none = await open({ known: ["Alpha"] }, {});
    await none.choose("import");
    expect(none.host.dialogCalls.some((call: any) => call.method === "ConfirmAsync")).toBe(false);
    expect(none.host.toasts.at(-1)!.title).toBe("Nichts zu importieren");
  });
});

describe("shared team group chat UI", () => {
  it("opens the team chat, inserts @mentions, posts messages, opens a member session and own window, and saves mode/noLead", async () => {
    const beta = agent("agent-beta", "Beta");
    const alpha = agent("agent-alpha", "Alpha");
    const crew = { ...team("team-alpha", "Alpha-Team", alpha.id), memberIDs: [alpha.id, beta.id] };
    const chatState: any = {
      teamId: crew.id,
      chatMode: "all",
      leadID: alpha.id,
      messages: [
        { id: "m1", senderId: alpha.id, senderKind: "agent", senderName: "Alpha", senderEmoji: "🤖", text: "Erster **Beitrag**", mentions: [], created: Date.now() },
      ],
      activeMembers: [beta.id],
      waitingMembers: [],
      memberSessions: {},
      pausedByLimit: false,
    };
    const posted: any[] = [];
    const savedTeams: any[] = [];
    const host = setupFakeHost({
      agents: [alpha, beta],
      teams: [crew],
      rpc: {
        getTeamChat: () => chatState,
        postTeamChat: ({ id, text }: any) => {
          posted.push({ id, text });
          chatState.messages = [...chatState.messages, { id: "m2", senderId: "user", senderKind: "user", senderName: "Du", senderEmoji: "👤", text, mentions: [alpha.id], created: Date.now() }];
          return chatState;
        },
        teamMemberSession: ({ memberId }: any) => ({ sessionID: `work-${memberId}`, directory: "/tmp/work" }),
        saveTeam: ({ input }: any) => {
          savedTeams.push(input);
          return { ...crew, ...input };
        },
        getTeamBoard: () => ({ board: "", messages: "" }),
      },
    });
    installTaskStub();
    (await loadGui()).setup(host.ctx);
    await flushPromises();
    const tree = () => collect(host.panels[0].render(host.view, host.props));
    tree().find((node) => node.type === "tabs")!.args[0].onChange({ value: "teams" });
    findButton(host, "Team-Chat").onPress();
    await flushPromises();

    // Renders markdown message and working status.
    const nodes = tree();
    expect(nodes.some((node) => node.type === "markdown" && node.args?.[0]?.source === "Erster **Beitrag**")).toBe(true);
    expect(JSON.stringify(nodes)).toContain("Arbeitet: Beta …");

    // Clicking @Alpha inserts @Alpha into the team chat editor, then Send calls postTeamChat.
    findButton(host, "@Alpha").onPress();
    const chatEd: FakeEditor = tree().find((node) => node.args[0]?.key === "field-team-chat-panel").args[0].editor;
    expect(chatEd.Text()).toBe("@Alpha ");
    chatEd.SetText("@Alpha bitte prüfen");
    findButton(host, "Senden").onPress();
    await flushPromises();
    expect(posted).toEqual([{ id: "team-alpha", text: "@Alpha bitte prüfen" }]);
    expect(chatEd.Text()).toBe("");

    // Clicking a member chip opens its persistent working chat.
    findButton(host, "🤖 Beta · ⚡").onPress();
    await flushPromises();
    expect(host.opened).toContain("work-agent-beta");

    // Opening in own window calls Windows.Open and renders the same team chat window.
    findButton(host, "In eigenem Fenster öffnen").onPress();
    await flushPromises();
    expect(host.dialogCalls).toContainEqual({ method: "WindowsOpen", args: ["team-chat", { title: "👥 Alpha-Team" }] });
    expect(host.windows.filter((item) => item.id === "team-chat")).toHaveLength(1);
    expect(JSON.stringify(host.windows.find((item) => item.id === "team-chat").render(host.view))).toContain("Erster **Beitrag**");

    // Team editor lets the user switch to Mentions only and No lead (all equal).
    findButton(host, "Bearbeiten & Team-Board").onPress();
    await flushPromises();
    const selects = tree().filter((node) => node.type === "select");
    selects.find((node) => node.args[0].label === "Team-Chat-Modus")!.args[0].onChange({ value: "mentions" });
    selects.find((node) => node.args[0].label === "Team-Lead")!.args[0].onChange({ value: "" });
    findButton(host, "Speichern").onPress();
    await flushPromises();
    expect(savedTeams[0]).toMatchObject({ chatMode: "mentions", noLead: true });
  });

  it("keeps separate drafts per team chat and window, and never resends across a team switch (K223, W301, H217)", async () => {
    const alpha = agent("agent-alpha", "Alpha");
    const teamA = { ...team("team-a", "Team A", alpha.id), memberIDs: [alpha.id] };
    const teamB = { ...team("team-b", "Team B", alpha.id), memberIDs: [alpha.id] };
    const emptyState = (teamId: string) => ({ teamId, chatMode: "all", leadID: alpha.id, messages: [], activeMembers: [], waitingMembers: [], memberSessions: {}, pausedByLimit: false });
    let finishPost: (() => void) | null = null;
    const sent: Array<{ id: string; text: string }> = [];
    const host = setupFakeHost({
      agents: [alpha],
      teams: [teamA, teamB],
      rpc: {
        getTeamChat: ({ id }: any) => emptyState(id),
        postTeamChat: async ({ id, text }: any) => {
          sent.push({ id, text });
          await new Promise<void>((resolve) => (finishPost = resolve));
          return emptyState(id);
        },
      },
    });
    installTaskStub();
    (await loadGui()).setup(host.ctx);
    await flushPromises();
    const tree = () => collect(host.panels[0].render(host.view, host.props));
    tree().find((node) => node.type === "tabs")!.args[0].onChange({ value: "teams" });

    // K223 (Ablauf 1): open Team A in its own window and Team B in the panel -> separate editors, no cross-posting.
    collect(host.panels[0].render(host.view, host.props)).filter((n) => n.type === "button" && n.args?.[0]?.text === "Team-Chat")[0]!.args[0].onPress();
    await flushPromises();
    findButton(host, "In eigenem Fenster öffnen").onPress();
    await flushPromises();
    const windowTree = collect(host.windows.find((item) => item.id === "team-chat").render(host.view));
    const winEd: FakeEditor = windowTree.find((node) => node.args[0]?.key === "field-team-chat-window").args[0].editor;
    const panelEd: FakeEditor = tree().find((node) => node.args[0]?.key === "field-team-chat-panel").args[0].editor;
    let focusCount = 0;
    panelEd.Focus = () => {
      focusCount += 1;
    };
    winEd.SetText("Nachricht im Fenster für A");
    findButton(host, "Zurück").onPress();
    await flushPromises();
    collect(host.panels[0].render(host.view, host.props)).filter((n) => n.type === "button" && n.args?.[0]?.text === "Team-Chat")[1]!.args[0].onPress();
    await flushPromises();
    panelEd.SetText("Nachricht im Panel für B");
    expect(winEd.Text()).toBe("Nachricht im Fenster für A");
    const winNodes = collect(host.windows.find((item) => item.id === "team-chat").render(host.view));
    winNodes.find((n) => n.type === "button" && n.args?.[0]?.key === "send-team-chat")!.args[0].onPress();
    finishPost!();
    await flushPromises();
    expect(sent[0]).toEqual({ id: "team-a", text: "Nachricht im Fenster für A" });
    expect(winEd.Text()).toBe("");
    expect(panelEd.Text()).toBe("Nachricht im Panel für B");
    // The host keeps focus in one field: typing in the panel takes it from the window editor.
    winEd.Blur();

    // K223 (Ablauf 2) + W301 + H217: send in Team B, switch to A while in flight, type follow-up -> sent text is not restored as draft.
    findButton(host, "Senden").onPress();
    expect(panelEd.Text()).toBe("");
    panelEd.SetText("Nachtrag");
    finishPost!();
    await flushPromises();
    expect(sent[1]).toEqual({ id: "team-b", text: "Nachricht im Panel für B" });
    expect(panelEd.Text()).toBe("Nachtrag");
    expect(focusCount).toBeGreaterThanOrEqual(1);
    findButton(host, "Zurück").onPress();
    await flushPromises();
    collect(host.panels[0].render(host.view, host.props)).filter((n) => n.type === "button" && n.args?.[0]?.text === "Team-Chat")[0]!.args[0].onPress();
    await flushPromises();
    expect(panelEd.Text()).toBe("");
  });

  it("keeps text fields stable with keys, starts a new team name empty and skips Sessions.Changed redraws while editing", async () => {
    const alpha = agent("agent-alpha", "Alpha");
    const crew = team("team-a", "Crew", alpha.id);
    const host = setupFakeHost({
      agents: [alpha],
      teams: [crew],
      rpc: {
        get: () => alpha,
        getTeamBoard: () => ({ board: "", messages: "" }),
        getTeamChat: () => ({ teamId: crew.id, chatMode: "all", leadID: alpha.id, messages: [], activeMembers: [], waitingMembers: [], memberSessions: {}, pausedByLimit: false }),
      },
    });
    installTaskStub();
    (await loadGui()).setup(host.ctx);
    await flushPromises();
    const tree = () => collect(host.panels[0].render(host.view, host.props));
    const checkFieldKeys = (where: string) => {
      const fields = tree().filter((node) => node.type === "field");
      expect(fields.length, where).toBeGreaterThan(0);
      for (const field of fields) expect(field.args?.[0]?.key, `${where}: ${field.args?.[0]?.label}`).toBeTruthy();
    };

    // In the list view, Sessions.Changed refreshes status badges.
    const vList = host.version();
    host.emitSessionsChanged();
    expect(host.version()).toBeGreaterThan(vList);

    // New team starts with an empty name (placeholder instead of "Neues Team") and ignores background Sessions.Changed redraws.
    tree().find((node) => node.type === "tabs")!.args[0].onChange({ value: "teams" });
    findButton(host, "Neues Team").onPress();
    await flushPromises();
    expect(host.editors[10]!.Text()).toBe("");
    checkFieldKeys("team-edit");
    const vEdit = host.version();
    host.emitSessionsChanged();
    expect(host.version()).toBe(vEdit);

    // Same for agent editor and team chat.
    findButton(host, "Abbrechen").onPress();
    await flushPromises();
    findButton(host, "Team-Chat").onPress();
    await flushPromises();
    checkFieldKeys("team-chat");
    const vChat = host.version();
    host.emitSessionsChanged();
    expect(host.version()).toBe(vChat);

    findButton(host, "Zurück").onPress();
    await flushPromises();
    tree().find((node) => node.type === "tabs")!.args[0].onChange({ value: "agents" });
    findButton(host, "Details").onPress();
    await flushPromises();
    checkFieldKeys("agent-edit");
    const vAgent = host.version();
    host.emitSessionsChanged();
    expect(host.version()).toBe(vAgent);
  });

  it("rebuilds panel and team-chat window when a field editor changes focus or text", async () => {
    const alpha = agent("agent-alpha", "Alpha");
    const crew = team("team-a", "Crew", alpha.id);
    const host = setupFakeHost({
      platform: "macos",
      agents: [alpha],
      teams: [crew],
      rpc: {
        get: () => alpha,
        getTeamBoard: () => ({ board: "", messages: "" }),
        getTeamChat: () => ({ teamId: crew.id, chatMode: "all", leadID: alpha.id, messages: [], activeMembers: [], waitingMembers: [], memberSessions: {}, pausedByLimit: false }),
      },
    });
    installTaskStub();
    (await loadGui()).setup(host.ctx);
    await flushPromises();
    const renderPanel = () => host.panels[0].render(host.view, host.props);
    const tree = () => collect(renderPanel());
    const expectRebuildsForEveryField = (where: string, render: () => any) => {
      const fields = collect(render()).filter((node) => node.type === "field");
      expect(fields.length, where).toBeGreaterThan(0);
      if (where === "team-edit") {
        expect(fields.map((field) => field.args[0].key)).toEqual(expect.arrayContaining([
          "field-team-name", "field-team-emoji", "field-team-desc", "field-team-goal", "field-team-directory",
        ]));
      }
      for (const field of fields) {
        const editor = field.args[0].editor as FakeEditor;
        const before = render();
        expect(render(), where).toBe(before);
        editor.Focus();
        const afterFocus = render();
        expect(afterFocus, where).not.toBe(before);
        editor.SetText(`${editor.Text()}x`);
        const afterTyping = render();
        expect(afterTyping, where).not.toBe(afterFocus);
        editor.Blur();
        expect(render(), where).not.toBe(afterTyping);
      }
    };

    tree().find((node) => node.type === "tabs")!.args[0].onChange({ value: "teams" });
    findButton(host, "Neues Team").onPress();
    await flushPromises();
    expectRebuildsForEveryField("team-edit", renderPanel);
    findButton(host, "Abbrechen").onPress();
    await flushPromises();

    findButton(host, "Team-Chat").onPress();
    await flushPromises();
    expectRebuildsForEveryField("team-chat-panel", renderPanel);
    findButton(host, "In eigenem Fenster öffnen").onPress();
    await flushPromises();
    const renderWindow = () => host.windows.find((item) => item.id === "team-chat").render(host.view);
    expect(renderWindow().args[0].pt).toBe(32);
    expect(renderWindow().args[0].scrollY).not.toBe(true);
    expect(renderPanel().args[0].pt ?? 0).toBe(0);
    expectRebuildsForEveryField("team-chat-window", renderWindow);

    // The separate chat window owns its own keyboard focus and unsent message.
    const windowInput: FakeEditor = collect(renderWindow()).find((node) => node.args[0]?.key === "field-team-chat-window").args[0].editor;
    windowInput.SetText("Entwurf im Chatfenster");
    windowInput.Focus();
    const panelInput: FakeEditor = tree().find((node) => node.args[0]?.key === "field-team-chat-panel").args[0].editor;
    panelInput.Focus();
    expect(windowInput.Focused()).toBe(true);
    expect(windowInput.Text()).toBe("Entwurf im Chatfenster");
    panelInput.Blur();
    windowInput.Blur();

    findButton(host, "Zurück").onPress();
    await flushPromises();
    tree().find((node) => node.type === "tabs")!.args[0].onChange({ value: "agents" });
    findButton(host, "Details").onPress();
    await flushPromises();
    expectRebuildsForEveryField("agent-edit", renderPanel);
  });

  it("reserves room for the folder button and keeps a typed path when the picker is cancelled", async () => {
    const alpha = agent("agent-alpha", "Alpha");
    let picked: string | null = null;
    const host = setupFakeHost({
      agents: [alpha],
      rpc: { get: () => alpha },
      workspace: { pickDirectory: async () => picked },
    });
    installTaskStub();
    (await loadGui()).setup(host.ctx);
    await flushPromises();
    const tree = () => collect(host.panels[0].render(host.view, host.props));
    const checkFolder = async (kind: string) => {
      const key = `field-${kind}-directory`;
      const column = tree().find((node) => node.type === "col" && node.args[1]?.[0]?.args?.[0]?.key === key);
      expect(column?.args[0]).toMatchObject({ grow: 1, minW: 0 });
      const editor = column!.args[1][0].args[0].editor as FakeEditor;
      editor.SetText("/tmp/typed");
      picked = null;
      findButton(host, "Arbeitsordner wählen").onPress();
      await flushPromises();
      expect(editor.Text()).toBe("/tmp/typed");
      picked = `/tmp/${kind}`;
      findButton(host, "Arbeitsordner wählen").onPress();
      await flushPromises();
      expect(editor.Text()).toBe(picked);
    };
    findButton(host, "Details").onPress();
    await flushPromises();
    await checkFolder("agent");
    findButton(host, "Abbrechen").onPress();
    await flushPromises();
    tree().find((node) => node.type === "tabs")!.args[0].onChange({ value: "teams" });
    findButton(host, "Neues Team").onPress();
    await flushPromises();
    await checkFolder("team");
  });
});
