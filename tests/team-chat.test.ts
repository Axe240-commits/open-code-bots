import fs from "node:fs/promises";
import path from "node:path";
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
      expect(sessions).toEqual([{ memberId: alice.id, sessionID: "ses-bot-alice" }]);

      vi.advanceTimersByTime(10_000);
      await Promise.resolve();
      expect(wakes).toHaveLength(1);

      const removed = await chat.pruneMembers(team.id, [bob.id]);
      expect(removed).toEqual([{ memberId: alice.id, sessionID: "ses-bot-alice" }]);
      expect(chat.ownerBySession("ses-bot-alice")).toBeUndefined();
    } finally {
      vi.useRealTimers();
    }
  });

  it("refuses damaged CHAT.json instead of silently overwriting it (H218)", async () => {
    const team = makeTeam();
    const { chat, files } = setup(team);
    files.set(team.id, "{not-valid-json");
    await expect(chat.getState(team)).rejects.toThrow(/beschädigt|damaged/i);
    expect(files.get(team.id)).toBe("{not-valid-json");
  });

  it("posts a visible system notice when wakeMember rejects (K222)", async () => {
    const team = makeTeam({ chatMode: "mentions", leadID: alice.id });
    const files = new Map<string, string>();
    const chat = createTeamChat({
      readFile: async (id) => files.get(id) ?? null,
      writeFile: async (id, content) => void files.set(id, content),
      getTeam: () => team,
      wakeMember: async () => {
        throw new Error("Tageslimit erreicht");
      },
      onChanged: () => undefined,
    });
    await chat.postUserMessage(team, "Hallo");
    await vi.waitFor(async () => {
      const state = await chat.getState(team);
      expect(state.messages.some((m) => m.senderKind === "system" && m.text.includes("Tageslimit erreicht"))).toBe(true);
    });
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

  it("drains the cancellation write before the team folder is staged (H222)", async () => {
    const team = makeTeam({ chatMode: "mentions" });
    const writes: string[] = [];
    let resume!: () => void;
    const paused = new Promise<void>((resolve) => { resume = resolve; });
    let stored!: () => void;
    const ready = new Promise<void>((resolve) => { stored = resolve; });
    const chat = createTeamChat({
      readFile: async () => null,
      writeFile: async (_id, data) => { writes.push(data); },
      getTeam: () => team,
      onChanged: () => undefined,
      wakeMember: async (_team, member, _reason, cancelled) => {
        await chat.setMemberSession(team.id, member.id, "session-1");
        stored();
        await paused;
        if (cancelled()) await chat.clearMemberSession(team.id, member.id, "session-1");
        return null;
      },
    });
    await chat.postUserMessage(team, "Start");
    await ready;
    chat.stopTeam(team.id);
    const drained = chat.drain(team.id).then(() => writes.push("staged"));
    await new Promise<void>((resolve) => setImmediate(resolve));
    resume();
    await drained;
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(writes.at(-1)).toBe("staged");
    expect(JSON.parse(writes.at(-2)!).memberSessions).toEqual({});
  });
});

describe("team chat server integration", () => {
  let harness: Harness | undefined;
  afterEach(async () => {
    await harness?.cleanup();
    harness = undefined;
  });

  it.each(["removeTeam", "remove", "saveTeam"] as const)("keeps a visible repair across restart after %s fails to clean a working chat (W304)", async (method) => {
    const h = await createHarness();
    harness = h;
    const member = await h.rpc("save", { input: { name: "Alpha" } });
    const peer = await h.rpc("save", { input: { name: "Beta" } });
    const team = await h.rpc("saveTeam", { input: { name: "Crew", memberIDs: method === "saveTeam" ? [peer.id, member.id] : [member.id] } });
    const { sessionID } = await h.rpc("teamMemberSession", { id: team.id, memberId: member.id });
    h.failNextSessionRemove(sessionID);
    await h.rpc(method, { id: method === "remove" ? member.id : team.id, input: { name: "Crew", memberIDs: [peer.id] } });
    const repairs = (await h.rpc("list")).repairs;
    expect(repairs).toMatchObject([{ kind: "session", teamId: team.id, agentId: member.id, label: expect.stringContaining(sessionID) }]);
    const files = { "session-repairs.json": await fs.readFile(path.join(h.dataDir, "session-repairs.json"), "utf8") };
    const session = h.sessions.get(sessionID)!;
    expect(session).toBeDefined();
    await h.cleanup();
    harness = await createHarness({ files, sessions: [session] });
    expect((await harness.rpc("list")).repairs).toEqual(repairs);
    expect(harness.sessions.has(sessionID)).toBe(true);
    await harness.cleanup();
    harness = await createHarness({ files });
    expect((await harness.rpc("list")).repairs).toEqual([]);
  });

  it("keeps a working chat on a transient read failure and reports a failed ownership check during deletion", async () => {
    const h = await createHarness();
    harness = h;
    const a = await h.rpc("save", { input: { name: "Alpha" } });
    const team = await h.rpc("saveTeam", { input: { name: "Crew", memberIDs: [a.id] } });
    const input = { id: team.id, memberId: a.id };
    const { sessionID } = await h.rpc("teamMemberSession", input);
    h.failNextSessionGet(sessionID, new Error("offline"));
    await expect(h.rpc("teamMemberSession", input)).rejects.toThrow("offline");
    expect((await h.rpc("teamMemberSession", input)).sessionID).toBe(sessionID);
    h.failNextSessionGet(sessionID, new Error("offline"));
    await h.rpc("removeTeam", { id: team.id });
    expect(h.sessions.has(sessionID)).toBe(true);
    expect(h.interruptedSessions).not.toContain(sessionID);
    expect((await h.rpc("list")).repairs).toMatchObject([{ label: expect.stringContaining(sessionID) }]);
  });

  it("reports an ownership change after interrupt even when the warning cannot be saved (H224/H225)", async () => {
    const h = await createHarness();
    harness = h;
    const a = await h.rpc("save", { input: { name: "Alpha" } });
    const team = await h.rpc("saveTeam", { input: { name: "Crew", memberIDs: [a.id] } });
    const { sessionID } = await h.rpc("teamMemberSession", { id: team.id, memberId: a.id });
    const interrupt = h.ctx.session.interrupt;
    h.ctx.session.interrupt = async (input: any) => {
      await interrupt(input);
      h.sessions.get(sessionID)!.metadata = {};
    };
    await fs.mkdir(path.join(h.dataDir, "session-repairs.json"));
    await h.rpc("removeTeam", { id: team.id });
    expect(h.interruptedSessions).toContain(sessionID);
    expect(h.sessions.has(sessionID)).toBe(true);
    const [repair] = (await h.rpc("list")).repairs;
    expect(repair.label).toContain("Diese Warnung konnte nicht gespeichert werden.");
    expect(repair.label).toContain("Unterbrechung angefordert");
  });

  it("never deletes a foreign working chat or reports a confirmed missing one as a failure", async () => {
    const h = await createHarness();
    harness = h;
    const a = await h.rpc("save", { input: { name: "Alpha" } });
    const b = await h.rpc("save", { input: { name: "Beta" } });
    const team = await h.rpc("saveTeam", { input: { name: "Crew", memberIDs: [a.id, b.id] } });
    const foreign = await h.rpc("teamMemberSession", { id: team.id, memberId: a.id });
    const missing = await h.rpc("teamMemberSession", { id: team.id, memberId: b.id });
    h.sessions.get(foreign.sessionID)!.metadata = {};
    h.sessions.delete(missing.sessionID);
    await h.rpc("removeTeam", { id: team.id });
    expect(h.sessions.has(foreign.sessionID)).toBe(true);
    expect(h.interruptedSessions).not.toContain(foreign.sessionID);
    expect((await h.rpc("list")).repairs).toMatchObject([{ agentId: a.id, teamId: team.id, label: expect.stringContaining("Zugehörigkeit") }]);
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

    // K220: removing a member from the team deletes its working session; deleting the team deletes the rest.
    await h.rpc("saveTeam", {
      id: team.id,
      input: { name: "Crew", memberIDs: [lead.id], leadID: lead.id, chatMode: "mentions", noLead: false },
    });
    expect(h.sessions.has(peerSid)).toBe(false);
    expect(h.sessions.has(leadSid)).toBe(true);
    await h.rpc("removeTeam", { id: team.id });
    expect(h.sessions.has(leadSid)).toBe(false);
  });

  it("cancels an in-flight wake cleanly on stopTeam without prompting or leaking the session (K221)", async () => {
    let releaseCreate: (() => void) | null = null;
    let createStarted: (() => void) | null = null;
    const started = new Promise<void>((resolve) => (createStarted = resolve));
    const h = await createHarness();
    harness = h;
    const lead = (await h.rpc("save", { input: { name: "Astra" } })) as unknown as AgentView;
    const team = (await h.rpc("saveTeam", {
      input: { name: "Crew", memberIDs: [lead.id], leadID: lead.id, chatMode: "mentions" },
    })) as unknown as TeamView;

    let promptCount = 0;
    const origPrompt = h.ctx.session.prompt;
    h.ctx.session.prompt = async (input: any) => {
      promptCount += 1;
      return origPrompt(input);
    };
    const origCreate = h.ctx.session.create;
    h.ctx.session.create = async (input: any) => {
      createStarted?.();
      await new Promise<void>((resolve) => (releaseCreate = resolve));
      return origCreate(input);
    };
    await h.rpc("postTeamChat", { id: team.id, text: "Start" });
    await started;
    await h.rpc("stopTeam", { id: team.id });
    releaseCreate!();
    await new Promise((resolve) => setTimeout(resolve, 40));

    expect(promptCount).toBe(0);
    const state = (await h.rpc("getTeamChat", { id: team.id })) as unknown as TeamChatState;
    expect(state.memberSessions[lead.id]).toBeUndefined();
    expect(h.sessions.size).toBe(0);
  });

  it("applies only team limits (not agent limits), counts dayRuns and preserves chatMode/noLead in full backups (K222, W302)", async () => {
    const h = await createHarness();
    harness = h;
    const lead = (await h.rpc("save", { input: { name: "Astra" } })) as unknown as AgentView;
    const team = (await h.rpc("saveTeam", {
      input: { name: "Crew", memberIDs: [lead.id], leadID: lead.id, chatMode: "mentions", noLead: true },
    })) as unknown as TeamView;

    // W302: exportAll + importAll preserves chatMode and noLead.
    const exported = (await h.rpc("exportAll")) as { data: string };
    const backupJson = JSON.parse(exported.data);
    expect(backupJson.teams[0]).toMatchObject({ chatMode: "mentions", noLead: true });
    const backupPath = path.join(h.root, "team-backup.json");
    await fs.writeFile(backupPath, exported.data, "utf8");
    await h.rpc("removeTeam", { id: team.id });
    await h.rpc("importAll", { path: backupPath });
    const listed = (await h.rpc("list")) as unknown as { teams: TeamView[] };
    const restored = listed.teams.find((t) => t.name === "Crew")!;
    expect(restored).toMatchObject({ chatMode: "mentions", noLead: true });

    // K222: team limit dayRuns=1 allows the first wake, counts it and reports the second refusal visibly in the chat.
    await h.rpc("setLimits", { teamId: restored.id, limits: { dayRuns: 1 } });
    await h.rpc("postTeamChat", { id: restored.id, text: "@Astra erster Lauf" });
    await vi.waitFor(async () => {
      const state = (await h.rpc("getTeamChat", { id: restored.id })) as unknown as TeamChatState;
      expect(state.memberSessions[lead.id]).toBeTruthy();
    });
    const sid = ((await h.rpc("getTeamChat", { id: restored.id })) as unknown as TeamChatState).memberSessions[lead.id]!;
    // Simulate run start + completion so limits counts the run against the team's dayRuns.
    h.emitHostEvent("session.execution.started", { sessionID: sid });
    await new Promise((resolve) => setTimeout(resolve, 30));
    h.emitHostEvent("session.execution.succeeded", { sessionID: sid });
    await new Promise((resolve) => setTimeout(resolve, 30));

    await h.rpc("postTeamChat", { id: restored.id, text: "@Astra zweiter Lauf" });
    await vi.waitFor(async () => {
      const state = (await h.rpc("getTeamChat", { id: restored.id })) as unknown as TeamChatState;
      expect(state.messages.some((m) => m.senderKind === "system" && /konnte nicht antworten|could not reply/i.test(m.text))).toBe(true);
    });
  });
});
