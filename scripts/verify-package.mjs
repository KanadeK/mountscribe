import assert from "node:assert/strict";
import { access, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const CACHE = path.join(ROOT, ".npm-cache");
const NPM_CLI = process.env.npm_execpath;

if (NPM_CLI === undefined) {
  throw new Error("Run package verification through npm: npm run verify:package");
}

function npm(args, cwd, expectedStatus = 0) {
  const result = spawnSync(process.execPath, [NPM_CLI, ...args], {
    cwd,
    encoding: "utf8",
    env: { ...process.env, npm_config_yes: "false" },
  });
  if (result.status !== expectedStatus) {
    throw new Error(
      `npm ${args.join(" ")} exited ${result.status}; expected ${expectedStatus}\n${result.stdout}${result.stderr}`,
    );
  }
  return result;
}

const pack = npm(["pack", "--json", "--cache", CACHE], ROOT);
const [metadata] = JSON.parse(pack.stdout);
const tarball = path.join(ROOT, metadata.filename);
const expectedTarball = path.join(ROOT, "mountscribe-0.1.0.tgz");
assert.equal(tarball, expectedTarball);
for (const required of [
  "bin/mountscribe.mjs",
  "examples/router.mountscribe.json",
  "src/core/compile.mjs",
  "web/index.html",
]) {
  assert.ok(metadata.files.some((file) => file.path === required), `package is missing ${required}`);
}

const workspace = await mkdtemp(path.join(tmpdir(), "mountscribe-package-"));
try {
  npm([
    "install",
    "--ignore-scripts",
    "--offline",
    "--no-audit",
    "--no-fund",
    "--cache",
    CACHE,
    "--prefix",
    workspace,
    tarball,
  ], ROOT);
  const version = npm(["exec", "--offline", "--prefix", workspace, "--", "mountscribe", "--version"], workspace);
  assert.equal(version.stdout, "mountscribe 0.1.0\n");

  const output = path.join(workspace, "compiled");
  npm([
    "exec",
    "--offline",
    "--prefix",
    workspace,
    "--",
    "mountscribe",
    "compile",
    path.join(ROOT, "examples", "router.mountscribe.json"),
    "--out",
    output,
    "--paper",
    "a4",
  ], workspace);
  await access(path.join(output, "template.svg"));
  await access(path.join(output, "pages", "page-01.svg"));
  assert.equal(
    JSON.parse(await readFile(path.join(output, "report.json"), "utf8")).orientation,
    "wall_view_mirrored",
  );

  const invalidOutput = path.join(workspace, "invalid-output");
  npm([
    "exec",
    "--offline",
    "--prefix",
    workspace,
    "--",
    "mountscribe",
    "compile",
    path.join(ROOT, "examples", "invalid-crossed-corners.mountscribe.json"),
    "--out",
    invalidOutput,
  ], workspace, 2);
  await assert.rejects(access(invalidOutput), { code: "ENOENT" });
} finally {
  await rm(workspace, { recursive: true, force: true });
  if (path.dirname(tarball) !== ROOT || path.basename(tarball) !== "mountscribe-0.1.0.tgz") {
    throw new Error(`Refusing to remove unexpected package path: ${tarball}`);
  }
  await rm(tarball, { force: true });
}

console.log(`Packed install verification passed (${metadata.files.length} files, ${metadata.size} bytes).`);
