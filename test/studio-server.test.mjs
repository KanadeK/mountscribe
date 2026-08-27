import assert from "node:assert/strict";
import test from "node:test";

import { startStudio } from "../src/cli/studio.mjs";

test("studio serves the browser app, shared core, and demo from one local origin", async (context) => {
  const studio = await startStudio({ port: 0 });
  context.after(() => studio.close());

  const [page, app, core, demo] = await Promise.all([
    fetch(studio.url),
    fetch(new URL("app.mjs", studio.url)),
    fetch(new URL("core/compile.mjs", studio.url)),
    fetch(new URL("examples/router.mountscribe.json", studio.url)),
  ]);

  assert.equal(page.status, 200);
  assert.match(page.headers.get("content-type"), /^text\/html/);
  assert.match(page.headers.get("content-security-policy"), /connect-src 'none'/);
  assert.match(await page.text(), /MountScribe Studio/);
  assert.equal(app.status, 200);
  assert.match(await app.text(), /compileProject/);
  assert.equal(core.status, 200);
  assert.match(await core.text(), /export function compileProject/);
  assert.equal(demo.status, 200);
  assert.equal((await demo.json()).format_version, 1);
});
test("studio refuses non-GET methods and paths outside published roots", async (context) => {
  const studio = await startStudio({ port: 0 });
  context.after(() => studio.close());

  const [method, missing, encodedTraversal] = await Promise.all([
    fetch(studio.url, { method: "POST" }),
    fetch(new URL("missing.txt", studio.url)),
    fetch(`${studio.url}core/%2e%2e/cli/main.mjs`),
  ]);

  assert.equal(method.status, 405);
  assert.equal(missing.status, 404);
  assert.equal(encodedTraversal.status, 404);
});
