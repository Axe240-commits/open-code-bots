#!/usr/bin/env node
// Keeps the agents running without an open app: starts the background service of OpenCode and wakes this plugin,
// which OpenCode only loads once somebody asks for it. Until then no routine notices changed files.
//
//   node scripts/always-on.mjs            start and wake once
//   node scripts/always-on.mjs install    do that at every login and every five minutes
//   node scripts/always-on.mjs remove     undo the installation; OpenCode keeps running
import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";

const run = promisify(execFile);
const NAME = "open-code-bots";
const LABEL = `io.github.axe240-commits.${NAME}`;
const EVERY_SECONDS = 300;
const PASSED_ON = ["PATH", "XDG_CONFIG_HOME", "XDG_DATA_HOME", "XDG_STATE_HOME", "XDG_CACHE_HOME"];

const xml = (value) => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
/** One quoted word for systemd, where `%` and `$` have a meaning of their own. */
const word = (value) => `"${String(value).replaceAll("\\", "\\\\").replaceAll('"', '\\"').replaceAll("%", "%%")}"`;

/** The same for a command line, where `$` would insert a variable. */
const argument = (value) => word(value).replaceAll("$", () => "$$");

/** For launchd. Without `AbandonProcessGroup` it would end OpenCode together with this script. */
export function launchAgent({ node, script, env, log }) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>${LABEL}</string>
  <key>ProgramArguments</key><array><string>${xml(node)}</string><string>${xml(script)}</string></array>
  <key>EnvironmentVariables</key><dict>${Object.entries(env).map(([key, value]) => `<key>${key}</key><string>${xml(value)}</string>`).join("")}</dict>
  <key>RunAtLoad</key><true/>
  <key>StartInterval</key><integer>${EVERY_SECONDS}</integer>
  <key>AbandonProcessGroup</key><true/>
  <key>StandardErrorPath</key><string>${xml(log)}</string>
</dict>
</plist>
`;
}

/** For systemd. `KillMode=process` leaves OpenCode running when this script is done. */
export function systemdUnits({ node, script, env }) {
  return {
    [`${NAME}.service`]: `[Unit]
Description=Start OpenCode and wake its agents

[Service]
Type=oneshot
KillMode=process
${Object.entries(env).map(([key, value]) => `Environment=${word(`${key}=${value}`)}`).join("\n")}
ExecStart=${argument(node)} ${argument(script)}
`,
    [`${NAME}.timer`]: `[Unit]
Description=Keep OpenCode and its agents running

[Timer]
OnStartupSec=10
OnUnitInactiveSec=${EVERY_SECONDS}

[Install]
WantedBy=timers.target
`,
  };
}

/** `call` runs `opencode` with the given arguments and gives up after the given time. */
export async function startAndWake(call, { patience = 60_000, pause = 500 } = {}) {
  await call(["service", "start"], 60_000);
  const deadline = Date.now() + patience;
  let reason;
  while (Date.now() < deadline) {
    try {
      // Fails until OpenCode has loaded the plugin, which this very request makes it do.
      await call(["api", "post", "/api/rpc/agent-sidebar/list", "--data", '{"input":{}}'], 10_000);
      return;
    } catch (error) {
      reason = error;
      await new Promise((resolve) => setTimeout(resolve, pause));
    }
  }
  throw new Error(`OpenCode runs, but the plugin does not answer: ${String(reason?.stdout || reason?.message).trim().slice(0, 300)}`);
}

/** Ends what is installed and makes sure of it: a job that is still loaded would go on without its files. */
export async function switchOff({ off, isGone }, call, { attempts = 20, pause = 250 } = {}) {
  // Fails as well when nothing is installed, so only the state afterwards counts.
  const reason = await call(off).then(() => undefined, (error) => error);
  for (let attempt = 0; attempt < attempts; attempt++) {
    if (await isGone(call)) return;
    await new Promise((resolve) => setTimeout(resolve, pause));
  }
  throw new Error(`It could not be stopped, so nothing was changed. ${String(reason?.stderr || reason?.message || "").trim()}`.trim());
}

/** launchctl ends with 113 for a job it does not know. Anything else but success says nothing about the job. */
export const isJobGone = (target) => (call) =>
  call(["launchctl", "print", target]).then(
    () => false,
    (error) => {
      if (error.code === 113) return true;
      throw error;
    },
  );

/** Also "inactive" for a timer that does not exist, but an error when systemd cannot be asked. */
export const isTimerGone = (call) => call(["systemctl", "--user", "show", "--property=ActiveState", "--value", `${NAME}.timer`]).then(({ stdout }) => stdout.trim() === "inactive");

async function place() {
  const script = fileURLToPath(import.meta.url);
  const env = Object.fromEntries(PASSED_ON.filter((key) => process.env[key]).map((key) => [key, process.env[key]]));
  const given = { node: process.execPath, script, env };
  const uid = process.getuid?.();
  if (process.platform === "darwin") {
    const file = path.join(os.homedir(), "Library/LaunchAgents", `${LABEL}.plist`);
    return {
      files: { [file]: launchAgent({ ...given, log: path.join(os.homedir(), "Library/Logs", `${NAME}.log`) }) },
      on: [["launchctl", "bootstrap", `gui/${uid}`, file]],
      off: ["launchctl", "bootout", `gui/${uid}/${LABEL}`],
      isGone: isJobGone(`gui/${uid}/${LABEL}`),
      after: [],
    };
  }
  if (process.platform === "linux") {
    const folder = path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), ".config"), "systemd/user");
    return {
      files: Object.fromEntries(Object.entries(systemdUnits(given)).map(([name, text]) => [path.join(folder, name), text])),
      on: [["systemctl", "--user", "daemon-reload"], ["systemctl", "--user", "enable", "--now", `${NAME}.timer`]],
      off: ["systemctl", "--user", "disable", "--now", `${NAME}.timer`],
      isGone: isTimerGone,
      after: [["systemctl", "--user", "daemon-reload"]],
    };
  }
  throw new Error("This works on macOS and Linux only. On Windows, let the task scheduler run this script without arguments.");
}

async function main([action, ...rest]) {
  if (rest.length > 0 || ![undefined, "install", "remove"].includes(action)) throw new Error("Usage: node scripts/always-on.mjs [install|remove]");
  if (action === undefined) return startAndWake((args, timeout) => run("opencode", args, { cwd: os.homedir(), timeout }));
  const call = ([command, ...args]) => run(command, args, { timeout: 30_000 });
  const service = await place();
  const { files, on, after } = service;
  // Also before installing, so that a newer version replaces an older one.
  await switchOff(service, call);
  if (action === "remove") {
    for (const file of Object.keys(files)) await fs.rm(file, { force: true });
    for (const command of after) await call(command);
    return console.log("Removed. OpenCode keeps running until you stop it or restart the computer.");
  }
  for (const [file, text] of Object.entries(files)) {
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, text);
  }
  for (const command of on) await call(command);
  console.log(`Installed:\n${Object.keys(files).join("\n")}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(await fs.realpath(process.argv[1])).href) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
