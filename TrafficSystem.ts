import * as THREE from 'three';
import { pickTrafficCar, CAR_CATALOG, CarId } from './VehicleCatalog';
import { RoadNetwork, RoadSegment } from './RoadNetwork';
import { TerrainLoader } from './TerrainLoader';

interface TrafficCar {
  group: THREE.Group;
  segment: RoadSegment;
  progress: number;
  direction: 1 | -1;
  speedMps: number;
  x: number;
  z: number;
  headingRad: number;
  isPolice: boolean;
  stunTimer: number;
  sirenRed?: THREE.Mesh;
  sirenBlue?: THREE.Mesh;
}

const CIVILIAN_COLORS = [0xe8eaed, 0x9ca3af, 0x26292e, 0xd4d0c5, 0x1e3a5f, 0x7a1f28];

/**
 * Spatially-managed Iranian AI traffic & NAJA Police Pursuit system:
 * - Civilian sedans (Pars/Pride/Samand silhouettes) following real OSM arteries
 * - Collidable with impulse reaction & stun pause
 * - Wanted-level triggered Police Cruisers with flashing red/blue lightbars pursuing the player
 */
export class TrafficSystem {
  private readonly cars: TrafficCar[] = [];
  private readonly root = new THREE.Group();
  private maxActiveCars = 14;
  public wantedLevel = 0; // 0..3 stars
  private wantedCooldown = 0;
  private sirenTimer = 0;

  private readonly bodyGeo: THREE.BoxGeometry;
  private readonly cabinGeo: THREE.BoxGeometry;
  private readonly wheelGeo: THREE.CylinderGeometry;
  private readonly headGeo: THREE.BoxGeometry;
  private readonly headMat: THREE.MeshStandardMaterial;
  private readonly tailGeo: THREE.BoxGeometry;
  private readonly tailMat: THREE.MeshStandardMaterial;

  constructor(
    scene: THREE.Scene,
    private readonly roadNetwork: RoadNetwork,
    private readonly terrain: TerrainLoader
  ) {
    scene.add(this.root);
    this.bodyGeo = new THREE.BoxGeometry(1.76, 0.56, 4.25);
    this.cabinGeo = new THREE.BoxGeometry(1.52, 0.48, 2.05);
    this.wheelGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.22, 12);
    this.wheelGeo.rotateZ(Math.PI / 2);
    this.headGeo = new THREE.BoxGeometry(1.3, 0.12, 0.06);
    this.headMat = new THREE.MeshStandardMaterial({
      color: 0xfff5d6,
      emissive: new THREE.Color(0xffe7a8),
      emissiveIntensity: 0.4,
    });
    this.tailGeo = new THREE.BoxGeometry(1.3, 0.11, 0.06);
    this.tailMat = new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      emissive: new THREE.Color(0xef4444),
      emissiveIntensity: 0.5,
    });
  }

  public setDensityByQuality(quality: 'LOW' | 'MEDIUM' | 'HIGH' | 'ULTRA'): void {
    this.maxActiveCars =
      quality === 'LOW' ? 6 : quality === 'MEDIUM' ? 10 : quality === 'HIGH' ? 14 : 18;
    while (this.cars.length > this.maxActiveCars) {
      const removed = this.cars.pop()!;
      this.root.remove(removed.group);
    }
  }

  public reportCollision(): void {
    this.wantedLevel = Math.min(3, Math.max(1, this.wantedLevel + 1));
    this.wantedCooldown = 18;
  }

  public clearWanted(): void {
    this.wantedLevel = 0;
    this.wantedCooldown = 0;
  }

  private createCarMesh(colorHex: number, isPolice: boolean): {
    group: THREE.Group;
    sirenRed?: THREE.Mesh;
    sirenBlue?: THREE.Mesh;
  } {
    const g = new THREE.Group();
    const paintMat = new THREE.MeshStandardMaterial({
      color: isPolice ? 0xf3f4f6 : colorHex,
      roughness: 0.3,
      metalness: 0.5,
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.85 });

    const body = new THREE.Mesh(this.bodyGeo, paintMat);
    body.position.y = 0.55;
    body.castShadow = true;
    const cabin = new THREE.Mesh(this.cabinGeo, darkMat);
    cabin.position.set(0, 1.05, 0.1);
    g.add(body, cabin);

    // Police green/white stripe + roof lightbar
    let sirenRed: THREE.Mesh | undefined;
    let sirenBlue: THREE.Mesh | undefined;
    if (isPolice) {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(1.80, 0.16, 2.2),
        new THREE.MeshStandardMaterial({ color: 0x047857, roughness: 0.4 })
      );
      stripe.position.set(0, 0.60, 0);
      g.add(stripe);

      const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.24), darkMat);
      barBase.position.set(0, 1.33, 0.1);
      sirenRed = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.1, 0.22),
        new THREE.MeshStandardMaterial({
          color: 0xef4444,
          emissive: new THREE.Color(0xff1e2d),
          emissiveIntensity: 0.3,
        })
      );
      sirenRed.position.set(-0.3, 1.36, 0.1);
      sirenBlue = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.1, 0.22),
        new THREE.MeshStandardMaterial({
          color: 0x3b82f6,
          emissive: new THREE.Color(0x2563eb),
          emissiveIntensity: 0.3,
        })
      );
      sirenBlue.position.set(0.3, 1.36, 0.1);
      g.add(barBase, sirenRed, sirenBlue);
    }

    const wCoords: [number, number][] = [
      [-0.82, -1.28],
      [0.82, -1.28],
      [-0.82, 1.28],
      [0.82, 1.28],
    ];
    for (const [wx, wz] of wCoords) {
      const w = new THREE.Mesh(this.wheelGeo, darkMat);
      w.position.set(wx, 0.3, wz);
      g.add(w);
    }

    const headlights = new THREE.Mesh(this.headGeo, this.headMat);
    headlights.position.set(0, 0.56, -2.14);
    const taillights = new THREE.Mesh(this.tailGeo, this.tailMat);
    taillights.position.set(0, 0.62, 2.14);
    g.add(headlights, taillights);

    return { group: g, sirenRed, sirenBlue };
  }

  private pickNearbyArterialSegment(px: number, pz: number): RoadSegment | null {
    const candidates = this.roadNetwork
      .querySegmentsInBounds(px - 420, px + 420, pz - 420, pz + 420)
      .filter(
        (s) =>
          (s.tier === 'primary' || s.tier === 'secondary' || s.tier === 'tertiary') &&
          s.length > 18
      );
    if (candidates.length === 0) return null;

    for (let attempt = 0; attempt < 8; attempt++) {
      const seg = candidates[Math.floor(Math.random() * candidates.length)];
      const mx = (seg.ax + seg.bx) * 0.5;
      const mz = (seg.az + seg.bz) * 0.5;
      const d = Math.hypot(mx - px, mz - pz);
      if (d > 65 && d < 400) return seg;
    }
    return candidates[0];
  }

  public update(
    dt: number,
    playerX: number,
    playerZ: number,
    playerSpeedKmh: number,
    nightFactor: number
  ): void {
    this.headMat.emissiveIntensity = 0.4 + nightFactor * 2.5;
    this.tailMat.emissiveIntensity = 0.5 + nightFactor * 1.4;
    this.sirenTimer += dt * 10;

    // Speeding trigger near police or sustained >135 km/h
    if (playerSpeedKmh > 135 && this.wantedLevel === 0) {
      this.wantedLevel = 1;
      this.wantedCooldown = 14;
    }
    if (this.wantedLevel > 0) {
      this.wantedCooldown -= dt;
      if (this.wantedCooldown <= 0) {
        this.wantedLevel = Math.max(0, this.wantedLevel - 1);
        this.wantedCooldown = 12;
      }
    }

    if (this.cars.length < this.maxActiveCars) {
      const seg = this.pickNearbyArterialSegment(playerX, playerZ);
      if (seg) {
        const policeCount = this.cars.filter((c) => c.isPolice).length;
        const isPolice = policeCount < Math.max(2, this.wantedLevel + 1) && this.cars.length % 4 === 0;
        const trafficId: CarId = isPolice ? 'cerato' : pickTrafficCar();
        const spec = CAR_CATALOG[trafficId];
        const color = isPolice
          ? 0xf3f4f6
          : CIVILIAN_COLORS[this.cars.length % CIVILIAN_COLORS.length] ?? spec.defaultPaintHex;
        const { group, sirenRed, sirenBlue } = this.createCarMesh(color, isPolice);
        this.root.add(group);
        const dir: 1 | -1 = seg.oneway ? 1 : Math.random() > 0.5 ? 1 : -1;
        this.cars.push({
          group,
          segment: seg,
          progress: Math.random(),
          direction: dir,
          speedMps: isPolice ? 12.5 : 8.5 + Math.random() * 5.0,
          x: seg.ax,
          z: seg.az,
          headingRad: 0,
          isPolice,
          stunTimer: 0,
          sirenRed,
          sirenBlue,
        });
      }
    }

    const flashRed = Math.sin(this.sirenTimer) > 0;

    for (const car of this.cars) {
      if (car.isPolice && car.sirenRed && car.sirenBlue) {
        const chasing = this.wantedLevel > 0;
        (car.sirenRed.material as THREE.MeshStandardMaterial).emissiveIntensity = chasing
          ? flashRed
            ? 3.8
            : 0.2
          : 0.2;
        (car.sirenBlue.material as THREE.MeshStandardMaterial).emissiveIntensity = chasing
          ? !flashRed
            ? 3.8
            : 0.2
          : 0.2;
      }

      if (car.stunTimer > 0) {
        car.stunTimer -= dt;
        continue;
      }

      const activeSpeed =
        car.isPolice && this.wantedLevel > 0
          ? 16 + this.wantedLevel * 3.5
          : car.speedMps;

      car.progress +=
        ((activeSpeed * dt) / Math.max(1, car.segment.length)) * car.direction;

      const distFromPlayer = Math.hypot(car.x - playerX, car.z - playerZ);
      if (car.progress > 1 || car.progress < 0 || distFromPlayer > 560) {
        const endX = car.direction === 1 ? car.segment.bx : car.segment.ax;
        const endZ = car.direction === 1 ? car.segment.bz : car.segment.az;

        let nextSeg: RoadSegment | null = null;
        if (distFromPlayer <= 480) {
          const nearby = this.roadNetwork.querySegmentsInBounds(
            endX - 10,
            endX + 10,
            endZ - 10,
            endZ + 10
          );
          const choices = nearby.filter(
            (s) =>
              s.id !== car.segment.id &&
              (s.tier === 'primary' || s.tier === 'secondary' || s.tier === 'tertiary') &&
              s.length > 8
          );
          if (choices.length > 0) {
            if (car.isPolice && this.wantedLevel > 0) {
              // Police bias: pick connected segment heading closer to player
              choices.sort((a, b) => {
                const da = Math.hypot((a.ax + a.bx) * 0.5 - playerX, (a.az + a.bz) * 0.5 - playerZ);
                const db = Math.hypot((b.ax + b.bx) * 0.5 - playerX, (b.az + b.bz) * 0.5 - playerZ);
                return da - db;
              });
              nextSeg = choices[0];
            } else {
              nextSeg = choices[Math.floor(Math.random() * choices.length)];
            }
          }
        }

        if (nextSeg) {
          const distToA = Math.hypot(nextSeg.ax - endX, nextSeg.az - endZ);
          const distToB = Math.hypot(nextSeg.bx - endX, nextSeg.bz - endZ);
          car.segment = nextSeg;
          if (distToA <= distToB || nextSeg.oneway) {
            car.direction = 1;
            car.progress = 0.02;
          } else {
            car.direction = -1;
            car.progress = 0.98;
          }
        } else {
          const respawn = this.pickNearbyArterialSegment(playerX, playerZ);
          if (respawn) {
            car.segment = respawn;
            car.direction = respawn.oneway ? 1 : Math.random() > 0.5 ? 1 : -1;
            car.progress = car.direction === 1 ? 0.05 : 0.95;
          }
        }
      }

      const s = car.segment;
      const t = Math.max(0, Math.min(1, car.progress));
      const baseX = s.ax + (s.bx - s.ax) * t;
      const baseZ = s.az + (s.bz - s.az) * t;
      const dirX = s.dirX * car.direction;
      const dirZ = s.dirZ * car.direction;
      const rightX = -dirZ;
      const rightZ = dirX;
      const laneOffset = Math.min(3.2, s.width * 0.24);

      car.x = baseX + rightX * laneOffset;
      car.z = baseZ + rightZ * laneOffset;
      const y = this.terrain.getHeightAt(car.x, car.z) + 0.08;
      car.headingRad = Math.atan2(-dirX, -dirZ);

      car.group.position.set(car.x, y, car.z);
      car.group.rotation.y = car.headingRad;
    }
  }

  public getTrafficColliders(): {
    x: number;
    z: number;
    radius: number;
    onHit: () => void;
  }[] {
    return this.cars.map((c) => ({
      x: c.x,
      z: c.z,
      radius: 1.75,
      onHit: () => {
        c.stunTimer = 2.5;
        this.reportCollision();
      },
    }));
  }

  public getTrafficMarkers(): { x: number; z: number; isPolice: boolean }[] {
    return this.cars.map((c) => ({ x: c.x, z: c.z, isPolice: c.isPolice }));
  }

  public dispose(): void {
    this.bodyGeo.dispose();
    this.cabinGeo.dispose();
    this.wheelGeo.dispose();
    this.headGeo.dispose();
    this.headMat.dispose();
    this.tailGeo.dispose();
    this.tailMat.dispose();
  }
}
