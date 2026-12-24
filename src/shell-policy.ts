import { secretFilePathEffect } from "./permissions.js";
import type { Effect } from "./types.js";

export type ShellPolicyPreset = "readonly" | "review";

const UNSAFE_SHELL_CHARS = /[;&|<>`$()\\]/;

function hasControlChars(command: string): boolean {
  for (const char of command) {
    const code = char.codePointAt(0) ?? 0;
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}

const SIMPLE_READONLY_COMMANDS = new Set(["ls", "pwd", "wc"]);
const DATE_FLAGS = new Set(["-u", "--utc", "-R", "--rfc-email", "--iso-8601"]);

const GIT_STATUS_FLAGS = new Set([
  "-s",
  "--short",
  "-b",
  "--branch",
  "--porcelain",
  "--porcelain=v1",
  "--porcelain=v2",
  "--long",
  "--no-ahead-behind",
  "--untracked-files=no",
  "--untracked-files=normal",
  "--untracked-files=all",
]);
const DIGITS = (value: string) => /^\d+$/.test(value);
const NON_EMPTY_TEXT = (value: string) => !!value && !value.startsWith("-");
const DIFF_FILTER_VALUE = (value: string) => /^[ACDMRTUXB*]+$/i.test(value);
const COLOR_VALUE = (value: string) => /^(always|never|auto)$/.test(value);
const DECORATE_VALUE = (value: string) => /^(short|full|auto|no)$/.test(value);
const WORD_DIFF_VALUE = (value: string) => /^(color|plain|porcelain|none)$/.test(value);
const STAT_VALUE = (value: string) => /^\d+(,\d+){0,2}$/.test(value);
const PRETTY_VALUE = (value: string) =>
  /^(oneline|short|medium|full|fuller|reference|email|raw|mboxrd)$/i.test(value) ||
  /^(format|tformat):[A-Za-z0-9 %.,:_/@{}^~+-]*$/.test(value);
const FORMAT_VALUE = (value: string) => /^[A-Za-z0-9 %.,:_/@{}^~+-]+$/.test(value);
const DATE_VALUE = (value: string) =>
  /^(relative|local|default|iso|iso-strict|rfc|short|raw|human|unix)$/i.test(value) ||
  /^format:[A-Za-z0-9 %.,:_/@{}^~+-]*$/.test(value);
const DATE_EXPR_VALUE = (value: string) => /^[A-Za-z0-9 ._:/+-]+$/.test(value) && !value.includes("..");
const PATH_OPTION_VALUE = (value: string) => isSafeGitPathSpec(value);

const GIT_DIFF_FLAGS = new Set([
  "--name-only",
  "--name-status",
  "--numstat",
  "--shortstat",
  "--summary",
  "--patch",
  "-p",
  "-u",
  "--no-color",
  "--cached",
  "--staged",
  "--ignore-space-change",
  "-w",
  "--ignore-all-space",
  "--ignore-blank-lines",
  "--check",
  "--quiet",
  "-q",
  "--exit-code",
  "--no-ext-diff",
  "--no-textconv",
  "--binary",
  "--full-index",
  "--no-prefix",
  "--raw",
]);
const GIT_DIFF_VALUE_FLAGS = new Map<string, (value: string) => boolean>([
  ["--unified", DIGITS],
  ["-U", DIGITS],
  ["--word-diff-regex", NON_EMPTY_TEXT],
  ["--diff-filter", DIFF_FILTER_VALUE],
  ["--src-prefix", NON_EMPTY_TEXT],
  ["--dst-prefix", NON_EMPTY_TEXT],
  ["--line-prefix", NON_EMPTY_TEXT],
  ["--stat-width", DIGITS],
]);
const GIT_DIFF_OPTIONAL_FLAGS = new Map<string, (value: string) => boolean>([
  ["--color", COLOR_VALUE],
  ["--word-diff", WORD_DIFF_VALUE],
  ["--stat", STAT_VALUE],
  ["--relative", PATH_OPTION_VALUE],
  ["--abbrev", DIGITS],
  ["--find-renames", DIGITS],
  ["-M", DIGITS],
  ["--find-copies", DIGITS],
  ["-C", DIGITS],
]);

const GIT_LOG_FLAGS = new Set([
  "--oneline",
  "--graph",
  "--no-decorate",
  "--all",
  "--branches",
  "--tags",
  "--remotes",
  "--name-only",
  "--name-status",
  "--numstat",
  "--shortstat",
  "--summary",
  "--patch",
  "-p",
  "--no-patch",
  "-s",
  "--no-color",
  "--abbrev-commit",
  "--no-abbrev-commit",
  "--invert-grep",
  "--follow",
  "--first-parent",
  "--merges",
  "--no-merges",
  "--reverse",
  "--relative-date",
  "--compact-summary",
  "--raw",
  "--no-ext-diff",
  "--no-textconv",
  "--no-notes",
]);
const GIT_LOG_VALUE_FLAGS = new Map<string, (value: string) => boolean>([
  ["--max-count", DIGITS],
  ["-n", DIGITS],
  ["--skip", DIGITS],
  ["--since", DATE_EXPR_VALUE],
  ["--after", DATE_EXPR_VALUE],
  ["--until", DATE_EXPR_VALUE],
  ["--before", DATE_EXPR_VALUE],
  ["--author", NON_EMPTY_TEXT],
  ["--committer", NON_EMPTY_TEXT],
  ["--grep", NON_EMPTY_TEXT],
  ["--date", DATE_VALUE],
  ["--unified", DIGITS],
  ["-U", DIGITS],
]);
const GIT_LOG_OPTIONAL_FLAGS = new Map<string, (value: string) => boolean>([
  ["--pretty", PRETTY_VALUE],
  ["--format", FORMAT_VALUE],
  ["--decorate", DECORATE_VALUE],
  ["--color", COLOR_VALUE],
  ["--stat", STAT_VALUE],
  ["--abbrev", DIGITS],
]);

// W86: git show has its own minimal metadata allowlist; reference-group selectors such as
// --all/--branches/--tags/--remotes must never pass with an otherwise metadata-only query.
const GIT_SHOW_FLAGS = new Set([
  "--oneline",
  "--graph",
  "--no-decorate",
  "--name-only",
  "--name-status",
  "--numstat",
  "--shortstat",
  "--summary",
  "--no-patch",
  "-s",
  "--no-color",
  "--abbrev-commit",
  "--no-abbrev-commit",
  "--no-notes",
  "--show-signature",
  "--quiet",
  "-q",
]);
const GIT_REV_PARSE_FLAGS = new Set([
  "--git-dir",
  "--is-inside-work-tree",
  "--show-toplevel",
  "--verify",
  "--short",
  "--abbrev-ref",
  "--symbolic-full-name",
  "--show-current",
  "--show-prefix",
  "--is-bare-repository",
  "--quiet",
  "-q",
]);
const GIT_LS_FILES_FLAGS = new Set([
  "--cached",
  "--others",
  "--modified",
  "--deleted",
  "--stage",
  "-s",
  "--directory",
  "--no-empty-directory",
  "--exclude-standard",
  "--ignored",
  "--error-unmatch",
  "--full-name",
]);
const GIT_DESCRIBE_FLAGS = new Set(["--tags", "--always", "--long", "--dirty", "--all", "--abbrev=7"]);
const GIT_BRANCH_FLAGS = new Set([
  "-a",
  "--all",
  "-r",
  "--remotes",
  "-v",
  "-vv",
  "--verbose",
  "-l",
  "--list",
  "--show-current",
  "--no-color",
  "--color",
  "--color=always",
  "--color=never",
  "--color=auto",
]);
const GH_READ_COMMANDS = new Set([
  "pr view",
  "pr list",
  "pr diff",
  "pr checks",
  "pr status",
  "issue view",
  "issue list",
  "issue status",
  "run view",
  "run list",
  "repo view",
  "repo list",
  "release view",
  "release list",
  "workflow view",
  "workflow list",
  "label list",
  "cache list",
]);

const GH_SEARCH_TYPES = new Set(["repos", "issues", "prs", "commits", "code"]);

/**
 * Read-only formatting/filter flags. Anything else is rejected, so token-revealing or mutating
 * options (for example `gh auth status --show-token`) can never ride along on an allow rule.
 */
const GH_SAFE_FLAGS = new Set([
  "--json",
  "--jq",
  "-q",
  "--template",
  "-t",
  "--limit",
  "-L",
  "--state",
  "--owner",
  "--repo",
  "-R",
  "--author",
  "--assignee",
  "--label",
  "--sort",
  "--order",
  "--language",
  "--topic",
  "--license",
  "--match",
  "--visibility",
  "--archived",
  "--include",
  "--branch",
  "-b",
  "--base",
  "--head",
  "-H",
  "--app",
  "--workflow",
  "--event",
  "--status",
  "--created",
  "--updated",
  "--merged",
  "--draft",
  "--review",
  "--search",
  "-S",
  "--comments",
  "--files",
  "--name",
  "--description",
  "--type",
  "--color",
  "--no-color",
  "--patch",
  "--name-only",
  "--log",
  "--log-failed",
  "--exit-status",
  "--yaml",
  "--ref",
  "--paginate",
  "--slurp",
]);

function isSafeGhOption(arg: string): boolean {
  const name = arg.includes("=") ? arg.slice(0, arg.indexOf("=")) : arg;
  return GH_SAFE_FLAGS.has(name);
}

function isSafeGhReadArgs(args: string[]): boolean {
  for (const arg of args) {
    if (!arg.startsWith("-")) continue;
    if (!isSafeGhOption(arg)) return false;
  }
  return true;
}

function tokenize(command: string): string[] | null {
  if (!command || hasControlChars(command)) return null;
  const tokens: string[] = [];
  let current = "";
  let quote: "'" | '"' | null = null;
  let hasToken = false;
  for (const char of command) {
    // Command substitution, variable expansion and backslash escapes are rejected everywhere,
    // including inside double quotes where the shell would still expand them.
    if (char === "$" || char === "`" || char === "\\") return null;
    if (quote) {
      if (char === quote) {
        quote = null;
      } else {
        current += char;
      }
      continue;
    }
    if (UNSAFE_SHELL_CHARS.test(char)) return null;
    if (char === "'" || char === '"') {
      quote = char;
      hasToken = true;
      continue;
    }
    if (char === " ") {
      if (hasToken) {
        tokens.push(current);
        current = "";
        hasToken = false;
      }
      continue;
    }
    current += char;
    hasToken = true;
  }
  if (quote) return null;
  if (hasToken) tokens.push(current);
  return tokens.length > 0 ? tokens : null;
}

/** Rejects absolute/parent paths and well-known secret file names in positional arguments. */
function isSafeGitPositional(arg: string): boolean {
  if (!arg || arg.startsWith("-")) return false;
  if (arg.startsWith("/") || arg.startsWith("~") || arg.includes("..")) return false;
  if (secretFilePathEffect(arg) === "ask") return false;
  return /^[A-Za-z0-9._/~^@{}+:-]+$/.test(arg);
}

const SAFE_GIT_FILE_EXTENSIONS = new Set([
  "ts",
  "tsx",
  "js",
  "jsx",
  "mjs",
  "cjs",
  "json",
  "md",
  "markdown",
  "txt",
  "yml",
  "yaml",
  "toml",
  "css",
  "scss",
  "html",
  "svg",
  "sql",
  "sh",
  "py",
  "rs",
  "go",
  "java",
  "c",
  "h",
  "cpp",
  "hpp",
  "lock",
]);

function isSafeGitPathSpec(arg: string): boolean {
  if (!arg || arg.startsWith("-")) return false;
  if (arg.startsWith("/") || arg.startsWith("~") || arg.includes("..")) return false;
  // K16/K21/K27: globs, directory selections and ambiguous dotted directory names are never
  // auto-allowed. Only file names with a known source/document extension pass.
  if (/[*?[\]]/.test(arg)) return false;
  if (arg.endsWith("/")) return false;
  if (secretFilePathEffect(arg) === "ask") return false;
  const lastSegment = arg.split("/").pop() ?? "";
  if (!lastSegment || lastSegment === "." || lastSegment === "..") return false;
  const lowerLast = lastSegment.toLowerCase();
  if (lowerLast === ".env.example") return true;
  if (lowerLast.startsWith(".") || !lowerLast.includes(".")) return false;
  const extension = lowerLast.slice(lowerLast.lastIndexOf(".") + 1);
  if (!SAFE_GIT_FILE_EXTENSIONS.has(extension)) return false;
  return /^[A-Za-z0-9._/~^@{}+:-]+$/.test(arg);
}

function isSafeGitRevision(arg: string): boolean {
  if (!arg || arg.startsWith("-")) return false;
  if (arg.startsWith("/") || arg.startsWith("~") || arg.includes("..")) return false;
  if (arg.includes(":")) return false;
  if (secretFilePathEffect(arg) === "ask") return false;
  return /^[A-Za-z0-9._/~^@{}+-]+$/.test(arg);
}

type GitSelection = {
  positionals: string[];
  afterDash: string[];
  flags: Set<string>;
};

function newGitSelection(): GitSelection {
  return { positionals: [], afterDash: [], flags: new Set() };
}

function parseGitArgs(
  rest: string[],
  flags: Set<string>,
  valueFlags: Map<string, (value: string) => boolean>,
  optionalFlags: Map<string, (value: string) => boolean>,
  positional: (arg: string) => boolean,
  allowPositionals: boolean,
  allowNumericCount = false,
  selection?: GitSelection,
  prePositional?: (arg: string) => boolean,
): boolean {
  for (let index = 0; index < rest.length; index++) {
    const arg = rest[index];
    if (arg === "--") {
      if (!allowPositionals) return false;
      // Everything after `--` is a path/revision and is validated individually.
      for (let tail = index + 1; tail < rest.length; tail++) {
        if (!positional(rest[tail])) return false;
        selection?.afterDash.push(rest[tail]);
      }
      return true;
    }
    if (arg.startsWith("-")) {
      if (allowNumericCount && /^-\d+$/.test(arg)) continue;
      const shortAttached = /^-([nUMC])(\d+)$/.exec(arg);
      if (shortAttached) {
        const name = `-${shortAttached[1]}`;
        const value = shortAttached[2];
        const validator = valueFlags.get(name) ?? optionalFlags.get(name);
        if (!validator || !validator(value)) return false;
        selection?.flags.add(name);
        continue;
      }
      if (arg.startsWith("--")) {
        const eq = arg.indexOf("=");
        const name = eq >= 0 ? arg.slice(0, eq) : arg;
        selection?.flags.add(name);
        const hasValue = eq >= 0;
        const optional = optionalFlags.get(name);
        if (optional) {
          if (hasValue) {
            if (!optional(arg.slice(eq + 1))) return false;
            continue;
          }
          // K11: optional values are only unambiguous with `=`. A bare optional flag followed by a
          // positional token could be parsed differently by git, so never auto-allow it.
          const next = rest[index + 1];
          if (next !== undefined && !next.startsWith("-")) return false;
          continue;
        }
        const required = valueFlags.get(name);
        if (required) {
          if (hasValue) {
            if (!required(arg.slice(eq + 1))) return false;
            continue;
          }
          const value = rest[index + 1];
          if (value === undefined || value.startsWith("-") || !required(value)) return false;
          index++;
          continue;
        }
        if (flags.has(arg)) continue;
        return false;
      }
      const required = valueFlags.get(arg);
      if (required) {
        const value = rest[index + 1];
        if (value === undefined || value.startsWith("-") || !required(value)) return false;
        selection?.flags.add(arg);
        index++;
        continue;
      }
      const optional = optionalFlags.get(arg);
      if (optional) {
        const next = rest[index + 1];
        if (next !== undefined && !next.startsWith("-")) return false;
        selection?.flags.add(arg);
        continue;
      }
      if (flags.has(arg)) {
        selection?.flags.add(arg);
        continue;
      }
      return false;
    }
    if (!allowPositionals || !(prePositional ?? positional)(arg)) return false;
    selection?.positionals.push(arg);
  }
  return true;
}

const GIT_DIFF_METADATA_FLAGS = new Set([
  "--name-only",
  "--name-status",
  "--numstat",
  "--shortstat",
  "--summary",
  "--raw",
  "--quiet",
  "-q",
  "--stat",
]);

const GIT_DIFF_CONTENT_FLAGS = new Set([
  "--patch",
  "-p",
  "-u",
  "--binary",
  "--word-diff",
  "-w",
  "--ignore-space-change",
  "--ignore-all-space",
  "--ignore-blank-lines",
]);

const GIT_SHOW_METADATA_FLAGS = new Set([
  ...GIT_DIFF_METADATA_FLAGS,
  "--no-patch",
  "-s",
]);

const GIT_PATCH_FORCING_FLAGS = new Set([
  ...GIT_DIFF_CONTENT_FLAGS,
  "--unified",
  "-U",
  "--function-context",
  "-W",
  "--full-index",
  "--no-renames",
  "--check",
]);

function hasFlag(selection: GitSelection, names: Set<string>): boolean {
  for (const flag of selection.flags) if (names.has(flag)) return true;
  return false;
}

function hasPatchForcingFlag(selection: GitSelection): boolean {
  return Array.from(selection.flags).some(
    (flag) =>
      GIT_PATCH_FORCING_FLAGS.has(flag) ||
      flag.startsWith("--word-diff") ||
      flag.startsWith("--unified") ||
      /^-U\d+$/.test(flag),
  );
}

function isSafeGitDiffSelection(selection: GitSelection): boolean {
  // K33: path selections (including directories with a file-like extension) cannot be proven to
  // exclude secrets without inspecting the Git object type, so only metadata-only diffs without
  // path selections are auto-allowed.
  if (selection.afterDash.length > 0 || selection.positionals.length > 0) return false;
  if (hasPatchForcingFlag(selection)) return false;
  return hasFlag(selection, GIT_DIFF_METADATA_FLAGS);
}

function isSafeGitLogSelection(selection: GitSelection): boolean {
  // Log without patch options only prints commit metadata/messages; any patch-producing option
  // requires explicit approval regardless of added metadata flags.
  if (hasPatchForcingFlag(selection)) return false;
  return true;
}

function isSafeGitShowSelection(selection: GitSelection): boolean {
  // K27/K33/K42: `git show` accepts arbitrary object IDs; even a plain positional can name a
  // blob whose content a metadata flag does not suppress. Auto-allow only pathless/objectless
  // metadata output (implicit HEAD), never explicit revisions, paths or content flags.
  if (selection.afterDash.length > 0 || selection.positionals.length > 0) return false;
  if (hasPatchForcingFlag(selection)) return false;
  return hasFlag(selection, GIT_SHOW_METADATA_FLAGS);
}

function isSafeGit(args: string[]): boolean {
  const subcommand = args[0];
  if (!subcommand) return false;
  const rest = args.slice(1);
  const noValues = new Map<string, (value: string) => boolean>();
  const noOptionals = new Map<string, (value: string) => boolean>();

  if (subcommand === "status") {
    return parseGitArgs(rest, GIT_STATUS_FLAGS, noValues, noOptionals, () => false, false);
  }
  if (subcommand === "diff") {
    const selection = newGitSelection();
    if (
      !parseGitArgs(
        rest,
        GIT_DIFF_FLAGS,
        GIT_DIFF_VALUE_FLAGS,
        GIT_DIFF_OPTIONAL_FLAGS,
        isSafeGitPathSpec,
        true,
        false,
        selection,
        isSafeGitRevision,
      )
    ) {
      return false;
    }
    return isSafeGitDiffSelection(selection);
  }
  if (subcommand === "log") {
    const selection = newGitSelection();
    if (
      !parseGitArgs(
        rest,
        GIT_LOG_FLAGS,
        GIT_LOG_VALUE_FLAGS,
        GIT_LOG_OPTIONAL_FLAGS,
        isSafeGitPathSpec,
        true,
        true,
        selection,
        isSafeGitRevision,
      )
    ) {
      return false;
    }
    return isSafeGitLogSelection(selection);
  }
  if (subcommand === "show") {
    const selection = newGitSelection();
    if (
      !parseGitArgs(
        rest,
        GIT_SHOW_FLAGS,
        GIT_LOG_VALUE_FLAGS,
        GIT_LOG_OPTIONAL_FLAGS,
        isSafeGitPathSpec,
        true,
        true,
        selection,
        isSafeGitPositional,
      )
    ) {
      return false;
    }
    return isSafeGitShowSelection(selection);
  }
  if (subcommand === "rev-parse") {
    return parseGitArgs(rest, GIT_REV_PARSE_FLAGS, noValues, noOptionals, isSafeGitPositional, true);
  }
  if (subcommand === "ls-files") {
    return parseGitArgs(rest, GIT_LS_FILES_FLAGS, noValues, noOptionals, isSafeGitPathSpec, true);
  }
  if (subcommand === "describe") {
    return parseGitArgs(rest, GIT_DESCRIBE_FLAGS, noValues, noOptionals, isSafeGitPositional, true);
  }

  if (subcommand === "branch") {
    // Any positional argument would create a branch; only whitelisted read-only flags are allowed.
    return rest.every((arg) => GIT_BRANCH_FLAGS.has(arg));
  }

  if (subcommand === "remote") {
    if (rest.length === 0) return true;
    if (rest.every((arg) => arg === "-v" || arg === "--verbose")) return true;
    if ((rest[0] === "get-url" || rest[0] === "show") && rest.length === 2) {
      return /^[A-Za-z0-9._/-]+$/.test(rest[1]) && !rest[1].includes("..");
    }
    return false;
  }

  if (subcommand === "tag") {
    if (rest.length === 0) return true;
    if (rest[0] === "-l" || rest[0] === "--list") {
      return rest.slice(1).every((arg) => /^[A-Za-z0-9._/-]+$/.test(arg) && !arg.startsWith("-"));
    }
    return false;
  }

  return false;
}

const GH_API_VALUE_FLAGS = new Set(["-q", "--jq", "-t", "--template"]);

function isSafeGhApi(args: string[]): boolean {
  if (args.length === 0) return false;
  let endpoint: string | null = null;
  for (let index = 0; index < args.length; index++) {
    const arg = args[index];
    const lower = arg.toLowerCase();

    if (arg === "-X" || arg === "--method") {
      if (String(args[index + 1] ?? "").toUpperCase() !== "GET") return false;
      index++;
      continue;
    }
    if (lower.startsWith("--method=")) {
      if (lower.slice("--method=".length) !== "get") return false;
      continue;
    }
    if (/^-X./.test(arg)) {
      if (arg.slice(2).toUpperCase() !== "GET") return false;
      continue;
    }
    if (GH_API_VALUE_FLAGS.has(arg)) {
      const value = args[index + 1];
      if (value === undefined || value.startsWith("-")) return false;
      index++;
      continue;
    }
    if (arg.startsWith("--jq=") || arg.startsWith("--template=") || arg.startsWith("-q=") || arg.startsWith("-t=")) {
      continue;
    }
    if (arg === "--paginate" || arg === "--slurp" || arg === "--silent") continue;
    if (arg.startsWith("-")) return false;
    // Exactly one endpoint; GraphQL can execute mutations and is never allowed.
    if (endpoint !== null) return false;
    if (lower === "graphql" || lower.startsWith("graphql?") || lower.startsWith("graphql/")) return false;
    if (!/^[A-Za-z0-9._/-]+(\?[A-Za-z0-9._=&%-]*)?$/.test(arg) || arg.includes("..")) return false;
    endpoint = arg;
  }
  return endpoint !== null;
}

function isSafeGh(args: string[]): boolean {
  const first = args[0];
  if (!first) return false;
  if ((first === "--version" || first === "version") && args.length === 1) return true;
  if (first === "api") return isSafeGhApi(args.slice(1));
  if (first === "search") {
    const type = args[1];
    if (!type || !GH_SEARCH_TYPES.has(type)) return false;
    return isSafeGhReadArgs(args.slice(2));
  }
  // Authentication state can reveal tokens or account details; never allow it automatically.
  if (first === "auth") return false;
  if (first === "status") return args.length === 1;
  const second = args[1];
  if (!second) return false;
  if (!GH_READ_COMMANDS.has(`${first} ${second}`)) return false;
  return isSafeGhReadArgs(args.slice(2));
}

function isSafeDate(args: string[]): boolean {
  return args.every((arg) => DATE_FLAGS.has(arg) || arg.startsWith("+") || arg.startsWith("--iso-8601="));
}

function isSafeReadOnly(tokens: string[], allowGh: boolean): boolean {
  const [command, ...args] = tokens;
  if (SIMPLE_READONLY_COMMANDS.has(command)) return true;
  if (command === "date") return isSafeDate(args);
  if (command === "git") return isSafeGit(args);
  if (command === "gh") return allowGh && isSafeGh(args);
  return false;
}

const ALLOWED_NPM_SCRIPTS = new Set(["test", "check", "lint", "typecheck", "check:whitespace"]);
// W33: only reporters that are built into the installed Vitest version (see its ReportersMap).
export const ALLOWED_VITEST_REPORTERS = new Set([
  "default",
  "agent",
  "minimal",
  "verbose",
  "dot",
  "json",
  "junit",
  "tap",
  "tap-flat",
  "tree",
  "github-actions",
]);
const ALLOWED_OXLINT_FORMATS = new Set(["default", "json", "unix", "stylish"]);

function isSafeTestPath(arg: string): boolean {
  if (!arg || arg.startsWith("-")) return false;
  if (arg.startsWith("/") || arg.startsWith("~") || arg.includes("..")) return false;
  return /^[A-Za-z0-9._/-]+$/.test(arg);
}

function isTestCommand(tokens: string[]): boolean {
  const [command, subcommand, script, ...rest] = tokens;
  if (command === "npm") {
    // Only exact known scripts and no extra arguments (which could forward `-- -u`).
    if (subcommand === "test") return script === undefined && rest.length === 0;
    if (subcommand === "run" && script) {
      return ALLOWED_NPM_SCRIPTS.has(script) && rest.length === 0;
    }
    return false;
  }
  if (command === "npx") {
    if (subcommand === "tsc" && script === "--noEmit" && rest.length === 0) return true;
    if (subcommand === "vitest" && script === "run") {
      // Test paths are fine; snapshot updates, watch mode, config overrides and custom reporters are not.
      return rest.every((arg) => {
        if (!arg.startsWith("-")) return isSafeTestPath(arg);
        if (arg === "--silent" || arg === "--no-color" || arg === "--passWithNoTests") return true;
        if (arg.startsWith("--reporter=")) return ALLOWED_VITEST_REPORTERS.has(arg.slice("--reporter=".length));
        return false;
      });
    }
    if (subcommand === "oxlint") {
      const args = script === undefined ? [] : [script, ...rest];
      return args.every((arg) => {
        if (!arg.startsWith("-")) return true;
        if (arg === "--quiet" || arg === "--deny-warnings") return true;
        if (arg.startsWith("--max-warnings=")) return /^\d+$/.test(arg.slice("--max-warnings=".length));
        if (arg.startsWith("--format=")) return ALLOWED_OXLINT_FORMATS.has(arg.slice("--format=".length));
        return false;
      });
    }
  }
  return false;
}

/**
 * Decides the effective shell permission for the restricted presets.
 *
 * - `readonly`: safe read-only commands are allowed, everything else is denied.
 * - `review`: safe read-only commands and project test commands are allowed without asking; every other
 *   command (including mutating but harmless-looking ones such as `mv`, `cp` or `git restore`) has to be
 *   approved explicitly. Shell chains, redirections and substitutions never match the allowlist.
 */
export function shellPolicyEffect(command: string, preset: ShellPolicyPreset): Effect {
  const tokens = tokenize(String(command ?? ""));
  if (!tokens) return preset === "review" ? "ask" : "deny";
  if (isSafeReadOnly(tokens, preset === "review")) return "allow";
  if (preset === "review" && isTestCommand(tokens)) return "allow";
  return preset === "review" ? "ask" : "deny";
}

export function shellPolicyLabel(): string {
  return "Geprüfte Lese-Befehle (git status/diff/log …, gh lesend) und Tests laufen ohne Nachfrage; alles andere fragt nach.";
}
