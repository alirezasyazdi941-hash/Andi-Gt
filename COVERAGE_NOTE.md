# Footprint coverage notes (2026-12-12)

## Microsoft Global ML Building Footprints
- License: CDLA Permissive 2.0 (compatible with commercial/academic use + attribution)
- Iran tiles downloaded for quadkeys around Andimeshk (123002322, 123020100, …)
- Inspected tile extents did **not** intersect the project bbox (32.435–32.478°N, 48.325–48.378°E)
  with usable dense urban coverage (nearest tile data ends ~32.42°N / ~48.15°E).
- Therefore MS data is **not claimed** as Andimeshk coverage for this release.

## OpenStreetMap buildings
- 116 real building footprints already in `andimeshk_core.json` (ODbL).
- Exported to `andimeshk_osm_buildings.geojson` for importer acceptance tests.

## Next data sources to try
- Geofabrik Iran extract + `osmium` / Overpass when endpoints are healthy
- Overture Maps buildings theme (check license terms before merge)
