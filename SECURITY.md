# Security policy

## Supported version

Only the latest release receives security fixes. v0.1.0 is the current line.

## Report a vulnerability

Use GitHub's private vulnerability reporting for `KanadeK/mountscribe`. Do not open a public issue with exploit details, credentials, private photos, or filesystem paths. Include the affected version, boundary crossed, minimal synthetic input, impact, and reproduction steps.

## Security boundary

MountScribe has no telemetry, accounts, upload endpoint, or runtime dependency. The Studio uses same-origin static assets and a content security policy; selected images remain in browser memory. The CLI limits project size, strictly validates data, uses fixed output filenames, escapes SVG labels, refuses non-empty directories without `--force`, and never executes project content.

The tool cannot determine whether drilling is structurally or electrically safe. That is a physical safety boundary, not a software guarantee.
