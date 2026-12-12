import * as THREE from 'three';

export interface SuspensionState {
  pitchRad: number;
  rollRad: number;
  heaveOffset: number;
  wheelOffsets: [number, number, number, number]; // FL, FR, RL, RR
}

/**
 * 4-corner spring-damper suspension & chassis pitch/roll solver
 * driven by longitudinal acceleration, lateral cornering G-force, and terrain elevation.
 */
export class SuspensionSolver {
  private pitch = 0;
  private pitchVel = 0;
  private roll = 0;
  private rollVel = 0;
  private heave = 0;
  private heaveVel = 0;

  public readonly state: SuspensionState = {
    pitchRad: 0,
    rollRad: 0,
    heaveOffset: 0,
    wheelOffsets: [0, 0, 0, 0],
  };

  public update(
    dt: number,
    longAccelMps2: number,
    latAccelMps2: number,
    terrainYCenter: number,
    terrainYWheels: [number, number, number, number]
  ): SuspensionState {
    const springK = 52;
    const damperC = 11.5;

    // Target body pitch (squat on acceleration, dive on braking) and roll
    const targetPitch = THREE.MathUtils.clamp(-longAccelMps2 * 0.0042, -0.055, 0.055);
    const targetRoll = THREE.MathUtils.clamp(latAccelMps2 * 0.0052, -0.075, 0.075);

    const avgWheelY =
      (terrainYWheels[0] + terrainYWheels[1] + terrainYWheels[2] + terrainYWheels[3]) * 0.25;
    const targetHeave = THREE.MathUtils.clamp(avgWheelY - terrainYCenter, -0.18, 0.18);

    // Second-order damped spring integration
    this.pitchVel += ((targetPitch - this.pitch) * springK - this.pitchVel * damperC) * dt;
    this.pitch += this.pitchVel * dt;

    this.rollVel += ((targetRoll - this.roll) * springK - this.rollVel * damperC) * dt;
    this.roll += this.rollVel * dt;

    this.heaveVel += ((targetHeave - this.heave) * 75 - this.heaveVel * 14) * dt;
    this.heave += this.heaveVel * dt;

    this.state.pitchRad = this.pitch;
    this.state.rollRad = this.roll;
    this.state.heaveOffset = this.heave;
    for (let i = 0; i < 4; i++) {
      this.state.wheelOffsets[i] = THREE.MathUtils.clamp(
        terrainYWheels[i] - terrainYCenter - this.heave,
        -0.14,
        0.14
      );
    }

    return this.state;
  }

  public reset(): void {
    this.pitch = 0;
    this.pitchVel = 0;
    this.roll = 0;
    this.rollVel = 0;
    this.heave = 0;
    this.heaveVel = 0;
  }
}
