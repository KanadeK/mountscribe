# MountScribe

[![CI](https://github.com/KanadeK/mountscribe/actions/workflows/ci.yml/badge.svg)](https://github.com/KanadeK/mountscribe/actions/workflows/ci.yml)
[![MIT license](https://img.shields.io/badge/license-MIT-19313d.svg)](LICENSE)

Turn a photo of a flat mounting face into a mirrored, true-size SVG drilling template.

MountScribe solves the awkward case where the object exists but its paper template does not. Mark the four corners of any known rectangle, mark the mounting holes, and the same tested compiler used by the CLI and browser Studio removes perspective, converts units, mirrors the rear view for the wall, and emits inspectable geometry.

![Synthetic router backplate used by the complete example](examples/router-photo.svg)

**[Open the local-first Studio](https://kanadek.github.io/mountscribe/)** · [Download v0.1.0](https://github.com/KanadeK/mountscribe/releases/tag/v0.1.0)

## Why it is different

- It produces a physically scaled deliverable, not a visual mockup or an on-screen ruler.
- Four-point projective calibration handles an oblique photo instead of assuming pixels have a constant scale.
- Wall-view mirroring is explicit and tested, so a rear-facing hole pattern is not silently transferred backwards.
- The browser never uploads the selected image; the CLI has zero runtime dependencies and deterministic outputs.
- Invalid geometry fails before an output directory is created.

MountScribe is a measurement aid. It does not identify wall material, anchors, loads, wiring, pipes, drill depth, or permission to drill.

## Quick start

Requires Node.js 20 or newer.

```bash
git clone https://github.com/KanadeK/mountscribe.git
cd mountscribe
npm ci --ignore-scripts
npm run studio
```

Open the printed `http://127.0.0.1:4173/` address yourself. The command never launches a browser. In Studio:

1. Load a local photo or the synthetic demo.
2. Click reference corners in **top-left → top-right → bottom-right → bottom-left** order.
3. Enter each hole ID and diameter, then click its center.
4. Generate and download both project JSON and the true-size SVG.
5. Print at **100% / Actual size**, then verify the 100 mm calibration bar with a physical ruler.

### CLI

```bash
node bin/mountscribe.mjs validate examples/router.mountscribe.json
node bin/mountscribe.mjs compile examples/router.mountscribe.json --out dist/router --paper a4
```

The compiler writes `template.svg`, `report.json`, `PRINTING.md`, and optional A4/Letter SVG pages. A release tarball can also be installed globally:

```bash
npm install --global ./mountscribe-0.1.0.tgz
mountscribe --version
```

## 中文上手

MountScribe 把“物件背面照片 + 一个已知尺寸的矩形 + 孔位”转换为可按真实尺寸打印的墙面镜像 SVG 模板。图片只在本机浏览器内处理，不上传。

```bash
npm ci --ignore-scripts
npm run studio
```

按左上、右上、右下、左下顺序点四个参考角，再填写孔名和直径并点击孔中心。生成后同时保存项目 JSON 和 SVG。打印必须选择 **100% / 实际大小**，并用尺子核对 100 mm 校准线；再核对物件上的至少两组关键孔距，确认无误后才可转印。

## Acceptance

The complete local gate covers syntax, 22 unit/integration tests, deterministic fixtures, the Pages build, dependency audit, tarball contents, a clean installed CLI success path, an installed invalid-input failure path, a secret scan, and release metadata:

```bash
npm run check
```

Browser E2E is intentionally separate because it installs Chromium. CI verifies pointer annotation, keyboard placement, downloads, narrow layout, and a clean browser console:

```bash
npx playwright install chromium
npm run test:browser
```

Expected failure proof:

```bash
node bin/mountscribe.mjs compile examples/invalid-crossed-corners.mountscribe.json --out dist/must-not-exist
# exits 2; dist/must-not-exist is not created
```

If a command fails, use the exact symptom-to-fix table in [Troubleshooting](docs/troubleshooting.md) instead of weakening validation.

## Documentation

- [Project format](docs/format.md)
- [Algorithm and accuracy boundary](docs/algorithm.md)
- [Troubleshooting and repair commands](docs/troubleshooting.md)
- [Release and remote acceptance](docs/release.md)
- [Specification](docs/spec.md)
- [Research and rejected alternatives](docs/ideas/mountscribe.md)
- [Contributing](CONTRIBUTING.md) and [security policy](SECURITY.md)

## License

MIT
