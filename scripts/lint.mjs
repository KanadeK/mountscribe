import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const SOURCE_DIRECTORIES = ["bin", "e2e", "scripts", "src", "test", "web"];

async function filesBelow(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...await filesBelow(target));
    } else {
      files.push(target);
    }
  }
  return files;
}

const files = [path.join(ROOT, "playwright.config.mjs")];
for (const directory of SOURCE_DIRECTORIES) {
  files.push(...await filesBelow(path.join(ROOT, directory)));
}

for (const filename of files.filter((entry) => entry.endsWith(".mjs")).sort()) {
  const result = spawnSync(process.execPath, ["--check", filename], { encoding: "utf8" });
  if (result.status !== 0) {
    process.stderr.write(result.stderr);
    process.exit(result.status ?? 1);
  }
}

for (const filename of [
  "package.json",
  "package-lock.json",
  "examples/router.mountscribe.json",
  "examples/invalid-crossed-corners.mountscribe.json",
]) {
  JSON.parse(await readFile(path.join(ROOT, filename), "utf8"));
}

console.log(`Syntax and JSON check passed (${files.filter((entry) => entry.endsWith(".mjs")).length} modules).`);
