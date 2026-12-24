import plugin from "@opencode/plugin";
import ui from "@opencode/ui";
import { AVATARS, avatarDef } from "../src/avatars.js";
import {
  CRON_PRESETS,
  CUSTOM_LABELS,
  EFFECT_OPTIONS,
  PRESET_DESCRIPTIONS,
  clone,
  defaultRoutine,
  errorMessage,
  formatDateTime,
  routineSummary,
  triggerPresetId,
} from "../src/gui/helpers.js";
import { handlePermissionAsked, type PermissionNotification } from "../src/gui/notifications.js";
import { EMPTY_META, refreshAgents } from "../src/gui/state.js";
import { PRESETS } from "../src/permissions.js";
import { TEMPLATE_GROUPS, type AgentTemplate } from "../src/templates.js";
import type {
  AgentInput,
  AgentView,
  CustomPermissions,
  CustomSkill,
  Effect,
  MetaView,
  ModelOption,
  PresetId,
  TeamInput,
  TeamView,
  Trigger,
} from "../src/types.js";

type Screen =
  | { mode: "list" }
  | { mode: "templates" }
  | { mode: "edit"; isNew: boolean }
  | { mode: "team-edit"; isNew: boolean };

type Mark = "done" | "error" | undefined;

const COLORS = ["#7aa2ff", "#4fb3ff", "#34d399", "#f59e0b", "#fb7185", "#a78bfa", "#f97316", "#14b8a6", "#e879f9", "#94a3b8"];

function emptyTeamInput(directory: string): TeamInput {
  return {
    name: "Neues Team",
    emoji: "👥",
    color: "#a78bfa",
    description: "",
    goal: "",
    memberIDs: [],
    leadID: null,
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
    skills: [...agent.skills],
    customSkills: clone(agent.customSkills),
    memory: agent.memory,
    routine: agent.routine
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
  const Server = ctx.GetService("Server");
  const Sessions = ctx.GetService("Sessions");
  const Tabs = ctx.GetService("Tabs");
  const Layout = ctx.GetService("Layout");
  const Dialog = ctx.GetService("Dialog");
  const Toast = ctx.GetService("Toast");
  const Menu = ctx.GetService("Menu");
  const Notifications = ctx.GetService("Notifications");
  const Workspace = ctx.GetService("Workspace");

  // Host-owned text fields. Their order is fixed so the host restores them across a hot reload.
  const agentNameEd = ctx.CreateEditor("");
  const agentEmojiEd = ctx.CreateEditor("🤖");
  const agentDescEd = ctx.CreateEditor("");
  const agentTaskEd = ctx.CreateEditor("");
  const agentRunPromptEd = ctx.CreateEditor("");
  const agentDirectoryEd = ctx.CreateEditor("");
  const agentMemoryEd = ctx.CreateEditor("");
  const routinePromptEd = ctx.CreateEditor("");
  const routineCronEd = ctx.CreateEditor("0 9 * * *");
  const routineEveryEd = ctx.CreateEditor("1 hour");
  const teamNameEd = ctx.CreateEditor("");
  const teamEmojiEd = ctx.CreateEditor("👥");
  const teamDescEd = ctx.CreateEditor("");
  const teamGoalEd = ctx.CreateEditor("");
  const teamDirectoryEd = ctx.CreateEditor("");
  const boardEd = ctx.CreateEditor("");
  const skillNameEd = ctx.CreateEditor("");
  const skillIdEd = ctx.CreateEditor("");
  const skillDescEd = ctx.CreateEditor("");
  const skillContentEd = ctx.CreateEditor("");

  const state = {
    agents: [] as AgentView[],
    teams: [] as TeamView[],
    meta: { ...EMPTY_META } as MetaView,
    loaded: false,
    marks: {} as Record<string, Mark>,
    tab: "agents" as "agents" | "teams",
    view: { mode: "list" } as Screen,
    error: null as string | null,
    busyId: null as string | null,
    saving: false,
    boardSaving: false,
    draft: null as AgentInput | null,
    editingId: null as string | null,
    memoryBase: "",
    triggerMode: null as string | null,
    teamDraft: null as TeamInput | null,
    editingTeamId: null as string | null,
    boardBase: "",
    boardMessages: "",
    boardLoadGeneration: 0,
    boardLoadState: "idle" as "idle" | "loading" | "ready" | "error",
    boardError: null as string | null,
    editorGeneration: 0,
    repairs: [] as Array<{ kind: string; id: string; label: string; agentId?: string; teamId?: string; txId?: string }>,
    skillIndex: -1,
    panelDirectory: "",
  };

  function notify() {
    changed.Fire();
  }

  function toast(title: string, description?: string, variant: ToastVariant = "default") {
    Toast.Show({ title, description, variant });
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
    Toast.Show({ title: "Team-Board", description: message, variant: "error", duration: 6 });
    notify();
  }

  async function rpcCall<T = any>(method: string, input: Record<string, unknown> = {}): Promise<T> {
    const res = await Server.RpcAsync("agent-sidebar", method, input, { server: "local" });
    const body = res.json as any;
    const output = body && typeof body === "object" && "output" in body ? body.output : body;
    if (!res.ok) {
      const message =
        (body && (body.message || body.error || body.data?.message)) ||
        output?.message ||
        res.error ||
        res.text ||
        `Anfrage fehlgeschlagen (${res.status})`;
      throw new Error(typeof message === "string" ? message : JSON.stringify(message));
    }
    return output as T;
  }

  async function refresh(showError = false) {
    try {
      const result = await refreshAgents({ list: async () => rpcCall("list", {}) });
      state.agents = result.agents as AgentView[];
      state.teams = result.teams as TeamView[];
      state.meta = result.meta;
      state.repairs = Array.isArray((result as any).repairs) ? (result as any).repairs : [];
      state.loaded = true;
      notify();
    } catch (err) {
      if (showError) setError(err);
    }
  }

  function baseDirectory(): string {
    return state.panelDirectory || Sessions.Routed()?.directory || state.meta.defaultDirectory || "";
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
    if (session.needsYou) return { kind: "needs", label: "Braucht dich" };
    if (session.running) return { kind: "working", label: "Arbeitet …" };
    const mark = state.marks[agent.id];
    if (mark === "error") return { kind: "error", label: "Fehler" };
    if (mark === "done") return { kind: "done", label: "Fertig" };
    return { kind: "idle", label: "Bereit" };
  }

  function teamStatusOf(team: TeamView): { kind: string; label: string } {
    const states = [team.sessionID, ...(team.delegationSessions ?? []).map((item) => item.sessionID)].map((id) =>
      sessionState(id),
    );
    if (states.some((item) => item.needsYou)) return { kind: "needs", label: "Braucht dich" };
    if (states.some((item) => item.running)) return { kind: "working", label: "Arbeitet …" };
    const mark = state.marks[`team:${team.id}`];
    if (mark === "error") return { kind: "error", label: "Fehler" };
    if (mark === "done") return { kind: "done", label: "Fertig" };
    return { kind: "idle", label: "Bereit" };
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
    routinePromptEd.SetText(input.routine?.prompt ?? "");
    const trigger = input.routine?.trigger;
    routineCronEd.SetText(trigger?.type === "cron" ? trigger.cron : "0 9 * * *");
    routineEveryEd.SetText(trigger?.type === "every" ? trigger.every : "1 hour");
  }

  function routinePresetId(): string {
    if (state.triggerMode) return state.triggerMode;
    const trigger = state.draft?.routine?.trigger;
    if (!trigger) return triggerPresetId(undefined);
    if (trigger.type === "every") {
      const match = CRON_PRESETS.find(
        (preset) => preset.id !== "custom-cron" && preset.trigger.type === "every" && preset.trigger.every === trigger.every,
      );
      return match?.id ?? "custom-every";
    }
    return triggerPresetId(trigger);
  }

  function readAgentDraft(): AgentInput | null {
    const base = state.draft;
    if (!base) return null;
    let routine: AgentInput["routine"] = null;
    if (base.routine) {
      const next = { ...base.routine, prompt: routinePromptEd.Text() };
      const preset = routinePresetId();
      const tz = base.routine.trigger.tz;
      if (preset === "custom-cron") {
        const cron =
          routineCronEd.Text().trim() || (base.routine.trigger.type === "cron" ? base.routine.trigger.cron : "0 9 * * *");
        next.trigger = tz ? { type: "cron", cron, tz } : { type: "cron", cron };
      } else if (preset === "custom-every") {
        const every =
          routineEveryEd.Text().trim() || (base.routine.trigger.type === "every" ? base.routine.trigger.every : "1 hour");
        next.trigger = tz ? { type: "every", every, tz } : { type: "every", every };
      }
      routine = next;
    }
    return {
      ...base,
      name: agentNameEd.Text(),
      emoji: agentEmojiEd.Text() || "🤖",
      description: agentDescEd.Text(),
      task: agentTaskEd.Text(),
      runPrompt: agentRunPromptEd.Text(),
      directory: agentDirectoryEd.Text().trim() || null,
      memory: agentMemoryEd.Text(),
      routine,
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
    state.editorGeneration += 1;
    state.saving = false;
  }

  function backToList() {
    invalidateBoardLoad();
    bumpEditorGeneration();
    state.error = null;
    state.view = { mode: "list" };
    notify();
  }

  function switchTab(next: "agents" | "teams") {
    invalidateBoardLoad();
    bumpEditorGeneration();
    state.tab = next;
    state.error = null;
    state.view = { mode: "list" };
    notify();
  }

  function startFromTemplate(template: AgentTemplate) {
    const input = clone(template.agent);
    input.directory = input.directory || baseDirectory() || null;
    input.memory = "";
    bumpEditorGeneration();
    state.draft = input;
    state.memoryBase = "";
    state.editingId = null;
    state.triggerMode = null;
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
    state.triggerMode = null;
    state.error = null;
    fillAgentEditors(input);
    state.view = { mode: "edit", isNew: false };
    notify();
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

  function setRoutineEnabled(enabled: boolean) {
    const current = state.draft;
    if (!current) return;
    if (!current.routine) {
      if (!enabled) return;
      const routine = defaultRoutine({ runPrompt: agentRunPromptEd.Text() });
      routinePromptEd.SetText(routine.prompt);
      if (routine.trigger.type === "cron") routineCronEd.SetText(routine.trigger.cron);
      else routineEveryEd.SetText(routine.trigger.every);
      updateDraft({ routine });
      return;
    }
    updateDraft({ routine: { ...current.routine, enabled } });
  }

  function addRoutine() {
    if (!state.draft) return;
    const routine = defaultRoutine({ runPrompt: agentRunPromptEd.Text() });
    state.triggerMode = null;
    routinePromptEd.SetText(routine.prompt);
    if (routine.trigger.type === "cron") routineCronEd.SetText(routine.trigger.cron);
    else routineEveryEd.SetText(routine.trigger.every);
    updateDraft({ routine });
  }

  function removeRoutine() {
    state.triggerMode = null;
    updateDraft({ routine: null });
  }

  function setRoutineTriggerPreset(presetId: string) {
    const current = state.draft;
    if (!current?.routine) return;
    const tz = current.routine.trigger.tz;
    state.triggerMode = presetId;
    if (presetId === "custom-cron") {
      const cron =
        routineCronEd.Text().trim() || (current.routine.trigger.type === "cron" ? current.routine.trigger.cron : "0 9 * * *");
      routineCronEd.SetText(cron);
      updateDraft({ routine: { ...current.routine, trigger: tz ? { type: "cron", cron, tz } : { type: "cron", cron } } });
      return;
    }
    if (presetId === "custom-every") {
      const every =
        routineEveryEd.Text().trim() || (current.routine.trigger.type === "every" ? current.routine.trigger.every : "1 hour");
      routineEveryEd.SetText(every);
      updateDraft({ routine: { ...current.routine, trigger: tz ? { type: "every", every, tz } : { type: "every", every } } });
      return;
    }
    const preset = CRON_PRESETS.find((item) => item.id === presetId);
    if (!preset) return;
    const trigger = clone(preset.trigger) as Trigger;
    if (tz && !trigger.tz) trigger.tz = tz;
    updateDraft({ routine: { ...current.routine, trigger } });
  }

  async function pickAgentDirectory() {
    try {
      const picked = await Workspace.PickDirectoryAsync({ title: "Arbeitsordner wählen" });
      if (picked) {
        agentDirectoryEd.SetText(picked);
        updateDraft({ directory: picked });
      }
    } catch (err) {
      setError(err);
    }
  }

  async function pickTeamDirectory() {
    try {
      const picked = await Workspace.PickDirectoryAsync({ title: "Arbeitsordner für das Team wählen" });
      if (picked) {
        teamDirectoryEd.SetText(picked);
        updateTeamDraft({ directory: picked });
      }
    } catch (err) {
      setError(err);
    }
  }

  function updateTeamDraft(patch: Partial<TeamInput>) {
    if (!state.teamDraft) return;
    state.teamDraft = { ...state.teamDraft, ...patch };
    notify();
  }

  function startNewTeam() {
    if (state.agents.length === 0) {
      toast("Teams", "Erstelle zuerst mindestens einen Agenten, den du ins Team aufnehmen kannst.");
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

  async function loadTeamBoardFor(teamID: string, generation: number) {
    try {
      const board = await rpcCall<{ board?: string; messages?: string }>("getTeamBoard", { id: teamID });
      if (generation !== state.boardLoadGeneration || state.editingTeamId !== teamID || state.view.mode !== "team-edit") {
        return;
      }
      state.boardBase = board?.board ?? "";
      state.boardMessages = board?.messages ?? "";
      boardEd.SetText(state.boardBase);
      state.boardLoadState = "ready";
      state.boardError = null;
      notify();
    } catch (err) {
      if (generation !== state.boardLoadGeneration || state.editingTeamId !== teamID || state.view.mode !== "team-edit") {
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
    const skill = index >= 0 ? state.draft?.customSkills[index] : undefined;
    state.skillIndex = index;
    skillNameEd.SetText(skill?.name ?? "");
    skillIdEd.SetText(skill?.id ?? "");
    skillDescEd.SetText(skill?.description ?? "");
    skillContentEd.SetText(skill?.content ?? "");
    Dialog.Open("skill-editor");
  }

  function saveSkillDialog() {
    const draft = state.draft;
    if (!draft) {
      Dialog.Close();
      return;
    }
    const skill: CustomSkill = {
      id: skillIdEd.Text().trim(),
      name: skillNameEd.Text().trim(),
      description: skillDescEd.Text().trim(),
      content: skillContentEd.Text().trim(),
    };
    if (!skill.name) {
      Toast.Show({ title: "Eigener Skill", description: "Bitte gib einen Namen für den Skill an.", variant: "error" });
      return;
    }
    if (!skill.content) {
      Toast.Show({ title: "Eigener Skill", description: "Bitte gib den Inhalt des Skills an.", variant: "error" });
      return;
    }
    const next = [...draft.customSkills];
    if (state.skillIndex >= 0 && state.skillIndex < next.length) next[state.skillIndex] = skill;
    else next.push(skill);
    state.draft = { ...draft, customSkills: next };
    Dialog.Close();
    notify();
  }

  function removeCustomSkill(index: number) {
    if (!state.draft) return;
    updateDraft({ customSkills: state.draft.customSkills.filter((_, i) => i !== index) });
  }

  function saveDraft() {
    void (async () => {
      const current = readAgentDraft();
      if (!current) return;
      if (!current.name.trim()) {
        state.error = "Bitte gib dem Agenten einen Namen.";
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
          input: current,
          ...(editingId ? { memoryBase: state.memoryBase } : {}),
        })) as AgentView;
        await refresh(false);
        if (state.editorGeneration !== generation || state.editingId !== editingId || state.view.mode !== "edit") {
          return;
        }
        state.memoryBase = saved.memory ?? current.memory;
        state.saving = false;
        state.draft = null;
        state.editingId = null;
        state.view = { mode: "list" };
        notify();
        toast("Agent gespeichert", saved.name, "success");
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
    void (async () => {
      const current = readTeamDraft();
      if (!current) return;
      if (!current.name.trim()) {
        state.error = "Bitte gib dem Team einen Namen.";
        notify();
        return;
      }
      if (current.memberIDs.length === 0) {
        state.error = "Wähle mindestens ein Mitglied für das Team aus.";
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
        state.teamDraft = null;
        state.editingTeamId = null;
        state.tab = "teams";
        state.view = { mode: "list" };
        notify();
        toast("Team gespeichert", saved.name, "success");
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
        toast("Team-Board gespeichert", undefined, "success");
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
    if (!opened) throw new Error("Chat konnte nicht geöffnet werden.");
  }

  async function openChat(agent: AgentView) {
    await withBusy(agent.id, async () => {
      const res = await rpcCall<{ sessionID: string; directory: string }>("ensureSession", { id: agent.id });
      openTab(res.sessionID);
      clearMark(agent.id);
      await refresh(false);
    });
  }

  async function newChat(agent: AgentView) {
    await withBusy(agent.id, async () => {
      const res = await rpcCall<{ sessionID: string; directory: string }>("newChat", { id: agent.id });
      openTab(res.sessionID);
      clearMark(agent.id);
      await refresh(false);
      toast("Neuer Chat", `${agent.name} – der alte Verlauf bleibt erhalten.`, "success");
    });
  }

  async function openOldChats(agent: AgentView) {
    try {
      const res = await rpcCall<{ chats?: Array<{ id: string; title: string; created: number | null }> }>("listChats", { id: agent.id });
      const chats = res?.chats ?? [];
      if (chats.length === 0) {
        toast(agent.name, "Keine früheren Chats mehr vorhanden.");
        return;
      }
      const picked = await Dialog.SelectAsync({
        title: `Frühere Chats – ${agent.name}`,
        placeholder: "Chat auswählen …",
        options: chats.map((chat, index) => ({
          value: chat.id,
          label: chat.title || `${agent.name} – Chat ${index + 1}`,
          description: chat.created ? `Erstellt: ${formatDateTime(new Date(chat.created).toISOString())}` : `Chat ${index + 1}`,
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
      toast(`${agent.emoji} ${agent.name}`, "Auftrag gestartet.");
    });
  }

  async function duplicateAgent(agent: AgentView) {
    await withBusy(agent.id, async () => {
      const copy = await rpcCall<AgentView>("duplicate", { id: agent.id });
      await refresh(false);
      toast("Agent dupliziert", copy.name, "success");
    });
  }

  async function exportAgent(agent: AgentView) {
    await withBusy(agent.id, async () => {
      const res = await rpcCall<{ filename: string; data: string }>("exportAgent", { id: agent.id });
      const ok = await Workspace.SaveFileAsAsync(res.filename, res.data);
      if (ok) toast("Agent exportiert", res.filename, "success");
    });
  }

  async function removeAgent(agent: AgentView, onDeleted?: () => void) {
    await withBusy(agent.id, async () => {
      const affected = state.teams.filter((team) => team.memberIDs.includes(agent.id));
      const dissolved = affected.filter((team) => team.memberIDs.filter((id) => id !== agent.id).length === 0);
      const survivingLeadTeams = affected.filter((team) => team.leadID === agent.id && !dissolved.some((item) => item.id === team.id));
      let description = "Der Agent wird entfernt. Chat-Verlauf, Memory und Routine werden dabei gelöscht.";
      if (affected.length > 0) {
        description += ` Betroffene Teams: ${affected.map((team) => team.name).join(", ")}.`;
        if (survivingLeadTeams.length > 0) {
          description += ` In ${survivingLeadTeams.map((team) => team.name).join(", ")} übernimmt ein anderes Mitglied die Team-Leitung; Team-Chat und Board bleiben möglichst erhalten.`;
        }
        if (dissolved.length > 0) {
          description += ` Teams ohne weitere Mitglieder werden samt Team-Chat und Board gelöscht: ${dissolved.map((team) => team.name).join(", ")}.`;
        }
      }
      description += " Das lässt sich nicht rückgängig machen.";
      const confirmed = await Dialog.ConfirmAsync({
        title: `„${agent.name}“ löschen?`,
        body: description,
        confirmLabel: "Löschen",
        destructive: true,
      });
      if (!confirmed) return;
      await rpcCall("remove", { id: agent.id });
      clearMark(agent.id);
      await refresh(false);
      onDeleted?.();
      toast("Agent gelöscht", agent.name, "success");
    });
  }

  async function toggleRoutinePaused(agent: AgentView) {
    const automationID = agent.routine?.automationId;
    if (!automationID) return;
    await withBusy(agent.id, async () => {
      const action = agent.routine?.status === "paused" ? "resume" : "pause";
      const res = await Server.RequestAsync(
        "POST",
        `/api/experimental/automation/${encodeURIComponent(automationID)}/${action}`,
        {},
        { server: "local" },
      );
      if (!res.ok) {
        const body = res.json as any;
        const message = body?.message || body?.error || res.error || res.text || `Automation konnte nicht ${action === "pause" ? "pausiert" : "fortgesetzt"} werden.`;
        throw new Error(typeof message === "string" ? message : JSON.stringify(message));
      }
      await refresh(false);
    });
  }

  async function importAgent() {
    state.error = null;
    try {
      const picked = await Workspace.PickFileAsync({ title: "Agent-Datei importieren", extensions: ["json"] });
      if (!picked || picked.length === 0) return;
      const created = await rpcCall<AgentView>("importFile", { path: picked[0] });
      await refresh(false);
      toast("Agent importiert", created.name, "success");
    } catch (err) {
      setError(err);
    }
  }

  async function openTeamChat(team: TeamView) {
    await withBusy(`team:${team.id}`, async () => {
      const res = await rpcCall<{ sessionID: string; directory: string }>("teamSession", { id: team.id });
      openTab(res.sessionID);
      clearMark(`team:${team.id}`);
      await refresh(false);
    });
  }

  async function runTeamNow(team: TeamView) {
    await withBusy(`team:${team.id}`, async () => {
      const prompt = team.goal?.trim() || `Arbeite als Team „${team.name}“ an eurem gemeinsamen Ziel und liefere ein Gesamtergebnis.`;
      const res = await rpcCall<{ sessionID: string; directory: string }>("runTeam", { id: team.id, prompt });
      openTab(res.sessionID);
      clearMark(`team:${team.id}`);
      await refresh(false);
      toast(`${team.emoji} Team „${team.name}“`, "Team-Lauf gestartet.");
    });
  }

  async function stopTeamNow(team: TeamView) {
    try {
      await rpcCall("stopTeam", { id: team.id });
      toast(`${team.emoji} Team „${team.name}“`, "Team-Lauf gestoppt.");
      await refresh(false);
    } catch (err) {
      setError(err);
    }
  }

  async function removeTeam(team: TeamView, onDeleted?: () => void) {
    await withBusy(`team:${team.id}`, async () => {
      const confirmed = await Dialog.ConfirmAsync({
        title: `Team „${team.name}“ löschen?`,
        body: "Das Team, sein Team-Board und sein Team-Chat werden gelöscht. Die Mitglieder-Agenten bleiben bestehen. Das lässt sich nicht rückgängig machen.",
        confirmLabel: "Löschen",
        destructive: true,
      });
      if (!confirmed) return;
      await rpcCall("removeTeam", { id: team.id });
      clearMark(`team:${team.id}`);
      await refresh(false);
      onDeleted?.();
      toast("Team gelöscht", team.name, "success");
    });
  }

  // ---------- context menus ----------

  async function openAgentMenu(agent: AgentView, anchorKey: string) {
    const items: MenuEntry[] = [
      { id: "open", title: "Chat öffnen", icon: "comment" },
      { id: "new-chat", title: "Neuer Chat", icon: "new-session" },
    ];
    if ((agent.previousSessions?.length ?? 0) > 0) {
      items.push({ id: "old-chats", title: `Frühere Chats (${agent.previousSessions.length})`, icon: "clock" });
    }
    items.push(
      { id: "details", title: "Details", icon: "info" },
      { id: "run", title: "Jetzt ausführen", icon: "bolt" },
    );
    if (agent.routine?.automationId && agent.routine.status !== "missing") {
      items.push({
        id: "toggle-routine",
        title: agent.routine.status === "paused" ? "Routine fortsetzen" : "Routine pausieren",
        icon: agent.routine.status === "paused" ? "repeat" : "stop",
      });
    }
    items.push(
      { id: "duplicate", title: "Duplizieren", icon: "copy" },
      { id: "export", title: "Exportieren", icon: "download" },
      { kind: "separator" },
      { id: "delete", title: "Löschen", icon: "trash", danger: true },
    );
    const picked = await Menu.OpenAsync({ anchorKey, label: `Weitere Aktionen für ${agent.name}`, items });
    if (!picked) return;
    if (picked === "open") await openChat(agent);
    else if (picked === "new-chat") await newChat(agent);
    else if (picked === "old-chats") await openOldChats(agent);
    else if (picked === "details") editAgent(agent);
    else if (picked === "run") await runNow(agent);
    else if (picked === "toggle-routine") await toggleRoutinePaused(agent);
    else if (picked === "duplicate") await duplicateAgent(agent);
    else if (picked === "export") await exportAgent(agent);
    else if (picked === "delete") await removeAgent(agent);
  }

  async function openTeamMenu(team: TeamView, anchorKey: string) {
    const items: MenuEntry[] = [
      { id: "open", title: "Team-Chat öffnen", icon: "comment" },
      { id: "edit", title: "Bearbeiten & Team-Board", icon: "pencil-line" },
      { id: "run", title: "Jetzt ausführen", icon: "bolt" },
      { id: "stop", title: "Team stoppen", icon: "stop" },
      { kind: "separator" },
      { id: "delete", title: "Team löschen", icon: "trash", danger: true },
    ];
    const picked = await Menu.OpenAsync({ anchorKey, label: `Weitere Aktionen für Team ${team.name}`, items });
    if (!picked) return;
    if (picked === "open") await openTeamChat(team);
    else if (picked === "edit") await editTeam(team);
    else if (picked === "run") await runTeamNow(team);
    else if (picked === "stop") await stopTeamNow(team);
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
        title: `${team.emoji} Team „${team.name}“ ist fertig`,
        body: "Das Team hat seinen Lauf abgeschlossen.",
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
      title: `${agent.emoji} ${agent.name} ist fertig`,
      body: "Der Agent hat seinen Lauf abgeschlossen.",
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
    const team = teamForSession(sessionID);
    if (team) {
      markAgent(`team:${team.id}`, "error");
      Notifications.Notify({
        title: `${team.emoji} Team „${team.name}“: Fehler`,
        body: String(data?.error?.message ?? "Der Team-Lauf ist fehlgeschlagen."),
        sessionId: sessionID,
        server: event.serverId,
        variant: "error",
        id: `as-team-fail-${eventKey(event)}`,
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
    markAgent(agent.id, "error");
    Notifications.Notify({
      title: `${agent.emoji} ${agent.name}: Fehler`,
      body: String(data?.error?.message ?? "Der Lauf ist fehlgeschlagen."),
      sessionId: sessionID,
      server: event.serverId,
      variant: "error",
      id: `as-fail-${eventKey(event)}`,
    });
    notify();
    void refresh(false);
  });

  Server.OnEvent("permission.asked", { server: "local" }).Connect((event) => {
    void handlePermissionAsked({
      event: event as any,
      serverID: event.serverId,
      teams: () => state.teams,
      agents: () => state.agents,
      refresh: () => refresh(false),
      getSessionTeamId: async (sessionID) => {
        try {
          const res = await Server.RequestAsync("GET", `/api/session/${encodeURIComponent(sessionID)}`, undefined, {
            server: event.serverId,
          });
          if (!res.ok) return undefined;
          const body = res.json as any;
          const metadata = body?.metadata ?? body?.data?.metadata ?? body?.session?.metadata;
          return typeof metadata?.agentSidebarTeamId === "string" ? metadata.agentSidebarTeamId : undefined;
        } catch {
          return undefined;
        }
      },
      notify: (notification: PermissionNotification) => {
        Notifications.Notify({
          title: notification.title,
          body: notification.message,
          sessionId: notification.session.id,
          server: notification.session.server,
          id: notification.id,
        });
      },
    });
  });

  agentEmojiEd.Changed.Connect(() => notify());
  teamEmojiEd.Changed.Connect(() => notify());
  Sessions.Changed.Connect(() => notify());
  Sessions.RoutedChanged.Connect(() => notify());
  Server.Connected.Connect((connected) => {
    if (connected) void refresh(false);
    notify();
  });

  // ---------- dialog ----------

  ctx.AddDialog({
    id: "skill-editor",
    title: "Eigener Skill",
    size: "normal",
    render: () =>
      ui.col({ w: "full", gap: 10, pad: 16 }, [
        ui.text("Eigener Skill", { weight: "semibold", size: 15 }),
        ui.col({ gap: 4 }, [
          ui.text("Name", { size: 12, color: "text-weak" }),
          ui.field({ editor: skillNameEd, placeholder: "z. B. Quellen-Check", w: "full" }),
        ]),
        ui.col({ gap: 4 }, [
          ui.text("ID (optional)", { size: 12, color: "text-weak" }),
          ui.field({ editor: skillIdEd, placeholder: "z. B. quellen-check", w: "full" }),
        ]),
        ui.col({ gap: 4 }, [
          ui.text("Beschreibung", { size: 12, color: "text-weak" }),
          ui.field({ editor: skillDescEd, placeholder: "Wann soll der Agent diesen Skill nutzen?", w: "full" }),
        ]),
        ui.col({ gap: 4 }, [
          ui.text("Inhalt", { size: 12, color: "text-weak" }),
          ui.field({ editor: skillContentEd, placeholder: "Anleitung, Checkliste oder Regeln …", multiline: true, w: "full" }),
        ]),
        ui.row({ w: "full", gap: 8, justify: "end" }, [
          ui.button({ text: "Abbrechen", variant: "neutral", onPress: () => Dialog.Close() }),
          ui.button({ text: "Übernehmen", variant: "contrast", onPress: () => saveSkillDialog() }),
        ]),
      ]),
  });

  // ---------- rendering helpers ----------

  function safeText(value: string | undefined | null, fallback = ""): string {
    return typeof value === "string" && value.trim() ? value : fallback;
  }

  function avatarNode(emoji: string, color: string, avatarId: string | null | undefined, size: number): UiNode {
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
        },
        [ui.icon(`avatar-${def.id}`, { size: Math.round(size * 0.92) })],
      );
    }
    return ui.frame(
      {
        w: size,
        h: size,
        center: true,
        radius: Math.round(size * 0.24),
        fill: hexColor(color, "24"),
        border: hexColor(color, "55"),
        borderWidth: 1,
        shrink: false,
      },
      [ui.text(emoji || "🤖", { size: Math.round(size * 0.5) })],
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

  function section(title: string, children: (UiNode | null | undefined | false)[], hint?: string): UiNode {
    const body: (UiNode | null | undefined | false)[] = [ui.text(title, { weight: "semibold", size: 13 })];
    if (hint) body.push(ui.text(hint, { size: 11, color: "text-weaker", wrap: true }));
    body.push(...children);
    return ui.frame({ w: "full", fill: "surface-1", border: "border-weak", borderWidth: 1, radius: 10, pad: 12, gap: 8 }, body);
  }

  function labeled(label: string, control: UiNode, hint?: string): UiNode {
    return ui.col({ w: "full", gap: 4 }, [
      ui.text(label, { size: 12, weight: "medium", color: "text-weak" }),
      control,
      ...(hint ? [ui.text(hint, { size: 11, color: "text-weaker", wrap: true })] : []),
    ]);
  }

  function infoNote(text: string): UiNode {
    return ui.box({ w: "full", fill: "surface-2", border: "border-weak", borderWidth: 1, radius: 8, px: 10, py: 8 }, [
      ui.text(text, { size: 11, color: "text-weak", wrap: true }),
    ]);
  }

  function errorBanner(message: string | null = state.error): UiNode | null {
    if (!message) return null;
    return ui.box({ w: "full", fill: "status-danger-bg", border: "status-danger", borderWidth: 1, radius: 8, px: 10, py: 8 }, [
      ui.text(message, { size: 12, color: "status-danger-strong", wrap: true }),
    ]);
  }

  function boardErrorBanner(): UiNode | null {
    if (!state.boardError || state.boardError === state.error) return null;
    return errorBanner(state.boardError);
  }

  function header(title: string, count: number | undefined, actions: UiNode[], back?: () => void): UiNode {
    const left: UiNode[] = [];
    if (back) {
      left.push(ui.iconButton({ icon: "arrow-left", label: "Zurück", variant: "ghost-muted", size: "small", onPress: back }));
    } else {
      left.push(ui.icon(state.tab === "agents" && state.view.mode === "list" ? "brain" : "sessions-stack", { size: 18 }));
    }
    left.push(ui.text(title, { weight: "semibold", size: 15 }));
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
          label: `Farbe ${color}`,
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
          radius: 10,
          fill: selected ? "surface-1" : "accent-subtle",
          border: selected ? "border-weak" : "accent",
          borderWidth: selected ? 1 : 2,
          role: "button",
          label: "Emoji verwenden",
          help: "Emoji verwenden",
          onPress: () => onPick(null),
        },
        [ui.text(emoji || "🤖", { size: 22 })],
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
            label: `Avatar ${avatar.name}`,
            help: avatar.name,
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

  function renderAgentsList(): UiNode {
    if (!state.loaded) {
      if (state.error) {
        return ui.col({ w: "full", grow: 1, justify: "center", gap: 10, px: 16 }, [
          errorBanner(),
          ui.button({ text: "Erneut laden", icon: "refresh", size: "small", variant: "neutral", onPress: () => void refresh(true) }),
        ]);
      }
      return ui.col({ w: "full", grow: 1, center: true, gap: 8 }, [ui.loader({ size: 20 }), ui.text("Lade Agenten …", { size: 12, color: "text-weak" })]);
    }
    if (state.agents.length === 0) {
      return ui.col({ w: "full", grow: 1, center: true, gap: 10, pad: 24 }, [
        ui.text("🧩", { size: 32 }),
        ui.text("Noch keine Agenten", { weight: "semibold", size: 14 }),
        ui.text("Erstelle deinen ersten Agenten aus einer durchdachten Vorlage oder ganz frei.", {
          size: 12,
          color: "text-weak",
          textAlign: "center",
        }),
        ui.button({ text: "Neuer Agent", icon: "plus", variant: "contrast", onPress: () => startNew() }),
      ]);
    }
    const cards = state.agents.map((agent) => {
      const status = statusOf(agent);
      const routine = routineSummary(agent);
      const skillCount = (agent.customSkills?.length ?? 0) + agent.skills.length;
      const metaParts = [status.label];
      if (agent.repairTxId) metaParts.push(`Reparatur nötig (${agent.repairTxId})`);
      if (routine) metaParts.push(routine);
      if (skillCount > 0) metaParts.push(`${skillCount} Skill${skillCount === 1 ? "" : "s"}`);
      return ui.frame(
        {
          key: agent.id,
          w: "full",
          fill: "surface-1",
          border: "border-weak",
          borderWidth: 1,
          radius: 10,
          pad: 10,
          gap: 8,
          hover: "surface-hover",
        },
        [
          ui.row({ w: "full", gap: 10, align: "center" }, [
            ui.box({ role: "button", label: `${agent.name} öffnen`, onPress: () => void openChat(agent), shrink: false }, [
              avatarNode(agent.emoji, agent.color, agent.avatar, 52),
            ]),
            ui.col({ gap: 2, grow: 1, minW: 0 }, [
              ui.row({ gap: 6, align: "center" }, [
                ui.text(agent.name, { weight: "semibold", size: 14, truncate: true, grow: 1 }),
                statusBadge(status),
              ]),
              ui.text(safeText(agent.description, "Kein Beschreibungstext hinterlegt."), {
                size: 12,
                color: "text-weak",
                maxLines: 2,
              }),
              ui.text(metaParts.join(" · "), { size: 11, color: "text-weaker", truncate: true }),
            ]),
          ]),
          ui.row({ w: "full", gap: 6, align: "center", wrap: true }, [
            ui.button({ text: "Details", icon: "info", size: "small", variant: "ghost-muted", onPress: () => editAgent(agent) }),
            ui.button({ text: "Neuer Chat", icon: "new-session", size: "small", variant: "ghost-muted", onPress: () => void newChat(agent) }),
            ui.iconButton({
              icon: "bolt",
              label: `${agent.name} jetzt ausführen`,
              variant: "ghost-muted",
              size: "small",
              disabled: state.busyId === agent.id,
              onPress: () => void runNow(agent),
            }),
            ui.spacer(),
            ui.button({
              key: `agent-menu-${agent.id}`,
              text: "Mehr",
              size: "small",
              variant: "ghost-muted",
              menuTrigger: true,
              onPress: () => void openAgentMenu(agent, `agent-menu-${agent.id}`),
            }),
          ]),
        ],
      );
    });
    return ui.col({ w: "full", gap: 8, px: 12, py: 10 }, [errorBanner(), ...cards]);
  }

  function renderTeamsList(): UiNode {
    if (!state.loaded) {
      if (state.error) {
        return ui.col({ w: "full", grow: 1, justify: "center", gap: 10, px: 16 }, [
          errorBanner(),
          ui.button({ text: "Erneut laden", icon: "refresh", size: "small", variant: "neutral", onPress: () => void refresh(true) }),
        ]);
      }
      return ui.col({ w: "full", grow: 1, center: true, gap: 8 }, [ui.loader({ size: 20 }), ui.text("Lade Teams …", { size: 12, color: "text-weak" })]);
    }
    if (state.teams.length === 0) {
      return ui.col({ w: "full", grow: 1, center: true, gap: 10, pad: 24 }, [
        ui.text("👥", { size: 32 }),
        ui.text("Noch keine Teams", { weight: "semibold", size: 14 }),
        ui.text("Gruppiere mehrere Agenten zu einem Team mit Lead, gemeinsamem Team-Board und Absprachen.", {
          size: 12,
          color: "text-weak",
          textAlign: "center",
        }),
        ui.button({ text: "Neues Team", icon: "plus", variant: "contrast", onPress: () => startNewTeam() }),
      ]);
    }
    const rows = state.teams.map((team) => {
      const status = teamStatusOf(team);
      const lead = state.agents.find((item) => item.id === team.leadID);
      const members = team.memberIDs
        .map((id) => state.agents.find((item) => item.id === id))
        .filter((item): item is AgentView => !!item);
      return ui.frame(
        {
          key: team.id,
          w: "full",
          fill: "surface-1",
          border: "border-weak",
          borderWidth: 1,
          radius: 10,
          pad: 10,
          gap: 8,
          hover: "surface-hover",
        },
        [
          ui.row({ w: "full", gap: 10, align: "start" }, [
            ui.box({ role: "button", label: `Team ${team.name} öffnen`, onPress: () => void openTeamChat(team), shrink: false }, [
              ui.frame(
                { w: 44, h: 44, center: true, radius: 10, fill: hexColor(team.color, "24"), border: hexColor(team.color, "55"), borderWidth: 1 },
                [ui.text(team.emoji || "👥", { size: 21 })],
              ),
            ]),
            ui.col({ gap: 4, grow: 1, minW: 0 }, [
              ui.row({ gap: 6, align: "center" }, [ui.text(team.name, { weight: "semibold", size: 14, truncate: true, grow: 1 }), statusBadge(status)]),
              ...(team.description || team.goal
                ? [ui.text(team.description || team.goal, { size: 12, color: "text-weak", maxLines: 2 })]
                : []),
              ui.row({ gap: 4, wrap: true }, [
                ...(lead ? [ui.badge({ text: `👑 Lead: ${lead.name}`, variant: "accent" })] : []),
                ui.badge({ text: `${members.length} Mitglied${members.length === 1 ? "" : "er"}`, variant: "neutral" }),
              ]),
              ui.row({ gap: 8, wrap: true }, members.map((member) => ui.row({ key: member.id, gap: 4, align: "center" }, [avatarNode(member.emoji, member.color, member.avatar, 18), ui.text(member.name, { size: 11, color: "text-weak" })]))),
            ]),
          ]),
          ui.row({ w: "full", gap: 6, align: "center" }, [
            ui.iconButton({
              icon: "bolt",
              label: `Team ${team.name} jetzt ausführen`,
              variant: "ghost-muted",
              size: "small",
              disabled: state.busyId === `team:${team.id}`,
              onPress: () => void runTeamNow(team),
            }),
            ui.iconButton({ icon: "pencil-line", label: `Team ${team.name} bearbeiten`, variant: "ghost-muted", size: "small", onPress: () => void editTeam(team) }),
            ui.spacer(),
            ui.button({
              key: `team-menu-${team.id}`,
              text: "Mehr",
              size: "small",
              variant: "ghost-muted",
              menuTrigger: true,
              onPress: () => void openTeamMenu(team, `team-menu-${team.id}`),
            }),
          ]),
        ],
      );
    });
    return ui.col({ w: "full", gap: 8, px: 12, py: 10 }, [errorBanner(), ...rows]);
  }

  function renderRepairs(): UiNode | null {
    if (state.repairs.length === 0) return null;
    return ui.box({ w: "full", fill: "status-warning-bg", border: "status-warning", borderWidth: 1, radius: 8, px: 10, py: 8, mb: 8 }, [
      ui.col({ gap: 4 }, [
        ui.text("Offene Reparaturfälle", { size: 12, weight: "semibold", color: "status-warning" }),
        ...state.repairs.map((repair) =>
          ui.text(`• ${repair.label}`, { key: `repair-${repair.kind}-${repair.id}`, size: 11, color: "text-weak", wrap: true }),
        ),
      ]),
    ]);
  }

  function renderListBody(): UiNode {
    const headActions: UiNode[] = [];
    if (state.tab === "agents") {
      headActions.push(ui.iconButton({ icon: "cloud-upload", label: "Agent importieren", variant: "ghost-muted", size: "small", onPress: () => void importAgent() }));
    }
    headActions.push(ui.iconButton({ icon: "refresh", label: "Aktualisieren", variant: "ghost-muted", size: "small", onPress: () => void refresh(true) }));
    if (state.tab === "agents") {
      headActions.push(ui.iconButton({ icon: "plus", label: "Neuer Agent", variant: "neutral", size: "small", onPress: () => startNew() }));
    } else {
      headActions.push(ui.iconButton({ icon: "plus", label: "Neues Team", variant: "neutral", size: "small", onPress: () => startNewTeam() }));
    }
    return ui.col({ w: "full", h: "full", grow: 1, minH: 0 }, [
      header(state.tab === "agents" ? "Agents" : "Teams", state.tab === "agents" ? state.agents.length : state.teams.length, headActions),
      ui.box({ w: "full", px: 12, pb: 6 }, [
        ui.tabs({
          items: [
            { id: "agents", label: "Agenten", badge: String(state.agents.length) },
            { id: "teams", label: "Teams", badge: String(state.teams.length) },
          ],
          value: state.tab,
          variant: "underline",
          size: "small",
          onChange: (ev: UiEvent) => switchTab(ev.value === "teams" ? "teams" : "agents"),
        }),
      ]),
      ui.col({ w: "full", grow: 1, minH: 0, scrollY: true }, [
        state.repairs.length > 0
          ? ui.box({ w: "full", px: 12, pt: 8 }, [renderRepairs()!])
          : null,
        state.tab === "agents" ? renderAgentsList() : renderTeamsList(),
      ]),
    ]);
  }

  // ---------- templates view ----------

  function renderTemplates(): UiNode {
    const groups = TEMPLATE_GROUPS.map((group) =>
      ui.col({ key: group.category, w: "full", gap: 6 }, [
        ui.row({ gap: 6, align: "center" }, [
          ui.text(group.category, { weight: "semibold", size: 12, color: "text-weak" }),
          ui.badge({ text: String(group.templates.length), variant: "subtle" }),
        ]),
        ...group.templates.map((template) => {
          const presetName = PRESETS.find((preset) => preset.id === template.agent.preset)?.name ?? template.agent.preset;
          const meta = `Rechte: ${presetName}${template.agent.customSkills.length > 0 ? ` · ${template.agent.customSkills.length} eigener Skill` : ""}${template.agent.routine ? " · Routine vorbereitet" : ""}`;
          return ui.frame(
            {
              key: template.id,
              w: "full",
              fill: "surface-1",
              border: "border-weak",
              borderWidth: 1,
              radius: 10,
              pad: 10,
              gap: 8,
              hover: "surface-hover",
              role: "button",
              label: `Vorlage ${template.name}`,
              onPress: () => startFromTemplate(template),
            },
            [
              ui.row({ w: "full", gap: 10, align: "start" }, [
                avatarNode(template.emoji, template.color, template.agent.avatar, 42),
                ui.col({ gap: 2, grow: 1, minW: 0 }, [
                  ui.text(template.name, { weight: "semibold", size: 13 }),
                  ui.text(template.tagline, { size: 12, color: "text-base" }),
                  ui.text(template.description, { size: 11, color: "text-weak", maxLines: 3 }),
                  ui.text(meta, { size: 10, color: "text-weaker", wrap: true }),
                ]),
              ]),
            ],
          );
        }),
      ]),
    );
    return ui.col({ w: "full", h: "full" }, [
      header("Vorlage wählen", undefined, [], backToList),
      ui.col({ w: "full", grow: 1, minH: 0, scrollY: true, px: 12, py: 10, gap: 12 }, [
        errorBanner(),
        ui.text("Jede Vorlage ist ein durchdachter Startpunkt mit eigener Rolle, passendem Skillset, sinnvollen Rechten und optionaler Routine. Du kannst danach alles anpassen.", {
          size: 12,
          color: "text-weak",
          wrap: true,
        }),
        ...groups,
      ]),
    ]);
  }

  // ---------- agent editor ----------

  function renderAgentEditor(): UiNode {
    const draft = state.draft;
    if (!draft) return renderListBody();
    const isNew = state.view.mode === "edit" && state.view.isNew;
    const selectedModel = draftModelOption();
    const modelKey = draft.model ? `${draft.model.providerID}/${draft.model.id}` : "";
    const modelOptions = [
      { value: "", label: "Standard / vom System erben" },
      ...state.meta.models.map((model) => ({ value: `${model.providerID}/${model.id}`, label: `${model.name} · ${model.providerID}` })),
    ];
    const variantOptions = [
      { value: "", label: "Standard-Variante des Modells" },
      ...(selectedModel?.variants ?? []).map((variant) => ({ value: variant, label: variant })),
    ];
    const routineSelectValue = routinePresetId();
    const routineTriggerOptions = [
      ...CRON_PRESETS.filter((preset) => preset.id !== "custom-cron").map((preset) => ({
        value: preset.id,
        label: preset.label,
      })),
      { value: "custom-every", label: "Benutzerdefiniertes Intervall" },
      { value: "custom-cron", label: "Benutzerdefinierter Cron-Ausdruck" },
    ];
    const originalRoutine = state.agents.find((item) => item.id === state.editingId)?.routine;

    const customPermissionsNode =
      draft.preset === "custom"
        ? ui.col(
            { w: "full", gap: 6 },
            (Object.keys(CUSTOM_LABELS) as (keyof CustomPermissions)[]).map((key) =>
              ui.row({ key, w: "full", gap: 8, align: "center" }, [
                ui.text(CUSTOM_LABELS[key], { size: 12, grow: 1 }),
                ui.select({
                  value: draft.customPermissions[key],
                  options: EFFECT_OPTIONS.map((option) => ({ value: option.value, label: option.label })),
                  onChange: (ev: UiEvent) => updateCustomPermissions(key, (ev.value === "allow" || ev.value === "deny" ? ev.value : "ask") as Effect),
                }),
              ]),
            ),
          )
        : null;

    let routineStatus: UiNode | null = null;
    if (originalRoutine) {
      const text =
        originalRoutine.status === "paused"
          ? "Routine ist pausiert."
          : originalRoutine.status === "missing"
            ? "Routine-Verknüpfung nicht gefunden – beim Speichern wird sie neu angelegt."
            : originalRoutine.status === "unknown"
              ? "Routine-Status derzeit nicht abfragbar – bitte aktualisieren, bevor du speicherst."
              : `Routine aktiv${originalRoutine.nextDueAt ? ` · Nächster Lauf: ${formatDateTime(originalRoutine.nextDueAt)}` : ""}`;
      routineStatus = ui.text(text, { size: 11, color: "text-weaker", wrap: true });
    }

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
        : ui.text("Keine globalen Skills gefunden. Du kannst eigene Skills anlegen.", { size: 11, color: "text-weaker" });

    const customSkillsNode =
      draft.customSkills.length > 0
        ? ui.col(
            { w: "full", gap: 6 },
            draft.customSkills.map((skill, index) =>
              ui.frame(
                { key: `custom-skill-${index}`, w: "full", fill: "surface-2", border: "border-weak", borderWidth: 1, radius: 8, pad: 8, gap: 6 },
                [
                  ui.row({ w: "full", gap: 6, align: "center" }, [
                    ui.col({ gap: 1, grow: 1, minW: 0 }, [
                      ui.text(skill.name || `Skill ${index + 1}`, { size: 12, weight: "semibold", truncate: true }),
                      ui.text(skill.id || "(ID wird automatisch vergeben)", { size: 10, color: "text-weaker", mono: true, truncate: true }),
                    ]),
                    ui.iconButton({ icon: "pencil-line", label: "Skill bearbeiten", variant: "ghost-muted", size: "small", onPress: () => openSkillDialog(index) }),
                    ui.iconButton({ icon: "trash", label: "Skill entfernen", variant: "ghost-muted", size: "small", onPress: () => removeCustomSkill(index) }),
                  ]),
                  ...(skill.description ? [ui.text(skill.description, { size: 11, color: "text-weak", maxLines: 2 })] : []),
                ],
              ),
            ),
          )
        : null;

    const routineNode = draft.routine
      ? ui.col({ w: "full", gap: 8 }, [
          ui.row({ w: "full", gap: 8, align: "center" }, [
            ui.text("Automatisch nach Zeitplan ausführen", { size: 13, grow: 1 }),
            ui.switch({ checked: draft.routine.enabled === true, onChange: (ev: UiEvent) => setRoutineEnabled(!!ev.checked) }),
          ]),
          ui.text("Der Agent führt seinen Auftrag selbstständig aus und meldet sich, wenn er fertig ist oder deine Freigabe braucht.", {
            size: 11,
            color: "text-weaker",
            wrap: true,
          }),
          labeled(
            "Zeitplan",
            ui.select({
              value: routineSelectValue,
              options: routineTriggerOptions,
              onChange: (ev: UiEvent) => setRoutineTriggerPreset(ev.value ?? "daily-9"),
            }),
          ),
          routineSelectValue === "custom-every"
            ? ui.col({ w: "full", gap: 4 }, [
                ui.field({ editor: routineEveryEd, placeholder: "z. B. 2 hours oder 30 minutes", size: "small", w: "full" }),
                ui.text("Intervall im Format Zahl + Einheit (z. B. „2 hours“, „30 minutes“).", {
                  size: 11,
                  color: "text-weaker",
                  wrap: true,
                }),
              ])
            : null,
          routineSelectValue === "custom-cron"
            ? ui.col({ w: "full", gap: 4 }, [
                ui.field({ editor: routineCronEd, placeholder: "Cron-Ausdruck, z. B. 30 8 * * 1-5", size: "small", w: "full" }),
                ui.text("Format: Minute Stunde Tag Monat Wochentag (z. B. „0 9 * * 1-5“ = werktags 09:00).", { size: 11, color: "text-weaker", wrap: true }),
              ])
            : null,
          labeled("Auftrag bei jedem Lauf", ui.field({ editor: routinePromptEd, multiline: true, w: "full" })),
          routineStatus,
          ui.button({ text: "Routine entfernen", size: "small", variant: "ghost-muted", icon: "trash", onPress: () => removeRoutine() }),
        ])
      : ui.col({ w: "full", gap: 6 }, [
          ui.row({ w: "full", gap: 8, align: "center" }, [
            ui.text("Automatisch nach Zeitplan ausführen", { size: 13, grow: 1 }),
            ui.switch({ checked: false, onChange: (ev: UiEvent) => setRoutineEnabled(!!ev.checked) }),
          ]),
          ui.button({ text: "Routine hinzufügen", size: "small", variant: "neutral", icon: "clock", onPress: () => addRoutine() }),
        ]);

    return ui.col({ w: "full", h: "full" }, [
      header(isNew ? "Neuer Agent" : "Agent bearbeiten", undefined, [], backToList),
      ui.col({ w: "full", grow: 1, minH: 0, scrollY: true, px: 12, py: 10, gap: 10 }, [
        errorBanner(),
        boardErrorBanner(),
        section("Allgemein", [
          ui.row({ w: "full", gap: 10, align: "center" }, [
            avatarNode(agentEmojiEd.Text(), draft.color, draft.avatar, 52),
            ui.col({ gap: 4, grow: 1, minW: 0 }, [ui.text("Name", { size: 12, color: "text-weak" }), ui.field({ editor: agentNameEd, placeholder: "z. B. Recherche-Bote", w: "full" })]),
          ]),
          labeled("Emoji", ui.field({ editor: agentEmojiEd, placeholder: "🤖", w: 110 })),
          labeled("Farbe", colorPalette(draft.color, (color) => updateDraft({ color }))),
          labeled(
            "Avatar",
            avatarChoices(agentEmojiEd.Text(), draft.color, draft.avatar, (avatar) => updateDraft({ avatar })),
            "Animierter SVG-Avatar – jeder Avatar hat eine eigene Bewegung. Wähle das Emoji, um nur das Emoji zu verwenden.",
          ),
          labeled("Kurzbeschreibung", ui.field({ editor: agentDescEd, placeholder: "Was macht dieser Agent in einem Satz?", w: "full" })),
        ]),
        section(
          "Aufgabe & Rolle",
          [
            labeled("Aufgabe / System-Prompt", ui.field({ editor: agentTaskEd, multiline: true, w: "full", placeholder: "Du bist ein … Vorgehen: … Ausgabe: …" })),
            labeled("Auftrag für „Jetzt ausführen“", ui.field({ editor: agentRunPromptEd, multiline: true, w: "full" }), "Diese Nachricht wird an den Agenten geschickt, wenn du auf den Blitz-Button klickst."),
          ],
          "Das ist die Aufgabe und Arbeitsanweisung des Agenten (System-Prompt). Beschreibe Rolle, Vorgehen, Regeln und gewünschtes Ergebnis.",
        ),
        section("Modell & Arbeitsordner", [
          labeled(
            "Modell",
            ui.select({
              value: modelKey,
              options: modelOptions,
              onChange: (ev: UiEvent) => setModel(ev.value ?? ""),
            }),
          ),
          draft.model && !selectedModel ? ui.text(`Aktuell gewählt: ${draft.model.providerID}/${draft.model.id}`, { size: 11, color: "text-weaker" }) : null,
          selectedModel && selectedModel.variants.length > 0
            ? labeled(
                "Denk-Variante",
                ui.select({
                  value: draft.model?.variant ?? "",
                  options: variantOptions,
                  onChange: (ev: UiEvent) => setVariant(ev.value ?? ""),
                }),
              )
            : null,
          labeled(
            "Arbeitsordner",
            ui.row({ w: "full", gap: 6, align: "center" }, [
              ui.field({ editor: agentDirectoryEd, placeholder: baseDirectory(), size: "small", w: "full", grow: 1 }),
              ui.iconButton({ icon: "folder", label: "Arbeitsordner wählen", variant: "neutral", size: "small", onPress: () => void pickAgentDirectory() }),
            ]),
            "Der Agent arbeitet in diesem Ordner. Neue Chats werden dort angelegt.",
          ),
        ]),
        section("Skillset", [
          ui.text("Vorhandene OpenCode-Skills", { size: 12, weight: "medium", color: "text-weak" }),
          skillsNode,
          ui.text("Eigene Skills nur für diesen Agenten", { size: 12, weight: "medium", color: "text-weak" }),
          customSkillsNode,
          ui.row({ w: "full" }, [
            ui.button({ text: "Eigenen Skill hinzufügen", icon: "plus", size: "small", variant: "neutral", onPress: () => openSkillDialog(-1) }),
          ]),
        ]),
        section("Rechte", [
          ui.select({
            value: draft.preset,
            options: PRESETS.map((preset) => ({ value: preset.id, label: `${preset.emoji} ${preset.name}` })),
            onChange: (ev: UiEvent) => updateDraft({ preset: (ev.value ?? "balanced") as PresetId }),
          }),
          ui.text(PRESET_DESCRIPTIONS[draft.preset], { size: 11, color: "text-weaker", wrap: true }),
          draft.preset === "autonomous"
            ? infoNote(
                "🛡️ Schutzgeländer sind fest aktiv: Zugriff außerhalb des Arbeitsordners, Secrets (.env, Keys), destruktive Befehle (rm, sudo, Force-Push, git reset --hard …) und Außenwirkungen (posten, senden, veröffentlichen, kaufen) fragen weiterhin nach.",
              )
            : null,
          customPermissionsNode,
        ]),
        section("Memory", [
          ui.field({ editor: agentMemoryEd, multiline: true, mono: true, w: "full" }),
        ], "Dauerhaftes Gedächtnis dieses Agenten (memory/<agent-id>.md). Es wird bei jedem Lauf automatisch geladen. Der Agent kann es selbst über das Tool agent_sidebar_memory lesen und ergänzen."),
        section("Routine", [routineNode]),
      ]),
      ui.divider(),
      ui.row({ w: "full", px: 12, py: 10, gap: 8, align: "center" }, [
        ui.button({ text: "Speichern", variant: "contrast", loading: state.saving, disabled: state.saving, onPress: () => saveDraft() }),
        ui.button({ text: "Abbrechen", variant: "neutral", disabled: state.saving, onPress: () => backToList() }),
        ui.spacer(),
        !isNew
          ? ui.button({
              text: "Löschen",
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
      ]),
    ]);
  }

  // ---------- team editor ----------

  function renderTeamEditor(): UiNode {
    const draft = state.teamDraft;
    if (!draft) return renderListBody();
    const isNew = state.view.mode === "team-edit" && state.view.isNew;
    const memberOptions = draft.memberIDs
      .map((id) => state.agents.find((agent) => agent.id === id))
      .filter((agent): agent is AgentView => !!agent);
    const leadOptions = [
      { value: "", label: "Kein Lead gewählt" },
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
        : ui.text("Es gibt noch keine Agenten. Lege zuerst Agenten an.", { size: 11, color: "text-weaker" });

    return ui.col({ w: "full", h: "full" }, [
      header(isNew ? "Neues Team" : "Team bearbeiten", undefined, [], backToList),
      ui.col({ w: "full", grow: 1, minH: 0, scrollY: true, px: 12, py: 10, gap: 10 }, [
        errorBanner(),
        boardErrorBanner(),
        section("Allgemein", [
          ui.row({ w: "full", gap: 10, align: "center" }, [
            ui.frame(
              { w: 52, h: 52, center: true, radius: 12, fill: hexColor(draft.color, "24"), border: hexColor(draft.color, "55"), borderWidth: 1, shrink: false },
              [ui.text(teamEmojiEd.Text() || "👥", { size: 25 })],
            ),
            ui.col({ gap: 4, grow: 1, minW: 0 }, [ui.text("Teamname", { size: 12, color: "text-weak" }), ui.field({ editor: teamNameEd, placeholder: "z. B. Recherche-Team", w: "full" })]),
          ]),
          labeled("Emoji", ui.field({ editor: teamEmojiEd, placeholder: "👥", w: 110 })),
          labeled("Farbe", colorPalette(draft.color, (color) => updateTeamDraft({ color }))),
          labeled("Kurzbeschreibung", ui.field({ editor: teamDescEd, placeholder: "Wofür ist dieses Team da?", w: "full" })),
          labeled(
            "Teamziel / Standardauftrag",
            ui.field({ editor: teamGoalEd, multiline: true, w: "full", placeholder: "z. B. Recherchiere wöchentlich Branchennews und erstelle eine kompakte Übersicht mit Quellen." }),
            "Dieses Ziel bekommt das Team, wenn du auf „Jetzt ausführen“ klickst. Im Team-Chat kannst du jederzeit eigene Aufträge schreiben.",
          ),
          labeled(
            "Arbeitsordner",
            ui.row({ w: "full", gap: 6, align: "center" }, [
              ui.field({ editor: teamDirectoryEd, placeholder: baseDirectory(), size: "small", w: "full", grow: 1 }),
              ui.iconButton({ icon: "folder", label: "Arbeitsordner wählen", variant: "neutral", size: "small", onPress: () => void pickTeamDirectory() }),
            ]),
            "Der Team-Chat läuft in diesem Ordner.",
          ),
        ]),
        section("Mitglieder & Lead", [
          ui.text("Wähle die Agenten aus, die im Team zusammenarbeiten sollen. Der Lead koordiniert, verteilt Teilaufgaben und fasst Ergebnisse zusammen.", {
            size: 11,
            color: "text-weaker",
            wrap: true,
          }),
          memberNode,
          labeled(
            "Team-Lead",
            ui.select({
              value: draft.leadID ?? "",
              options: leadOptions,
              disabled: draft.memberIDs.length === 0,
              onChange: (ev: UiEvent) => updateTeamDraft({ leadID: ev.value || null }),
            }),
            "Der Lead nutzt seine eigenen Skills, Rechte und sein Modell und bekommt für Team-Läufe die Werkzeuge zum Delegieren, Team-Board und Team-Nachrichten. Tipp: Die Vorlage „👑 Team-Lead“ ist dafür vorbereitet.",
          ),
          infoNote(
            "👥 So arbeitet das Team: Der Lead zerlegt die Aufgabe, delegiert Teilaufgaben an die Mitglieder (jede Delegation läuft in einer isolierten temporären Session, die danach aufgeräumt wird), sammelt die Ergebnisse ein und schreibt wichtige Zwischenstände ins gemeinsame Team-Board. Du kannst das Board unten ansehen und bearbeiten. Mitglieder können sich über das Team-Protokoll Nachrichten hinterlassen.",
          ),
        ]),
        state.editingTeamId
          ? section("Team-Board", [
              ui.text("Gemeinsamer Arbeitsstand. Der Lead und die Mitglieder lesen und ergänzen es über ihre Team-Werkzeuge.", { size: 11, color: "text-weaker", wrap: true }),
              state.boardLoadState === "error"
                ? ui.row({ w: "full", gap: 8, align: "center" }, [
                    ui.text("Team-Board konnte nicht geladen werden. Bearbeiten ist erst nach erfolgreichem Laden möglich.", {
                      size: 11,
                      color: "status-danger",
                      wrap: true,
                      grow: 1,
                    }),
                    ui.button({ text: "Erneut laden", size: "small", variant: "neutral", icon: "refresh", onPress: () => retryTeamBoardLoad() }),
                  ])
                : null,
              ui.field({
                editor: boardEd,
                multiline: true,
                mono: true,
                w: "full",
                disabled: state.boardLoadState !== "ready",
                placeholder:
                  state.boardLoadState === "loading"
                    ? "Team-Board wird geladen …"
                    : state.boardLoadState === "error"
                      ? "Laden fehlgeschlagen – bitte erneut laden."
                      : "Das Team-Board ist noch leer. Der Lead trägt hier Zwischenstände und Ergebnisse ein.",
              }),
              ui.row({ w: "full" }, [
                ui.button({
                  text: "Team-Board speichern",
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
                    ui.text("Team-Nachrichten", { size: 12, color: "text-weak" }),
                    ui.box({ w: "full", maxH: 220, scrollY: true, fill: "surface-2", border: "border-weak", borderWidth: 1, radius: 8, pad: 8 }, [
                      ui.text(state.boardMessages, { size: 11, mono: true, selectable: true, wrap: true }),
                    ]),
                  ])
                : null,
            ])
          : null,
      ]),
      ui.divider(),
      ui.row({ w: "full", px: 12, py: 10, gap: 8, align: "center" }, [
        ui.button({ text: "Speichern", variant: "contrast", loading: state.saving, disabled: state.saving, onPress: () => saveTeamDraft() }),
        ui.button({ text: "Abbrechen", variant: "neutral", disabled: state.saving, onPress: () => backToList() }),
        ui.spacer(),
        !isNew
          ? ui.button({
              text: "Team löschen",
              variant: "danger",
              size: "small",
              icon: "trash",
              disabled: state.saving,
              onPress: () => {
                const original = state.teams.find((item) => item.id === state.editingTeamId);
                if (original) void removeTeam(original, backToList);
              },
            })
          : null,
      ]),
    ]);
  }

  function renderPanel(view: View, props: PanelProps): UiNode {
    state.panelDirectory = props.directory || "";
    return view.Memo(`agents-panel-${props.instance ?? "main"}`, `${changed.Version()}:${props.sessionId}:${props.directory}:${props.placement}:${props.active}:${props.width}:${view.dark}`, () => {
      if (state.view.mode === "templates") return renderTemplates();
      if (state.view.mode === "edit") return renderAgentEditor();
      if (state.view.mode === "team-edit") return renderTeamEditor();
      return renderListBody();
    })!;
  }

  // ---------- contributions ----------

  ctx.AddPanel({
    id: "agents",
    title: "Agents",
    icon: "brain",
    width: 400,
    mobile: { title: "Agents", order: 45, kind: "menu", icon: "brain" },
    render: (view: View, props: PanelProps) => renderPanel(view, props),
  });

  ctx.AddCommand({
    id: "open",
    title: "Agents-Panel öffnen",
    description: "Agenten-Liste und Editor neben dem Chat anzeigen",
    keywords: "agents bots agenten panel",
    group: "Agents",
    bind: "mod+alt+a",
    enabled: () => !!Sessions.Routed(),
    run: () => {
      const session = Sessions.Routed();
      if (session) {
        Layout.TogglePanel("agents", { sessionId: session.id });
        notify();
      }
    },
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
      }
    },
  });

  ctx.AddTitlebarItem({
    id: "agents",
    show: () => {
      const session = Sessions.Routed();
      return {
        label: "Agents",
        title: "Agents-Panel öffnen",
        icon: "brain",
        pressed: !!session && Layout.PanelState("agents", session.id) === "visible",
      };
    },
    run: () => {
      const session = Sessions.Routed();
      if (!session) {
        Toast.Show({ title: "Agents", description: "Öffne zuerst eine Session, um das Agents-Panel zu zeigen.", variant: "default" });
        return;
      }
      Layout.TogglePanel("agents", { sessionId: session.id });
      notify();
    },
  });

  // ---------- boot & polling ----------

  void refresh(true);

  async function pollLoop() {
    await task.wait(30);
    if (!state.saving && !state.boardSaving && !state.busyId) await refresh(false);
    void pollLoop();
  }
  void pollLoop();
});
