import * as THREE from 'three';
import { RawRoadWay } from './CityDataLoader';
import { GeographicProjection } from './GeographicProjection';
import { TerrainLoader } from './TerrainLoader';

export type RoadTier = 'trunk' | 'primary' | 'secondary' | 'tertiary' | 'residential' | 'service' | 'footway';

export interface RoadSegment {
  id: number;
  wayId: number;
  name: string;
  tier: RoadTier;
  width: number;
  oneway: boolean;
  ax: number;
  az: number;
  bx: number;
  bz: number;
  length: number;
  dirX: number;
  dirZ: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface NavNode {
  id: string;
  x: number;
  z: number;
  edges: { to: string; weight: number; roadName: string }[];
}

export interface RoadNetworkStats {
  totalSegments: number;
  namedStreets: number;
  navNodes: number;
}

export function classifyRoadTier(hw: string): RoadTier {
  if (hw === 'trunk' || hw === 'trunk_link' || hw === 'motorway') return 'trunk';
  if (hw === 'primary' || hw === 'primary_link') return 'primary';
  if (hw === 'secondary' || hw === 'secondary_link') return 'secondary';
  if (hw === 'tertiary' || hw === 'tertiary_link') return 'tertiary';
  if (hw === 'residential' || hw === 'living_street' || hw === 'unclassified') return 'residential';
  if (hw === 'service' || hw === 'track') return 'service';
  return 'footway';
}

export function computeRoadWidth(hw: string, lanes: number, explicitWidth: number): number {
  if (explicitWidth >= 3 && explicitWidth <= 36) return explicitWidth;
  if (lanes >= 2 && lanes <= 8) {
    const tier = classifyRoadTier(hw);
    if (tier === 'trunk' || tier === 'primary') return Math.max(12, lanes * 3.6 + 2);
    return lanes * 3.4;
  }
  switch (classifyRoadTier(hw)) {
    case 'trunk':
      return 18;
    case 'primary':
      return 15;
    case 'secondary':
      return 12.5;
    case 'tertiary':
      return 10;
    case 'residential':
      return 7.5;
    case 'service':
      return 5.2;
    case 'footway':
      return 3.0;
  }
}

/**
 * Spatial road network built from real OpenStreetMap ways of Andimeshk.
 * Provides fast spatial road lookups, street-name queries, A* navigation graph,
 * and ribbon geometry generation per sector.
 */
export class RoadNetwork {
  public readonly segments: RoadSegment[] = [];
  private readonly cellSize = 100;
  private readonly grid = new Map<string, RoadSegment[]>();
  private readonly navGraph = new Map<string, NavNode>();
  private nextSegId = 1;

  constructor(
    rawRoads: RawRoadWay[],
    private readonly projection: GeographicProjection,
    private readonly terrain: TerrainLoader
  ) {
    this.ingestRoads(rawRoads);
  }

  public ingestRoads(rawRoads: RawRoadWay[]): RoadSegment[] {
    const added: RoadSegment[] = [];
    for (const road of rawRoads) {
      const tier = classifyRoadTier(road.hw);
      const width = computeRoadWidth(road.hw, road.lanes, road.width);
      const worldPts = road.pts.map(([lat, lon]) => this.projection.project(lat, lon));

      for (let i = 0; i < worldPts.length - 1; i++) {
        const a = worldPts[i];
        const b = worldPts[i + 1];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len = Math.hypot(dx, dz);
        if (len < 0.5) continue;

        const seg: RoadSegment = {
          id: this.nextSegId++,
          wayId: road.id,
          name: road.name,
          tier,
          width,
          oneway: road.oneway === 1,
          ax: a.x,
          az: a.z,
          bx: b.x,
          bz: b.z,
          length: len,
          dirX: dx / len,
          dirZ: dz / len,
          minX: Math.min(a.x, b.x) - width,
          maxX: Math.max(a.x, b.x) + width,
          minZ: Math.min(a.z, b.z) - width,
          maxZ: Math.max(a.z, b.z) + width,
        };
        this.segments.push(seg);
        added.push(seg);
        this.indexSegment(seg);

        if (tier !== 'footway') {
          this.addNavEdge(seg);
        }
      }
    }
    return added;
  }

  private indexSegment(seg: RoadSegment): void {
    const cMinX = Math.floor(seg.minX / this.cellSize);
    const cMaxX = Math.floor(seg.maxX / this.cellSize);
    const cMinZ = Math.floor(seg.minZ / this.cellSize);
    const cMaxZ = Math.floor(seg.maxZ / this.cellSize);

    for (let cx = cMinX; cx <= cMaxX; cx++) {
      for (let cz = cMinZ; cz <= cMaxZ; cz++) {
        const key = `${cx},${cz}`;
        let bucket = this.grid.get(key);
        if (!bucket) {
          bucket = [];
          this.grid.set(key, bucket);
        }
        bucket.push(seg);
      }
    }
  }

  private nodeKey(x: number, z: number): string {
    // Snap intersections within 2.5m so OSM ways cleanly join
    return `${Math.round(x / 2.5)}_${Math.round(z / 2.5)}`;
  }

  private addNavEdge(seg: RoadSegment): void {
    const kA = this.nodeKey(seg.ax, seg.az);
    const kB = this.nodeKey(seg.bx, seg.bz);
    if (kA === kB) return;

    let nA = this.navGraph.get(kA);
    if (!nA) {
      nA = { id: kA, x: seg.ax, z: seg.az, edges: [] };
      this.navGraph.set(kA, nA);
    }
    let nB = this.navGraph.get(kB);
    if (!nB) {
      nB = { id: kB, x: seg.bx, z: seg.bz, edges: [] };
      this.navGraph.set(kB, nB);
    }

    // Prefer major roads in pathfinding weight
    const tierFactor =
      seg.tier === 'trunk' || seg.tier === 'primary'
        ? 0.72
        : seg.tier === 'secondary'
          ? 0.85
          : seg.tier === 'tertiary'
            ? 0.95
            : 1.15;
    const w = seg.length * tierFactor;
    nA.edges.push({ to: kB, weight: w, roadName: seg.name });
    nB.edges.push({ to: kA, weight: w * (seg.oneway ? 1.8 : 1.0), roadName: seg.name });
  }

  public querySegmentsInBounds(
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number
  ): RoadSegment[] {
    const cMinX = Math.floor(minX / this.cellSize);
    const cMaxX = Math.floor(maxX / this.cellSize);
    const cMinZ = Math.floor(minZ / this.cellSize);
    const cMaxZ = Math.floor(maxZ / this.cellSize);

    const seen = new Set<number>();
    const result: RoadSegment[] = [];
    for (let cx = cMinX; cx <= cMaxX; cx++) {
      for (let cz = cMinZ; cz <= cMaxZ; cz++) {
        const bucket = this.grid.get(`${cx},${cz}`);
        if (!bucket) continue;
        for (const seg of bucket) {
          if (seen.has(seg.id)) continue;
          if (seg.maxX < minX || seg.minX > maxX || seg.maxZ < minZ || seg.minZ > maxZ) {
            continue;
          }
          seen.add(seg.id);
          result.push(seg);
        }
      }
    }
    return result;
  }

  public findNearestRoad(
    x: number,
    z: number,
    maxDist = 55
  ): { segment: RoadSegment; distance: number; projX: number; projZ: number } | null {
    const candidates = this.querySegmentsInBounds(
      x - maxDist,
      x + maxDist,
      z - maxDist,
      z + maxDist
    );
    let best: RoadSegment | null = null;
    let bestDist = maxDist;
    let bestPx = x;
    let bestPz = z;

    for (const seg of candidates) {
      if (seg.tier === 'footway') continue;
      const vx = seg.bx - seg.ax;
      const vz = seg.bz - seg.az;
      const wx = x - seg.ax;
      const wz = z - seg.az;
      const lenSq = vx * vx + vz * vz;
      if (lenSq < 0.01) continue;
      const t = THREE.MathUtils.clamp((wx * vx + wz * vz) / lenSq, 0, 1);
      const px = seg.ax + t * vx;
      const pz = seg.az + t * vz;
      const d = Math.hypot(x - px, z - pz);
      // Slight bias toward named or major roads when overlapping
      const effectiveD = seg.name ? d : d + 1.5;
      if (effectiveD < bestDist) {
        bestDist = effectiveD;
        best = seg;
        bestPx = px;
        bestPz = pz;
      }
    }
    return best ? { segment: best, distance: bestDist, projX: bestPx, projZ: bestPz } : null;
  }

  public isPointNearAnyRoad(x: number, z: number, extraMargin = 3.0): boolean {
    const candidates = this.querySegmentsInBounds(x - 24, x + 24, z - 24, z + 24);
    for (const seg of candidates) {
      const vx = seg.bx - seg.ax;
      const vz = seg.bz - seg.az;
      const lenSq = vx * vx + vz * vz;
      if (lenSq < 0.01) continue;
      const t = THREE.MathUtils.clamp(((x - seg.ax) * vx + (z - seg.az) * vz) / lenSq, 0, 1);
      const px = seg.ax + t * vx;
      const pz = seg.az + t * vz;
      const d = Math.hypot(x - px, z - pz);
      if (d < seg.width * 0.5 + extraMargin) return true;
    }
    return false;
  }

  public findNearestNavNode(x: number, z: number): NavNode | null {
    let best: NavNode | null = null;
    let bestD = Infinity;
    for (const node of this.navGraph.values()) {
      const d = (node.x - x) ** 2 + (node.z - z) ** 2;
      if (d < bestD) {
        bestD = d;
        best = node;
      }
    }
    return best;
  }

  public computeRoute(
    startX: number,
    startZ: number,
    endX: number,
    endZ: number
  ): { points: { x: number; z: number }[]; totalDistance: number } | null {
    const start = this.findNearestNavNode(startX, startZ);
    const goal = this.findNearestNavNode(endX, endZ);
    if (!start || !goal) return null;

    const open = new Set<string>([start.id]);
    const cameFrom = new Map<string, string>();
    const gScore = new Map<string, number>([[start.id, 0]]);
    const fScore = new Map<string, number>([
      [start.id, Math.hypot(goal.x - start.x, goal.z - start.z)],
    ]);

    let iterations = 0;
    while (open.size > 0 && iterations < 8000) {
      iterations++;
      let currentId = '';
      let lowestF = Infinity;
      for (const id of open) {
        const f = fScore.get(id) ?? Infinity;
        if (f < lowestF) {
          lowestF = f;
          currentId = id;
        }
      }
      if (currentId === goal.id) {
        const pts: { x: number; z: number }[] = [];
        let curr: string | undefined = currentId;
        while (curr) {
          const node = this.navGraph.get(curr);
          if (node) pts.push({ x: node.x, z: node.z });
          curr = cameFrom.get(curr);
        }
        pts.reverse();
        let dist = 0;
        for (let i = 1; i < pts.length; i++) {
          dist += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
        }
        return { points: pts, totalDistance: dist };
      }

      open.delete(currentId);
      const currNode = this.navGraph.get(currentId);
      if (!currNode) continue;

      const currG = gScore.get(currentId) ?? Infinity;
      for (const edge of currNode.edges) {
        const tentativeG = currG + edge.weight;
        if (tentativeG < (gScore.get(edge.to) ?? Infinity)) {
          cameFrom.set(edge.to, currentId);
          gScore.set(edge.to, tentativeG);
          const nextNode = this.navGraph.get(edge.to)!;
          fScore.set(
            edge.to,
            tentativeG + Math.hypot(goal.x - nextNode.x, goal.z - nextNode.z)
          );
          open.add(edge.to);
        }
      }
    }
    return null;
  }

  /**
   * Builds merged asphalt road surface + curb/sidewalk + dashed lane-line geometries for a sector.
   */
  public buildSectorRoadGeometries(
    sectorMinX: number,
    sectorMaxX: number,
    sectorMinZ: number,
    sectorMaxZ: number,
    includeMarkings: boolean
  ): {
    asphalt: THREE.BufferGeometry | null;
    sidewalk: THREE.BufferGeometry | null;
    markings: THREE.BufferGeometry | null;
  } {
    const cx = (sectorMinX + sectorMaxX) * 0.5;
    const cz = (sectorMinZ + sectorMaxZ) * 0.5;
    const segs = this.querySegmentsInBounds(sectorMinX, sectorMaxX, sectorMinZ, sectorMaxZ);

    const asphaltPos: number[] = [];
    const asphaltNorm: number[] = [];
    const asphaltUv: number[] = [];
    const asphaltIdx: number[] = [];

    const sidePos: number[] = [];
    const sideNorm: number[] = [];
    const sideUv: number[] = [];
    const sideIdx: number[] = [];

    const markPos: number[] = [];
    const markNorm: number[] = [];
    const markUv: number[] = [];
    const markIdx: number[] = [];

    const pushQuad = (
      posArr: number[],
      normArr: number[],
      uvArr: number[],
      idxArr: number[],
      x0: number,
      y0: number,
      z0: number,
      x1: number,
      y1: number,
      z1: number,
      x2: number,
      y2: number,
      z2: number,
      x3: number,
      y3: number,
      z3: number,
      uScale: number,
      vScale: number
    ) => {
      const base = posArr.length / 3;
      posArr.push(x0, y0, z0, x1, y1, z1, x2, y2, z2, x3, y3, z3);
      normArr.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
      uvArr.push(0, 0, uScale, 0, uScale, vScale, 0, vScale);
      idxArr.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };

    for (const seg of segs) {
      // Assign each segment strictly to the sector containing its midpoint to avoid duplicate overlapping meshes
      const midX = (seg.ax + seg.bx) * 0.5;
      const midZ = (seg.az + seg.bz) * 0.5;
      if (midX < sectorMinX || midX >= sectorMaxX || midZ < sectorMinZ || midZ >= sectorMaxZ) {
        continue;
      }

      const nx = -seg.dirZ;
      const nz = seg.dirX;
      const halfW = seg.width * 0.5;
      const ext = Math.min(halfW * 0.45, 2.2); // Overlap joints slightly at intersections

      const ax = seg.ax - seg.dirX * ext;
      const az = seg.az - seg.dirZ * ext;
      const bx = seg.bx + seg.dirX * ext;
      const bz = seg.bz + seg.dirZ * ext;

      // Elevation offset by tier so major boulevards cleanly overlap minor alleys without z-fighting
      const tierLift =
        seg.tier === 'trunk'
          ? 0.085
          : seg.tier === 'primary'
            ? 0.075
            : seg.tier === 'secondary'
              ? 0.065
              : seg.tier === 'tertiary'
                ? 0.055
                : seg.tier === 'residential'
                  ? 0.045
                  : 0.035;

      const yA = this.terrain.getHeightAt(ax, az) + tierLift;
      const yB = this.terrain.getHeightAt(bx, bz) + tierLift;

      // Sidewalk/curb strip under & slightly wider than asphalt for street tiers
      if (seg.tier !== 'footway' && seg.tier !== 'service') {
        const curbW = halfW + 1.8;
        const cyA = yA - 0.025;
        const cyB = yB - 0.025;
        pushQuad(
          sidePos,
          sideNorm,
          sideUv,
          sideIdx,
          ax - nx * curbW - cx,
          cyA,
          az - nz * curbW - cz,
          ax + nx * curbW - cx,
          cyA,
          az + nz * curbW - cz,
          bx + nx * curbW - cx,
          cyB,
          bz + nz * curbW - cz,
          bx - nx * curbW - cx,
          cyB,
          bz - nz * curbW - cz,
          curbW * 0.25,
          seg.length * 0.15
        );
      }

      pushQuad(
        asphaltPos,
        asphaltNorm,
        asphaltUv,
        asphaltIdx,
        ax - nx * halfW - cx,
        yA,
        az - nz * halfW - cz,
        ax + nx * halfW - cx,
        yA,
        az + nz * halfW - cz,
        bx + nx * halfW - cx,
        yB,
        bz + nz * halfW - cz,
        bx - nx * halfW - cx,
        yB,
        bz - nz * halfW - cz,
        seg.width * 0.12,
        seg.length * 0.12
      );

      // Centerline markings for collector & arterial roads
      if (
        includeMarkings &&
        (seg.tier === 'trunk' ||
          seg.tier === 'primary' ||
          seg.tier === 'secondary' ||
          seg.tier === 'tertiary') &&
        seg.length > 6
      ) {
        const dashLen = 3.2;
        const gapLen = 3.4;
        const step = dashLen + gapLen;
        const markW = seg.tier === 'trunk' || seg.tier === 'primary' ? 0.16 : 0.12;
        for (let d = 1.5; d + dashLen < seg.length - 1.5; d += step) {
          const sx = seg.ax + seg.dirX * d;
          const sz = seg.az + seg.dirZ * d;
          const ex = seg.ax + seg.dirX * (d + dashLen);
          const ez = seg.az + seg.dirZ * (d + dashLen);
          const myA = this.terrain.getHeightAt(sx, sz) + tierLift + 0.014;
          const myB = this.terrain.getHeightAt(ex, ez) + tierLift + 0.014;
          pushQuad(
            markPos,
            markNorm,
            markUv,
            markIdx,
            sx - nx * markW - cx,
            myA,
            sz - nz * markW - cz,
            sx + nx * markW - cx,
            myA,
            sz + nz * markW - cz,
            ex + nx * markW - cx,
            myB,
            ez + nz * markW - cz,
            ex - nx * markW - cx,
            myB,
            ez - nz * markW - cz,
            1,
            1
          );
        }
      }
    }

    const toGeo = (p: number[], n: number[], u: number[], idx: number[]) => {
      if (p.length === 0) return null;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
      g.setIndex(idx);
      g.computeBoundingSphere();
      return g;
    };

    return {
      asphalt: toGeo(asphaltPos, asphaltNorm, asphaltUv, asphaltIdx),
      sidewalk: toGeo(sidePos, sideNorm, sideUv, sideIdx),
      markings: toGeo(markPos, markNorm, markUv, markIdx),
    };
  }

  public getStats(): RoadNetworkStats {
    const names = new Set<string>();
    for (const s of this.segments) {
      if (s.name) names.add(s.name);
    }
    return {
      totalSegments: this.segments.length,
      namedStreets: names.size,
      navNodes: this.navGraph.size,
    };
  }
}
