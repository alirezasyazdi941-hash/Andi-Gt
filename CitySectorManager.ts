import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CityMaterialLibrary } from './MaterialSystem';
import { BuildingGenerator } from './BuildingGenerator';
import { CityDataLoader, RawAreaWay, RawRailwayWay } from './CityDataLoader';
import { GeographicProjection } from './GeographicProjection';
import { RoadNetwork } from './RoadNetwork';
import { TerrainLoader } from './TerrainLoader';

export type SectorDetailLevel = 'near' | 'medium' | 'far';

interface LoadedSector {
  key: string;
  sx: number;
  sz: number;
  group: THREE.Group;
  detail: SectorDetailLevel;
  geometries: THREE.BufferGeometry[];
  lampLights: THREE.PointLight[];
  lastVisitedAt: number;
}

export interface StreamingDiagnostics {
  activeSectors: number;
  cachedSectors: number;
  nearSectors: number;
  mediumSectors: number;
  farSectors: number;
  currentSectorKey: string;
}

const MAJOR_SQUARES: { name: string; lat: number; lon: number; radius: number }[] = [
  { name: 'میدان امام خمینی', lat: 32.45547, lon: 48.35495, radius: 13 },
  { name: 'میدان آزادگان', lat: 32.4631, lon: 48.3504, radius: 14 },
  { name: 'میدان جانبازان', lat: 32.47655, lon: 48.34997, radius: 13 },
];

/**
 * Streams 280m x 280m geographic sectors of Andimeshk dynamically around the player,
 * managing Near/Medium/Far LOD, Iranian houses, Persian shopfronts, roundabout monuments,
 * Trans-Iranian Railway tracks, parks, date palms, and streetlamps.
 */
export class CitySectorManager {
  public readonly sectorSize = 280;
  private readonly sectors = new Map<string, LoadedSector>();
  private readonly parkCentroids: { x: number; z: number; radius: number }[] = [];
  private readonly railwayPolylines: { x: number; z: number }[][] = [];
  private readonly roundabouts: { x: number; z: number; radius: number }[] = [];
  private lastPlayerSectorKey = '';
  private streamRadiusSectors = 4;

  constructor(
    public readonly rootGroup: THREE.Group,
    private readonly projection: GeographicProjection,
    private readonly terrain: TerrainLoader,
    private readonly roadNetwork: RoadNetwork,
    private readonly buildingGen: BuildingGenerator,
    private readonly materials: CityMaterialLibrary,
    private readonly dataLoader: CityDataLoader,
    areas: RawAreaWay[],
    railways: RawRailwayWay[]
  ) {
    for (const sq of MAJOR_SQUARES) {
      const p = this.projection.project(sq.lat, sq.lon);
      this.roundabouts.push({ x: p.x, z: p.z, radius: sq.radius });
    }

    for (const a of areas) {
      if (a.pts.length < 3) continue;
      let cx = 0,
        cz = 0;
      const pts = a.pts.map(([lat, lon]) => {
        const p = this.projection.project(lat, lon);
        cx += p.x;
        cz += p.z;
        return p;
      });
      cx /= pts.length;
      cz /= pts.length;
      let maxR = 10;
      for (const p of pts) {
        maxR = Math.max(maxR, Math.hypot(p.x - cx, p.z - cz));
      }
      if (a.kind === 'park' || a.kind === 'garden' || a.kind === 'grass' || a.kind === 'forest') {
        this.parkCentroids.push({ x: cx, z: cz, radius: Math.min(maxR, 80) });
      }
    }

    for (const rw of railways) {
      if (rw.pts.length < 2) continue;
      this.railwayPolylines.push(
        rw.pts.map(([lat, lon]) => this.projection.project(lat, lon))
      );
    }
  }

  public setGraphicsProfile(profile: 'LOW' | 'MEDIUM' | 'HIGH' | 'ULTRA'): void {
    this.streamRadiusSectors =
      profile === 'LOW' ? 2 : profile === 'MEDIUM' ? 3 : profile === 'HIGH' ? 4 : 5;
  }

  public update(playerX: number, playerZ: number, nightFactor: number, nowSec: number): void {
    const psx = Math.floor(playerX / this.sectorSize);
    const psz = Math.floor(playerZ / this.sectorSize);
    const currentKey = `${psx},${psz}`;

    if (currentKey !== this.lastPlayerSectorKey) {
      this.lastPlayerSectorKey = currentKey;
      void this.dataLoader
        .tryFetchExpansionTile(playerX, playerZ, this.projection)
        .then((ext) => {
          if (ext && (ext.roads.length > 0 || ext.buildings.length > 0)) {
            this.roadNetwork.ingestRoads(ext.roads);
            this.buildingGen.ingestOsmBuildings(ext.buildings);
          }
        });
    }

    const r = this.streamRadiusSectors;
    let builtThisFrame = 0;

    for (let dx = -r; dx <= r; dx++) {
      for (let dz = -r; dz <= r; dz++) {
        const distSq = dx * dx + dz * dz;
        if (distSq > r * r + 1) continue;

        const sx = psx + dx;
        const sz = psz + dz;
        const key = `${sx},${sz}`;
        const desiredDetail: SectorDetailLevel =
          distSq <= 2 ? 'near' : distSq <= 6 ? 'medium' : 'far';

        const existing = this.sectors.get(key);
        if (!existing) {
          if (this.sectors.size > 8 && builtThisFrame >= 2) continue;
          const loaded = this.buildSector(sx, sz, desiredDetail, nowSec);
          this.sectors.set(key, loaded);
          this.rootGroup.add(loaded.group);
          builtThisFrame++;
        } else {
          existing.lastVisitedAt = nowSec;
          existing.group.visible = true;
          if (existing.detail !== desiredDetail && builtThisFrame < 1 && this.sectors.size > 8) {
            this.disposeSector(existing);
            const rebuilt = this.buildSector(sx, sz, desiredDetail, nowSec);
            this.sectors.set(key, rebuilt);
            this.rootGroup.add(rebuilt.group);
            builtThisFrame++;
          }
          for (const pl of existing.lampLights) {
            pl.intensity = nightFactor > 0.15 ? nightFactor * 20 : 0;
          }
        }
      }
    }

    for (const [key, sec] of this.sectors) {
      const dx = sec.sx - psx;
      const dz = sec.sz - psz;
      const distSq = dx * dx + dz * dz;
      if (distSq > r * r + 2) {
        sec.group.visible = false;
        if (nowSec - sec.lastVisitedAt > 40 && distSq > (r + 2) * (r + 2)) {
          this.disposeSector(sec);
          this.sectors.delete(key);
        }
      }
    }
  }

  private buildSector(
    sx: number,
    sz: number,
    detail: SectorDetailLevel,
    nowSec: number
  ): LoadedSector {
    const minX = sx * this.sectorSize;
    const maxX = minX + this.sectorSize;
    const minZ = sz * this.sectorSize;
    const maxZ = minZ + this.sectorSize;
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;

    const group = new THREE.Group();
    group.position.set(cx, 0, cz);
    const geometries: THREE.BufferGeometry[] = [];
    const lampLights: THREE.PointLight[] = [];

    const terrainGeo = this.terrain.createSectorTerrainGeometry(
      cx,
      cz,
      this.sectorSize + 0.5,
      detail === 'near' ? 8 : 4
    );
    geometries.push(terrainGeo);
    const terrainMesh = new THREE.Mesh(terrainGeo, this.materials.terrain);
    terrainMesh.receiveShadow = true;
    group.add(terrainMesh);

    const roadGeos = this.roadNetwork.buildSectorRoadGeometries(
      minX,
      maxX,
      minZ,
      maxZ,
      detail !== 'far'
    );
    if (roadGeos.sidewalk) {
      geometries.push(roadGeos.sidewalk);
      const swMesh = new THREE.Mesh(roadGeos.sidewalk, this.materials.sidewalk);
      swMesh.receiveShadow = true;
      group.add(swMesh);
    }
    if (roadGeos.asphalt) {
      geometries.push(roadGeos.asphalt);
      const roadMesh = new THREE.Mesh(roadGeos.asphalt, this.materials.asphaltDry);
      roadMesh.name = 'sector-asphalt';
      roadMesh.receiveShadow = true;
      group.add(roadMesh);
    }
    if (roadGeos.markings) {
      geometries.push(roadGeos.markings);
      const markMesh = new THREE.Mesh(roadGeos.markings, this.materials.roadMarking);
      group.add(markMesh);
    }

    const bGeos = this.buildingGen.buildSectorBuildingGeometries(
      minX,
      maxX,
      minZ,
      maxZ,
      detail
    );
    const facadeMats = [
      this.materials.buildingFacadeA,
      this.materials.buildingFacadeB,
      this.materials.buildingFacadeC,
    ];
    for (let i = 0; i < 3; i++) {
      const g = bGeos.facades[i];
      if (!g) continue;
      geometries.push(g);
      const m = new THREE.Mesh(g, facadeMats[i]);
      m.castShadow = detail !== 'far';
      m.receiveShadow = true;
      group.add(m);
    }
    if (bGeos.roofs) {
      geometries.push(bGeos.roofs);
      const rMesh = new THREE.Mesh(bGeos.roofs, this.materials.buildingRoof);
      rMesh.castShadow = detail === 'near';
      rMesh.receiveShadow = true;
      group.add(rMesh);
    }
    if (bGeos.courtyards) {
      geometries.push(bGeos.courtyards);
      const cMesh = new THREE.Mesh(bGeos.courtyards, this.materials.courtyardWall);
      cMesh.castShadow = detail === 'near';
      cMesh.receiveShadow = true;
      group.add(cMesh);
    }
    if (bGeos.shopSigns) {
      geometries.push(bGeos.shopSigns);
      const sMesh = new THREE.Mesh(bGeos.shopSigns, this.materials.shopSign);
      group.add(sMesh);
    }

    // Roundabout islands & urban monuments
    for (const rb of this.roundabouts) {
      if (rb.x >= minX && rb.x < maxX && rb.z >= minZ && rb.z < maxZ) {
        const ry = this.terrain.getHeightAt(rb.x, rb.z) + 0.14;
        const curbGeo = new THREE.CylinderGeometry(rb.radius, rb.radius + 0.6, 0.35, 24);
        curbGeo.translate(rb.x - cx, ry, rb.z - cz);
        const greenGeo = new THREE.CylinderGeometry(rb.radius - 0.8, rb.radius - 0.8, 0.38, 24);
        greenGeo.translate(rb.x - cx, ry + 0.02, rb.z - cz);
        const monumentGeo = new THREE.CylinderGeometry(0.9, 1.8, 5.2, 8);
        monumentGeo.translate(rb.x - cx, ry + 2.6, rb.z - cz);
        geometries.push(curbGeo, greenGeo, monumentGeo);
        group.add(
          new THREE.Mesh(curbGeo, this.materials.sidewalk),
          new THREE.Mesh(greenGeo, this.materials.parkGrass),
          new THREE.Mesh(monumentGeo, this.materials.buildingFacadeC)
        );
      }
    }

    // Trans-Iranian Railway Tracks
    if (detail !== 'far') {
      const railGeos: THREE.BufferGeometry[] = [];
      for (const poly of this.railwayPolylines) {
        for (let i = 0; i < poly.length - 1; i++) {
          const a = poly[i];
          const b = poly[i + 1];
          const mx = (a.x + b.x) * 0.5;
          const mz = (a.z + b.z) * 0.5;
          if (mx < minX || mx >= maxX || mz < minZ || mz >= maxZ) continue;
          const len = Math.hypot(b.x - a.x, b.z - a.z);
          if (len < 1) continue;
          const yaw = Math.atan2(b.x - a.x, b.z - a.z);
          const y = this.terrain.getHeightAt(mx, mz) + 0.14;

          const bed = new THREE.BoxGeometry(2.6, 0.22, len);
          bed.rotateY(yaw);
          bed.translate(mx - cx, y, mz - cz);
          railGeos.push(bed);
        }
      }
      if (railGeos.length > 0) {
        const mergedRail = mergeGeometries(railGeos, false);
        railGeos.forEach((g) => g.dispose());
        if (mergedRail) {
          geometries.push(mergedRail);
          const railMesh = new THREE.Mesh(mergedRail, this.materials.railwayBallast);
          railMesh.receiveShadow = true;
          group.add(railMesh);
        }
      }
    }

    if (detail !== 'far') {
      this.populateSectorProps(
        group,
        minX,
        maxX,
        minZ,
        maxZ,
        cx,
        cz,
        detail,
        geometries,
        lampLights
      );
    }

    return {
      key: `${sx},${sz}`,
      sx,
      sz,
      group,
      detail,
      geometries,
      lampLights,
      lastVisitedAt: nowSec,
    };
  }

  private populateSectorProps(
    group: THREE.Group,
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    cx: number,
    cz: number,
    detail: SectorDetailLevel,
    geometries: THREE.BufferGeometry[],
    lampLights: THREE.PointLight[]
  ): void {
    const segs = this.roadNetwork.querySegmentsInBounds(minX, maxX, minZ, maxZ);
    const lampPositions: { x: number; y: number; z: number; rotY: number }[] = [];
    const palmPositions: { x: number; y: number; z: number; scale: number }[] = [];

    for (const seg of segs) {
      if (seg.tier !== 'trunk' && seg.tier !== 'primary' && seg.tier !== 'secondary') continue;
      const mx = (seg.ax + seg.bx) * 0.5;
      const mz = (seg.az + seg.bz) * 0.5;
      if (mx < minX || mx >= maxX || mz < minZ || mz >= maxZ) continue;
      if (seg.length < 24) continue;

      const nx = -seg.dirZ;
      const nz = seg.dirX;
      const rotY = Math.atan2(seg.dirX, seg.dirZ);
      const step = detail === 'near' ? 34 : 62;

      for (let d = 12; d < seg.length - 8; d += step) {
        const px = seg.ax + seg.dirX * d + nx * (seg.width * 0.5 + 1.1);
        const pz = seg.az + seg.dirZ * d + nz * (seg.width * 0.5 + 1.1);
        const py = this.terrain.getHeightAt(px, pz);
        lampPositions.push({ x: px - cx, y: py, z: pz - cz, rotY });

        if (seg.tier === 'primary' || seg.tier === 'trunk') {
          const palmX = seg.ax + seg.dirX * (d + 10) - nx * (seg.width * 0.5 + 1.4);
          const palmZ = seg.az + seg.dirZ * (d + 10) - nz * (seg.width * 0.5 + 1.4);
          const palmY = this.terrain.getHeightAt(palmX, palmZ);
          palmPositions.push({
            x: palmX - cx,
            y: palmY,
            z: palmZ - cz,
            scale: 0.85 + ((d * 17) % 10) * 0.035,
          });
        }
      }
    }

    for (const pk of this.parkCentroids) {
      if (pk.x >= minX && pk.x < maxX && pk.z >= minZ && pk.z < maxZ) {
        const discGeo = new THREE.CircleGeometry(pk.radius * 0.72, 18);
        discGeo.rotateX(-Math.PI / 2);
        discGeo.translate(pk.x - cx, this.terrain.getHeightAt(pk.x, pk.z) + 0.03, pk.z - cz);
        geometries.push(discGeo);
        const parkMesh = new THREE.Mesh(discGeo, this.materials.parkGrass);
        parkMesh.receiveShadow = true;
        group.add(parkMesh);

        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2;
          const r = pk.radius * 0.42;
          const tx = pk.x + Math.cos(ang) * r;
          const tz = pk.z + Math.sin(ang) * r;
          palmPositions.push({
            x: tx - cx,
            y: this.terrain.getHeightAt(tx, tz),
            z: tz - cz,
            scale: 0.9 + (i % 3) * 0.15,
          });
        }
      }
    }

    if (lampPositions.length > 0) {
      const poleGeo = new THREE.CylinderGeometry(0.1, 0.14, 7.0, 6);
      poleGeo.translate(0, 3.5, 0);
      const bulbGeo = new THREE.BoxGeometry(0.85, 0.16, 0.35);
      bulbGeo.translate(0.55, 6.95, 0);
      geometries.push(poleGeo, bulbGeo);

      const poles = new THREE.InstancedMesh(poleGeo, this.materials.streetPole, lampPositions.length);
      const bulbs = new THREE.InstancedMesh(bulbGeo, this.materials.streetLampBulb, lampPositions.length);
      const dummy = new THREE.Object3D();

      lampPositions.forEach((lp, idx) => {
        dummy.position.set(lp.x, lp.y, lp.z);
        dummy.rotation.set(0, lp.rotY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        poles.setMatrixAt(idx, dummy.matrix);
        bulbs.setMatrixAt(idx, dummy.matrix);
      });
      poles.computeBoundingSphere();
      bulbs.computeBoundingSphere();
      group.add(poles, bulbs);

      if (detail === 'near') {
        const step = Math.max(1, Math.floor(lampPositions.length / 2));
        for (let i = 0; i < lampPositions.length && lampLights.length < 2; i += step) {
          const lp = lampPositions[i];
          const pl = new THREE.PointLight(0xffb85c, 0, 34, 1.8);
          pl.position.set(lp.x, lp.y + 6.5, lp.z);
          group.add(pl);
          lampLights.push(pl);
        }
      }
    }

    if (palmPositions.length > 0) {
      const trunkGeo = new THREE.CylinderGeometry(0.18, 0.32, 6.5, 6);
      trunkGeo.translate(0, 3.25, 0);

      const frondParts: THREE.BufferGeometry[] = [];
      for (let f = 0; f < 6; f++) {
        const ang = (f / 6) * Math.PI * 2;
        const cone = new THREE.ConeGeometry(1.1, 3.4, 4);
        cone.scale(0.45, 1, 0.25);
        cone.rotateZ(Math.PI * 0.38);
        cone.rotateY(ang);
        cone.translate(Math.cos(ang) * 1.1, 6.6, -Math.sin(ang) * 1.1);
        frondParts.push(cone);
      }
      const crownGeo = mergeGeometries(frondParts, false)!;
      frondParts.forEach((g) => g.dispose());
      geometries.push(trunkGeo, crownGeo);

      const trunks = new THREE.InstancedMesh(trunkGeo, this.materials.palmTrunk, palmPositions.length);
      const crowns = new THREE.InstancedMesh(crownGeo, this.materials.palmFrond, palmPositions.length);
      const dummy = new THREE.Object3D();

      palmPositions.forEach((pp, idx) => {
        dummy.position.set(pp.x, pp.y, pp.z);
        dummy.rotation.set(0, idx * 1.3, 0);
        dummy.scale.setScalar(pp.scale);
        dummy.updateMatrix();
        trunks.setMatrixAt(idx, dummy.matrix);
        crowns.setMatrixAt(idx, dummy.matrix);
      });
      trunks.computeBoundingSphere();
      crowns.computeBoundingSphere();
      group.add(trunks, crowns);
    }
  }

  public setWetAsphalt(isWet: boolean): void {
    const mat = isWet ? this.materials.asphaltWet : this.materials.asphaltDry;
    for (const sec of this.sectors.values()) {
      sec.group.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.name === 'sector-asphalt') {
          obj.material = mat;
        }
      });
    }
  }

  private disposeSector(sec: LoadedSector): void {
    this.rootGroup.remove(sec.group);
    for (const g of sec.geometries) g.dispose();
  }

  public getDiagnostics(): StreamingDiagnostics {
    let near = 0,
      medium = 0,
      far = 0,
      visible = 0;
    for (const s of this.sectors.values()) {
      if (s.group.visible) visible++;
      if (s.detail === 'near') near++;
      else if (s.detail === 'medium') medium++;
      else far++;
    }
    return {
      activeSectors: visible,
      cachedSectors: this.sectors.size,
      nearSectors: near,
      mediumSectors: medium,
      farSectors: far,
      currentSectorKey: this.lastPlayerSectorKey,
    };
  }

  public disposeAll(): void {
    for (const sec of this.sectors.values()) {
      this.disposeSector(sec);
    }
    this.sectors.clear();
  }
}
