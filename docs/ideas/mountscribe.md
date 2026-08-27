# MountScribe

## Problem Statement

How might we help DIYers, installers, and makers recreate a missing mounting-hole template from an ordinary angled photo, without a flatbed scanner, CAD software, or uploading the photo?

People routinely lose paper templates or receive wall-mounted hardware without one. Current workarounds are painter's tape, photocopying the mounting face, or hand-transferring measurements. Those work when the object is easy to reach and fits on a scanner; they are awkward for large, recessed, asymmetric, or already-installed parts.

## Directions Considered

1. **Live-band set-order optimizer** — real transition pain, but a current open-source CLI already optimizes setlists by key, tempo, and energy. Rejected as too close.
2. **Moving-box QR inventory** — understandable and shareable, but mature self-hosted inventory projects already cover boxes, hierarchy, photos, and QR labels. Rejected as crowded.
3. **Gallery-wall drill planner** — visual and broad, but several live products and GitHub projects already plan photo walls. Rejected as highly similar.
4. **Pedalboard layout and cable routing** — strong maker audience, but pedalboard and AV cable-planning projects are established. Rejected as crowded.
5. **Ceramic-tile sliver optimizer** — genuine repeated pain, but current free planners already provide offset optimization, cut lists, and print output. Rejected as feature-overlapping.
6. **Photo-to-mounting-template compiler** — existing tools measure photographs, and forums contain repeated requests for missing drill templates, but the research found no open-source project centered on converting a four-point calibrated mounting-face photo into a mirrored printable hole template. Selected.

## Recommended Direction

Build one transparent pipeline: mark a known rectangle and mounting points on a photo, solve the planar perspective transform, mirror the rear-face geometry into wall-marking view, and export scale-explicit SVG pages plus a machine-readable report.

The differentiator is not generic photo measurement. It is the complete mounting-specific contract: rear/front orientation is explicit, asymmetric layouts are mirrored correctly, every page carries a physical calibration bar, and failure is visible when calibration geometry is degenerate or input is incomplete.

## Key Assumptions to Validate

- [x] People actively seek replacements for missing mounting templates; public discussions show recurring tape, photocopy, and hand-measure workarounds.
- [x] Four-point planar calibration is technically sufficient when the reference and mounting face lie on the same plane; a deterministic synthetic fixture can prove the transform.
- [ ] Users can place photo points precisely enough for their job; v0.1 exposes local scale and requires physical re-measurement instead of promising accuracy.
- [ ] A browser studio plus reproducible CLI is a lower-friction workflow than asking users to enter pixel coordinates manually; remote browser tests will validate the studio flow.

## MVP Scope

- Versioned JSON project format with millimetre-normalized dimensions.
- Four-point homography from photo pixels to a known planar rectangle.
- Hole and optional outline mapping, with rear-face-to-wall horizontal mirroring.
- Full-size SVG, A4/Letter page SVGs, JSON report, and print instructions.
- Local browser studio for image annotation and project/SVG download.
- Dependency-free runtime CLI with deterministic examples and explicit error exits.

## Not Doing (and Why)

- **Automatic hole or reference detection** — image recognition would add false confidence and a large dependency surface before the manual workflow is proven.
- **AR placement** — a different product and a weaker source of printable evidence.
- **Anchor, load, wiring, or wall-material advice** — structural and electrical safety are outside a geometry tool's competence.
- **Cloud accounts, uploads, telemetry, or remote APIs** — unnecessary for the job and harmful to privacy.
- **PDF generation** — SVG preserves physical units without introducing a PDF stack; users can print or convert it with existing tools.
- **A mounting-pattern database** — stale hardware data would create maintenance and liability without validating the core workflow.

## Research Signals

- A user missing a Samsung Frame template described being unable to get the dimensions right and wanting to avoid patching extra drywall holes: <https://www.reddit.com/r/TheFrame/comments/1hd6c1m/missing_wall_mount_template_reward_eternal/>
- A charger owner explicitly asked for a 1:1 keyhole PDF; replies recommended painter's tape or a photocopier: <https://www.reddit.com/r/MilwaukeeTool/comments/1enz1qi/charger_mounting_template/>
- A highly visible discussion describes tracing, paper, tape, and photocopy workarounds and warns about flipping asymmetric patterns: <https://www.reddit.com/r/mildlyinteresting/comments/gmnd5b/my_drill_mount_has_dimensions_between_the_holes/>
- Generic four-point photo measurement exists, confirming feasibility but not the mounting-specific workflow: <https://measureonphoto.online/>
- The closest open-source research result, Plumb, targets provenance-rich landmark surveying rather than printable mounting templates: <https://github.com/Ethical-Tech-CoLab/plumb>
