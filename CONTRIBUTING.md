# Contributing

Open an issue before changing the versioned project format, exit codes, mirroring semantics, dependencies, networking, or physical-safety boundary. Small, focused fixes can go directly to a pull request.

```bash
npm ci --ignore-scripts
npm run check
```

Behavior changes need a failing test first. Keep the core browser-compatible and free of file-system/network I/O. Do not add silent schema repair or plausible fallback geometry. Include a minimal synthetic fixture rather than a private real-world photo.

Browser changes must also pass `npm run test:browser` in GitHub Actions. By contributing, you agree that your work is licensed under MIT.
