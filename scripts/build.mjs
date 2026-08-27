import { cp, mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const DIST = path.join(ROOT, "dist");
const SITE = path.join(DIST, "site");

if (path.dirname(SITE) !== DIST) {
  throw new Error(`Refusing to build outside the expected dist directory: ${SITE}`);
}

await rm(SITE, { recursive: true, force: true });
await mkdir(SITE, { recursive: true });
await cp(path.join(ROOT, "web"), SITE, { recursive: true });
await cp(path.join(ROOT, "src", "core"), path.join(SITE, "core"), { recursive: true });
await cp(path.join(ROOT, "examples"), path.join(SITE, "examples"), { recursive: true });
await writeFile(path.join(SITE, ".nojekyll"), "", "utf8");

console.log(`Static Studio built at ${SITE}`);
