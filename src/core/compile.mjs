import { ProjectError } from "./errors.mjs";
import { computeHomography, projectPoint } from "./homography.mjs";
import { normalizeProject } from "./project.mjs";
import {
  layoutTemplate,
  renderFullTemplateSvg,
  renderPageSvgs,
} from "./svg.mjs";

function roundPoint([x, y]) {
  return [Math.round(x * 1e9) / 1e9, Math.round(y * 1e9) / 1e9];
}

function boundsFor(outline, holes) {
  if (outline !== null) {
    const xs = outline.map(([x]) => x);
    const ys = outline.map(([, y]) => y);
    return {
      minX: Math.min(...xs),
      maxX: Math.max(...xs),
      minY: Math.min(...ys),
      maxY: Math.max(...ys),
    };
  }
  return holes.reduce(
    (bounds, hole) => {
      const radius = hole.diameterMm / 2;
      return {
        minX: Math.min(bounds.minX, hole.captureMm[0] - radius),
        maxX: Math.max(bounds.maxX, hole.captureMm[0] + radius),
        minY: Math.min(bounds.minY, hole.captureMm[1] - radius),
        maxY: Math.max(bounds.maxY, hole.captureMm[1] + radius),
      };
    },
    { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity },
  );
}

function outputBounds(outline, holes) {
  const primary = boundsFor(outline, holes);
  const holeBounds = boundsFor(null, holes);
  return {
    minX: Math.min(primary.minX, holeBounds.minX),
    maxX: Math.max(primary.maxX, holeBounds.maxX),
    minY: Math.min(primary.minY, holeBounds.minY),
    maxY: Math.max(primary.maxY, holeBounds.maxY),
  };
}

function mirrorPoint([x, y], mirrorAxisX, enabled) {
  return roundPoint([enabled ? mirrorAxisX * 2 - x : x, y]);
}

function pairDistances(holes) {
  const distances = [];
  for (let left = 0; left < holes.length; left += 1) {
    for (let right = left + 1; right < holes.length; right += 1) {
      const deltaX = holes[right].wallMm[0] - holes[left].wallMm[0];
      const deltaY = holes[right].wallMm[1] - holes[left].wallMm[1];
      distances.push({
        from: holes[left].id,
        to: holes[right].id,
        distanceMm: Math.round(Math.hypot(deltaX, deltaY) * 1e6) / 1e6,
      });
    }
  }
  return distances;
}

function mapProject(project) {
  const destination = [
    [0, 0],
    [project.reference.widthMm, 0],
    [project.reference.widthMm, project.reference.heightMm],
    [0, project.reference.heightMm],
  ];
  const matrix = computeHomography(project.reference.cornersPx, destination);
  const captureHoles = project.holes.map((hole) => ({
    id: hole.id,
    diameterMm: hole.diameterMm,
    captureMm: roundPoint(projectPoint(matrix, hole.centerPx)),
  }));
  const outlineCaptureMm =
    project.outlinePx === null
      ? null
      : project.outlinePx.map((point) => roundPoint(projectPoint(matrix, point)));
  const captureBounds = boundsFor(outlineCaptureMm, captureHoles);
  const mirrorAxisX = (captureBounds.minX + captureBounds.maxX) / 2;
  const holes = captureHoles.map((hole) => ({
    ...hole,
    wallMm: mirrorPoint(hole.captureMm, mirrorAxisX, project.template.mirrorForWall),
  }));
  const outlineWallMm =
    outlineCaptureMm === null
      ? null
      : outlineCaptureMm.map((point) =>
          mirrorPoint(point, mirrorAxisX, project.template.mirrorForWall),
        );
  const wallBounds = outputBounds(
    outlineWallMm,
    holes.map((hole) => ({ ...hole, captureMm: hole.wallMm })),
  );
  return {
    projectName: project.name,
    orientationLabel: project.template.mirrorForWall
      ? "WALL VIEW — mirrored from mounting-face photo"
      : "CAPTURE VIEW — not mirrored",
    orientation: project.template.mirrorForWall
      ? "wall_view_mirrored"
      : "capture_view_not_mirrored",
    paddingMm: project.template.paddingMm,
    mirrorAxisX: Math.round(mirrorAxisX * 1e9) / 1e9,
    holes,
    outlineWallMm,
    bounds: wallBounds,
  };
}

export function compileProject(value, options = {}) {
  if (options.paper !== undefined && options.paper !== "a4" && options.paper !== "letter") {
    throw new ProjectError("INVALID_OPTION", 'paper must be "a4" or "letter"');
  }
  const project = normalizeProject(value);
  const mapped = mapProject(project);
  const geometry = layoutTemplate(mapped);
  const pages = renderPageSvgs(geometry, options.paper);
  const holes = geometry.holes.map((hole) => ({
    id: hole.id,
    diameterMm: hole.diameterMm,
    captureMm: hole.captureMm,
    wallMm: hole.wallMm,
    templateMm: roundPoint(hole.templateMm),
  }));
  const report = {
    formatVersion: 1,
    projectName: project.name,
    orientation: mapped.orientation,
    referenceMm: {
      width: project.reference.widthMm,
      height: project.reference.heightMm,
    },
    mirrorAxisMm: mapped.mirrorAxisX,
    templateMm: {
      width: Math.round(geometry.widthMm * 1e9) / 1e9,
      height: Math.round(geometry.heightMm * 1e9) / 1e9,
    },
    paper: options.paper ?? null,
    pageCount: pages.length,
    holes,
    distances: pairDistances(holes),
    warnings: [
      "Verify critical distances on the object before marking or drilling.",
      "Print at 100% and measure every page calibration bar before use.",
      ...(project.outlinePx === null
        ? ["No outline was supplied; template bounds come from hole extents."]
        : []),
    ],
  };
  return {
    project,
    report,
    templateSvg: renderFullTemplateSvg(geometry),
    pages,
  };
}
