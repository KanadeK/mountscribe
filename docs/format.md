# Project format v1

MountScribe accepts UTF-8 JSON with `format_version: 1`. Unknown fields are errors: a misspelled measurement must never become plausible output.

```json
{
  "format_version": 1,
  "name": "Workshop router backplate",
  "capture": { "width_px": 960, "height_px": 640, "view": "mounting_face" },
  "reference": {
    "width": 300,
    "height": 200,
    "unit": "mm",
    "corners_px": [[160, 90], [760, 120], [820, 560], [120, 520]]
  },
  "holes": [
    { "id": "upper-left", "center_px": [280, 240], "diameter": 5, "unit": "mm" }
  ],
  "template": { "padding_mm": 15, "mirror_for_wall": true }
}
```

## Fields

| Path | Contract |
| --- | --- |
| `name` | Non-empty, at most 120 characters. |
| `capture.width_px`, `height_px` | Positive finite image dimensions, at most 100,000 px. |
| `capture.view` | Exactly `mounting_face` in v1. |
| `reference.width`, `height` | Positive; physical result is at most 10,000 mm per dimension. |
| `reference.unit` | `mm` or `in`; normalized to millimetres once at the boundary. |
| `reference.corners_px` | Exactly four convex points: TL, TR, BR, BL. Each must be inside the capture. |
| `holes` | 1–64 uniquely named holes. Centers must be inside the capture. |
| `holes[].diameter` | Positive, no more than 100 mm after conversion. |
| `outline_px` | Optional 3–128 point object outline; used for bounds and the mirror axis. |
| `template.padding_mm` | Optional 0–1,000 mm; default 15. |
| `template.mirror_for_wall` | Optional boolean; default `true`. |

Coordinates refer to intrinsic image pixels, not the displayed CSS size. `outline_px` may be omitted when only the relative hole pattern matters; the report then records that its bounds came from hole extents.

## Compatibility

Readers must reject an unknown `format_version`. Additive schema changes require a new version rather than silently changing v1. The browser Studio and CLI both pass this same public object to `compileProject`.
