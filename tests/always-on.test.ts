import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, it } from "vitest";

const file = "../scripts/always-on.mjs";
const { launchAgent, startAndWake, systemdUnits } = await import(file);
const given = { node: "/opt/my node/bin/node", script: "/a & <b>/50%/$x/always-on.mjs", env: { PATH: "/usr/bin:/a b" }, log: "/tmp/x.log" };

it("starts OpenCode once and asks until the plugin answers", async () => {
  const calls: string[][] = [];
  await startAndWake(async (args: string[]) => {
    calls.push(args);
    if (calls.length < 4) if (args[0] === "api") throw new Error("rpc.unavailable");
  }, { pause: 0 });
  expect(calls.map(([first]) => first)).toEqual(["service", "api", "api", "api"]);
});

it("says what is wrong when the plugin never answers, or OpenCode does not start", async () => {
  const never = async (args: string[]) => {
    if (args[0] === "api") throw Object.assign(new Error("exit 1"), { stdout: "rpc.unavailable" });
  };
  await expect(startAndWake(never, { attempts: 2, pause: 0 })).rejects.toThrow("the plugin does not answer: rpc.unavailable");
  await expect(startAndWake(async () => Promise.reject(new Error("no opencode")))).rejects.toThrow("no opencode");
});

it("leaves OpenCode running when the script ends, and copes with unusual paths", () => {
  const plist = launchAgent(given);
  expect(plist).toContain("<key>AbandonProcessGroup</key><true/>");
  expect(plist).toContain("<string>/a &amp; &lt;b&gt;/50%/$x/always-on.mjs</string>");
  if (process.platform === "darwin") execFileSync("plutil", ["-lint", "-"], { input: plist });
  const service = systemdUnits(given)["open-code-bots.service"];
  expect(service).toContain("KillMode=process");
  expect(service).toContain('ExecStart="/opt/my node/bin/node" "/a & <b>/50%%/$$x/always-on.mjs"');
  expect(service).toContain('Environment="PATH=/usr/bin:/a b"');
});

it.runIf(process.platform === "linux" && spawnSync("systemd-analyze", ["--version"]).status === 0)("writes units that systemd understands", () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "always-on-"));
  const units = systemdUnits({ ...given, node: process.execPath });
  const files = Object.entries(units).map(([name, text]) => (fs.writeFileSync(path.join(folder, name), text as string), path.join(folder, name)));
  const { status, stderr } = spawnSync("systemd-analyze", ["verify", "--user", ...files], { encoding: "utf8" });
  fs.rmSync(folder, { recursive: true });
  expect([status, stderr.split("\n").filter((line) => line.includes("open-code-bots"))]).toEqual([0, []]);
});
