import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RawBuildingWay } from './CityDataLoader';
import { GeographicProjection } from './GeographicProjection';
import { RoadNetwork } from './RoadNetwork';
import { TerrainLoader } from './TerrainLoader';

export interface BuildingCollider {
  id: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  cx: number;
  cz: number;
  halfW: number;
  halfD: number;
  rotY: number;
}

interface ParsedFootprint {
  id: number;
  cx: number;
  cz: number;
  ptsLocal: { x: number; z: number }[];
  height: number;
  levels: number;
  variant: 0 | 1 | 2;
  isRealOsm: boolean;
  isCommercialStreet: boolean;
  facingDirX: number;
  facingDirZ: number;
  collider: BuildingCollider;
}

function hash2D(x: number, z: number): number {
  const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

/**
 * Generates hybrid real OSM + procedural Iranian Khuzestan houses and commercial buildings:
 * - Multi-story commercial facades with glowing Persian shopfront signs & awnings
 * - Residential houses with perimeter brick courtyard walls & parking gates
 * - Rooftop parapet walls, water tanks, evaporative AC units, and stairwells
 */
export class BuildingGenerator {
  private readonly cellSize = 100;
  private readonly osmBuildingsByCell = new Map<string, ParsedFootprint[]>();
  private readonly colliderGrid = new Map<string, BuildingCollider[]>();
  private nextProcId = 9000000;

  constructor(
    rawBuildings: RawBuildingWay[],
    private readonly projection: GeographicProjection,
    private readonly terrain: TerrainLoader,
    private readonly roadNetwork: RoadNetwork
  ) {
    this.ingestOsmBuildings(rawBuildings);
  }

  public ingestOsmBuildings(rawBuildings: RawBuildingWay[]): void {
    for (const b of rawBuildings) {
      if (b.pts.length < 3) continue;
      const worldPts = b.pts.map(([lat, lon]) => this.projection.project(lat, lon));
      let cx = 0;
      let cz = 0;
      for (const p of worldPts) {
        cx += p.x;
        cz += p.z;
      }
      cx /= worldPts.length;
      cz /= worldPts.length;

      let minX = Infinity,
        maxX = -Infinity,
        minZ = Infinity,
        maxZ = -Infinity;
      const ptsLocal = worldPts.map((p) => {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.z < minZ) minZ = p.z;
        if (p.z > maxZ) maxZ = p.z;
        return { x: p.x - cx, z: p.z - cz };
      });

      const levels =
        b.levels > 0 ? b.levels : b.type === 'house' ? 1 : b.type === 'school' ? 2 : 3;
      const height = b.height > 2 ? b.height : levels * 3.4 + 0.8;
      const variant = (Math.abs(b.id) % 3) as 0 | 1 | 2;

      const collider: BuildingCollider = {
        id: b.id,
        minX,
        maxX,
        minZ,
        maxZ,
        cx,
        cz,
        halfW: (maxX - minX) * 0.5,
        halfD: (maxZ - minZ) * 0.5,
        rotY: 0,
      };

      const fp: ParsedFootprint = {
        id: b.id,
        cx,
        cz,
        ptsLocal,
        height,
        levels,
        variant,
        isRealOsm: true,
        isCommercialStreet: b.type === 'commercial' || b.type === 'retail',
        facingDirX: 0,
        facingDirZ: 1,
        collider,
      };

      const key = `${Math.floor(cx / this.cellSize)},${Math.floor(cz / this.cellSize)}`;
      let list = this.osmBuildingsByCell.get(key);
      if (!list) {
        list = [];
        this.osmBuildingsByCell.set(key, list);
      }
      list.push(fp);
      this.registerCollider(collider);
    }
  }

  private registerCollider(c: BuildingCollider): void {
    const cMinX = Math.floor(c.minX / this.cellSize);
    const cMaxX = Math.floor(c.maxX / this.cellSize);
    const cMinZ = Math.floor(c.minZ / this.cellSize);
    const cMaxZ = Math.floor(c.maxZ / this.cellSize);
    for (let cx = cMinX; cx <= cMaxX; cx++) {
      for (let cz = cMinZ; cz <= cMaxZ; cz++) {
        const key = `${cx},${cz}`;
        let arr = this.colliderGrid.get(key);
        if (!arr) {
          arr = [];
          this.colliderGrid.set(key, arr);
        }
        arr.push(c);
      }
    }
  }

  public queryCollidersNear(x: number, z: number, radius = 30): BuildingCollider[] {
    const cMinX = Math.floor((x - radius) / this.cellSize);
    const cMaxX = Math.floor((x + radius) / this.cellSize);
    const cMinZ = Math.floor((z - radius) / this.cellSize);
    const cMaxZ = Math.floor((z + radius) / this.cellSize);

    const seen = new Set<number>();
    const out: BuildingCollider[] = [];
    for (let cx = cMinX; cx <= cMaxX; cx++) {
      for (let cz = cMinZ; cz <= cMaxZ; cz++) {
        const arr = this.colliderGrid.get(`${cx},${cz}`);
        if (!arr) continue;
        for (const c of arr) {
          if (seen.has(c.id)) continue;
          seen.add(c.id);
          out.push(c);
        }
      }
    }
    return out;
  }

  private generateProceduralBuildingsForSector(
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    existingColliders: BuildingCollider[]
  ): ParsedFootprint[] {
    const result: ParsedFootprint[] = [];
    const segs = this.roadNetwork.querySegmentsInBounds(minX, maxX, minZ, maxZ);

    for (const seg of segs) {
      if (seg.tier === 'footway' || seg.tier === 'service') continue;
      const midX = (seg.ax + seg.bx) * 0.5;
      const midZ = (seg.az + seg.bz) * 0.5;
      if (midX < minX || midX >= maxX || midZ < minZ || midZ >= maxZ) continue;
      if (seg.length < 18) continue;

      const nx = -seg.dirZ;
      const nz = seg.dirX;
      const rotY = Math.atan2(seg.dirX, seg.dirZ);

      const step = 20;
      for (let d = 10; d < seg.length - 10; d += step) {
        for (const side of [-1, 1]) {
          const seed = hash2D(seg.ax + d * side, seg.az + seg.id);
          if (seed < 0.22) continue;

          const w = 10 + hash2D(d, seg.id * 3 + side) * 7.5;
          const depth = 9 + hash2D(seg.id * 7, d + side) * 6;
          const setback = seg.width * 0.5 + 3.4 + depth * 0.5;

          const bx = seg.ax + seg.dirX * d + nx * side * setback;
          const bz = seg.az + seg.dirZ * d + nz * side * setback;

          const clearRadius = Math.max(w, depth) * 0.56 + 1.4;
          if (this.roadNetwork.isPointNearAnyRoad(bx, bz, clearRadius * 0.68)) continue;

          const c1x = bx + seg.dirX * (w * 0.45) + nx * (depth * 0.45);
          const c1z = bz + seg.dirZ * (w * 0.45) + nz * (depth * 0.45);
          const c2x = bx - seg.dirX * (w * 0.45) - nx * (depth * 0.45);
          const c2z = bz - seg.dirZ * (w * 0.45) - nz * (depth * 0.45);
          if (
            this.roadNetwork.isPointNearAnyRoad(c1x, c1z, 2.0) ||
            this.roadNetwork.isPointNearAnyRoad(c2x, c2z, 2.0)
          ) {
            continue;
          }

          let overlaps = false;
          for (const ex of existingColliders) {
            if (
              Math.abs(ex.cx - bx) < ex.halfW + w * 0.52 &&
              Math.abs(ex.cz - bz) < ex.halfD + depth * 0.52
            ) {
              overlaps = true;
              break;
            }
          }
          if (!overlaps) {
            for (const pr of result) {
              if (Math.hypot(pr.cx - bx, pr.cz - bz) < (w + depth) * 0.48) {
                overlaps = true;
                break;
              }
            }
          }
          if (overlaps) continue;

          const isMain = seg.tier === 'primary' || seg.tier === 'secondary' || seg.tier === 'trunk';
          const levels = isMain
            ? 2 + Math.floor(hash2D(bx, bz) * 4)
            : 1 + Math.floor(hash2D(bx, bz) * 2.2);
          const height = levels * 3.4 + 0.9;
          const variant = Math.floor(hash2D(bz, bx) * 3) as 0 | 1 | 2;

          const hw = w * 0.5;
          const hd = depth * 0.5;
          const cos = Math.cos(rotY);
          const sin = Math.sin(rotY);
          const rotPt = (lx: number, lz: number) => ({
            x: lx * cos + lz * sin,
            z: -lx * sin + lz * cos,
          });
          const ptsLocal = [
            rotPt(-hd, -hw),
            rotPt(hd, -hw),
            rotPt(hd, hw),
            rotPt(-hd, hw),
          ];

          let bMinX = Infinity,
            bMaxX = -Infinity,
            bMinZ = Infinity,
            bMaxZ = -Infinity;
          for (const p of ptsLocal) {
            const wx = bx + p.x;
            const wz = bz + p.z;
            if (wx < bMinX) bMinX = wx;
            if (wx > bMaxX) bMaxX = wx;
            if (wz < bMinZ) bMinZ = wz;
            if (wz > bMaxZ) bMaxZ = wz;
          }

          const id = this.nextProcId++;
          const collider: BuildingCollider = {
            id,
            minX: bMinX,
            maxX: bMaxX,
            minZ: bMinZ,
            maxZ: bMaxZ,
            cx: bx,
            cz: bz,
            halfW: hw,
            halfD: hd,
            rotY,
          };
          this.registerCollider(collider);

          result.push({
            id,
            cx: bx,
            cz: bz,
            ptsLocal,
            height,
            levels,
            variant,
            isRealOsm: false,
            isCommercialStreet: isMain,
            facingDirX: -nx * side,
            facingDirZ: -nz * side,
            collider,
          });
        }
      }
    }
    return result;
  }

  public buildSectorBuildingGeometries(
    sectorMinX: number,
    sectorMaxX: number,
    sectorMinZ: number,
    sectorMaxZ: number,
    detailLevel: 'near' | 'medium' | 'far'
  ): {
    facades: [THREE.BufferGeometry | null, THREE.BufferGeometry | null, THREE.BufferGeometry | null];
    roofs: THREE.BufferGeometry | null;
    courtyards: THREE.BufferGeometry | null;
    shopSigns: THREE.BufferGeometry | null;
  } {
    const scx = (sectorMinX + sectorMaxX) * 0.5;
    const scz = (sectorMinZ + sectorMaxZ) * 0.5;

    const cMinX = Math.floor(sectorMinX / this.cellSize);
    const cMaxX = Math.floor(sectorMaxX / this.cellSize);
    const cMinZ = Math.floor(sectorMinZ / this.cellSize);
    const cMaxZ = Math.floor(sectorMaxZ / this.cellSize);

    const footprints: ParsedFootprint[] = [];
    const seen = new Set<number>();
    for (let cx = cMinX; cx <= cMaxX; cx++) {
      for (let cz = cMinZ; cz <= cMaxZ; cz++) {
        const list = this.osmBuildingsByCell.get(`${cx},${cz}`);
        if (!list) continue;
        for (const fp of list) {
          if (seen.has(fp.id)) continue;
          if (
            fp.cx >= sectorMinX &&
            fp.cx < sectorMaxX &&
            fp.cz >= sectorMinZ &&
            fp.cz < sectorMaxZ
          ) {
            seen.add(fp.id);
            footprints.push(fp);
          }
        }
      }
    }

    const existingColliders = footprints.map((f) => f.collider);
    const procFootprints = this.generateProceduralBuildingsForSector(
      sectorMinX,
      sectorMaxX,
      sectorMinZ,
      sectorMaxZ,
      existingColliders
    );
    const all = [...footprints, ...procFootprints];

    const facadeLists: [THREE.BufferGeometry[], THREE.BufferGeometry[], THREE.BufferGeometry[]] = [
      [],
      [],
      [],
    ];
    const roofList: THREE.BufferGeometry[] = [];
    const courtyardList: THREE.BufferGeometry[] = [];
    const signList: THREE.BufferGeometry[] = [];

    for (const fp of all) {
      if (detailLevel === 'far' && !fp.isRealOsm && fp.height < 8) continue;

      const baseY = this.terrain.getHeightAt(fp.cx, fp.cz) - 0.6;
      const h = fp.height + 0.6;

      const shape = new THREE.Shape();
      shape.moveTo(fp.ptsLocal[0].x, -fp.ptsLocal[0].z);
      for (let i = 1; i < fp.ptsLocal.length; i++) {
        shape.lineTo(fp.ptsLocal[i].x, -fp.ptsLocal[i].z);
      }
      shape.closePath();

      const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
        depth: h,
        bevelEnabled: false,
        steps: 1,
      });
      extrudeGeo.rotateX(-Math.PI / 2);
      const uvAttr = extrudeGeo.attributes.uv;
      const normAttr = extrudeGeo.attributes.normal;
      for (let i = 0; i < uvAttr.count; i++) {
        const ny = Math.abs(normAttr.getY(i));
        if (ny < 0.5) {
          uvAttr.setXY(i, uvAttr.getX(i) / 14, uvAttr.getY(i) / 13.6);
        }
      }
      extrudeGeo.translate(fp.cx - scx, baseY, fp.cz - scz);
      facadeLists[fp.variant].push(extrudeGeo);

      if (detailLevel !== 'far') {
        const roofCap = new THREE.ShapeGeometry(shape);
        roofCap.rotateX(-Math.PI / 2);
        roofCap.translate(fp.cx - scx, baseY + h + 0.03, fp.cz - scz);
        roofList.push(roofCap);

        if (detailLevel === 'near') {
          const bw = Math.max(2.2, fp.collider.halfW * 0.42);
          const bd = Math.max(2.2, fp.collider.halfD * 0.42);

          // Rooftop stairwell penthouse (خرپشته)
          const stairwell = new THREE.BoxGeometry(bw, 1.55, bd);
          stairwell.rotateY(fp.collider.rotY);
          stairwell.translate(fp.cx - scx, baseY + h + 0.77, fp.cz - scz);
          roofList.push(stairwell);

          // Iranian evaporative cooler (کولر آبی) + cylindrical rooftop water tank (تانکر آب)
          const acBox = new THREE.BoxGeometry(1.15, 0.9, 1.15);
          acBox.translate(
            fp.cx - scx + bw * 0.55,
            baseY + h + 0.45,
            fp.cz - scz - bd * 0.4
          );
          roofList.push(acBox);

          const tank = new THREE.CylinderGeometry(0.55, 0.55, 1.35, 10);
          tank.translate(
            fp.cx - scx - bw * 0.55,
            baseY + h + 0.68,
            fp.cz - scz + bd * 0.38
          );
          roofList.push(tank);

          // Front Iranian residential courtyard wall + parking gate OR commercial shop sign
          if (!fp.isRealOsm) {
            const frontDist = fp.collider.halfD + 1.45;
            const fx = fp.cx - scx + fp.facingDirX * frontDist;
            const fz = fp.cz - scz + fp.facingDirZ * frontDist;
            const faceYaw = Math.atan2(fp.facingDirX, fp.facingDirZ);

            if (fp.isCommercialStreet) {
              // Glowing Persian shopfront signboard + shaded awning
              const signW = Math.min(7.5, fp.collider.halfW * 1.5);
              const signGeo = new THREE.BoxGeometry(signW, 1.05, 0.16);
              // Map UV to one of the 4 Persian shop signs
              const signIdx = Math.abs(fp.id) % 4;
              const v0 = 1 - (signIdx + 1) / 4;
              const v1 = 1 - signIdx / 4;
              const sUv = signGeo.attributes.uv;
              for (let k = 0; k < sUv.count; k++) {
                sUv.setY(k, v0 + sUv.getY(k) * (v1 - v0));
              }
              signGeo.rotateY(faceYaw);
              signGeo.translate(
                fp.cx - scx + fp.facingDirX * (fp.collider.halfD + 0.15),
                baseY + 4.15,
                fp.cz - scz + fp.facingDirZ * (fp.collider.halfD + 0.15)
              );
              signList.push(signGeo);
            } else if (fp.levels <= 2) {
              // Residential Iranian brick/stucco courtyard fence & iron parking door
              const wallGeo = new THREE.BoxGeometry(fp.collider.halfW * 1.85, 2.35, 0.28);
              wallGeo.rotateY(faceYaw);
              wallGeo.translate(fx, baseY + 1.55, fz);
              courtyardList.push(wallGeo);
            }
          }
        }
      }
    }

    const mergeSafe = (geos: THREE.BufferGeometry[]) => {
      if (geos.length === 0) return null;
      const clean = geos.map((g) => (g.index ? g.toNonIndexed() : g));
      const merged = mergeGeometries(clean, false);
      geos.forEach((g) => g.dispose());
      clean.forEach((g) => g.dispose());
      if (merged) merged.computeBoundingSphere();
      return merged;
    };

    return {
      facades: [
        mergeSafe(facadeLists[0]),
        mergeSafe(facadeLists[1]),
        mergeSafe(facadeLists[2]),
      ],
      roofs: mergeSafe(roofList),
      courtyards: mergeSafe(courtyardList),
      shopSigns: mergeSafe(signList),
    };
  }
}
