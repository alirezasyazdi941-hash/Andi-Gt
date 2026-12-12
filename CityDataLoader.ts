import coreCityData from './andimeshk_core.json';
import { GeographicProjection } from './GeographicProjection';

export interface RawRoadWay {
  id: number;
  hw: string;
  name: string;
  oneway: number;
  lanes: number;
  width: number;
  pts: [number, number][];
}

export interface RawBuildingWay {
  id: number;
  type: string;
  name: string;
  levels: number;
  height: number;
  pts: [number, number][];
}

export interface RawAreaWay {
  id: number;
  kind: string;
  name: string;
  pts: [number, number][];
}

export interface RawRailwayWay {
  id: number;
  rw: string;
  name: string;
  pts: [number, number][];
}

export interface RawLandmark {
  id: number;
  name: string;
  en: string;
  kind: string;
  lat: number;
  lon: number;
}

export interface CityDemGrid {
  rows: number;
  cols: number;
  minLat: number;
  maxLat: number;
  minLon: number;
  maxLon: number;
  elevations: number[];
}

export interface CityDataset {
  meta: {
    city: string;
    province: string;
    country: string;
    source: string;
    fetchedAt: string;
    bounds: { minLat: number; maxLat: number; minLon: number; maxLon: number };
    origin: { lat: number; lon: number };
  };
  dem: CityDemGrid;
  roads: RawRoadWay[];
  buildings: RawBuildingWay[];
  areas: RawAreaWay[];
  railways: RawRailwayWay[];
  landmarks: RawLandmark[];
}

export interface MapProviderConfig {
  overpassEndpoint: string;
  enableLiveExpansion: boolean;
}

export interface DataCoverageReport {
  city: string;
  source: string;
  roadSegments: number;
  namedRoads: number;
  osmBuildings: number;
  proceduralFillActive: boolean;
  parksAndZones: number;
  railways: number;
  landmarks: number;
  demPoints: number;
  expandedSectorsFetched: number;
}

const DEFAULT_PROVIDER: MapProviderConfig = {
  overpassEndpoint: 'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  enableLiveExpansion: true,
};

/**
 * Provider-abstracted geospatial city loader.
 * Boots immediately from the verified bundled Andimeshk OSM + SRTM DEM snapshot
 * and optionally streams outer sectors live from a configurable Overpass provider.
 */
export class CityDataLoader {
  private dataset: CityDataset;
  private config: MapProviderConfig;
  private fetchedExpansionKeys = new Set<string>();
  private inFlightKeys = new Set<string>();
  private expandedCount = 0;

  constructor(config: Partial<MapProviderConfig> = {}) {
    this.config = { ...DEFAULT_PROVIDER, ...config };
    this.dataset = coreCityData as unknown as CityDataset;
  }

  public getCoreDataset(): CityDataset {
    return this.dataset;
  }

  public getCoverageReport(): DataCoverageReport {
    const namedSet = new Set<string>();
    for (const r of this.dataset.roads) {
      if (r.name) namedSet.add(r.name);
    }
    return {
      city: `${this.dataset.meta.city}, ${this.dataset.meta.province}`,
      source: this.dataset.meta.source,
      roadSegments: this.dataset.roads.length,
      namedRoads: namedSet.size,
      osmBuildings: this.dataset.buildings.length,
      proceduralFillActive: true,
      parksAndZones: this.dataset.areas.length,
      railways: this.dataset.railways.length,
      landmarks: this.dataset.landmarks.length,
      demPoints: this.dataset.dem.elevations.length,
      expandedSectorsFetched: this.expandedCount,
    };
  }

  public isInsideCoreBounds(lat: number, lon: number): boolean {
    const b = this.dataset.meta.bounds;
    return lat >= b.minLat && lat <= b.maxLat && lon >= b.minLon && lon <= b.maxLon;
  }

  /**
   * Streams an outer geographic tile from the configured Overpass API provider
   * when the player drives beyond the bundled 4.8km x 5.0km Andimeshk core.
   */
  public async tryFetchExpansionTile(
    worldX: number,
    worldZ: number,
    projection: GeographicProjection
  ): Promise<{ roads: RawRoadWay[]; buildings: RawBuildingWay[] } | null> {
    if (!this.config.enableLiveExpansion) return null;
    const coord = projection.unproject(worldX, worldZ);
    if (this.isInsideCoreBounds(coord.lat, coord.lon)) return null;

    const tileLat = Math.floor(coord.lat * 100) / 100;
    const tileLon = Math.floor(coord.lon * 100) / 100;
    const key = `${tileLat.toFixed(2)}_${tileLon.toFixed(2)}`;
    if (this.fetchedExpansionKeys.has(key) || this.inFlightKeys.has(key)) {
      return null;
    }

    this.inFlightKeys.add(key);
    try {
      const minLat = tileLat - 0.002;
      const maxLat = tileLat + 0.012;
      const minLon = tileLon - 0.002;
      const maxLon = tileLon + 0.012;
      const query = `[out:json][timeout:12];(way["highway"](${minLat},${minLon},${maxLat},${maxLon});way["building"](${minLat},${minLon},${maxLat},${maxLon}););out body;>;out skel qt;`;

      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 9000);
      const res = await fetch(this.config.overpassEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });
      window.clearTimeout(timeout);

      if (!res.ok) {
        this.fetchedExpansionKeys.add(key);
        return null;
      }
      const json = await res.json();
      const nodes = new Map<number, { lat: number; lon: number }>();
      for (const el of json.elements || []) {
        if (el.type === 'node') {
          nodes.set(el.id, { lat: el.lat, lon: el.lon });
        }
      }
      const roads: RawRoadWay[] = [];
      const buildings: RawBuildingWay[] = [];
      for (const el of json.elements || []) {
        if (el.type !== 'way' || !Array.isArray(el.nodes)) continue;
        const pts: [number, number][] = [];
        for (const nid of el.nodes) {
          const n = nodes.get(nid);
          if (n) pts.push([n.lat, n.lon]);
        }
        if (pts.length < 2) continue;
        const t = el.tags || {};
        if (t.highway) {
          roads.push({
            id: el.id,
            hw: t.highway,
            name: t.name || '',
            oneway: t.oneway === 'yes' ? 1 : 0,
            lanes: parseInt(t.lanes || '0', 10) || 0,
            width: parseFloat(t.width || '0') || 0,
            pts,
          });
        } else if (t.building && pts.length >= 3) {
          buildings.push({
            id: el.id,
            type: t.building,
            name: t.name || '',
            levels: parseInt(t['building:levels'] || '0', 10) || 0,
            height: parseFloat(t.height || '0') || 0,
            pts,
          });
        }
      }

      this.fetchedExpansionKeys.add(key);
      this.expandedCount++;
      return { roads, buildings };
    } catch {
      this.fetchedExpansionKeys.add(key);
      return null;
    } finally {
      this.inFlightKeys.delete(key);
    }
  }
}
