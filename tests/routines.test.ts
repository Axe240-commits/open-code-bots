import { describe, expect, it } from "vitest";
import { createRoutines, MAX_ROUTINES, type LegacyRoutine, type RoutineOwner } from "../src/routines.js";

const BOT: RoutineOwner = { agentId: "bot-a", teamId: null };
const TEAM: RoutineOwner = { agentId: null, teamId: "team-a" };
const daily = { name: "Morgens", enabled: true, trigger: { type: "cron" as const, cron: "0 9 * * *" }, prompt: "Berichte" };
const hourly = { name: "Stündlich", enabled: true, trigger: { type: "every" as const, every: "1 hour" }, prompt: "Prüfe" };

/** A host with automations and a disk; both survive a restart of the plugin. */
function world(content: unknown = null) {
  let next = 0;
  const w = {
    disk: content === null ? null : JSON.stringify(content),
    items: [] as Array<Record<string, any> & { id: string }>,
    /** Every change at the host, in order. */
    log: [] as string[],
    fail: {} as { list?: boolean; write?: boolean; create?: "before" | "after"; delete?: (id: string) => boolean },
    chat: "ses-1" as string | null,
    hidden: false,
    stored: () => JSON.parse(w.disk!) as Record<string, any>,
    async start() {
      const routines = createRoutines({
        read: async () => (w.disk === null ? null : JSON.parse(w.disk)),
        write: async (text) => {
          if (w.fail.write) throw new Error("disk full");
          w.disk = text;
        },
        automations: {
          // Like the host: the global list leaves out a folder that is switched off, its own list fails.
          list: async (directory) => {
            if (w.fail.list || (w.hidden && directory)) throw new Error("offline");
            return w.hidden ? [] : structuredClone(w.items);
          },
          create: async (input) => {
            if (w.fail.create === "before") throw new Error("refused");
            const id = `auto-${++next}`;
            w.items.push({ ...structuredClone(input), id, status: "active" });
            w.log.push(`create ${id}`);
            if (w.fail.create === "after") throw new Error("answer lost");
            return { id };
          },
          delete: async (id) => {
            if (w.fail.delete?.(id)) throw new Error("locked");
            if (!w.items.some((item) => item.id === id)) return;
            w.items = w.items.filter((item) => item.id !== id);
            w.log.push(`delete ${id}`);
          },
        },
        target: async () => (w.chat ? { sessionID: w.chat, directory: "/work" } : null),
        directory: () => "/work",
        changed: () => undefined,
        now: () => 1,
      });
      await routines.load();
      return routines;
    },
  };
  return w;
}

const legacyAutomation = (id: string, status = "active") => ({
  id,
  status,
  name: "Agent-Routine: A",
  trigger: daily.trigger,
  action: { type: "prompt", prompt: daily.prompt, to: { session: "ses-1" } },
  // What the plugin stored there before the list.
  state: { agentSidebarCreateId: "aut-create-1" },
});
const legacy = (automationId: string | null, enabled = true): LegacyRoutine => ({
  agentId: "bot-a",
  agentName: "A",
  runPrompt: "Startauftrag",
  routine: { enabled, trigger: daily.trigger, prompt: daily.prompt, automationId },
});

describe("several routines", () => {
  it("keeps one automation per routine for a bot and a team", async () => {
    const w = world();
    const r = await w.start();
    await r.save(BOT, daily);
    await r.save(BOT, hourly);
    await r.save(TEAM, hourly);
    expect(r.list(BOT).map((item) => [item.name, item.status])).toEqual([["Morgens", "active"], ["Stündlich", "active"]]);
    expect(r.list(TEAM)).toHaveLength(1);
    expect(w.items.map((item) => item.state.agentSidebarRoutine)).toEqual(r.list().map((item) => item.id));
    // Nothing more to do afterwards, not even after a restart.
    const log = [...w.log];
    await (await w.start()).reconcile();
    expect(w.log).toEqual(log);
  });

  it("changes only the routine that was edited, and removes the old automation first", async () => {
    const w = world();
    const r = await w.start();
    const id = await r.save(BOT, daily);
    await r.save(BOT, hourly);
    await r.save(BOT, { ...daily, prompt: "Neu" }, id);
    expect(w.log).toEqual(["create auto-1", "create auto-2", "delete auto-1", "create auto-3"]);
    await r.save(BOT, { ...daily, enabled: false }, id);
    expect(w.items.map((item) => item.id)).toEqual(["auto-2"]);
    expect(r.list(BOT).map((item) => item.status)).toEqual(["off", "active"]);
  });

  it("removes one routine or all of an owner, but no automation of anybody else", async () => {
    const w = world();
    w.items.push({ ...legacyAutomation("mine"), name: "Von Hand" });
    const r = await w.start();
    const id = await r.save(BOT, daily);
    await r.save(BOT, hourly);
    await r.save(TEAM, daily);
    await r.remove(TEAM, id);
    expect(r.list()).toHaveLength(3);
    await r.remove(BOT, id);
    expect(r.list(BOT).map((item) => item.name)).toEqual(["Stündlich"]);
    await r.remove(BOT);
    expect(w.items.map((item) => item.id)).toEqual(["mine", "auto-3"]);
    expect(w.stored().removed).toEqual([]);
  });

  it("does not create a second automation when the answer gets lost", async () => {
    const w = world();
    const r = await w.start();
    w.fail.create = "after";
    await r.save(BOT, daily);
    expect([w.items.length, r.list()[0]!.status, r.list()[0]!.automationId]).toEqual([1, "active", "auto-1"]);
  });

  it("finds its automation again after a crash before the ID was stored", async () => {
    const w = world();
    await (await w.start()).save(BOT, daily);
    const data = w.stored();
    data.routines[0].automationId = null;
    w.disk = JSON.stringify(data);
    const r = await w.start();
    await r.reconcile();
    expect([w.log, r.list()[0]!.automationId]).toEqual([["create auto-1"], "auto-1"]);
  });

  it("shows a failure at the routine and tries again at the next comparison", async () => {
    const w = world();
    const r = await w.start();
    w.fail.create = "before";
    await r.save(BOT, daily);
    expect(r.list()[0]).toMatchObject({ status: "error", error: "refused" });
    w.fail = {};
    await r.reconcile();
    expect(r.list()[0]).toMatchObject({ status: "active", error: null });
  });

  it("changes nothing at the host while the list is not available", async () => {
    const w = world();
    const r = await w.start();
    await r.save(BOT, daily);
    w.fail.list = true;
    await r.save(BOT, hourly);
    await r.reconcile();
    expect([w.log, r.list().map((item) => item.status)]).toEqual([["create auto-1"], ["error", "error"]]);
    w.fail = {};
    await r.reconcile();
    expect(r.list().map((item) => item.status)).toEqual(["active", "active"]);
  });

  it("remembers a removed routine until its automation is gone, without holding up the others", async () => {
    const w = world();
    let r = await w.start();
    const id = await r.save(BOT, daily);
    w.fail.delete = (item) => item === "auto-1";
    await r.remove(BOT, id);
    await r.save(TEAM, hourly);
    expect(r.list().map((item) => item.status)).toEqual(["active"]);
    expect(w.stored().removed).toEqual([{ id, automationId: "auto-1" }]);
    w.fail = {};
    r = await w.start();
    await r.reconcile();
    expect(w.items.map((item) => item.id)).toEqual(["auto-2"]);
    expect(w.stored().removed).toEqual([]);
  });

  it("does not start a routine the user has paused when it is moved to another chat", async () => {
    const w = world();
    const r = await w.start();
    await r.save(BOT, daily);
    w.items[0]!.status = "paused";
    await r.reconcile();
    expect(r.list()[0]!.status).toBe("paused");
    w.chat = "ses-2";
    await r.reconcile();
    expect([w.items, r.list()[0]!.enabled, r.list()[0]!.status]).toEqual([[], false, "off"]);
  });

  it("does not bring back an automation the user has deleted until the routine is saved", async () => {
    const w = world();
    let r = await w.start();
    const id = await r.save(BOT, daily);
    w.items = [];
    await r.refresh();
    expect(r.list()[0]!.status).toBe("missing");
    r = await w.start();
    await r.reconcile();
    expect([r.list()[0]!.status, w.items]).toEqual(["missing", []]);
    await r.save(BOT, daily, id);
    expect([r.list()[0]!.status, w.items.length, w.stored().removed]).toEqual(["active", 1, []]);
  });

  it("creates no second one while the folder is switched off, and removes it for certain", async () => {
    const w = world();
    const r = await w.start();
    const id = await r.save(BOT, daily);
    w.hidden = true;
    await r.refresh();
    expect(r.list()[0]!.status).toBe("active");
    await r.reconcile();
    expect([r.list()[0]!.status, w.items.length]).toEqual(["error", 1]);
    await r.remove(BOT, id);
    expect([w.items, w.stored().removed]).toEqual([[], []]);
  });

  it.each([true, false])("finishes a change that was cut off after the old automation was removed, taken over: %s", async (old) => {
    const w = world();
    let r = await w.start();
    if (old) {
      w.items.push(legacyAutomation("old"));
      await r.takeOver([legacy("old")]);
      await r.reconcile();
    } else await r.save(BOT, daily);
    w.fail.create = "before";
    await r.save(BOT, { ...daily, prompt: "Neu" }, r.list()[0]!.id);
    expect([w.items, r.list()[0]!.status]).toEqual([[], "error"]);
    w.fail = {};
    r = await w.start();
    await r.reconcile();
    expect([w.items.map((item) => item.action.prompt), r.list()[0]!.status, w.stored().removed]).toEqual([["Neu"], "active", []]);
  });

  it("keeps an old automation in mind that could not be removed yet", async () => {
    const w = world();
    w.items.push(legacyAutomation("old"));
    let r = await w.start();
    await r.takeOver([legacy("old")]);
    await r.reconcile();
    w.fail.delete = () => true;
    await r.save(BOT, { ...daily, prompt: "Neu" }, r.list()[0]!.id);
    expect([r.list()[0]!.status, r.isUnfinished(), w.items.length]).toEqual(["error", true, 1]);
    w.fail = {};
    r = await w.start();
    await r.reconcile();
    expect([w.items.map((item) => item.action.prompt), r.isUnfinished()]).toEqual([["Neu"], false]);
  });

  it("shows what the user does with the automation and which chat it belongs to", async () => {
    const w = world();
    const r = await w.start();
    await r.save(BOT, daily);
    w.items[0]!.status = "paused";
    w.items[0]!.lastOutcome = "fired";
    await r.refresh();
    expect(r.list()[0]).toMatchObject({ status: "paused", lastOutcome: "fired" });
    expect(r.moved(() => "ses-1")).toEqual([]);
    expect(r.moved(() => "ses-2")).toEqual([BOT]);
  });

  it("changes nothing when it cannot be stored", async () => {
    const w = world();
    const r = await w.start();
    w.fail.write = true;
    await expect(r.save(BOT, daily)).rejects.toThrow("disk full");
    expect([r.list(), w.log]).toEqual([[], []]);
  });

  it("refuses invalid routines, foreign IDs and too many of them", async () => {
    const w = world();
    const r = await w.start();
    await expect(r.save(BOT, { ...daily, prompt: " " })).rejects.toThrow();
    await expect(r.save(BOT, { ...daily, trigger: { type: "cron", cron: "" } })).rejects.toThrow();
    const id = await r.save(BOT, daily);
    await expect(r.save(TEAM, daily, id)).rejects.toThrow();
    for (let i = 1; i < MAX_ROUTINES; i++) await r.save(BOT, daily);
    await expect(r.save(BOT, daily)).rejects.toThrow();
    await r.save(TEAM, daily);
    expect(r.list()).toHaveLength(MAX_ROUTINES + 1);
  });
});

describe("taking over the single routine", () => {
  it("keeps the running automation untouched", async () => {
    const w = world();
    w.items.push(legacyAutomation("old"));
    const r = await w.start();
    await r.takeOver([legacy("old")]);
    await r.reconcile();
    expect(w.log).toEqual([]);
    expect(r.list(BOT)).toMatchObject([{ name: "Agent-Routine: A", trigger: daily.trigger, prompt: daily.prompt, status: "active", automationId: "old" }]);
  });

  it.each([
    ["paused", true, "paused"],
    ["active", false, "off"],
  ])("keeps the state: automation %s, enabled %s", async (status, enabled, expected) => {
    const w = world();
    if (enabled) w.items.push(legacyAutomation("old", status));
    const r = await w.start();
    await r.takeOver([legacy(enabled ? "old" : null, enabled)]);
    await r.reconcile();
    expect([r.list()[0]!.status, w.log]).toEqual([expected, []]);
  });

  it("happens once, even after a restart and after the routine was deleted", async () => {
    const w = world();
    w.items.push(legacyAutomation("old"));
    let r = await w.start();
    await r.takeOver([legacy("old")]);
    await r.takeOver([legacy("old")]);
    r = await w.start();
    await r.takeOver([legacy("old")]);
    expect(r.list()).toHaveLength(1);
    await r.remove(BOT);
    expect(w.items).toEqual([]);
    r = await w.start();
    await r.takeOver([legacy("old")]);
    expect(r.list()).toEqual([]);
  });

  it.each([
    ["Startauftrag", "Startauftrag"],
    ["", "Führe deine Aufgabe aus."],
  ])("uses what the bot did so far when the routine has no task of its own: %j", async (runPrompt, prompt) => {
    const w = world();
    w.items.push({ ...legacyAutomation("old"), action: { type: "prompt", prompt, to: { session: "ses-1" } } });
    const old = legacy("old");
    await (await w.start()).takeOver([{ ...old, runPrompt, routine: { ...old.routine, prompt: "" } }]);
    const r = await w.start();
    expect(r.error()).toBeNull();
    await r.reconcile();
    expect([r.list()[0]!.prompt, r.list()[0]!.status, w.log]).toEqual([prompt, "active", []]);
  });

  it("writes nothing the next start could not read", async () => {
    const w = world();
    const r = await w.start();
    const old = legacy("old");
    await expect(r.takeOver([{ ...old, routine: { ...old.routine, trigger: { type: "cron", cron: "" } } }])).rejects.toThrow();
    expect([w.disk, r.list()]).toEqual([null, []]);
  });

  it("can be repeated when it could not be stored", async () => {
    const w = world();
    const r = await w.start();
    w.fail.write = true;
    await expect(r.takeOver([legacy("old")])).rejects.toThrow("disk full");
    w.fail = {};
    await r.takeOver([legacy("old")]);
    expect(r.list()).toHaveLength(1);
  });
});

describe("routines.json", () => {
  const routine = { ...BOT, ...daily, id: "r1", created: 1, automationId: null };
  const file = { version: 1, routines: [routine], removed: [], migrated: [] };

  it.each([
    ["a newer version", { ...file, version: 99 }],
    ["two owners", { ...file, routines: [{ ...routine, teamId: "team-a" }] }],
    ["no owner", { ...file, routines: [{ ...routine, agentId: null }] }],
    ["the same ID twice", { ...file, routines: [routine, routine] }],
    ["a missing list", { version: 1, routines: [] }],
  ])("is left alone with %s", async (_name, content) => {
    const w = world(content);
    const before = w.disk;
    const r = await w.start();
    expect(r.error()).toBeTruthy();
    await expect(r.save(BOT, daily)).rejects.toThrow();
    await expect(r.takeOver([legacy(null)])).rejects.toThrow();
    await expect(r.reconcile()).rejects.toThrow();
    expect([w.disk, w.log]).toEqual([before, []]);
  });

  it("keeps fields it does not know", async () => {
    const w = world({ ...file, later: { a: 1 }, routines: [{ ...routine, extra: true }] });
    const r = await w.start();
    await r.save(BOT, { ...daily, name: "Neu" }, "r1");
    expect(w.stored()).toMatchObject({ later: { a: 1 }, routines: [{ name: "Neu", extra: true }] });
  });
});
