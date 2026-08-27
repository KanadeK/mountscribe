import { ProjectError } from "./errors.mjs";

const MILLIMETRES_PER_INCH = 25.4;

function invalid(path, message) {
  throw new ProjectError("INVALID_PROJECT", `${path}: ${message}`);
}

function record(value, path) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    invalid(path, "must be an object");
  }
  return value;
}

function rejectUnknownFields(value, allowed, path) {
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) {
      invalid(path, `unknown field "${key}"`);
    }
  }
}

function numberInRange(value, path, minimum, maximum) {
  if (!Number.isFinite(value) || value < minimum || value > maximum) {
    invalid(path, `must be a finite number from ${minimum} to ${maximum}`);
  }
  return value;
}

function positiveNumber(value, path, maximum) {
  if (!Number.isFinite(value) || value <= 0 || value > maximum) {
    invalid(path, `must be a finite number greater than 0 and at most ${maximum}`);
  }
  return value;
}

function text(value, path, maximumLength) {
  if (typeof value !== "string" || value.trim().length === 0) {
    invalid(path, "must be a non-empty string");
  }
  const normalized = value.trim();
  if (normalized.length > maximumLength) {
    invalid(path, `must be at most ${maximumLength} characters`);
  }
  return normalized;
}

function unit(value, path) {
  if (value !== "mm" && value !== "in") {
    invalid(path, 'must be "mm" or "in"');
  }
  return value;
}

function toMillimetres(value, sourceUnit) {
  const converted = sourceUnit === "in" ? value * MILLIMETRES_PER_INCH : value;
  return Math.round(converted * 1e9) / 1e9;
}

function point(value, path, capture) {
  if (!Array.isArray(value) || value.length !== 2) {
    invalid(path, "must contain exactly two coordinates");
  }
  const x = numberInRange(value[0], `${path}[0]`, 0, capture.widthPx);
  const y = numberInRange(value[1], `${path}[1]`, 0, capture.heightPx);
  return [x, y];
}

function pointList(value, path, capture, minimum, maximum) {
  if (!Array.isArray(value) || value.length < minimum || value.length > maximum) {
    invalid(path, `must contain ${minimum} to ${maximum} points`);
  }
  return value.map((entry, index) => point(entry, `${path}[${index}]`, capture));
}

function assertCornerOrder(corners) {
  const crosses = corners.map((current, index) => {
    const next = corners[(index + 1) % corners.length];
    const after = corners[(index + 2) % corners.length];
    return (
      (next[0] - current[0]) * (after[1] - next[1]) -
      (next[1] - current[1]) * (after[0] - next[0])
    );
  });
  if (crosses.some((cross) => cross <= 1e-6)) {
    invalid(
      "reference.corners_px",
      "must be a convex top-left, top-right, bottom-right, bottom-left sequence",
    );
  }
}

function normalizeCapture(value) {
  const capture = record(value, "capture");
  rejectUnknownFields(capture, new Set(["width_px", "height_px", "view"]), "capture");
  const normalized = {
    widthPx: positiveNumber(capture.width_px, "capture.width_px", 100_000),
    heightPx: positiveNumber(capture.height_px, "capture.height_px", 100_000),
    view: capture.view,
  };
  if (normalized.view !== "mounting_face") {
    invalid("capture.view", 'must be "mounting_face" in format version 1');
  }
  return normalized;
}

function normalizeReference(value, capture) {
  const reference = record(value, "reference");
  rejectUnknownFields(
    reference,
    new Set(["width", "height", "unit", "corners_px"]),
    "reference",
  );
  const sourceUnit = unit(reference.unit, "reference.unit");
  const width = positiveNumber(reference.width, "reference.width", 100_000);
  const height = positiveNumber(reference.height, "reference.height", 100_000);
  const widthMm = toMillimetres(width, sourceUnit);
  const heightMm = toMillimetres(height, sourceUnit);
  if (widthMm > 10_000 || heightMm > 10_000) {
    invalid("reference", "physical dimensions must be at most 10000 mm");
  }
  const cornersPx = pointList(reference.corners_px, "reference.corners_px", capture, 4, 4);
  assertCornerOrder(cornersPx);
  return { widthMm, heightMm, cornersPx };
}

function normalizeHoles(value, capture) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 64) {
    invalid("holes", "must contain 1 to 64 holes");
  }
  const identifiers = new Set();
  return value.map((entry, index) => {
    const path = `holes[${index}]`;
    const hole = record(entry, path);
    rejectUnknownFields(hole, new Set(["id", "center_px", "diameter", "unit"]), path);
    const id = text(hole.id, `${path}.id`, 80);
    if (identifiers.has(id)) {
      invalid(`${path}.id`, `duplicate identifier "${id}"`);
    }
    identifiers.add(id);
    const sourceUnit = unit(hole.unit, `${path}.unit`);
    const diameter = positiveNumber(hole.diameter, `${path}.diameter`, 1_000);
    const diameterMm = toMillimetres(diameter, sourceUnit);
    if (diameterMm > 100) {
      invalid(`${path}.diameter`, "must be at most 100 mm");
    }
    return {
      id,
      centerPx: point(hole.center_px, `${path}.center_px`, capture),
      diameterMm,
    };
  });
}

function normalizeTemplate(value) {
  if (value === undefined) {
    return { paddingMm: 15, mirrorForWall: true };
  }
  const template = record(value, "template");
  rejectUnknownFields(template, new Set(["padding_mm", "mirror_for_wall"]), "template");
  const paddingMm =
    template.padding_mm === undefined
      ? 15
      : numberInRange(template.padding_mm, "template.padding_mm", 0, 1_000);
  const mirrorForWall = template.mirror_for_wall ?? true;
  if (typeof mirrorForWall !== "boolean") {
    invalid("template.mirror_for_wall", "must be a boolean");
  }
  return { paddingMm, mirrorForWall };
}

export function normalizeProject(value) {
  const input = record(value, "project");
  rejectUnknownFields(
    input,
    new Set([
      "format_version",
      "name",
      "capture",
      "reference",
      "holes",
      "outline_px",
      "template",
    ]),
    "project",
  );
  if (input.format_version !== 1) {
    invalid("format_version", "must equal 1");
  }
  const capture = normalizeCapture(input.capture);
  return {
    formatVersion: 1,
    name: text(input.name, "name", 120),
    capture,
    reference: normalizeReference(input.reference, capture),
    holes: normalizeHoles(input.holes, capture),
    outlinePx:
      input.outline_px === undefined
        ? null
        : pointList(input.outline_px, "outline_px", capture, 3, 128),
    template: normalizeTemplate(input.template),
  };
}
