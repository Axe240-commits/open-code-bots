#!/usr/bin/env node
// H32/H35: whitespace check for every staged repository file (including dotfiles and
// extensionless hooks) without printing any source lines. It reads only the staged blobs.
import { execFileSync } from "node:child_process";

function stagedFiles() {
  const output = execFileSync("git", ["diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z"], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  return output.split("\0").filter(Boolean);
}

function stagedContent(file) {
  return execFileSync("git", ["show", `:${file}`], { maxBuffer: 64 * 1024 * 1024 });
}

const problems = [];
let checked = 0;
let binary = 0;
for (const file of stagedFiles()) {
  let buffer;
  try {
    buffer = stagedContent(file);
  } catch (error) {
    problems.push(`${file}: gestagter Blob konnte nicht gelesen werden (${String(error?.message ?? error).split("\n")[0]})`);
    continue;
  }
  if (buffer.includes(0)) {
    binary += 1;
    continue;
  }
  checked += 1;
  const text = buffer.toString("utf8");
  const lines = text.split("\n");
  let blankAtEof = false;
  if (lines.length > 1 && lines[lines.length - 1] === "" && lines[lines.length - 2] === "") {
    blankAtEof = true;
  }
  lines.forEach((line, index) => {
    const normalized = line.endsWith("\r") ? line.slice(0, -1) : line;
    if (/[ \t]+$/.test(normalized)) problems.push(`${file}:${index + 1}: trailing whitespace`);
    if (line.endsWith("\r")) problems.push(`${file}:${index + 1}: CRLF line ending`);
  });
  if (blankAtEof) problems.push(`${file}:${lines.length - 1}: new blank line at EOF`);
}

if (problems.length > 0) {
  for (const problem of problems) console.error(problem);
  console.error(`\n${problems.length} whitespace/read problem(s) in ${checked} staged text file(s).`);
  process.exit(1);
}
console.log(
  `Staged whitespace check passed for ${checked} text file(s) (${binary} binary file(s) skipped), including hidden and extensionless files.`,
);
