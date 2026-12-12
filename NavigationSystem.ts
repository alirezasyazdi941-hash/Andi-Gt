import * as THREE from 'three';
import { RawLandmark } from './CityDataLoader';
import { GeographicProjection } from './GeographicProjection';
import { RoadNetwork } from './RoadNetwork';
import { TerrainLoader } from './TerrainLoader';

export interface CityWaypoint {
  id: number;
  name: string;
  en: string;
  kind: string;
  lat: number;
  lon: number;
  x: number;
  z: number;
}

export interface ActiveNavigationState {
  target: CityWaypoint | null;
  routePoints: { x: number; z: number }[];
  distanceRemainingMeters: number;
  bearingDeg: number;
  arrived: boolean;
}

/**
 * Curates real Andimeshk landmarks/neighborhoods and executes A* street routing
 * with a glowing 3D guidance ribbon and destination beacon.
 */
export class NavigationSystem {
  public readonly waypoints: CityWaypoint[] = [];
  public activeTarget: CityWaypoint | null = null;
  public routePoints: { x: number; z: number }[] = [];
  public arrived = false;

  private routeLine: THREE.Line | null = null;
  private readonly beaconGroup = new THREE.Group();
  private readonly beaconRing: THREE.Mesh;

  constructor(
    scene: THREE.Scene,
    rawLandmarks: RawLandmark[],
    private readonly projection: GeographicProjection,
    private readonly roadNetwork: RoadNetwork,
    private readonly terrain: TerrainLoader
  ) {
    // Build clean deduplicated list of recognizable Andimeshk landmarks + iconic squares
    const curatedExtra: RawLandmark[] = [
      { id: 9001, name: 'میدان امام خمینی', en: 'Imam Khomeini Square', kind: 'square', lat: 32.45547, lon: 48.35495 },
      { id: 9002, name: 'بلوار انقلاب (مرکز)', en: 'Enghelab Boulevard', kind: 'boulevard', lat: 32.4556, lon: 48.35885 },
      { id: 9003, name: 'ایستگاه راه آهن اندیمشک', en: 'Andimeshk Railway Station', kind: 'railway_station', lat: 32.45379, lon: 48.35221 },
      { id: 9004, name: 'میدان آزادگان', en: 'Azadegan Square', kind: 'square', lat: 32.4631, lon: 48.3504 },
      { id: 9005, name: 'مسیر سد دز', en: 'Dez Dam Road North', kind: 'highway', lat: 32.47655, lon: 48.34997 },
    ];

    const seenNames = new Set<string>();
    for (const lm of [...curatedExtra, ...rawLandmarks]) {
      if (!lm.name || seenNames.has(lm.name)) continue;
      if (
        lm.kind === 'square' ||
        lm.kind === 'boulevard' ||
        lm.kind === 'highway' ||
        lm.kind === 'neighbourhood' ||
        lm.kind === 'railway_station' ||
        lm.kind === 'townhall' ||
        lm.kind === 'town' ||
        lm.kind === 'police' ||
        lm.kind === 'restaurant' ||
        lm.kind === 'bank'
      ) {
        seenNames.add(lm.name);
        const pt = this.projection.project(lm.lat, lm.lon);
        this.waypoints.push({
          id: lm.id,
          name: lm.name,
          en: lm.en || lm.kind.replace(/_/g, ' '),
          kind: lm.kind,
          lat: lm.lat,
          lon: lm.lon,
          x: pt.x,
          z: pt.z,
        });
      }
    }

    // 3D destination beacon
    const colGeo = new THREE.CylinderGeometry(0.9, 1.4, 28, 16, 1, true);
    colGeo.translate(0, 14, 0);
    const colMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ringGeo = new THREE.RingGeometry(2.4, 3.2, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    this.beaconRing = new THREE.Mesh(ringGeo, ringMat);
    this.beaconRing.position.y = 0.18;
    this.beaconGroup.add(new THREE.Mesh(colGeo, colMat), this.beaconRing);
    this.beaconGroup.visible = false;
    scene.add(this.beaconGroup);
  }

  public setDestination(
    target: CityWaypoint | null,
    playerX: number,
    playerZ: number,
    scene: THREE.Scene
  ): void {
    if (this.routeLine) {
      scene.remove(this.routeLine);
      this.routeLine.geometry.dispose();
      (this.routeLine.material as THREE.Material).dispose();
      this.routeLine = null;
    }

    this.activeTarget = target;
    this.arrived = false;
    this.routePoints = [];

    if (!target) {
      this.beaconGroup.visible = false;
      return;
    }

    const by = this.terrain.getHeightAt(target.x, target.z);
    this.beaconGroup.position.set(target.x, by, target.z);
    this.beaconGroup.visible = true;

    const route = this.roadNetwork.computeRoute(playerX, playerZ, target.x, target.z);
    if (route && route.points.length >= 2) {
      this.routePoints = route.points;
      const verts: number[] = [];
      for (const pt of route.points) {
        verts.push(pt.x, this.terrain.getHeightAt(pt.x, pt.z) + 0.45, pt.z);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      const mat = new THREE.LineBasicMaterial({ color: 0xf59e0b });
      this.routeLine = new THREE.Line(geo, mat);
      scene.add(this.routeLine);
    } else {
      this.routePoints = [
        { x: playerX, z: playerZ },
        { x: target.x, z: target.z },
      ];
    }
  }

  public update(elapsedSec: number, playerX: number, playerZ: number): ActiveNavigationState {
    if (!this.activeTarget) {
      return {
        target: null,
        routePoints: [],
        distanceRemainingMeters: 0,
        bearingDeg: 0,
        arrived: false,
      };
    }

    const dx = this.activeTarget.x - playerX;
    const dz = this.activeTarget.z - playerZ;
    const dist = Math.hypot(dx, dz);
    if (dist < 18) {
      this.arrived = true;
      this.beaconGroup.visible = false;
    }

    if (this.beaconGroup.visible) {
      const pulse = 1 + Math.sin(elapsedSec * 3.5) * 0.14;
      this.beaconRing.scale.set(pulse, 1, pulse);
    }

    // Compass bearing from player to target (0=North/-Z, 90=East/+X)
    const bearingRad = Math.atan2(dx, -dz);
    const bearingDeg = ((bearingRad * 180) / Math.PI + 360) % 360;

    return {
      target: this.activeTarget,
      routePoints: this.routePoints,
      distanceRemainingMeters: Math.round(dist),
      bearingDeg,
      arrived: this.arrived,
    };
  }
}
