# MountScribe contributor rules

- Read `docs/spec.md` and `tasks/todo.md` before changing behavior.
- Implement one checked task at a time and keep the repository runnable between commits.
- Write a failing behavior test before implementation code.
- Validate project files only at the CLI/browser boundary; core modules trust normalized data.
- Do not add network calls, telemetry, cloud uploads, or runtime dependencies in v0.1.
- Never claim that a generated template replaces a physical measurement or a print-scale check.
- Run `npm run check` before each release commit.
