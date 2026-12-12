export interface TireParams {
  maxLateralGrip: number;
  corneringStiffness: number;
  rollingResistance: number;
}

export const DEFAULT_TIRE_PARAMS: TireParams = {
  maxLateralGrip: 1.18,
  corneringStiffness: 7.4,
  rollingResistance: 0.015,
};

/**
 * Computes lateral tire force factor using a smooth Pacejka-inspired curve,
 * supporting progressive breakaway drifting under handbrake or wet roads.
 */
export function computeLateralGripForce(
  lateralSpeed: number,
  forwardSpeed: number,
  normalLoadN: number,
  surfaceGrip: number,
  handbrakeRear: boolean,
  params: TireParams = DEFAULT_TIRE_PARAMS
): { forceN: number; slipRatio: number } {
  const absFwd = Math.max(1.5, Math.abs(forwardSpeed));
  const slipAngle = Math.atan2(lateralSpeed, absFwd);
  const effectiveMu =
    params.maxLateralGrip * surfaceGrip * (handbrakeRear ? 0.34 : 1.0);

  // Smooth saturation curve: sin(C * atan(B * slip))
  const B = handbrakeRear ? 2.4 : params.corneringStiffness;
  const C = 1.38;
  const normCurve = Math.sin(C * Math.atan(B * slipAngle));
  const forceN = -normalLoadN * effectiveMu * normCurve;
  const slipRatio = Math.min(1, Math.abs(slipAngle) / 0.45);
  return { forceN, slipRatio };
}
