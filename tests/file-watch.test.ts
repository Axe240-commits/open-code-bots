import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createFileTriggers, fileMatcher, MAX_STARTS_PER_HOUR, type FileTriggerOptions } from "../src/file-watch.js";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const cleanups: Array<() => unknown> = [];
afterEach(async () => {
  vi.useRealTimers();
  for (const work of cleanups.splice(0).reverse()) await work();
});

describe("file patterns", () => {
  it.each([
    ["docs", ["docs/a.md", "docs/tief/b.txt"], ["docs2/a", "x/docs/a"]],
    ["docs/", ["docs/a.md"], ["doc"]],
    ["*.md", ["a.md"], ["tief/a.md", "a.mdx", "amd"]],
    ["**/*.md", ["a.md", "x/y/a.md"], ["a.txt"]],
    ["src/**/*.{ts,tsx}", ["src/a.ts", "src/x/y/b.tsx"], ["src/a.js", "a.ts"]],
    ["app/[id]/page?.ts", ["app/[id]/page1.ts"], ["app/i/page1.ts", "app/[id]/page.ts"]],
    [".", ["a", "x/b"], []],
    // Decomposed, as some file systems report it.
    ["Entwürfe", ["Entwu\u0308rfe/a"], []],
  ])("%s", (pattern, yes, no) => {
    const matches = fileMatcher([pattern]);
    expect([yes.filter((file) => !matches(file)), no.filter(matches)]).toEqual([[], []]);
  });

  it("never counts .git and node_modules", () => {
    expect([".git/HEAD", "x/node_modules/a.js", "docs/.DS_Store"].filter(fileMatcher(["**"]))).toEqual([]);
  });

  it.each(["/etc", "../x", "a/../../b", "C:\\x", "{a", "a}", "{a,{b}}", "{a,b}".repeat(6), "x{,/..}", "{/etc,a}", "x".repeat(201)])("rejects %s", (pattern) => {
    expect(() => fileMatcher([pattern])).toThrow(/file pattern|Dateimuster/);
  });

  it.each(["{a,a}{a,a}{a,a}{a,a}{a,a}x", `${"*a".repeat(90)}x`, `${"**/".repeat(60)}x`, `${"**a".repeat(60)}x`])("takes no time for %s (K198)", (pattern) => {
    const matches = fileMatcher([pattern]);
    const began = performance.now();
    for (const name of ["a".repeat(255), "a/".repeat(500)]) expect(matches(name)).toBe(false);
    expect(performance.now() - began).toBeLessThan(500);
  });

  it("rejects none and too many", () => {
    expect(() => fileMatcher([])).toThrow();
    expect(() => fileMatcher(Array.from({ length: 21 }, (_, i) => `d${i}`))).toThrow();
  });
});

describe("file triggers", () => {
  async function setUp(options: Partial<FileTriggerOptions> = {}, patterns = ["**"]) {
    const directory = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "file-watch-")));
    const w = {
      directory,
      fired: [] as string[][],
      failed: [] as string[],
      isBusy: false,
      runs: [] as Array<{ started: number; ended: number | null }>,
      error: null as Error | null,
      opened: 0,
      closed: 0,
      report: (_file: string) => {},
      breakDown: () => {},
      /** Writes a file and tells the plugin, as the system would. */
      write: async (file: string, text = "x") => {
        await fs.mkdir(path.dirname(path.join(directory, file)), { recursive: true });
        await fs.writeFile(path.join(directory, file), text);
        w.report(file);
        await sleep(5);
      },
    };
    const triggers = createFileTriggers({
      fire: async (_, files) => {
        w.fired.push(files);
        if (w.error) throw w.error;
      },
      runs: () => ({ isBusy: w.isBusy, known: w.runs }),
      failed: (id) => void w.failed.push(id),
      changed: () => undefined,
      watch: (_, changed, failed) => {
        w.opened++;
        w.report = changed;
        w.breakDown = () => failed(new Error("weg"));
        return { close: () => void w.closed++ };
      },
      quiet: 30,
      patience: 120,
      gap: 0,
      ...options,
    });
    cleanups.push(() => fs.rm(directory, { recursive: true, force: true }), () => triggers.close());
    await triggers.set("r", directory, patterns);
    await sleep(5);
    return { ...triggers, w };
  }

  it("starts once for several changes, and names each file once", async () => {
    // Long enough for a busy computer, which may take a while between two of these changes.
    const { w } = await setUp({ quiet: 500, patience: 10_000 }, ["docs"]);
    for (const file of ["docs/b", "docs/a", "docs/b", "other"]) await w.write(file);
    expect(w.fired).toEqual([]);
    await sleep(1_200);
    expect(w.fired).toEqual([["docs/a", "docs/b"]]);
  });

  it("does not wait for ever for silence", async () => {
    const { w } = await setUp();
    for (let i = 0; i < 20; i++) {
      await w.write(`f${i}`);
      await sleep(8);
    }
    expect(w.fired.length).toBeGreaterThan(0);
  });

  it("ignores folders, old reports and what happened during a run of its own", async () => {
    const { w, set } = await setUp();
    await fs.writeFile(path.join(w.directory, "alt"), "x");
    await sleep(30);
    // Watched only from now on.
    await set("r", w.directory, ["*"]);
    await fs.mkdir(path.join(w.directory, "neu"));
    w.report("neu");
    w.runs = [{ started: Date.now() - 1, ended: null }];
    await w.write("selbst");
    // The run is over, but the system reports the change only now.
    w.runs = [{ started: w.runs[0]!.started, ended: Date.now() }];
    w.report("selbst");
    w.report("alt");
    await sleep(80);
    expect(w.fired).toEqual([]);
  });

  it("notices a deleted file", async () => {
    const { w } = await setUp();
    await sleep(1_600);
    w.report("weg");
    await sleep(60);
    expect(w.fired).toEqual([["weg"]]);
  });

  it("keeps changes from before a run until it is over", async () => {
    const { w } = await setUp({ quiet: 100, patience: 1_000 });
    await w.write("a");
    await w.write("beide");
    await sleep(30);
    const started = Date.now();
    w.isBusy = true;
    // Noticed before the run is recorded, as when the chat is slow to read (K199).
    await w.write("selbst");
    await w.write("beide");
    await sleep(200);
    expect(w.fired).toEqual([]);
    w.runs = [{ started, ended: Date.now() }];
    w.isBusy = false;
    await sleep(250);
    expect(w.fired).toEqual([["a", "beide"]]);
  });

  it("does not start for its own changes alone, even if the run was recorded late (K199)", async () => {
    const { w } = await setUp();
    const started = Date.now() - 1;
    await w.write("selbst");
    w.runs = [{ started, ended: Date.now() }];
    await sleep(80);
    expect(w.fired).toEqual([]);
  });

  it("recognizes its own change although the clock of the file system lags behind", async () => {
    const { w } = await setUp();
    const started = Date.now() + 20;
    const { lstat } = fs;
    const spy = vi.spyOn(fs, "lstat").mockImplementation((async (file: string) => Object.assign(await lstat(file), { ctimeMs: started - 4 })) as any);
    cleanups.push(() => spy.mockRestore());
    w.runs = [{ started, ended: null }];
    await w.write("selbst");
    w.runs = [{ started, ended: started + 10 }];
    await sleep(80);
    expect(w.fired).toEqual([]);
  });

  it("keeps a distance between two starts", async () => {
    const { w } = await setUp({ gap: 200 });
    await w.write("a");
    await sleep(60);
    await w.write("b");
    await sleep(60);
    expect(w.fired).toEqual([["a"]]);
    await sleep(200);
    expect(w.fired).toEqual([["a"], ["b"]]);
  });

  it("stops after too many starts within an hour and says so, also when it is set up anew or switched off and on (W254)", async () => {
    const { w, problem, set, keep } = await setUp({ quiet: 1 });
    for (let i = 0; i <= MAX_STARTS_PER_HOUR; i++) {
      if (i === 5) await set("r", w.directory, ["*"]);
      if (i === 8) {
        keep(new Set());
        await set("r", w.directory, ["*"]);
      }
      await sleep(3);
      await w.write("a", String(i));
      await sleep(10);
    }
    expect(w.fired).toHaveLength(MAX_STARTS_PER_HOUR);
    expect(problem("r")).toContain(String(MAX_STARTS_PER_HOUR));
  });

  it("shows why a run was not started until the next one works", async () => {
    const { w, problem } = await setUp();
    w.error = new Error("Limit erreicht");
    await w.write("a");
    await sleep(60);
    expect(problem("r")).toContain("Limit erreicht");
    w.error = null;
    await w.write("b");
    await sleep(60);
    expect([problem("r"), w.fired]).toEqual([null, [["a"], ["b"]]]);
  });

  it("does not count a run that was not started (W253)", async () => {
    const { w, problem } = await setUp({ quiet: 1 });
    w.error = new Error("Limit erreicht");
    for (let i = 0; i <= MAX_STARTS_PER_HOUR + 1; i++) {
      await w.write("a", String(i));
      await sleep(10);
    }
    expect(w.fired.length).toBeGreaterThan(MAX_STARTS_PER_HOUR);
    expect(problem("r")).toContain("Limit erreicht");
  });

  it("tells when the folder is gone or cannot be watched any more", async () => {
    const { w, set } = await setUp({ check: 20 });
    w.breakDown();
    expect([w.failed, w.closed]).toEqual([["r"], 1]);
    await set("r", w.directory, ["**"]);
    expect(w.opened).toBe(2);
    await fs.rm(w.directory, { recursive: true });
    await sleep(60);
    expect(w.failed).toEqual(["r", "r"]);
    await expect(set("r", w.directory, ["**"])).rejects.toThrow(w.directory);
  });

  it("watches anew only if something has changed, and never what is no longer wanted", async () => {
    const { w, set, keep } = await setUp();
    await set("r", w.directory, ["**"]);
    expect(w.opened).toBe(1);
    await w.write("a");
    keep(new Set());
    await sleep(60);
    expect([w.closed, w.fired]).toEqual([1, []]);
  });

  it("refuses the home folder and everything above it", async () => {
    const { set } = await setUp();
    const link = path.join(await fs.mkdtemp(path.join(os.tmpdir(), "file-watch-")), "link");
    await fs.symlink(os.homedir(), link);
    cleanups.push(() => fs.rm(path.dirname(link), { recursive: true, force: true }));
    for (const folder of [os.homedir(), path.parse(os.homedir()).root, link]) await expect(set("x", folder, ["**"])).rejects.toThrow(/home folder|Benutzerordner/);
  });

  it("leaves out the data of the plugin", async () => {
    const root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "file-watch-")));
    cleanups.push(() => fs.rm(root, { recursive: true, force: true }));
    await fs.mkdir(path.join(root, "daten"));
    await fs.symlink(root, `${root}-link`);
    cleanups.push(() => fs.rm(`${root}-link`, { force: true }));
    const { w, set } = await setUp({ ignored: path.join(root, "daten") });
    await set("r", `${root}-link`, ["**"]);
    await sleep(5);
    await fs.writeFile(path.join(root, "daten/runs.json"), "x");
    w.report("daten/runs.json");
    await sleep(60);
    expect(w.fired).toEqual([]);
    await fs.writeFile(path.join(root, "..entwurf"), "x");
    w.report("..entwurf");
    await sleep(60);
    expect(w.fired).toEqual([["..entwurf"]]);
  });

  it("notices real changes, also in new subfolders", async () => {
    const { w } = await setUp({ watch: undefined, quiet: 300, patience: 3_000 });
    await sleep(300);
    await w.write("tief/neu/a.txt");
    await vi.waitFor(() => expect(w.fired.flat()).toContain("tief/neu/a.txt"), 5_000);
  });
});
