export interface GeoCoord {
  lat: number;
  lon: number;
}

export interface WorldPoint {
  x: number;
  z: number;
}

/**
 * Local tangent-plane projection centered on Andimeshk, Khuzestan, Iran.
 * +X = East, -Z = North, +Y = Up (Three.js right-handed coordinate space).
 */
export class GeographicProjection {
  public readonly originLat: number;
  public readonly originLon: number;
  private readonly metersPerDegLat: number;
  private readonly metersPerDegLon: number;

  constructor(originLat = 32.4562, originLon = 48.3532) {
    this.originLat = originLat;
    this.originLon = originLon;
    const latRad = (originLat * Math.PI) / 180;
    // WGS84 meridional & parallel arc lengths at origin latitude
    this.metersPerDegLat =
      111132.92 -
      559.82 * Math.cos(2 * latRad) +
      1.175 * Math.cos(4 * latRad);
    this.metersPerDegLon =
      111412.84 * Math.cos(latRad) - 93.5 * Math.cos(3 * latRad);
  }

  public project(lat: number, lon: number): WorldPoint {
    const x = (lon - this.originLon) * this.metersPerDegLon;
    const z = -(lat - this.originLat) * this.metersPerDegLat;
    return { x, z };
  }

  public unproject(x: number, z: number): GeoCoord {
    const lon = this.originLon + x / this.metersPerDegLon;
    const lat = this.originLat - z / this.metersPerDegLat;
    return { lat, lon };
  }

  public distanceMeters(a: GeoCoord, b: GeoCoord): number {
    const p1 = this.project(a.lat, a.lon);
    const p2 = this.project(b.lat, b.lon);
    return Math.hypot(p2.x - p1.x, p2.z - p1.z);
  }
}
