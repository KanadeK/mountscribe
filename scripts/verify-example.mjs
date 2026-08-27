import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { compileProject } from "../src/core/compile.mjs";
import { ProjectError } from "../src/core/errors.mjs";

const ROOT = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const EXAMPLES = path.join(ROOT, "examples");
const project = JSON.parse(await readFile(path.join(EXAMPLES, "router.mountscribe.json"), "utf8"));
const compiled = compileProject(project, { paper: "a4" });
const repeated = compileProject(project, { paper: "a4" });

assert.equal(compiled.templateSvg, repeated.templateSvg, "template compilation must be deterministic");
assert.deepEqual(compiled.report, repeated.report, "report compilation must be deterministic");
assert.equal(
  await readFile(path.join(EXAMPLES, "generated", "template.svg"), "utf8"),
  compiled.templateSvg,
  "committed template is stale; regenerate it with the documented compile command",
);
assert.equal(
  await readFile(path.join(EXAMPLES, "generated", "report.json"), "utf8"),
  `${JSON.stringify(compiled.report, null, 2)}\n`,
  "committed report is stale",
);

const pageFiles = (await readdir(path.join(EXAMPLES, "generated", "pages"))).sort();
assert.deepEqual(pageFiles, compiled.pages.map((page) => page.filename));
for (const page of compiled.pages) {
  assert.equal(await readFile(path.join(EXAMPLES, "generated", "pages", page.filename), "utf8"), page.svg);
}

const invalid = JSON.parse(
  await readFile(path.join(EXAMPLES, "invalid-crossed-corners.mountscribe.json"), "utf8"),
);
assert.throws(() => compileProject(invalid), ProjectError);

console.log(`Example verification passed (${compiled.report.holes.length} holes, ${compiled.pages.length} A4 pages).`);
