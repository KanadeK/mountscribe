# Algorithm and accuracy boundary

## Perspective calibration

The four supplied image points correspond to the physical rectangle `(0,0)`, `(width,0)`, `(width,height)`, `(0,height)`. MountScribe solves the eight independent coefficients of a planar homography `H` with partial-pivot Gaussian elimination, then maps every hole and optional outline through:

```text
scale = h31*x + h32*y + 1
X = (h11*x + h12*y + h13) / scale
Y = (h21*x + h22*y + h23) / scale
```

Collinear, crossed, non-convex, non-finite, or singular calibration input fails. Unit tests map exact calibration corners within `1e-7 mm` and three known holes from a synthetic perspective fixture within `0.05 mm`.

## Wall view

A mounting-face photograph is a rear view. With `mirror_for_wall: true`, X coordinates are reflected around the mapped outline center—or the hole-extents center when no outline exists—while Y is preserved. Translation of a hole-only pattern is immaterial; pairwise distances and handedness are preserved correctly for wall transfer.

The output layout then adds padding, physical `mm` SVG dimensions, crosshairs, labels, a level guide, and a 100 mm print check. Optional A4/Letter pages use fixed physical page dimensions and a 50 mm check on every tile.

## What the math does not prove

The transform assumes reference corners and holes lie on one plane. Lens distortion, a bent object, a reference at a different depth, inaccurate clicks, printer scaling, paper deformation, and physical transfer error remain outside the model. Therefore every output requires:

1. Compare at least two critical hole-to-hole distances in `report.json` with the actual object.
2. Print at 100% / Actual size and measure the calibration bar.
3. Confirm wall-view orientation on the object before marking.

MountScribe does not claim structural or drilling safety.
