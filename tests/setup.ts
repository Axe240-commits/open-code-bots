import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll } from "vitest";

// Isolate every test worker from the real OpenCode configuration. The harness switches
// XDG_CONFIG_HOME per test and restores it after cleanup; keeping the original value
// pointed at a temporary directory guarantees that cleanup can never fall back to
// ~/.config/opencode/agent-sidebar and overwrite real agents or teams.
const guard = fs.mkdtempSync(path.join(os.tmpdir(), "open-code-bots-vitest-config-"));
process.env.XDG_CONFIG_HOME = guard;

afterAll(() => {
  fs.rmSync(guard, { recursive: true, force: true });
});
