import { GeometryError } from "./errors.mjs";

const PIVOT_EPSILON = 1e-12;
const SCALE_EPSILON = 1e-12;

function solveLinearSystem(coefficients, values) {
  const size = values.length;
  const rows = coefficients.map((row, index) => [...row, values[index]]);

  for (let column = 0; column < size; column += 1) {
    let pivotRow = column;
    for (let row = column + 1; row < size; row += 1) {
      if (Math.abs(rows[row][column]) > Math.abs(rows[pivotRow][column])) {
        pivotRow = row;
      }
    }

    if (Math.abs(rows[pivotRow][column]) <= PIVOT_EPSILON) {
      return null;
    }

    [rows[column], rows[pivotRow]] = [rows[pivotRow], rows[column]];
    const pivot = rows[column][column];
    for (let entry = column; entry <= size; entry += 1) {
      rows[column][entry] /= pivot;
    }

    for (let row = 0; row < size; row += 1) {
      if (row === column) {
        continue;
      }
      const factor = rows[row][column];
      for (let entry = column; entry <= size; entry += 1) {
        rows[row][entry] -= factor * rows[column][entry];
      }
    }
  }

  return rows.map((row) => row[size]);
}

export function computeHomography(sourcePoints, destinationPoints) {
  const coefficients = [];
  const values = [];

  for (let index = 0; index < 4; index += 1) {
    const [x, y] = sourcePoints[index];
    const [u, v] = destinationPoints[index];

    coefficients.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    values.push(u);
    coefficients.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    values.push(v);
  }

  const matrix = solveLinearSystem(coefficients, values);
  if (matrix === null || matrix.some((entry) => !Number.isFinite(entry))) {
    throw new GeometryError(
      "DEGENERATE_CALIBRATION",
      "The four calibration points do not define a usable plane.",
    );
  }
  return matrix;
}

export function projectPoint(matrix, [x, y]) {
  const scale = matrix[6] * x + matrix[7] * y + 1;
  if (Math.abs(scale) <= SCALE_EPSILON) {
    throw new GeometryError(
      "POINT_AT_INFINITY",
      "The point cannot be projected by this calibration.",
    );
  }
  return [
    (matrix[0] * x + matrix[1] * y + matrix[2]) / scale,
    (matrix[3] * x + matrix[4] * y + matrix[5]) / scale,
  ];
}
