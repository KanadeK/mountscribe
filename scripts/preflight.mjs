import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(fileURLToPath(new URL("..", import.meta.url)));

function git(args) {
  const result = spawnSync("git", args, { cwd: ROOT, encoding: "utf8" });
  if (result.status !== 0) {
    throw new Error(result.stderr);
  }
  return result.stdout.trim();
}

const packageJson = JSON.parse(await readFile(path.join(ROOT, "package.json"), "utf8"));
const changelog = await readFile(path.join(ROOT, "CHANGELOG.md"), "utf8");
assert.equal(packageJson.version, "0.1.0");
assert.match(changelog, /^## \[0\.1\.0\] - 2026-08-27$/m);

if (process.argv.includes("--require-clean")) {
  assert.equal(git(["branch", "--show-current"]), "main");
  const [authorName, authorEmail, committerName, committerEmail] = git([
    "log",
    "-1",
    "--format=%an%n%ae%n%cn%n%ce",
  ]).split("\n");
  assert.equal(authorName, "KanadeK");
  assert.equal(authorEmail, "121669563+KanadeK@users.noreply.github.com");
  assert.equal(committerName, "KanadeK");
  assert.equal(committerEmail, "121669563+KanadeK@users.noreply.github.com");
  assert.doesNotMatch(git(["log", "--format=%B"]), /^Co-authored-by:/im);
  assert.equal(git(["status", "--porcelain"]), "", "release preflight requires a clean worktree");
}

console.log(`Release metadata preflight passed for v${packageJson.version}.`);
