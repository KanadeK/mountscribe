import {
  mkdir,
  readFile,
  readdir,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import path from "node:path";

import { compileProject } from "../core/compile.mjs";
import {
  FileSystemError,
  GeometryError,
  ProjectError,
} from "../core/errors.mjs";
import { startStudio } from "./studio.mjs";

export const VERSION = "0.1.0";

const MAX_PROJECT_BYTES = 1024 * 1024;
const HELP = `MountScribe ${VERSION}

Usage:
  mountscribe validate <project>
  mountscribe compile <project> --out <directory> [--paper a4|letter] [--force]
  mountscribe studio [--port <number>]
  mountscribe --version
  mountscribe --help

Exit codes:
  0  success
  2  invalid arguments or project data
  3  expected file-system failure
`;

function argumentError(message) {
  return new ProjectError("INVALID_ARGUMENT", message);
}

function fileError(message, cause) {
  return new FileSystemError("FILE_SYSTEM_ERROR", message, { cause });
}

async function readProject(projectPath, cwd) {
  const resolved = path.resolve(cwd, projectPath);
  let metadata;
  let source;
  try {
    metadata = await stat(resolved);
    if (!metadata.isFile()) {
      throw fileError(`Could not read project file: ${resolved} is not a file.`);
    }
    if (metadata.size > MAX_PROJECT_BYTES) {
      throw argumentError(`Project file exceeds the ${MAX_PROJECT_BYTES} byte limit.`);
    }
    source = await readFile(resolved, "utf8");
  } catch (error) {
    if (error instanceof FileSystemError || error instanceof ProjectError) {
      throw error;
    }
    throw fileError(`Could not read project file: ${resolved}.`, error);
  }

  try {
    return JSON.parse(source);
  } catch (error) {
    throw argumentError(`Project file must contain valid JSON: ${error.message}`);
  }
}

function parseCompileArguments(args) {
  if (args.length === 0 || args[0].startsWith("--")) {
    throw argumentError("compile requires a project path");
  }
  const options = {
    projectPath: args[0],
    outputPath: null,
    paper: undefined,
    force: false,
  };
  for (let index = 1; index < args.length; index += 1) {
    const current = args[index];
    if (current === "--force") {
      options.force = true;
      continue;
    }
    if (current === "--out" || current === "--paper") {
      const value = args[index + 1];
      if (value === undefined || value.startsWith("--")) {
        throw argumentError(`${current} requires a value`);
      }
      if (current === "--out") {
        options.outputPath = value;
      } else {
        options.paper = value;
      }
      index += 1;
      continue;
    }
    throw argumentError(`unknown compile option: ${current}`);
  }
  if (options.outputPath === null) {
    throw argumentError("compile requires --out <directory>");
  }
  if (options.paper !== undefined && options.paper !== "a4" && options.paper !== "letter") {
    throw argumentError('--paper must be "a4" or "letter"');
  }
  return options;
}

function parseStudioArguments(args) {
  if (args.length === 0) {
    return { port: 4173 };
  }
  if (args.length !== 2 || args[0] !== "--port") {
    throw argumentError("studio accepts only --port <number>");
  }
  const port = Number(args[1]);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw argumentError("studio port must be an integer from 0 to 65535");
  }
  return { port };
}

async function prepareOutputDirectory(outputPath, force) {
  try {
    const metadata = await stat(outputPath);
    if (!metadata.isDirectory()) {
      throw fileError(`Output path is not a directory: ${outputPath}`);
    }
    const entries = await readdir(outputPath);
    if (entries.length > 0 && !force) {
      throw fileError(`Output directory is non-empty; pass --force to overwrite MountScribe assets: ${outputPath}`);
    }
  } catch (error) {
    if (error instanceof FileSystemError) {
      throw error;
    }
    if (error.code !== "ENOENT") {
      throw fileError(`Could not inspect output directory: ${outputPath}`, error);
    }
  }

  try {
    await mkdir(outputPath, { recursive: true });
    if (force) {
      await rm(path.join(outputPath, "pages"), { recursive: true, force: true });
    }
  } catch (error) {
    throw fileError(`Could not prepare output directory: ${outputPath}`, error);
  }
}

function printingInstructions(report) {
  const pageCheck =
    report.pageCount > 0
      ? "50 mm calibration bar on every page"
      : "100 mm calibration bar";
  return `# Printing and physical verification

Project: ${report.projectName}
Orientation: ${report.orientation}

1. Open the SVG in a viewer that preserves physical units.
2. Print at **100% / Actual size**. Disable Fit, Shrink, Scale to page, and borderless expansion.
3. Measure the ${pageCheck} with a physical ruler. Stop if it is not exact.
4. Measure at least two critical hole-to-hole distances on the object and compare them with \`report.json\`.
5. Confirm the template orientation on the object before transferring marks to the wall.

MountScribe only transforms planar geometry. It does not inspect wall material, anchors, concealed wiring or pipes, loads, drill depth, or permission to drill.
`;
}

async function writeCompilation(compiled, outputPath, force) {
  await prepareOutputDirectory(outputPath, force);
  const files = ["PRINTING.md", "report.json", "template.svg"];
  try {
    await writeFile(
      path.join(outputPath, "PRINTING.md"),
      printingInstructions(compiled.report),
      "utf8",
    );
    await writeFile(
      path.join(outputPath, "report.json"),
      `${JSON.stringify(compiled.report, null, 2)}\n`,
      "utf8",
    );
    await writeFile(path.join(outputPath, "template.svg"), compiled.templateSvg, "utf8");
    if (compiled.pages.length > 0) {
      const pagesDirectory = path.join(outputPath, "pages");
      await mkdir(pagesDirectory);
      for (const page of compiled.pages) {
        await writeFile(path.join(pagesDirectory, page.filename), page.svg, "utf8");
        files.push(`pages/${page.filename}`);
      }
    }
  } catch (error) {
    throw fileError(`Could not write compilation to: ${outputPath}`, error);
  }
  return files;
}

async function validateCommand(args, context) {
  if (args.length !== 1 || args[0].startsWith("--")) {
    throw argumentError("validate requires exactly one project path");
  }
  const input = await readProject(args[0], context.cwd);
  const compiled = compileProject(input);
  context.stdout.write(`${JSON.stringify(compiled.report, null, 2)}\n`);
}

async function compileCommand(args, context) {
  const options = parseCompileArguments(args);
  const input = await readProject(options.projectPath, context.cwd);
  const compiled = compileProject(input, { paper: options.paper });
  const outputPath = path.resolve(context.cwd, options.outputPath);
  const files = await writeCompilation(compiled, outputPath, options.force);
  context.stdout.write(
    `${JSON.stringify({ ok: true, outputDir: outputPath, files }, null, 2)}\n`,
  );
}

async function studioCommand(args, context) {
  const options = parseStudioArguments(args);
  const studio = await startStudio(options);
  context.stdout.write(`MountScribe Studio: ${studio.url}\nPress Ctrl+C to stop.\n`);
}

export async function runCli(args, context = {}) {
  const runtime = {
    cwd: context.cwd ?? process.cwd(),
    stdout: context.stdout ?? process.stdout,
    stderr: context.stderr ?? process.stderr,
  };
  try {
    if (args.length === 0 || (args.length === 1 && args[0] === "--help")) {
      runtime.stdout.write(HELP);
      return 0;
    }
    if (args.length === 1 && args[0] === "--version") {
      runtime.stdout.write(`mountscribe ${VERSION}\n`);
      return 0;
    }
    const [command, ...rest] = args;
    if (command === "validate") {
      await validateCommand(rest, runtime);
      return 0;
    }
    if (command === "compile") {
      await compileCommand(rest, runtime);
      return 0;
    }
    if (command === "studio") {
      await studioCommand(rest, runtime);
      return 0;
    }
    throw argumentError(`unknown command: ${command}`);
  } catch (error) {
    if (error instanceof FileSystemError) {
      runtime.stderr.write(`mountscribe: ${error.message}\n`);
      return 3;
    }
    if (error instanceof ProjectError || error instanceof GeometryError) {
      runtime.stderr.write(`mountscribe: ${error.message}\n`);
      return 2;
    }
    throw error;
  }
}
