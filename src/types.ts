export type Effect = "allow" | "ask" | "deny";

export type Rule = {
  action: string;
  resource: string;
  effect: Effect;
};

export type PresetId = "readonly" | "review" | "cautious" | "balanced" | "autonomous" | "custom";

export type CustomPermissionKey = "read" | "edit" | "shell" | "web" | "subagent" | "skill";

export type CustomPermissions = Record<CustomPermissionKey, Effect>;

export type ModelChoice = {
  providerID: string;
  id: string;
  variant?: string;
};

export type Trigger =
  | { type: "cron"; cron: string; tz?: string }
  | { type: "every"; every: string; tz?: string }
  /** Files in the working folder have changed; watched by the plugin itself. */
  | { type: "files"; patterns: string[]; tz?: undefined };

export type RoutineInput = {
  enabled: boolean;
  trigger: Trigger;
  prompt: string;
  name?: string;
};

export type RoutineView = RoutineInput & {
  automationId: string | null;
  status?: string;
  nextDueAt?: string;
  lastRunAt?: string;
  lastOutcome?: string;
};

/** Per bot or team. */
export const MAX_ROUTINES = 20;

/** A deleted routine whose automation may still run. */
export type RemovingRoutine = { id: string; name: string; trigger: Trigger; error: string | null };

/** One of the routines of a bot or team. */
export type RoutineEntry = RoutineInput & {
  id: string;
  name: string;
  automationId: string | null;
  status: "active" | "paused" | "done" | "off" | "waiting" | "missing" | "error";
  error: string | null;
  nextDueAt?: string;
  lastRunAt?: string;
  lastOutcome?: string;
};

export type CustomSkill = {
  id: string;
  name: string;
  description: string;
  content: string;
};

export type AgentInput = {
  name: string;
  emoji: string;
  avatar?: string | null;
  color: string;
  description: string;
  task: string;
  runPrompt: string;
  model: ModelChoice | null;
  directory: string | null;
  preset: PresetId;
  customPermissions: CustomPermissions;
  /** The only MCP servers it may use; `null` or missing leaves that to its permissions. */
  mcpServers?: string[] | null;
  skills: string[];
  customSkills: CustomSkill[];
  memory: string;
  routine: RoutineInput | null;
  templateId?: string;
};

export type AgentRecord = Omit<AgentInput, "routine" | "memory"> & {
  id: string;
  created: number;
  updated: number;
  routine: (RoutineInput & { automationId?: string | null; automationName?: string }) | null;
  sessionID: string | null;
  sessionDirectory: string | null;
  previousSessions: string[];
};

export type AgentView = AgentInput & {
  id: string;
  created: number;
  updated: number;
  sessionID: string | null;
  sessionDirectory: string | null;
  previousSessions: string[];
  /** The first routine, for the editor that knows only one. */
  routine: RoutineView | null;
  routines: RoutineEntry[];
  removingRoutines?: RemovingRoutine[];
  /** The bot was saved, but not its routines. */
  routineError?: string;
  /** W49: ID of an open routine repair journal affecting this agent, if any. */
  repairTxId?: string | null;
};

export type ChatInfo = {
  id: string;
  title: string;
  created: number | null;
};

export type ModelOption = {
  providerID: string;
  id: string;
  name: string;
  variants: string[];
};

export type SkillOption = {
  id: string;
  name: string;
  description: string;
};

export type MetaView = {
  skills: SkillOption[];
  models: ModelOption[];
  defaultDirectory: string;
};

export type RepairView = {
  /** "routines": the list itself could not be read, so none are shown. */
  kind: "routine" | "routines" | "deletion" | "team" | "session" | "delegation" | "skill";
  id: string;
  label: string;
  agentId?: string;
  teamId?: string;
  txId?: string;
};

export type ListResult = {
  agents: AgentView[];
  teams: TeamView[];
  meta: MetaView;
  repairs?: RepairView[];
};

export type TeamChatMode = "all" | "mentions";

export type TeamChatMessage = {
  id: string;
  /** `"user"`, `"system"`, or the `AgentRecord.id` of the member who posted. */
  senderId: string;
  senderKind: "user" | "agent" | "system";
  senderName: string;
  senderEmoji: string;
  senderColor?: string;
  senderAvatar?: string | null;
  text: string;
  /** Member agent IDs explicitly addressed with `@Name`. */
  mentions: string[];
  created: number;
};

export type TeamChatState = {
  teamId: string;
  chatMode: TeamChatMode;
  leadID: string | null;
  messages: TeamChatMessage[];
  /** Member IDs currently working on a turn in this team chat. */
  activeMembers: string[];
  /** Member IDs scheduled to wake soon (e.g. during lead head-start). */
  waitingMembers: string[];
  /** Persistent team-chat working session per member ID, if already created. */
  memberSessions: Record<string, string>;
  /** True once automatic bot-to-bot replies paused after the burst limit. */
  pausedByLimit: boolean;
};

export type TeamInput = {
  name: string;
  emoji: string;
  color: string;
  description: string;
  goal: string;
  memberIDs: string[];
  leadID: string | null;
  /** When true, no member acts as lead in the team chat and all members are equal. */
  noLead?: boolean;
  /** `"all"` (default): all members hear messages; `"mentions"`: only `@Name`-addressed members (plus lead for user messages). */
  chatMode?: TeamChatMode;
  directory: string | null;
};

export type TeamRecord = TeamInput & {
  id: string;
  created: number;
  updated: number;
  sessionID: string | null;
  sessionDirectory: string | null;
};

export type TeamView = TeamRecord & {
  memberSessions: Record<string, string>;
  /** Persistent team-chat working session per member ID, if created. */
  teamChatSessions?: Record<string, string>;
  /** Member IDs currently working in the team chat. */
  activeMembers?: string[];
  delegationSessions: Array<{ sessionID: string; memberId: string }>;
  routines: RoutineEntry[];
  removingRoutines?: RemovingRoutine[];
};

export type RunTrigger = "manual" | "chat" | "routine" | "delegation";

export type RunOwner = {
  /** `member`: a subtask that a team lead has delegated. */
  kind: "agent" | "team" | "member";
  /** The bot that runs; for a team its lead at the start. */
  agentId: string | null;
  teamId: string | null;
  /** Name at the start, so that runs of deleted bots stay readable. */
  name: string;
};

export type RunUsage = {
  /** US dollars; many models report 0 although they are not free. */
  cost: number;
  input: number;
  output: number;
  reasoning: number;
  cacheRead: number;
  cacheWrite: number;
};

/** Missing: no limit. */
export type Limits = {
  /** Tokens newly read and written, without those from the cache. */
  runTokens?: number;
  /** US dollars, as far as the model reports a price. */
  runCost?: number;
  dayTokens?: number;
  dayCost?: number;
  dayRuns?: number;
};
export type LimitKind = keyof Limits;
/** Used today. */
export type LimitUsage = { tokens: number; cost: number; runs: number };
export type LimitsView = { limits: Limits; /** Null without a limit. */ used: LimitUsage | null; error: string | null };

export type RunInfo = RunOwner & {
  id: string;
  sessionID: string;
  /** Null when it could not be determined. */
  trigger: RunTrigger | null;
  /** The routine that has started it, if known. */
  routineId?: string;
  started: number;
  /** Null while running, or when the end was missed. */
  ended: number | null;
  outcome: "running" | "succeeded" | "failed" | "interrupted" | "unknown";
  /** Why it was interrupted: user, shutdown, superseded, inactivity or `limit-` and the kind of limit. */
  reason?: string;
  /** Kind of error, without its message. */
  error?: string;
  /** Null when it is not available; for a team without the subtasks of its members, which are runs of their own. */
  usage: RunUsage | null;
};

export type PermissionDecision = "once" | "always" | "reject";

/** A credential OpenCode uses for a service; never the credential itself. */
export type ConnectedAccount = {
  /** Only to disconnect it; `null` for an environment variable. */
  id: string | null;
  label: string;
  kind: "key" | "oauth" | "external" | "env" | null;
  /** Why it has to be renewed; `null` when it works. */
  problem: string | null;
};

export type McpServerView = {
  name: string;
  /** The name the server gives itself. */
  title: string | null;
  status: "connected" | "pending" | "disabled" | "failed" | "needs_auth" | "unknown";
  error: string | null;
  /** What to sign in to, for servers that need it. */
  integrationId: string | null;
  accounts: ConnectedAccount[];
};

/** What OpenCode is connected to in a folder. */
export type IntegrationsView = {
  servers: McpServerView[];
  serversError: string | null;
  services: Array<{ id: string; name: string; accounts: ConnectedAccount[]; problem: string | null }>;
  servicesError: string | null;
  /** Services that could be connected; most of them are model providers. */
  available: number;
};

/** Something in a chat of a bot, team or subtask that waits for the user. */
export type OpenRequest = RunOwner & {
  id: string;
  /** Where it was asked; the chat of a subagent when `subagent` is set. */
  sessionID: string;
  subagent: boolean;
  /** Working folder of that chat; null when it could not be read. */
  directory: string | null;
} & (
    | {
        type: "permission";
        action: string;
        resources: string[];
        /** What "always" would allow from then on; empty when the host offers no rule. */
        save: string[];
        message?: string;
        /** Everything the model has passed to the tool that asks; `resources` only holds parts of it. */
        input?: Array<{ name: string; value: string }>;
        /** What the host adds to the request, except the changes below. */
        metadata?: Array<{ name: string; value: string }>;
        /** Changes the approval is about, in full. */
        files?: Array<{ file: string; patch: string }>;
        /** False when something is missing here: it can then only be allowed in the chat. */
        reviewable: boolean;
        /** Stands for exactly this content; an answer only counts for the same one. */
        token: string;
      }
    | { type: "form"; title: string }
  );

export type TeamBoard = {
  board: string;
  messages: string;
};

export type RunTeamResult = RunResult;

export type RunResult = {
  sessionID: string;
  directory: string;
};

export type ExportPayload = {
  format: "opencode-agent-sidebar";
  version: 1;
  exportedAt: string;
  agent: AgentInput;
};

/** Names in a file: what it would add, what is here already, and which new ones share a name with something here. */
export type BackupPreview = { isBackup: boolean; agents: string[]; teams: string[]; known: string[]; doubled: string[] };
export type RestoreResult = { agents: number; teams: number; problems: string[] };
