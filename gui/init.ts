import plugin from "@opencode/plugin";
import ui from "@opencode/ui";
import { buttons, card, cardTitle, emptyState, heading, hint, label, labeled, list, loading, notice, page, para, problem, quote, section, strongHint } from "./parts.js";
import { AVATARS, avatarDef } from "../src/avatars.js";
import {
  CRON_PRESETS,
  CUSTOM_LABELS,
  EFFECT_OPTIONS,
  PRESET_DESCRIPTIONS,
  PRESET_NAMES,
  clone,
  defaultRoutine,
  describeTrigger,
  errorMessage,
  formatDateTime,
  ownRoutineName,
  routineInput,
  routineStatus,
  routineSummary,
  routineTimes,
  routineTitle,
  triggerPresetId,
} from "../src/gui/helpers.js";
import { createConnector } from "../src/gui/connect.js";
import { emojiGroups } from "../src/gui/emojis.js";
import { accountText, integrationProblems, serverStatus, serviceStatus } from "../src/gui/integrations.js";
import { formatNumber, localeId, t, useI18n } from "../src/gui/i18n.js";
import { createNotices } from "../src/gui/notifications.js";
import { costLabel, formatTime, limitText, outcomeStatus, readLimit, reasonLabel, runDuration, triggerLabel, usageSummary, usedToday } from "../src/gui/runs.js";
import { requestDetails, requestTitle } from "../src/gui/requests.js";
import { EMPTY_META, refreshAgents } from "../src/gui/state.js";
import { isClosedPreset } from "../src/mcp-access.js";
import { PRESETS } from "../src/permissions.js";
import { MAX_ROUTINES } from "../src/types.js";
import { templateGroups, type AgentTemplate } from "../src/templates.js";
import type {
  AgentInput,
  AgentView,
  BackupPreview,
  ConnectedAccount,
  CustomPermissions,
  CustomSkill,
  Effect,
  IntegrationsView,
  LimitKind,
  Limits,
  LimitsView,
  McpServerView,
  MetaView,
  ModelOption,
  OpenRequest,
  PermissionDecision,
  PresetId,
  RestoreResult,
  RoutineEntry,
  RoutineInput,
  RunInfo,
  TeamChatMode,
  TeamChatState,
  TeamInput,
  TeamView,
  Trigger,
} from "../src/types.js";

type Screen =
  | { mode: "list" }
  | { mode: "templates" }
  | { mode: "integrations" }
  | { mode: "edit"; isNew: boolean }
  | { mode: "team-edit"; isNew: boolean }
  | { mode: "team-chat"; teamId: string }
  | { mode: "routines"; target: RoutineTarget }
  | { mode: "routine" };

type RoutineTarget = { agentId: string } | { teamId: string };

/** The routine in the editor. Unlike a bot it is saved on its own, unless its bot is still being created. */
type RoutineDraft = {
  /** `null`: it belongs to the bot that is being created, at `index` of its routines. */
  target: RoutineTarget | null;
  index: number;
  id: string | null;
  /** The routine as it was when the editor was opened, so that no other window is overwritten. */
  base: RoutineInput | null;
  value: RoutineInput;
  /** Schedule chosen in the list, if any. */
  preset: string | null;
  saving: boolean;
  back: Screen;
};

type Tab = "agents" | "teams" | "control";

type CreateKind = "create-agent" | "create-team";

/** The open view asks more often than this; only a folder that was out of sight gets older. In ms. */
const INTEGRATIONS_AGE = 40_000;

/** Runs shown at first and added by "Show more". */
const RUNS_PER_PAGE = 20;

type Mark = "done" | "error" | undefined;

const COLORS = ["#7aa2ff", "#4fb3ff", "#34d399", "#f59e0b", "#fb7185", "#a78bfa", "#f97316", "#14b8a6", "#e879f9", "#94a3b8"];

function emptyTeamInput(directory: string): TeamInput {
  return {
    name: "",
    emoji: "👥",
    color: "#a78bfa",
    description: "",
    goal: "",
    memberIDs: [],
    leadID: null,
    noLead: false,
    chatMode: "all",
    directory: directory || null,
  };
}

function teamToInput(team: TeamView): TeamInput {
  return {
    name: team.name,
    emoji: team.emoji,
    color: team.color,
    description: team.description,
    goal: team.goal,
    memberIDs: [...team.memberIDs],
    leadID: team.leadID,
    noLead: team.noLead === true,
    chatMode: team.chatMode === "mentions" ? "mentions" : "all",
    directory: team.directory,
  };
}

function agentToInput(agent: AgentView): AgentInput {
  return {
    name: agent.name,
    emoji: agent.emoji,
    avatar: agent.avatar ?? null,
    color: agent.color,
    description: agent.description,
    task: agent.task,
    runPrompt: agent.runPrompt,
    model: agent.model ? clone(agent.model) : null,
    directory: agent.directory,
    preset: agent.preset,
    customPermissions: clone(agent.customPermissions),
    mcpServers: agent.mcpServers ? [...agent.mcpServers] : null,
    skills: [...agent.skills],
    customSkills: clone(agent.customSkills),
    memory: agent.memory,
    // Only as long as it has not been taken over to the list.
    routine: agent.routine && agent.routines.length === 0
      ? {
          enabled: agent.routine.enabled,
          trigger: clone(agent.routine.trigger),
          prompt: agent.routine.prompt,
          ...(agent.routine.name ? { name: agent.routine.name } : {}),
        }
      : null,
    templateId: agent.templateId,
  };
}

function hexColor(color: string | undefined, alpha = ""): HexColor {
  const normalized = color && /^#[0-9a-fA-F]{6}$/.test(color) ? color : "#7aa2ff";
  return ui.hex(`${normalized}${alpha}` as `#${string}`);
}

export default plugin.defineWindow((ctx) => {
  const changed = ctx.CreateSignal();
  const I18n = ctx.GetService("I18n");
  useI18n(I18n);
  const Server = ctx.GetService("Server");
  const Sessions = ctx.GetService("Sessions");
  const Tabs = ctx.GetService("Tabs");
  const Layout = ctx.GetService("Layout");
  const Composer = ctx.GetService("Composer");
  const Dialog = ctx.GetService("Dialog");
  const Toast = ctx.GetService("Toast");
  const Menu = ctx.GetService("Menu");
  const Notifications = ctx.GetService("Notifications");
  const Workspace = ctx.GetService("Workspace");
  const System = ctx.GetService("System");
  const isMac = ctx.GetService("App").Platform === "macos";
  const Windows = (() => {
    try {
      return ctx.GetService("Windows");
    } catch {
      return null;
    }
  })();
  const canOpenWindows = Windows && typeof ctx.AddWindow === "function";

  // Host-owned text fields. Their order is fixed so the host restores them across a hot reload.
  const editors: ReturnType<typeof ctx.CreateEditor>[] = [];
  const createEditor: typeof ctx.CreateEditor = (...args) => {
    const editor = ctx.CreateEditor(...args);
    editors.push(editor);
    return editor;
  };
  const agentNameEd = createEditor("");
  const agentEmojiEd = createEditor("🤖");
  const agentDescEd = createEditor("");
  const agentTaskEd = createEditor("");
  const agentRunPromptEd = createEditor("");
  const agentDirectoryEd = createEditor("");
  const agentMemoryEd = createEditor("");
  const routinePromptEd = createEditor("");
  const routineCronEd = createEditor("0 9 * * *");
  const routineEveryEd = createEditor("1 hour");
  const teamNameEd = createEditor("");
  const teamEmojiEd = createEditor("👥");
  const teamDescEd = createEditor("");
  const teamGoalEd = createEditor("");
  const teamDirectoryEd = createEditor("");
  const boardEd = createEditor("");
  const skillNameEd = createEditor("");
  const skillIdEd = createEditor("");
  const skillDescEd = createEditor("");
  const skillContentEd = createEditor("");
  const limitEds: Record<LimitKind, ReturnType<typeof ctx.CreateEditor>> = {
    runTokens: createEditor(""),
    dayTokens: createEditor(""),
    runCost: createEditor(""),
    dayCost: createEditor(""),
    dayRuns: createEditor(""),
  };
  /** One pattern per line. */
  const routineFilesEd = createEditor("");
  /** Message inputs for the shared team group chat: separate editors for the panel and the own window (K223). */
  const teamChatEd = createEditor("");
  const teamChatWinEd = createEditor("");
  const routineNameEd = createEditor("");
  const emojiSearchEd = createEditor("");
  // ui.field snapshots focus, selection and text. Read Version() outside the memo that draws it.
  const panelEditors = editors.filter((editor) => editor !== teamChatWinEd);
  const panelEditorVersions = () => panelEditors.map((editor) => editor.Version()).join(".");
  /** Limits of the bot or team in the editor; they are saved on their own. */
  let limitsShown: { target: { agentId: string } | { teamId: string }; view: LimitsView | null; error: string | null; saving: boolean } | null = null;

  const state = {
    agents: [] as AgentView[],
    teams: [] as TeamView[],
    meta: { ...EMPTY_META } as MetaView,
    loaded: false,
    marks: {} as Record<string, Mark>,
    tab: "agents" as Tab,
    runs: [] as RunInfo[],
    runsLoaded: false,
    /** The history could not be fetched; what is shown may be out of date. */
    runsLoadError: null as string | null,
    /** The server cannot read or save its history file. */
    runsFileError: null as string | null,
    /** The server has received no events for a while; what it knows about runs may be outdated. */
    runsInterrupted: false,
    /** Sessions of running runs that OpenCode gives no answer for. */
    unreachable: [] as string[],
    runsShown: RUNS_PER_PAGE,
    openRunId: null as string | null,
    requests: [] as OpenRequest[],
    requestsLoaded: false,
    /** Some chats could not be asked; more may be waiting there. */
    requestsIncomplete: false,
    requestsError: null as string | null,
    /** By folder, since the view was opened. With an `error`, what is shown may be out of date. */
    integrations: new Map<string, { view: IntegrationsView | null; error: string | null; loads: number; asked: number }>(),
    view: { mode: "list" } as Screen,
    error: null as string | null,
    busyId: null as string | null,
    saving: false,
    boardSaving: false,
    draft: null as AgentInput | null,
    editingId: null as string | null,
    memoryBase: "",
    /** Routines of the bot that is being created. */
    newRoutines: [] as RoutineInput[],
    routineDraft: null as RoutineDraft | null,
    teamDraft: null as TeamInput | null,
    editingTeamId: null as string | null,
    boardBase: "",
    boardMessages: "",
    boardLoadGeneration: 0,
    boardLoadState: "idle" as "idle" | "loading" | "ready" | "error",
    boardError: null as string | null,
    teamChats: {} as Record<string, TeamChatState>,
    teamChatDrafts: {} as Record<string, string>,
    activeTeamChatDraftId: null as string | null,
    teamChatWinDrafts: {} as Record<string, string>,
    activeTeamChatWinDraftId: null as string | null,
    teamChatLoading: null as string | null,
    teamChatSending: false,
    teamChatWindowId: null as string | null,
    editorGeneration: 0,
    repairs: [] as Array<{ kind: string; id: string; label: string; agentId?: string; teamId?: string; txId?: string }>,
    skillIndex: -1,
    panelDirectory: "",
    /** Data files that can be saved unchanged while loading them fails. */
    rawFiles: [] as string[],
    /** Why there is no list to show; kept apart from the errors of single actions. */
    loadError: null as string | null,
    /** The list stayed usable, but could not be updated in the background. */
    outdated: false,
    /** The server has confirmed that it blocks every action. */
    blocked: false,
  };

  // The panel and the standalone editor share the editor controls. Only one can own a draft.
  let createEntry: {
    kind: CreateKind;
    directory: string;
    previousView: Screen;
    surface: "window" | "dialog" | null;
    skillOpen: boolean;
  } | null = null;
  let emojiPicker: { category: string | null } | null = null;

  function notify() {
    changed.Fire();
  }

  function toast(title: string, description?: string, variant: ToastVariant = "default") {
    Toast.Show({ title, description, variant });
  }

  function toastSaved(title: string, saved: AgentView) {
    if (saved.routineError) toast(t("{{name}} was saved, but the routine was not", { name: saved.name }), saved.routineError, "error");
    else toast(title, saved.name, "success");
  }

  function setError(err: unknown) {
    const message = errorMessage(err);
    state.error = message;
    Toast.Show({ title: "Agents", description: message, variant: "error", duration: 6 });
    notify();
  }

  function setBoardError(err: unknown) {
    const message = errorMessage(err);
    state.boardError = message;
    Toast.Show({ title: t("Team board"), description: message, variant: "error", duration: 6 });
    notify();
  }

  /** `timeout` in seconds, for what may take longer than usual. */
  async function rpcCall<T = any>(method: string, input: Record<string, unknown> = {}, timeout?: number): Promise<T> {
    const res = await Server.RpcAsync("agent-sidebar", method, { ...input, locale: localeId() }, { server: "local", ...(timeout ? { timeout } : {}) });
    const body = res.json as any;
    const output = body && typeof body === "object" && "output" in body ? body.output : body;
    if (!res.ok) {
      const message =
        (body && (body.message || body.error || body.data?.message)) ||
        output?.message ||
        res.error ||
        res.text ||
        t("Request failed ({{status}})", { status: res.status });
      throw new Error(typeof message === "string" ? message : JSON.stringify(message));
    }
    return output as T;
  }

  let refreshes = 0;
  /** Number of the newest refresh whose result is shown; older answers that arrive later are ignored. */
  let shownRefresh = 0;
  /** Last refresh error shown while the list stayed usable. */
  let refreshError: string | null = null;
  /** Background refreshes that failed since the last answer. */
  let missedRefreshes = 0;

  async function refresh(showError = false) {
    const current = ++refreshes;
    try {
      const result = await refreshAgents({ list: async () => rpcCall("list", {}) });
      if (current < shownRefresh) return;
      shownRefresh = current;
      state.agents = result.agents as AgentView[];
      state.teams = result.teams as TeamView[];
      state.meta = result.meta;
      state.repairs = Array.isArray((result as any).repairs) ? (result as any).repairs : [];
      state.loaded = true;
      state.rawFiles = [];
      // An action may have failed for the same reason as loading.
      if (state.error && (state.error === refreshError || state.error === state.loadError)) state.error = null;
      state.loadError = null;
      state.blocked = false;
      state.outdated = false;
      missedRefreshes = 0;
      refreshError = null;
      notify();
    } catch (err) {
      // Only the server can tell a load failure from a short connection problem.
      const raw = await rpcCall<{ blocked?: boolean; files?: string[] }>("rawFile").catch(() => null);
      if (current < shownRefresh) return;
      const message = errorMessage(err);
      const confirmed = raw?.blocked === true;
      if (!confirmed && !showError) {
        // A single failure is usually over with the next refresh.
        if (++missedRefreshes >= 2 && state.loaded && !state.outdated) {
          state.outdated = true;
          notify();
        }
        return;
      }
      shownRefresh = current;
      if (state.blocked && !confirmed) {
        // Only a loaded list lifts a confirmed block; the reason and the files stay visible.
        toast("Agents", message, "error");
      } else if (confirmed || !state.loaded) {
        const known = state.loadError === message;
        state.loaded = false;
        state.loadError = message;
        state.blocked = confirmed;
        state.rawFiles = Array.isArray(raw?.files) ? raw.files : [];
        if (showError || !known) Toast.Show({ title: "Agents", description: message, variant: "error", duration: 6 });
        notify();
      } else {
        refreshError = message;
        setError(err);
      }
    }
  }

  let scrollReset = 0;

  const notices = createNotices({
    notify: (notice) =>
      Notifications.Notify({
        ...notice,
        server: "local",
        onClick: () => {
          const sessionID = Sessions.Routed()?.id ?? notice.sessionId;
          if (sessionID) Layout.OpenPanel("agents", { sessionId: sessionID });
          // Never discard unsaved input when the user is editing an agent, team or routine (K218).
          if (createEntry || state.view.mode === "edit" || state.view.mode === "team-edit" || state.view.mode === "routine") return;
          scrollReset += 1;
          switchTab("control");
          if (notice.id.startsWith("as-request-")) Layout.Focus(`request-${notice.id.slice("as-request-".length)}`);
          else if (notice.id.startsWith("as-fail-")) Layout.Focus(`run-${notice.id.slice("as-fail-".length)}`);
        },
      }),
    label: (owner) => {
      const team = owner.teamId ? state.teams.find((item) => item.id === owner.teamId) : undefined;
      if (owner.teamId) return { emoji: team?.emoji || "👥", name: team?.name || owner.name || t("Unnamed"), team: true };
      const agent = state.agents.find((item) => item.id === owner.agentId);
      return { emoji: agent?.emoji || "🤖", name: owner.name || t("Unnamed"), team: false };
    },
  });

  /** Unknown until the window reports it; using the panel proves it as well. */
  let focused = false;

  /** Failed runs count as seen once the control center is on screen and the window is in front. */
  function markFailuresSeen(used = false) {
    if (used) focused = true;
    // An unreadable history does not show the errors.
    if (state.runsLoadError || state.runsFileError || !focused || state.tab !== "control" || state.view.mode !== "list") return;
    if (isPanelVisible() && notices.seen()) notify();
  }

  /** What the open panel and the title bar point to: approvals first, then errors. */
  function attention(): string {
    if (state.requests.length > 0 && !state.requestsError) return t("{{count}} open", { count: `${state.requests.length}${state.requestsIncomplete ? "+" : ""}` });
    const failures = notices.unseen();
    return failures > 0 ? t("{{count}} errors", { count: failures }) : "";
  }

  let runLoads = 0;
  let shownRunLoad = 0;

  async function loadRuns() {
    const current = ++runLoads;
    // Taken after the answer: another request may have changed what is shown in the meantime.
    const shown = () => JSON.stringify([state.runs, state.runsLoaded, state.runsLoadError, state.runsFileError, state.runsInterrupted, state.unreachable, notices.unseen()]);
    let before: string;
    try {
      const result = await rpcCall<{ runs?: RunInfo[]; error?: string | null; interrupted?: boolean; unreachable?: string[] }>("listRuns");
      if (current < shownRunLoad) return;
      before = shown();
      state.runs = Array.isArray(result?.runs) ? result.runs : [];
      state.runsFileError = result?.error ?? null;
      state.runsInterrupted = result?.interrupted === true;
      state.unreachable = Array.isArray(result?.unreachable) ? result.unreachable : [];
      state.runsLoadError = null;
      state.runsLoaded = true;
      notices.runs(state.runs);
    } catch (err) {
      if (current < shownRunLoad) return;
      before = shown();
      state.runsLoadError = errorMessage(err);
    }
    shownRunLoad = current;
    if (shown() !== before) notify();
    markFailuresSeen();
  }

  let requestLoads = 0;
  let shownRequestLoad = 0;

  async function loadRequests() {
    const current = ++requestLoads;
    const shown = () => JSON.stringify([state.requests, state.requestsLoaded, state.requestsIncomplete, state.requestsError]);
    let before: string;
    try {
      const result = await rpcCall<{ requests?: OpenRequest[]; incomplete?: boolean }>("listRequests");
      if (current < shownRequestLoad) return;
      before = shown();
      state.requests = Array.isArray(result?.requests) ? result.requests : [];
      state.requestsIncomplete = result?.incomplete === true;
      state.requestsError = null;
      state.requestsLoaded = true;
      notices.requests(state.requests, !state.requestsIncomplete);
    } catch (err) {
      if (current < shownRequestLoad) return;
      before = shown();
      state.requestsError = errorMessage(err);
    }
    shownRequestLoad = current;
    if (shown() !== before) notify();
  }

  function loadControl() {
    void loadRuns();
    void loadRequests();
  }

  /** Only while they are on screen: asking costs OpenCode a look at every service. */
  async function loadIntegrations(directory: string) {
    const entry = state.integrations.get(directory) ?? { view: null, error: null, loads: 0, asked: 0 };
    entry.asked = Date.now();
    state.integrations.set(directory, entry);
    const current = ++entry.loads;
    const shown = () => JSON.stringify([entry.view, entry.error]);
    const before = shown();
    let change: { view?: IntegrationsView; error: string | null };
    try {
      const view = await rpcCall<IntegrationsView>("listIntegrations", { directory });
      // Right after an update the server part may still be an older one.
      if (!Array.isArray(view?.servers) || !Array.isArray(view.services)) throw new Error(t("Please restart OpenCode completely."));
      change = { view, error: null };
    } catch (err) {
      change = { error: errorMessage(err) };
    }
    if (current !== entry.loads) return;
    Object.assign(entry, change);
    if (shown() !== before) notify();
  }

  function isPanelVisible(): boolean {
    const session = Sessions.Routed();
    return !!session && Layout.PanelState("agents", session.id) === "visible";
  }

  function reloadIntegrations() {
    if (!createEntry?.surface && !isPanelVisible()) return;
    if (state.view.mode === "integrations" || (state.view.mode === "list" && state.tab === "control")) void loadIntegrations(baseDirectory());
    // The servers a bot may use are being chosen.
    else if (state.view.mode === "edit" && state.draft?.mcpServers) void loadIntegrations(state.draft.directory || baseDirectory());
  }

  const connector = createConnector({
    request: (method, path, body, directory) => Server.RequestAsync(method, path, body, { server: "local", timeout: 30, ...(directory ? { directory } : {}) }) as any,
    openExternal: (url) => System.OpenExternal(url),
    select: (spec) => Dialog.SelectAsync(spec),
    prompt: (spec) => Dialog.PromptAsync(spec),
    confirm: (spec) => Dialog.ConfirmAsync(spec),
    wait: (seconds) => task.wait(seconds),
    changed: notify,
    done: (directory, title, name) => {
      toast(title, name, "success");
      void loadIntegrations(directory);
    },
    failed: (message) => setError(new Error(message)),
  });

  function openIntegrations() {
    invalidateBoardLoad();
    bumpEditorGeneration();
    state.error = null;
    state.integrations.clear();
    state.view = { mode: "integrations" };
    notify();
    void loadIntegrations(baseDirectory());
  }

  function baseDirectory(): string {
    return createEntry?.directory ?? (state.panelDirectory || Sessions.Routed()?.directory || state.meta.defaultDirectory || "");
  }

  function markAgent(id: string, mark: "done" | "error") {
    state.marks = { ...state.marks, [id]: mark };
  }

  function clearMark(id: string) {
    if (!(id in state.marks)) return;
    const next = { ...state.marks };
    delete next[id];
    state.marks = next;
  }

  function sessionState(sessionID: string | null | undefined): { needsYou: boolean; running: boolean } {
    if (!sessionID) return { needsYou: false, running: false };
    const session = Sessions.Get(sessionID, "local");
    const status = session?.status;
    const needsYou = status === "waiting-permission" || status === "waiting-question";
    const running = !!session?.busy || status === "busy";
    return { needsYou, running };
  }

  function statusOf(agent: AgentView): { kind: string; label: string } {
    const session = sessionState(agent.sessionID);
    if (session.needsYou) return { kind: "needs", label: t("Needs you") };
    if (session.running) return { kind: "working", label: t("Working …") };
    const mark = state.marks[agent.id];
    if (mark === "error") return { kind: "error", label: t("Error") };
    if (mark === "done") return { kind: "done", label: t("Done") };
    return { kind: "idle", label: t("Ready") };
  }

  function teamStatusOf(team: TeamView): { kind: string; label: string } {
    const states = [
      team.sessionID,
      ...(team.delegationSessions ?? []).map((item) => item.sessionID),
      ...Object.values(team.teamChatSessions ?? {}),
    ].map((id) => sessionState(id));
    if (states.some((item) => item.needsYou)) return { kind: "needs", label: t("Needs you") };
    if (states.some((item) => item.running) || (team.activeMembers?.length ?? 0) > 0) return { kind: "working", label: t("Working …") };
    const mark = state.marks[`team:${team.id}`];
    if (mark === "error") return { kind: "error", label: t("Error") };
    if (mark === "done") return { kind: "done", label: t("Done") };
    return { kind: "idle", label: t("Ready") };
  }

  // ---------- editor sync ----------

  function fillAgentEditors(input: AgentInput) {
    agentNameEd.SetText(input.name);
    agentEmojiEd.SetText(input.emoji);
    agentDescEd.SetText(input.description);
    agentTaskEd.SetText(input.task);
    agentRunPromptEd.SetText(input.runPrompt);
    agentDirectoryEd.SetText(input.directory ?? "");
    agentMemoryEd.SetText(input.memory);
  }

  function routinePresetId(): string {
    const draft = state.routineDraft;
    if (!draft) return triggerPresetId(undefined);
    if (draft.preset) return draft.preset;
    const trigger = draft.value.trigger;
    if (trigger.type === "every") {
      const match = CRON_PRESETS.find(
        (preset) => preset.id !== "custom-cron" && preset.trigger.type === "every" && preset.trigger.every === trigger.every,
      );
      return match?.id ?? "custom-every";
    }
    return triggerPresetId(trigger);
  }

  function readRoutineDraft(draft: RoutineDraft): RoutineInput {
    const { enabled, trigger } = draft.value;
    const zone = trigger.tz ? { tz: trigger.tz } : {};
    const preset = routinePresetId();
    let next: Trigger = trigger;
    if (preset === "custom-cron") next = { type: "cron", cron: routineCronEd.Text().trim() || (trigger.type === "cron" ? trigger.cron : "0 9 * * *"), ...zone };
    else if (preset === "custom-every") next = { type: "every", every: routineEveryEd.Text().trim() || (trigger.type === "every" ? trigger.every : "1 hour"), ...zone };
    else if (preset === "files") next = { type: "files", patterns: routineFilesEd.Text().split("\n").map((line) => line.trim()).filter(Boolean) };
    // An empty field keeps the name that the server has given.
    const given = draft.base?.name;
    const name = routineNameEd.Text().trim() || (given && !ownRoutineName(given) ? given : "");
    return { enabled, trigger: next, prompt: routinePromptEd.Text(), ...(name ? { name } : {}) };
  }

  function readAgentDraft(): AgentInput | null {
    const base = state.draft;
    if (!base) return null;
    return {
      ...base,
      name: agentNameEd.Text(),
      emoji: agentEmojiEd.Text() || "🤖",
      description: agentDescEd.Text(),
      task: agentTaskEd.Text(),
      runPrompt: agentRunPromptEd.Text(),
      directory: agentDirectoryEd.Text().trim() || null,
      memory: agentMemoryEd.Text(),
    };
  }

  function fillTeamEditors(input: TeamInput) {
    teamNameEd.SetText(input.name);
    teamEmojiEd.SetText(input.emoji);
    teamDescEd.SetText(input.description);
    teamGoalEd.SetText(input.goal);
    teamDirectoryEd.SetText(input.directory ?? "");
  }

  function readTeamDraft(): TeamInput | null {
    const base = state.teamDraft;
    if (!base) return null;
    return {
      ...base,
      name: teamNameEd.Text(),
      emoji: teamEmojiEd.Text() || "👥",
      description: teamDescEd.Text(),
      goal: teamGoalEd.Text(),
      directory: teamDirectoryEd.Text().trim() || null,
    };
  }

  // ---------- navigation & drafts ----------

  function startNew() {
    bumpEditorGeneration();
    state.error = null;
    state.view = { mode: "templates" };
    notify();
  }

  function invalidateBoardLoad() {
    state.boardLoadGeneration += 1;
    state.boardLoadState = "idle";
    state.boardSaving = false;
    state.boardError = null;
  }

  function bumpEditorGeneration() {
    closeEmojiPicker();
    state.editorGeneration += 1;
    state.saving = false;
  }

  function backToList() {
    if (createEntry) {
      if (!state.saving) finishCreateEntry();
      return;
    }
    invalidateBoardLoad();
    bumpEditorGeneration();
    state.error = null;
    state.view = { mode: "list" };
    notify();
  }

  function switchTab(next: Tab) {
    invalidateBoardLoad();
    bumpEditorGeneration();
    state.tab = next;
    state.error = null;
    state.view = { mode: "list" };
    notify();
    markFailuresSeen(true);
    // Changes were not followed while something else was on screen.
    if (next === "control") void loadIntegrations(baseDirectory());
  }

  function startFromTemplate(template: AgentTemplate) {
    const input = clone(template.agent);
    input.directory = input.directory || baseDirectory() || null;
    input.memory = "";
    bumpEditorGeneration();
    state.draft = input;
    state.memoryBase = "";
    state.newRoutines = input.routine ? [input.routine] : [];
    input.routine = null;
    state.editingId = null;
    state.error = null;
    fillAgentEditors(input);
    state.view = { mode: "edit", isNew: true };
    notify();
  }

  function editAgent(agent: AgentView) {
    bumpEditorGeneration();
    const input = agentToInput(agent);
    state.draft = input;
    state.memoryBase = agent.memory;
    state.editingId = agent.id;
    state.error = null;
    fillAgentEditors(input);
    state.view = { mode: "edit", isNew: false };
    notify();
    void loadLimits({ agentId: agent.id });
  }

  function updateDraft(patch: Partial<AgentInput>) {
    if (!state.draft) return;
    state.draft = { ...state.draft, ...patch };
    notify();
  }

  function updateCustomPermissions(key: keyof CustomPermissions, effect: Effect) {
    if (!state.draft) return;
    updateDraft({ customPermissions: { ...state.draft.customPermissions, [key]: effect } });
  }

  function toggleServer(name: string, checked: boolean) {
    const others = (state.draft?.mcpServers ?? []).filter((item) => item !== name);
    updateDraft({ mcpServers: checked ? [...others, name].sort() : others });
  }

  function setModel(value: string) {
    if (!value) {
      updateDraft({ model: null });
      return;
    }
    const index = value.indexOf("/");
    updateDraft({ model: { providerID: value.slice(0, index), id: value.slice(index + 1) } });
  }

  function setVariant(value: string) {
    const current = state.draft?.model;
    if (!current) return;
    updateDraft({ model: value ? { providerID: current.providerID, id: current.id, variant: value } : { providerID: current.providerID, id: current.id } });
  }

  function toggleExistingSkill(id: string, checked: boolean) {
    if (!state.draft) return;
    const skills = checked ? Array.from(new Set([...state.draft.skills, id])) : state.draft.skills.filter((item) => item !== id);
    updateDraft({ skills });
  }

  const targetOf = (host: AgentView | TeamView): RoutineTarget => ("memberIDs" in host ? { teamId: host.id } : { agentId: host.id });
  const busyKey = (host: AgentView | TeamView) => ("memberIDs" in host ? `team:${host.id}` : host.id);
  const routineHost = (target: RoutineTarget): AgentView | TeamView | undefined =>
    "teamId" in target ? state.teams.find((item) => item.id === target.teamId) : state.agents.find((item) => item.id === target.agentId);

  /** Opens the editor for one routine: of a saved bot or team, or with `agent` = `null` of the bot that is being created. */
  function openRoutine(agent: AgentView | TeamView | null, routine: RoutineInput | null, index = -1) {
    closeEmojiPicker();
    const runPrompt = state.view.mode === "edit" ? agentRunPromptEd.Text() : !agent ? "" : "memberIDs" in agent ? agent.goal : agent.runPrompt;
    const value = routine ? routineInput(routine) : defaultRoutine({ runPrompt });
    state.routineDraft = {
      target: agent ? targetOf(agent) : null,
      index,
      id: routine && "id" in routine ? String(routine.id) : null,
      base: routine ? clone(value) : null,
      value,
      preset: null,
      saving: false,
      back: state.view,
    };
    routineNameEd.SetText(ownRoutineName(value.name));
    routinePromptEd.SetText(value.prompt);
    routineCronEd.SetText(value.trigger.type === "cron" ? value.trigger.cron : "0 9 * * *");
    routineEveryEd.SetText(value.trigger.type === "every" ? value.trigger.every : "1 hour");
    routineFilesEd.SetText(value.trigger.type === "files" ? value.trigger.patterns.join("\n") : "");
    state.error = null;
    state.view = { mode: "routine" };
    notify();
  }

  function closeRoutine() {
    const back = state.routineDraft?.back ?? { mode: "list" };
    state.routineDraft = null;
    state.error = null;
    state.view = back;
    notify();
  }

  function updateRoutine(patch: Partial<RoutineInput>) {
    if (!state.routineDraft) return;
    Object.assign(state.routineDraft.value, patch);
    notify();
  }

  function setRoutineTriggerPreset(presetId: string) {
    const draft = state.routineDraft;
    if (!draft) return;
    draft.preset = presetId;
    if (presetId === "custom-cron" || presetId === "custom-every" || presetId === "files") {
      const { trigger } = readRoutineDraft(draft);
      if (trigger.type === "cron") routineCronEd.SetText(trigger.cron);
      else if (trigger.type === "every") routineEveryEd.SetText(trigger.every);
      updateRoutine({ trigger });
      return;
    }
    const preset = CRON_PRESETS.find((item) => item.id === presetId);
    if (!preset) return;
    const tz = draft.value.trigger.tz;
    updateRoutine({ trigger: { ...clone(preset.trigger), ...(tz ? { tz } : {}) } as Trigger });
  }

  /** Runs a change of the open routine and goes back, unless the user has left it in the meantime. */
  async function finishRoutine(draft: RoutineDraft, work: () => Promise<string | void>) {
    draft.saving = true;
    state.error = null;
    notify();
    let failure: unknown = null;
    let stored: string | void = undefined;
    try {
      stored = await work();
    } catch (err) {
      failure = err;
    }
    await refresh(false);
    draft.saving = false;
    const isOpen = state.routineDraft === draft && state.view.mode === "routine";
    // Whoever has left must still learn that nothing was saved.
    if (failure && !isOpen) toast(t("The routine was not changed"), errorMessage(failure), "error");
    else if (failure) state.error = errorMessage(failure);
    else if (isOpen) closeRoutine();
    notify();
    if (isOpen && !failure) continueAt(stored ? cardKey(stored) : "add-routine");
  }

  function saveRoutineDraft() {
    const draft = state.routineDraft;
    if (!draft || draft.saving) return;
    const value = readRoutineDraft(draft);
    const { target } = draft;
    if (!target) {
      state.newRoutines = draft.index < 0 ? [...state.newRoutines, value] : state.newRoutines.map((item, i) => (i === draft.index ? value : item));
      closeRoutine();
      continueAt(newRoutineKey(draft.index < 0 ? state.newRoutines.length - 1 : draft.index));
      return;
    }
    void finishRoutine(draft, () => storeRoutine(target, draft.id, value, draft.base));
  }

  /** `base` is the routine as it was shown, so that no other window is overwritten. */
  async function storeRoutine(target: RoutineTarget, routineId: string | null, routine: RoutineInput, base: RoutineInput | null) {
    const saved = await rpcCall<{ id: string; agent?: AgentView; team?: TeamView }>("saveRoutine", { ...target, routine, ...(routineId ? { routineId, base } : {}) });
    const entry = (saved.team ?? saved.agent)?.routines.find((item) => item.id === saved.id);
    // It is stored, but OpenCode has not accepted it.
    if (entry?.status === "error") toast(routine.enabled ? t("The routine was saved, but could not be set up in OpenCode") : t("The routine is switched off, but may still run"), entry.error ?? undefined, "error");
    else toast(t("Routine saved"), routineTitle(routine), "success");
    return saved.id;
  }

  async function removeRoutine() {
    const draft = state.routineDraft;
    if (!draft || draft.saving) return;
    const { target, id, base } = draft;
    if (!target) {
      state.newRoutines = state.newRoutines.filter((_, i) => i !== draft.index);
      closeRoutine();
      continueAt("add-routine");
      return;
    }
    if (!id || !base) return;
    const confirmed = await Dialog.ConfirmAsync({
      title: t("Remove routine “{{name}}”?", { name: routineTitle(base) }),
      body: t("Its automation in OpenCode is deleted as well. The chat is kept."),
      confirmLabel: t("Remove"),
      destructive: true,
    });
    if (!confirmed || state.routineDraft !== draft || draft.saving) return;
    await finishRoutine(draft, async () => {
      const { agent, team } = await rpcCall<{ agent?: AgentView; team?: TeamView }>("removeRoutine", { ...target, routineId: id, base });
      const left = (team ?? agent)?.removingRoutines?.find((item) => item.id === id);
      if (left) toast(t("The routine may still run"), left.error ?? undefined, "error");
      else toast(t("Routine removed"), routineTitle(base), "success");
    });
  }

  async function pickAgentDirectory() {
    const generation = state.editorGeneration;
    try {
      const picked = await Workspace.PickDirectoryAsync({ title: t("Choose working folder") });
      if (picked && generation === state.editorGeneration) {
        agentDirectoryEd.SetText(picked);
        updateDraft({ directory: picked });
      }
    } catch (err) {
      if (generation === state.editorGeneration) setError(err);
    }
  }

  async function pickTeamDirectory() {
    const generation = state.editorGeneration;
    try {
      const picked = await Workspace.PickDirectoryAsync({ title: t("Choose the team's working folder") });
      if (picked && generation === state.editorGeneration) {
        teamDirectoryEd.SetText(picked);
        updateTeamDraft({ directory: picked });
      }
    } catch (err) {
      if (generation === state.editorGeneration) setError(err);
    }
  }

  function updateTeamDraft(patch: Partial<TeamInput>) {
    if (!state.teamDraft) return;
    state.teamDraft = { ...state.teamDraft, ...patch };
    notify();
  }

  function startNewTeam() {
    if (state.agents.length === 0) {
      toast("Teams", t("First create at least one agent that can join the team."));
      return;
    }
    invalidateBoardLoad();
    bumpEditorGeneration();
    const input = emptyTeamInput(baseDirectory());
    state.error = null;
    state.teamDraft = input;
    state.editingTeamId = null;
    state.boardBase = "";
    state.boardMessages = "";
    boardEd.SetText("");
    fillTeamEditors(input);
    state.view = { mode: "team-edit", isNew: true };
    notify();
  }

  /** Also while one of its routines is open, because the user comes back to it. */
  const isTeamOpen = () => state.view.mode === "team-edit" || (state.view.mode === "routine" && state.routineDraft?.back.mode === "team-edit");

  async function loadTeamBoardFor(teamID: string, generation: number) {
    try {
      const board = await rpcCall<{ board?: string; messages?: string }>("getTeamBoard", { id: teamID });
      if (generation !== state.boardLoadGeneration || state.editingTeamId !== teamID || !isTeamOpen()) {
        return;
      }
      state.boardBase = board?.board ?? "";
      state.boardMessages = board?.messages ?? "";
      boardEd.SetText(state.boardBase);
      state.boardLoadState = "ready";
      state.boardError = null;
      notify();
    } catch (err) {
      if (generation !== state.boardLoadGeneration || state.editingTeamId !== teamID || !isTeamOpen()) {
        return;
      }
      // W73: board errors are scoped to the board operation and replaced on a successful retry.
      state.boardLoadState = "error";
      setBoardError(err);
    }
  }

  function retryTeamBoardLoad() {
    const teamID = state.editingTeamId;
    if (!teamID) return;
    const generation = ++state.boardLoadGeneration;
    state.boardBase = "";
    state.boardMessages = "";
    boardEd.SetText("");
    state.boardLoadState = "loading";
    state.boardError = null;
    notify();
    void loadTeamBoardFor(teamID, generation);
  }

  async function editTeam(team: TeamView) {
    bumpEditorGeneration();
    const generation = ++state.boardLoadGeneration;
    const input = teamToInput(team);
    state.error = null;
    state.teamDraft = input;
    state.editingTeamId = team.id;
    state.boardBase = "";
    state.boardMessages = "";
    state.boardLoadState = "loading";
    state.boardError = null;
    boardEd.SetText("");
    fillTeamEditors(input);
    state.view = { mode: "team-edit", isNew: false };
    notify();
    void loadLimits({ teamId: team.id });
    await loadTeamBoardFor(team.id, generation);
  }

  function toggleTeamMember(id: string, checked: boolean) {
    const current = state.teamDraft;
    if (!current) return;
    const memberIDs = checked ? Array.from(new Set([...current.memberIDs, id])) : current.memberIDs.filter((item) => item !== id);
    let leadID = current.leadID;
    if (!leadID || !memberIDs.includes(leadID)) leadID = memberIDs[0] ?? null;
    updateTeamDraft({ memberIDs, leadID });
  }

  function openSkillDialog(index: number) {
    if (state.saving) return;
    closeEmojiPicker();
    const skill = index >= 0 ? state.draft?.customSkills[index] : undefined;
    state.skillIndex = index;
    skillNameEd.SetText(skill?.name ?? "");
    skillIdEd.SetText(skill?.id ?? "");
    skillDescEd.SetText(skill?.description ?? "");
    skillContentEd.SetText(skill?.content ?? "");
    if (createEntry) {
      createEntry.skillOpen = true;
      state.error = null;
      notify();
    } else {
      Dialog.Open("skill-editor");
      notify();
    }
  }

  function closeSkillDialog() {
    if (createEntry) {
      createEntry.skillOpen = false;
      state.error = null;
      notify();
    } else {
      Dialog.Close();
    }
  }

  function saveSkillDialog() {
    const draft = state.draft;
    if (!draft) {
      closeSkillDialog();
      return;
    }
    const skill: CustomSkill = {
      id: skillIdEd.Text().trim(),
      name: skillNameEd.Text().trim(),
      description: skillDescEd.Text().trim(),
      content: skillContentEd.Text().trim(),
    };
    if (!skill.name || !skill.content) {
      if (createEntry) {
        if (!skill.name) state.error = "Please enter a name for the skill.";
        else state.error = "Please enter the skill's content.";
        notify();
      } else {
        const description = !skill.name ? t("Please enter a name for the skill.") : t("Please enter the skill's content.");
        Toast.Show({ title: t("Custom skill"), description, variant: "error" });
      }
      return;
    }
    const next = [...draft.customSkills];
    if (state.skillIndex >= 0 && state.skillIndex < next.length) next[state.skillIndex] = skill;
    else next.push(skill);
    state.draft = { ...draft, customSkills: next };
    closeSkillDialog();
    notify();
  }

  function removeCustomSkill(index: number) {
    if (!state.draft) return;
    updateDraft({ customSkills: state.draft.customSkills.filter((_, i) => i !== index) });
  }

  function saveDraft() {
    if (state.saving || createEntry?.skillOpen) return;
    void (async () => {
      const current = readAgentDraft();
      if (!current) return;
      if (!current.name.trim()) {
        state.error = "Please give the agent a name.";
        notify();
        return;
      }
      const generation = state.editorGeneration;
      const editingId = state.editingId;
      state.saving = true;
      state.error = null;
      notify();
      try {
        const saved = (await rpcCall<AgentView>("save", {
          id: editingId ?? undefined,
          // Routines are saved on their own; only one that is not taken over yet still belongs to the bot.
          input: { ...current, routine: current.routine ?? undefined },
          ...(editingId ? { memoryBase: state.memoryBase } : { routines: state.newRoutines }),
        })) as AgentView;
        await refresh(false);
        if (state.editorGeneration !== generation || state.editingId !== editingId || state.view.mode !== "edit") {
          return;
        }
        state.memoryBase = saved.memory ?? current.memory;
        closeEmojiPicker();
        state.saving = false;
        state.draft = null;
        state.editingId = null;
        const failed = editingId ? undefined : saved.routines?.find((item) => item.status === "error");
        if (createEntry) {
          finishCreateEntry(saved.id);
        } else {
          state.view = { mode: "list" };
          notify();
          continueAt(!editingId && firstChatNote() ? "first-chat" : cardKey(saved.id));
        }
        toastSaved(t("Agent saved"), failed ? { ...saved, routineError: failed.error ?? undefined } : saved);
      } catch (err) {
        await refresh(false);
        if (state.editorGeneration !== generation || state.editingId !== editingId || state.view.mode !== "edit") {
          return;
        }
        state.saving = false;
        state.error = errorMessage(err);
        notify();
      }
    })();
  }

  function saveTeamDraft() {
    if (state.saving) return;
    void (async () => {
      const current = readTeamDraft();
      if (!current) return;
      if (!current.name.trim()) {
        state.error = "Please give the team a name.";
        notify();
        return;
      }
      if (current.memberIDs.length === 0) {
        state.error = "Choose at least one member for the team.";
        notify();
        return;
      }
      const generation = state.editorGeneration;
      const editingTeamId = state.editingTeamId;
      state.saving = true;
      state.error = null;
      notify();
      try {
        const leadID = current.leadID && current.memberIDs.includes(current.leadID) ? current.leadID : current.memberIDs[0];
        const saved = (await rpcCall<TeamView>("saveTeam", { id: editingTeamId ?? undefined, input: { ...current, leadID } })) as TeamView;
        await refresh(false);
        if (
          state.editorGeneration !== generation ||
          state.editingTeamId !== editingTeamId ||
          state.view.mode !== "team-edit"
        ) {
          return;
        }
        state.saving = false;
        closeEmojiPicker();
        state.teamDraft = null;
        state.editingTeamId = null;
        if (createEntry) {
          finishCreateEntry(saved.id);
        } else {
          state.tab = "teams";
          state.view = { mode: "list" };
          notify();
          continueAt(cardKey(saved.id));
        }
        toast(t("Team saved"), saved.name, "success");
      } catch (err) {
        await refresh(false);
        if (
          state.editorGeneration !== generation ||
          state.editingTeamId !== editingTeamId ||
          state.view.mode !== "team-edit"
        ) {
          return;
        }
        state.saving = false;
        state.error = errorMessage(err);
        notify();
      }
    })();
  }

  async function loadLimits(target: { agentId: string } | { teamId: string }) {
    const shown: NonNullable<typeof limitsShown> = { target, view: null, error: null, saving: false };
    limitsShown = shown;
    for (const editor of Object.values(limitEds)) editor.SetText("");
    try {
      const view = await rpcCall<LimitsView>("getLimits", target);
      if (limitsShown !== shown) return;
      for (const kind of Object.keys(limitEds) as LimitKind[]) limitEds[kind].SetText(limitText(view.limits, kind));
      shown.view = view;
      shown.error = view.error;
    } catch (err) {
      shown.error = errorMessage(err);
    }
    if (limitsShown === shown) notify();
  }

  async function saveLimits() {
    const shown = limitsShown;
    if (!shown?.view || shown.saving) return;
    shown.saving = true;
    shown.error = null;
    notify();
    try {
      const limits: Limits = {};
      for (const kind of Object.keys(limitEds) as LimitKind[]) {
        const value = readLimit(kind, limitEds[kind].Text());
        if (value !== null) limits[kind] = value;
      }
      shown.view = await rpcCall<LimitsView>("setLimits", { ...shown.target, limits });
      shown.error = shown.view.error;
      if (!shown.error) toast(t("Limits saved"), undefined, "success");
    } catch (err) {
      shown.error = errorMessage(err);
    }
    shown.saving = false;
    if (limitsShown === shown) notify();
  }

  function saveTeamBoard() {
    void (async () => {
      const id = state.editingTeamId;
      if (!id || state.boardLoadState !== "ready") return;
      const generation = state.boardLoadGeneration;
      const editorGeneration = state.editorGeneration;
      state.boardSaving = true;
      notify();
      try {
        const board = boardEd.Text();
        await rpcCall("setTeamBoard", { id, board, base: state.boardBase });
        if (
          state.editingTeamId !== id ||
          state.boardLoadGeneration !== generation ||
          state.editorGeneration !== editorGeneration
        ) {
          return;
        }
        state.boardBase = board;
        await refresh(false);
        if (
          state.editingTeamId !== id ||
          state.boardLoadGeneration !== generation ||
          state.editorGeneration !== editorGeneration
        ) {
          return;
        }
        state.boardError = null;
        toast(t("Team board saved"), undefined, "success");
      } catch (err) {
        if (
          state.editingTeamId !== id ||
          state.boardLoadGeneration !== generation ||
          state.editorGeneration !== editorGeneration
        ) {
          return;
        }
        setBoardError(err);
      } finally {
        if (
          state.editingTeamId === id &&
          state.boardLoadGeneration === generation &&
          state.editorGeneration === editorGeneration
        ) {
          state.boardSaving = false;
          notify();
        }
      }
    })();
  }

  // ---------- agent & team operations ----------

  async function withBusy(id: string, fn: () => Promise<void>) {
    if (state.busyId) return;
    state.busyId = id;
    state.error = null;
    notify();
    try {
      await fn();
    } catch (err) {
      setError(err);
    } finally {
      state.busyId = null;
      notify();
    }
  }

  function openTab(sessionID: string) {
    const opened = Tabs.Open({ sessionId: sessionID, server: "local", focus: true });
    if (!opened) throw new Error(t("The chat could not be opened."));
  }

  async function answerRequest(request: OpenRequest, decision: PermissionDecision) {
    if (request.type !== "permission") return;
    await withBusy(`request:${request.id}`, async () => {
      if (decision === "always") {
        const confirmed = await Dialog.ConfirmAsync({
          title: t("Always allow?"),
          body: [
            t("OpenCode then no longer asks for the following in the project of this folder. This also applies to other agents and chats there."),
            t("Folder: {{directory}}", { directory: request.directory ?? "" }),
            ...request.save.map((rule) => `• ${request.action}: ${rule}`),
          ].join("\n"),
          confirmLabel: t("Always allow"),
          destructive: true,
        });
        if (!confirmed) return;
      }
      try {
        await rpcCall("replyPermission", { sessionID: request.sessionID, id: request.id, token: request.token, decision });
      } finally {
        await loadRequests();
      }
    });
  }

  async function openSessionChat(id: string, sessionID: string) {
    await withBusy(id, async () => {
      const res = await Server.RequestAsync("GET", `/api/session/${encodeURIComponent(sessionID)}`, undefined, { server: "local" });
      if (res.status === 404) throw new Error(t("This chat no longer exists."));
      if (!res.ok) throw new Error(t("The chat could not be checked: {{error}}", { error: res.error || String(res.status) }));
      openTab(sessionID);
    });
  }

  async function openChat(agent: AgentView) {
    await withBusy(agent.id, async () => {
      const res = await rpcCall<{ sessionID: string; directory: string }>("ensureSession", { id: agent.id });
      openTab(res.sessionID);
      clearMark(agent.id);
      await refresh(false);
    });
  }

  const createEntryTitle = (kind: CreateKind) => kind === "create-agent" ? t("New agent") : t("New team");

  function showCreateEntry() {
    const entry = createEntry;
    if (!entry || entry.surface === "dialog") return;
    if (canOpenWindows && Windows) {
      try {
        entry.surface = "window";
        // The native host queues this request; IsOpen cannot confirm it within this callback.
        Windows.Open("create-entry", { title: createEntryTitle(entry.kind) });
        notify();
        return;
      } catch {
        // The Windows service may not be usable on this host.
      }
    }
    entry.surface = "dialog";
    Dialog.Open("create-entry");
    notify();
  }

  function startCreateEntry(kind: CreateKind, directory: string) {
    if (createEntry) {
      showCreateEntry();
      return;
    }
    if (state.busyId || !state.loaded) return;
    if (state.view.mode === "templates" || state.view.mode === "edit" || state.view.mode === "team-edit" || state.view.mode === "routine") {
      toast("Agents", t("Save or cancel the draft in the agents panel first."));
      return;
    }
    if (kind === "create-team" && state.agents.length === 0) {
      toast("Teams", t("First create at least one agent that can join the team."));
      return;
    }
    createEntry = { kind, directory, previousView: state.view, surface: null, skillOpen: false };
    if (kind === "create-agent") startNew();
    else startNewTeam();
    showCreateEntry();
  }

  function finishCreateEntry(savedId?: string) {
    const entry = createEntry;
    if (!entry) return;
    createEntry = null;
    bumpEditorGeneration();
    state.draft = null;
    state.teamDraft = null;
    state.newRoutines = [];
    state.routineDraft = null;
    state.error = null;
    const isTeam = entry.kind === "create-team";
    state.view = savedId ? { mode: "list" } : entry.previousView;
    if (savedId) state.tab = isTeam ? "teams" : "agents";
    if (entry.surface === "window") Windows?.Close("create-entry");
    if (entry.surface === "dialog") Dialog.Close();
    notify();
    if (savedId) void withBusy(savedId, () => openBeside(isTeam ? "teamSession" : "ensureSession", savedId));
  }

  function suspendCreateEntry(surface: "window" | "dialog") {
    if (createEntry?.surface !== surface) return;
    closeEmojiPicker();
    createEntry.surface = null;
    notify();
  }

  let pickerOpen = false;

  /** Without a chat we can open an existing one, or open the editor on its own. */
  async function openWithoutChat() {
    if (createEntry) {
      showCreateEntry();
      return;
    }
    if (!state.loaded) {
      toast("Agents", state.loadError ?? t("Loading agents …"), state.loadError ? "error" : "default");
      return;
    }
    if (state.busyId || pickerOpen) return;
    if (state.agents.length === 0) {
      const first = firstTemplate();
      const confirmed = await Dialog.ConfirmAsync({
        title: t("Create your first agent?"),
        body: [t("“{{name}}” answers questions with sources from the web and cannot change your files. Its chat opens right away, with all agents next to it.", { name: first.name }), noModel()].filter(Boolean).join("\n\n"),
        confirmLabel: t("Create and open chat"),
      });
      if (!confirmed) return;
      // Another window may have created one in the meantime, or an earlier answer got lost.
      await refresh(false);
      if (!state.loaded || state.agents.length > 0) return openWithoutChat();
      await withBusy("first-agent", async () => {
        const saved = await rpcCall<AgentView>("save", { input: { ...clone(first.agent), directory: baseDirectory() || null }, routines: [] });
        // Known before its chat opens: if that fails, the next click must not create a second one.
        await refresh(false);
        await openBeside("ensureSession", saved.id);
      });
      return;
    }
    const directory = state.meta.defaultDirectory || "";
    pickerOpen = true;
    try {
      const createGroup = t("Create new");
      const agentsGroup = t("Agents");
      const teamsGroup = t("Teams");
      const picked = await Dialog.SelectAsync({
        title: t("Open or create a chat"),
        placeholder: t("Choose an agent or team …"),
        options: [
          { value: "create-agent", label: t("➕ Create a new bot"), group: createGroup },
          { value: "create-team", label: t("➕ Create a new team"), group: createGroup },
          ...state.agents.map((item) => ({ value: `ensureSession:${item.id}`, label: `${item.emoji} ${item.name}`, group: agentsGroup })),
          ...state.teams.map((item) => ({ value: `teamSession:${item.id}`, label: `${item.emoji} ${item.name}`, group: teamsGroup })),
        ],
      });
      if (!picked) return;
      if (picked === "create-agent" || picked === "create-team") {
        startCreateEntry(picked, directory);
        return;
      }
      const separator = picked.indexOf(":");
      if (separator <= 0) return;
      const method = picked.slice(0, separator);
      const id = picked.slice(separator + 1);
      if (id && (method === "ensureSession" || method === "teamSession")) await withBusy(id, () => openBeside(method, id));
    } catch (err) {
      setError(err);
    } finally {
      pickerOpen = false;
    }
  }

  async function openBeside(method: "ensureSession" | "teamSession", id: string) {
    const { sessionID } = await rpcCall<{ sessionID: string }>(method, { id });
    openTab(sessionID);
    clearMark(method === "teamSession" ? `team:${id}` : id);
    await refresh(false);
    Layout.OpenPanel("agents", { sessionId: sessionID });
  }

  async function newChat(agent: AgentView) {
    await withBusy(agent.id, async () => {
      const res = await rpcCall<{ sessionID: string; directory: string }>("newChat", { id: agent.id });
      openTab(res.sessionID);
      clearMark(agent.id);
      await refresh(false);
      toast(t("New chat"), t("{{name}} – the old history is kept.", { name: agent.name }), "success");
    });
  }

  async function openOldChats(agent: AgentView) {
    try {
      const res = await rpcCall<{ chats?: Array<{ id: string; title: string; created: number | null }> }>("listChats", { id: agent.id });
      const chats = res?.chats ?? [];
      if (chats.length === 0) {
        toast(agent.name, t("There are no earlier chats left."));
        return;
      }
      const picked = await Dialog.SelectAsync({
        title: t("Earlier chats – {{name}}", { name: agent.name }),
        placeholder: t("Choose a chat …"),
        options: chats.map((chat, index) => ({
          value: chat.id,
          label: chat.title || `${agent.name} – Chat ${index + 1}`,
          description: chat.created ? t("Created: {{date}}", { date: formatDateTime(new Date(chat.created).toISOString()) ?? "" }) : `Chat ${index + 1}`,
        })),
      });
      if (!picked) return;
      openTab(picked);
    } catch (err) {
      setError(err);
    }
  }

  async function runNow(agent: AgentView) {
    await withBusy(agent.id, async () => {
      const res = await rpcCall<{ sessionID: string; directory: string }>("run", { id: agent.id });
      openTab(res.sessionID);
      clearMark(agent.id);
      await refresh(false);
      toast(`${agent.emoji} ${agent.name}`, t("Task started."));
    });
  }

  async function duplicateAgent(agent: AgentView) {
    await withBusy(agent.id, async () => {
      const copy = await rpcCall<AgentView>("duplicate", { id: agent.id, name: t("{{name}} (copy)", { name: agent.name }) });
      await refresh(false);
      toastSaved(t("Agent duplicated"), copy);
    });
  }

  async function saveRawFile(file: string) {
    if (state.busyId) return;
    // Not withBusy: its error message belongs to the list, which is not shown here.
    state.busyId = `raw:${file}`;
    notify();
    try {
      const res = await rpcCall<{ filename: string; bytes: number[] }>("rawFile", { file });
      const ok = await Workspace.SaveFileAsAsync(res.filename, Uint8Array.from(res.bytes));
      if (ok) toast(t("File saved"), res.filename, "success");
      else toast(t("The file was not saved"), res.filename);
    } catch (err) {
      toast(t("The file could not be saved"), errorMessage(err), "error");
    } finally {
      state.busyId = null;
      notify();
    }
  }

  function loadErrorView(): UiNode {
    return ui.col({ w: "full", grow: 1, justify: "center", gap: 10, px: 16 }, [
      errorBanner(state.loadError),
      ui.button({ text: t("Reload"), icon: "refresh", size: "small", variant: "neutral", onPress: () => void refresh(true) }),
      ...(state.rawFiles.length
        ? [
            para(t("The files stay as they are. Save a copy before you repair them. After the repair, restart OpenCode completely.")),
            ...state.rawFiles.map((file) =>
              ui.button({
                key: `raw-${file}`,
                text: t("Save {{file}} …", { file }),
                icon: "download",
                size: "small",
                variant: "neutral",
                disabled: state.busyId === `raw:${file}`,
                onPress: () => void saveRawFile(file),
              }),
            ),
          ]
        : []),
    ]);
  }

  async function exportAgent(agent: AgentView) {
    await withBusy(agent.id, async () => {
      const res = await rpcCall<{ filename: string; data: string }>("exportAgent", { id: agent.id });
      const ok = await Workspace.SaveFileAsAsync(res.filename, res.data);
      if (ok) toast(t("Agent exported"), res.filename, "success");
    });
  }

  async function removeAgent(agent: AgentView, onDeleted?: () => void) {
    await withBusy(agent.id, async () => {
      const affected = state.teams.filter((team) => team.memberIDs.includes(agent.id));
      const dissolved = affected.filter((team) => team.memberIDs.filter((id) => id !== agent.id).length === 0);
      const survivingLeadTeams = affected.filter((team) => team.leadID === agent.id && !dissolved.some((item) => item.id === team.id));
      let description = t("The agent will be removed, including its chat history, memory and routines.");
      if (affected.length > 0) {
        description += " " + t("Affected teams: {{names}}.", { names: affected.map((team) => team.name).join(", ") });
        if (survivingLeadTeams.length > 0) {
          description += " " + t("In {{names}} another member takes over as lead; the team chat and board are kept where possible.", { names: survivingLeadTeams.map((team) => team.name).join(", ") });
        }
        if (dissolved.length > 0) {
          description += " " + t("Teams without other members are deleted with their chat and board: {{names}}.", { names: dissolved.map((team) => team.name).join(", ") });
        }
      }
      description += " " + t("This cannot be undone.");
      const confirmed = await Dialog.ConfirmAsync({
        title: t("Delete “{{name}}”?", { name: agent.name }),
        body: description,
        confirmLabel: t("Delete"),
        destructive: true,
      });
      if (!confirmed) return;
      const index = state.agents.findIndex((item) => item.id === agent.id);
      await rpcCall("remove", { id: agent.id });
      clearMark(agent.id);
      await refresh(false);
      onDeleted?.();
      continueNear(state.agents, index);
      toast(t("Agent deleted"), agent.name, "success");
    });
  }

  /** Pauses, resumes or starts the automation of a routine, which only the interface can do. */
  async function controlRoutine(agent: AgentView | TeamView, routine: RoutineEntry, action: "pause" | "resume" | "run") {
    const automationID = routine.automationId;
    if (!automationID) return;
    await withBusy(busyKey(agent), async () => {
      // This request goes past the plugin server. It is asked first: it refuses while the bots are blocked, and asks
      // OpenCode whether the automation still belongs to this routine.
      try {
        await rpcCall("confirmRoutine", { ...targetOf(agent), routineId: routine.id, automationId: automationID, status: routine.status });
      } catch (err) {
        await refresh(false);
        // The blocked view already shows the reason.
        if (state.blocked) return;
        throw err;
      }
      if (state.blocked) return;
      const res = await Server.RequestAsync(
        "POST",
        `/api/experimental/automation/${encodeURIComponent(automationID)}/${action}`,
        {},
        { server: "local" },
      );
      if (!res.ok) {
        const body = res.json as any;
        const failed = { pause: t("The automation could not be paused."), resume: t("The automation could not be resumed."), run: t("The routine could not be started.") };
        const message = body?.message || body?.error || res.error || res.text || failed[action];
        throw new Error(typeof message === "string" ? message : JSON.stringify(message));
      }
      if (action === "run") toast(t("Routine started"), routineTitle(routine), "success");
      await refresh(false);
    });
  }

  /** Starts a routine that waits for changed files. The plugin server does that itself. */
  async function startFileRoutine(agent: AgentView | TeamView, routine: RoutineEntry) {
    await withBusy(busyKey(agent), async () => {
      try {
        await rpcCall("startRoutine", { ...targetOf(agent), routineId: routine.id, base: routineInput(routine) });
        toast(t("Routine started"), routineTitle(routine), "success");
      } finally {
        await refresh(false);
      }
    });
  }

  /** Switches a routine on or off, or sets it up once more after an error. */
  async function setUpRoutine(agent: AgentView | TeamView, routine: RoutineEntry, enabled = true) {
    await withBusy(busyKey(agent), async () => {
      const base = routineInput(routine);
      try {
        await storeRoutine(targetOf(agent), routine.id, { ...base, enabled }, base);
      } finally {
        await refresh(false);
      }
    });
  }

  async function openTransferMenu() {
    const picked = await Menu.OpenAsync({
      anchorKey: "transfer",
      label: t("Import and export"),
      items: [
        { id: "import", title: t("Import agent or backup …"), icon: "cloud-upload" },
        ...(state.agents.length > 0 ? [{ id: "export", title: t("Save everything as a backup …"), icon: "download" } as MenuEntry] : []),
      ],
    });
    if (picked === "import") await importFile();
    else if (picked === "export") {
      await withBusy("transfer", async () => {
        const { filename, data } = await rpcCall<{ filename: string; data: string }>("exportAll", {}, 300);
        if (await Workspace.SaveFileAsAsync(filename, data)) toast(t("Backup saved"), filename, "success");
      });
    }
  }

  async function importBackup(path: string, { agents, teams, known, doubled }: BackupPreview) {
    if (agents.length + teams.length === 0) return toast(t("Nothing to import"), t("Everything in this backup is already here."));
    const isConfirmed = await Dialog.ConfirmAsync({
      title: t("Import this backup?"),
      body: [
        agents.length > 0 ? t("New agents: {{names}}.", { names: agents.join(", ") }) : "",
        teams.length > 0 ? t("New teams: {{names}}.", { names: teams.join(", ") }) : "",
        known.length > 0 ? t("Already here and left as they are: {{names}}.", { names: known.join(", ") }) : "",
        doubled.length > 0 ? t("These names will then exist twice: {{names}}.", { names: doubled.join(", ") }) : "",
        t("Routines start switched off."),
      ].filter(Boolean).join("\n\n"),
      confirmLabel: t("Import"),
    });
    if (!isConfirmed) return;
    await withBusy("transfer", async () => {
      let result: RestoreResult;
      try {
        result = await rpcCall<RestoreResult>("importAll", { path }, 300);
      } finally {
        // Also after an interruption: some of it may be here already.
        await refresh(false);
      }
      const done = t("Agents: {{agents}}, teams: {{teams}}", { agents: result.agents, teams: result.teams });
      if (result.problems.length > 0) throw new Error([t("The backup was imported with problems."), done, ...result.problems].join("\n"));
      toast(t("Backup imported"), done, "success");
    });
  }

  async function importFile() {
    state.error = null;
    try {
      const picked = await Workspace.PickFileAsync({ title: t("Import agent or backup …"), extensions: ["json"] });
      if (!picked || picked.length === 0) return;
      const preview = await rpcCall<BackupPreview>("previewImport", { path: picked[0] });
      if (preview.isBackup) return await importBackup(picked[0]!, preview);
      const created = await rpcCall<AgentView>("importFile", { path: picked[0] });
      await refresh(false);
      toastSaved(t("Agent imported"), created);
    } catch (err) {
      setError(err);
    }
  }

  async function loadTeamChat(teamId: string, showError = false) {
    state.teamChatLoading = teamId;
    try {
      const chat = await rpcCall<TeamChatState>("getTeamChat", { id: teamId });
      state.teamChats[teamId] = chat;
      if (state.teamChatLoading === teamId) state.teamChatLoading = null;
      notify();
    } catch (err) {
      if (state.teamChatLoading === teamId) state.teamChatLoading = null;
      if (showError) setError(err);
      else notify();
    }
  }

  function teamChatEditorFor(inWindow: boolean) {
    return inWindow ? teamChatWinEd : teamChatEd;
  }

  function switchTeamChatDraft(teamId: string, inWindow: boolean) {
    const ed = teamChatEditorFor(inWindow);
    const drafts = inWindow ? state.teamChatWinDrafts : state.teamChatDrafts;
    const prev = inWindow ? state.activeTeamChatWinDraftId : state.activeTeamChatDraftId;
    if (prev && prev !== teamId) {
      drafts[prev] = ed.Text();
    }
    if (prev !== teamId) {
      if (inWindow) state.activeTeamChatWinDraftId = teamId;
      else state.activeTeamChatDraftId = teamId;
      ed.SetText(drafts[teamId] ?? "");
    }
  }

  async function openTeamChat(team: TeamView) {
    invalidateBoardLoad();
    bumpEditorGeneration();
    switchTeamChatDraft(team.id, false);
    state.tab = "teams";
    state.error = null;
    state.view = { mode: "team-chat", teamId: team.id };
    clearMark(`team:${team.id}`);
    notify();
    await loadTeamChat(team.id, true);
  }

  async function openTeamChatWindow(team: TeamView) {
    switchTeamChatDraft(team.id, true);
    state.teamChatWindowId = team.id;
    clearMark(`team:${team.id}`);
    notify();
    void loadTeamChat(team.id, true);
    if (Windows) {
      Windows.Open("team-chat", { title: `${team.emoji || "👥"} ${team.name}` });
    } else {
      await openTeamChat(team);
    }
  }

  async function openTeamMemberChat(team: TeamView, member: AgentView) {
    await withBusy(`team-member:${team.id}:${member.id}`, async () => {
      const res = await rpcCall<{ sessionID: string; directory: string }>("teamMemberSession", { id: team.id, memberId: member.id });
      openTab(res.sessionID);
      await loadTeamChat(team.id);
    });
  }

  function insertMention(name: string, inWindow: boolean) {
    const ed = teamChatEditorFor(inWindow);
    const current = ed.Text();
    const sep = current.length > 0 && !/\s$/.test(current) ? " " : "";
    ed.SetText(`${current}${sep}@${name} `);
    (ed as any).Focus?.();
    notify();
  }

  async function sendTeamChat(team: TeamView, inWindow: boolean) {
    if (state.teamChatSending) return;
    const ed = teamChatEditorFor(inWindow);
    const drafts = inWindow ? state.teamChatWinDrafts : state.teamChatDrafts;
    const raw = ed.Text();
    const text = raw.trim();
    if (!text) return;
    // K223: consume the draft immediately so switching teams while sending never saves or resends it.
    ed.SetText("");
    delete drafts[team.id];
    state.teamChatSending = true;
    state.error = null;
    notify();
    try {
      const chat = await rpcCall<TeamChatState>("postTeamChat", { id: team.id, text });
      state.teamChats[team.id] = chat;
      clearMark(`team:${team.id}`);
      // H217: return keyboard focus to this chat's field unless the user is typing elsewhere.
      if (!Composer.Focused() && !editors.some((editor) => editor !== ed && editor.Focused())) {
        (ed as any).Focus?.();
      }
    } catch (err) {
      // Restore the unsent text if the field/draft for this team is still empty.
      const activeId = inWindow ? state.activeTeamChatWinDraftId : state.activeTeamChatDraftId;
      if (activeId === team.id) {
        if (!ed.Text().trim()) ed.SetText(raw);
      } else if (!drafts[team.id]?.trim()) {
        drafts[team.id] = raw;
      }
      setError(err);
    } finally {
      state.teamChatSending = false;
      notify();
    }
  }

  async function runTeamNow(team: TeamView) {
    await withBusy(`team:${team.id}`, async () => {
      const prompt = team.goal?.trim() || t("Work as team “{{name}}” on your shared goal and deliver one combined result.", { name: team.name });
      const chat = await rpcCall<TeamChatState>("postTeamChat", { id: team.id, text: prompt });
      state.teamChats[team.id] = chat;
      state.tab = "teams";
      state.view = { mode: "team-chat", teamId: team.id };
      clearMark(`team:${team.id}`);
      await refresh(false);
      toast(t("{{emoji}} Team “{{name}}”", { emoji: team.emoji, name: team.name }), t("Team run started."));
    });
  }

  async function stopTeamNow(team: TeamView) {
    try {
      await rpcCall("stopTeam", { id: team.id });
      toast(t("{{emoji}} Team “{{name}}”", { emoji: team.emoji, name: team.name }), t("Team run stopped."));
      await refresh(false);
      if (state.teamChats[team.id]) await loadTeamChat(team.id);
    } catch (err) {
      setError(err);
    }
  }

  async function removeTeam(team: TeamView, onDeleted?: () => void) {
    await withBusy(`team:${team.id}`, async () => {
      const confirmed = await Dialog.ConfirmAsync({
        title: t("Delete team “{{name}}”?", { name: team.name }),
        body: t("The team, its board, its chat and its routines will be deleted. The member agents are kept. This cannot be undone."),
        confirmLabel: t("Delete"),
        destructive: true,
      });
      if (!confirmed) return;
      const index = state.teams.findIndex((item) => item.id === team.id);
      await rpcCall("removeTeam", { id: team.id });
      clearMark(`team:${team.id}`);
      await refresh(false);
      onDeleted?.();
      continueNear(state.teams, index);
      toast(t("Team deleted"), team.name, "success");
    });
  }

  // ---------- context menus ----------

  async function openAgentMenu(agent: AgentView, anchorKey: string) {
    const items: MenuEntry[] = [
      { id: "open", title: t("Open chat"), icon: "comment" },
      { id: "new-chat", title: t("New chat"), icon: "new-session" },
    ];
    if ((agent.previousSessions?.length ?? 0) > 0) {
      items.push({ id: "old-chats", title: t("Earlier chats ({{total}})", { total: agent.previousSessions.length }), icon: "clock" });
    }
    items.push(
      { id: "details", title: "Details", icon: "info" },
      { id: "run", title: t("Run now"), icon: "bolt" },
    );
    const only = agent.routines.length === 1 ? agent.routines[0]! : null;
    if (only?.automationId && (only.status === "active" || only.status === "paused")) {
      items.push({
        id: "toggle-routine",
        title: only.status === "paused" ? t("Resume routine") : t("Pause routine"),
        icon: only.status === "paused" ? "refresh" : "stop",
      });
    }
    if (!isUnsettled(agent)) items.push({ id: "routines", title: t("Routines"), icon: "clock" });
    items.push(
      { id: "duplicate", title: t("Duplicate"), icon: "copy" },
      { id: "export", title: t("Export"), icon: "download" },
      { kind: "separator" },
      { id: "delete", title: t("Delete"), icon: "trash", danger: true },
    );
    const picked = await Menu.OpenAsync({ anchorKey, label: t("More actions for {{name}}", { name: agent.name }), items });
    if (!picked || createEntry) return;
    if (picked === "open") await openChat(agent);
    else if (picked === "new-chat") await newChat(agent);
    else if (picked === "old-chats") await openOldChats(agent);
    else if (picked === "details") editAgent(agent);
    else if (picked === "run") await runNow(agent);
    else if (picked === "toggle-routine" && only) await controlRoutine(agent, only, only.status === "paused" ? "resume" : "pause");
    else if (picked === "routines") {
      state.error = null;
      state.view = { mode: "routines", target: { agentId: agent.id } };
      notify();
    }
    else if (picked === "duplicate") await duplicateAgent(agent);
    else if (picked === "export") await exportAgent(agent);
    else if (picked === "delete") await removeAgent(agent);
  }

  async function openTeamMenu(team: TeamView, anchorKey: string) {
    const items: MenuEntry[] = [
      { id: "open", title: t("Open team chat"), icon: "comment" },
      ...(Windows ? [{ id: "window", title: t("Open in own window"), icon: "expand" as const }] : []),
      { id: "edit", title: t("Edit & team board"), icon: "pencil-line" },
      { id: "run", title: t("Run now"), icon: "bolt" },
      { id: "stop", title: t("Stop team"), icon: "stop" },
      { id: "routines", title: t("Routines"), icon: "clock" },
      { kind: "separator" },
      { id: "delete", title: t("Delete team"), icon: "trash", danger: true },
    ];
    const picked = await Menu.OpenAsync({ anchorKey, label: t("More actions for team {{name}}", { name: team.name }), items });
    if (!picked || createEntry) return;
    if (picked === "open") await openTeamChat(team);
    else if (picked === "window") await openTeamChatWindow(team);
    else if (picked === "edit") await editTeam(team);
    else if (picked === "run") await runTeamNow(team);
    else if (picked === "stop") await stopTeamNow(team);
    else if (picked === "routines") {
      state.error = null;
      state.view = { mode: "routines", target: { teamId: team.id } };
      notify();
    }
    else if (picked === "delete") await removeTeam(team);
  }

  // ---------- notifications & events ----------

  function teamForSession(sessionID: string): TeamView | undefined {
    return state.teams.find((team) => team.sessionID === sessionID);
  }

  function delegationTeamForSession(sessionID: string): TeamView | undefined {
    return state.teams.find((team) => (team.delegationSessions ?? []).some((item) => item.sessionID === sessionID));
  }

  function activeTeamForMember(agentID: string): TeamView | undefined {
    return state.teams.find((team) => {
      if (!team.memberIDs.includes(agentID) || !team.sessionID) return false;
      const session = Sessions.Get(team.sessionID, "local");
      return session?.busy === true || session?.status === "busy";
    });
  }

  function eventKey(event: ServerEvent): string {
    const data = event.data as any;
    return String(data?.id ?? (event as any)?.id ?? data?.sessionID ?? "");
  }

  Server.OnEvent("session.execution.succeeded", { server: "local" }).Connect((event) => {
    const data = event.data as any;
    const sessionID = String(data?.sessionID ?? "");
    if (!sessionID) return;
    const team = teamForSession(sessionID);
    if (team) {
      markAgent(`team:${team.id}`, "done");
      Notifications.Notify({
        title: t("{{emoji}} Team “{{name}}” is done", { emoji: team.emoji, name: team.name }),
        body: t("The team has finished its run."),
        sessionId: sessionID,
        server: event.serverId,
        id: `as-team-done-${eventKey(event)}`,
      });
      notify();
      void refresh(false);
      return;
    }
    const agent = state.agents.find((item) => item.sessionID === sessionID);
    if (!agent) {
      if (delegationTeamForSession(sessionID)) void refresh(false);
      return;
    }
    if (activeTeamForMember(agent.id)) return;
    markAgent(agent.id, "done");
    Notifications.Notify({
      title: t("{{emoji}} {{name}} is done", { emoji: agent.emoji, name: agent.name }),
      body: t("The agent has finished its run."),
      sessionId: sessionID,
      server: event.serverId,
      id: `as-done-${eventKey(event)}`,
    });
    notify();
    void refresh(false);
  });

  Server.OnEvent("session.execution.failed", { server: "local" }).Connect((event) => {
    const data = event.data as any;
    const sessionID = String(data?.sessionID ?? "");
    if (!sessionID) return;
    // The notice follows when the run appears in the history.
    const team = teamForSession(sessionID);
    if (team) {
      markAgent(`team:${team.id}`, "error");
      notify();
      void refresh(false);
      return;
    }
    const agent = state.agents.find((item) => item.sessionID === sessionID);
    if (!agent) {
      if (delegationTeamForSession(sessionID)) void refresh(false);
      return;
    }
    markAgent(agent.id, "error");
    notify();
    void refresh(false);
  });

  // All starts and ends; the server records the run from the same event, so it is asked once more a little later.
  Server.OnEvent("session.execution.", { server: "local" }).Connect(() => {
    loadControl();
    void (async () => {
      await task.wait(2);
      loadControl();
    })();
  });

  // The server tells when it knows more about the runs or when a team chat changes.
  let reloading = false;
  Server.OnEvent("rpc.agent-sidebar.changed", { server: "local" }).Connect((event) => {
    const data = event.data as any;
    if (data?.source === "team-chat" && typeof data.teamId === "string") {
      const openId = state.view.mode === "team-chat" ? state.view.teamId : null;
      if (openId === data.teamId || state.teamChatWindowId === data.teamId) {
        void loadTeamChat(data.teamId);
      }
      return;
    }
    if (data?.source !== "runs" || reloading) return;
    // Every open folder reports the same change.
    reloading = true;
    void (async () => {
      await task.wait(0.2);
      reloading = false;
      await loadRuns();
    })();
  });

  for (const prefix of ["permission.", "form."]) {
    Server.OnEvent(prefix, { server: "local" }).Connect((event) => {
      const data = event.data as any;
      const request = event.type === "permission.asked" ? data : event.type === "form.created" ? data?.form : null;
      if (request?.id && request.sessionID) notices.asked(String(request.sessionID), String(request.id));
      void loadRequests();
      void (async () => {
        await task.wait(2);
        await loadRequests();
      })();
    });
  }

  let isAskingAgain = false;
  for (const prefix of ["mcp.status.", "integration.", "credential."]) {
    Server.OnEvent(prefix, { server: "local" }).Connect(() => {
      // Several servers often report at once.
      if (isAskingAgain) return;
      isAskingAgain = true;
      void (async () => {
        await task.wait(0.3);
        isAskingAgain = false;
        reloadIntegrations();
      })();
    });
  }

  // The panel and creation form share one set of fields; the separate team chat owns its own.
  // A focus gain can arrive without a blur on the old field. Ignore stale signals.
  for (const editor of panelEditors) {
    editor.FocusChanged.Connect((gainedFocus) => {
      if (!gainedFocus || !editor.Focused()) return;
      for (const previous of panelEditors) {
        if (previous !== editor && previous.Focused()) previous.Blur();
      }
    });
  }
  agentEmojiEd.Changed.Connect(() => notify());
  teamEmojiEd.Changed.Connect(() => notify());
  // Background activity in other sessions only affects status badges in the list view; redrawing an open editor can drop field focus.
  Sessions.Changed.Connect(() => {
    if (state.view.mode === "list") notify();
  });
  Sessions.RoutedChanged.Connect(() => {
    notify();
    markFailuresSeen();
  });
  ctx.FocusChanged.Connect((inFront) => {
    focused = inFront;
    markFailuresSeen();
  });
  Server.Connected.Connect((connected) => {
    if (connected) {
      void refresh(false);
      loadControl();
      reloadIntegrations();
    }
    notify();
  });

  // ---------- dialog ----------

  function skillFields() {
    return [
      labeled("Name", ui.field({ key: "field-skill-name", label: "Name", editor: skillNameEd, placeholder: t("e.g. Source check"), w: "full" })),
      labeled("ID (optional)", ui.field({ key: "field-skill-id", label: "ID (optional)", editor: skillIdEd, placeholder: t("e.g. source-check"), w: "full" })),
      labeled(t("Description"), ui.field({ key: "field-skill-desc", label: t("Description"), editor: skillDescEd, placeholder: t("When should the agent use this skill?"), w: "full" })),
      labeled(t("Content"), ui.field({ key: "field-skill-content", label: t("Content"), editor: skillContentEd, placeholder: t("Instructions, checklist or rules …"), multiline: true, w: "full" })),
    ];
  }

  function skillActions() {
    return [
      ui.button({ text: t("Cancel"), variant: "neutral", onPress: closeSkillDialog }),
      ui.button({ text: t("Apply"), variant: "contrast", onPress: saveSkillDialog }),
    ];
  }

  // ---------- rendering helpers ----------

  function safeText(value: string | undefined | null, fallback = ""): string {
    return typeof value === "string" && value.trim() ? value : fallback;
  }

  function emojiPreview(emoji: string, size: number): UiNode {
    return ui.text(emoji || "🤖", { size, w: "full", minW: 0, textAlign: "center", noWrap: true, truncate: true });
  }

  function toggleEmojiPicker() {
    if (state.saving) return;
    if (emojiPicker) closeEmojiPicker();
    else {
      emojiSearchEd.SetText("");
      emojiPicker = { category: null };
    }
    notify();
  }

  function closeEmojiPicker() {
    if (!emojiPicker) return;
    emojiPicker = null;
    if (emojiSearchEd.Focused()) emojiSearchEd.Blur();
  }

  function renderEmojiPicker(kind: "agent" | "team"): UiNode | null {
    const picker = emojiPicker;
    if (!picker) return null;
    const editor = kind === "agent" ? agentEmojiEd : teamEmojiEd;
    const query = emojiSearchEd.Text().trim();
    const groups = emojiGroups(localeId(), query);
    const category = groups.find((group) => group.id === picker.category) ?? groups[0];
    const visibleGroups = query ? groups : category ? [category] : [];
    return card({ key: "emoji-picker", name: t("Choose emoji") }, [
      labeled(t("Search emoji"), ui.field({
        key: "field-emoji-search", label: t("Search emoji"), placeholder: t("Search emoji"), editor: emojiSearchEd, w: "full",
      })),
      !query && category ? labeled(t("Emoji category"), ui.select({
        key: "emoji-category",
        label: t("Emoji category"),
        value: category.id,
        options: groups.map((group) => ({ value: group.id, label: group.label })),
        onChange: (event: UiEvent) => {
          if (emojiPicker !== picker) return;
          picker.category = event.value ?? null;
          notify();
        },
      })) : null,
      visibleGroups.length === 0 ? notice("info", [hint(t("No matching emoji."))], "status") : null,
      ...visibleGroups.map((group) => ui.col({ key: `emoji-group-${group.id}`, w: "full", gap: 6 }, [
        query ? heading(group.label) : null,
        ui.row({ w: "full", gap: 6, wrap: true }, group.items.map(({ emoji, name }) => ui.frame({
          key: `emoji-choice-${emoji}`,
          w: 44,
          h: 44,
          shrink: false,
          center: true,
          clip: true,
          radius: 10,
          fill: editor.Text() === emoji ? "accent-subtle" : "surface-1",
          hover: "surface-hover",
          border: "border-weak",
          borderWidth: 1,
          role: "button",
          label: name,
          help: name,
          focusReturn: "open-emoji-picker",
          onPress: () => {
            if (emojiPicker !== picker || state.saving) return;
            closeEmojiPicker();
            editor.SetText(emoji);
            if (kind === "agent") updateDraft({ avatar: null });
            else notify();
          },
        }, [emojiPreview(emoji, 22)]))),
      ])),
    ]);
  }

  function emojiControls(kind: "agent" | "team"): UiNode {
    const editor = kind === "agent" ? agentEmojiEd : teamEmojiEd;
    return ui.col({ w: "full", gap: 6 }, [
      ui.row({ w: "full", gap: 8, wrap: true, align: "end" }, [
        labeled("Emoji", ui.field({ key: `field-${kind}-emoji`, label: "Emoji", editor, placeholder: kind === "agent" ? "🤖" : "👥", w: 110 }), undefined, {}),
        ui.button({ key: "open-emoji-picker", text: emojiPicker ? t("Close emoji picker") : t("Choose emoji"), variant: "neutral", disabled: state.saving, onPress: toggleEmojiPicker }),
      ]),
      renderEmojiPicker(kind),
    ]);
  }

  function avatarNode(emoji: string, color: string, avatarId: string | null | undefined, size: number, chooseEmoji = false): UiNode {
    const action = chooseEmoji ? { key: "emoji-preview", role: "button" as const, label: emojiPicker ? t("Close emoji picker") : t("Choose emoji"), help: t("Choose emoji"), hover: "surface-hover" as const, onPress: toggleEmojiPicker } : {};
    const def = avatarDef(avatarId);
    if (def) {
      return ui.frame(
        {
          w: size,
          h: size,
          center: true,
          radius: Math.round(size * 0.24),
          fill: hexColor(def.accent, "18"),
          border: hexColor(def.accent, "55"),
          borderWidth: 1,
          shrink: false,
          ...action,
        },
        [ui.icon(`avatar-${def.id}`, { size: Math.round(size * 0.92) })],
      );
    }
    return ui.frame(
      {
        w: size,
        h: size,
        center: true,
        clip: true,
        radius: Math.round(size * 0.24),
        fill: hexColor(color, "24"),
        border: hexColor(color, "55"),
        borderWidth: 1,
        shrink: false,
        ...action,
      },
      [emojiPreview(emoji, Math.round(size * 0.5))],
    );
  }

  function statusBadge(status: { kind: string; label: string }): UiNode {
    const variant =
      status.kind === "done"
        ? "success"
        : status.kind === "error"
          ? "danger"
          : status.kind === "needs"
            ? "warning"
            : status.kind === "working"
              ? "accent"
              : "neutral";
    return ui.badge({ text: status.label, variant });
  }

  const infoNote = (text: string) => notice("info", [hint(text)]);

  // Validation errors are message keys; other errors have no translation and are shown as they are.
  function errorBanner(message: string | null = state.error): UiNode | null {
    if (!message) return null;
    return notice("danger", [ui.text(t(message), { size: 12, color: "status-danger-strong", wrap: true })], "alert");
  }

  function boardErrorBanner(): UiNode | null {
    if (!state.boardError || state.boardError === state.error) return null;
    return errorBanner(state.boardError);
  }

  /** Where the keyboard continues after leaving a view: the card it was opened from. OpenCode only follows it from a button whose key the next view does not have, and not from one that is disabled or loading, such as Save. */
  function openedCard(): string | undefined {
    const { view } = state;
    if (view.mode === "templates") return "new-entry";
    const id =
      view.mode === "routines"
        ? "teamId" in view.target
          ? view.target.teamId
          : view.target.agentId
        : view.mode === "team-chat"
          ? view.teamId
          : view.mode === "edit"
            ? state.editingId
            : view.mode === "team-edit"
              ? state.editingTeamId
              : null;
    const target = view.mode === "routine" ? state.routineDraft?.id : id;
    if (target) return cardKey(target);
    if (view.mode === "routine" && state.routineDraft && state.routineDraft.index >= 0) return newRoutineKey(state.routineDraft.index);
    return view.mode === "routine" ? "add-routine" : view.mode === "edit" || view.mode === "team-edit" ? "new-entry" : undefined;
  }

  const cardKey = (id: string) => `edit-${id}`;
  /** Routines of an agent that is not saved yet have no id. */
  const newRoutineKey = (index: number) => cardKey(`new-${index}`);

  /** Save and Delete lose the keyboard, because OpenCode takes it from a button that is disabled. Whoever is writing in the meantime, in the chat or in a field, stays there. */
  function continueAt(key: string) {
    if (createEntry) return;
    // Not `RegionFocused`: once the disabled button has lost the keyboard, it says sometimes yes and sometimes no.
    const session = Sessions.Routed();
    if (session && Layout.PanelState("agents", session.id) === "visible" && !Composer.Focused() && !editors.some((editor) => editor.Focused())) Layout.Focus(key);
  }

  /** For a button that stays where it is: it can only take the keyboard once it is drawn as enabled again. */
  async function continueAfter(work: Promise<void>, key: string | (() => string)) {
    await work;
    await task.wait(0.1);
    continueAt(typeof key === "string" ? key : key());
  }

  /** After an entry is gone: the one that took its place, or else the button for a new one. */
  function continueNear(entries: { id: string }[], index: number) {
    const next = entries[Math.min(index, entries.length - 1)];
    continueAt(next ? cardKey(next.id) : "new-entry");
  }

  function header(title: string, count: number | undefined, actions: UiNode[], back?: () => void): UiNode {
    const left: UiNode[] = [];
    if (back) {
      left.push(ui.iconButton({ key: `back-${state.view.mode}`, icon: "arrow-left", label: t("Back"), focusReturn: openedCard(), variant: "ghost-muted", size: "small", onPress: back }));
    } else {
      left.push(ui.icon(state.tab === "agents" ? "brain" : state.tab === "teams" ? "bullet-list" : "status", { size: 18 }));
    }
    left.push(ui.text(title, { role: "heading", weight: "semibold", size: 15 }));
    if (count !== undefined) left.push(ui.badge({ text: String(count), variant: "subtle" }));
    left.push(ui.spacer());
    return ui.row({ w: "full", px: 12, py: 10, gap: 6, align: "center" }, [...left, ...actions]);
  }

  function colorPalette(selected: string, onPick: (color: string) => void): UiNode {
    return ui.row(
      { gap: 6, wrap: true, align: "center" },
      COLORS.map((color) =>
        ui.box({
          key: `color-${color}`,
          w: 22,
          h: 22,
          radius: 11,
          fill: ui.hex(color),
          border: selected === color ? "text-strong" : "border-base",
          borderWidth: selected === color ? 2 : 1,
          role: "button",
          // OpenCode does not pass `selected` on for buttons.
          label: selected === color ? t("{{name}}, chosen", { name: t("Color {{color}}", { color }) }) : t("Color {{color}}", { color }),
          help: color,
          hover: "surface-hover",
          onPress: () => onPick(color),
        }),
      ),
    );
  }

  function avatarChoices(emoji: string, color: string, selected: string | null | undefined, onPick: (avatar: string | null) => void): UiNode {
    const choices: UiNode[] = [
      ui.frame(
        {
          key: "avatar-emoji",
          w: 46,
          h: 46,
          center: true,
          clip: true,
          radius: 10,
          fill: selected ? "surface-1" : "accent-subtle",
          border: selected ? "border-weak" : "accent",
          borderWidth: selected ? 1 : 2,
          role: "button",
          label: selected ? t("Use emoji") : t("{{name}}, chosen", { name: t("Use emoji") }),
          help: t("Use emoji"),
          onPress: () => onPick(null),
        },
        [emojiPreview(emoji, 22)],
      ),
    ];
    for (const avatar of AVATARS) {
      const active = selected === avatar.id;
      choices.push(
        ui.frame(
          {
            key: `avatar-${avatar.id}`,
            w: 46,
            h: 46,
            center: true,
            radius: 10,
            fill: active ? "accent-subtle" : "surface-1",
            border: active ? "accent" : "border-weak",
            borderWidth: active ? 2 : 1,
            role: "button",
            label: active ? t("{{name}}, chosen", { name: t(`Avatar: ${avatar.name}`) }) : t(`Avatar: ${avatar.name}`),
            help: t(`Avatar: ${avatar.name}`),
            hover: "surface-hover",
            onPress: () => onPick(avatar.id),
          },
          [ui.icon(`avatar-${avatar.id}`, { size: 34 })],
        ),
      );
    }
    return ui.row({ gap: 6, wrap: true }, choices);
  }

  function draftModelOption(): ModelOption | undefined {
    const model = state.draft?.model;
    if (!model) return undefined;
    return state.meta.models.find((item) => item.providerID === model.providerID && item.id === model.id);
  }

  // ---------- list views ----------

  const firstTemplate = (): AgentTemplate => templateGroups(localeId()).flatMap((group) => group.templates).find((item) => item.id === "research")!;

  const noModel = () => (state.meta.models.length > 0 ? null : t("No model was found. Connect one in the settings of OpenCode, otherwise the agent cannot answer."));

  function noModelNote(): UiNode | null {
    const text = noModel();
    return text ? infoNote(text) : null;
  }

  /** The last step of the first agent; gone as soon as it has a chat or there is a second one. */
  function firstChatNote(): UiNode | null {
    const [agent] = state.agents;
    if (!agent || state.agents.length > 1 || state.teams.length > 0 || agent.sessionID || agent.repairTxId) return null;
    return notice(
      "next",
      [
        cardTitle(t("{{name}} is ready", { name: agent.name })),
        para(t("Open its chat and write what you want to know or what it should do. Later you get there with a click on its picture.")),
        noModelNote(),
        buttons([ui.button({ key: "first-chat", text: t("Open chat"), icon: "comment", variant: "contrast", size: "small", disabled: !!state.busyId, onPress: () => void openChat(agent) })]),
      ],
      "status",
    );
  }

  function renderAgentsList(): UiNode {
    if (!state.loaded) {
      if (state.loadError) {
        return loadErrorView();
      }
      return loading(t("Loading agents …"));
    }
    if (state.agents.length === 0) {
      const first = firstTemplate();
      return emptyState("🧩", t("Your first agent in three steps"), [
        errorBanner(),
        ui.col({ gap: 6 }, [
          para(t("1. Choose a template. “{{name}}” answers questions with sources from the web and cannot change your files.", { name: first.name })),
          para(t("2. Save it. You can leave everything as it is and change it later.")),
          para(t("3. Open its chat and ask it something.")),
        ]),
        noModelNote(),
        ui.button({ text: t("Start with “{{name}}”", { name: first.name }), icon: "plus", variant: "contrast", onPress: () => startFromTemplate(first) }),
        ui.button({ text: t("Choose another template"), variant: "neutral", onPress: () => startNew() }),
      ]);
    }
    const cards = state.agents.map((agent) => {
      const status = statusOf(agent);
      const routine = routineSummary(agent);
      const skillCount = (agent.customSkills?.length ?? 0) + agent.skills.length;
      const metaParts = [status.label];
      if (agent.repairTxId) metaParts.push(t("Repair needed ({{id}})", { id: agent.repairTxId }));
      if (routine) metaParts.push(routine);
      if (skillCount > 0) metaParts.push(t("{{count}} skills", { count: skillCount }));
      return card(
        { key: agent.id, name: agent.name, hover: "surface-hover" },
        [
          ui.row({ w: "full", gap: 10, align: "center" }, [
            ui.box({ role: "button", label: t("Open {{name}}", { name: agent.name }), onPress: () => void openChat(agent), shrink: false }, [
              avatarNode(agent.emoji, agent.color, agent.avatar, 52),
            ]),
            ui.col({ gap: 2, grow: 1, minW: 0 }, [
              ui.row({ gap: 6, align: "center" }, [
                cardTitle(agent.name, { truncate: true, grow: 1 }),
                statusBadge(status),
              ]),
              para(safeText(agent.description, t("No description.")), { maxLines: 2 }),
              hint(metaParts.join(" · "), { truncate: true }),
            ]),
          ]),
          buttons([
            ui.button({ key: `edit-${agent.id}`, text: "Details", icon: "info", size: "small", variant: "ghost-muted", onPress: () => editAgent(agent) }),
            ui.button({ text: t("New chat"), icon: "new-session", size: "small", variant: "ghost-muted", onPress: () => void newChat(agent) }),
            ui.iconButton({
              icon: "bolt",
              label: t("Run {{name}} now", { name: agent.name }),
              variant: "ghost-muted",
              size: "small",
              disabled: state.busyId === agent.id,
              onPress: () => void runNow(agent),
            }),
            ui.spacer(),
            ui.button({
              key: `agent-menu-${agent.id}`,
              text: t("More"),
              size: "small",
              variant: "ghost-muted",
              menuTrigger: true,
              onPress: () => void openAgentMenu(agent, `agent-menu-${agent.id}`),
            }),
          ]),
        ],
      );
    });
    return list([errorBanner(), firstChatNote(), ...cards]);
  }

  function renderTeamsList(): UiNode {
    if (!state.loaded) {
      if (state.loadError) {
        return loadErrorView();
      }
      return loading(t("Loading teams …"));
    }
    if (state.teams.length === 0) {
      return emptyState("👥", t("No teams yet"), [
        para(t("Group several agents into a team with a lead, a shared team board and messages."), { textAlign: "center" }),
        ui.button({ text: t("New team"), icon: "plus", variant: "contrast", onPress: () => startNewTeam() }),
      ]);
    }
    const rows = state.teams.map((team) => {
      const status = teamStatusOf(team);
      const routine = routineSummary(team);
      const lead = state.agents.find((item) => item.id === team.leadID);
      const members = team.memberIDs
        .map((id) => state.agents.find((item) => item.id === id))
        .filter((item): item is AgentView => !!item);
      return card(
        { key: team.id, name: team.name, hover: "surface-hover" },
        [
          ui.row({ w: "full", gap: 10, align: "start" }, [
            ui.box({ role: "button", label: t("Open team {{name}}", { name: team.name }), onPress: () => void openTeamChat(team), shrink: false }, [
              avatarNode(team.emoji || "👥", team.color, null, 52),
            ]),
            ui.col({ gap: 4, grow: 1, minW: 0 }, [
              ui.row({ gap: 6, align: "center" }, [cardTitle(team.name, { truncate: true, grow: 1 }), statusBadge(status)]),
              ...(team.description || team.goal
                ? [para(team.description || team.goal, { maxLines: 2 })]
                : []),
              ui.row({ gap: 4, wrap: true }, [
                ...(!team.noLead && lead ? [ui.badge({ text: `👑 Lead: ${lead.name}`, variant: "accent" })] : []),
                ...(team.chatMode === "mentions" ? [ui.badge({ text: t("Mentions only"), variant: "subtle" })] : []),
                ui.badge({ text: t("{{count}} members", { count: members.length }), variant: "neutral" }),
              ]),
              ...(routine ? [hint(routine, { truncate: true })] : []),
              ui.row({ gap: 8, wrap: true }, members.map((member) => ui.row({ key: member.id, gap: 4, align: "center" }, [avatarNode(member.emoji, member.color, member.avatar, 18), hint(member.name)]))),
            ]),
          ]),
          ui.row({ w: "full", gap: 6, align: "center" }, [
            ui.button({
              key: `chat-${team.id}`,
              text: t("Team chat"),
              icon: "comment",
              size: "small",
              variant: "ghost-muted",
              onPress: () => void openTeamChat(team),
            }),
            ui.iconButton({
              icon: "bolt",
              label: t("Run team {{name}} now", { name: team.name }),
              variant: "ghost-muted",
              size: "small",
              disabled: state.busyId === `team:${team.id}`,
              onPress: () => void runTeamNow(team),
            }),
            ui.iconButton({ icon: "pencil-line", key: `edit-${team.id}`, label: t("Edit team {{name}}", { name: team.name }), variant: "ghost-muted", size: "small", onPress: () => void editTeam(team) }),
            ui.spacer(),
            ui.button({
              key: `team-menu-${team.id}`,
              text: t("More"),
              size: "small",
              variant: "ghost-muted",
              menuTrigger: true,
              onPress: () => void openTeamMenu(team, `team-menu-${team.id}`),
            }),
          ]),
        ],
      );
    });
    return list([errorBanner(), ...rows]);
  }

  function outdatedNote(): UiNode | null {
    if (!state.outdated || !state.loaded || state.error) return null;
    return para(t("OpenCode does not answer right now. You see the last known state; it is updated automatically."), { role: "status", wrap: true });
  }

  function renderRepairs(): UiNode | null {
    if (state.repairs.length === 0) return null;
    return notice("warning", [
      cardTitle(t("Open repair cases")),
      ...state.repairs.map((repair) => strongHint(`• ${repair.label}`, { key: `repair-${repair.kind}-${repair.id}`, wrap: true })),
    ]);
  }

  function runDetail(label: string, value: string): UiNode {
    return ui.row({ w: "full", gap: 8 }, [
      hint(label, { w: 110, shrink: false }),
      hint(value, { wrap: true, grow: 1 }),
    ]);
  }

  function renderRunDetails(run: RunInfo): UiNode {
    const running = run.outcome === "running";
    const usage = run.usage;
    const unreachable = running && state.unreachable.includes(run.sessionID);
    // The chat of a subtask is deleted when the subtask is over.
    const hasChat = run.kind !== "member" || running;
    return ui.col({ w: "full", gap: 4 }, [
      runDetail(t("Trigger"), triggerLabel(run)),
      runDetail(t("Start"), formatTime(run.started)),
      running ? null : runDetail(t("End"), run.ended === null ? t("Not observed") : formatTime(run.ended)),
      run.reason ? runDetail(t("Reason"), reasonLabel(run.reason)) : null,
      run.error ? runDetail(t("Kind of error"), run.error) : null,
      unreachable ? strongHint(t("OpenCode gives no answer for this chat. Whether the run still goes on is unknown.")) : null,
      ...(running
        ? [hint(t("Usage is shown after the run ends, if it could be determined."))]
        : [
            runDetail(t("Cost"), costLabel(run)),
            ...(usage
              ? [
                  runDetail(t("Input tokens"), formatNumber(usage.input)),
                  runDetail(t("Output tokens"), formatNumber(usage.output)),
                  runDetail(t("Reasoning tokens"), formatNumber(usage.reasoning)),
                  runDetail(t("Cache tokens"), t("{{read}} read, {{write}} written", { read: formatNumber(usage.cacheRead), write: formatNumber(usage.cacheWrite) })),
                ]
              : [hint(t("The usage could not be determined for certain, for example because the connection to OpenCode was interrupted."))]),
            run.kind === "team" ? hint(t("Without the members' subtasks; they are listed as runs of their own.")) : null,
          ]),
      hasChat
        ? buttons([
            ui.button({ text: t("Open chat"), size: "small", variant: "neutral", disabled: state.busyId === `run:${run.id}`, onPress: () => void openSessionChat(`run:${run.id}`, run.sessionID) }),
          ])
        : hint(t("Subtasks run in a temporary chat that is deleted afterwards.")),
    ]);
  }

  function renderRun(run: RunInfo): UiNode {
    const team = run.teamId ? state.teams.find((item) => item.id === run.teamId) : undefined;
    const agent = run.agentId ? state.agents.find((item) => item.id === run.agentId) : undefined;
    const running = run.outcome === "running";
    const status =
      // First: with an outdated history the chat may already be waiting because of a later run.
      running && (state.runsLoadError || state.runsInterrupted)
        ? { kind: "idle", label: t("Not up to date") }
        : running && state.unreachable.includes(run.sessionID)
          ? { kind: "error", label: t("Chat not reachable") }
        : running && sessionState(run.sessionID).needsYou
          ? { kind: "needs", label: t("Needs you") }
          : outcomeStatus(run);
    const open = state.openRunId === run.id;
    const name = run.name || t("Unnamed");
    const started = formatTime(run.started);
    const duration = running ? null : runDuration(run);
    const emoji = run.kind === "team" ? team?.emoji || "👥" : agent?.emoji || "🤖";
    return card({ key: `run-${run.id}`, name }, [
      ui.box(
        {
          w: "full",
          role: "button",
          label: open ? t("Hide details of {{name}}", { name }) : t("Show details of {{name}}", { name }),
          onPress: () => {
            state.openRunId = open ? null : run.id;
            notify();
          },
        },
        [
          ui.row({ w: "full", gap: 8, align: "center" }, [
            ui.text(emoji, { size: 18 }),
            ui.col({ gap: 2, grow: 1, minW: 0 }, [
              ui.row({ gap: 6, align: "center" }, [cardTitle(name, { truncate: true, grow: 1 }), statusBadge(status)]),
              hint([triggerLabel(run), ...(run.kind === "member" && team ? [team.name] : []), started, ...(duration ? [duration] : [])].join(" · "), { truncate: true }),
              running ? null : hint(usageSummary(run), { truncate: true }),
            ]),
            ui.icon(open ? "chevron-down" : "chevron-right", { size: 14 }),
          ]),
        ],
      ),
      open ? renderRunDetails(run) : null,
    ]);
  }

  function renderRequest(request: OpenRequest): UiNode {
    const team = request.teamId ? state.teams.find((item) => item.id === request.teamId) : undefined;
    const agent = request.agentId ? state.agents.find((item) => item.id === request.agentId) : undefined;
    const emoji = request.kind === "team" ? team?.emoji || "👥" : agent?.emoji || "🤖";
    const origin = [...(request.kind === "member" && team ? [team.name] : []), ...(request.subagent ? [t("Subagent")] : [])];
    const disabled = !!state.busyId;
    // The last answer of the server is outdated; allowing waits until it can be asked again.
    const stale = !!state.requestsError;
    return card({ key: `request-${request.id}`, name: request.name || t("Unnamed"), urgent: true }, [
      ui.row({ w: "full", gap: 8, align: "center" }, [
        ui.text(emoji, { size: 18 }),
        ui.col({ gap: 2, grow: 1, minW: 0 }, [
          cardTitle([request.name || t("Unnamed"), ...origin].join(" · "), { truncate: true }),
          para(requestTitle(request)),
        ]),
      ]),
      request.directory ? hint(t("Folder: {{directory}}", { directory: request.directory })) : null,
      request.type === "permission" && request.message ? para(request.message) : null,
      ...requestDetails(request).flatMap((item) => [hint(item.label), quote(item.text || "–")]),
      request.type === "permission" && !request.reviewable
        ? strongHint(t("Not everything can be shown here. Open the chat to allow this."))
        : null,
      buttons([
        ...(request.type === "permission"
          ? [
              request.reviewable ? ui.button({ text: t("Allow once"), size: "small", variant: "contrast", disabled: disabled || stale, onPress: () => void answerRequest(request, "once") }) : null,
              request.reviewable && request.save.length > 0 ? ui.button({ text: t("Always allow …"), size: "small", variant: "neutral", disabled: disabled || stale, onPress: () => void answerRequest(request, "always") }) : null,
              ui.button({ text: t("Reject"), size: "small", variant: "danger", help: t("This usually ends the run."), disabled, onPress: () => void answerRequest(request, "reject") }),
            ]
          : []),
        ui.button({
          text: request.type === "form" ? t("Answer in chat") : t("Open chat"),
          size: "small",
          variant: request.type === "form" ? "contrast" : "ghost-muted",
          disabled,
          onPress: () => void openSessionChat(`request:${request.id}`, request.sessionID),
        }),
      ]),
    ]);
  }

  function renderRequests(): UiNode {
    const warning = state.requestsError
      ? errorBanner(t("Open approvals could not be loaded: {{error}}", { error: state.requestsError }))
      : state.requestsIncomplete
        ? errorBanner(t("Some chats could not be checked. More approvals may be waiting there."))
        : null;
    const empty = !state.requestsLoaded ? (state.requestsError ? null : t("Looking for open approvals …")) : warning ? null : t("Nothing is waiting for you.");
    return list([
      errorBanner(),
      heading(t("Needs you")),
      warning,
      ...state.requests.map(renderRequest),
      state.requests.length === 0 && empty ? para(empty) : null,
    ], { py: undefined, pt: 10 });
  }

  function renderControlCenter(): UiNode {
    return ui.col({ w: "full" }, [renderRequests(), renderProblems(), renderRuns()]);
  }

  /** Only there when something is wrong. No notice and no number on the tab: it can wait until the user looks. */
  function renderProblems(): UiNode | null {
    const directory = baseDirectory();
    if (Date.now() - (state.integrations.get(directory)?.asked ?? 0) > INTEGRATIONS_AGE) void loadIntegrations(directory);
    const { view, error } = state.integrations.get(directory)!;
    const problems = view ? integrationProblems(view) : [];
    const unknown = error ?? view?.serversError ?? view?.servicesError;
    if (problems.length === 0 && !unknown) return null;
    return list([
      heading(t("Integrations with problems")),
      unknown ? para(t("Not all integrations could be checked: {{error}}", { error: unknown })) : null,
      ...problems.map((item) => connectionCard(item.key, item.name, item.status, [], [item.error], [])),
      buttons([ui.button({ text: t("Open integrations"), size: "small", variant: "neutral", onPress: () => openIntegrations() })]),
    ], { py: undefined, pt: 10 });
  }

  function renderRuns(): UiNode {
    const failed = state.runsLoadError ? errorBanner(t("The run history could not be loaded: {{error}}", { error: state.runsLoadError })) : null;
    if (!state.runsLoaded) {
      if (failed) return list([failed]);
      return loading(t("Loading runs …"));
    }
    const running = state.runs.filter((run) => run.outcome === "running");
    const finished = state.runs.filter((run) => run.outcome !== "running");
    const stale = !!state.runsLoadError || state.runsInterrupted;
    const incomplete = stale || !!state.runsFileError;
    return list([
      // If nothing can be loaded at all, that says enough.
      failed ?? (state.runsInterrupted ? errorBanner(t("The connection to the events of OpenCode is interrupted. Runs may be missing or outdated, and limits may take effect later. It is being restored automatically.")) : null),
      state.runsFileError ? errorBanner(t("The run history file cannot be used right now: {{error}}", { error: state.runsFileError })) : null,
      heading(stale ? t("Running at the last update") : t("Running now")),
      ...(running.length ? running.map(renderRun) : [para(incomplete ? t("No running runs in the available history.") : t("Nothing is running."))]),
      heading(stale ? t("Latest runs at the last update") : t("Latest runs")),
      ...(finished.length
        ? finished.slice(0, state.runsShown).map(renderRun)
        : [para(incomplete ? t("No finished runs in the available history.") : t("No finished runs yet. Runs are recorded from now on; earlier ones are not added."))]),
      finished.length > state.runsShown
        ? buttons([ui.button({
            text: t("Show more"),
            size: "small",
            variant: "neutral",
            onPress: () => {
              state.runsShown += RUNS_PER_PAGE;
              notify();
            },
          })])
        : null,
    ]);
  }

  function connectionCard(key: string, title: string, badge: { kind: string; label: string }, lines: string[], problems: Array<string | null>, actions: UiNode[]): UiNode {
    return card({ key, name: title, gap: 4 }, [
      ui.row({ w: "full", gap: 6, align: "center" }, [cardTitle(title, { wrap: true, grow: 1 }), statusBadge(badge)]),
      ...lines.map((line) => hint(line)),
      ...problems.map((item) => (item ? problem(item) : null)),
      actions.length > 0 ? buttons(actions, { pt: 4 }) : null,
    ]);
  }

  /** One thing at a time: most of these ask OpenCode or the user something. */
  function connectButton(key: string, text: string, work: () => Promise<void>, back: string | (() => string) = key): UiNode {
    return ui.button({ key, text, size: "small", variant: "neutral", disabled: !!state.busyId, onPress: () => void continueAfter(withBusy(key, work), back) });
  }

  /** The first button of its card, or the one for connecting when nothing is left to press there. */
  const serviceKey = (id: string, directory: string) => () => {
    const item = state.integrations.get(directory)?.view?.services.find((service) => service.id === id);
    return item && (serviceStatus(item).kind === "needs" || item.accounts.some((account) => account.id)) ? `service:${id}` : "connect";
  };

  function disconnectButtons(name: string, accounts: ConnectedAccount[], directory: string, back: string | (() => string)): UiNode[] {
    return accounts.flatMap((account) =>
      account.id
        ? [connectButton(`off:${account.id}`, accounts.length > 1 ? t("Disconnect {{name}}", { name: account.label }) : t("Disconnect"), () => connector.disconnect(name, { id: account.id!, label: account.label }, directory), back)]
        : [],
    );
  }

  function serverActions(item: McpServerView, directory: string): UiNode[] {
    const { name, status, integrationId } = item;
    const set = (text: string, isOn: boolean) => connectButton(`server:${name}`, text, () => connector.switchServer(name, isOn, directory));
    return [
      ...(status === "needs_auth" && integrationId ? [connectButton(`sign-in:${name}`, t("Sign in"), () => connector.connect(integrationId, directory), `mcp:${name}`)] : []),
      ...(status === "failed" || status === "needs_auth" ? [set(t("Try again"), true)] : []),
      ...(status === "disabled" ? [set(t("Switch on"), true)] : []),
      ...(status === "connected" ? [set(t("Switch off"), false)] : []),
      ...disconnectButtons(name, item.accounts, directory, `mcp:${name}`),
    ];
  }

  function renderAttempt(): UiNode | null {
    const attempt = connector.attempt();
    if (!attempt) return null;
    return card({ key: "attempt", name: attempt.service.name }, [
      cardTitle(t("Connecting {{name}} …", { name: attempt.service.name })),
      para(attempt.instructions || (attempt.kind === "command" ? t("The command is running …") : t("Please finish signing in in your browser."))),
      buttons([
        attempt.url ? ui.button({ text: t("Open browser again"), size: "small", variant: "neutral", onPress: () => connector.reopen() }) : null,
        attempt.takesCode ? connectButton("code", t("Enter code"), () => connector.enterCode()) : null,
        ui.button({ text: t("Cancel"), size: "small", variant: "ghost-muted", onPress: () => void connector.cancel() }),
      ]),
    ]);
  }

  function renderIntegrations(): UiNode {
    const directory = baseDirectory();
    // The panel has moved to another folder, perhaps back to one that has not been asked for a while.
    if (Date.now() - (state.integrations.get(directory)?.asked ?? 0) > INTEGRATIONS_AGE) void loadIntegrations(directory);
    const { view, error } = state.integrations.get(directory)!;
    const refreshButton = ui.iconButton({ icon: "refresh", label: t("Refresh"), variant: "ghost-muted", size: "small", onPress: () => void loadIntegrations(directory) });
    return page(
      header(t("Integrations"), undefined, [refreshButton], backToList),
      [
        errorBanner(),
        renderAttempt(),
        error ? errorBanner(t("The integrations could not be loaded: {{error}}", { error })) : null,
        ...(view
          ? [
              heading(t("MCP servers")),
              para(t("They give agents additional tools. You set them up in the configuration of OpenCode. Switching one on or off here lasts until OpenCode restarts.")),
              view.serversError ? errorBanner(t("The MCP servers could not be loaded: {{error}}", { error: view.serversError })) : null,
              ...view.servers.map((item) =>
                connectionCard(`mcp:${item.name}`, item.name, serverStatus(item.status), [...(item.title && item.title !== item.name ? [item.title] : []), ...item.accounts.map(accountText)], [item.error, ...item.accounts.map((account) => account.problem)], serverActions(item, directory)),
              ),
              view.servers.length === 0 && !view.serversError ? para(t("No MCP servers are set up in this folder.")) : null,
              heading(t("Connected services")),
              view.servicesError ? errorBanner(t("The services could not be loaded: {{error}}", { error: view.servicesError })) : null,
              ...view.services.map((item) =>
                connectionCard(`service:${item.id}`, item.name, serviceStatus(item), item.accounts.map(accountText), [item.problem, ...item.accounts.map((account) => account.problem)], [
                  ...(serviceStatus(item).kind === "needs" ? [connectButton(`again:${item.id}`, t("Sign in again"), () => connector.connect(item.id, directory), serviceKey(item.id, directory))] : []),
                  ...disconnectButtons(item.name, item.accounts, directory, serviceKey(item.id, directory)),
                ]),
              ),
              view.services.length === 0 && !view.servicesError ? para(t("No services are connected.")) : null,
              buttons([connectButton("connect", t("Connect a service"), () => connector.connectAny(directory))]),
              view.available > 0 ? para(t("OpenCode knows {{count}} more services that are not connected, most of them model providers.", { count: view.available })) : null,
            ]
          : error
            ? []
            : [para(t("Loading integrations …"))]),
      ],
    );
  }

  function renderListBody(): UiNode {
    // An outdated number would look current on the tab.
    const running = state.runsLoadError || state.runsInterrupted ? 0 : state.runs.filter((run) => run.outcome === "running").length;
    const badge = attention() || (running > 0 ? String(running) : "");
    const headActions: UiNode[] = [];
    if (state.tab === "agents") {
      headActions.push(ui.iconButton({ key: "transfer", icon: "cloud-upload", label: t("Import and export"), variant: "ghost-muted", size: "small", disabled: !!state.busyId, onPress: () => void openTransferMenu() }));
    }
    headActions.push(ui.iconButton({ icon: "mcp", label: t("Integrations"), variant: "ghost-muted", size: "small", onPress: () => openIntegrations() }));
    headActions.push(ui.iconButton({ icon: "refresh", label: t("Refresh"), variant: "ghost-muted", size: "small", onPress: () => { void refresh(true); loadControl(); } }));
    if (state.tab === "agents") {
      headActions.push(ui.iconButton({ key: "new-entry", icon: "plus", label: t("New agent"), variant: "neutral", size: "small", onPress: () => startNew() }));
    } else if (state.tab === "teams") {
      headActions.push(ui.iconButton({ key: "new-entry", icon: "plus", label: t("New team"), variant: "neutral", size: "small", onPress: () => startNewTeam() }));
    }
    return ui.col({ w: "full", h: "full", grow: 1, minH: 0 }, [
      state.tab === "control"
        ? header(t("Control center"), undefined, headActions)
        : header(state.tab === "agents" ? "Agents" : "Teams", !state.loaded ? undefined : state.tab === "agents" ? state.agents.length : state.teams.length, headActions),
      ui.box({ w: "full", px: 12, pb: 6 }, [
        ui.tabs({
          items: [
            { id: "agents", label: t("Agents"), ...(state.loaded ? { badge: String(state.agents.length) } : {}) },
            { id: "teams", label: "Teams", ...(state.loaded ? { badge: String(state.teams.length) } : {}) },
            { id: "control", label: t("Control center"), ...(badge ? { badge } : {}) },
          ],
          value: state.tab,
          variant: "underline",
          size: "small",
          onChange: (ev: UiEvent) => switchTab(ev.value === "teams" || ev.value === "control" ? ev.value : "agents"),
        }),
      ]),
      ui.col({ key: `list-scroll-${scrollReset}`, w: "full", grow: 1, minH: 0, scrollY: true }, [
        state.repairs.length > 0
          ? ui.box({ w: "full", px: 12, pt: 8 }, [renderRepairs()!])
          : null,
        // The control center reports its own connection; an error already says enough.
        state.tab !== "control" && outdatedNote() ? ui.box({ w: "full", px: 12, pt: 8 }, [outdatedNote()!]) : null,
        state.tab === "agents" ? renderAgentsList() : state.tab === "teams" ? renderTeamsList() : renderControlCenter(),
      ]),
    ]);
  }

  // ---------- templates view ----------

  function renderTemplates(): UiNode {
    const groups = templateGroups(localeId()).map((group) =>
      ui.col({ key: group.category, w: "full", gap: 6 }, [
        ui.row({ gap: 6, align: "center" }, [
          cardTitle(group.category, { color: "text-base" }),
          ui.badge({ text: String(group.templates.length), variant: "subtle" }),
        ]),
        ...group.templates.map((template) => {
          const customSkills = template.agent.customSkills.length;
          const meta = [
            t("Permissions: {{preset}}", { preset: t(PRESET_NAMES[template.agent.preset]) }),
            ...(customSkills > 0 ? [t("{{count}} custom skills", { count: customSkills })] : []),
            ...(template.agent.routine ? [t("routine prepared")] : []),
          ].join(" · ");
          return card(
            { key: template.id, hover: "surface-hover", role: "button", label: t("Template {{name}}", { name: template.name }), onPress: () => startFromTemplate(template) },
            [
              ui.row({ w: "full", gap: 10, align: "start" }, [
                avatarNode(template.emoji, template.color, template.agent.avatar, 42),
                ui.col({ gap: 2, grow: 1, minW: 0 }, [
                  cardTitle(template.name),
                  para(template.tagline),
                  hint(template.description, { maxLines: 3 }),
                  hint(meta),
                ]),
              ]),
            ],
          );
        }),
      ]),
    );
    return page(
      header(t("Choose a template"), undefined, [], backToList),
      [
        errorBanner(),
        para(t("Every template is a starting point with its own role, matching skills, sensible permissions and an optional routine. You can change everything afterwards.")),
        ...groups,
      ],
      createEntry ? [ui.button({ text: t("Cancel"), variant: "neutral", onPress: backToList })] : undefined,
    );
  }

  // ---------- agent editor ----------

  function limitsSection(isNew: boolean): UiNode {
    const title = t("Limits");
    if (isNew) return section(title, [], t("You can set limits for tokens, costs and runs after saving."));
    const shown = limitsShown;
    const field = (kind: LimitKind, label: string) => labeled(label, ui.field({ key: `field-limit-${kind}`, label: label, editor: limitEds[kind], placeholder: t("No limit"), size: "small", w: "full", disabled: !shown?.view }));
    return section(
      title,
      [
        errorBanner(shown?.error ?? null),
        field("runTokens", t("Tokens per run")),
        field("dayTokens", t("Tokens per day")),
        field("dayRuns", t("Runs per day")),
        field("runCost", t("Costs per run in US dollars")),
        field("dayCost", t("Costs per day in US dollars")),
        shown?.view?.used ? hint(usedToday(shown.view.used)) : null,
        buttons([
          shown && !shown.view && shown.error
            ? ui.button({ text: t("Reload"), size: "small", variant: "neutral", icon: "refresh", onPress: () => void loadLimits(shown.target) })
            : ui.button({ text: t("Save limits"), size: "small", variant: "neutral", icon: "check", loading: !!shown?.saving, disabled: !shown?.view || shown.saving, onPress: () => void saveLimits() }),
        ]),
      ],
      t("At a limit the run is stopped, with its subtasks and subagents. Usage is reported after each step of the model, so a run may go a little beyond it. Tokens read again from the cache do not count. Many models report no price; use the token limits for them."),
    );
  }

  function serverList(chosen: string[], directory: string): UiNode[] {
    if (Date.now() - (state.integrations.get(directory)?.asked ?? 0) > INTEGRATIONS_AGE) void loadIntegrations(directory);
    const { view, error } = state.integrations.get(directory)!;
    const problem = error ?? view?.serversError;
    const found = view?.servers ?? [];
    const gone = chosen.filter((name) => !found.some((item) => item.name === name));
    const box = (name: string, description?: string) =>
      ui.checkbox({ key: `mcp-${name}`, text: name, description, checked: chosen.includes(name), onChange: (ev: UiEvent) => toggleServer(name, !!ev.checked) });
    return [
      hint(t("Only what you tick here is allowed, without asking each time. Servers that are added later stay blocked.")),
      problem ? errorBanner(t("The MCP servers could not be loaded: {{error}}", { error: problem })) : null,
      !view && !error ? hint(t("Loading integrations …")) : null,
      ...found.map((item) => box(item.name, [item.title !== item.name ? item.title : null, serverStatus(item.status).label].filter(Boolean).join(" · "))),
      ...gone.map((name) => box(name, view && !problem ? t("Not set up in this folder") : undefined)),
      view && !problem && found.length === 0 ? hint(t("No MCP servers are set up in this folder.")) : null,
    ].filter((node): node is UiNode => !!node);
  }

  function workingFolder(kind: "agent" | "team"): UiNode {
    const editor = kind === "team" ? teamDirectoryEd : agentDirectoryEd;
    const pick = kind === "team" ? pickTeamDirectory : pickAgentDirectory;
    return ui.row({ w: "full", gap: 6, align: "center" }, [
      // Let the column shrink so even a long path leaves room for the folder button.
      ui.col({ grow: 1, minW: 0, w: "full" }, [
        ui.field({ key: `field-${kind}-directory`, label: t("Working folder"), editor, placeholder: baseDirectory(), size: "small", w: "full" }),
      ]),
      ui.iconButton({ icon: "folder", label: t("Choose working folder"), variant: "neutral", size: "small", onPress: () => void pick() }),
    ]);
  }

  function renderAgentEditor(): UiNode {
    const draft = state.draft;
    if (!draft) return renderListBody();
    const isNew = state.view.mode === "edit" && state.view.isNew;
    const selectedModel = draftModelOption();
    const modelKey = draft.model ? `${draft.model.providerID}/${draft.model.id}` : "";
    const modelOptions = [
      { value: "", label: t("Default / inherit from system") },
      ...state.meta.models.map((model) => ({ value: `${model.providerID}/${model.id}`, label: `${model.name} · ${model.providerID}` })),
    ];
    const variantOptions = [
      { value: "", label: t("The model's default variant") },
      ...(selectedModel?.variants ?? []).map((variant) => ({ value: variant, label: variant })),
    ];
    const customPermissionsNode =
      draft.preset === "custom"
        ? ui.col(
            { w: "full", gap: 6 },
            (Object.keys(CUSTOM_LABELS) as (keyof CustomPermissions)[]).map((key) =>
              ui.row({ key, w: "full", gap: 8, align: "center" }, [
                ui.text(t(CUSTOM_LABELS[key]), { size: 12, grow: 1 }),
                ui.select({
                  label: t(CUSTOM_LABELS[key]),
                  value: draft.customPermissions[key],
                  options: EFFECT_OPTIONS.map((option) => ({ value: option.value, label: t(option.label) })),
                  onChange: (ev: UiEvent) => updateCustomPermissions(key, (ev.value === "allow" || ev.value === "deny" ? ev.value : "ask") as Effect),
                }),
              ]),
            ),
          )
        : null;

    const skillsNode =
      state.meta.skills.length > 0
        ? ui.col(
            { w: "full", gap: 6 },
            state.meta.skills.map((skill) =>
              ui.checkbox({
                key: `skill-${skill.id}`,
                text: `${skill.name} · ${skill.id}`,
                description: skill.description ? skill.description.slice(0, 160) : undefined,
                checked: draft.skills.includes(skill.id),
                onChange: (ev: UiEvent) => toggleExistingSkill(skill.id, !!ev.checked),
              }),
            ),
          )
        : hint(t("No global skills found. You can create custom skills."));

    const customSkillsNode =
      draft.customSkills.length > 0
        ? ui.col(
            { w: "full", gap: 6 },
            draft.customSkills.map((skill, index) =>
              card(
                { key: `custom-skill-${index}`, name: skill.name || `Skill ${index + 1}` },
                [
                  ui.row({ w: "full", gap: 6, align: "center" }, [
                    ui.col({ gap: 1, grow: 1, minW: 0 }, [
                      cardTitle(skill.name || `Skill ${index + 1}`, { truncate: true }),
                      hint(skill.id || t("(ID is assigned automatically)"), { mono: true, truncate: true }),
                    ]),
                    ui.iconButton({ icon: "pencil-line", label: t("Edit skill"), variant: "ghost-muted", size: "small", onPress: () => openSkillDialog(index) }),
                    ui.iconButton({ icon: "trash", label: t("Remove skill"), variant: "ghost-muted", size: "small", onPress: () => removeCustomSkill(index) }),
                  ]),
                  ...(skill.description ? [hint(skill.description, { maxLines: 2 })] : []),
                ],
              ),
            ),
          )
        : null;

    const original = state.agents.find((item) => item.id === state.editingId);
    const chosenServers = draft.mcpServers ?? null;
    const serverChoice = ui.checkbox({
      key: "choose-mcp",
      text: t("Choose the MCP servers"),
      checked: chosenServers !== null,
      onChange: (ev: UiEvent) => updateDraft({ mcpServers: ev.checked ? [] : null }),
    });

    return page(
      header(isNew ? t("New agent") : t("Edit agent"), undefined, [], backToList),
      [
        errorBanner(),
        boardErrorBanner(),
        section(t("General"), [
          ui.row({ w: "full", gap: 10, align: "center" }, [
            avatarNode(agentEmojiEd.Text(), draft.color, draft.avatar, 52, true),
            labeled("Name", ui.field({ key: "field-agent-name", label: "Name", editor: agentNameEd, placeholder: t("e.g. Research Scout"), w: "full" }), undefined, { w: "full", grow: 1, minW: 0 }),
          ]),
          emojiControls("agent"),
          labeled(t("Color"), colorPalette(draft.color, (color) => updateDraft({ color }))),
          labeled(
            "Avatar",
            avatarChoices(agentEmojiEd.Text(), draft.color, draft.avatar, (avatar) => updateDraft({ avatar })),
            t("Animated avatar – each one moves in its own way. Choose the emoji to use only the emoji."),
          ),
          labeled(t("Short description"), ui.field({ key: "field-agent-desc", label: t("Short description"), editor: agentDescEd, placeholder: t("What does this agent do, in one sentence?"), w: "full" })),
        ]),
        section(
          t("Task & role"),
          [
            labeled(t("Task / system prompt"), ui.field({ key: "field-agent-task", label: t("Task / system prompt"), editor: agentTaskEd, multiline: true, w: "full", placeholder: t("You are a … Approach: … Output: …") })),
            labeled(t("Task for “Run now”"), ui.field({ key: "field-agent-run-prompt", label: t("Task for “Run now”"), editor: agentRunPromptEd, multiline: true, w: "full" }), t("This message is sent to the agent when you click the lightning button.")),
          ],
          t("This is the agent's task and working instructions (system prompt). Describe its role, approach, rules and the result you want."),
        ),
        section(t("Model & working folder"), [
          labeled(
            t("Model"),
            ui.select({ label: t("Model"),
              value: modelKey,
              options: modelOptions,
              onChange: (ev: UiEvent) => setModel(ev.value ?? ""),
            }),
          ),
          draft.model && !selectedModel ? hint(t("Currently chosen: {{model}}", { model: `${draft.model.providerID}/${draft.model.id}` })) : null,
          selectedModel && selectedModel.variants.length > 0
            ? labeled(
                t("Thinking variant"),
                ui.select({ label: t("Thinking variant"),
                  value: draft.model?.variant ?? "",
                  options: variantOptions,
                  onChange: (ev: UiEvent) => setVariant(ev.value ?? ""),
                }),
              )
            : null,
          labeled(
            t("Working folder"),
            workingFolder("agent"),
            t("The agent works in this folder. New chats are created there."),
          ),
        ]),
        section(t("Skills"), [
          label(t("Available OpenCode skills")),
          skillsNode,
          label(t("Custom skills for this agent only")),
          customSkillsNode,
          buttons([
            ui.button({ text: t("Add custom skill"), icon: "plus", size: "small", variant: "neutral", onPress: () => openSkillDialog(-1) }),
          ]),
        ]),
        section(t("Permissions"), [
          ui.select({
            label: t("Permissions"),
            value: draft.preset,
            options: PRESETS.map((preset) => ({ value: preset.id, label: `${preset.emoji} ${t(PRESET_NAMES[preset.id])}` })),
            onChange: (ev: UiEvent) => updateDraft({ preset: (ev.value ?? "balanced") as PresetId }),
          }),
          hint(t(PRESET_DESCRIPTIONS[draft.preset])),
          draft.preset === "autonomous"
            ? infoNote(
                t("🛡️ These still ask first: file access outside the working folder, reading and searching protected files (.env, keys), and known risky shell commands (e.g. rm, sudo, git push, git reset --hard, npm publish). This is not complete protection: other shell commands run without asking, even if they read secrets (e.g. cat .env) or have outside effects."),
              )
            : null,
          customPermissionsNode,
        ]),
        section(t("MCP servers"), [
          serverChoice,
          ...(chosenServers
            ? serverList(chosenServers, draft.directory || baseDirectory())
            : [hint(isClosedPreset(draft.preset) ? t("With these permissions the agent uses no MCP server unless you choose some.") : t("With these permissions the agent may use every MCP server unless you choose some."))]),
        ]),
        section("Memory", [
          ui.field({ key: "field-agent-memory", label: "Memory", editor: agentMemoryEd, multiline: true, mono: true, w: "full" }),
        ], t("This agent's permanent memory (memory/<agent-id>.md). It is loaded automatically on every run. The agent can read and extend it with the agent_sidebar_memory tool.")),
        section(t("Routines"), original ? routineList(original) : isNew ? newRoutineList() : [infoNote(t("This agent no longer exists."))], original ? `${routineHint()} ${t("Changes to routines are saved at once.")}` : routineHint()),
        limitsSection(!state.editingId),
      ],
      [
        ui.button({ text: t("Save"), variant: "contrast", loading: state.saving, disabled: state.saving, onPress: () => saveDraft() }),
        ui.button({ key: "cancel", text: t("Cancel"), variant: "neutral", focusReturn: openedCard(), disabled: state.saving, onPress: () => backToList() }),
        ui.spacer(),
        !isNew
          ? ui.button({
              text: t("Delete"),
              variant: "danger",
              size: "small",
              icon: "trash",
              disabled: state.saving,
              onPress: () => {
                const original = state.agents.find((item) => item.id === state.editingId);
                if (original) void removeAgent(original, backToList);
              },
            })
          : null,
      ],
    );
  }

  // ---------- routines ----------

  /** Its routine has not been taken over yet, for example because of an open repair case. */
  function isUnsettled(agent: AgentView | TeamView): boolean {
    return "routine" in agent && !!agent.routine && agent.routines.length === 0;
  }

  function routineCard(key: string, title: string, badge: UiNode, details: string, error: string | null, actions: UiNode[]): UiNode {
    return card({ key, name: title }, [
      ui.row({ w: "full", gap: 6, align: "center" }, [cardTitle(title, { truncate: true, grow: 1 }), badge]),
      ...(details ? [hint(details)] : []),
      ...(error ? [problem(error)] : []),
      buttons(actions),
    ]);
  }

  function addRoutineButton(agent: AgentView | TeamView | null, disabled: boolean): UiNode {
    if ((agent?.routines ?? state.newRoutines).length >= MAX_ROUTINES) {
      return hint(t("There can be no more than {{count}} routines.", { count: MAX_ROUTINES }));
    }
    return buttons([
      ui.button({ key: "add-routine", text: t("Add routine"), icon: "plus", size: "small", variant: "neutral", disabled, onPress: () => openRoutine(agent, null) }),
    ]);
  }

  /** None can be saved while the stored ones cannot be read. */
  function routinesError(): UiNode | null {
    return errorBanner(state.repairs.find((repair) => repair.kind === "routines")?.label ?? null);
  }

  function routineList(agent: AgentView | TeamView): UiNode[] {
    const unusable = routinesError();
    if (unusable) return [unusable];
    if (isUnsettled(agent)) return [infoNote(t("The routine of this agent cannot be changed at the moment. Please settle the open repair case first."))];
    const disabled = state.saving || state.busyId === busyKey(agent);
    const cards = agent.routines.map((routine) => {
      const button = (text: string, icon: "refresh" | "stop" | "bolt" | "pencil-line", work: () => Promise<void>) =>
        ui.button({ text, icon, size: "small", variant: "ghost-muted", disabled, onPress: () => void continueAfter(work(), cardKey(routine.id)) });
      const actions: UiNode[] = [];
      if (routine.trigger.type === "files" && routine.status === "active") {
        actions.push(button(t("Start now"), "bolt", () => startFileRoutine(agent, routine)));
        actions.push(button(t("Switch off"), "stop", () => setUpRoutine(agent, routine, false)));
      } else if (routine.automationId && routine.status === "active") {
        actions.push(button(t("Start now"), "bolt", () => controlRoutine(agent, routine, "run")));
        actions.push(button(t("Pause"), "stop", () => controlRoutine(agent, routine, "pause")));
      } else if (routine.automationId && routine.status === "paused") {
        actions.push(button(t("Resume"), "refresh", () => controlRoutine(agent, routine, "resume")));
      } else if (routine.status === "off") actions.push(button(t("Switch on"), "bolt", () => setUpRoutine(agent, routine)));
      else if (routine.enabled && (routine.status === "missing" || routine.status === "error")) {
        actions.push(button(t("Set up again"), "refresh", () => setUpRoutine(agent, routine)));
      }
      actions.push(ui.button({ key: `edit-${routine.id}`, text: t("Edit"), icon: "pencil-line", size: "small", variant: "ghost-muted", disabled, onPress: () => openRoutine(agent, routine) }));
      const problem = routine.status === "missing" ? t("Its automation was deleted in OpenCode.")
          : routine.status === "error" && !routine.enabled
            ? `${t("It is switched off, but may still run. This is tried again automatically.")} ${routine.error ?? ""}`.trim()
            : routine.error;
      return routineCard(`routine-${routine.id}`, routineTitle(routine), statusBadge(routineStatus(routine)), routineTimes(routine), problem, actions);
    });
    const removing = (agent.removingRoutines ?? []).map((routine) =>
      routineCard(
        `removing-${routine.id}`,
        routineTitle(routine),
        statusBadge({ kind: "error", label: t("Being removed") }),
        "",
        `${t("It may still run until OpenCode confirms the removal. This is tried again automatically.")} ${routine.error ?? ""}`.trim(),
        [],
      ),
    );
    const empty = cards.length + removing.length === 0 ? [para(t("No routines yet."))] : [];
    return [...cards, ...removing, ...empty, addRoutineButton(agent, disabled)];
  }

  /** Routines of a bot that is being created; they are saved together with it. */
  function newRoutineList(): UiNode[] {
    const cards = state.newRoutines.map((routine, index) =>
      routineCard(
        `new-routine-${index}`,
        routineTitle(routine),
        statusBadge({ kind: "idle", label: routine.enabled ? t("Active") : t("Off") }),
        ownRoutineName(routine.name) ? describeTrigger(routine.trigger) : "",
        null,
        [ui.button({ key: newRoutineKey(index), text: t("Edit"), icon: "pencil-line", size: "small", variant: "ghost-muted", disabled: state.saving, onPress: () => openRoutine(null, routine, index) })],
      ),
    );
    // One that a template brings can still be removed, so that the agent can be created without it.
    return [...cards, routinesError() ?? addRoutineButton(null, state.saving)];
  }

  const routineHint = () => t("The agent runs its task on its own and tells you when it is done or needs your approval.");

  const teamRoutineHint = () => t("The lead gets the task on a schedule, hands out subtasks and reports in the team chat. Every run may delegate up to 8 subtasks.");

  function renderRoutines(target: RoutineTarget): UiNode {
    const agent = routineHost(target);
    if (!agent) return renderListBody();
    return page(
      header(t("Routines – {{name}}", { name: agent.name }), undefined, [], backToList),
      [
        errorBanner(),
        outdatedNote(),
        hint("teamId" in target ? teamRoutineHint() : routineHint()),
        ...routineList(agent),
      ],
    );
  }

  function renderRoutineEditor(): UiNode {
    const draft = state.routineDraft;
    if (!draft) return renderListBody();
    const preset = routinePresetId();
    const presets = [
      ...CRON_PRESETS.filter((item) => item.id !== "custom-cron").map((item) => ({ value: item.id, label: t(item.label) })),
      { value: "files", label: t("When files change") },
      { value: "custom-every", label: t("Custom interval") },
      { value: "custom-cron", label: t("Custom cron expression") },
    ];
    return page(
      header(draft.base ? t("Edit routine") : t("New routine"), undefined, [], closeRoutine),
      [
        errorBanner(),
        section("Routine", [
          ui.row({ w: "full", gap: 8, align: "center" }, [
            ui.text(t("Run automatically"), { size: 13, grow: 1 }),
            ui.switch({ label: t("Run automatically"), checked: draft.value.enabled, onChange: (ev: UiEvent) => updateRoutine({ enabled: !!ev.checked }) }),
          ]),
          labeled("Name", ui.field({ key: "field-routine-name", label: "Name", editor: routineNameEd, placeholder: t("Optional, e.g. Weekly report"), w: "full" })),
          labeled(t("Trigger"), ui.select({ label: t("Trigger"), value: preset, options: presets, onChange: (ev: UiEvent) => setRoutineTriggerPreset(ev.value ?? "daily-9") })),
          preset === "custom-every"
            ? ui.col({ role: "group", label: t("Custom interval"), w: "full", gap: 4 }, [
                ui.field({ key: "field-routine-every", label: t("Custom interval"), editor: routineEveryEd, placeholder: t("e.g. 2 hours or 30 minutes"), size: "small", w: "full" }),
                hint(t("Interval as number + unit (e.g. “2 hours”, “30 minutes”).")),
              ])
            : null,
          preset === "files"
            ? ui.col({ role: "group", label: t("When files change"), w: "full", gap: 4 }, [
                ui.field({ key: "field-routine-files", label: t("When files change"), editor: routineFilesEd, placeholder: "docs\n**/*.md", multiline: true, w: "full" }),
                hint(t("One folder or pattern per line, relative to the working folder: “docs” is everything in this folder, “*.md” only files at the top, “**/*.md” also those in subfolders. “.git” and “node_modules” never count.")),
                hint(t("It starts once nothing has changed for a few seconds, at most once a minute and 12 times an hour. What changes during a run of its own does not count, nor does anything while OpenCode is closed.")),
              ])
            : null,
          preset === "custom-cron"
            ? ui.col({ role: "group", label: t("Custom cron expression"), w: "full", gap: 4 }, [
                ui.field({ key: "field-routine-cron", label: t("Custom cron expression"), editor: routineCronEd, placeholder: t("Cron expression, e.g. 30 8 * * 1-5"), size: "small", w: "full" }),
                hint(t("Format: minute hour day month weekday (e.g. “0 9 * * 1-5” = weekdays at 09:00).")),
              ])
            : null,
          labeled(t("Task for every run"), ui.field({ key: "field-routine-prompt", label: t("Task for every run"), editor: routinePromptEd, multiline: true, w: "full" })),
          !draft.target ? hint(t("The routine is saved together with the agent.")) : null,
        ]),
      ],
      [
        ui.button({ text: !draft.target ? t("Apply") : t("Save"), variant: "contrast", loading: draft.saving, disabled: draft.saving, onPress: () => saveRoutineDraft() }),
        ui.button({ key: "cancel-routine", text: t("Cancel"), variant: "neutral", focusReturn: openedCard(), disabled: draft.saving, onPress: () => closeRoutine() }),
        ui.spacer(),
        draft.base ? ui.button({ text: t("Remove"), variant: "danger", size: "small", icon: "trash", disabled: draft.saving, onPress: () => void removeRoutine() }) : null,
      ],
    );
  }

  // ---------- team editor ----------

  function renderTeamEditor(): UiNode {
    const draft = state.teamDraft;
    if (!draft) return renderListBody();
    const isNew = state.view.mode === "team-edit" && state.view.isNew;
    const original = state.teams.find((item) => item.id === state.editingTeamId);
    const memberOptions = draft.memberIDs
      .map((id) => state.agents.find((agent) => agent.id === id))
      .filter((agent): agent is AgentView => !!agent);
    const leadOptions = [
      { value: "", label: t("No lead (all equal)") },
      ...memberOptions.map((agent) => ({ value: agent.id, label: `${agent.emoji} ${agent.name}` })),
    ];
    const memberNode =
      state.agents.length > 0
        ? ui.col(
            { w: "full", gap: 4 },
            state.agents.map((agent) =>
              ui.checkbox({
                key: `member-${agent.id}`,
                text: `${agent.emoji} ${agent.name}`,
                description: agent.description ? agent.description.slice(0, 140) : undefined,
                checked: draft.memberIDs.includes(agent.id),
                onChange: (ev: UiEvent) => toggleTeamMember(agent.id, !!ev.checked),
              }),
            ),
          )
        : hint(t("There are no agents yet. Create some agents first."));

    return page(
      header(isNew ? t("New team") : t("Edit team"), undefined, [], backToList),
      [
        errorBanner(),
        boardErrorBanner(),
        section(t("General"), [
          ui.row({ w: "full", gap: 10, align: "center" }, [
            avatarNode(teamEmojiEd.Text() || "👥", draft.color, null, 52, true),
            labeled(t("Team name"), ui.field({ key: "field-team-name", label: t("Team name"), editor: teamNameEd, placeholder: t("e.g. Research team"), w: "full" }), undefined, { w: "full", grow: 1, minW: 0 }),
          ]),
          emojiControls("team"),
          labeled(t("Color"), colorPalette(draft.color, (color) => updateTeamDraft({ color }))),
          labeled(t("Short description"), ui.field({ key: "field-team-desc", label: t("Short description"), editor: teamDescEd, placeholder: t("What is this team for?"), w: "full" })),
          labeled(
            t("Team goal / default task"),
            ui.field({ key: "field-team-goal", label: t("Team goal / default task"), editor: teamGoalEd, multiline: true, w: "full", placeholder: t("e.g. Research industry news every week and write a compact overview with sources.") }),
            t("The team receives this goal when you click “Run now”. You can write other tasks in the team chat at any time."),
          ),
          labeled(
            t("Working folder"),
            workingFolder("team"),
            t("The team chat runs in this folder."),
          ),
        ]),
        section(t("Members & lead"), [
          hint(t("Choose the agents that should work together. The lead coordinates, hands out subtasks and summarizes the results.")),
          memberNode,
          labeled(
            t("Team chat mode"),
            ui.select({
              label: t("Team chat mode"),
              value: draft.chatMode ?? "all",
              options: [
                { value: "all", label: t("All messages") },
                { value: "mentions", label: t("Mentions only") },
              ],
              onChange: (ev: UiEvent) => updateTeamDraft({ chatMode: ev.value === "mentions" ? "mentions" : ("all" as TeamChatMode) }),
            }),
            t("With “All messages”, every member hears new messages (with a lead, the lead hears yours first). With “Mentions only”, only members addressed with @Name answer."),
          ),
          labeled(
            t("Team lead"),
            ui.select({ label: t("Team lead"),
              value: draft.noLead ? "" : (draft.leadID ?? ""),
              options: leadOptions,
              disabled: draft.memberIDs.length === 0,
              onChange: (ev: UiEvent) => {
                const picked = ev.value || "";
                updateTeamDraft(picked ? { leadID: picked, noLead: false } : { leadID: null, noLead: true });
              },
            }),
            t("Optional. A lead hears your messages first and can hand off parts with @Name. Choose “No lead” if all members should be equal."),
          ),
          infoNote(
            t("👥 How the team chat works: every member runs in its own persistent working chat and posts visibly under its own name in the shared team chat. Use @Name to address someone directly. Important results can be stored on the shared team board below."),
          ),
        ]),
        section(
          t("Routines"),
          !state.editingTeamId ? [hint(t("Save the team first, then you can add routines."))] : original ? routineList(original) : [infoNote(t("This team no longer exists."))],
          original ? `${teamRoutineHint()} ${t("Changes to routines are saved at once.")}` : teamRoutineHint(),
        ),
        limitsSection(!state.editingTeamId),
        state.editingTeamId
          ? section(t("Team board"), [
              hint(t("Shared progress. The lead and the members read and extend it with their team tools.")),
              state.boardLoadState === "error"
                ? ui.row({ w: "full", gap: 8, align: "center" }, [
                    problem(t("The team board could not be loaded. You can edit it once it has loaded."), { wrap: true, grow: 1 }),
                    ui.button({ text: t("Reload"), size: "small", variant: "neutral", icon: "refresh", onPress: () => retryTeamBoardLoad() }),
                  ])
                : null,
              ui.field({
                key: "field-team-board",
                label: t("Team board"),
                editor: boardEd,
                multiline: true,
                mono: true,
                w: "full",
                disabled: state.boardLoadState !== "ready",
                placeholder:
                  state.boardLoadState === "loading"
                    ? t("Loading team board …")
                    : state.boardLoadState === "error"
                      ? t("Loading failed – please reload.")
                      : t("The team board is still empty. The lead records progress and results here."),
              }),
              buttons([
                ui.button({
                  text: t("Save team board"),
                  size: "small",
                  variant: "neutral",
                  icon: "check",
                  loading: state.boardSaving,
                  disabled: state.boardLoadState !== "ready",
                  onPress: () => saveTeamBoard(),
                }),
              ]),
              state.boardMessages.trim()
                ? ui.col({ w: "full", gap: 4 }, [
                    para(t("Team messages")),
                    quote(state.boardMessages),
                  ])
                : null,
            ])
          : null,
      ],
      [
        ui.button({ text: t("Save"), variant: "contrast", loading: state.saving, disabled: state.saving, onPress: () => saveTeamDraft() }),
        ui.button({ key: "cancel", text: t("Cancel"), variant: "neutral", focusReturn: openedCard(), disabled: state.saving, onPress: () => backToList() }),
        ui.spacer(),
        !isNew
          ? ui.button({
              text: t("Delete team"),
              variant: "danger",
              size: "small",
              icon: "trash",
              disabled: state.saving,
              onPress: () => {
                if (original) void removeTeam(original, backToList);
              },
            })
          : null,
      ],
    );
  }

  function renderTeamChat(teamId: string, inWindow: boolean): UiNode {
    const team = state.teams.find((item) => item.id === teamId);
    if (!team) {
      return inWindow ? emptyState("👥", t("Team not found."), []) : renderListBody();
    }
    const chat = state.teamChats[team.id];
    const members = team.memberIDs
      .map((id) => state.agents.find((agent) => agent.id === id))
      .filter((agent): agent is AgentView => !!agent);
    const active = new Set(chat?.activeMembers ?? team.activeMembers ?? []);
    const waiting = new Set(chat?.waitingMembers ?? []);
    const activeNames = members.filter((m) => active.has(m.id)).map((m) => m.name);
    const waitingNames = members.filter((m) => !active.has(m.id) && waiting.has(m.id)).map((m) => m.name);
    const isWorking = active.size > 0 || waiting.size > 0;
    const leadId = team.noLead ? null : team.leadID;

    const headActions: UiNode[] = [];
    if (isWorking) {
      headActions.push(ui.iconButton({ icon: "stop", label: t("Stop team"), variant: "danger", size: "small", onPress: () => void stopTeamNow(team) }));
    }
    if (!inWindow && Windows) {
      headActions.push(ui.iconButton({ icon: "expand", label: t("Open in own window"), variant: "ghost-muted", size: "small", onPress: () => void openTeamChatWindow(team) }));
    }
    headActions.push(ui.iconButton({ icon: "refresh", label: t("Refresh"), variant: "ghost-muted", size: "small", onPress: () => void loadTeamChat(team.id, true) }));
    if (!inWindow) {
      headActions.push(ui.iconButton({ icon: "pencil-line", label: t("Edit & team board"), variant: "ghost-muted", size: "small", onPress: () => void editTeam(team) }));
    }

    const memberBar = buttons(
      members.map((member) => {
        const prefix = member.id === leadId ? "👑 " : "";
        const suffix = active.has(member.id) ? " · ⚡" : waiting.has(member.id) ? " · ⏳" : "";
        return ui.button({
          key: `member-chat-${member.id}`,
          text: `${prefix}${member.emoji || "🤖"} ${member.name}${suffix}`,
          help: t("Open working chat of {{name}}", { name: member.name }),
          size: "small",
          variant: active.has(member.id) ? "neutral" : "ghost-muted",
          onPress: () => void openTeamMemberChat(team, member),
        });
      }),
    );

    const modeBadge = ui.row({ w: "full", gap: 6, align: "center", wrap: true }, [
      ui.badge({ text: team.chatMode === "mentions" ? t("Mentions only") : t("All messages"), variant: "subtle" }),
      leadId
        ? ui.badge({ text: t("Lead answers first"), variant: "neutral" })
        : ui.badge({ text: t("All equal"), variant: "neutral" }),
      hint(t("Click a member to view its own working chat.")),
    ]);

    const bodyNodes: UiNode[] = [errorBanner(), modeBadge, memberBar].filter((node): node is UiNode => !!node);
    if (!chat && state.teamChatLoading === team.id) {
      bodyNodes.push(loading(t("Loading team chat …")));
    } else if (!chat || chat.messages.length === 0) {
      bodyNodes.push(
        emptyState(team.emoji || "👥", t("Start the team chat"), [
          para(t("Write a message below. Every member posts here under its own name; use @Name to address someone directly.")),
        ]),
      );
    } else {
      for (const msg of chat.messages) {
        if (msg.senderKind === "system") {
          bodyNodes.push(notice("info", [hint(msg.text)]));
        } else if (msg.senderKind === "user") {
          bodyNodes.push(
            notice("next", [
              ui.row({ w: "full", gap: 6, align: "center" }, [
                cardTitle(msg.senderName, { truncate: true, grow: 1 }),
                hint(formatTime(msg.created)),
              ]),
              ui.markdown({ source: msg.text, size: "small", w: "full" }),
            ]),
          );
        } else {
          bodyNodes.push(
            card({ key: msg.id, name: msg.senderName }, [
              ui.row({ w: "full", gap: 8, align: "center" }, [
                avatarNode(msg.senderEmoji || "🤖", msg.senderColor || "#7aa2ff", msg.senderAvatar, 26),
                cardTitle(msg.senderName, { truncate: true, grow: 1 }),
                hint(formatTime(msg.created)),
              ]),
              ui.markdown({ source: msg.text, size: "small", w: "full" }),
            ]),
          );
        }
      }
    }

    if (activeNames.length > 0 || waitingNames.length > 0) {
      const parts = [
        activeNames.length > 0 ? t("Working: {{names}} …", { names: activeNames.join(", ") }) : null,
        waitingNames.length > 0 ? t("Waiting for lead: {{names}}", { names: waitingNames.join(", ") }) : null,
      ].filter((item): item is string => !!item);
      bodyNodes.push(
        notice(
          "info",
          [
            para(parts.join(" · ")),
            buttons([ui.button({ text: t("Stop team"), icon: "stop", size: "small", variant: "danger", onPress: () => void stopTeamNow(team) })]),
          ],
          "status",
        ),
      );
    }

    const composer = ui.col({ w: "full", gap: 6 }, [
      members.length > 0
        ? buttons(
            members.map((member) =>
              ui.button({
                key: `mention-${member.id}`,
                text: `@${member.name}`,
                size: "small",
                variant: "ghost-muted",
                onPress: () => insertMention(member.name, inWindow),
              }),
            ),
          )
        : null,
      ui.row({ w: "full", gap: 8, align: "end" }, [
        ui.col({ role: "group", label: t("Message to the team"), grow: 1, minW: 0 }, [
          ui.field({
            key: inWindow ? "field-team-chat-window" : "field-team-chat-panel",
            label: t("Message to the team"),
            editor: teamChatEditorFor(inWindow),
            placeholder: t("Write to the team … (use @Name to address someone)"),
            multiline: true,
            w: "full",
          }),
        ]),
        ui.button({
          key: "send-team-chat",
          text: t("Send"),
          variant: "contrast",
          loading: state.teamChatSending,
          disabled: state.teamChatSending,
          onPress: () => void sendTeamChat(team, inWindow),
        }),
      ]),
    ]);

    return page(
      header(`${team.emoji || "👥"} ${team.name}`, undefined, headActions, inWindow ? undefined : backToList),
      bodyNodes,
      [composer],
    );
  }

  function renderPanel(view: View, props: PanelProps): UiNode {
    state.panelDirectory = props.directory || "";
    return view.Memo(`agents-panel-${props.instance ?? "main"}`, `${localeId()}:${changed.Version()}:${panelEditorVersions()}:${props.sessionId}:${props.directory}:${props.placement}:${props.active}:${props.width}:${view.dark}`, () => {
      if (createEntry) return page(header("Agents", undefined, []), [
        ui.button({ text: t("Resume creation"), variant: "contrast", onPress: showCreateEntry }),
      ]);
      // Before the editors: nothing can be saved now. Their input is kept until the list loads again.
      if (state.blocked) return ui.col({ w: "full", h: "full", grow: 1, minH: 0 }, [header("Agents", undefined, []), loadErrorView()]);
      if (state.view.mode === "templates") return renderTemplates();
      if (state.view.mode === "integrations") return renderIntegrations();
      if (state.view.mode === "edit") return renderAgentEditor();
      if (state.view.mode === "team-edit") return renderTeamEditor();
      if (state.view.mode === "team-chat") return renderTeamChat(state.view.teamId, false);
      if (state.view.mode === "routines") return renderRoutines(state.view.target);
      if (state.view.mode === "routine") return renderRoutineEditor();
      return renderListBody();
    })!;
  }

  function withWindowInset(content: UiNode): UiNode {
    // macOS draws its window controls over the content. Keep the inset above the scrolling page.
    return isMac ? ui.col({ key: "aux-window-inset", w: "full", h: "full", grow: 1, minH: 0, pt: 32 }, [content]) : content;
  }

  function renderCreateEntryPage(kind: CreateKind, skillOpen: boolean): UiNode | null {
    if (state.blocked) return page(header(createEntryTitle(kind), undefined, []), [loadErrorView()], [
      ui.button({ text: t("Cancel"), variant: "neutral", disabled: state.saving, onPress: backToList }),
    ]);
    if (skillOpen) return page(header(t("Custom skill"), undefined, [], closeSkillDialog), [errorBanner(), ...skillFields()], skillActions());
    if (state.view.mode === "templates") return renderTemplates();
    if (state.view.mode === "edit") return renderAgentEditor();
    if (state.view.mode === "team-edit") return renderTeamEditor();
    if (state.view.mode === "routine") return renderRoutineEditor();
    return null;
  }

  function renderCreateEntry(view: View, surface: "window" | "dialog"): UiNode | null {
    const entry = createEntry;
    if (entry?.surface !== surface) return null;
    return view.Memo(`create-entry-${surface}`, `${localeId()}:${changed.Version()}:${panelEditorVersions()}:${view.dark}`, () => {
      const content = renderCreateEntryPage(entry.kind, entry.skillOpen);
      return content && surface === "window" ? withWindowInset(content) : content;
    }) ?? null;
  }

  // ---------- contributions ----------

  // The host keeps the titles it was given, so add the dialogs again in a new language.
  const addSkillDialog = () => ctx.AddDialog({
    id: "skill-editor",
    title: t("Custom skill"),
    size: "normal",
    render: () =>
      ui.col({ w: "full", gap: 10, pad: 16 }, [
        ui.text(t("Custom skill"), { weight: "semibold", size: 15 }),
        ...skillFields(),
        ui.row({ w: "full", gap: 8, justify: "end" }, skillActions()),
      ]),
  });
  let skillDialog = addSkillDialog();
  const addCreateDialog = () => ctx.AddDialog({
    id: "create-entry",
    title: t("Create a bot or team"),
    size: "large",
    render: (view: View) => renderCreateEntry(view, "dialog"),
    onDismiss: () => suspendCreateEntry("dialog"),
  });
  let createDialog = addCreateDialog();

  ctx.AddPanel({
    id: "agents",
    title: "Agents",
    icon: "brain",
    width: 400,
    mobile: { title: "Agents", order: 45, kind: "menu", icon: "brain" },
    render: (view: View, props: PanelProps) => renderPanel(view, props),
  });

  if (typeof ctx.AddWindow === "function") {
    ctx.AddWindow({
      id: "create-entry",
      title: t("Create a bot or team"),
      width: 680,
      height: 720,
      minWidth: 420,
      minHeight: 420,
      render: (view: View) => renderCreateEntry(view, "window"),
      onClose: () => suspendCreateEntry("window"),
    });
    ctx.AddWindow({
      id: "team-chat",
      title: t("Team chat"),
      width: 780,
      height: 680,
      minWidth: 460,
      minHeight: 420,
      render: (view: View) =>
        view.Memo(`team-chat-window`, `${localeId()}:${changed.Version()}:${teamChatWinEd.Version()}:${state.teamChatWindowId ?? ""}:${view.dark}`, () =>
          withWindowInset(state.teamChatWindowId ? renderTeamChat(state.teamChatWindowId, true) : emptyState("👥", t("No team selected."), [])),
        )!,
      onClose: () => {
        state.teamChatWindowId = null;
      },
    });
  }

  // The palette keeps the text it was given, so the command is added again in the new language.
  const addOpenCommand = () => ctx.AddCommand({
    id: "open",
    title: t("Open agents panel"),
    description: t("Show the agent list and editor next to the chat"),
    keywords: "agents bots agenten panel",
    group: "Agents",
    bind: "mod+alt+a",
    run: () => {
      const session = Sessions.Routed();
      if (!session) void openWithoutChat();
      if (session) {
        Layout.TogglePanel("agents", { sessionId: session.id });
        notify();
        markFailuresSeen(true);
      }
    },
  });
  let openCommand = addOpenCommand();
  I18n.Changed.Connect(() => {
    openCommand.Withdraw();
    openCommand = addOpenCommand();
    const skillOpen = Dialog.IsOpen?.("skill-editor");
    skillDialog.Withdraw();
    skillDialog = addSkillDialog();
    if (skillOpen) Dialog.Open("skill-editor");
    const entry = createEntry;
    const createDialogOpen = entry?.surface === "dialog";
    createDialog.Withdraw();
    createDialog = addCreateDialog();
    if (entry && createDialogOpen) {
      entry.surface = "dialog";
      Dialog.Open("create-entry");
    }
    if (entry?.surface === "window") Windows?.SetTitle?.("create-entry", createEntryTitle(entry.kind));
    notify();
  });

  ctx.AddMenuItem({
    menu: "session.panel",
    id: "agents",
    title: "Agents",
    icon: "brain",
    primary: true,
    when: (sessionId: string) => !!sessionId,
    opened: (sessionId: string) => Layout.PanelState("agents", sessionId) !== "closed",
    run: (target?: string) => {
      const sessionID = typeof target === "string" && target ? target : Sessions.Routed()?.id;
      if (sessionID) {
        Layout.OpenPanel("agents", { sessionId: sessionID });
        notify();
        markFailuresSeen(true);
      }
    },
  });

  ctx.AddTitlebarItem({
    id: "agents",
    show: () => {
      const session = Sessions.Routed();
      return {
        label: ["Agents", attention()].filter(Boolean).join(" · "),
        title: t("Open agents panel"),
        icon: "brain",
        pressed: !!session && Layout.PanelState("agents", session.id) === "visible",
      };
    },
    run: () => {
      const session = Sessions.Routed();
      if (!session) {
        void openWithoutChat();
        return;
      }
      Layout.TogglePanel("agents", { sessionId: session.id });
      notify();
      markFailuresSeen(true);
    },
  });

  // ---------- boot & polling ----------

  void refresh(true);
  loadControl();

  async function pollLoop() {
    await task.wait(30);
    loadControl();
    reloadIntegrations();
    if (state.view.mode === "team-chat") void loadTeamChat(state.view.teamId);
    if (state.teamChatWindowId && (state.view.mode !== "team-chat" || state.view.teamId !== state.teamChatWindowId)) {
      void loadTeamChat(state.teamChatWindowId);
    }
    if (!state.saving && !state.boardSaving && !state.busyId) await refresh(false);
    void pollLoop();
  }
  void pollLoop();
});
