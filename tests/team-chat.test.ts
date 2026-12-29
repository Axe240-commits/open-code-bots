import { afterEach, describe, expect, it, vi } from "vitest";
import { buildTeamChatInstructions, createTeamChat, extractMentions, type TeamChatMember, type TeamChatTeam } from "../src/team-chat.js";
import type { AgentView, TeamChatState, TeamView } from "../src/types.js";
import { createHarness, type Harness } from "./harness.js";

const alice: TeamChatMember = { id: "bot-alice", name: "Alice", emoji: "🧠", color: "#3b82f6", description: "Lead & Planung" };
const bob: TeamChatMember = { id: "bot-bob", name: "Code-Erklärer", emoji: "📖", color: "#10b981", description: "Erklärt Code" };
const carl: TeamChatMember = { id: "bot-carl", name: "Code", emoji: "⚡", color: "#f59e0b", description: "Kurzer Name" };

function makeTeam(patch: Partial<TeamChatTeam> = {}): TeamChatTeam {
  return {
    id: "team-1",
    name: "Forschung",
    goal: "Analysiere die Frage",
    description: "Gemeinsame Analyse",
    chatMode: "all",
    leadID: alice.id,
    members: [alice, bob, carl],
    ...patch,
  };
}

describe("extractMentions", () => {
  it("matches longest member name first, handles umlauts/hyphens and ignores emails", () => {
    expect(extractMentions("Hallo @Code-Erklärer, schau mal rein!", [alice, bob, carl])).toEqual([bob.id]);
    expect(extractMentions("alice@Code.de ist eine Mail, aber @alice und @code bitte schauen.", [alice, bob, carl])).toEqual([alice.id, carl.id]);
    expect(extractMentions("@ALICE @alice doppelte nur einmal", [alice, bob])).toEqual([alice.id]);
  });
});

describe("createTeamChat", () => {
  function setup(team: TeamChatTeam, options: { leadHeadStartMs?: number; maxBurst?: number } = {}) {
    const files = new Map<string, string>();
    const wakes: Array<{ memberId: string; reason: string }> = [];
    const changes: string[] = [];
    let t = 1_000_000;
    let currentTeam: TeamChatTeam | null = team;
    const chat = createTeamChat({
      readFile: async (id) => files.get(id) ?? null,
      writeFile: async (id, content) => void files.set(id, content),
      getTeam: (id) => (currentTeam?.id === id ? currentTeam : null),
      wakeMember: async (_team, member, reason) => {
        wakes.push({ memberId: member.id, reason });
        return `ses-${member.id}`;
      },
      onChanged: (id) => changes.push(id),
      now: () => (t += 100),
      leadHeadStartMs: options.leadHeadStartMs ?? 6_000,
      maxBurst: options.maxBurst ?? 12,
    });
    return { chat, files, wakes, changes, setTeam: (next: TeamChatTeam | null) => (currentTeam = next) };
  }

  it("wakes the lead first in 'all' mode and the rest after the head-start", async () => {
    vi.useFakeTimers();
    try {
      const team = makeTeam({ chatMode: "all", leadID: alice.id });
      const { chat, wakes } = setup(team, { leadHeadStartMs: 5_000 });
      const state = await chat.postUserMessage(team, "Bitte prüft den neuen Stand.");
      await Promise.resolve();
      expect(state.messages).toHaveLength(1);
      expect(wakes).toEqual([{ memberId: alice.id, reason: "user-message" }]);
      expect(state.waitingMembers.sort()).toEqual([bob.id, carl.id].sort());

      vi.advanceTimersByTime(5_000);
      await Promise.resolve();
      expect(wakes.map((w) => w.memberId)).toEqual([alice.id, bob.id, carl.id]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("cancels unmentioned members' head-start timers when the lead delegates via @mention", async () => {
    vi.useFakeTimers();
    try {
      const team = makeTeam({ chatMode: "all", leadID: alice.id });
      const { chat, wakes } = setup(team, { leadHeadStartMs: 5_000 });
      await chat.postUserMessage(team, "Schau dir Modul X an.");
      await Promise.resolve();
      await chat.postAgentMessage(team, alice, "@Code-Erklärer bitte übernimm das.");
      await Promise.resolve();
      expect(wakes.map((w) => w.memberId)).toEqual([alice.id, bob.id]);

      vi.advanceTimersByTime(10_000);
      await Promise.resolve();
      // Carl was never woken because the lead explicitly handed off to Bob.
      expect(wakes.map((w) => w.memberId)).toEqual([alice.id, bob.id]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("wakes only explicitly @mentioned members when the user addresses someone directly", async () => {
    const team = makeTeam({ chatMode: "all", leadID: alice.id });
    const { chat, wakes } = setup(team);
    await chat.postUserMessage(team, "@Code-Erklärer was macht diese Datei?");
    await Promise.resolve();
    expect(wakes).toEqual([{ memberId: bob.id, reason: "mentioned" }]);
  });

  it("handles 'mentions' mode with and without a lead", async () => {
    const withLead = makeTeam({ chatMode: "mentions", leadID: alice.id });
    const a = setup(withLead);
    await a.chat.postUserMessage(withLead, "Hallo zusammen");
    await Promise.resolve();
    expect(a.wakes).toEqual([{ memberId: alice.id, reason: "user-message" }]);
    // Agent post without @mention does not wake anyone in mentions mode.
    await a.chat.postAgentMessage(withLead, alice, "Alles klar, erledigt.");
    await Promise.resolve();
    expect(a.wakes).toHaveLength(1);

    const noLead = makeTeam({ chatMode: "mentions", leadID: null });
    const b = setup(noLead);
    const state = await b.chat.postUserMessage(noLead, "Hallo ohne Erwähnung");
    await Promise.resolve();
    expect(b.wakes).toEqual([]);
    expect(state.messages.at(-1)?.senderKind).toBe("system");
  });

  it("wakes everyone immediately when there is no lead in 'all' mode", async () => {
    const team = makeTeam({ chatMode: "all", leadID: null });
    const { chat, wakes } = setup(team);
    await chat.postUserMessage(team, "Brainstorming bitte!");
    await Promise.resolve();
    expect(wakes.map((w) => w.memberId)).toEqual([alice.id, bob.id, carl.id]);
  });

  it("tracks unread inbox cursors per member and excludes own messages", async () => {
    const team = makeTeam({ chatMode: "mentions", leadID: null });
    const { chat } = setup(team);
    await chat.postUserMessage(team, "@Alice @Code-Erklärer bitte schaut mal");
    const firstRead = await chat.readForMember(team, alice.id, "unread");
    expect(firstRead.messages).toHaveLength(1);
    expect((await chat.readForMember(team, alice.id, "unread")).messages).toHaveLength(0);

    await chat.postAgentMessage(team, alice, "Mein Fund");
    // Alice does not receive her own post as unread; Bob receives both user + Alice.
    expect((await chat.readForMember(team, alice.id, "unread")).messages).toHaveLength(0);
    const bobUnread = await chat.readForMember(team, bob.id, "unread");
    expect(bobUnread.messages.map((m) => m.senderId)).toEqual(["user", alice.id]);
    // History still includes everything without moving cursors.
    const hist = await chat.readForMember(team, carl.id, "history");
    expect(hist.messages).toHaveLength(2);
    expect(hist.unreadCount).toBe(2);
  });

  it("coalesces wakes while a member is busy and wakes once on idle if unread messages exist", async () => {
    const team = makeTeam({ chatMode: "mentions", leadID: null });
    const { chat, wakes } = setup(team);
    await chat.postUserMessage(team, "@Alice Schritt 1");
    await Promise.resolve();
    expect(wakes).toHaveLength(1);
    // While Alice is still running, Bob mentions her twice.
    await chat.postAgentMessage(team, bob, "@Alice Nachtrag 1");
    await chat.postAgentMessage(team, bob, "@Alice Nachtrag 2");
    await Promise.resolve();
    expect(wakes).toHaveLength(1);

    // Alice finishes her turn -> she gets woken once for the unread follow-ups.
    chat.onSessionIdle("ses-bot-alice");
    await Promise.resolve();
    expect(wakes).toHaveLength(2);
    expect(wakes[1]).toEqual({ memberId: alice.id, reason: "unread-followup" });
  });

  it("pauses automatic replies once the burst limit is reached and resets on next user message", async () => {
    const team = makeTeam({ chatMode: "mentions", leadID: null });
    const { chat, wakes } = setup(team, { maxBurst: 3 });
    await chat.postUserMessage(team, "@Alice start");
    await Promise.resolve();
    chat.onSessionIdle("ses-bot-alice");
    await chat.postAgentMessage(team, alice, "@Code-Erklärer runde 1");
    await Promise.resolve();
    chat.onSessionIdle("ses-bot-bob");
    await chat.postAgentMessage(team, bob, "@Alice runde 2");
    await Promise.resolve();
    chat.onSessionIdle("ses-bot-alice");
    const hit = await chat.postAgentMessage(team, alice, "@Code-Erklärer runde 3");
    await Promise.resolve();
    expect(hit.pausedByLimit).toBe(true);
    const wakesAtLimit = wakes.length;
    const state = await chat.getState(team);
    expect(state.pausedByLimit).toBe(true);
    expect(state.messages.at(-1)?.senderKind).toBe("system");

    // Next user message resets the burst counter.
    const resumed = await chat.postUserMessage(team, "@Code-Erklärer weiter");
    await Promise.resolve();
    expect(resumed.pausedByLimit).toBe(false);
    expect(wakes.length).toBeGreaterThan(wakesAtLimit);
  });

  it("stops pending timers and returns all working sessions on stopTeam, and prunes removed members", async () => {
    vi.useFakeTimers();
    try {
      const team = makeTeam({ chatMode: "all", leadID: alice.id });
      const { chat, wakes } = setup(team, { leadHeadStartMs: 5_000 });
      await chat.postUserMessage(team, "Los");
      await Promise.resolve();
      const sessions = chat.stopTeam(team.id);
      expect(sessions).toEqual(["ses-bot-alice"]);

      vi.advanceTimersByTime(10_000);
      await Promise.resolve();
      expect(wakes).toHaveLength(1);

      const removed = await chat.pruneMembers(team.id, [bob.id]);
      expect(removed).toEqual(["ses-bot-alice"]);
      expect(chat.ownerBySession("ses-bot-alice")).toBeUndefined();
    } finally {
      vi.useRealTimers();
    }
  });

  it("builds role-specific instructions for lead, member and equal teams", () => {
    const leadText = buildTeamChatInstructions(makeTeam(), alice);
    expect(leadText).toContain("Leitung (Lead)");
    expect(leadText).toContain("agent_sidebar_team_chat_post");
    const memberText = buildTeamChatInstructions(makeTeam(), bob);
    expect(memberText).toContain("Leitung: @Alice");
    const equalText = buildTeamChatInstructions(makeTeam({ leadID: null }), bob);
    expect(equalText).toContain("keine feste Leitung");
  });
});

describe("team chat server integration", () => {
  let harness: Harness | undefined;
  afterEach(async () => {
    await harness?.cleanup();
    harness = undefined;
  });

  it("lets every member read, post visibly under its own name, @mention peers and stop cleanly", async () => {
    const h = await createHarness();
    harness = h;
    const lead = (await h.rpc("save", { input: { name: "Astra", description: "Lead" } })) as unknown as AgentView;
    const peer = (await h.rpc("save", { input: { name: "Logos", description: "Prüfer" } })) as unknown as AgentView;
    const outsider = (await h.rpc("save", { input: { name: "Fremd" } })) as unknown as AgentView;
    const team = (await h.rpc("saveTeam", {
      input: { name: "Crew", memberIDs: [lead.id, peer.id], leadID: lead.id, chatMode: "mentions", noLead: false },
    })) as unknown as TeamView;

    // User posts in mentions mode -> lead wakes and gets its own persistent team working session.
    await h.rpc("postTeamChat", { id: team.id, text: "Bitte prüft den neuen Plan." });
    await vi.waitFor(async () => {
      const state = (await h.rpc("getTeamChat", { id: team.id })) as unknown as TeamChatState;
      expect(state.memberSessions[lead.id]).toBeTruthy();
    });
    const afterUser = (await h.rpc("getTeamChat", { id: team.id })) as unknown as TeamChatState;
    const leadSid = afterUser.memberSessions[lead.id]!;
    expect(afterUser.memberSessions[peer.id]).toBeUndefined();

    // Lead reads unread messages and posts with @Logos -> wakes Logos.
    const read1 = JSON.parse((await h.tool("team_chat_read", { action: "unread" }, { sessionID: leadSid, agent: lead.id })).content);
    expect(read1.messages).toHaveLength(1);
    expect(read1.messages[0].text).toBe("Bitte prüft den neuen Plan.");

    const post1 = await h.tool("team_chat_post", { text: "Ich starte. @Logos bitte übernimm die Prüfung." }, { sessionID: leadSid, agent: lead.id });
    expect(post1.content).toContain("Im Team-Chat gepostet");

    await vi.waitFor(async () => {
      const state = (await h.rpc("getTeamChat", { id: team.id })) as unknown as TeamChatState;
      expect(state.memberSessions[peer.id]).toBeTruthy();
    });
    const afterLead = (await h.rpc("getTeamChat", { id: team.id })) as unknown as TeamChatState;
    const peerSid = afterLead.memberSessions[peer.id]!;

    // Logos reads unread messages (sees both user + Astra) and posts its own answer.
    const read2 = JSON.parse((await h.tool("team_chat_read", { action: "unread" }, { sessionID: peerSid, agent: peer.id })).content);
    expect(read2.messages.map((m: any) => m.sender)).toEqual(["Du", "Astra"]);
    await h.tool("team_chat_post", { text: "Prüfung abgeschlossen: alles konsistent." }, { sessionID: peerSid, agent: peer.id });

    // team_members lists everyone with roles; outsiders are refused.
    const roster = JSON.parse((await h.tool("team_members", {}, { sessionID: peerSid, agent: peer.id })).content);
    expect(roster.participants.map((p: any) => [p.name, p.isLead])).toEqual([
      ["Astra", true],
      ["Logos", false],
    ]);
    const refused = await h.tool("team_chat_post", { text: "Hack" }, { sessionID: peerSid, agent: outsider.id });
    expect(refused.content).toContain("nur innerhalb eines Team-Laufs");

    // Full shared history shows user + Astra + Logos under their own names.
    const final = (await h.rpc("getTeamChat", { id: team.id })) as unknown as TeamChatState;
    expect(final.messages.map((m) => [m.senderKind, m.senderName, m.text])).toEqual([
      ["user", "Du", "Bitte prüft den neuen Plan."],
      ["agent", "Astra", "Ich starte. @Logos bitte übernimm die Prüfung."],
      ["agent", "Logos", "Prüfung abgeschlossen: alles konsistent."],
    ]);

    // teamMemberSession returns the existing working session; stopTeam interrupts all team chat sessions.
    const opened = (await h.rpc("teamMemberSession", { id: team.id, memberId: peer.id })) as { sessionID: string };
    expect(opened.sessionID).toBe(peerSid);
    await h.rpc("stopTeam", { id: team.id });
    const stopped = (await h.rpc("getTeamChat", { id: team.id })) as unknown as TeamChatState;
    expect(stopped.activeMembers).toEqual([]);
  });
});
