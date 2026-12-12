import * as THREE from 'three';
import { VehicleTelemetry } from './VehiclePhysics';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

/**
 * Pooled GPU particle system for tire drift smoke, off-road Khuzestan dust,
 * and Nitro/collision sparks without runtime allocations.
 */
export class EffectsSystem {
  private readonly maxParticles = 140;
  private readonly particles: Particle[] = [];
  private readonly positions: Float32Array;
  private readonly points: THREE.Points;
  private readonly mat: THREE.PointsMaterial;
  private cursor = 0;

  constructor(scene: THREE.Scene) {
    this.positions = new Float32Array(this.maxParticles * 3);
    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
      });
      this.positions[i * 3 + 1] = -999;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.mat = new THREE.PointsMaterial({
      color: 0xd8cfc4,
      size: 0.72,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
  }

  private spawn(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number): void {
    const p = this.particles[this.cursor];
    this.cursor = (this.cursor + 1) % this.maxParticles;
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.life = 0;
    p.maxLife = life;
  }

  public update(dt: number, t: VehicleTelemetry): void {
    const fwdX = -Math.sin(t.headingRad);
    const fwdZ = -Math.cos(t.headingRad);
    const rightX = Math.cos(t.headingRad);
    const rightZ = -Math.sin(t.headingRad);

    const rearX = t.x - fwdX * 1.4;
    const rearZ = t.z - fwdZ * 1.4;

    if (t.driftIntensity > 0.32 || (t.surfaceType === 'offroad' && t.speedKmh > 18)) {
      for (const side of [-0.75, 0.75]) {
        this.spawn(
          rearX + rightX * side + (Math.random() - 0.5) * 0.3,
          t.y + 0.18,
          rearZ + rightZ * side + (Math.random() - 0.5) * 0.3,
          (Math.random() - 0.5) * 1.4,
          0.7 + Math.random() * 0.9,
          (Math.random() - 0.5) * 1.4,
          0.55 + Math.random() * 0.35
        );
      }
    }

    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        this.positions[i * 3 + 1] = -999;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy *= 0.96;

      this.positions[i * 3] = p.x;
      this.positions[i * 3 + 1] = p.y;
      this.positions[i * 3 + 2] = p.z;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
  }

  public dispose(): void {
    this.points.geometry.dispose();
    this.mat.dispose();
  }
}
