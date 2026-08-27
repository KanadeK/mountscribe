# Implementation Plan: MountScribe v0.1.0

## Overview

Build the riskiest proof first: a deterministic four-point transform that maps an asymmetric mounting pattern and mirrors it correctly for wall marking. Then expose it through a strict project contract, CLI, printable SVG/page compiler, and local browser studio. Release engineering follows only after the core user flow is proven.

## Architecture Decisions

- One dependency-free ESM core is shared by CLI and browser so the visual workflow cannot diverge from packaged behavior.
- JSON format version 1 is strict and normalized to millimetres at the boundary.
- SVG is the physical output contract because it preserves explicit dimensions and remains inspectable.
- Browser code never uploads images; GitHub Pages is only a static delivery surface.
- Browser acceptance runs in remote CI, respecting the workspace rule against local browser control.

## Dependency Order

```text
homography math
      |
project validation + normalized contract
      |
mapping/mirroring + SVG compiler
      |
CLI + fixtures --------+
      |                 |
      +---- browser studio
                |
       package / CI / Pages / Release
```

## Phases and Checkpoints

### Phase 1: Proven geometry

- Task 1: Repository/specification baseline.
- Task 2: Homography and projection tests, then minimal implementation.
- Task 3: Strict project normalization, wall-view mirroring, and compiler.

Checkpoint: focused tests pass and the asymmetric fixture maps within tolerance.

### Phase 2: Complete user paths

- Task 4: CLI validation/compile/studio boundaries and exit semantics.
- Task 5: Browser studio using the shared core.
- Task 6: Examples, deterministic generated evidence, and troubleshooting docs.

Checkpoint: project can be created in Studio, compiled by installed CLI, and rejected cleanly when invalid.

### Phase 3: Release closure

- Task 7: CI, Pages, release workflow, packaging, and complete local gate.
- Task 8: Five-axis code/security review and fixes.
- Task 9: Atomic commits, public repository, remote checks, tag/Release/assets/Pages/contributor verification, then Gmail.

Checkpoint: every success criterion in `docs/spec.md` has evidence.

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Users confuse rear and wall views | Holes are mirrored incorrectly | Default to wall view, label both views, and test an asymmetric fixture |
| A mathematically valid template implies false physical certainty | Misplaced holes or damage | Mandatory scale bar, holdout warnings, object re-measure instructions, no safety claims |
| Browser and CLI produce different coordinates | Results cannot be reproduced | Import the exact same core modules and compare example geometry |
| Manual point placement is too imprecise | Weak user value | Show magnified cursor/local scale later only if feedback justifies it; expose limits now |
| GitHub CLI authentication is invalid | Remote release blocked | Use official login flow first; if necessary use the authenticated GitHub connector or command-scoped credential helper documented in memory |
| Browser behavior is unverified locally | UI regression | Run real browser E2E on isolated GitHub-hosted CI before tagging |

## Open Questions

None require user input because direction and implementation details were explicitly delegated for this run.
