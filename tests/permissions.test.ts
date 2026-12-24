import { say } from "../src/server-i18n.js";
import fs from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  AUTONOMOUS_GUARDS,
  buildAgentPermissions,
  buildPermissions,
  DEFAULT_CUSTOM_PERMISSIONS,
  effectLabel,
  presetLabel,
  PRESETS,
  redactSecretGrepResult,
  secretFilePathEffect,
  secretGrepSelectionEffect,
} from "../src/permissions.js";
import { ALLOWED_VITEST_REPORTERS, shellPolicyEffect } from "../src/shell-policy.js";
import type { Effect, Rule } from "../src/types.js";
import { createHarness } from "./harness.js";

/**
 * W107: mirrors the matcher of the installed host (OpenCode 2.6.7). Only `*` and `?` are special,
 * brackets are literal, and file actions are matched case-insensitively on macOS and Windows.
 */
function matches(pattern: string, value: string, caseInsensitive: boolean): boolean {
  let regex = pattern
    .replaceAll("\\", "/")
    .replace(/[.+^${}()|[\]\\]/g, "\\$&")
    .replace(/\*/g, ".*")
    .replace(/\?/g, ".");
  if (regex.endsWith(" .*")) regex = `${regex.slice(0, -3)}( .*)?`;
  return new RegExp(`^${regex}$`, caseInsensitive ? "si" : "s").test(value.replaceAll("\\", "/"));
}

/** OpenCode applies the last matching rule, so this mirrors the effective decision. */
function effectFor(rules: Rule[], action: string, resource: string): Effect {
  let effect: Effect = "ask";
  const fileAction = ["read", "edit", "external_directory"].includes(action);
  for (const rule of rules) {
    if ((rule.action === "*" || rule.action === action) && matches(rule.resource, resource, fileAction)) effect = rule.effect;
  }
  return effect;
}

describe("permission presets", () => {
  it("lists all presets with unique ids and descriptions", () => {
    expect(PRESETS.map((preset) => preset.id)).toEqual(["readonly", "review", "cautious", "balanced", "autonomous", "custom"]);
    expect(new Set(PRESETS.map((preset) => preset.id)).size).toBe(PRESETS.length);
    for (const preset of PRESETS) {
      expect(preset.name.length).toBeGreaterThan(0);
      expect(preset.description.length).toBeGreaterThan(10);
    }
    expect(presetLabel("review")).toContain("Review");
    expect(presetLabel("missing" as never)).toBe("missing");
  });

  it("readonly uses a fail-closed ask base and the hook decides allow/deny consistently", () => {
    const rules = buildPermissions("readonly", DEFAULT_CUSTOM_PERMISSIONS);
    expect(effectFor(rules, "read", "src/index.ts")).toBe("allow");
    expect(effectFor(rules, "webfetch", "https://example.com")).toBe("allow");
    expect(effectFor(rules, "edit", "src/index.ts")).toBe("deny");
    // W26: base and hook are consistent; without the hook shell asks instead of being silently allowed.
    expect(effectFor(rules, "shell", "git status")).toBe("ask");
    expect(effectFor(rules, "shell", "rm -rf src")).toBe("ask");
    // With the hook the verified allowlist is allowed and everything else denied.
    expect(shellPolicyEffect("git status", "readonly")).toBe("allow");
    expect(shellPolicyEffect("git diff --stat", "readonly")).toBe("allow");
    expect(shellPolicyEffect("ls -la", "readonly")).toBe("allow");
    expect(shellPolicyEffect("rm -rf src", "readonly")).toBe("deny");
    expect(shellPolicyEffect("git push origin main", "readonly")).toBe("deny");
    expect(shellPolicyEffect("npm test", "readonly")).toBe("deny");
    // W107: the grep resource is the search text, so searching for "process.env" must stay possible.
    expect(effectFor(rules, "grep", "process.env")).toBe("allow");
    expect(secretGrepSelectionEffect({ path: ".env" })).toBe("ask");
    expect(secretGrepSelectionEffect({ path: "server.pem" })).toBe("ask");
    expect(secretGrepSelectionEffect({ path: "src/index.ts" })).toBe(null);
  });

  it("review keeps shell ask in the base rules and allows only verified reads/tests via the hook", () => {
    const rules = buildPermissions("review", DEFAULT_CUSTOM_PERMISSIONS);
    expect(effectFor(rules, "read", "README.md")).toBe("allow");
    expect(effectFor(rules, "read", ".env")).toBe("ask");
    expect(effectFor(rules, "read", ".env.local")).toBe("ask");
    expect(effectFor(rules, "read", ".env.example")).toBe("allow");
    expect(effectFor(rules, "read", "id_rsa")).toBe("ask");
    expect(effectFor(rules, "read", "server.pem")).toBe("ask");
    expect(effectFor(rules, "read", "credentials.json")).toBe("ask");
    expect(effectFor(rules, "edit", "README.md")).toBe("deny");
    // Fail-closed base: without the evaluate hook shell asks.
    expect(effectFor(rules, "shell", "npm test")).toBe("ask");
    expect(effectFor(rules, "shell", "git diff HEAD~1")).toBe("ask");
    // Hook policy allows verified reads and project test commands.
    expect(shellPolicyEffect("npm test", "review")).toBe("allow");
    expect(shellPolicyEffect("npx tsc --noEmit", "review")).toBe("allow");
    expect(shellPolicyEffect("npm run check:whitespace", "review")).toBe("allow");
    // K21: a general diff without explicit file selection is not auto-allowed anymore.
    expect(shellPolicyEffect("git diff HEAD~1", "review")).toBe("ask");
    expect(shellPolicyEffect("gh pr view 1 -R Axe240-commits/open-code-bots", "review")).toBe("allow");
    expect(shellPolicyEffect("gh api repos/Axe240-commits/open-code-bots", "review")).toBe("allow");
    // Mutating or outward-facing commands still ask.
    expect(shellPolicyEffect("git push origin main", "review")).toBe("ask");
    expect(shellPolicyEffect("git commit -m test", "review")).toBe("ask");
    expect(shellPolicyEffect("git restore README.md", "review")).toBe("ask");
    expect(shellPolicyEffect("gh pr merge 1", "review")).toBe("ask");
    expect(shellPolicyEffect("gh api repos/x/y -X DELETE", "review")).toBe("ask");
    expect(shellPolicyEffect("rm -rf build", "review")).toBe("ask");
    expect(shellPolicyEffect("npm publish", "review")).toBe("ask");
    // Unknown mutating commands have to ask explicitly, never run silently.
    expect(shellPolicyEffect("mv src/a src/b", "review")).toBe("ask");
    expect(shellPolicyEffect("cp src/a src/b", "review")).toBe("ask");
    expect(shellPolicyEffect("touch new-file", "review")).toBe("ask");
    expect(shellPolicyEffect("mkdir build", "review")).toBe("ask");
    expect(shellPolicyEffect("echo hi > file", "review")).toBe("ask");
    expect(shellPolicyEffect("git status; rm -rf /", "review")).toBe("ask");
    expect(shellPolicyEffect("git status && rm -rf /", "review")).toBe("ask");
    expect(shellPolicyEffect("git log $(rm -rf /)", "review")).toBe("ask");
    expect(shellPolicyEffect("git log `id`", "review")).toBe("ask");
    // Command substitution/variables/escapes inside quotes are rejected too.
    expect(shellPolicyEffect('git log "$(id)"', "review")).toBe("ask");
    expect(shellPolicyEffect("git log '$(id)'", "review")).toBe("ask");
    expect(shellPolicyEffect("git log $HOME", "review")).toBe("ask");
    expect(shellPolicyEffect("git log \\;", "review")).toBe("ask");
    // Snapshot/autofix flags must ask.
    expect(shellPolicyEffect("npx vitest run -u", "review")).toBe("ask");
    expect(shellPolicyEffect("npx vitest run --update", "review")).toBe("ask");
    expect(shellPolicyEffect("npx oxlint --fix", "review")).toBe("ask");
    // git branch with a positional argument creates a branch and must ask.
    expect(shellPolicyEffect("git branch new-feature", "review")).toBe("ask");
    expect(shellPolicyEffect("git branch -a", "review")).toBe("allow");
    // gh api write payloads must ask.
    expect(shellPolicyEffect("gh api repos/x/y -f title=test", "review")).toBe("ask");
    expect(shellPolicyEffect("gh api graphql -f query=test", "review")).toBe("ask");
    // gh auth/status may reveal tokens; only strict read commands with known flags are auto-allowed.
    expect(shellPolicyEffect("gh auth status", "review")).toBe("ask");
    expect(shellPolicyEffect("gh auth status --show-token", "review")).toBe("ask");
    expect(shellPolicyEffect("gh status --show-token", "review")).toBe("ask");
    expect(shellPolicyEffect("gh pr view 1 --show-token", "review")).toBe("ask");
    expect(shellPolicyEffect("gh pr view 1 --json number", "review")).toBe("allow");
    expect(shellPolicyEffect("gh search repos plugin --limit 5", "review")).toBe("allow");
    expect(shellPolicyEffect("gh search repos plugin --show-token", "review")).toBe("ask");
    expect(shellPolicyEffect("gh search", "review")).toBe("ask");
    // Test commands are limited to the exact known scripts and safe arguments.
    expect(shellPolicyEffect("npm test -- -u", "review")).toBe("ask");
    expect(shellPolicyEffect("npm test --update", "review")).toBe("ask");
    expect(shellPolicyEffect("npm run test --watch", "review")).toBe("ask");
    expect(shellPolicyEffect("npm run check -- --fix", "review")).toBe("ask");
    expect(shellPolicyEffect("npx vitest run src/foo.test.ts", "review")).toBe("allow");
    expect(shellPolicyEffect("npx vitest run --watch", "review")).toBe("ask");
    expect(shellPolicyEffect("npx vitest run --config evil.ts", "review")).toBe("ask");
    expect(shellPolicyEffect("npx oxlint src tests", "review")).toBe("allow");
    expect(shellPolicyEffect("npx oxlint --fix-suggestions", "review")).toBe("ask");
    // K7: positive allowlists for git, gh api, npm scripts and Vitest reporters.
    expect(shellPolicyEffect("npx vitest run --reporter=default", "review")).toBe("allow");
    expect(shellPolicyEffect("npx vitest run --reporter=./evil.mjs", "review")).toBe("ask");
    expect(shellPolicyEffect("npx vitest run --reporter=evil", "review")).toBe("ask");
    expect(shellPolicyEffect("npm run deploy", "review")).toBe("ask");
    expect(shellPolicyEffect("npm run test:unit", "review")).toBe("ask");
    expect(shellPolicyEffect("npm run check", "review")).toBe("allow");
    expect(shellPolicyEffect("gh api repos/x/y --unknown-flag", "review")).toBe("ask");
    expect(shellPolicyEffect("gh api repos/x/y --header Authorization:x", "review")).toBe("ask");
    expect(shellPolicyEffect("gh api repos/x/y -X POST", "review")).toBe("ask");
    expect(shellPolicyEffect("gh api repos/x/y --jq .id", "review")).toBe("allow");
    expect(shellPolicyEffect("git diff --no-index /etc/passwd README.md", "review")).toBe("ask");
    expect(shellPolicyEffect("git diff ../outside", "review")).toBe("ask");
    expect(shellPolicyEffect("git show HEAD:.env", "review")).toBe("ask");
    expect(shellPolicyEffect("git show HEAD:server.pem", "review")).toBe("ask");
    expect(shellPolicyEffect("git show HEAD:src/index.ts", "review")).toBe("ask");
    expect(shellPolicyEffect("git log --output=/tmp/x", "review")).toBe("ask");
    expect(shellPolicyEffect("git diff --ext-diff", "review")).toBe("ask");
    expect(shellPolicyEffect("git log --format=%h", "review")).toBe("allow");
    expect(shellPolicyEffect("git log --unknown-option", "review")).toBe("ask");
    // Readonly preset asks nothing and denies tests/unknown commands.
    expect(shellPolicyEffect("mv src/a src/b", "readonly")).toBe("deny");
  });

  it("isolates skills: only assigned IDs are usable in every preset", () => {
    for (const preset of ["readonly", "review", "cautious", "balanced", "autonomous"] as const) {
      const withoutSkills = buildAgentPermissions(preset, DEFAULT_CUSTOM_PERMISSIONS, []);
      expect(effectFor(withoutSkills, "skill", "other-skill")).toBe("deny");
      const withSkills = buildAgentPermissions(preset, DEFAULT_CUSTOM_PERMISSIONS, ["my-skill"]);
      expect(effectFor(withSkills, "skill", "my-skill")).toBe("allow");
      expect(effectFor(withSkills, "skill", "other-skill")).toBe("deny");
    }
    // Custom preset: user's deny stays authoritative.
    const customDeny = buildAgentPermissions(
      "custom",
      { ...DEFAULT_CUSTOM_PERMISSIONS, skill: "deny" },
      ["my-skill"],
    );
    expect(effectFor(customDeny, "skill", "my-skill")).toBe("deny");
    // Custom ask still asks for assigned skills, but unassigned skills are denied.
    const customAsk = buildAgentPermissions(
      "custom",
      { ...DEFAULT_CUSTOM_PERMISSIONS, skill: "ask" },
      ["my-skill"],
    );
    expect(effectFor(customAsk, "skill", "my-skill")).toBe("ask");
    expect(effectFor(customAsk, "skill", "other-skill")).toBe("deny");
    // Wildcard/unsafe IDs never become permission resources.
    const withWildcard = buildAgentPermissions("balanced", DEFAULT_CUSTOM_PERMISSIONS, ["*", "bad id"]);
    expect(effectFor(withWildcard, "skill", "anything")).toBe("deny");
    // Custom allow narrows down to assigned IDs.
    const customAllow = buildAgentPermissions(
      "custom",
      { ...DEFAULT_CUSTOM_PERMISSIONS, skill: "allow" },
      ["my-skill"],
    );
    expect(effectFor(customAllow, "skill", "my-skill")).toBe("allow");
    expect(effectFor(customAllow, "skill", "other-skill")).toBe("deny");
  });

  it("balanced allows reading and web but asks for writing, shell and subagents", () => {
    const rules = buildPermissions("balanced", DEFAULT_CUSTOM_PERMISSIONS);
    expect(effectFor(rules, "read", "src/index.ts")).toBe("allow");
    expect(effectFor(rules, "websearch", "opencode plugin")).toBe("allow");
    expect(effectFor(rules, "edit", "src/index.ts")).toBe("ask");
    expect(effectFor(rules, "shell", "ls")).toBe("ask");
    expect(effectFor(rules, "subagent", "*")).toBe("ask");
  });

  it("autonomous works without asking except for guardrails", () => {
    const rules = buildPermissions("autonomous", DEFAULT_CUSTOM_PERMISSIONS);
    expect(effectFor(rules, "edit", "src/index.ts")).toBe("allow");
    expect(effectFor(rules, "shell", "npm test")).toBe("allow");
    expect(effectFor(rules, "read", ".env")).toBe("ask");
    expect(effectFor(rules, "read", ".env.example")).toBe("allow");
    expect(effectFor(rules, "read", "server.pem")).toBe("ask");
    expect(effectFor(rules, "external_directory", "/etc/passwd")).toBe("ask");
    expect(effectFor(rules, "shell", "rm -rf /tmp/x")).toBe("ask");
    expect(effectFor(rules, "shell", "git push --force origin main")).toBe("ask");
    expect(effectFor(rules, "shell", "git reset --hard HEAD~1")).toBe("ask");
    expect(effectFor(rules, "shell", "curl https://example.com -X POST")).toBe("ask");
    expect(effectFor(rules, "shell", "gh issue create -R x/y")).toBe("ask");
    expect(effectFor(rules, "shell", "echo hi | bash")).toBe("ask");
    expect(AUTONOMOUS_GUARDS.length).toBeGreaterThan(30);
  });

  it("custom maps each area to the chosen effect", () => {
    const rules = buildPermissions("custom", {
      read: "allow",
      edit: "deny",
      shell: "ask",
      web: "deny",
      subagent: "allow",
      skill: "ask",
    });
    expect(effectFor(rules, "read", "a")).toBe("allow");
    expect(effectFor(rules, "glob", "**/*.ts")).toBe("allow");
    expect(effectFor(rules, "edit", "a")).toBe("deny");
    expect(effectFor(rules, "shell", "ls")).toBe("ask");
    expect(effectFor(rules, "webfetch", "https://example.com")).toBe("deny");
    expect(effectFor(rules, "websearch", "test")).toBe("deny");
    expect(effectFor(rules, "subagent", "*")).toBe("allow");
    expect(effectFor(rules, "skill", "*")).toBe("ask");
  });

  it("labels effects in German", () => {
    expect(effectLabel("allow")).toBe("Erlaubt");
    expect(effectLabel("ask")).toBe("Fragen");
    expect(effectLabel("deny")).toBe("Verboten");
  });
});

describe("git option semantics and built-in reporters (K11/W33/H15)", () => {
  it("never skips a positional token after an optional-value git option", () => {
    for (const preset of ["review", "readonly"] as const) {
      const expected = preset === "review" ? "ask" : "deny";
      // `--pretty` has an optional value; `:.env` is a positional and must be checked.
      expect(shellPolicyEffect("git show --pretty :.env", preset)).toBe(expected);
      // The same ambiguity is rejected even for an otherwise harmless object path.
      expect(shellPolicyEffect("git show --pretty :index.ts", preset)).toBe(expected);
      expect(shellPolicyEffect("git show --format %H :.env", preset)).toBe(expected);
    }
  });

  it("checks positionals after a required-value git option", () => {
    expect(shellPolicyEffect("git show --max-count 5 :.env", "review")).toBe("ask");
    expect(shellPolicyEffect("git show --max-count 5 README.md", "review")).toBe("ask");
    expect(shellPolicyEffect("git log --max-count 5 -- .env", "review")).toBe("ask");
    expect(shellPolicyEffect("git log --max-count 5 -- README.md", "review")).toBe("allow");
  });

  it("allows the documented reviewer read forms and keeps secrets blocked", () => {
    expect(shellPolicyEffect("git log -5", "review")).toBe("allow");
    expect(shellPolicyEffect("git diff --staged --raw --abbrev=12", "review")).toBe("allow");
    expect(shellPolicyEffect("git diff --staged --stat --exit-code", "review")).toBe("allow");
    // K33: explicit path selections are content-bearing and no longer auto-allowed.
    expect(shellPolicyEffect("git diff --exit-code -- gui-experimental.cjs", "review")).toBe("ask");
    expect(shellPolicyEffect("git log --pretty=oneline", "review")).toBe("allow");
    expect(shellPolicyEffect("git log --pretty=oneline :.env", "review")).toBe("ask");
    expect(shellPolicyEffect("git log -5", "readonly")).toBe("allow");
    expect(shellPolicyEffect("git diff --staged --raw --abbrev=12", "readonly")).toBe("allow");
    expect(shellPolicyEffect("git diff --exit-code -- gui-experimental.cjs", "readonly")).toBe("deny");
    expect(shellPolicyEffect("git diff --staged --raw --abbrev=12 :.env", "readonly")).toBe("deny");
  });

  it("W86 rejects git show reference-group selectors even with metadata flags", () => {
    for (const preset of ["review", "readonly"] as const) {
      const denied = preset === "review" ? "ask" : "deny";
      for (const command of [
        "git show --all --stat",
        "git show --branches --stat",
        "git show --tags --stat",
        "git show --remotes --stat",
        "git show --all",
      ]) {
        expect(shellPolicyEffect(command, preset), `${preset}: ${command}`).toBe(denied);
      }
      expect(shellPolicyEffect("git show --stat", preset)).toBe("allow");
    }
  });

  it("only allows reporters that are actually built into the installed Vitest", async () => {
    const chunkDir = path.join(process.cwd(), "node_modules", "vitest", "dist", "chunks");
    const files = await fs.readdir(chunkDir);
    const chunk = files.find((file) => file.startsWith("cli-api.") && file.endsWith(".js"));
    expect(chunk).toBeTruthy();
    const source = await fs.readFile(path.join(chunkDir, chunk!), "utf8");
    const match = source.match(/const ReportersMap = \{([\s\S]*?)\n\};/);
    expect(match).toBeTruthy();
    const builtin = new Set(
      Array.from(match![1].matchAll(/^\s*"?([a-z0-9-]+)"?\s*:/gm)).map((entry) => entry[1]),
    );
    for (const reporter of ALLOWED_VITEST_REPORTERS) expect(builtin.has(reporter)).toBe(true);
    expect(shellPolicyEffect("npx vitest run --reporter=basic", "review")).toBe("ask");
    expect(shellPolicyEffect("npx vitest run --reporter=evil", "review")).toBe("ask");
  });
});

describe("consistent secret file definitions across read, grep and git (K16)", () => {
  const secretCases: Array<{ path: string; effect: "ask" | "allow" }> = [
    { path: ".env", effect: "ask" },
    { path: ".env.local", effect: "ask" },
    { path: "config/.env.production", effect: "ask" },
    { path: "service.env", effect: "ask" },
    { path: "deploy/prefix.service.env", effect: "ask" },
    { path: "my.credentials.json", effect: "ask" },
    { path: "config/team.secrets.yaml", effect: "ask" },
    { path: "server.pem", effect: "ask" },
    { path: "certs/api.key", effect: "ask" },
    { path: "keys/backup_id_rsa.pub", effect: "ask" },
    { path: "Secrets/.env", effect: "ask" },
    { path: "CONFIG/Credentials.JSON", effect: "ask" },
    { path: "Keys/ID_RSA.pub", effect: "ask" },
    { path: "Certs/API.KEY", effect: "ask" },
    { path: "secrets/.env.example", effect: "ask" },
    { path: "CREDENTIALS/.ENV.EXAMPLE", effect: "ask" },
    { path: ".env.config/.env.example", effect: "ask" },
    { path: "prod.env.local/.env.example", effect: "ask" },
    { path: ".env.example", effect: "allow" },
    { path: "config/.env.example", effect: "allow" },
    { path: "src/index.ts", effect: "allow" },
    { path: "README.md", effect: "allow" },
  ];

  it("applies the same protected filename set to read and grep in both restricted presets", () => {
    for (const preset of ["readonly", "review"] as const) {
      const rules = buildPermissions(preset, DEFAULT_CUSTOM_PERMISSIONS);
      for (const item of secretCases) {
        const expected = item.effect;
        expect(effectFor(rules, "read", item.path), `read ${preset} ${item.path}`).toBe(expected);
        expect(secretGrepSelectionEffect({ path: item.path }) ?? "allow", `grep ${preset} ${item.path}`).toBe(expected);
        const helper = secretFilePathEffect(item.path);
        if (item.effect === "ask") expect(helper, `helper ${item.path}`).toBe("ask");
        else expect(helper === null || helper === "allow", `helper ${item.path}`).toBe(true);
      }
    }
  });

  it("blocks prefixed, nested and extended secret names in git commands in both restricted presets", () => {
    for (const preset of ["readonly", "review"] as const) {
      const denied = preset === "review" ? "ask" : "deny";
      expect(shellPolicyEffect("git show HEAD:service.env", preset)).toBe(denied);
      expect(shellPolicyEffect("git show HEAD:config/.env.production", preset)).toBe(denied);
      expect(shellPolicyEffect("git show HEAD:config/team.secrets.yaml", preset)).toBe(denied);
      expect(shellPolicyEffect("git diff -- service.env", preset)).toBe(denied);
      expect(shellPolicyEffect("git diff -- deploy/prefix.service.env", preset)).toBe(denied);
      expect(shellPolicyEffect("git diff -- certs/api.key", preset)).toBe(denied);
      expect(shellPolicyEffect("git log -5 -- credentials", preset)).toBe(denied);
      expect(shellPolicyEffect("git log -5 -- config/secrets", preset)).toBe(denied);
      // Path patterns are rejected conservatively because their expansion could hit protected files.
      expect(shellPolicyEffect("git diff -- '*.env'", preset)).toBe(denied);
      expect(shellPolicyEffect("git diff -- 'src/*.ts'", preset)).toBe(denied);
      expect(shellPolicyEffect("git log -5 -- 'src/**'", preset)).toBe(denied);
      expect(shellPolicyEffect("git diff -- 'src/[a-z].ts'", preset)).toBe(denied);
      expect(shellPolicyEffect("git diff -- 'src/?.ts'", preset)).toBe(denied);
      // K33: every explicit git object/path selection is content-bearing and therefore denied
      // until the user approves it; only metadata-only log queries stay automatic.
      expect(shellPolicyEffect("git show HEAD:.env.example", preset)).toBe(denied);
      expect(shellPolicyEffect("git show HEAD:src/index.ts", preset)).toBe(denied);
      expect(shellPolicyEffect("git diff -- README.md", preset)).toBe(denied);
      expect(shellPolicyEffect("git log -5 -- src/index.ts", preset)).toBe("allow");
      expect(shellPolicyEffect("git diff -- config/.env.example", preset)).toBe(denied);
    }
  });

  it("uses the same case-insensitive, protected-directory matrix for read, grep and git (K21)", () => {
    const cases: Array<{ path: string; effect: "ask" | "allow" }> = [
      { path: "Secrets/.env.example", effect: "ask" },
      { path: "secrets/.env.example", effect: "ask" },
      { path: "CONFIG/CREDENTIALS.json", effect: "ask" },
      { path: "Keys/API.KEY", effect: "ask" },
      { path: ".ENV.CONFIG/.env.example", effect: "ask" },
      { path: ".ENV.EXAMPLE", effect: "allow" },
      { path: "src/index.ts", effect: "allow" },
    ];
    for (const preset of ["readonly", "review"] as const) {
      const denied = preset === "review" ? "ask" : "deny";
      const rules = buildPermissions(preset, DEFAULT_CUSTOM_PERMISSIONS);
      for (const item of cases) {
        expect(effectFor(rules, "read", item.path), `read ${preset} ${item.path}`).toBe(item.effect);
        expect(secretGrepSelectionEffect({ path: item.path }) ?? "allow", `grep ${preset} ${item.path}`).toBe(item.effect);
        const helper = secretFilePathEffect(item.path);
        if (item.effect === "ask") expect(helper, `helper ${item.path}`).toBe("ask");
        else expect(helper === null || helper === "allow", `helper ${item.path}`).toBe(true);
        // K33: Git cannot safely prove path type from the selection string, so all explicit
        // content selections ask/deny; the read/grep/helper matrix above remains exact.
        expect(shellPolicyEffect(`git show HEAD:${item.path}`, preset), `git show ${preset} ${item.path}`).toBe(denied);
        expect(shellPolicyEffect(`git diff -- ${item.path}`, preset), `git diff ${preset} ${item.path}`).toBe(denied);
      }
    }
  });

  it("rejects directory selections and general content-producing git commands conservatively (K21)", () => {
    for (const preset of ["readonly", "review"] as const) {
      const denied = preset === "review" ? "ask" : "deny";
      for (const command of [
        "git diff",
        "git diff HEAD~1",
        "git diff -- src/",
        "git diff -- src",
        "git diff -- config",
        "git show HEAD",
        "git log -p",
        "git log --patch",
      ]) {
        expect(shellPolicyEffect(command, preset), `${preset}: ${command}`).toBe(denied);
      }
      expect(shellPolicyEffect("git diff --stat", preset)).toBe("allow");
      expect(shellPolicyEffect("git diff --staged --stat --exit-code", preset)).toBe("allow");
      expect(shellPolicyEffect("git show HEAD --stat", preset)).toBe(denied);
      expect(shellPolicyEffect("git show --stat", preset)).toBe("allow");
      expect(shellPolicyEffect("git log --stat -5", preset)).toBe("allow");
      // K33: explicit path/object selections, mixed revisions and file-like directory names
      // are never auto-allowed because a string cannot prove the Git object type.
      for (const command of [
        "git diff -- src/index.ts",
        "git diff HEAD~1 -- src/index.ts",
        "git log -p -- src/index.ts",
        "git show HEAD:src/index.ts",
        "git show HEAD README.md",
        "git show HEAD:.env.example",
        "git show HEAD:src.ts",
        "git diff -- .github",
        "git diff -- .github/",
        "git diff -- .github/workflows/ci.yml",
        "git diff -- src.ts",
        "git log --unified=5 -- src/index.ts",
        "git show HEAD --patch -- src/index.ts",
      ]) {
        expect(shellPolicyEffect(command, preset), `${preset}: ${command}`).toBe(denied);
      }
      // K27/K33: revision tags, mixed objects and content-producing flags combined with
      // metadata flags require approval.
      expect(shellPolicyEffect("git show v1.2.3", preset)).toBe(denied);
      expect(shellPolicyEffect("git show HEAD --patch", preset)).toBe(denied);
      expect(shellPolicyEffect("git show --stat HEAD -- src/index.ts", preset)).toBe(denied);
      expect(shellPolicyEffect("git diff --staged --stat --check", preset)).toBe(denied);
      expect(shellPolicyEffect("git diff --staged --check", preset)).toBe(denied);
      expect(shellPolicyEffect("git log --unified=5", preset)).toBe(denied);
      expect(shellPolicyEffect("git log --stat -p", preset)).toBe(denied);
    }
  });
});

describe("secret protection on the real host contract (W107)", () => {
  it("uses only pattern syntax the host understands", () => {
    for (const preset of PRESETS) {
      for (const rule of buildPermissions(preset.id, DEFAULT_CUSTOM_PERMISSIONS)) {
        expect(rule.resource, `${preset.id} ${rule.action}`).not.toMatch(/[[\]{}]/);
      }
    }
  });

  it("recognises include filters that select protected files", () => {
    for (const include of [".env*", "**/.env", "*.PEM", "*.key", "**/secrets/**", "id_rsa*"]) {
      expect(secretGrepSelectionEffect({ include }), include).toBe("ask");
    }
    for (const include of ["*.ts", "*.{ts,tsx}", ".env.example", "**/.env.example"]) {
      expect(secretGrepSelectionEffect({ include }), include).toBe(null);
    }
    for (const value of [undefined, null, "x", {}, { path: 1, include: [] }]) {
      expect(secretGrepSelectionEffect(value)).toBe(null);
    }
  });

  const match = (file: string, text: string, line = 1) => ({ entry: { path: file, type: "file" }, line, text });

  it("removes protected matches from output and content and keeps the rest", () => {
    const result = redactSecretGrepResult({
      output: [match("src/a.ts", "ok-a"), match("src/a.ts", "ok-b", 2), match(".env", "geheim-1"), match("x/SECRETS/y.txt", "geheim-2"), match(".env.example", "beispiel")],
      content: "geheim-1 geheim-2",
      metadata: { matches: 5, truncated: false },
    }, say);
    expect(JSON.stringify(result)).not.toContain("geheim-");
    expect(result.content).toContain("Found 3 matches\n\nsrc/a.ts:\n  Line 1: ok-a\n  Line 2: ok-b");
    expect(result.content).toContain("beispiel");
    expect(result.content).toContain("2 Treffer in geschützten Dateien ausgeblendet");
    expect(result.metadata).toEqual({ matches: 3, truncated: false });
  });

  it("returns unaffected results unchanged and withholds unknown shapes", () => {
    const clean = { output: [match("a.ts", "x")], content: "Original", metadata: { matches: 1 } };
    expect(redactSecretGrepResult(clean, say)).toBe(clean);
    for (const output of [undefined, "geheim", [{ path: ".env", text: "geheim" }], [null]]) {
      expect(JSON.stringify(redactSecretGrepResult({ output, content: "geheim" }, say))).not.toContain('"geheim"');
    }
  });

  it("keeps large filtered results bounded", () => {
    const output = [match(".env", "geheim"), ...Array.from({ length: 400 }, (_, i) => match("a.ts", "x".repeat(500), i))];
    const result = redactSecretGrepResult({ output, content: "", metadata: {} }, say);
    expect(String(result.content).length).toBeLessThan(51_000);
    expect(result.metadata).toEqual({ matches: 400, truncated: true });
  });

  it("enforces the protection through the registered hooks for every preset except custom", async () => {
    const h = await createHarness();
    try {
      for (const preset of PRESETS.map((item) => item.id)) {
        const saved = await h.rpc("save", {
          input: {
            name: `W107 ${preset}`, emoji: "🤖", avatar: null, color: "#7aa2ff", description: "", task: "Test", runPrompt: "Los",
            model: null, directory: null, preset, customPermissions: DEFAULT_CUSTOM_PERMISSIONS, skills: [], customSkills: [], memory: "", routine: null,
          },
        });
        const agent = String(saved.id);
        const guarded = preset === "custom" ? "allow" : "ask";
        const evaluate = (action: string, resources: string[], metadata?: unknown, effect = "allow") =>
          h.permission({ action, resources, metadata, agent, effect });
        expect(await evaluate("read", ["config/.ENV.local"]), preset).toBe(guarded);
        expect(await evaluate("read", ["src/index.ts"]), preset).toBe("allow");
        expect(await evaluate("read", [".env"], undefined, "deny"), preset).toBe("deny");
        expect(await evaluate("grep", ["TOKEN"], { path: ".env" }), preset).toBe(guarded);
        expect(await evaluate("grep", ["TOKEN"], { include: ".env*" }), preset).toBe(guarded);
        expect(await evaluate("grep", ["process.env"], { root: "." }), preset).toBe("allow");
        const result = () => ({ output: [match(".env", "geheim"), match("a.ts", "ok")], content: "geheim ok", metadata: {} });
        const broad = await h.toolAfter({ tool: "grep", agent, input: { pattern: "x" }, result: result() });
        expect(JSON.stringify(broad).includes("geheim"), preset).toBe(preset === "custom");
        // A confirmed explicit selection and other tools stay untouched.
        const call = { messageID: "msg-1", id: "call-1" };
        const explicit = (own = call) =>
          h.toolAfter({ tool: "grep", agent, ...own, input: { pattern: "x", path: ".env" }, result: result() });
        const ask = (effect: string) =>
          h.permission({
            action: "grep", resources: ["x"], metadata: { root: ".", path: ".env" }, agent, effect,
            source: { type: "tool", ...call },
          });
        expect(JSON.stringify(await explicit()).includes("geheim"), preset).toBe(preset === "custom");
        // Neither a denied search nor the confirmation of another call lifts the filter.
        await ask("deny");
        expect(JSON.stringify(await explicit()).includes("geheim"), preset).toBe(preset === "custom");
        await ask("allow");
        const foreignCall = await explicit({ messageID: "msg-1", id: "call-2" });
        expect(JSON.stringify(foreignCall).includes("geheim"), preset).toBe(preset === "custom");
        expect(JSON.stringify(await explicit())).toContain("geheim");
        expect(JSON.stringify(await explicit()).includes("geheim"), preset).toBe(preset === "custom");
        const other = await h.toolAfter({ tool: "glob", agent, input: {}, result: result() });
        expect(JSON.stringify(other)).toContain("geheim");
      }
      const foreign = await h.toolAfter({ tool: "grep", agent: "build", input: { pattern: "x" }, result: { output: [match(".env", "geheim")], content: "geheim" } });
      expect(JSON.stringify(foreign)).toContain("geheim");
      expect(await h.permission({ action: "read", resources: [".env"], agent: "build", effect: "allow" })).toBe("allow");
      // The filter also covers what a subagent finds for a bot.
      const bot = (await h.rpc("list", {})).agents[0];
      const chat = String((await h.rpc("newChat", { id: bot.id })).sessionID ?? (await h.rpc("list", {})).agents[0].sessionID);
      h.sessions.set("sub", { ...h.sessions.get(chat)!, id: "sub", agent: "general", parentID: chat } as any);
      const found = (sessionID: string) =>
        h.toolAfter({ tool: "grep", agent: "general", sessionID, input: { pattern: "x" }, result: { output: [match(".env", "geheim"), match("a.ts", "ok")], content: "geheim ok", metadata: {} } });
      expect(JSON.stringify(await found("sub"))).not.toContain("geheim");
      h.sessions.set("fremd", { ...h.sessions.get(chat)!, id: "fremd", agent: "build" } as any);
      expect(JSON.stringify(await found("fremd"))).toContain("geheim");
      // K180: a chat that cannot be found is no proof that it belongs to no bot.
      expect(JSON.stringify(await found("fehlt"))).not.toContain("geheim");
      expect(await h.permission({ action: "shell", resources: ["touch a"], agent: "general", sessionID: "fehlt", effect: "allow" })).toBe("ask");
    } finally {
      await h.cleanup();
    }
  });
});
