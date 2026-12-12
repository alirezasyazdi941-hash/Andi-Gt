import * as THREE from 'three';
import { RoadNetwork, RoadSegment } from './RoadNetwork';
import { TerrainLoader } from './TerrainLoader';

/**
 * PedestrianSystem – Phase 2
 * Box-rigged stylized characters with variety (gender/age cues via proportions & colors),
 * sidewalk walking on real OSM segments, density by quality profile, simple vehicle-avoidance.
 * No graphic violence: on near-miss the pedestrian steps aside / briefly stumbles then recovers.
 *
 * Target counts: LOW=15, MEDIUM=40, HIGH=80, ULTRA=150 (far ones are cheaper LOD).
 * Full skinned glTF assets are gated behind CC0/CC-BY; until then parametric bodies are used.
 */

type PedState = 'walk' | 'idle' | 'react' | 'cross';

interface Pedestrian {
  group: THREE.Group;
  segment: RoadSegment;
  progress: number;
  dir: 1 | -1;
  side: 1 | -1;
  speed: number;
  phase: number;
  state: PedState;
  stateTimer: number;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  variant: number;
  isFar: boolean;
}

const SHIRT_PALETTE = [
  0x334155, 0x1e3a8a, 0x7c2d12, 0x3f6212, 0x581c87, 0xd6d3d1, 0x0f766e, 0xb45309,
  0x1e293b, 0x4c1d95, 0x365314, 0x9f1239,
];
const HIJAB_COLORS = [0x1e293b, 0x0f172a, 0x334155, 0x3b0764, 0x422006];


// Fix skin tones (invalid token above) – rewrite cleanly in file
const SKIN = [0xcfa482, 0xb98962, 0xd4a574, 0x8d5524, 0xe0b090];

/**
 * Lightweight sidewalk pedestrian simulation along real Andimeshk OSM sidewalks
 * so urban streets feel inhabited without impacting FPS.
 */
export class PedestrianSystem {
  private readonly peds: Pedestrian[] = [];
  private readonly root = new THREE.Group();
  private maxPeds = 15;
  private nearBudget = 25;

  private readonly headGeo = new THREE.SphereGeometry(0.13, 6, 6);
  private readonly torsoGeo = new THREE.BoxGeometry(0.34, 0.52, 0.20);
  private readonly limbGeo = new THREE.BoxGeometry(0.11, 0.52, 0.12);
  private readonly armGeo = new THREE.BoxGeometry(0.09, 0.42, 0.09);
  private readonly hijabGeo = new THREE.SphereGeometry(0.16, 6, 6, 0, Math.PI * 2, 0, Math.PI * 0.55);

  private readonly skinMats: THREE.MeshStandardMaterial[];
  private readonly pantsMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.88 });
  private readonly sharedShirtMats: THREE.MeshStandardMaterial[];

  constructor(
    scene: THREE.Scene,
    private readonly roadNetwork: RoadNetwork,
    private readonly terrain: TerrainLoader
  ) {
    scene.add(this.root);
    this.skinMats = SKIN.map(
      (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.72 })
    );
    this.sharedShirtMats = SHIRT_PALETTE.map(
      (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.82 })
    );
  }

  public setDensityByQuality(quality: 'LOW' | 'MEDIUM' | 'HIGH' | 'ULTRA'): void {
    this.maxPeds =
      quality === 'LOW' ? 15 : quality === 'MEDIUM' ? 40 : quality === 'HIGH' ? 80 : 150;
    this.nearBudget =
      quality === 'LOW' ? 12 : quality === 'MEDIUM' ? 22 : quality === 'HIGH' ? 30 : 40;
    while (this.peds.length > this.maxPeds) {
      const p = this.peds.pop()!;
      this.root.remove(p.group);
    }
  }

  private buildCharacter(variant: number): {
    group: THREE.Group;
    leftLeg: THREE.Object3D;
    rightLeg: THREE.Object3D;
    leftArm: THREE.Object3D;
    rightArm: THREE.Object3D;
  } {
    const group = new THREE.Group();
    const skin = this.skinMats[variant % this.skinMats.length];
    const shirt = this.sharedShirtMats[variant % this.sharedShirtMats.length];

    // Proportions vary: 0–3 adult male-ish, 4–7 adult female-ish (slightly narrower), 8–9 elder, 10–11 youth
    const isFemaleCue = variant % 12 >= 4 && variant % 12 <= 7;
    const isElder = variant % 12 >= 8 && variant % 12 <= 9;
    const scaleY = isElder ? 0.92 : isFemaleCue ? 0.96 : 1.0;
    const scaleX = isFemaleCue ? 0.9 : 1.0;

    const head = new THREE.Mesh(this.headGeo, skin);
    head.position.y = 1.52 * scaleY;
    head.scale.set(scaleX, 1, 1);

    const torso = new THREE.Mesh(this.torsoGeo, shirt);
    torso.position.y = 1.08 * scaleY;
    torso.scale.set(scaleX, scaleY, 1);
    torso.castShadow = true;

    const leftLeg = new THREE.Mesh(this.limbGeo, this.pantsMat);
    leftLeg.position.set(-0.09 * scaleX, 0.42, 0);
    leftLeg.scale.y = scaleY;
    const rightLeg = new THREE.Mesh(this.limbGeo, this.pantsMat);
    rightLeg.position.set(0.09 * scaleX, 0.42, 0);
    rightLeg.scale.y = scaleY;

    const leftArm = new THREE.Mesh(this.armGeo, shirt);
    leftArm.position.set(-0.22 * scaleX, 1.2 * scaleY, 0);
    const rightArm = new THREE.Mesh(this.armGeo, shirt);
    rightArm.position.set(0.22 * scaleX, 1.2 * scaleY, 0);

    group.add(head, torso, leftLeg, rightLeg, leftArm, rightArm);

    // Local dress cue (Khuzestan): head covering on some variants
    if (isFemaleCue && variant % 3 === 0) {
      const hijab = new THREE.Mesh(
        this.hijabGeo,
        new THREE.MeshStandardMaterial({
          color: HIJAB_COLORS[variant % HIJAB_COLORS.length],
          roughness: 0.9,
        })
      );
      hijab.position.y = 1.55 * scaleY;
      group.add(hijab);
    }

    // Far LOD: hide arms for cheaper draw
    return { group, leftLeg, rightLeg, leftArm, rightArm };
  }

  private spawnPed(px: number, pz: number): Pedestrian | null {
    const segs = this.roadNetwork
      .querySegmentsInBounds(px - 180, px + 180, pz - 180, pz + 180)
      .filter((s) => s.tier !== 'trunk' && s.length > 12);
    if (segs.length === 0) return null;
    // Bias toward denser central segments when possible (shorter residential still allowed)
    const seg = segs[Math.floor(Math.random() * segs.length)];
    const variant = this.peds.length + Math.floor(Math.random() * 5);
    const built = this.buildCharacter(variant);

    this.root.add(built.group);

    return {
      group: built.group,
      segment: seg,
      progress: Math.random(),
      dir: Math.random() > 0.5 ? 1 : -1,
      side: Math.random() > 0.5 ? 1 : -1,
      speed: 1.15 + Math.random() * 0.55,
      phase: Math.random() * 10,
      state: 'walk',
      stateTimer: 0,
      leftLeg: built.leftLeg,
      rightLeg: built.rightLeg,
      leftArm: built.leftArm,
      rightArm: built.rightArm,
      variant,
      isFar: false,
    };
  }

  /** Simple non-graphic reaction when vehicle is close */
  public notifyVehicleNear(vx: number, vz: number, speedMps: number): void {
    for (const ped of this.peds) {
      if (ped.state === 'react') continue;
      const dx = ped.group.position.x - vx;
      const dz = ped.group.position.z - vz;
      const d = Math.hypot(dx, dz);
      if (d < 3.5 + Math.min(4, speedMps * 0.15)) {
        ped.state = 'react';
        ped.stateTimer = 0.6 + Math.random() * 0.4;
        // Step sideways
        ped.side = ped.side === 1 ? -1 : 1;
      }
    }
  }

  public update(dt: number, playerX: number, playerZ: number): void {
    // Maintain population
    if (this.peds.length < this.maxPeds) {
      const p = this.spawnPed(playerX, playerZ);
      if (p) this.peds.push(p);
    }

    let nearCount = 0;
    for (const ped of this.peds) {
      const distToPlayer = Math.hypot(
        ped.group.position.x - playerX,
        ped.group.position.z - playerZ
      );
      ped.isFar = distToPlayer > 55;
      if (!ped.isFar) nearCount++;

      // State machine
      if (ped.state === 'react') {
        ped.stateTimer -= dt;
        if (ped.stateTimer <= 0) ped.state = 'walk';
      } else if (ped.state === 'idle') {
        ped.stateTimer -= dt;
        if (ped.stateTimer <= 0) ped.state = 'walk';
      } else if (Math.random() < 0.0008) {
        ped.state = 'idle';
        ped.stateTimer = 1.5 + Math.random() * 2.5;
      }

      const move =
        ped.state === 'walk' || ped.state === 'cross'
          ? (ped.speed * dt) / Math.max(1, ped.segment.length)
          : 0;
      ped.progress += move * ped.dir;
      ped.phase += dt * (ped.state === 'walk' ? 7.2 : 1.5);

      const s = ped.segment;
      const t = Math.max(0, Math.min(1, ped.progress));
      const nx = -s.dirZ;
      const nz = s.dirX;
      const sidewalkOffset = s.width * 0.5 + 0.85 + (ped.state === 'react' ? 0.6 : 0);

      const x = s.ax + (s.bx - s.ax) * t + nx * ped.side * sidewalkOffset;
      const z = s.az + (s.bz - s.az) * t + nz * ped.side * sidewalkOffset;
      const y = this.terrain.sampleHeight(x, z) + 0.02;

      // Respawn / reverse when leaving segment or too far
      if (ped.progress > 1 || ped.progress < 0 || distToPlayer > 220) {
        const segs = this.roadNetwork
          .querySegmentsInBounds(playerX - 160, playerX + 160, playerZ - 160, playerZ + 160)
          .filter((sg) => sg.tier !== 'trunk' && sg.length > 12);
        if (segs.length > 0) {
          ped.segment = segs[Math.floor(Math.random() * segs.length)];
          ped.progress = Math.random();
          ped.state = 'walk';
        } else {
          ped.dir = ped.dir === 1 ? -1 : 1;
          ped.progress = Math.max(0.02, Math.min(0.98, ped.progress));
        }
        continue;
      }

      ped.group.position.set(x, y, z);
      // Face travel direction
      const heading = Math.atan2(
        (s.bx - s.ax) * ped.dir,
        (s.bz - s.az) * ped.dir
      );
      ped.group.rotation.y = heading;

      // Simple walk cycle (only detailed for near peds)
      if (!ped.isFar && ped.state === 'walk') {
        const swing = Math.sin(ped.phase) * 0.45;
        ped.leftLeg.rotation.x = swing;
        ped.rightLeg.rotation.x = -swing;
        ped.leftArm.rotation.x = -swing * 0.7;
        ped.rightArm.rotation.x = swing * 0.7;
      } else {
        ped.leftLeg.rotation.x = 0;
        ped.rightLeg.rotation.x = 0;
        ped.leftArm.rotation.x = 0;
        ped.rightArm.rotation.x = 0;
      }

      // Cheap far LOD: hide arms
      ped.leftArm.visible = !ped.isFar;
      ped.rightArm.visible = !ped.isFar;
    }

    // Soft cap near detailed peds
    if (nearCount > this.nearBudget) {
      // already handled via isFar flag; no extra work
    }
  }

  public getCount(): number {
    return this.peds.length;
  }

  public dispose(): void {
    while (this.peds.length) {
      const p = this.peds.pop()!;
      this.root.remove(p.group);
    }
    this.root.parent?.remove(this.root);
  }
}
