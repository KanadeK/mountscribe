import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const BIN = fileURLToPath(new URL("../bin/mountscribe.mjs", import.meta.url));

function validProject() {
  return {
    format_version: 1,
    name: "Asymmetric router",
    capture: { width_px: 200, height_px: 100, view: "mounting_face" },
    reference: {
      width: 200,
      height: 100,
      unit: "mm",
      corners_px: [
        [0, 0],
        [200, 0],
        [200, 100],
        [0, 100],
      ],
    },
    holes: [
      { id: "left", center_px: [20, 30], diameter: 4, unit: "mm" },
      { id: "right", center_px: [150, 40], diameter: 4, unit: "mm" },
      { id: "lower", center_px: [110, 80], diameter: 5, unit: "mm" },
    ],
    template: { padding_mm: 15, mirror_for_wall: true },
  };
}

function run(args, cwd) {
  return spawnSync(process.execPath, [BIN, ...args], {
    cwd,
    encoding: "utf8",
    shell: false,
  });
}

async function withWorkspace(callback) {
  const directory = await mkdtemp(path.join(tmpdir(), "mountscribe-cli-"));
  try {
    await callback(directory);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

test("--version and --help expose the installed public contract", () => {
  const version = run(["--version"], process.cwd());
  const help = run(["--help"], process.cwd());

  assert.equal(version.status, 0);
  assert.equal(version.stdout, "mountscribe 0.1.0\n");
  assert.equal(help.status, 0);
  assert.match(help.stdout, /mountscribe validate <project>/);
  assert.match(help.stdout, /mountscribe compile <project> --out <directory>/);
  assert.match(help.stdout, /mountscribe studio \[--port <number>\]/);
});

test("validate prints a machine-readable mapped report", async () => {
  await withWorkspace(async (directory) => {
    const projectPath = path.join(directory, "router.json");
    await writeFile(projectPath, JSON.stringify(validProject()), "utf8");

    const result = run(["validate", projectPath], directory);

    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.equal(report.orientation, "wall_view_mirrored");
    assert.deepEqual(
      report.holes.map((hole) => hole.wallMm),
      [
        [150, 30],
        [20, 40],
        [60, 80],
      ],
    );
  });
});

test("compile writes real SVG, report, instructions, and page assets", async () => {
  await withWorkspace(async (directory) => {
    const projectPath = path.join(directory, "router.json");
    const outputPath = path.join(directory, "output");
    await writeFile(projectPath, JSON.stringify(validProject()), "utf8");

    const result = run(
      ["compile", projectPath, "--out", outputPath, "--paper", "a4"],
      directory,
    );

    assert.equal(result.status, 0, result.stderr);
    const summary = JSON.parse(result.stdout);
    assert.deepEqual(summary.files, [
      "PRINTING.md",
      "report.json",
      "template.svg",
      "pages/page-01.svg",
    ]);
    assert.match(await readFile(path.join(outputPath, "template.svg"), "utf8"), /100 mm print check/);
    assert.equal(
      JSON.parse(await readFile(path.join(outputPath, "report.json"), "utf8")).pageCount,
      1,
    );
    assert.match(
      await readFile(path.join(outputPath, "PRINTING.md"), "utf8"),
      /measure.*calibration bar/i,
    );
    assert.match(
      await readFile(path.join(outputPath, "pages", "page-01.svg"), "utf8"),
      /50 mm print check/,
    );
  });
});

test("invalid project data exits 2 and creates no output directory", async () => {
  await withWorkspace(async (directory) => {
    const projectPath = path.join(directory, "broken.json");
    const outputPath = path.join(directory, "must-not-exist");
    await writeFile(
      projectPath,
      JSON.stringify({ ...validProject(), unexpected: true }),
      "utf8",
    );

    const result = run(["compile", projectPath, "--out", outputPath], directory);

    assert.equal(result.status, 2);
    assert.match(result.stderr, /unknown field "unexpected"/);
    const missing = await readFile(outputPath, "utf8").catch((error) => error.code);
    assert.equal(missing, "ENOENT");
  });
});

test("malformed JSON is an input error and a missing file is an I/O error", async () => {
  await withWorkspace(async (directory) => {
    const malformedPath = path.join(directory, "malformed.json");
    await writeFile(malformedPath, "{ nope", "utf8");

    const malformed = run(["validate", malformedPath], directory);
    const missing = run(["validate", path.join(directory, "missing.json")], directory);

    assert.equal(malformed.status, 2);
    assert.match(malformed.stderr, /valid JSON/);
    assert.equal(missing.status, 3);
    assert.match(missing.stderr, /could not read/i);
  });
});

test("non-empty output requires --force and preserves unrelated files", async () => {
  await withWorkspace(async (directory) => {
    const projectPath = path.join(directory, "router.json");
    const outputPath = path.join(directory, "output");
    await writeFile(projectPath, JSON.stringify(validProject()), "utf8");
    await mkdir(outputPath);
    await writeFile(path.join(outputPath, "keep-me.txt"), "owned by user", "utf8");
    await writeFile(path.join(outputPath, "template.svg"), "stale", "utf8");

    const refused = run(["compile", projectPath, "--out", outputPath], directory);
    assert.equal(refused.status, 3);
    assert.match(refused.stderr, /non-empty/);
    assert.equal(await readFile(path.join(outputPath, "template.svg"), "utf8"), "stale");

    const forced = run(
      ["compile", projectPath, "--out", outputPath, "--force"],
      directory,
    );
    assert.equal(forced.status, 0, forced.stderr);
    assert.match(await readFile(path.join(outputPath, "template.svg"), "utf8"), /<svg/);
    assert.equal(await readFile(path.join(outputPath, "keep-me.txt"), "utf8"), "owned by user");
  });
});

test("unknown commands and incomplete options exit 2", () => {
  const unknown = run(["guess"], process.cwd());
  const incomplete = run(["compile", "project.json", "--out"], process.cwd());
  const invalidPort = run(["studio", "--port", "70000"], process.cwd());

  assert.equal(unknown.status, 2);
  assert.match(unknown.stderr, /unknown command/);
  assert.equal(incomplete.status, 2);
  assert.match(incomplete.stderr, /--out requires/);
  assert.equal(invalidPort.status, 2);
  assert.match(invalidPort.stderr, /port/i);
});
