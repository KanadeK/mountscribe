# Release and remote acceptance

The release is complete only when the public artifact—not just the local checkout—passes.

## Local gate

```bash
npm ci --ignore-scripts
npm run check
git diff --check
git status --short
npm run release:preflight
```

`release:preflight` requires `main`, the planned version/changelog, the KanadeK noreply identity, no co-author trailers, and a clean worktree. Browser execution remains in CI unless a maintainer explicitly chooses to install and control a local browser.

## Publish v0.1.0

```bash
git tag -a v0.1.0 -m "MountScribe v0.1.0"
git push origin main
git push origin v0.1.0
```

The tag workflow reruns the complete gate and remote Chromium E2E, packs the npm tarball, attaches the example project and generated SVG, writes one checksum manifest, and creates a non-draft GitHub Release only if the tag already exists.

## Remote acceptance

Verify all of these independently:

- repository is public, `main` is default, description/homepage/topics/license are visible;
- Ubuntu and Windows CI jobs pass on the released commit;
- Chromium E2E passes with no skipped tests;
- Pages deploy succeeds and the live Studio loads its same-origin modules/demo;
- annotated `v0.1.0` resolves to the released commit;
- Release is non-draft/non-prerelease and contains `mountscribe-0.1.0.tgz`, project JSON, template SVG, and `SHA256SUMS.txt`;
- a fresh directory installs the downloaded tarball and `mountscribe --version`, valid compile, and invalid exit `2` all behave as documented;
- contributor listing shows the intended KanadeK identity.

Do not move an existing tag. Before publication, delete a local tag and fix the source if a gate fails. After publication, fix forward with a patch release.
