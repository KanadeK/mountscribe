# MountScribe v0.1.0 tasks

## Task 1: Establish the repository contract

- [x] Record research, rejected alternatives, assumptions, scope, threat model, commands, and success criteria.
- [x] Initialize an independent `main` repository without touching the outer worktree.
- [x] Verify the documentation baseline and commit it.

**Dependencies:** None

**Files:** `.gitignore`, `AGENTS.md`, `README.md`, `docs/*`, `tasks/*`

**Verify:** `git diff --check`; spec checklist review.

## Task 2: Prove perspective mapping

- [x] Add failing tests for exact corner mapping, a perspective-distorted asymmetric fixture, and degenerate calibration.
- [x] Implement the eight-variable linear solve and homography projection with no dependency.
- [x] Pass focused geometry tests and document numerical bounds.

**Dependencies:** Task 1

**Files:** `src/core/homography.mjs`, `src/core/errors.mjs`, `test/homography.test.mjs`

**Verify:** `node --test test/homography.test.mjs`.

## Task 3: Compile a real wall-view template

- [x] Add failing tests for strict format validation, unit normalization, asymmetric mirroring, SVG escaping, and A4/Letter tiling.
- [x] Implement normalized project parsing, mapped geometry, report metrics, full SVG, and page SVGs.
- [x] Prove core invalid input fails before rendering and deterministic output is byte-identical; CLI no-output behavior remains in Task 4.

**Dependencies:** Task 2

**Files:** `src/core/project.mjs`, `src/core/compile.mjs`, `src/core/svg.mjs`, `test/compiler.test.mjs`

**Verify:** focused unit tests plus deterministic fixture comparison.

## Task 4: Deliver the installed CLI path

- [ ] Add failing integration tests for `validate`, `compile`, `studio`, version/help, exit codes, and expected I/O failures.
- [ ] Implement CLI parsing and file-system boundary without shell execution or partial invalid outputs.
- [ ] Install the packed tarball in an isolated directory and run the console entry point against success/failure fixtures.

**Dependencies:** Task 3

**Files:** `bin/mountscribe.mjs`, `src/cli/main.mjs`, `src/cli/studio.mjs`, `test/cli.test.mjs`, `package.json`

**Verify:** `node --test test/cli.test.mjs`; clean packed install.

## Task 5: Deliver the local annotation studio

- [ ] Build an accessible, responsive photo canvas with ordered reference and hole points, undo/reset, clear errors, and demo loading.
- [ ] Export format-v1 JSON and wall-view SVG using the shared core; never upload the selected image.
- [ ] Add remote Playwright coverage for mouse/keyboard flow, downloads, responsive layout, and clean console.

**Dependencies:** Tasks 3-4

**Files:** `web/index.html`, `web/app.mjs`, `web/styles.css`, `test/browser.spec.mjs`, `playwright.config.mjs`

**Verify:** remote `npm run test:browser`; local syntax/static accessibility checks.

## Task 6: Make examples and failures useful

- [ ] Commit a synthetic perspective photo/project plus invalid fixtures and generated preview evidence.
- [ ] Document quick start, format, algorithm, privacy/safety boundary, acceptance commands, and symptom-to-fix troubleshooting.
- [ ] Provide English and Chinese first-run instructions without duplicating the reference docs.

**Dependencies:** Tasks 3-5

**Files:** `examples/*`, `docs/format.md`, `docs/troubleshooting.md`, `docs/algorithm.md`, `README.md`

**Verify:** every copy-paste command works from a clean install; every failure fixture reaches the documented exit.

## Task 7: Automate the release gate

- [ ] Add syntax/lint, unit/integration, deterministic output, audit, build, package, clean-install, and secret checks to one command.
- [ ] Add Ubuntu/Windows CI, isolated browser E2E, GitHub Pages, and tag-driven Release workflows.
- [ ] Package npm tarball, example bundle, and generated demo evidence with reproducible manifests.

**Dependencies:** Tasks 4-6

**Files:** `scripts/*`, `.github/workflows/*`, `package-lock.json`, `CHANGELOG.md`, release docs

**Verify:** `npm run check`; workflow syntax and local package inspection.

## Task 8: Review and release

- [ ] Review correctness, simplicity, architecture, security, performance, docs, dead code, and public interface; resolve all required findings.
- [ ] Verify author/committer identity, staged files, secret scan, no co-author trailers, clean worktree, and `v0.1.0` changelog.
- [ ] Publish public GitHub repo, pass main/tag/Pages/Release workflows, verify assets and live installed behavior, then send Gmail.

**Dependencies:** Tasks 1-7

**Files:** Only files required by review findings or release metadata

**Verify:** remote API/CLI evidence for repository, CI, Pages, tag, Release, assets, contributors, and Gmail send result.
