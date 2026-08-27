# Spec: MountScribe v0.1.0

## Objective

MountScribe turns manual points from a photo of a flat mounting face into a reproducible, mirrored, physically scaled drilling template. It serves DIYers, installers, repair technicians, and makers who have an object but no trustworthy paper template.

The product succeeds when a user can annotate a photo locally, export a project, reproduce the result from the CLI, print a template at 100%, verify its calibration bar with a ruler, and see a clear failure instead of plausible output when the project is invalid.

This is a measurement aid, not structural, electrical, or drilling advice. Users must verify critical distances on the object and the printed calibration bar before marking or drilling.

## Assumptions

1. The reference rectangle and mounting points lie on one physical plane.
2. The four reference corners are supplied in top-left, top-right, bottom-right, bottom-left order.
3. A photo of the mounting face is a rear view; a wall-marking template therefore mirrors the X axis by default.
4. The user delegated product-direction and implementation decisions for this run, so the written spec and plan may proceed without a separate approval pause.
5. Node.js 20+ is an acceptable runtime; the installed development runtime is Node.js 24.

## Public Contract

### Commands

```text
npm install
npm test
npm run lint
npm run build
npm run check

npx mountscribe validate examples/router.mountscribe.json
npx mountscribe compile examples/router.mountscribe.json --out dist/router --paper a4
npx mountscribe studio --port 4173
```

CLI exit codes:

- `0`: command completed successfully.
- `2`: arguments or project data are invalid.
- `3`: an expected file-system operation failed.
- Unexpected programming errors are not swallowed; they retain their stack and non-zero process exit.

### Project format (`format_version: 1`)

```json
{
  "format_version": 1,
  "name": "Workshop charger",
  "capture": {
    "width_px": 1600,
    "height_px": 1200,
    "view": "mounting_face"
  },
  "reference": {
    "width": 210,
    "height": 297,
    "unit": "mm",
    "corners_px": [[180, 110], [1310, 170], [1390, 1080], [120, 1010]]
  },
  "holes": [
    {"id": "upper-left", "center_px": [480, 410], "diameter": 4, "unit": "mm"}
  ],
  "outline_px": [[330, 280], [1170, 320], [1210, 850], [280, 820]],
  "template": {"padding_mm": 15, "mirror_for_wall": true}
}
```

Unknown top-level and nested fields fail validation in v0.1. This makes typos visible and reserves additive schema changes for a future format version.

### Outputs

`compile` validates everything before creating the output directory, then writes fixed filenames only:

- `template.svg`: one full-size wall-view template with physical `mm` dimensions.
- `report.json`: normalized geometry, distances, page inventory, warnings, and input format version.
- `PRINTING.md`: 100% scale instructions, a ruler-check requirement, mirroring explanation, and safety boundary.
- `pages/page-NN.svg`: A4 or Letter tiles when `--paper` is supplied.

The SVG includes a 100 mm calibration bar, project name, orientation label, hole IDs, crosshairs, and a center/level guide. Text is XML-escaped. User-provided strings never become markup.

## Architecture

```text
Untrusted JSON / browser form
            |
            v
     boundary validation
            |
            v
  normalized project in mm
            |
      +-----+----------------+
      |                      |
      v                      v
homography + mapping      report metrics
      |
      v
wall-view mirror -> SVG -> optional page tiling
```

```text
bin/                 CLI entry point
src/core/            Browser-compatible pure geometry/compiler modules
src/cli/             File-system and command boundary
web/                 Local-only annotation studio
examples/            Deterministic success and failure fixtures
test/                Unit and integration tests
scripts/             Build, package, and complete release gate
docs/                Design, format, troubleshooting, and release docs
tasks/               Plan and completion checklist
```

Core modules perform no network or file-system I/O. The CLI validates external data once, then passes normalized values inward. The browser imports the same core modules used by the CLI.

## Code Style

Use modern ESM JavaScript, two-space indentation, semicolons, descriptive names, and small pure functions. Do not create an abstraction until it has more than one real caller.

```js
export function projectPoint(matrix, [pixelX, pixelY]) {
  const scale = matrix[6] * pixelX + matrix[7] * pixelY + 1;
  return [
    (matrix[0] * pixelX + matrix[1] * pixelY + matrix[2]) / scale,
    (matrix[3] * pixelX + matrix[4] * pixelY + matrix[5]) / scale,
  ];
}
```

## Testing Strategy

- **Unit:** Gaussian elimination, homography, unit normalization, mirroring, bounds, XML escaping, and page geometry.
- **Integration:** CLI success/failure exits, no output on invalid input, deterministic files, package entry point, and local studio HTTP responses.
- **Browser E2E:** GitHub Actions exercises upload/demo, ordered calibration clicks, asymmetric holes, download-ready project/SVG, keyboard access, responsive layouts, and clean console. It runs remotely because workspace rules prohibit controlling a local browser unless explicitly requested.
- **Packaging:** `npm pack`, clean install of the tarball, installed CLI validation/compile, and packaged studio smoke.
- **Security:** zero runtime dependencies, native `npm audit`, fixed output filenames, size/count/finite-number bounds, XML escaping, no network requests, and secret-pattern scan of tracked files.

No test may be skipped. Deterministic example output is regenerated and compared byte-for-byte.

## Threat Model

Trust boundaries are project JSON, labels, image metadata, CLI paths, and browser-selected files. Assets are the user's local photo and output directory.

- Tampering/XSS: strict schema and XML/text escaping; no `innerHTML` with user content.
- Denial of service: bound project bytes, string lengths, image dimensions, hole/outline counts, and finite numeric ranges.
- Information disclosure: the studio processes files locally and contains no telemetry, uploads, or external requests.
- Path abuse: project data cannot choose output filenames; only the explicit CLI `--out` argument selects a directory.
- False confidence: degenerate calibration fails; output states assumptions and requires ruler/object verification.

## Boundaries

### Always

- Write a failing behavior test before implementation.
- Validate untrusted input at the CLI/browser boundary.
- Keep outputs deterministic and inspectable.
- Preserve the rear-view/wall-view distinction in data, UI, reports, and tests.
- Run the complete release gate before commits advertised as releasable.

### Ask First

- Add a runtime dependency.
- Change the versioned project schema or exit codes.
- Add networking, telemetry, accounts, automatic detection, or PDF output.
- Publish a version other than the planned `v0.1.0`.

### Never

- Upload or retain user images.
- Execute commands or paths found in project data.
- Silently repair malformed or ambiguous calibration data.
- Claim physical accuracy, structural safety, or permission to drill.
- Overwrite an existing non-empty output directory without explicit `--force`.

## Success Criteria

- A perspective-distorted synthetic fixture maps all reference corners within `1e-7 mm` and three asymmetric holes within `0.05 mm` of known positions.
- Default wall-view output mirrors the asymmetric pattern; `mirror_for_wall: false` preserves capture view.
- Invalid corner order/degenerate geometry/non-finite values/unknown fields fail with exit `2` and create no output directory.
- CLI produces deterministic full SVG, report, instructions, and A4/Letter page sets.
- Browser studio and installed CLI produce equivalent normalized geometry for the committed example.
- Local `npm run check` passes syntax, unit/integration, deterministic fixture, build, audit, package, clean-install, and secret/contributor-preflight checks.
- GitHub Actions passes on Ubuntu and Windows; the browser E2E job passes on Ubuntu.
- Public repository, Pages demo, annotated `v0.1.0`, non-draft Release, source/package/demo assets, and contributor identity are verified online.
- A Gmail message is sent to the authenticated account only after all remote checks pass.

## Rollback

The release is immutable. If a release-blocking defect appears before publication, do not tag. After publication, fix forward with a patch release; do not move `v0.1.0`. GitHub Pages can be rolled back by redeploying the previous known-good commit.

## Open Questions

None block v0.1. User accuracy with manual point placement remains a product assumption to validate through later feedback; the tool exposes that uncertainty rather than inventing a guarantee.
