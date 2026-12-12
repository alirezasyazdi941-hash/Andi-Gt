import * as THREE from 'three';
import { CityDemGrid } from './CityDataLoader';
import { GeographicProjection } from './GeographicProjection';

/**
 * Loads and samples Andimeshk's real SRTM Digital Elevation Model (136.25m - 160.23m ASL)
 * normalized around central Andimeshk (~145m) so urban slopes rise gently toward the
 * northern Zagros foothills while keeping streets smooth and drivable.
 */
export class TerrainLoader {
  private readonly dem: CityDemGrid;
  private readonly projection: GeographicProjection;
  private readonly baseElevation: number;
  private readonly elevationScale: number;

  constructor(
    dem: CityDemGrid,
    projection: GeographicProjection,
    elevationScale = 0.55
  ) {
    this.dem = dem;
    this.projection = projection;
    this.elevationScale = elevationScale;
    this.baseElevation = this.sampleRawElevation(
      projection.originLat,
      projection.originLon
    );
  }

  public sampleRawElevation(lat: number, lon: number): number {
    const { rows, cols, minLat, maxLat, minLon, maxLon, elevations } = this.dem;
    const u = THREE.MathUtils.clamp((lon - minLon) / (maxLon - minLon), 0, 1);
    const v = THREE.MathUtils.clamp((lat - minLat) / (maxLat - minLat), 0, 1);

    const gx = u * (cols - 1);
    const gy = v * (rows - 1);
    const c0 = Math.floor(gx);
    const r0 = Math.floor(gy);
    const c1 = Math.min(cols - 1, c0 + 1);
    const r1 = Math.min(rows - 1, r0 + 1);
    const fx = gx - c0;
    const fy = gy - r0;

    const e00 = elevations[r0 * cols + c0] ?? 145;
    const e10 = elevations[r0 * cols + c1] ?? 145;
    const e01 = elevations[r1 * cols + c0] ?? 145;
    const e11 = elevations[r1 * cols + c1] ?? 145;

    const ex0 = e00 + (e10 - e00) * fx;
    const ex1 = e01 + (e11 - e01) * fx;
    return ex0 + (ex1 - ex0) * fy;
  }

  /**
   * Returns world Y height in meters at (x, z) relative to central Andimeshk.
   */
  public getHeightAt(x: number, z: number): number {
    const { lat, lon } = this.projection.unproject(x, z);
    const raw = this.sampleRawElevation(lat, lon);
    // Gentle foothills outside the core bounds to the North (-Z)
    let foothill = 0;
    if (z < -2200) {
      const dist = (-2200 - z) * 0.001;
      foothill = Math.min(180, dist * dist * 16);
    }
    return (raw - this.baseElevation) * this.elevationScale + foothill;
  }

  /**
   * Builds a terrain patch geometry for a city sector (with slightly depressed base
   * so asphalt roads at y + 0.04 never Z-fight).
   */
  public createSectorTerrainGeometry(
    centerX: number,
    centerZ: number,
    size: number,
    segments = 6
  ): THREE.BufferGeometry {
    const geo = new THREE.PlaneGeometry(size, size, segments, segments);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const wx = centerX + pos.getX(i);
      const wz = centerZ + pos.getZ(i);
      pos.setY(i, this.getHeightAt(wx, wz));
    }
    geo.computeVertexNormals();
    return geo;
  }
}
