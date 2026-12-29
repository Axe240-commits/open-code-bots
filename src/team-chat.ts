import { randomUUID } from "node:crypto";
import { say, serverLanguage } from "./server-i18n.js";
import type { TeamChatMessage, TeamChatMode, TeamChatState } from "./types.js";

export const MAX_TEAM_CHAT_MESSAGES = 500;
/** Automatic bot-to-bot posts allowed per user message before pausing to prevent reply loops. */
export const MAX_TEAM_CHAT_BURST = 12;
/** How long the lead hears a user message before the other members in "all" mode. */
export const DEFAULT_LEAD_HEAD_START_MS = 6_000;
const MAX_MESSAGE_LENGTH = 32_000;

export type TeamChatMember = {
  id: string;
  name: string;
  emoji: string;
  color: string;
  avatar?: string | null;
  description: string;
};

export type TeamChatTeam = {
  id: string;
  name: string;
  goal: string;
  description: string;
  chatMode: TeamChatMode;
  /** `null` when all members are equal (no lead). */
  leadID: string | null;
  members: TeamChatMember[];
};

export type MemberSessionEntry = { memberId: string; sessionID: string };

type StoredChat = {
  version: 1;
  messages: TeamChatMessage[];
  /** Last message ID read (or posted) per member agent ID. */
  cursors: Record<string, string>;
  /** Persistent working session ID per member agent ID for this team. */
  memberSessions: Record<string, string>;
};

export type TeamChatDeps = {
  readFile: (teamId: string) => Promise<string | null>;
  writeFile: (teamId: string, content: string) => Promise<void>;
  /** Returns the current team descriptor, or null when the team was removed. */
  getTeam: (teamId: string) => TeamChatTeam | null;
  /**
   * Wakes one member's persistent working session for this team.
   * `isCancelled()` becomes true when the team was stopped or deleted while this wake was in flight.
   * Must return the working session ID so completion can be matched when it goes idle.
   */
  wakeMember: (team: TeamChatTeam, member: TeamChatMember, reason: string, isCancelled: () => boolean) => Promise<string | null>;
  /** Notifies connected clients that the team chat or active state changed. */
  onChanged: (teamId: string) => void;
  now?: () => number;
  leadHeadStartMs?: number;
  maxBurst?: number;
};

const EMPTY_CHAT = (): StoredChat => ({ version: 1, messages: [], cursors: {}, memberSessions: {} });

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Finds `@Name` (or `@id`) mentions for the given team members.
 * Matches longest names first so `@Code-Erklärer` wins over `@Code`, and skips `@` inside emails/words.
 */
export function extractMentions(text: string, members: Array<{ id: string; name: string }>): string[] {
  if (!text || members.length === 0) return [];
  const candidates = members
    .flatMap((member) => {
      const list: Array<{ token: string; id: string }> = [];
      const name = member.name.trim();
      if (name) list.push({ token: name, id: member.id });
      if (member.id.trim()) list.push({ token: member.id.trim(), id: member.id });
      return list;
    })
    .sort((a, b) => b.token.length - a.token.length);

  const found = new Set<string>();
  for (const { token, id } of candidates) {
    const pattern = new RegExp(`(^|[^\\p{L}\\p{N}_])@${escapeRegex(token)}(?=$|[^\\p{L}\\p{N}_-])`, "iu");
    if (pattern.test(text)) found.add(id);
  }
  return [...found];
}

function parseStoredChat(raw: string | null): StoredChat {
  if (raw === null || !raw.trim()) return EMPTY_CHAT();
  let parsed: Partial<StoredChat> | null;
  try {
    parsed = JSON.parse(raw) as Partial<StoredChat> | null;
  } catch {
    throw new Error(say("The team chat file is damaged and could not be read."));
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) || (parsed.messages !== undefined && !Array.isArray(parsed.messages))) {
    throw new Error(say("The team chat file is damaged and could not be read."));
  }
  const messages = Array.isArray(parsed.messages)
    ? parsed.messages
        .filter((item): item is TeamChatMessage => !!item && typeof item === "object" && typeof item.id === "string" && typeof item.text === "string")
        .slice(-MAX_TEAM_CHAT_MESSAGES)
    : [];
  const cursors: Record<string, string> = {};
  if (parsed.cursors && typeof parsed.cursors === "object") {
    for (const [k, v] of Object.entries(parsed.cursors)) if (typeof v === "string") cursors[k] = v;
  }
  const memberSessions: Record<string, string> = {};
  if (parsed.memberSessions && typeof parsed.memberSessions === "object") {
    for (const [k, v] of Object.entries(parsed.memberSessions)) if (typeof v === "string" && v) memberSessions[k] = v;
  }
  return { version: 1, messages, cursors, memberSessions };
}

export function buildTeamChatInstructions(team: TeamChatTeam, member: TeamChatMember): string {
  const isLead = team.leadID === member.id;
  const roster = team.members
    .map((item) => {
      const tags = [item.id === member.id ? say("You") : null, item.id === team.leadID ? "Lead" : null].filter(Boolean).join(", ");
      const desc = item.description.trim();
      return `- @${item.name}${tags ? ` (${tags})` : ""}${desc ? ` – ${desc.slice(0, 180)}` : ""}`;
    })
    .join("\n");

  if (serverLanguage() === "en") {
    const role = isLead
      ? "You are the team lead. You hear unaddressed user messages first. Answer directly when you can, assign subtasks with @Name and say when no further response is needed."
      : team.leadID
        ? `Your lead is @${team.members.find((m) => m.id === team.leadID)?.name ?? "Lead"}. Read previous replies, take tasks addressed to @${member.name} and speak up only when you can add something important.`
        : "There is no designated lead. Work as peers and coordinate subtasks in the team chat using @Name.";
    return `You are ${member.name} in the shared team chat “${team.name}”.

Team goal: ${team.goal || team.description || "Handle requests together."}
${team.description ? `Description: ${team.description}\n` : ""}Mode: ${team.chatMode === "mentions" ? "Mentions only. Use @Name to wake another member." : "All messages. All members can read the conversation."}

Participants:
${roster}

Call \`agent_sidebar_team_chat_read\` first (action: "unread" for new messages, "history" for previous messages).
Your normal text reply in this session is invisible in the team chat. Post messages for the team or user under your own name with \`agent_sidebar_team_chat_post\` (text). Use @Name for a specific member.
Use \`agent_sidebar_team_members\` for names and roles, and \`agent_sidebar_team_board\` for longer-term notes and progress.

${role}
Avoid loops. Never post simple acknowledgements. If you have nothing new to add or the message is for someone else, end your turn silently.
Never invent other members' results. Stay within your permissions. Reply in the user's language.`;
  }
  const modeNote =
    team.chatMode === "mentions"
      ? "Modus: Nur bei @Erwähnung. Nachrichten ohne @Name wecken andere Mitglieder nicht."
      : "Modus: Alle Nachrichten. Alle Mitglieder sehen neue Nachrichten im Team-Chat.";

  const roleRules = isLead
    ? `Du bist die Leitung (Lead) dieses Teams. Du hörst neue Nachrichten vom Nutzer zuerst.
- Antworte im Team-Chat auf alles, was du direkt klären kannst.
- Übergib Teilaufgaben mit @Name (z. B. „@${team.members.find((m) => m.id !== member.id)?.name ?? "Mitglied"} prüfe bitte …“) an das passende Mitglied.
- Sage klar dazu, wenn niemand sonst antworten muss.`
    : team.leadID
      ? `Du bist Mitglied dieses Teams (Leitung: @${team.members.find((m) => m.id === team.leadID)?.name ?? "Lead"}).
- Lies zuerst, was die Leitung oder andere schon im Team-Chat geschrieben haben.
- Wiederhole keine Antworten. Übernimm Aufgaben, bei denen du mit @${member.name} angesprochen wurdest.
- Melde dich ungefragt nur, wenn du etwas Wichtiges beiträgst, das noch fehlt.`
      : `Dieses Team hat keine feste Leitung – alle Mitglieder arbeiten gleichberechtigt zusammen.
- Sprecht euch direkt im Team-Chat ab und sprecht euch bei Teilaufgaben gezielt mit @Name an.`;

  return `Du bist ${member.name} im gemeinsamen Team-Chat „${team.name}“.

Teamziel: ${team.goal || team.description || "Bearbeitet die Anfragen gemeinsam."}
${team.description ? `Beschreibung: ${team.description}\n` : ""}${modeNote}

Teilnehmer:
${roster}

Werkzeuge für den Team-Chat:
- \`agent_sidebar_team_chat_read\` (action: "unread" für ungelesene Nachrichten, "history" für den Verlauf): Rufe zuerst \`unread\` auf, um zu sehen, was neu geschrieben wurde.
- \`agent_sidebar_team_chat_post\` (text): Postet sichtbar unter deinem Namen (${member.name}) im gemeinsamen Team-Chat. Nutze \`@Name\`, um ein anderes Mitglied anzusprechen.
- \`agent_sidebar_team_members\`: Zeigt die Teilnehmerliste mit Rollen.
- \`agent_sidebar_team_board\`: Gemeinsames Team-Board für längerfristige Notizen und Zwischenstände.

Wichtige Regeln:
1. Deine normale Textantwort in dieser Sitzung sieht der Nutzer im Team-Chat NICHT – alles, was für den Nutzer oder das Team bestimmt ist, poste über \`agent_sidebar_team_chat_post\`.
2. ${roleRules}
3. Keine Endlosschleifen: Poste niemals bloße Bestätigungen („Verstanden!“, „Danke!“, „Alles klar!“). Wenn du nichts Neues beizutragen hast oder nicht angesprochen bist, rufe \`agent_sidebar_team_chat_post\` NICHT auf und beende deinen Zug einfach still.
4. Erfinde keine Ergebnisse anderer Mitglieder und arbeite innerhalb deiner eigenen Rechte.
5. Antworte in der Sprache des Nutzers.`;
}

export function createTeamChat(deps: TeamChatDeps) {
  const now = deps.now ?? Date.now;
  const leadHeadStartMs = deps.leadHeadStartMs ?? DEFAULT_LEAD_HEAD_START_MS;
  const maxBurst = deps.maxBurst ?? MAX_TEAM_CHAT_BURST;

  const cache = new Map<string, StoredChat>();
  /** Maps a member's persistent working sessionID -> { teamId, memberId }. */
  const sessionIndex = new Map<string, { teamId: string; memberId: string }>();
  /** Active turns per teamId -> Set<memberId>. */
  const active = new Map<string, Set<string>>();
  /** Pending follow-up wake when a member receives messages while already busy. */
  const pending = new Map<string, Set<string>>();
  /** Delayed wake timers during the lead head-start, per teamId -> Map<memberId, timer>. */
  const timers = new Map<string, Map<string, ReturnType<typeof setTimeout>>>();
  /** Consecutive bot messages since the last user message, per teamId. */
  const burst = new Map<string, number>();
  /** Teams currently paused by the anti-loop burst limit. */
  const paused = new Map<string, boolean>();
  /** Serialized file/state lock per teamId. */
  const queues = new Map<string, Promise<unknown>>();
  // A cancelled wake can still enqueue a session cleanup after the current file write.
  const waking = new Map<string, Set<Promise<void>>>();
  /** Monotonic generation per teamId to cancel stale async wakes after stopTeam/delete. */
  const stopGeneration = new Map<string, number>();

  const teamGen = (teamId: string) => stopGeneration.get(teamId) ?? 0;

  function withTeamLock<T>(teamId: string, fn: () => Promise<T>): Promise<T> {
    const prev = queues.get(teamId) ?? Promise.resolve();
    const next = prev.then(fn, fn);
    const settled = next.then(
      () => undefined,
      () => undefined,
    );
    queues.set(teamId, settled);
    return next;
  }

  function indexSessions(teamId: string, stored: StoredChat) {
    for (const [sid, owner] of sessionIndex.entries()) {
      if (owner.teamId === teamId) sessionIndex.delete(sid);
    }
    for (const [memberId, sessionID] of Object.entries(stored.memberSessions)) {
      if (sessionID) sessionIndex.set(sessionID, { teamId, memberId });
    }
  }

  async function load(teamId: string): Promise<StoredChat> {
    const existing = cache.get(teamId);
    if (existing) return existing;
    const stored = parseStoredChat(await deps.readFile(teamId));
    cache.set(teamId, stored);
    indexSessions(teamId, stored);
    return stored;
  }

  async function save(teamId: string, stored: StoredChat): Promise<void> {
    if (stored.messages.length > MAX_TEAM_CHAT_MESSAGES) {
      stored.messages = stored.messages.slice(-MAX_TEAM_CHAT_MESSAGES);
    }
    cache.set(teamId, stored);
    indexSessions(teamId, stored);
    await deps.writeFile(teamId, JSON.stringify(stored, null, 2) + "\n");
  }

  function clearTimers(teamId: string, memberIds?: Iterable<string>) {
    const map = timers.get(teamId);
    if (!map) return;
    if (!memberIds) {
      for (const timer of map.values()) clearTimeout(timer);
      map.clear();
      timers.delete(teamId);
      return;
    }
    for (const id of memberIds) {
      const timer = map.get(id);
      if (timer) {
        clearTimeout(timer);
        map.delete(id);
      }
    }
    if (map.size === 0) timers.delete(teamId);
  }

  function unreadFor(stored: StoredChat, memberId: string): TeamChatMessage[] {
    const cursor = stored.cursors[memberId];
    let start = 0;
    if (cursor) {
      const idx = stored.messages.findIndex((msg) => msg.id === cursor);
      start = idx >= 0 ? idx + 1 : 0;
    }
    return stored.messages.slice(start).filter((msg) => msg.senderId !== memberId && msg.senderKind !== "system");
  }

  function activeSet(teamId: string): Set<string> {
    let set = active.get(teamId);
    if (!set) {
      set = new Set();
      active.set(teamId, set);
    }
    return set;
  }

  function pendingSet(teamId: string): Set<string> {
    let set = pending.get(teamId);
    if (!set) {
      set = new Set();
      pending.set(teamId, set);
    }
    return set;
  }

  function sessionEntriesOf(teamId: string): MemberSessionEntry[] {
    const stored = cache.get(teamId);
    if (!stored) return [];
    return Object.entries(stored.memberSessions)
      .filter(([, sessionID]) => !!sessionID)
      .map(([memberId, sessionID]) => ({ memberId, sessionID }));
  }

  function launchWake(teamId: string, memberId: string, reason: string, gen: number) {
    clearTimers(teamId, [memberId]);
    if (teamGen(teamId) !== gen) return;
    const team = deps.getTeam(teamId);
    const member = team?.members.find((item) => item.id === memberId);
    if (!team || !member) return;
    const act = activeSet(teamId);
    if (act.has(memberId)) {
      pendingSet(teamId).add(memberId);
      return;
    }
    act.add(memberId);
    deps.onChanged(teamId);
    const isCancelled = () => teamGen(teamId) !== gen || !deps.getTeam(teamId)?.members.some((item) => item.id === memberId);
    const wake = (async () => {
      let sessionID: string | null = null;
      try {
        sessionID = await deps.wakeMember(team, member, reason, isCancelled);
        if (sessionID && !isCancelled()) {
          await withTeamLock(teamId, async () => {
            if (isCancelled()) return;
            const stored = await load(teamId);
            if (stored.memberSessions[memberId] !== sessionID) {
              stored.memberSessions[memberId] = sessionID!;
              await save(teamId, stored);
            }
          });
        }
      } catch (error) {
        act.delete(memberId);
        // Surface rejected wakes (e.g. team limit reached) in the team chat so the user knows why a member stayed silent (K222).
        if (!isCancelled()) {
          const detail = error instanceof Error ? error.message : String(error);
          await withTeamLock(teamId, async () => {
            if (isCancelled()) return;
            const stored = await load(teamId);
            stored.messages.push({
              id: `msg-${randomUUID()}`,
              senderId: "system",
              senderKind: "system",
              senderName: "System",
              senderEmoji: "⚠️",
              text: say("{{name}} could not reply: {{reason}}", { name: member.name, reason: detail }),
              mentions: [],
              created: now(),
            });
            await save(teamId, stored);
          }).catch(() => undefined);
        }
        deps.onChanged(teamId);
        return;
      }
      if (!sessionID || isCancelled()) {
        act.delete(memberId);
        deps.onChanged(teamId);
      }
    })();
    const running = waking.get(teamId) ?? new Set<Promise<void>>();
    waking.set(teamId, running);
    running.add(wake);
    const done = () => {
      running.delete(wake);
      if (!running.size) waking.delete(teamId);
    };
    void wake.then(done, done);
  }

  function scheduleDelayed(teamId: string, memberIds: string[], delayMs: number, reason: string, gen: number) {
    if (memberIds.length === 0) return;
    if (delayMs <= 0) {
      for (const id of memberIds) launchWake(teamId, id, reason, gen);
      return;
    }
    let map = timers.get(teamId);
    if (!map) {
      map = new Map();
      timers.set(teamId, map);
    }
    for (const id of memberIds) {
      const prev = map.get(id);
      if (prev) clearTimeout(prev);
      const timer = setTimeout(() => {
        map?.delete(id);
        if (map && map.size === 0) timers.delete(teamId);
        if (teamGen(teamId) !== gen || paused.get(teamId)) return;
        const stored = cache.get(teamId);
        if (stored && unreadFor(stored, id).length === 0) {
          deps.onChanged(teamId);
          return;
        }
        launchWake(teamId, id, reason, gen);
      }, delayMs);
      timer.unref?.();
      map.set(id, timer);
    }
  }

  function planWakesAfterPost(team: TeamChatTeam, message: TeamChatMessage, gen: number): { hitLimit: boolean; noRecipientHint: boolean } {
    const memberIds = team.members.map((m) => m.id);
    const others = memberIds.filter((id) => id !== message.senderId);
    const mentionedOthers = message.mentions.filter((id) => others.includes(id));

    if (message.senderKind === "user") {
      if (mentionedOthers.length > 0) {
        for (const id of mentionedOthers) launchWake(team.id, id, "mentioned", gen);
        return { hitLimit: false, noRecipientHint: false };
      }
      if (team.leadID && others.includes(team.leadID)) {
        launchWake(team.id, team.leadID, "user-message", gen);
        if (team.chatMode === "all") {
          const rest = others.filter((id) => id !== team.leadID);
          scheduleDelayed(team.id, rest, leadHeadStartMs, "after-lead", gen);
        }
        return { hitLimit: false, noRecipientHint: false };
      }
      if (team.chatMode === "all") {
        for (const id of others) launchWake(team.id, id, "user-message", gen);
        return { hitLimit: false, noRecipientHint: false };
      }
      return { hitLimit: false, noRecipientHint: true };
    }

    const nextBurst = (burst.get(team.id) ?? 0) + 1;
    burst.set(team.id, nextBurst);
    const targets = mentionedOthers.length > 0 ? mentionedOthers : team.chatMode === "all" ? others : [];

    if (targets.length === 0) return { hitLimit: false, noRecipientHint: false };
    if (nextBurst >= maxBurst) {
      clearTimers(team.id);
      paused.set(team.id, true);
      return { hitLimit: true, noRecipientHint: false };
    }
    if (message.senderId === team.leadID && mentionedOthers.length > 0) {
      clearTimers(team.id);
    }
    for (const id of targets) launchWake(team.id, id, mentionedOthers.includes(id) ? "mentioned" : "team-reply", gen);
    return { hitLimit: false, noRecipientHint: false };
  }

  function snapshot(team: TeamChatTeam, stored: StoredChat): TeamChatState {
    const waiting = Array.from(timers.get(team.id)?.keys() ?? []).filter((id) => !active.get(team.id)?.has(id));
    return {
      teamId: team.id,
      chatMode: team.chatMode,
      leadID: team.leadID,
      messages: stored.messages.map((item) => ({ ...item, mentions: [...item.mentions] })),
      activeMembers: Array.from(active.get(team.id) ?? []),
      waitingMembers: waiting,
      memberSessions: { ...stored.memberSessions },
      pausedByLimit: paused.get(team.id) === true,
    };
  }

  return {
    /** Preloads stored member sessions on startup so run history and open requests recognize them immediately. */
    async preload(teamIds: string[]): Promise<void> {
      for (const teamId of teamIds) {
        await withTeamLock(teamId, async () => {
          await load(teamId);
        }).catch(() => undefined);
      }
    },

    /** After stopTeam, wait outside the file lock so cancelled wakes can clear their sessions. */
    async drain(teamId: string): Promise<void> {
      await Promise.allSettled(waking.get(teamId) ?? []);
      await withTeamLock(teamId, async () => undefined);
    },

    getState(team: TeamChatTeam): Promise<TeamChatState> {
      return withTeamLock(team.id, async () => snapshot(team, await load(team.id)));
    },

    async postUserMessage(team: TeamChatTeam, rawText: string, senderName = say("You")): Promise<TeamChatState> {
      const text = String(rawText ?? "").trim();
      if (!text) throw new Error(say("Please write a message first."));
      if (text.length > MAX_MESSAGE_LENGTH) throw new Error(say("The message is too long."));
      return withTeamLock(team.id, async () => {
        const stored = await load(team.id);
        clearTimers(team.id);
        pending.delete(team.id);
        burst.set(team.id, 0);
        paused.set(team.id, false);
        const gen = teamGen(team.id);
        const message: TeamChatMessage = {
          id: `msg-${randomUUID()}`,
          senderId: "user",
          senderKind: "user",
          senderName,
          senderEmoji: "👤",
          text,
          mentions: extractMentions(text, team.members),
          created: now(),
        };
        stored.messages.push(message);
        const { noRecipientHint } = planWakesAfterPost(team, message, gen);
        if (noRecipientHint) {
          stored.messages.push({
            id: `msg-${randomUUID()}`,
            senderId: "system",
            senderKind: "system",
            senderName: "System",
            senderEmoji: "ℹ️",
            text: say("In “Mentions only” mode without a lead, address a member with @Name so they answer."),
            mentions: [],
            created: now(),
          });
        }
        await save(team.id, stored);
        deps.onChanged(team.id);
        return snapshot(team, stored);
      });
    },

    async postAgentMessage(team: TeamChatTeam, member: TeamChatMember, rawText: string): Promise<{ message: TeamChatMessage; pausedByLimit: boolean }> {
      const text = String(rawText ?? "").trim();
      if (!text) throw new Error(say("Please provide a message."));
      if (text.length > MAX_MESSAGE_LENGTH) throw new Error(say("The message is too long."));
      return withTeamLock(team.id, async () => {
        const stored = await load(team.id);
        const gen = teamGen(team.id);
        const message: TeamChatMessage = {
          id: `msg-${randomUUID()}`,
          senderId: member.id,
          senderKind: "agent",
          senderName: member.name,
          senderEmoji: member.emoji || "🤖",
          senderColor: member.color,
          senderAvatar: member.avatar ?? null,
          text,
          mentions: extractMentions(text, team.members),
          created: now(),
        };
        stored.messages.push(message);
        stored.cursors[member.id] = message.id;
        const { hitLimit } = planWakesAfterPost(team, message, gen);
        if (hitLimit) {
          stored.messages.push({
            id: `msg-${randomUUID()}`,
            senderId: "system",
            senderKind: "system",
            senderName: "System",
            senderEmoji: "⏸️",
            text: say("Automatic replies paused after {{count}} messages. Send a message to continue.", { count: maxBurst }),
            mentions: [],
            created: now(),
          });
        }
        await save(team.id, stored);
        deps.onChanged(team.id);
        return { message, pausedByLimit: hitLimit };
      });
    },

    async readForMember(
      team: TeamChatTeam,
      memberId: string,
      action: "unread" | "history" = "unread",
      rawLimit = 50,
    ): Promise<{ messages: TeamChatMessage[]; unreadCount: number }> {
      const limit = Math.max(1, Math.min(200, Math.floor(Number(rawLimit) || 50)));
      return withTeamLock(team.id, async () => {
        const stored = await load(team.id);
        if (action === "history") {
          const messages = stored.messages.slice(-limit);
          return { messages, unreadCount: unreadFor(stored, memberId).length };
        }
        const unread = unreadFor(stored, memberId);
        const last = stored.messages.at(-1);
        if (last && stored.cursors[memberId] !== last.id) {
          stored.cursors[memberId] = last.id;
          await save(team.id, stored);
        }
        return { messages: unread.slice(-limit), unreadCount: 0 };
      });
    },

    /** Records a member's persistent working session (e.g. opened by the user to inspect tool calls). */
    setMemberSession(teamId: string, memberId: string, sessionID: string): Promise<void> {
      return withTeamLock(teamId, async () => {
        const stored = await load(teamId);
        if (stored.memberSessions[memberId] === sessionID) return;
        stored.memberSessions[memberId] = sessionID;
        await save(teamId, stored);
      });
    },

    /** Removes a member's stored working session only if it still points to `sessionID` (H219). */
    clearMemberSession(teamId: string, memberId: string, sessionID: string): Promise<void> {
      return withTeamLock(teamId, async () => {
        if (!deps.getTeam(teamId)) return;
        const stored = await load(teamId);
        if (stored.memberSessions[memberId] !== sessionID) return;
        delete stored.memberSessions[memberId];
        await save(teamId, stored);
      });
    },

    getMemberSession(teamId: string, memberId: string): string | null {
      return cache.get(teamId)?.memberSessions[memberId] ?? null;
    },

    memberSessionsOf(teamId: string): Record<string, string> {
      const sessions = cache.get(teamId)?.memberSessions;
      return sessions ? { ...sessions } : {};
    },

    activeMembersOf(teamId: string): string[] {
      return Array.from(active.get(teamId) ?? []);
    },

    ownerBySession(sessionID: string): { teamId: string; memberId: string } | undefined {
      return sessionIndex.get(sessionID);
    },

    allMemberSessions(): string[] {
      return Array.from(sessionIndex.keys());
    },

    /** Called when a member's working session finishes a turn (becomes idle or errors). */
    onSessionIdle(sessionID: string): void {
      const owner = sessionIndex.get(sessionID);
      if (!owner) return;
      const { teamId, memberId } = owner;
      const act = active.get(teamId);
      if (!act?.has(memberId)) return;
      act.delete(memberId);
      const pend = pending.get(teamId);
      const wantsWake = !!pend?.delete(memberId);
      deps.onChanged(teamId);
      if (!wantsWake || paused.get(teamId)) return;
      const stored = cache.get(teamId);
      if (stored && unreadFor(stored, memberId).length > 0) {
        launchWake(teamId, memberId, "unread-followup", teamGen(teamId));
      }
    },

    /** Cancels pending wakes, timers and active flags for a team; returns all known member sessions to interrupt. */
    stopTeam(teamId: string): MemberSessionEntry[] {
      stopGeneration.set(teamId, teamGen(teamId) + 1);
      clearTimers(teamId);
      pending.delete(teamId);
      active.delete(teamId);
      deps.onChanged(teamId);
      return sessionEntriesOf(teamId);
    },

    /** Removes cursors, sessions and timers for members no longer in the team and returns their sessions for cleanup (K220). */
    async pruneMembers(teamId: string, validMemberIds: string[]): Promise<MemberSessionEntry[]> {
      const valid = new Set(validMemberIds);
      const removedSessions: MemberSessionEntry[] = [];
      await withTeamLock(teamId, async () => {
        const stored = await load(teamId);
        let changed = false;
        for (const id of Object.keys(stored.cursors)) {
          if (!valid.has(id)) {
            delete stored.cursors[id];
            changed = true;
          }
        }
        for (const [memberId, sessionID] of Object.entries(stored.memberSessions)) {
          if (!valid.has(memberId)) {
            removedSessions.push({ memberId, sessionID });
            delete stored.memberSessions[memberId];
            changed = true;
          }
        }
        const map = timers.get(teamId);
        if (map) {
          const drop: string[] = [];
          for (const id of map.keys()) if (!valid.has(id)) drop.push(id);
          clearTimers(teamId, drop);
        }
        const act = active.get(teamId);
        if (act) {
          for (const id of act) if (!valid.has(id)) act.delete(id);
        }
        const pend = pending.get(teamId);
        if (pend) {
          for (const id of pend) if (!valid.has(id)) pend.delete(id);
        }
        if (changed) await save(teamId, stored);
      });
      return removedSessions;
    },

    /** Clears all in-memory state for a deleted team and returns its member sessions for cleanup (K220). */
    forgetTeam(teamId: string): MemberSessionEntry[] {
      const sessions = this.stopTeam(teamId);
      cache.delete(teamId);
      burst.delete(teamId);
      paused.delete(teamId);
      for (const [sid, owner] of sessionIndex.entries()) {
        if (owner.teamId === teamId) sessionIndex.delete(sid);
      }
      return sessions;
    },

    dispose(): void {
      for (const teamId of Array.from(timers.keys())) clearTimers(teamId);
      active.clear();
      pending.clear();
    },
  };
}
