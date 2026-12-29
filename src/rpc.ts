import { Rpc } from "@opencode/plugin/rpc";

const objectSchema = { type: "object", additionalProperties: true } as const;

/**
 * The host replaces every thrown error with "RPC call failed". Only a declared error that the handler
 * returns reaches the caller with its message.
 */
export const RPC_FAILURE = "failed";
const method = { input: objectSchema, output: objectSchema, errors: { [RPC_FAILURE]: objectSchema } } as const;

export const Agents = Rpc.define({
  id: "agent-sidebar",
  methods: {
    list: method,
    get: method,
    save: method,
    remove: method,
    duplicate: method,
    setMemory: method,
    ensureSession: method,
    newChat: method,
    listChats: method,
    run: method,
    stop: method,
    /** Works only while loading has failed: tells whether the bots are blocked and which data files can be saved, or returns the unchanged bytes of one. */
    rawFile: method,
    exportAgent: method,
    importAgent: method,
    importFile: method,
    /** All agents and teams with memory, routines, boards and limits, as one file. */
    exportAll: method,
    /** What a file would add. `isBackup` is false for the file of a single agent. */
    previewImport: method,
    /** Adds what is in a backup and not here yet; never changes anything that is. */
    importAll: method,
    saveTeam: method,
    removeTeam: method,
    getTeamBoard: method,
    setTeamBoard: method,
    teamSession: method,
    /** Shared team group chat: messages, active/waiting members and per-member working sessions. */
    getTeamChat: method,
    /** Posts a user message to the team group chat and wakes the matching members. */
    postTeamChat: method,
    /** Opens or creates the persistent working session of one team member for inspecting tool calls. */
    teamMemberSession: method,
    runTeam: method,
    stopTeam: method,
    /** Recorded runs, newest first; optionally only those of one bot or team. */
    listRuns: method,
    /** Adds a routine to a bot, or changes the one with `routineId`. */
    saveRoutine: method,
    removeRoutine: method,
    /** Starts a routine that waits for changed files; the others are started at OpenCode. */
    startRoutine: method,
    /** Whether the automation of a routine is still its own and in the given state, asked at the host. */
    confirmRoutine: method,
    /** Limits of a bot or team and what it has used today. */
    getLimits: method,
    setLimits: method,
    /** Open approvals and forms of bots, teams and subtasks. */
    listRequests: method,
    /** MCP servers and connected services with their state, in the given folder. */
    listIntegrations: method,
    /** Answers one of these approvals with `once`, `always` or `reject`. */
    replyPermission: method,
  },
  events: {
    changed: { schema: objectSchema },
  },
});
