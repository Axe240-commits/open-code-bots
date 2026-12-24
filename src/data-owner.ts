import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

type Owner = { pid: number; started: string | null; token: string };

/** Start time of a running process; null when it does not run, undefined when unknown. */
function processStart(pid: number): Promise<string | null | undefined> {
  return new Promise((resolve) => {
    execFile(
      "ps",
      ["-o", "lstart=", "-p", String(pid)],
      { env: { ...process.env, LC_ALL: "C", TZ: "UTC" } },
      (error, stdout) => {
        const started = stdout.trim();
        if (started) return resolve(started);
        // `ps` exits with 1 when no such process exists; anything else proves nothing.
        resolve(error?.code === 1 ? null : undefined);
      },
    );
  });
}

function signalReachesProcess(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code !== "ESRCH";
  }
}

async function isRunning(owner: Owner): Promise<boolean> {
  if (!signalReachesProcess(owner.pid)) return false;
  const started = await processStart(owner.pid);
  if (started === null) return false;
  // A different start time means that the process ID was reused by an unrelated program.
  return started === undefined || owner.started === null || started === owner.started;
}

async function readOwner(file: string): Promise<{ text: string; owner: Owner | null } | null> {
  let text: string;
  try {
    text = await fs.readFile(file, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
  try {
    const value = JSON.parse(text) as Partial<Owner> | null;
    if (value && Number.isInteger(value.pid) && value.pid! > 0 && typeof value.token === "string") {
      return { text, owner: { pid: value.pid!, started: value.started ?? null, token: value.token } };
    }
  } catch {
    // unreadable content is treated like an abandoned file
  }
  return { text, owner: null };
}

const claimName = (generation: number) => `instance-${generation}.lock`;

async function claimGenerations(directory: string): Promise<number[]> {
  return (await fs.readdir(directory))
    .map((name) => /^instance-(\d{1,15})\.lock$/.exec(name))
    .filter((match) => match !== null)
    .map((match) => Number(match[1]))
    .sort((left, right) => right - left);
}

/**
 * Exactly one process may manage a data directory: every other one holds an outdated copy of the
 * records and could delete chats or automations that are still in use. The claim stays valid until
 * the process ends, so nothing has to be released and a crash never blocks the next start.
 *
 * The highest claim counts. An abandoned claim is never moved or replaced; its successor gets the next
 * number, which only one process can create (K163). Only claims below a valid one are cleaned up.
 */
export async function claimDataDirectory(directory: string): Promise<boolean> {
  await fs.mkdir(directory, { recursive: true });
  const own: Owner = { pid: process.pid, started: (await processStart(process.pid)) ?? null, token: randomUUID() };
  const temp = path.join(directory, `.instance-${own.token}.tmp`);
  await fs.writeFile(temp, JSON.stringify(own), "utf8");
  try {
    for (let attempt = 0; attempt < 10; attempt++) {
      const [latest = 0] = await claimGenerations(directory);
      if (latest > 0) {
        const current = await readOwner(path.join(directory, claimName(latest)));
        if (!current) continue;
        if (current.owner && (await isRunning(current.owner))) return current.owner.pid === process.pid;
      }
      const next = latest + 1;
      const file = path.join(directory, claimName(next));
      try {
        // Linking a complete file is atomic and fails when another process was faster.
        await fs.link(temp, file);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "EEXIST") continue;
        throw error;
      }
      const generations = await claimGenerations(directory);
      if (generations[0] !== next) {
        // Others took over and cleaned up in the meantime; their higher claim counts.
        await fs.rm(file, { force: true });
        continue;
      }
      for (const old of generations.slice(1)) {
        await fs.rm(path.join(directory, claimName(old)), { force: true }).catch(() => undefined);
      }
      return true;
    }
    return false;
  } finally {
    await fs.rm(temp, { force: true });
  }
}
