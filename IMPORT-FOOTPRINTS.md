# import-footprints

Offline tool (Phase 3) to read open-licensed building footprints, clip to Andimeshk bbox
(32.435–32.478°N, 48.325–48.378°E), dedupe against existing OSM buildings, and write
`andimeshk_core.json`.

## Coverage check (required before claiming data)

Before using any dataset, verify actual coverage for Iran / Khuzestan:

| Source | Iran coverage | License | Status |
|--------|---------------|---------|--------|
| OSM buildings (Overpass / Geofabrik) | Partial; Andimeshk currently sparse | ODbL | Primary |
| Microsoft Global ML Building Footprints | Check release index for IR tiles | ODbL-compatible terms per MS release notes | Evaluate offline |
| Google Open Buildings | **Do not use** if license or ToS conflicts; project forbids Google-derived map data | — | **Forbidden by project policy** |

## Usage

```bash
node import-footprints.mjs --help
```

Implementation ships as a minimal stub until a verified open footprint file is provided.
