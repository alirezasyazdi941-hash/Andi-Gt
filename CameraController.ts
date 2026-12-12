import * as THREE from 'three';
import { BuildingGenerator } from './BuildingGenerator';
import { TerrainLoader } from './TerrainLoader';
import { VehicleTelemetry } from './VehiclePhysics';

export type CameraMode = 'chase' | 'far' | 'hood' | 'cockpit' | 'cinematic';

const CAMERA_ORDER: CameraMode[] = ['chase', 'far', 'hood', 'cockpit', 'cinematic'];

const _desiredPos = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();

/**
 * GTA-inspired smoothly damped multi-mode vehicle camera with Chase, Far, Hood,
 * Cockpit, and sweeping Cinematic tracking shots, plus Nitro FOV kick and impact shake.
 */
export class CameraController {
  public mode: CameraMode = 'chase';
  public chaseDistanceScale = 1.0;

  private readonly currentPos = new THREE.Vector3();
  private readonly currentLook = new THREE.Vector3();
  private previewAngle = 0.6;
  private cinematicOrbit = 0.5;
  private initialized = false;

  constructor(
    public readonly camera: THREE.PerspectiveCamera,
    private readonly terrain: TerrainLoader,
    private readonly buildingGen: BuildingGenerator
  ) {}

  public cycleMode(): CameraMode {
    const idx = CAMERA_ORDER.indexOf(this.mode);
    this.mode = CAMERA_ORDER[(idx + 1) % CAMERA_ORDER.length];
    return this.mode;
  }

  public snapToVehicle(t: VehicleTelemetry): void {
    const fwdX = -Math.sin(t.headingRad);
    const fwdZ = -Math.cos(t.headingRad);
    this.currentPos.set(t.x - fwdX * 6.8, t.y + 2.7, t.z - fwdZ * 6.8);
    this.currentLook.set(t.x + fwdX * 5, t.y + 1.1, t.z + fwdZ * 5);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
    this.initialized = true;
  }

  public updatePreview(dt: number, t: VehicleTelemetry): void {
    this.previewAngle += dt * 0.22;
    const dist = 7.4;
    const cx = t.x + Math.sin(this.previewAngle) * dist;
    const cz = t.z + Math.cos(this.previewAngle) * dist;
    const cy = Math.max(t.y + 2.35, this.terrain.getHeightAt(cx, cz) + 1.6);

    this.camera.position.set(cx, cy, cz);
    this.camera.lookAt(t.x, t.y + 0.85, t.z);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 54, 4, dt);
    this.camera.updateProjectionMatrix();
  }

  public update(dt: number, t: VehicleTelemetry): void {
    if (!this.initialized) {
      this.snapToVehicle(t);
      return;
    }

    const fwdX = -Math.sin(t.headingRad);
    const fwdZ = -Math.cos(t.headingRad);
    const rightX = Math.cos(t.headingRad);
    const rightZ = -Math.sin(t.headingRad);

    let targetFov = 58;
    let posLambda = 8.5;
    let lookLambda = 12;

    if (this.mode === 'chase' || this.mode === 'far') {
      const baseDist = (this.mode === 'far' ? 9.4 : 6.4) * this.chaseDistanceScale;
      const baseHeight = this.mode === 'far' ? 3.5 : 2.35;
      const speedExtra = Math.min(1.8, Math.abs(t.speedMps) * 0.036) + (t.isBoosting ? 1.1 : 0);
      const dist = baseDist + speedExtra;

      _desiredPos.set(t.x - fwdX * dist, t.y + baseHeight, t.z - fwdZ * dist);
      _lookTarget.set(t.x + fwdX * 7.5, t.y + 1.05, t.z + fwdZ * 7.5);
      targetFov =
        (this.mode === 'far' ? 62 : 58) +
        Math.min(14, Math.abs(t.speedKmh) * 0.09) +
        (t.isBoosting ? 8 : 0);

      const minGroundY = this.terrain.getHeightAt(_desiredPos.x, _desiredPos.z) + 0.85;
      if (_desiredPos.y < minGroundY) _desiredPos.y = minGroundY;

      const nearby = this.buildingGen.queryCollidersNear(_desiredPos.x, _desiredPos.z, 6);
      for (const b of nearby) {
        if (
          _desiredPos.x > b.minX - 0.6 &&
          _desiredPos.x < b.maxX + 0.6 &&
          _desiredPos.z > b.minZ - 0.6 &&
          _desiredPos.z < b.maxZ + 0.6
        ) {
          _desiredPos.y = Math.max(_desiredPos.y, t.y + 5.8);
        }
      }
    } else if (this.mode === 'cinematic') {
      this.cinematicOrbit += dt * 0.35;
      const side = Math.sin(this.cinematicOrbit) > 0 ? 1 : -1;
      const sweep = Math.cos(this.cinematicOrbit) * 4.2;
      _desiredPos.set(
        t.x - fwdX * (8.5 - sweep * 0.4) + rightX * side * 4.4,
        t.y + 1.65 + Math.abs(Math.sin(this.cinematicOrbit * 0.7)) * 1.4,
        t.z - fwdZ * (8.5 - sweep * 0.4) + rightZ * side * 4.4
      );
      _lookTarget.set(t.x + fwdX * 2.5, t.y + 0.9, t.z + fwdZ * 2.5);
      targetFov = 46;
      posLambda = 3.8;
      lookLambda = 8.0;
    } else if (this.mode === 'hood') {
      _desiredPos.set(t.x + fwdX * 0.65, t.y + 1.18, t.z + fwdZ * 0.65);
      _lookTarget.set(t.x + fwdX * 26, t.y + 0.95, t.z + fwdZ * 26);
      targetFov = 64 + Math.min(10, Math.abs(t.speedKmh) * 0.07) + (t.isBoosting ? 7 : 0);
      posLambda = 40;
      lookLambda = 28;
    } else {
      _desiredPos.set(
        t.x - rightX * 0.34 - fwdX * 0.05,
        t.y + 1.15 + t.suspension.heaveOffset,
        t.z - rightZ * 0.34 - fwdZ * 0.05
      );
      _lookTarget.set(
        t.x + fwdX * 24 - rightX * 0.34,
        t.y + 1.05,
        t.z + fwdZ * 24 - rightZ * 0.34
      );
      targetFov = 68 + (t.isBoosting ? 6 : 0);
      posLambda = 45;
      lookLambda = 32;
    }

    this.currentPos.x = THREE.MathUtils.damp(this.currentPos.x, _desiredPos.x, posLambda, dt);
    this.currentPos.y = THREE.MathUtils.damp(this.currentPos.y, _desiredPos.y, posLambda, dt);
    this.currentPos.z = THREE.MathUtils.damp(this.currentPos.z, _desiredPos.z, posLambda, dt);

    this.currentLook.x = THREE.MathUtils.damp(this.currentLook.x, _lookTarget.x, lookLambda, dt);
    this.currentLook.y = THREE.MathUtils.damp(this.currentLook.y, _lookTarget.y, lookLambda, dt);
    this.currentLook.z = THREE.MathUtils.damp(this.currentLook.z, _lookTarget.z, lookLambda, dt);

    // Subtle impact + high-speed/off-road cinematic shake
    const offroadRumble = t.surfaceType === 'offroad' ? Math.min(0.06, Math.abs(t.speedMps) * 0.0025) : 0;
    const shake = t.impactMagnitude * 0.28 + offroadRumble;
    const sx = shake > 0.002 ? (Math.random() - 0.5) * shake : 0;
    const sy = shake > 0.002 ? (Math.random() - 0.5) * shake : 0;

    this.camera.position.set(this.currentPos.x + sx, this.currentPos.y + sy, this.currentPos.z);
    this.camera.lookAt(this.currentLook);

    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
      this.camera.updateProjectionMatrix();
    }
  }
}
