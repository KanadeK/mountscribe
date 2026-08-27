import assert from "node:assert/strict";
import test from "node:test";

import { GeometryError } from "../src/core/errors.mjs";
import {
  computeHomography,
  projectPoint,
} from "../src/core/homography.mjs";

const REFERENCE_MM = [
  [0, 0],
  [210, 0],
  [210, 297],
  [0, 297],
];

function projectWithKnownMatrix(matrix, [x, y]) {
  const scale = matrix[6] * x + matrix[7] * y + 1;
  return [
    (matrix[0] * x + matrix[1] * y + matrix[2]) / scale,
    (matrix[3] * x + matrix[4] * y + matrix[5]) / scale,
  ];
}

function assertPointClose(actual, expected, tolerance = 1e-7) {
  assert.ok(
    Math.abs(actual[0] - expected[0]) <= tolerance,
    `expected x=${expected[0]}, received ${actual[0]}`,
  );
  assert.ok(
    Math.abs(actual[1] - expected[1]) <= tolerance,
    `expected y=${expected[1]}, received ${actual[1]}`,
  );
}

test("computeHomography maps all four calibration corners exactly", () => {
  const photoCorners = [
    [180, 110],
    [1310, 170],
    [1390, 1080],
    [120, 1010],
  ];

  const matrix = computeHomography(photoCorners, REFERENCE_MM);

  for (let index = 0; index < photoCorners.length; index += 1) {
    assertPointClose(projectPoint(matrix, photoCorners[index]), REFERENCE_MM[index]);
  }
});

test("a perspective-distorted asymmetric fixture maps known holes within 0.05 mm", () => {
  const worldToPhoto = [4.7, 0.3, 150, 0.25, 3.2, 90, 0.0005, -0.0003];
  const photoCorners = REFERENCE_MM.map((point) =>
    projectWithKnownMatrix(worldToPhoto, point),
  );
  const holesMm = [
    [28.5, 41.25],
    [172.75, 63.5],
    [119.125, 241.875],
  ];
  const photoHoles = holesMm.map((point) =>
    projectWithKnownMatrix(worldToPhoto, point),
  );

  const photoToWorld = computeHomography(photoCorners, REFERENCE_MM);

  for (let index = 0; index < photoHoles.length; index += 1) {
    assertPointClose(projectPoint(photoToWorld, photoHoles[index]), holesMm[index], 0.05);
  }
});

test("computeHomography rejects collinear calibration points", () => {
  const collinearPhotoPoints = [
    [0, 0],
    [100, 0],
    [200, 0],
    [300, 0],
  ];

  assert.throws(
    () => computeHomography(collinearPhotoPoints, REFERENCE_MM),
    (error) => {
      assert.ok(error instanceof GeometryError);
      assert.equal(error.code, "DEGENERATE_CALIBRATION");
      return true;
    },
  );
});

test("projectPoint rejects a point whose homogeneous scale is zero", () => {
  const matrix = [1, 0, 0, 0, 1, 0, 1, 0];

  assert.throws(
    () => projectPoint(matrix, [-1, 4]),
    (error) => {
      assert.ok(error instanceof GeometryError);
      assert.equal(error.code, "POINT_AT_INFINITY");
      return true;
    },
  );
});
