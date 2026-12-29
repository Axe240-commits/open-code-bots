import { describe, expect, it } from "vitest";
import { createRoutines, RefusedError, UnpreparedError, type LegacyRoutine, type RoutineConfig, type RoutineOwner } from "../src/routines.js";
import { MAX_ROUTINES } from "../src/types.js";
import { withCallLocale } from "../src/server-i18n.js";

const BOT: RoutineOwner = { agentId: "bot-a", teamId: null };
const TEAM: RoutineOwner = { agentId: null, teamId: "team-a" };
const daily = { name: "Morgens", enabled: true, trigger: { type: "cron" as const, cron: "0 9 * * *" }, prompt: "Berichte" };
const hourly = { name: "Stündlich", enabled: true, trigger: { type: "every" as const, every: "1 hour" }, prompt: "Prüfe" };

/** A host with automations and a disk; both survive a restart of the plugin. */
function world(content: unknown = null) {
  let next = 0;
  const w = {
    watched: new Map<string, string[]>(),
    sent: [] as string[][],
    problem: null as string | null,
    refuses: "",
    disk: content === null ? null : JSON.stringify(content),
    items: [] as Array<Record<string, any> & { id: string }>,
    /** Every change at the host, in order. */
    log: [] as string[],
    fail: {} as { watch?: boolean; send?: boolean; hang?: boolean; list?: boolean; write?: boolean; create?: "before" | "after"; delete?: (id: string) => boolean },
    chat: "ses-1" as string | null,
    hidden: false,
    failAfterCreate: false,
    beforeList: null as (() => void) | null,
    /** How often the chat was asked for. */
    targets: 0,
    unprepared: false,
    beforeWrite: null as (() => Promise<void>) | null,
    /** Only the global list answers. */
    folderFails: false,
    /** Created only once this is done. */
    beforeCreate: null as (() => Promise<void>) | null,
    /** Automations the host leaves out of every list. */
    unlisted: [] as string[],
    beforeDelete: null as (() => Promise<void>) | null,
    stored: () => JSON.parse(w.disk!) as Record<string, any>,
    async start() {
      const routines = createRoutines({
        read: async () => (w.disk === null ? null : JSON.parse(w.disk)),
        write: async (text) => {
          await w.beforeWrite?.();
          if (w.fail.write) throw new Error("disk full");
          w.disk = text;
        },
        automations: {
          // Like the host: the global list leaves out a folder that is switched off, its own list fails.
          list: async (directory) => {
            if (w.fail.hang) return new Promise(() => {});
            w.beforeList?.();
            if (w.fail.list || ((w.hidden || w.folderFails) && directory)) throw new Error("offline");
            return w.hidden ? [] : structuredClone(w.items.filter((item) => !w.unlisted.includes(item.id)));
          },
          create: async (input) => {
            if (w.fail.create === "before") throw new Error("refused");
            if ((input.trigger as { cron?: string }).cron === w.refuses) throw new RefusedError("nie");
            await w.beforeCreate?.();
            const id = `auto-${++next}`;
            w.items.push({ ...structuredClone(input), id, status: "active" });
            w.log.push(`create ${id}`);
            if (w.failAfterCreate) w.fail.write = true;
            if (w.fail.create === "after") throw new Error("answer lost");
            return { id };
          },
          delete: async (id) => {
            if (w.fail.delete?.(id)) throw new Error("locked");
            await w.beforeDelete?.();
            if (!w.items.some((item) => item.id === id)) return false;
            w.items = w.items.filter((item) => item.id !== id);
            w.log.push(`delete ${id}`);
            return true;
          },
        },
        target: async () => {
          w.targets++;
          if (w.unprepared) throw new UnpreparedError("Modell fehlt");
          return w.chat ? { sessionID: w.chat, directory: "/work" } : null;
        },
        files: {
          set: async (id, directory, patterns) => {
            if (w.fail.watch) throw new Error("Ordner fehlt");
            w.watched.set(id, [directory, ...patterns]);
          },
          keep: (ids) => {
            for (const id of w.watched.keys()) if (!ids.has(id)) w.watched.delete(id);
          },
          problem: () => w.problem,
          close: () => w.watched.clear(),
        },
        send: async (_, sessionID, routine, files) => {
          if (w.fail.send) throw new Error("Limit erreicht");
          w.sent.push([sessionID, routine.prompt, ...files]);
        },
        answerWithin: 40,
        changed: () => undefined,
        now: () => 1,
      });
      await routines.load();
      return {
        ...routines,
        /** Adds a routine, or changes the one with this ID. */
        put: async (owner: RoutineOwner, config: RoutineConfig, id?: string) => (id ? (await routines.save(owner, id, config), id) : (await routines.add(owner, [config]))[0]!),
      };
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
  sessions: ["ses-1"],
  directory: "/work",
  runPrompt: "Startauftrag",
  routine: { enabled, trigger: daily.trigger, prompt: daily.prompt, automationId },
});

describe("several routines", () => {
  it("keeps one automation per routine for a bot and a team", async () => {
    const w = world();
    const r = await w.start();
    await r.put(BOT, daily);
    await r.put(BOT, hourly);
    await r.put(TEAM, hourly);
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
    const id = await r.put(BOT, daily);
    await r.put(BOT, hourly);
    await r.put(BOT, { ...daily, prompt: "Neu" }, id);
    expect(w.log).toEqual(["create auto-1", "create auto-2", "delete auto-1", "create auto-3"]);
    await r.put(BOT, { ...daily, enabled: false }, id);
    expect(w.items.map((item) => item.id)).toEqual(["auto-2"]);
    expect(r.list(BOT).map((item) => item.status)).toEqual(["off", "active"]);
  });

  it("removes one routine or all of an owner, but no automation of anybody else", async () => {
    const w = world();
    w.items.push({ ...legacyAutomation("mine"), name: "Von Hand" });
    const r = await w.start();
    const id = await r.put(BOT, daily);
    await r.put(BOT, hourly);
    await r.put(TEAM, daily);
    await expect(r.remove(TEAM, id)).rejects.toThrow();
    expect(r.list()).toHaveLength(3);
    await r.remove(BOT, id);
    expect(r.list(BOT).map((item) => item.name)).toEqual(["Stündlich"]);
    await r.leave([BOT]);
    await r.settleLeaving(() => false);
    expect(w.items.map((item) => item.id)).toEqual(["mine", "auto-3"]);
    expect(w.stored().removed).toEqual([]);
  });

  it("does not create a second automation when the answer gets lost", async () => {
    const w = world();
    const r = await w.start();
    w.fail.create = "after";
    await r.put(BOT, daily);
    expect([w.items.length, r.list()[0]!.status, r.list()[0]!.automationId]).toEqual([1, "active", "auto-1"]);
  });

  it("finds its automation again after a crash before the ID was stored", async () => {
    const w = world();
    await (await w.start()).put(BOT, daily);
    const data = w.stored();
    data.routines[0].known[0].id = null;
    data.routines[0].known[0].verified = false;
    data.routines[0].pending = true;
    w.disk = JSON.stringify(data);
    const r = await w.start();
    await r.reconcile();
    expect([w.log, r.list()[0]!.automationId]).toEqual([["create auto-1"], "auto-1"]);
  });

  it("shows a failure at the routine and tries again at the next comparison", async () => {
    const w = world();
    const r = await w.start();
    w.fail.create = "before";
    await r.put(BOT, daily);
    expect(r.list()[0]).toMatchObject({ status: "error", error: "refused" });
    w.fail = {};
    await r.reconcile();
    expect(r.list()[0]).toMatchObject({ status: "active", error: null });
  });

  it("changes nothing at the host while the list is not available", async () => {
    const w = world();
    const r = await w.start();
    await r.put(BOT, daily);
    w.fail.list = true;
    await r.put(BOT, hourly);
    await r.reconcile();
    expect([w.log, r.list().map((item) => item.status)]).toEqual([["create auto-1"], ["error", "error"]]);
    w.fail = {};
    await r.reconcile();
    expect(r.list().map((item) => item.status)).toEqual(["active", "active"]);
  });

  it("remembers a removed routine until its automation is gone, without holding up the others", async () => {
    const w = world();
    let r = await w.start();
    const id = await r.put(BOT, daily);
    w.fail.delete = (item) => item === "auto-1";
    await r.remove(BOT, id);
    await r.put(TEAM, hourly);
    expect(r.list().map((item) => item.status)).toEqual(["active"]);
    expect(w.stored().removed).toMatchObject([{ id, known: [{ id: "auto-1" }] }]);
    w.fail = {};
    r = await w.start();
    await r.reconcile();
    expect(w.items.map((item) => item.id)).toEqual(["auto-2"]);
    expect(w.stored().removed).toEqual([]);
  });

  it("does not start a routine the user has paused when it is moved to another chat", async () => {
    const w = world();
    const r = await w.start();
    await r.put(BOT, daily);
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
    const id = await r.put(BOT, daily);
    w.items = [];
    await r.refresh();
    expect(r.list()[0]!.status).toBe("missing");
    r = await w.start();
    await r.reconcile();
    expect([r.list()[0]!.status, w.items]).toEqual(["missing", []]);
    await r.put(BOT, daily, id);
    expect([r.list()[0]!.status, w.items.length, w.stored().removed]).toEqual(["active", 1, []]);
  });

  it("creates no second one while the folder is switched off, and removes it for certain", async () => {
    const w = world();
    const r = await w.start();
    const id = await r.put(BOT, daily);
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
    } else await r.put(BOT, daily);
    w.fail.create = "before";
    await r.put(BOT, { ...daily, prompt: "Neu" }, r.list()[0]!.id);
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
    await r.put(BOT, { ...daily, prompt: "Neu" }, r.list()[0]!.id);
    expect([r.list()[0]!.status, r.isUnfinished(), w.items.length]).toEqual(["error", true, 1]);
    w.fail = {};
    r = await w.start();
    await r.reconcile();
    expect([w.items.map((item) => item.action.prompt), r.isUnfinished()]).toEqual([["Neu"], false]);
  });

  it("shows what the user does with the automation and which chat it belongs to", async () => {
    const w = world();
    const r = await w.start();
    await r.put(BOT, daily);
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
    await expect(r.put(BOT, daily)).rejects.toThrow("disk full");
    expect([r.list(), w.log]).toEqual([[], []]);
  });

  it("refuses invalid routines, foreign IDs and too many of them", async () => {
    const w = world();
    const r = await w.start();
    await expect(r.put(BOT, { ...daily, prompt: " " })).rejects.toThrow();
    await expect(r.put(BOT, { ...daily, trigger: { type: "cron", cron: "" } })).rejects.toThrow();
    const id = await r.put(BOT, daily);
    await expect(r.put(TEAM, daily, id)).rejects.toThrow();
    for (let i = 1; i < MAX_ROUTINES; i++) await r.put(BOT, daily);
    await expect(r.put(BOT, daily)).rejects.toThrow();
    await r.put(TEAM, daily);
    expect(r.list()).toHaveLength(MAX_ROUTINES + 1);
  });
});

describe("findings of review 88", () => {
  it.each([
    ["another chat", { action: { type: "prompt", prompt: "Fremd", to: { session: "ses-fremd" } } }],
    ["the mark of another routine", { state: { agentSidebarRoutine: "routine-fremd" } }],
    ["another kind of action", { action: { type: "code", code: "1" } }],
  ])("never deletes an automation with the stored ID but %s (K181)", async (_name, other) => {
    for (const end of ["off", "remove", "leave", "change"]) {
      const w = world();
      w.items.push({ ...legacyAutomation("old"), ...other });
      const r = await w.start();
      await r.takeOver([legacy("old")]);
      await r.reconcile();
      expect(r.list()[0]).toMatchObject({ status: "error" });
      const id = r.list()[0]!.id;
      if (end === "off") await r.put(BOT, { ...daily, enabled: false }, id);
      if (end === "remove") await r.remove(BOT, id);
      if (end === "leave") {
        await r.leave([BOT]);
        await r.settleLeaving(() => false);
      }
      if (end === "change") {
        await r.put(BOT, daily, id);
        expect(r.list()[0]!.status).toBe("active");
      }
      expect(w.items.map((item) => item.id)).toEqual(end === "change" ? ["old", "auto-1"] : ["old"]);
      expect(w.log.filter((entry) => entry.startsWith("delete"))).toEqual([]);
    }
  });

  it.each([true, false])("creates nothing new until the old one is gone, however often that fails (K182), taken over: %s", async (old) => {
    const w = world();
    let r = await w.start();
    if (old) {
      w.items.push(legacyAutomation("old"));
      await r.takeOver([legacy("old")]);
      await r.reconcile();
    } else await r.put(BOT, daily);
    w.fail.delete = () => true;
    await r.put(BOT, { ...daily, prompt: "Neu" }, r.list()[0]!.id);
    for (let i = 0; i < 3; i++) {
      if (i === 1) r = await w.start();
      await r.reconcile();
      expect([w.items.map((item) => item.action.prompt), r.list()[0]!.status]).toEqual([["Berichte"], "error"]);
    }
    w.fail = {};
    await r.reconcile();
    expect([w.items.map((item) => item.action.prompt), r.list()[0]!.status]).toEqual([["Neu"], "active"]);
  });

  it("does not forget an automation whose ID was never stored while its folder is hidden (W243)", async () => {
    const w = world();
    let r = await w.start();
    w.failAfterCreate = true;
    const id = await r.put(BOT, daily);
    expect([w.items.length, w.stored().routines[0].known]).toEqual([1, [{ id: null, sessions: ["ses-1"], directory: "/work", verified: false, foreign: false }]]);
    w.failAfterCreate = false;
    w.fail = {};
    w.hidden = true;
    r = await w.start();
    await r.remove(BOT, id);
    expect([w.items.length, w.stored().removed.length, r.isUnfinished()]).toEqual([1, 1, true]);
    w.hidden = false;
    await r.reconcile();
    expect([w.items, w.stored().removed]).toEqual([[], []]);
  });

  it("changes nothing at the host any more once it is closing (W245)", async () => {
    const w = world();
    const r = await w.start();
    const id = await r.put(BOT, daily);
    let release = () => {};
    w.beforeDelete = () => new Promise<void>((resolve) => (release = resolve));
    const saving = r.put(BOT, { ...daily, prompt: "Neu" }, id);
    await new Promise((resolve) => setTimeout(resolve, 5));
    const closed = r.close(1_000);
    release();
    await closed;
    await saving.catch(() => undefined);
    const disk = w.disk;
    await expect(r.put(BOT, hourly)).rejects.toThrow();
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect([w.log, w.disk]).toEqual([["create auto-1", "delete auto-1"], disk]);
    // The next one finishes what was cut off.
    w.beforeDelete = null;
    const next = await w.start();
    await next.reconcile();
    expect(w.items.map((item) => item.action.prompt)).toEqual(["Neu"]);
  });

  it("gives a renamed routine its new name at the host, but takes over old names as they are (H156)", async () => {
    const w = world();
    w.items.push({ ...legacyAutomation("old"), name: "Früher" });
    const r = await w.start();
    await r.takeOver([legacy("old")]);
    await r.reconcile();
    expect(w.log).toEqual([]);
    await r.put(BOT, { ...daily, name: "Umbenannt" }, r.list()[0]!.id);
    expect(w.items.map((item) => item.name)).toEqual(["Umbenannt"]);
  });

  it("does not wait forever for the host (H158)", async () => {
    const w = world();
    const r = await w.start();
    await r.put(BOT, daily);
    w.fail.hang = true;
    await r.reconcile();
    expect(r.list()[0]!.status).toBe("error");
    w.fail = {};
    await r.reconcile();
    expect([r.list()[0]!.status, w.log]).toEqual(["active", ["create auto-1"]]);
  });

  it("refuses a change based on an outdated view (K184)", async () => {
    const w = world();
    const r = await w.start();
    const id = await r.put(BOT, daily);
    await r.save(BOT, id, { ...daily, prompt: "Fenster 1" }, daily);
    await expect(r.save(BOT, id, { ...daily, prompt: "Fenster 2" }, daily)).rejects.toThrow();
    await expect(r.remove(BOT, id, daily)).rejects.toThrow();
    expect(r.list()[0]!.prompt).toBe("Fenster 1");
  });

  it("removes routines of a missing owner only if its deletion had begun (K183)", async () => {
    const w = world();
    let r = await w.start();
    await r.put(BOT, daily);
    await r.put(TEAM, daily);
    await r.settleLeaving(() => false);
    expect(r.list()).toHaveLength(2);
    await r.leave([BOT, TEAM]);
    r = await w.start();
    // The deletion of the team was not carried out.
    await r.settleLeaving((owner) => owner.teamId !== null);
    expect([r.list().map((item) => item.teamId), w.items.length, w.stored().leaving]).toEqual([["team-a"], 1, []]);
  });
});

describe("findings of review 89", () => {
  it("leaves its own automation alone once it writes to another chat, and does not offer it (K181)", async () => {
    const w = world();
    const r = await w.start();
    const id = await r.put(BOT, daily);
    w.items[0]!.action.to.session = "ses-fremd";
    await r.refresh();
    expect(r.isUnfinished()).toBe(true);
    await r.reconcile();
    expect(r.list()[0]).toMatchObject({ status: "error", automationId: null });
    await r.remove(BOT, id);
    expect([w.items.map((item) => item.id), w.stored().removed]).toEqual([["auto-1"], []]);
  });

  it.each(["save", "remove", "new instance"])("waits for an automation that is created late (K185), %s", async (what) => {
    const w = world();
    let r = await w.start();
    let release = () => {};
    w.beforeCreate = () => new Promise<void>((resolve) => (release = resolve));
    const id = await r.put(BOT, daily);
    expect([w.items, r.list()[0]!.status]).toEqual([[], "error"]);
    w.beforeCreate = null;
    if (what === "remove") await r.remove(BOT, id);
    else {
      if (what === "new instance") {
        await r.close(100);
        r = await w.start();
      }
      await r.put(BOT, { ...daily, prompt: "Neu" }, id);
    }
    await r.reconcile();
    expect(w.items).toEqual([]);
    release();
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(w.items).toHaveLength(1);
    await r.reconcile();
    expect([w.items.map((item) => item.action.prompt), w.stored().removed, r.isUnfinished()]).toEqual([what === "remove" ? [] : ["Neu"], [], false]);
  });

  it("replaces a taken over automation that no list shows only after deleting it (K186)", async () => {
    const w = world();
    w.items.push(legacyAutomation("old"));
    w.unlisted = ["old"];
    const r = await w.start();
    await r.takeOver([legacy("old")]);
    await r.reconcile();
    expect(r.list()[0]!.status).toBe("missing");
    const id = r.list()[0]!.id;
    w.fail.delete = () => true;
    await r.put(BOT, daily, id);
    expect([w.items.map((item) => item.id), r.list()[0]!.status]).toEqual([["old"], "error"]);
    w.fail = {};
    await r.reconcile();
    expect([w.log, w.items.length, r.list()[0]!.status]).toEqual([["delete old", "create auto-1"], 1, "active"]);
  });

  it("never deletes an unlisted automation that is noted for two routines (K186)", async () => {
    const w = world();
    w.items.push(legacyAutomation("old"));
    w.unlisted = ["old"];
    const r = await w.start();
    await r.takeOver([legacy("old"), { ...legacy("old"), agentId: "bot-b" }]);
    await r.reconcile();
    await r.remove(BOT, r.list()[0]!.id);
    expect(w.items.map((item) => item.id)).toEqual(["old"]);
  });
});

describe("findings of review 90", () => {
  it.each(["chat", "mark"])("withholds an automation at once when a look shows a different %s (K181)", async (what) => {
    const w = world();
    const r = await w.start();
    await r.put(BOT, daily);
    expect(r.list()[0]!.automationId).toBe("auto-1");
    if (what === "chat") w.items[0]!.action.to.session = "ses-fremd";
    else w.items[0]!.state = { agentSidebarRoutine: "routine-fremd" };
    await r.refresh();
    expect(r.list()[0]).toMatchObject({ status: "error", automationId: null });
  });

  it.each(["remove", "save", "off"])("never deletes what was once found to be foreign, even out of sight and after a restart (K187), %s", async (what) => {
    for (const own of [true, false]) {
      const w = world();
      let r = await w.start();
      if (own) await r.put(BOT, daily);
      else {
        w.items.push(legacyAutomation("old"));
        await r.takeOver([legacy("old")]);
      }
      const foreign = w.items[0]!.id;
      w.items[0]!.action.to.session = "ses-fremd";
      if (own) await r.refresh();
      else await r.reconcile();
      w.unlisted = [foreign];
      r = await w.start();
      await r.reconcile();
      const id = r.list()[0]!.id;
      if (what === "remove") await r.remove(BOT, id);
      else await r.put(BOT, { ...daily, enabled: what === "save" }, id);
      expect(w.items.some((item) => item.id === foreign)).toBe(true);
      expect(w.log.filter((entry) => entry.startsWith("delete"))).toEqual([]);
      expect(r.isUnfinished()).toBe(false);
    }
  });

  it("creates no replacement while an unlisted automation is noted for two routines (K186)", async () => {
    const w = world();
    w.items.push(legacyAutomation("old"));
    w.unlisted = ["old"];
    const r = await w.start();
    await r.takeOver([legacy("old"), { ...legacy("old"), agentId: "bot-b" }]);
    await r.reconcile();
    const [a, b] = r.list();
    await r.put(BOT, { ...daily, prompt: "Neu" }, a!.id);
    expect([r.list()[0]!.status, w.log]).toEqual(["error", []]);
    // Once only one of them is left, it is clear whose it is.
    await r.remove({ agentId: "bot-b", teamId: null }, b!.id);
    await r.reconcile();
    expect([r.list()[0]!.status, w.log]).toEqual(["active", ["delete old", "create auto-1"]]);
  });
});

describe("findings of review 91", () => {
  /** The automation is pointed at another chat, seen once, and then no longer listed. */
  async function lost(look: (w: ReturnType<typeof world>, r: Awaited<ReturnType<ReturnType<typeof world>["start"]>>) => Promise<void>, removed = false) {
    const w = world();
    const r = await w.start();
    const id = await r.put(BOT, daily);
    if (removed) {
      w.fail.delete = () => true;
      await r.remove(BOT, id);
    }
    w.fail = {};
    w.items[0]!.action.to.session = "ses-fremd";
    await look(w, r);
    w.unlisted = ["auto-1"];
    w.fail = {};
    return { w, r, id };
  }

  it.each(["refresh", "reconcile"] as const)("holds on to a foreign automation although that could not be stored (K187), %s", async (look) => {
    const { w, r, id } = await lost(async (w, r) => {
      w.fail.write = true;
      await r[look]();
      expect(r.isUnfinished()).toBe(true);
    });
    await r.reconcile();
    expect(w.stored().routines[0].known[0].foreign).toBe(true);
    await r.remove(BOT, id);
    expect([w.items.length, w.stored().removed]).toEqual([1, []]);
  });

  it("notes a foreign automation although the routine shows an error (K188)", async () => {
    const { w, r, id } = await lost(async (w, r) => {
      w.fail.list = true;
      await r.reconcile();
      expect(r.list()[0]!.status).toBe("error");
      w.fail = {};
      await r.refresh();
    });
    await r.put(BOT, { ...daily, enabled: false }, id);
    expect(w.items.map((item) => item.id)).toEqual(["auto-1"]);
  });

  it("notes it for a removed routine as well, and is done with it then (K188)", async () => {
    const { w, r } = await lost((_, r) => r.refresh(), true);
    await r.reconcile();
    expect([w.items.length, w.stored().removed, r.isUnfinished()]).toEqual([1, [], false]);
    const again = await lost((_, r) => r.reconcile(), true);
    expect([again.w.items.length, again.w.stored().removed]).toEqual([1, []]);
  });
});

describe("findings of review 92", () => {
  async function foreign() {
    const w = world();
    const r = await w.start();
    const id = await r.put(BOT, daily);
    w.items[0]!.action.to.session = "ses-fremd";
    return { w, r, id };
  }

  it("notes a foreign automation although its folder gives no answer afterwards (K189)", async () => {
    const { w, r, id } = await foreign();
    w.folderFails = true;
    await r.reconcile();
    w.folderFails = false;
    w.unlisted = ["auto-1"];
    await r.remove(BOT, id);
    expect([w.items.length, w.stored().removed]).toEqual([1, []]);
  });

  it("withholds a foreign automation already while that is being stored (K181)", async () => {
    const { w, r } = await foreign();
    let release = () => {};
    w.beforeWrite = () => new Promise<void>((resolve) => (release = resolve));
    const looking = r.refresh();
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(r.list()[0]).toMatchObject({ status: "error", automationId: null });
    w.beforeWrite = null;
    release();
    await looking;
  });

  it("goes on with an automation that the user has pointed back at its chat", async () => {
    const { w, r } = await foreign();
    await r.refresh();
    w.items[0]!.action.to.session = "ses-1";
    await r.reconcile();
    expect(r.list()[0]).toMatchObject({ status: "active", automationId: "auto-1" });
    expect([w.log, w.stored().routines[0].known[0].foreign, r.isUnfinished()]).toEqual([["create auto-1"], false, false]);
  });
});

describe("findings of review 93", () => {
  async function two() {
    const w = world();
    const r = await w.start();
    await r.put(BOT, daily);
    await r.put(TEAM, hourly);
    return { w, r };
  }

  it("withholds all foreign automations of an answer at the same time (K181)", async () => {
    const { w, r } = await two();
    for (const item of w.items) item.action.to.session = "ses-fremd";
    let release = () => {};
    w.beforeWrite = () => new Promise<void>((resolve) => (release = resolve));
    const looking = r.refresh();
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(r.list().map((item) => [item.status, item.automationId])).toEqual([["error", null], ["error", null]]);
    w.beforeWrite = null;
    release();
    await looking;
  });

  it.each([false, true])("notes what an answer shows about other routines (K189), removed: %s", async (removed) => {
    const { w, r } = await two();
    const id = r.list(TEAM)[0]!.id;
    if (removed) {
      w.fail.delete = () => true;
      await r.remove(TEAM, id);
      w.fail = {};
    }
    w.items[1]!.action.to.session = "ses-fremd";
    // Only the bot is compared, then the automation of the team is out of sight.
    w.beforeWrite = async () => void (w.unlisted = ["auto-2"]);
    await r.reconcile(BOT);
    w.beforeWrite = null;
    expect(w.unlisted).toEqual(["auto-2"]);
    if (!removed) await r.remove(TEAM, id);
    await r.reconcile();
    expect([w.items.map((item) => item.id), w.stored().removed]).toEqual([["auto-1", "auto-2"], []]);
  });
});

describe("findings of review 94", () => {
  it("checks the automation it keeps once more after removing its duplicates (K190)", async () => {
    const w = world();
    const r = await w.start();
    const id = await r.put(BOT, daily);
    w.items.push({ ...structuredClone(w.items[0]!), id: "double" });
    w.beforeDelete = async () => void (w.items[0]!.action.to.session = "ses-fremd");
    await r.reconcile();
    w.beforeDelete = null;
    expect(w.items.map((item) => item.id)).toEqual(["auto-1"]);
    expect(r.list()[0]).toMatchObject({ status: "error", automationId: null });
    expect(w.stored().routines[0].known[0]).toMatchObject({ id: "auto-1", foreign: true });
    w.unlisted = ["auto-1"];
    await r.remove(BOT, id);
    expect([w.items.length, w.stored().removed]).toEqual([1, []]);
  });
});

describe("findings of review 96", () => {
  it("shows a removed routine until the host confirms that it is gone (K192)", async () => {
    const w = world();
    let r = await w.start();
    const id = await r.put(BOT, daily);
    w.fail.delete = () => true;
    await r.remove(BOT, id);
    expect(r.list()).toEqual([]);
    expect(r.removing(BOT)).toEqual([{ id, name: daily.name, trigger: daily.trigger, error: expect.any(String) }]);
    expect(r.removing(TEAM)).toEqual([]);
    r = await w.start();
    expect(r.removing(BOT)).toHaveLength(1);
    w.fail = {};
    await r.reconcile();
    expect([r.removing(BOT), w.items]).toEqual([[], []]);
  });

  it("confirms nothing while the host gives no answer (K191)", async () => {
    const w = world();
    const r = await w.start();
    const id = await r.put(BOT, daily);
    await r.confirm(BOT, id, "auto-1", "active");
    await expect(r.confirm(TEAM, id, "auto-1", "active")).rejects.toThrow();
    w.fail.list = true;
    await expect(r.confirm(BOT, id, "auto-1", "active")).rejects.toThrow();
  });
});

describe("findings of review 97", () => {
  it("does not confirm an automation that is left over after switching off or changing its routine (K193)", async () => {
    for (const change of [{ enabled: false }, { prompt: "Neu" }]) {
      const w = world();
      const r = await w.start();
      const id = await r.put(BOT, daily);
      w.fail.delete = () => true;
      await r.put(BOT, { ...daily, ...change }, id);
      expect(w.items.map((item) => item.id)).toEqual(["auto-1"]);
      await expect(r.confirm(BOT, id, "auto-1", "active")).rejects.toThrow();
      expect(r.list()[0]).toMatchObject({ status: "error", automationId: null, error: expect.any(String) });
    }
  });

  it.each([undefined, "unbekannt"])("does not confirm the state %s of the host (W247)", async (status) => {
    const w = world();
    const r = await w.start();
    const id = await r.put(BOT, daily);
    w.items[0]!.status = status;
    await expect(r.confirm(BOT, id, "auto-1", "active")).rejects.toThrow();
    await expect(r.confirm(BOT, id, "auto-1", String(status))).rejects.toThrow();
  });
});

describe("findings of review 100", () => {
  it("takes automations away while their chat is not ready, and asks for it only once (K195, H167)", async () => {
    const w = world();
    const r = await w.start();
    await r.put(BOT, daily);
    await r.put(BOT, hourly);
    w.unprepared = true;
    w.targets = 0;
    await r.reconcile();
    expect([w.targets, w.items]).toEqual([1, []]);
    expect(r.list().map((item) => [item.status, item.error, item.enabled])).toEqual([["error", "Modell fehlt", true], ["error", "Modell fehlt", true]]);
    expect(r.isUnfinished()).toBe(true);
    // Also after a restart they come back by themselves instead of counting as deleted.
    w.unprepared = false;
    const again = await w.start();
    await again.reconcile();
    expect(again.list().map((item) => item.status)).toEqual(["active", "active"]);
    expect(w.items).toHaveLength(2);
  });

  it.each(["deleted", "foreign"])("does not bring back by itself what the user has %s in OpenCode (K196)", async (what) => {
    const w = world();
    const r = await w.start();
    await r.put(BOT, daily);
    if (what === "deleted") w.items = [];
    else w.items[0]!.action.to.session = "ses-fremd";
    w.unprepared = true;
    await r.reconcile();
    w.unprepared = false;
    await r.reconcile();
    expect(r.list()[0]!.status).toBe(what === "deleted" ? "missing" : "error");
    expect([w.log, w.items.length]).toEqual([["create auto-1"], what === "deleted" ? 0 : 1]);
  });

  it("does not bring back what the user has deleted after it could not be taken away (K196)", async () => {
    const w = world();
    const r = await w.start();
    await r.put(BOT, daily);
    w.unprepared = true;
    w.fail.delete = () => true;
    await r.reconcile();
    w.items = [];
    Object.assign(w, { unprepared: false, fail: {} });
    await r.reconcile();
    expect([r.list()[0]!.status, w.log]).toEqual(["missing", ["create auto-1"]]);
  });

  it.each(["deletes", "diverts"])("does not bring back what the user %s while it is being taken away (K196)", async (what) => {
    const w = world();
    const r = await w.start();
    await r.put(BOT, daily);
    w.unprepared = true;
    if (what === "deletes") w.beforeDelete = async () => void (w.items = []);
    else {
      // Between the first look and the one right before the deletion.
      let looks = 0;
      w.beforeList = () => {
        if (++looks === 3) w.items[0]!.action.to.session = "ses-fremd";
      };
    }
    await r.reconcile();
    Object.assign(w, { unprepared: false, beforeDelete: null, beforeList: null });
    await r.reconcile();
    expect(w.log).toEqual(["create auto-1"]);
    expect([r.list()[0]!.status, w.items.length]).toEqual(what === "deletes" ? ["missing", 0] : ["error", 1]);
  });

  it("brings back what it has taken away although the proof came late", async () => {
    const w = world();
    const r = await w.start();
    await r.put(BOT, daily);
    w.unprepared = true;
    w.beforeDelete = async () => void (w.fail.list = true);
    await r.reconcile();
    expect([w.items, r.list()[0]!.status]).toEqual([[], "error"]);
    Object.assign(w, { unprepared: false, beforeDelete: null, fail: {} });
    await r.reconcile();
    expect([r.list()[0]!.status, w.items.length]).toEqual(["active", 1]);
  });

  it("also takes away an automation that the host does not list (W251)", async () => {
    const w = world();
    const r = await w.start();
    await r.put(BOT, daily);
    w.unlisted = ["auto-1"];
    w.unprepared = true;
    await r.reconcile();
    expect(w.items).toEqual([]);
  });

  it("switches it off as well when the proof of the deletion comes late (K197)", async () => {
    const w = world();
    const r = await w.start();
    const id = await r.put(BOT, daily);
    let looks = 0;
    w.beforeList = () => {
      if (++looks === 3) w.items[0]!.status = "paused";
    };
    w.beforeDelete = async () => void (w.fail.list = true);
    await r.put(BOT, { ...daily, prompt: "Neu" }, id);
    expect([w.items, r.list()[0]!.status, r.isUnfinished()]).toEqual([[], "error", true]);
    Object.assign(w, { fail: {}, beforeDelete: null, beforeList: null });
    await r.reconcile();
    expect([w.items, r.list()[0]]).toMatchObject([[], { status: "off", enabled: false, prompt: "Neu" }]);
  });

  it("switches a routine off that is paused while it is being replaced", async () => {
    const w = world();
    const r = await w.start();
    const id = await r.put(BOT, daily);
    let looks = 0;
    w.beforeList = () => {
      if (++looks === 3) w.items[0]!.status = "paused";
    };
    await r.put(BOT, { ...daily, prompt: "Neu" }, id);
    expect([w.items, r.list()[0]]).toMatchObject([[], { status: "off", enabled: false, prompt: "Neu" }]);
  });

  it("brings back what the user has deleted and then saved again", async () => {
    const w = world();
    const r = await w.start();
    const id = await r.put(BOT, daily);
    w.items = [];
    w.unprepared = true;
    await r.put(BOT, { ...daily, prompt: "Neu" }, id);
    w.unprepared = false;
    await r.reconcile();
    expect([w.items.length, r.list()[0]!.status]).toEqual([1, "active"]);
  });

  it.each([
    ["unlisted", false],
    ["unlisted", true],
    ["just now", false],
    ["just now", true],
  ])("does not start again what was paused: %s, while saving: %s (K197)", async (what, saving) => {
    const w = world();
    const r = await w.start();
    const id = await r.put(BOT, daily);
    w.unprepared = true;
    if (what === "unlisted") {
      w.items[0]!.status = "paused";
      w.unlisted = ["auto-1"];
    } else {
      let looks = 0;
      w.beforeList = () => {
        if (++looks === 3) w.items[0]!.status = "paused";
      };
    }
    if (saving) await r.put(BOT, { ...daily, prompt: "Neu" }, id);
    else await r.reconcile();
    Object.assign(w, { unprepared: false, beforeList: null, unlisted: [] });
    await r.reconcile();
    expect([w.items, r.list()[0]!.status]).toEqual([[], "missing"]);
  });

  it("leaves a paused automation alone, which does not run anyway", async () => {
    const w = world();
    const r = await w.start();
    await r.put(BOT, daily);
    w.items[0]!.status = "paused";
    w.unprepared = true;
    await r.reconcile();
    expect([w.items.map((item) => item.id), r.list()[0]!.status]).toEqual([["auto-1"], "error"]);
    w.unprepared = false;
    await r.reconcile();
    expect([w.items.map((item) => item.id), r.list()[0]!.status]).toEqual([["auto-1"], "paused"]);
  });

  it("says so when the automation could not be taken away", async () => {
    const w = world();
    const r = await w.start();
    await r.put(BOT, daily);
    w.unprepared = true;
    w.fail.delete = () => true;
    await r.reconcile();
    expect(r.list()[0]!.error).toMatch(/Modell fehlt.*may still run|Modell fehlt.*möglicherweise noch/);
    w.unprepared = false;
    w.fail = {};
    await r.reconcile();
    expect([w.items.map((item) => item.id), r.list()[0]!.status]).toEqual([["auto-1"], "active"]);
  });
});

describe("taking over the single routine", () => {
  it("preserves the historical empty prompt fallback even under English (H223)", async () => {
    const w = world();
    const old = legacy("old");
    old.routine.prompt = "";
    const host = legacyAutomation("old");
    host.action.prompt = "Führe deine Aufgabe aus.";
    w.items.push(host);
    const r = await w.start();
    await withCallLocale("en", () => r.takeOver([{ ...old, runPrompt: "" }]));
    await r.reconcile();
    expect(r.list(BOT)).toMatchObject([{ prompt: host.action.prompt, status: "active", automationId: "old" }]);
    expect(w.log).toEqual([]);
  });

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
    await r.remove(BOT, r.list()[0]!.id);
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
  const routine = { ...BOT, ...daily, id: "r1", created: 1, known: [], pending: true };
  const file = { version: 1, routines: [routine], removed: [], migrated: [], leaving: [] };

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
    await expect(r.put(BOT, daily)).rejects.toThrow();
    await expect(r.takeOver([legacy(null)])).rejects.toThrow();
    await expect(r.reconcile()).rejects.toThrow();
    expect([w.disk, w.log]).toEqual([before, []]);
  });

  it("keeps fields it does not know", async () => {
    const w = world({ ...file, later: { a: 1 }, routines: [{ ...routine, extra: true }] });
    const r = await w.start();
    await r.put(BOT, { ...daily, name: "Neu" }, "r1");
    expect(w.stored()).toMatchObject({ later: { a: 1 }, routines: [{ name: "Neu", extra: true }] });
  });
});

describe("routines for changed files", () => {
  const files = { name: "Bei Änderung", enabled: true, trigger: { type: "files" as const, patterns: ["docs"] }, prompt: "Prüfe" };

  it("watches instead of creating an automation, also after a restart", async () => {
    const w = world();
    const r = await w.start();
    const id = await r.put(BOT, files);
    expect(r.list()[0]).toMatchObject({ status: "active", automationId: null, known: [], pending: false });
    expect([[...w.watched], w.log]).toEqual([[[id, ["/work", "docs"]]], []]);
    await r.close(0);
    expect(w.watched.size).toBe(0);
    const again = await w.start();
    await again.reconcile();
    expect([[...w.watched.keys()], again.isUnfinished()]).toEqual([[id], false]);
  });

  it("switches between a schedule and files without leaving anything behind", async () => {
    const w = world();
    const r = await w.start();
    const id = await r.put(BOT, daily);
    await r.put(BOT, files, id);
    expect([w.items, w.watched.size, r.list()[0]!.status]).toEqual([[], 1, "active"]);
    await r.put(BOT, daily, id);
    expect([w.items.length, w.watched.size]).toEqual([1, 0]);
  });

  it("does not watch as long as the old automation may still run", async () => {
    const w = world();
    const r = await w.start();
    const id = await r.put(BOT, daily);
    w.fail.delete = () => true;
    await r.put(BOT, files, id);
    expect([w.items.length, w.watched.size, r.list()[0]!.status, r.isUnfinished()]).toEqual([1, 0, "error", true]);
    w.fail = {};
    await r.reconcile();
    expect([w.items.length, w.watched.size, r.list()[0]!.status]).toEqual([0, 1, "active"]);
  });

  it.each(["off", "removed"])("stops watching once it is %s", async (what) => {
    const w = world();
    const r = await w.start();
    const id = await r.put(BOT, files);
    await (what === "off" ? r.put(BOT, { ...files, enabled: false }, id) : r.remove(BOT, id));
    expect(w.watched.size).toBe(0);
    await expect(r.start(id, ["docs/a"])).rejects.toThrow();
    expect(w.sent).toEqual([]);
  });

  it("sends the task with the files and remembers when", async () => {
    const w = world();
    const r = await w.start();
    const id = await r.put(TEAM, files);
    await r.start(id, ["docs/a"]);
    expect(w.sent).toEqual([["ses-1", "Prüfe", "docs/a"]]);
    expect(r.list()[0]!.lastRunAt).toBe(1);
    expect(w.stored().routines[0].lastStart).toBe(1);
    await expect(r.start(id, [], BOT)).rejects.toThrow();
    await expect(r.start(id, [], TEAM, { ...files, prompt: "Alt" })).rejects.toThrow();
  });

  it("does not run in a chat that is not ready, and starts none that has an automation", async () => {
    const w = world();
    const r = await w.start();
    const id = await r.put(TEAM, files);
    w.unprepared = true;
    await expect(r.start(id)).rejects.toThrow("Modell fehlt");
    w.unprepared = false;
    const other = await r.put(BOT, daily);
    await expect(r.start(other)).rejects.toThrow();
    expect(w.sent).toEqual([]);
  });

  it("shows when watching fails and what kept a run from starting", async () => {
    const w = world();
    const r = await w.start();
    w.fail.watch = true;
    await r.put(BOT, files);
    expect(r.list()[0]).toMatchObject({ status: "error", error: "Ordner fehlt" });
    w.fail = {};
    await r.reconcile();
    w.problem = "Zu oft";
    expect(r.list()[0]).toMatchObject({ status: "active", error: "Zu oft" });
  });

  it("refuses patterns that cannot be used", async () => {
    const r = await world().start();
    for (const patterns of [[], ["../x"]]) await expect(r.put(BOT, { ...files, trigger: { type: "files", patterns } })).rejects.toThrow();
    expect(r.list()).toEqual([]);
  });
});

it("keeps a routine that works when a schedule with a slip is saved, and lets a broken one be switched off", async () => {
  const w = world();
  const r = await w.start();
  const id = await r.put(BOT, daily);
  const broken = { ...daily, trigger: { type: "cron" as const, cron: "0 99 * * *" } };
  await expect(r.put(BOT, broken, id)).rejects.toThrow("99");
  expect([w.log, r.list()[0]]).toMatchObject([["create auto-1"], { status: "active", trigger: daily.trigger }]);
  await r.put(BOT, { ...broken, enabled: false }, id);
  expect(r.list()[0]!.status).toBe("off");
  await expect(r.put(BOT, broken, id)).rejects.toThrow("99");
});

it("sets up the old one again when OpenCode refuses what looked right (K201, K202)", async () => {
  const w = world();
  const r = await w.start();
  const id = await r.put(BOT, daily);
  w.refuses = "0 9 * FOO *";
  const odd = { ...daily, name: "Neu", prompt: "Neu", trigger: { type: "cron" as const, cron: w.refuses } };
  await expect(r.put(BOT, odd, id)).rejects.toThrow("nie");
  expect(r.list()).toMatchObject([{ ...daily, status: "active", automationId: "auto-2", pending: false }]);
  expect(w.items).toMatchObject([{ id: "auto-2", trigger: daily.trigger, action: { prompt: daily.prompt } }]);
  // One that never worked is kept with its error.
  await r.put(TEAM, odd);
  expect(r.list(TEAM)).toMatchObject([{ status: "error", error: "nie", trigger: odd.trigger }]);
});

it("goes back as well when the routine showed an error although it was running (K204)", async () => {
  const w = world();
  const r = await w.start();
  const id = await r.put(BOT, daily);
  w.chat = null;
  await r.reconcile();
  expect([r.list()[0]!.status, w.items.length]).toEqual(["error", 1]);
  w.chat = "ses-1";
  w.refuses = "0 9 * FOO *";
  await expect(r.put(BOT, { ...daily, trigger: { type: "cron", cron: w.refuses } }, id)).rejects.toThrow("nie");
  expect(r.list()[0]).toMatchObject({ ...daily, status: "active" });
  expect(w.items).toMatchObject([{ trigger: daily.trigger }]);
});

it("does not go back when OpenCode is only out of reach", async () => {
  const w = world();
  const r = await w.start();
  const id = await r.put(BOT, daily);
  w.fail.create = "before";
  await r.put(BOT, { ...daily, prompt: "Neu" }, id);
  expect(r.list()[0]).toMatchObject({ status: "error", prompt: "Neu" });
});
