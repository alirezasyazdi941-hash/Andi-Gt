# 002 – Prohibit Google Maps / Earth / 3D Tiles

## Capability
City base map, buildings, elevation.

## Internal
OSM extract + SRTM already in pipeline.

## Build vs buy
External Google APIs or scraped tiles are forbidden by product policy (license, ToS, and academic integrity).

## Decision
OSM (ODbL) + public DEM only. Overpass with local fallback. No Google-derived assets.
