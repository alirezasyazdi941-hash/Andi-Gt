import * as THREE from 'three';
import { BuildingGenerator } from './BuildingGenerator';
import { RoadNetwork } from './RoadNetwork';
import { TerrainLoader } from './TerrainLoader';
import { SuspensionSolver, SuspensionState } from './Suspension';
import { computeLateralGripForce } from './TireModel';
import { CAR_CATALOG, CarId, CarSpec, IRANIAN_CARS } from './VehicleCatalog';
export type IranianCarId = CarId;
export type IranianCarSpec = CarSpec;

export interface VehicleInput {
  throttle: number; // 0..1
  brake: number; // 0..1
  steer: number; // -1 (right) .. +1 (left)
  handbrake: boolean;
  boost: boolean;
}

export interface VehicleTelemetry {
  x: number;
  y: number;
  z: number;
  headingRad: number;
  speedKmh: number;
  speedMps: number;
  rpm: number;
  gear: number; // -1 = R, 0 = N, 1..6
  steerAngleRad: number;
  wheelSpinRad: number;
  driftIntensity: number; // 0..1
  isBraking: boolean;
  isReversing: boolean;
  isBoosting: boolean;
  nitroCharge: number; // 0..100
  health: number; // 0..100
  impactMagnitude: number; // 0..1 for camera shake
  surfaceType: 'asphalt' | 'offroad';
  suspension: SuspensionState;
}

const GEAR_RATIOS = [3.65, 2.18, 1.48, 1.12, 0.89, 0.74];
const FINAL_DRIVE = 3.72;

/**
 * Full rigid-body 4-wheel Iranian vehicle physics simulation:
 * - Tuned per Iranian car spec (Dena+ Turbo, Peugeot Pars, Samand LX, Pride 131)
 * - 6-speed gearbox + Nitro boost + Weight transfer + Pacejka lateral slip
 * - Building OBB & dynamic AI traffic vehicle impulse collisions
 */
export class VehiclePhysics {
  public x = 0;
  public y = 0;
  public z = 0;
  public headingRad = 0;
  public vx = 0;
  public vz = 0;
  public yawRate = 0;

  private spec: CarSpec = CAR_CATALOG.dena_plus;
  private steerAngle = 0;
  private wheelSpin = 0;
  private gear = 1;
  private rpm = 850;
  private prevFwdSpeed = 0;
  private prevLatSpeed = 0;
  private nitroCharge = 100;
  private health = 100;
  private impactMagnitude = 0;

  private readonly wheelRadius = 0.33;
  private readonly suspension = new SuspensionSolver();
  public readonly telemetry: VehicleTelemetry;

  constructor(
    private readonly terrain: TerrainLoader,
    private readonly roadNetwork: RoadNetwork,
    private readonly buildingGen: BuildingGenerator
  ) {
    this.telemetry = {
      x: 0,
      y: 0,
      z: 0,
      headingRad: 0,
      speedKmh: 0,
      speedMps: 0,
      rpm: 850,
      gear: 1,
      steerAngleRad: 0,
      wheelSpinRad: 0,
      driftIntensity: 0,
      isBraking: false,
      isReversing: false,
      isBoosting: false,
      nitroCharge: 100,
      health: 100,
      impactMagnitude: 0,
      surfaceType: 'asphalt',
      suspension: this.suspension.state,
    };
  }

  public setCarSpec(carId: IranianCarId): void {
    this.spec = IRANIAN_CARS[carId];
  }

  public spawnAt(x: number, z: number, headingRad: number): void {
    this.x = x;
    this.z = z;
    this.y = this.terrain.getHeightAt(x, z);
    this.headingRad = headingRad;
    this.vx = 0;
    this.vz = 0;
    this.yawRate = 0;
    this.steerAngle = 0;
    this.gear = 1;
    this.rpm = 850;
    this.prevFwdSpeed = 0;
    this.prevLatSpeed = 0;
    this.nitroCharge = 100;
    this.health = 100;
    this.impactMagnitude = 0;
    this.suspension.reset();
    this.syncTelemetry(0, 0, false, false, false, 'asphalt');
  }

  public repair(): void {
    this.health = 100;
    this.nitroCharge = 100;
  }

  public step(
    dt: number,
    input: VehicleInput,
    weatherGripMultiplier: number,
    steerSensitivity = 1.0,
    trafficColliders: { x: number; z: number; radius: number; onHit?: () => void }[] = []
  ): VehicleTelemetry {
    const safeDt = Math.min(dt, 0.04);
    this.impactMagnitude = Math.max(0, this.impactMagnitude - safeDt * 3.5);

    const fwdX = -Math.sin(this.headingRad);
    const fwdZ = -Math.cos(this.headingRad);
    const rightX = Math.cos(this.headingRad);
    const rightZ = -Math.sin(this.headingRad);

    const fwdSpeed = this.vx * fwdX + this.vz * fwdZ;
    const latSpeed = this.vx * rightX + this.vz * rightZ;
    const totalSpeed = Math.hypot(this.vx, this.vz);

    const nearestRoad = this.roadNetwork.findNearestRoad(this.x, this.z, 22);
    const onRoad =
      nearestRoad !== null && nearestRoad.distance <= nearestRoad.segment.width * 0.5 + 1.2;
    const surfaceType = onRoad ? 'asphalt' : 'offroad';
    const baseSurfaceGrip = (onRoad ? 1.0 : 0.72) * weatherGripMultiplier;

    const maxSteer = THREE.MathUtils.lerp(0.62, 0.28, Math.min(1, totalSpeed / 38));
    const targetSteer = input.steer * maxSteer * steerSensitivity;
    this.steerAngle = THREE.MathUtils.damp(this.steerAngle, targetSteer, 9.5, safeDt);

    // Nitro boost logic
    const isBoosting = input.boost && input.throttle > 0.1 && this.nitroCharge > 2 && fwdSpeed > 1.5;
    if (isBoosting) {
      this.nitroCharge = Math.max(0, this.nitroCharge - safeDt * 24);
    } else {
      this.nitroCharge = Math.min(100, this.nitroCharge + safeDt * 6.5);
    }

    let driveForce = 0;
    let brakeForce = 0;
    let isBraking = false;
    let isReversing = false;

    const maxSpeedMps = (this.spec.topSpeedKmh / 3.6) * (isBoosting ? 1.18 : 1.0);

    if (input.brake > 0.05) {
      if (fwdSpeed > 0.8) {
        brakeForce = input.brake * 12800;
        isBraking = true;
      } else {
        this.gear = -1;
        isReversing = true;
        if (fwdSpeed > -14) {
          driveForce = -input.brake * 5400;
        }
      }
    } else if (input.throttle > 0.05) {
      if (fwdSpeed < -0.8) {
        brakeForce = input.throttle * 11500;
        isBraking = true;
      } else if (fwdSpeed < maxSpeedMps) {
        if (this.gear < 1) this.gear = 1;
        const speedKmh = Math.abs(fwdSpeed) * 3.6;
        const shiftUp = [0, 32, 62, 95, 134, 172];
        while (this.gear < 6 && speedKmh > shiftUp[this.gear]) this.gear++;
        while (this.gear > 1 && speedKmh < shiftUp[this.gear - 1] * 0.78) this.gear--;

        const ratio = GEAR_RATIOS[this.gear - 1] * FINAL_DRIVE;
        const wheelRpm = (Math.abs(fwdSpeed) / (2 * Math.PI * this.wheelRadius)) * 60;
        const targetRpm = THREE.MathUtils.clamp(900 + wheelRpm * ratio, 900, 6800);
        this.rpm = THREE.MathUtils.damp(this.rpm, targetRpm, 10, safeDt);

        const rpmNorm = (this.rpm - 900) / 5900;
        const torqueNm =
          this.spec.engine.peakTorqueNm * (0.68 + 0.42 * Math.sin(rpmNorm * Math.PI * 0.85)) *
          (isBoosting ? 1.55 : 1.0);
        const rawTraction = (torqueNm * ratio * 0.9) / this.wheelRadius;
        driveForce =
          input.throttle *
          Math.min(rawTraction, this.spec.massKg * 9.81 * baseSurfaceGrip * (isBoosting ? 1.15 : 0.92));
      }
    } else {
      const targetIdle = Math.max(850, (Math.abs(fwdSpeed) / 45) * 4200);
      this.rpm = THREE.MathUtils.damp(this.rpm, targetIdle, 6, safeDt);
    }

    if (isReversing) {
      this.rpm = THREE.MathUtils.damp(this.rpm, 1100 + Math.abs(fwdSpeed) * 240, 8, safeDt);
    }

    if (input.handbrake) {
      brakeForce += 6800;
      isBraking = true;
    }

    const longAccel = (fwdSpeed - this.prevFwdSpeed) / safeDt;
    const latAccel = (latSpeed - this.prevLatSpeed) / safeDt;
    this.prevFwdSpeed = fwdSpeed;
    this.prevLatSpeed = latSpeed;

    const totalWeight = this.spec.massKg * 9.81;
    const transfer = THREE.MathUtils.clamp(
      (longAccel * this.spec.massKg * 0.5) / this.spec.wheelbaseM,
      -2600,
      2600
    );
    const frontLoad = totalWeight * 0.52 - transfer;
    const rearLoad = totalWeight * 0.48 + transfer;

    const frontLatSpeed =
      latSpeed + this.yawRate * (this.spec.wheelbaseM * 0.48) - fwdSpeed * Math.sin(this.steerAngle);
    const rearLatSpeed = latSpeed - this.yawRate * (this.spec.wheelbaseM * 0.52);

    const tireParams = {
      maxLateralGrip: this.spec.maxGrip,
      corneringStiffness: 7.4,
      rollingResistance: 0.015,
    };

    const frontGrip = computeLateralGripForce(
      frontLatSpeed,
      fwdSpeed,
      frontLoad,
      baseSurfaceGrip,
      false,
      tireParams
    );
    const rearGrip = computeLateralGripForce(
      rearLatSpeed,
      fwdSpeed,
      rearLoad,
      baseSurfaceGrip,
      input.handbrake,
      tireParams
    );

    const totalLatForce = frontGrip.forceN + rearGrip.forceN;
    const yawTorque =
      frontGrip.forceN * (this.spec.wheelbaseM * 0.48) -
      rearGrip.forceN * (this.spec.wheelbaseM * 0.52);

    const aeroDrag = 0.41 * fwdSpeed * Math.abs(fwdSpeed);
    const rolling = (onRoad ? 185 : 400) * Math.sign(fwdSpeed);
    const brakeSigned = Math.abs(fwdSpeed) > 0.25 ? -Math.sign(fwdSpeed) * brakeForce : 0;

    const netFwdForce = driveForce + brakeSigned - aeroDrag - rolling;
    const fwdAcc = netFwdForce / this.spec.massKg;
    const latAcc = totalLatForce / this.spec.massKg;

    const nextFwdSpeed =
      Math.abs(fwdSpeed) < 0.22 && Math.abs(driveForce) < 50 && brakeForce > 0
        ? 0
        : fwdSpeed + fwdAcc * safeDt;
    const nextLatSpeed =
      totalSpeed < 0.15 && Math.abs(driveForce) < 50 ? 0 : latSpeed + latAcc * safeDt;

    this.vx = fwdX * nextFwdSpeed + rightX * nextLatSpeed;
    this.vz = fwdZ * nextFwdSpeed + rightZ * nextLatSpeed;

    const yawInertia = this.spec.massKg * 1.68;
    this.yawRate += (yawTorque / yawInertia) * safeDt;
    if (totalSpeed < 0.6) {
      this.yawRate *= 0.72;
    } else {
      this.yawRate *= Math.exp(-1.45 * safeDt);
    }

    this.headingRad += this.yawRate * safeDt;
    this.x += this.vx * safeDt;
    this.z += this.vz * safeDt;

    this.resolveBuildingCollisions();
    this.resolveTrafficCollisions(trafficColliders);

    const centerY = this.terrain.getHeightAt(this.x, this.z);
    this.y = centerY;

    const halfWb = this.spec.wheelbaseM * 0.5;
    const wyFL = this.terrain.getHeightAt(
      this.x + fwdX * halfWb - rightX * (this.spec.trackFrontM * 0.5),
      this.z + fwdZ * halfWb - rightZ * (this.spec.trackFrontM * 0.5)
    );
    const wyFR = this.terrain.getHeightAt(
      this.x + fwdX * halfWb + rightX * (this.spec.trackFrontM * 0.5),
      this.z + fwdZ * halfWb + rightZ * (this.spec.trackFrontM * 0.5)
    );
    const wyRL = this.terrain.getHeightAt(
      this.x - fwdX * halfWb - rightX * (this.spec.trackFrontM * 0.5),
      this.z - fwdZ * halfWb - rightZ * (this.spec.trackFrontM * 0.5)
    );
    const wyRR = this.terrain.getHeightAt(
      this.x - fwdX * halfWb + rightX * (this.spec.trackFrontM * 0.5),
      this.z - fwdZ * halfWb + rightZ * (this.spec.trackFrontM * 0.5)
    );

    this.suspension.update(safeDt, longAccel, latAccel, centerY, [wyFL, wyFR, wyRL, wyRR]);
    this.wheelSpin += (nextFwdSpeed / this.wheelRadius) * safeDt;

    const driftIntensity = THREE.MathUtils.clamp(
      Math.max(rearGrip.slipRatio, Math.abs(nextLatSpeed) / 10) * (totalSpeed > 4 ? 1 : 0),
      0,
      1
    );

    this.syncTelemetry(
      nextFwdSpeed,
      totalSpeed,
      isBraking,
      isReversing,
      isBoosting,
      surfaceType,
      driftIntensity
    );
    return this.telemetry;
  }

  private resolveBuildingCollisions(): void {
    const carRadius = 1.6;
    const nearby = this.buildingGen.queryCollidersNear(this.x, this.z, 22);
    for (const c of nearby) {
      if (
        this.x + carRadius < c.minX ||
        this.x - carRadius > c.maxX ||
        this.z + carRadius < c.minZ ||
        this.z - carRadius > c.maxZ
      ) {
        continue;
      }

      const dx = this.x - c.cx;
      const dz = this.z - c.cz;
      const cos = Math.cos(-c.rotY);
      const sin = Math.sin(-c.rotY);
      const lx = dx * cos + dz * sin;
      const lz = -dx * sin + dz * cos;

      const clampedX = THREE.MathUtils.clamp(lx, -c.halfW, c.halfW);
      const clampedZ = THREE.MathUtils.clamp(lz, -c.halfD, c.halfD);
      const diffX = lx - clampedX;
      const diffZ = lz - clampedZ;
      const distSq = diffX * diffX + diffZ * diffZ;

      if (distSq < carRadius * carRadius) {
        const dist = Math.sqrt(distSq) || 0.001;
        const pen = carRadius - dist;
        let lnx = diffX / dist;
        let lnz = diffZ / dist;

        if (dist < 0.01) {
          const px = c.halfW - Math.abs(lx);
          const pz = c.halfD - Math.abs(lz);
          if (px < pz) {
            lnx = Math.sign(lx) || 1;
            lnz = 0;
          } else {
            lnx = 0;
            lnz = Math.sign(lz) || 1;
          }
        }

        const wCos = Math.cos(c.rotY);
        const wSin = Math.sin(c.rotY);
        const wnx = lnx * wCos + lnz * wSin;
        const wnz = -lnx * wSin + lnz * wCos;

        this.x += wnx * pen;
        this.z += wnz * pen;

        const vDotN = this.vx * wnx + this.vz * wnz;
        if (vDotN < 0) {
          const impact = Math.min(1, Math.abs(vDotN) / 22);
          if (impact > 0.2) {
            this.impactMagnitude = Math.max(this.impactMagnitude, impact);
            this.health = Math.max(10, this.health - impact * 6);
          }
          this.vx -= 1.32 * vDotN * wnx;
          this.vz -= 1.32 * vDotN * wnz;
          this.vx *= 0.85;
          this.vz *= 0.85;
          this.yawRate *= 0.5;
        }
      }
    }
  }

  private resolveTrafficCollisions(
    traffic: { x: number; z: number; radius: number; onHit?: () => void }[]
  ): void {
    const myRadius = 1.65;
    for (const tc of traffic) {
      const dx = this.x - tc.x;
      const dz = this.z - tc.z;
      const minD = myRadius + tc.radius;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD && dSq > 0.0001) {
        const d = Math.sqrt(dSq);
        const nx = dx / d;
        const nz = dz / d;
        const pen = minD - d;
        this.x += nx * pen * 0.7;
        this.z += nz * pen * 0.7;

        const vDotN = this.vx * nx + this.vz * nz;
        if (vDotN < 0) {
          const impact = Math.min(1, Math.abs(vDotN) / 18);
          this.impactMagnitude = Math.max(this.impactMagnitude, impact);
          this.health = Math.max(10, this.health - impact * 8);
          this.vx -= 1.45 * vDotN * nx;
          this.vz -= 1.45 * vDotN * nz;
          this.vx *= 0.82;
          this.vz *= 0.82;
          tc.onHit?.();
        }
      }
    }
  }

  private syncTelemetry(
    fwdSpeed: number,
    totalSpeed: number,
    isBraking: boolean,
    isReversing: boolean,
    isBoosting: boolean,
    surfaceType: 'asphalt' | 'offroad',
    driftIntensity = 0
  ): void {
    this.telemetry.x = this.x;
    this.telemetry.y = this.y;
    this.telemetry.z = this.z;
    this.telemetry.headingRad = this.headingRad;
    this.telemetry.speedMps = fwdSpeed;
    this.telemetry.speedKmh = Math.round(totalSpeed * 3.6);
    this.telemetry.rpm = Math.round(this.rpm);
    this.telemetry.gear = this.gear;
    this.telemetry.steerAngleRad = this.steerAngle;
    this.telemetry.wheelSpinRad = this.wheelSpin;
    this.telemetry.driftIntensity = driftIntensity;
    this.telemetry.isBraking = isBraking;
    this.telemetry.isReversing = isReversing;
    this.telemetry.isBoosting = isBoosting;
    this.telemetry.nitroCharge = Math.round(this.nitroCharge);
    this.telemetry.health = Math.round(this.health);
    this.telemetry.impactMagnitude = this.impactMagnitude;
    this.telemetry.surfaceType = surfaceType;
    this.telemetry.suspension = this.suspension.state;
  }
}
