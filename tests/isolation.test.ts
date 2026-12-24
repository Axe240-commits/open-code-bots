import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createHarness, type Harness } from "./harness.js";

describe("test configuration isolation (H16)", () => {
  it("uses a synthetic temporary base, restores it after cleanup and removes the harness root", async () => {
    const guard = process.env.XDG_CONFIG_HOME;
    expect(guard).toBeTruthy();
    expect(path.resolve(guard!)).not.toBe(path.resolve(os.homedir(), ".config"));

    const base = await fs.mkdtemp(path.join(os.tmpdir(), "open-code-bots-isolation-base-"));
    let h: Harness | undefined;
    try {
      process.env.XDG_CONFIG_HOME = base;
      const created = await createHarness();
      h = created;
      expect(process.env.XDG_CONFIG_HOME).toBe(created.configHome);
      expect(path.resolve(created.configHome).startsWith(path.resolve(created.root))).toBe(true);
      expect(path.resolve(created.dataDir).startsWith(path.resolve(created.root))).toBe(true);

      // H16: changing the environment after setup must not redirect this plugin instance.
      const other = await fs.mkdtemp(path.join(os.tmpdir(), "open-code-bots-isolation-other-"));
      try {
        process.env.XDG_CONFIG_HOME = other;
        const saved = (await created.rpc("save", {
          input: {
            name: "Isoliert",
            emoji: "🤖",
            avatar: null,
            color: "#7aa2ff",
            description: "",
            task: "Test",
            runPrompt: "Los",
            model: null,
            directory: null,
            preset: "balanced",
            customPermissions: { read: "allow", edit: "ask", shell: "ask", web: "allow", subagent: "ask", skill: "allow" },
            skills: [],
            customSkills: [],
            memory: "Nur hier",
            routine: null,
          },
        })) as { id: string };
        const stored = JSON.parse(await fs.readFile(path.join(created.dataDir, "agents.json"), "utf8"));
        expect(stored.agents.some((agent: any) => agent.id === saved.id)).toBe(true);
        await expect(fs.access(path.join(other, "opencode", "agent-sidebar", "agents.json"))).rejects.toThrow();
      } finally {
        process.env.XDG_CONFIG_HOME = created.configHome;
        await fs.rm(other, { recursive: true, force: true });
      }

      const root = created.root;
      await created.cleanup();
      h = undefined;
      expect(process.env.XDG_CONFIG_HOME).toBe(base);
      await expect(fs.access(root)).rejects.toThrow();
    } finally {
      if (h) await h.cleanup();
      process.env.XDG_CONFIG_HOME = guard;
      await fs.rm(base, { recursive: true, force: true });
    }
  });

  it("restores the previous base and cleans up when harness setup fails", async () => {
    const guard = process.env.XDG_CONFIG_HOME;
    const base = await fs.mkdtemp(path.join(os.tmpdir(), "open-code-bots-isolation-fail-"));
    try {
      process.env.XDG_CONFIG_HOME = base;
      await expect(createHarness({ failSetup: new Error("Setup kaputt") })).rejects.toThrow(/Setup kaputt/);
      expect(process.env.XDG_CONFIG_HOME).toBe(base);
      const entries = await fs.readdir(base);
      expect(entries).toEqual([]);
    } finally {
      process.env.XDG_CONFIG_HOME = guard;
      await fs.rm(base, { recursive: true, force: true });
    }
  });
  it("cleans the actual harness root and restores env when early setup stages fail (H22)", async () => {
    const guard = process.env.XDG_CONFIG_HOME;
    const base = await fs.mkdtemp(path.join(os.tmpdir(), "open-code-bots-isolation-early-"));
    const roots: string[] = [];
    try {
      process.env.XDG_CONFIG_HOME = base;
      await expect(
        createHarness({
          rootHook: (root) => roots.push(root),
          failSetupStage: "workdir",
        }),
      ).rejects.toThrow(/Arbeitsordner/);
      expect(process.env.XDG_CONFIG_HOME).toBe(base);
      expect(roots).toHaveLength(1);
      await expect(fs.access(roots[0])).rejects.toThrow();

      await expect(
        createHarness({
          rootHook: (root) => roots.push(root),
          failSetupStage: "seed",
          agents: [{ id: "seed" }],
        }),
      ).rejects.toThrow(/Seed/);
      expect(process.env.XDG_CONFIG_HOME).toBe(base);
      expect(roots).toHaveLength(2);
      await expect(fs.access(roots[1])).rejects.toThrow();
      expect(await fs.readdir(base)).toEqual([]);
    } finally {
      process.env.XDG_CONFIG_HOME = guard;
      await fs.rm(base, { recursive: true, force: true });
    }
  });
});
