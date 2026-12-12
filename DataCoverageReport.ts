/**
 * DataCoverageReport – honest metrics for Andimeshk map fidelity (Phase 3)
 */
export interface LayerCoverage {
  name: string;
  source: string;
  license: string;
  count: number;
  notes: string;
}

export interface DataCoverageSnapshot {
  generatedAt: string;
  bbox: string;
  layers: LayerCoverage[];
  realBuildingCount: number;
  proceduralBuildingNote: string;
  validation: { landmark: string; osmLat: number; osmLon: number; note: string }[];
}

/** Static baseline from project extract; update when import-footprints merges new data */
export function getDataCoverageSnapshot(realBuildingCountFromJson?: number): DataCoverageSnapshot {
  const real = realBuildingCountFromJson ?? 116;
  return {
    generatedAt: new Date().toISOString(),
    bbox: '32.435–32.478°N, 48.325–48.378°E',
    layers: [
      {
        name: 'Roads (OSM)',
        source: 'OpenStreetMap extract',
        license: 'ODbL-1.0',
        count: 1620,
        notes: 'Arterials + residential used by RoadNetwork & traffic',
      },
      {
        name: 'Buildings (OSM footprints)',
        source: 'OpenStreetMap',
        license: 'ODbL-1.0',
        count: real,
        notes: 'Real footprints only; remainder of city blocks use procedural fill (documented gap)',
      },
      {
        name: 'Elevation',
        source: 'SRTM',
        license: 'Public Domain (US Gov)',
        count: 1,
        notes: 'Sampled DEM for terrain height',
      },
    ],
    realBuildingCount: real,
    proceduralBuildingNote:
      'Largest fidelity gap: most buildings outside the 116 real footprints are still procedural. Phase 3 importer merges additional open footprints when available.',
    validation: [
      { landmark: 'میدان آزادگان (Azadegan Sq)', osmLat: 32.4631, osmLon: 48.3504, note: 'Mission target' },
      { landmark: 'ایستگاه راه‌آهن', osmLat: 32.45379, osmLon: 48.35221, note: 'Railway challenge' },
      { landmark: 'بلوار انقلاب / مسیر سد دز', osmLat: 32.47655, osmLon: 48.34997, note: 'Northern sprint' },
    ],
  };
}
