import assert from "node:assert/strict";
import test from "node:test";

import { ProjectError } from "../src/core/errors.mjs";
import { compileProject } from "../src/core/compile.mjs";
import { normalizeProject } from "../src/core/project.mjs";

function project(overrides = {}) {
  return {
    format_version: 1,
    name: "Workshop router",
    capture: {
      width_px: 200,
      height_px: 100,
      view: "mounting_face",
    },
    reference: {
      width: 200,
      height: 100,
      unit: "mm",
      corners_px: [
        [0, 0],
        [200, 0],
        [200, 100],
        [0, 100],
      ],
    },
    holes: [
      { id: "left", center_px: [20, 30], diameter: 4, unit: "mm" },
      { id: "right", center_px: [150, 40], diameter: 0.25, unit: "in" },
      { id: "lower", center_px: [110, 80], diameter: 5, unit: "mm" },
    ],
    outline_px: [
      [10, 10],
      [180, 10],
      [180, 90],
      [10, 90],
    ],
    template: {
      padding_mm: 15,
      mirror_for_wall: true,
    },
    ...overrides,
  };
}

test("normalizeProject converts inches to millimetres at the boundary", () => {
  const normalized = normalizeProject(
    project({
      reference: {
        width: 8.5,
        height: 11,
        unit: "in",
        corners_px: [
          [0, 0],
          [200, 0],
          [200, 100],
          [0, 100],
        ],
      },
    }),
  );

  assert.equal(normalized.reference.widthMm, 215.9);
  assert.equal(normalized.reference.heightMm, 279.4);
  assert.equal(normalized.holes[1].diameterMm, 6.35);
});

test("normalizeProject rejects unknown fields instead of guessing", () => {
  const input = project({ surprise: "ignored?" });

  assert.throws(
    () => normalizeProject(input),
    (error) => {
      assert.ok(error instanceof ProjectError);
      assert.equal(error.code, "INVALID_PROJECT");
      assert.match(error.message, /surprise/);
      return true;
    },
  );
});

test("normalizeProject rejects corners that are not TL, TR, BR, BL", () => {
  const input = project();
  [input.reference.corners_px[1], input.reference.corners_px[2]] = [
    input.reference.corners_px[2],
    input.reference.corners_px[1],
  ];

  assert.throws(
    () => normalizeProject(input),
    (error) => {
      assert.ok(error instanceof ProjectError);
      assert.match(error.message, /top-left.*top-right.*bottom-right.*bottom-left/i);
      return true;
    },
  );
});

test("compileProject mirrors an asymmetric mounting face into wall view", () => {
  const compiled = compileProject(project());

  assert.deepEqual(
    compiled.report.holes.map((hole) => hole.captureMm),
    [
      [20, 30],
      [150, 40],
      [110, 80],
    ],
  );
  assert.deepEqual(
    compiled.report.holes.map((hole) => hole.wallMm),
    [
      [170, 30],
      [40, 40],
      [80, 80],
    ],
  );
  assert.deepEqual(
    compiled.report.holes.map((hole) => hole.templateMm),
    [
      [175, 55],
      [45, 65],
      [85, 105],
    ],
  );
  assert.equal(compiled.report.orientation, "wall_view_mirrored");
});

test("mirror_for_wall false preserves capture-view X coordinates", () => {
  const input = project();
  input.template.mirror_for_wall = false;

  const compiled = compileProject(input);

  assert.deepEqual(
    compiled.report.holes.map((hole) => hole.wallMm),
    [
      [20, 30],
      [150, 40],
      [110, 80],
    ],
  );
  assert.equal(compiled.report.orientation, "capture_view_not_mirrored");
});

test("a mounting point outside a rough outline is not clipped from the template", () => {
  const input = project();
  input.holes.push({
    id: "outside-outline",
    center_px: [195, 50],
    diameter: 4,
    unit: "mm",
  });

  const compiled = compileProject(input);
  const outside = compiled.report.holes.find((hole) => hole.id === "outside-outline");

  assert.ok(outside.templateMm[0] >= outside.diameterMm / 2);
  assert.ok(
    outside.templateMm[0] <=
      compiled.report.templateMm.width - outside.diameterMm / 2,
  );
});

test("SVG escapes project and hole labels", () => {
  const input = project({ name: '<Router & "rack">' });
  input.holes[0].id = '<left & "unsafe">';

  const compiled = compileProject(input);

  assert.doesNotMatch(compiled.templateSvg, /<Router/);
  assert.doesNotMatch(compiled.templateSvg, /<left/);
  assert.match(compiled.templateSvg, /&lt;Router &amp; &quot;rack&quot;&gt;/);
  assert.match(compiled.templateSvg, /&lt;left &amp; &quot;unsafe&quot;&gt;/);
});

test("large templates tile deterministically onto A4 and Letter pages", () => {
  const large = project({
    reference: {
      width: 500,
      height: 400,
      unit: "mm",
      corners_px: [
        [0, 0],
        [200, 0],
        [200, 100],
        [0, 100],
      ],
    },
    outline_px: [
      [0, 0],
      [200, 0],
      [200, 100],
      [0, 100],
    ],
    template: { padding_mm: 10, mirror_for_wall: true },
  });

  const firstA4 = compileProject(large, { paper: "a4" });
  const secondA4 = compileProject(large, { paper: "a4" });
  const letter = compileProject(large, { paper: "letter" });

  assert.equal(firstA4.pages.length, 6);
  assert.equal(letter.pages.length, 6);
  assert.deepEqual(firstA4, secondA4);
  assert.match(firstA4.pages[0].svg, /width="210mm" height="297mm"/);
  assert.match(letter.pages[0].svg, /width="215\.9mm" height="279\.4mm"/);
  assert.match(firstA4.pages[0].svg, /clipPath id="page-clip-1" clipPathUnits="userSpaceOnUse"/);
  assert.match(
    firstA4.pages[0].svg,
    /<g clip-path="url\(#page-clip-1\)">\n\s+<g transform="translate\(10 10\)">/,
  );
  assert.match(firstA4.pages[0].svg, /50 mm print check/);
  assert.deepEqual(
    firstA4.pages.map((page) => page.filename),
    [
      "page-01.svg",
      "page-02.svg",
      "page-03.svg",
      "page-04.svg",
      "page-05.svg",
      "page-06.svg",
    ],
  );
});

test("paper tiling rejects projects that would expand beyond 256 pages", () => {
  const enormous = project({
    reference: {
      width: 5000,
      height: 5000,
      unit: "mm",
      corners_px: [[0, 0], [200, 0], [200, 100], [0, 100]],
    },
    outline_px: [[0, 0], [200, 0], [200, 100], [0, 100]],
  });

  assert.throws(
    () => compileProject(enormous, { paper: "a4" }),
    (error) => {
      assert.ok(error instanceof ProjectError);
      assert.match(error.message, /256 pages/);
      return true;
    },
  );
});
