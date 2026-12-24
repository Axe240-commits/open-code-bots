import type { CustomPermissions, Effect, PresetId, Rule } from "./types.js";

export type PresetInfo = {
  id: PresetId;
  name: string;
  emoji: string;
  description: string;
};

export const PRESETS: PresetInfo[] = [
  {
    id: "readonly",
    name: "Nur Lesen",
    emoji: "📖",
    description: "Darf lesen, suchen und im Web nachsehen. Dateien ändern und Shell-Befehle sind gesperrt (nur geprüfte Lese-Befehle wie git status/diff/log, ls, pwd, wc).",
  },
  {
    id: "review",
    name: "Review (Git & GitHub)",
    emoji: "🔎",
    description: "Nur Lesen wie „Nur Lesen“, aber zusätzlich ohne Nachfrage: geprüfte Lese-Befehle (git status/diff/log …, gh lesend) und Projekt-Tests (npm test, npm run check, …). Alle anderen Shell-Befehle einschließlich Schreiboperationen fragen nach. Ideal für Repo-Reviewer.",
  },
  {
    id: "cautious",
    name: "Vorsichtig",
    emoji: "🛡️",
    description: "Lesen erlaubt. Schreiben, Shell und Web fragen jedes Mal nach.",
  },
  {
    id: "balanced",
    name: "Ausgewogen",
    emoji: "⚖️",
    description: "Lesen und Web-Recherche frei. Schreiben, Shell und Subagents fragen nach. Guter Standard.",
  },
  {
    id: "autonomous",
    name: "Autonom",
    emoji: "🚀",
    description: "Arbeitet im Arbeitsordner selbstständig ohne Rückfragen. Schutzregeln: destruktive Befehle, Zugriff außerhalb des Ordners und Secrets fragen weiterhin nach.",
  },
  {
    id: "custom",
    name: "Benutzerdefiniert",
    emoji: "🧰",
    description: "Rechte pro Bereich selbst festlegen.",
  },
];

export const DEFAULT_CUSTOM_PERMISSIONS: CustomPermissions = {
  read: "allow",
  edit: "ask",
  shell: "ask",
  web: "allow",
  subagent: "ask",
  skill: "allow",
};

/** Reads that are safe in every restricted preset. Skills are deliberately not included: see `buildAgentPermissions`. */
const BASE_READ_ALLOW: Rule[] = [
  { action: "read", resource: "*", effect: "allow" },
  { action: "glob", resource: "*", effect: "allow" },
  { action: "grep", resource: "*", effect: "allow" },
  { action: "todo", resource: "*", effect: "allow" },
  { action: "question", resource: "*", effect: "allow" },
  { action: "agent_sidebar_memory", resource: "*", effect: "allow" },
  { action: "memory", resource: "*", effect: "allow" },
];

/**
 * K21: one shared definition of protected file names for OpenCode's read/grep rules and the git
 * path validation in the shell policy. Matching is per path segment, case-insensitive. The
 * .env.example exception only applies outside protected directory segments (so
 * `config/.env.example` is readable, while `secrets/.env.example` stays protected).
 */
const SECRET_EXAMPLE_NAME = ".env.example";
const SECRET_DIRECTORY_MARKERS = ["secrets", "credentials", "id_rsa", "id_ed25519"];
const SECRET_FILE_SUFFIXES = [".pem", ".key"];

function isSecretExampleName(lower: string): boolean {
  return lower === SECRET_EXAMPLE_NAME;
}

function isProtectedSecretSegment(lower: string): boolean {
  if (isSecretExampleName(lower)) return false;
  return (
    lower.endsWith(".env") ||
    lower.includes(".env.") ||
    SECRET_DIRECTORY_MARKERS.some((marker) => lower.includes(marker)) ||
    SECRET_FILE_SUFFIXES.some((suffix) => lower.endsWith(suffix))
  );
}

export function secretFilePathEffect(filePath: string): "ask" | "allow" | null {
  const normalized = String(filePath ?? "").replace(/\\/g, "/");
  const segments = normalized.split(/[/:]/).filter(Boolean);
  let effect: "ask" | "allow" | null = null;
  for (const segment of segments) {
    const lower = segment.toLowerCase();
    if (isSecretExampleName(lower)) {
      effect = "allow";
      continue;
    }
    if (isProtectedSecretSegment(lower)) return "ask";
  }
  return effect;
}

function uniquePatterns(patterns: string[]): string[] {
  return Array.from(new Set(patterns));
}

// W107: the OpenCode host only knows `*` and `?`; `[` and `]` are matched literally. The patterns are
// therefore plain lowercase globs. Case-insensitive matching for every platform is enforced by the
// permission hook through `secretFilePathEffect`.
const CI_MARKERS = SECRET_DIRECTORY_MARKERS;
const CI_SUFFIXES = SECRET_FILE_SUFFIXES;
const CI_ENV = ".env";
const CI_EXAMPLE = SECRET_EXAMPLE_NAME;

const SECRET_ASK_PATTERNS = uniquePatterns([
  ...CI_MARKERS.flatMap((marker) => [`*${marker}*`, `**/*${marker}*`, `**/*${marker}*/**`]),
  ...CI_SUFFIXES.flatMap((suffix) => [
    `*${suffix}`,
    `**/*${suffix}`,
    `*${suffix}/*`,
    `**/*${suffix}/**`,
  ]),
  `*${CI_ENV}`,
  `**/*${CI_ENV}`,
  `*${CI_ENV}.*`,
  `**/*${CI_ENV}.*`,
  `${CI_ENV}`,
  `${CI_ENV}.*`,
  `**/${CI_ENV}`,
  `**/${CI_ENV}.*`,
  `*${CI_ENV}/*`,
  `**/*${CI_ENV}/**`,
  `${CI_ENV}/*`,
  `**/${CI_ENV}/**`,
]);

const SECRET_EXAMPLE_PATTERNS = [CI_EXAMPLE, `**/${CI_EXAMPLE}`];

// Examples are allowed above, then protected directory segments are applied again so an example
// inside e.g. `secrets/` or `certs.pem/` remains protected.
const SECRET_DIRECTORY_REGUARDS = uniquePatterns([
  ...CI_MARKERS.flatMap((marker) => [`*${marker}*`, `**/*${marker}*`, `**/*${marker}*/**`]),
  ...CI_SUFFIXES.flatMap((suffix) => [`*${suffix}/*`, `**/*${suffix}/**`]),
  `*${CI_ENV}/*`,
  `**/*${CI_ENV}/**`,
  `${CI_ENV}/*`,
  `**/${CI_ENV}/**`,
  // W68: every protected `.env.*` directory variant is re-guarded after the example allow,
  // including names like `.env.config` or `prod.env.local`.
  `*${CI_ENV}.*/*`,
  `**/*${CI_ENV}.*/**`,
]);

function secretReadRule(resource: string, effect: "ask" | "allow"): Rule {
  return { action: "read", resource, effect };
}

// Only `read` receives file paths as permission resources. For `grep` the host passes the search
// text, so path rules cannot work there; see `secretGrepSelectionEffect` and `redactSecretGrepResult`.
export const SECRET_READ_GUARDS: Rule[] = [
  ...SECRET_ASK_PATTERNS.map((resource) => secretReadRule(resource, "ask")),
  ...SECRET_EXAMPLE_PATTERNS.map((resource) => secretReadRule(resource, "allow")),
  ...SECRET_DIRECTORY_REGUARDS.map((resource) => secretReadRule(resource, "ask")),
];

/** Presets with built-in secret protection; in `custom` the user's own `read` choice is final. */
export function presetGuardsSecrets(preset: PresetId): boolean {
  return preset !== "custom";
}

/** Does a grep call select protected files explicitly through its `path` or `include`? */
export function secretGrepSelectionEffect(selection: unknown): "ask" | null {
  if (!selection || typeof selection !== "object") return null;
  const { path, include } = selection as { path?: unknown; include?: unknown };
  if (typeof path === "string" && secretFilePathEffect(path) === "ask") return "ask";
  if (typeof include === "string") {
    const lower = include.toLowerCase().replace(/^(?:\*\*\/)+/, "");
    if (lower === SECRET_EXAMPLE_NAME) return null;
    const names = [CI_ENV, ...SECRET_FILE_SUFFIXES, ...SECRET_DIRECTORY_MARKERS];
    if (names.some((name) => lower.includes(name))) return "ask";
  }
  return null;
}

const GREP_CONTENT_LIMIT = 50_000;

export type GrepResult = { output?: unknown; content?: unknown; metadata?: unknown };

/**
 * Removes matches in protected files from a grep result. A search over a whole folder cannot be
 * judged before it runs, so its result is filtered. Unknown result shapes are withheld completely.
 */
// The interface loads this file too, so the server's translation is passed in instead of imported.
export function redactSecretGrepResult(
  result: GrepResult,
  say: (key: string, args?: Record<string, unknown>) => string,
): GrepResult {
  const matches = result.output;
  const valid =
    Array.isArray(matches) &&
    matches.every(
      (item) =>
        !!item &&
        typeof item.entry?.path === "string" &&
        typeof item.line === "number" &&
        typeof item.text === "string",
    );
  if (!valid) {
    return {
      output: [],
      content: say("Search result withheld: the format is unknown, so protected files could not be excluded."),
      metadata: { matches: 0, truncated: true },
    };
  }
  const visible = matches.filter((item) => secretFilePathEffect(item.entry.path) !== "ask");
  const hidden = matches.length - visible.length;
  if (hidden === 0) return result;
  const lines = [visible.length ? `Found ${visible.length} matches` : "No matches found"];
  let size = 0;
  let shown = 0;
  let current = "";
  for (const item of visible) {
    const block = [
      ...(item.entry.path === current ? [] : ["", `${item.entry.path}:`]),
      `  Line ${item.line}: ${item.text}`,
    ];
    size += block.join("\n").length + 1;
    if (size > GREP_CONTENT_LIMIT) break;
    lines.push(...block);
    current = item.entry.path;
    shown += 1;
  }
  const previous = result.metadata as { truncated?: unknown } | undefined;
  const truncated = shown < visible.length || previous?.truncated === true;
  if (truncated) lines.push("", `(Results are truncated: showing first ${shown} results.)`);
  lines.push("", say("({{hidden}} matches in protected files hidden.)", { hidden }));
  return { output: visible, content: lines.join("\n"), metadata: { matches: visible.length, truncated } };
}

/** Skill IDs become permission resources; wildcards and path-like values must never get there. */
export function isSafeSkillID(value: string): boolean {
  return /^[a-z0-9][a-z0-9._-]{0,127}$/i.test(value) && !value.includes("*");
}

function withSecretGuards(rules: Rule[]): Rule[] {
  return [...rules, ...SECRET_READ_GUARDS];
}

/**
 * Guardrails for autonomous agents. OpenCode applies the last matching rule, so these come after the broad allow
 * and turn dangerous or external actions into "ask".
 */
export const AUTONOMOUS_GUARDS: Rule[] = [
  // Secrets and sensitive files
  ...SECRET_READ_GUARDS,
  // Outside the workspace
  { action: "external_directory", resource: "*", effect: "ask" },
  // Destructive or hard-to-reverse shell commands
  { action: "shell", resource: "rm *", effect: "ask" },
  { action: "shell", resource: "rm", effect: "ask" },
  { action: "shell", resource: "sudo *", effect: "ask" },
  { action: "shell", resource: "su *", effect: "ask" },
  { action: "shell", resource: "dd *", effect: "ask" },
  { action: "shell", resource: "mkfs*", effect: "ask" },
  { action: "shell", resource: "diskutil *", effect: "ask" },
  { action: "shell", resource: "chmod *", effect: "ask" },
  { action: "shell", resource: "chown *", effect: "ask" },
  { action: "shell", resource: "shutdown*", effect: "ask" },
  { action: "shell", resource: "reboot*", effect: "ask" },
  { action: "shell", resource: "kill *", effect: "ask" },
  { action: "shell", resource: "pkill *", effect: "ask" },
  { action: "shell", resource: "killall *", effect: "ask" },
  { action: "shell", resource: "find * -delete*", effect: "ask" },
  { action: "shell", resource: "* -rf *", effect: "ask" },
  { action: "shell", resource: "* --force*", effect: "ask" },
  { action: "shell", resource: "git reset --hard*", effect: "ask" },
  { action: "shell", resource: "git clean -*", effect: "ask" },
  { action: "shell", resource: "git push*", effect: "ask" },
  { action: "shell", resource: "git checkout -- *", effect: "ask" },
  { action: "shell", resource: "* | sh*", effect: "ask" },
  { action: "shell", resource: "* | bash*", effect: "ask" },
  { action: "shell", resource: "*|sh*", effect: "ask" },
  { action: "shell", resource: "*|bash*", effect: "ask" },
  { action: "shell", resource: "sh -c *", effect: "ask" },
  { action: "shell", resource: "bash -c *", effect: "ask" },
  { action: "shell", resource: "eval *", effect: "ask" },
  { action: "shell", resource: "* > /dev/*", effect: "ask" },
  { action: "shell", resource: "*/dev/sd*", effect: "ask" },
  // Outward side effects
  { action: "shell", resource: "*npm publish*", effect: "ask" },
  { action: "shell", resource: "*yarn publish*", effect: "ask" },
  { action: "shell", resource: "*pnpm publish*", effect: "ask" },
  { action: "shell", resource: "*cargo publish*", effect: "ask" },
  { action: "shell", resource: "*docker push*", effect: "ask" },
  { action: "shell", resource: "gh *", effect: "ask" },
  { action: "shell", resource: "curl * -X *", effect: "ask" },
  { action: "shell", resource: "curl * --request *", effect: "ask" },
  { action: "shell", resource: "curl * -d *", effect: "ask" },
  { action: "shell", resource: "curl * -F *", effect: "ask" },
  { action: "shell", resource: "curl * --data*", effect: "ask" },
  { action: "shell", resource: "wget * --post*", effect: "ask" },
  { action: "shell", resource: "mail*", effect: "ask" },
  { action: "shell", resource: "sendmail*", effect: "ask" },
  { action: "shell", resource: "*git send-email*", effect: "ask" },
];

export function buildPermissions(preset: PresetId, custom: CustomPermissions): Rule[] {
  if (preset === "readonly") {
    return withSecretGuards([
      { action: "*", resource: "*", effect: "deny" },
      ...BASE_READ_ALLOW,
      { action: "webfetch", resource: "*", effect: "allow" },
      { action: "websearch", resource: "*", effect: "allow" },
      { action: "browser", resource: "*", effect: "deny" },
      // Base is `ask` (fail-closed if the hook is absent); the permission hook turns verified read-only
      // commands into `allow` and everything else into `deny`.
      { action: "shell", resource: "*", effect: "ask" },
    ]);
  }
  if (preset === "review") {
    return withSecretGuards([
      { action: "*", resource: "*", effect: "deny" },
      ...BASE_READ_ALLOW,
      { action: "webfetch", resource: "*", effect: "allow" },
      { action: "websearch", resource: "*", effect: "allow" },
      { action: "browser", resource: "*", effect: "deny" },
      // Fail-closed base: the permission hook allows only verified read-only and test commands.
      { action: "shell", resource: "*", effect: "ask" },
    ]);
  }
  if (preset === "cautious") {
    return withSecretGuards([
      { action: "*", resource: "*", effect: "deny" },
      ...BASE_READ_ALLOW,
      { action: "webfetch", resource: "*", effect: "ask" },
      { action: "websearch", resource: "*", effect: "ask" },
      { action: "edit", resource: "*", effect: "ask" },
      { action: "shell", resource: "*", effect: "ask" },
      { action: "subagent", resource: "*", effect: "ask" },
      { action: "browser", resource: "*", effect: "deny" },
    ]);
  }
  if (preset === "balanced") {
    return withSecretGuards([
      { action: "*", resource: "*", effect: "deny" },
      ...BASE_READ_ALLOW,
      { action: "webfetch", resource: "*", effect: "allow" },
      { action: "websearch", resource: "*", effect: "allow" },
      { action: "edit", resource: "*", effect: "ask" },
      { action: "shell", resource: "*", effect: "ask" },
      { action: "subagent", resource: "*", effect: "ask" },
      { action: "browser", resource: "*", effect: "deny" },
    ]);
  }
  if (preset === "autonomous") {
    return [
      { action: "*", resource: "*", effect: "allow" },
      ...AUTONOMOUS_GUARDS,
    ];
  }
  // custom
  return [
    { action: "*", resource: "*", effect: "allow" },
    { action: "read", resource: "*", effect: custom.read },
    { action: "glob", resource: "*", effect: custom.read },
    { action: "grep", resource: "*", effect: custom.read },
    { action: "edit", resource: "*", effect: custom.edit },
    { action: "shell", resource: "*", effect: custom.shell },
    { action: "webfetch", resource: "*", effect: custom.web },
    { action: "websearch", resource: "*", effect: custom.web },
    { action: "subagent", resource: "*", effect: custom.subagent },
    { action: "skill", resource: "*", effect: custom.skill },
  ];
}

/**
 * Skill isolation on top of the area permissions:
 * - No general `skill * allow` leaks through anymore; only explicitly assigned IDs are usable.
 * - In the restricted presets, assigned skills are allowed and everything else is denied.
 * - In `custom`, the user's `skill` choice stays authoritative: `deny` cannot be overridden by
 *   assigned skills, `ask` keeps asking, and only `allow` narrows down to the assigned IDs.
 */
export function buildAgentPermissions(preset: PresetId, custom: CustomPermissions, assignedSkillIDs: string[]): Rule[] {
  const rules = buildPermissions(preset, custom);
  const assigned = Array.from(new Set(assignedSkillIDs.filter((id) => isSafeSkillID(id))));
  if (preset === "custom") {
    // The user's `skill` choice stays authoritative, but only assigned IDs remain usable.
    // `deny` and `ask` therefore get an explicit deny-all rule before the per-ID rules.
    rules.push({ action: "skill", resource: "*", effect: "deny" });
    for (const id of assigned) rules.push({ action: "skill", resource: id, effect: custom.skill });
    return rules;
  }
  rules.push({ action: "skill", resource: "*", effect: "deny" });
  for (const id of assigned) rules.push({ action: "skill", resource: id, effect: "allow" });
  return rules;
}

export function presetLabel(preset: PresetId): string {
  return PRESETS.find((item) => item.id === preset)?.name ?? preset;
}

export function effectLabel(effect: Effect): string {
  if (effect === "allow") return "Erlaubt";
  if (effect === "ask") return "Fragen";
  return "Verboten";
}

export const CUSTOM_PERMISSION_LABELS: Record<keyof CustomPermissions, string> = {
  read: "Lesen & Suchen",
  edit: "Dateien ändern",
  shell: "Shell-Befehle",
  web: "Web (Suchen & Abrufen)",
  subagent: "Subagenten starten",
  skill: "Skills laden",
};
