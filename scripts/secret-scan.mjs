import { readFile } from "node:fs/promises";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const tracked = spawnSync("git", ["ls-files", "-z"], { cwd: ROOT, encoding: "utf8" });
if (tracked.status !== 0) {
  throw new Error(tracked.stderr);
}

const tokenPrefixes = ["gh" + "p_", "github" + "_pat_", "sk" + "-proj-"];
const privateKeyMarker = "BEGIN " + "PRIVATE KEY";
const findings = [];
for (const relative of tracked.stdout.split("\0").filter(Boolean)) {
  const content = await readFile(path.join(ROOT, relative), "utf8").catch((error) => {
    if (error.code === "ERR_ENCODING_INVALID_ENCODED_DATA") {
      return "";
    }
    throw error;
  });
  if (tokenPrefixes.some((prefix) => content.includes(prefix)) || content.includes(privateKeyMarker)) {
    findings.push(relative);
  }
}

if (findings.length > 0) {
  throw new Error(`Possible credential material in tracked files:\n${findings.join("\n")}`);
}
console.log(`Secret pattern scan passed (${tracked.stdout.split("\0").filter(Boolean).length} tracked files).`);
