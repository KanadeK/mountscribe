# Troubleshooting

Do not “fix” a failed project by removing validation. Match the symptom, repair the source, and rerun the acceptance command.

| Symptom | Meaning | Repair |
| --- | --- | --- |
| Exit `2`, `corners_px ... TL, TR, BR, BL` | Corners cross, are non-convex, or were clicked in the wrong order. | Reset marks and click top-left → top-right → bottom-right → bottom-left. Then run `mountscribe validate project.json`. |
| Exit `2`, `degenerate calibration` | The four points cannot define a stable plane. | Use four separated corners of one real rectangle; avoid nearly collinear points. |
| Exit `2`, `unknown field` | The strict v1 schema found a typo or newer field. | Compare with `docs/format.md`; rename or remove only the reported field. |
| Exit `3`, `Could not read project file` | Path, permission, or file type failure. | Confirm the path with `Get-Item` on PowerShell or `ls -l` on POSIX, then retry with the real JSON file. |
| Exit `3`, output is non-empty | MountScribe refuses accidental overwrite. | Choose a new directory. Use `--force` only when you intend to replace MountScribe-owned files there; unrelated files are preserved. |
| Studio rejects the image | Unsupported/corrupt content, over 20 MiB, over 16,384 px on one side, or over 40 megapixels. | Re-export locally as PNG/JPEG/SVG within those limits, then select it again. |
| Output is reversed | `mirror_for_wall` does not match the intended viewpoint. | Rear/mounting-face photo → enable wall mirror. Already-wall-facing diagram → disable it. Revalidate orientation on the object. |
| Hole spacing is distorted | Points are off-plane, misclicked, or lens distortion is strong. | Retake the photo farther away with less wide-angle distortion; keep the reference and holes on one plane; re-click and compare `report.json`. |
| Printed scale is wrong | Viewer/printer applied fit, shrink, borderless expansion, or driver scaling. | Select 100% / Actual size and disable all fit options. Stop until the calibration bar measures exactly. |
| Exit `2`, tiling exceeds 256 pages | The mapped geometry is implausibly large for this mounting-template workflow. | Check reference units, dimensions, corner order, and off-reference hole clicks. Use the full SVG only if the dimensions are genuinely intentional. |
| `npm pack` reports cache `EPERM`/`EACCES` | The global npm cache is unavailable in the current profile/sandbox. | Use the ignored repository cache: `npm pack --cache .npm-cache`. The release gate already does this. |
| `npm ci` cannot reach the registry | Network policy/DNS/proxy failure, not a source-code fallback case. | Verify `npm config get registry`, restore approved network access, then rerun `npm ci --ignore-scripts`. Do not delete the lockfile. |
| Browser E2E says Chromium is missing | Playwright package exists but its separate browser payload is absent. | Run `npx playwright install chromium`, then `npm run test:browser`. CI installs it automatically. |

## Repair loop

```bash
npm ci --ignore-scripts
npm run check
```

If `npm run check` stops, fix the first failing stage and rerun the same command. Unexpected programming errors retain their stack; include that stack, OS, Node version, input fixture, and exact command in a GitHub issue. Never attach a sensitive real-world photo unless you explicitly intend to publish it.
