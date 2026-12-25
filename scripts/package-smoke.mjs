#!/usr/bin/env node
// Paket-Test: installiert, aktualisiert und zurückgerollt wird mit `opencode plugin`, wie in der README beschrieben.
// Alles liegt in einem temporären Ordner mit eigenem Hintergrunddienst auf einem freien Port; eigene Daten bleiben unberührt.
// „Neu“ ist der letzte Commit dieses Ordners, „alt“ sein Vorgänger oder der angegebene Stand:
//   node scripts/package-smoke.mjs [alter Commit]
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const run = promisify(execFile);
const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "open-code-bots-package-")));
const dir = (name) => path.join(root, name);
const env = {
  PATH: process.env.PATH,
  HOME: dir("home"),
  TMPDIR: process.env.TMPDIR,
  XDG_CONFIG_HOME: dir("config"),
  XDG_DATA_HOME: dir("data"),
  XDG_STATE_HOME: dir("state"),
  XDG_CACHE_HOME: dir("cache"),
};
for (const name of ["home", "config/opencode", "data", "state", "cache", "work"]) await fs.mkdir(dir(name), { recursive: true });

const opencode = async (...args) => {
  const { stdout, stderr } = await run("opencode", args, { cwd: dir("work"), env, timeout: 180_000 });
  return stdout + stderr;
};
const git = async (...args) => (await run("git", args)).stdout.trim();
const bare = dir("repo.git");
const source = `git+file://${bare}`;
const publish = (commit) => git("--git-dir", bare, "update-ref", "refs/heads/main", commit);

async function eventually(what, check) {
  let reason;
  for (let attempt = 0; attempt < 60; attempt++) {
    try {
      return await check();
    } catch (error) {
      reason = error;
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
  throw new Error(`${what}: ${reason?.stdout || reason?.message}`);
}

const call = async (method, input) => JSON.parse(await opencode("api", "post", `/api/rpc/agent-sidebar/${method}`, "--data", JSON.stringify({ input }))).output;
/** After a restart, so that nothing of the version before is still loaded. */
async function expectRunning(commit, agents) {
  await opencode("service", "restart");
  await eventually("Plugin antwortet nicht", async () => assert.deepEqual((await call("list", {})).agents.map((agent) => agent.name), agents));
  await eventually("Falscher Stand", async () => assert.match(await opencode("plugin", "check"), new RegExp(`agent-sidebar ${commit.slice(0, 7)}`)));
}

// Der eigene Dienst liegt in den Ordnern oben. Antwortet hier schon einer, wäre es ein fremder: nichts anfassen.
if (/https?:/.test(await opencode("service", "status").catch(() => ""))) {
  await fs.rm(root, { recursive: true, force: true });
  throw new Error("OpenCode trennt seine Dienste nicht nach Ordnern; Abbruch vor dem ersten Eingriff.");
}

try {
  const [fresh, old] = [await git("-C", repo, "rev-parse", "HEAD"), await git("-C", repo, "rev-parse", process.argv[2] ?? "HEAD~1")];
  await git("clone", "--quiet", "--bare", repo, bare);
  await publish(old);
  await git("--git-dir", bare, "symbolic-ref", "HEAD", "refs/heads/main");
  const port = await new Promise((resolve) => {
    const server = net.createServer().listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
  await opencode("service", "set", "port", String(port));

  await opencode("plugin", "add", source);
  await expectRunning(old, []);
  await call("save", { input: { name: "Bleibt" }, routines: [] });
  assert.match(await opencode("plugin", "check"), /current/);
  console.log(`✓ Installiert (${old.slice(0, 7)}), Agent angelegt`);

  await publish(fresh);
  assert.match(await opencode("plugin", "check"), /update available/);
  await opencode("plugin", "update");
  await expectRunning(fresh, ["Bleibt"]);
  console.log(`✓ Update gefunden und eingespielt (${fresh.slice(0, 7)}), Agent erhalten`);

  await opencode("plugin", "remove", source);
  await opencode("plugin", "add", `${source}#${old}`);
  await expectRunning(old, ["Bleibt"]);
  assert.match(await opencode("plugin", "update"), /No plugin updates/);
  console.log(`✓ Zurück auf ${old.slice(0, 7)}, Agent erhalten, bleibt dort`);
  console.log("Paket-Test bestanden.");
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await opencode("service", "stop").catch((error) => {
    console.error("Der Dienst des Tests läuft eventuell noch:", error.message);
    process.exitCode = 1;
  });
  await fs.rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
