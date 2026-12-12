import * as THREE from 'three';

export type WeatherMode = 'clear' | 'cloudy' | 'rain';

/**
 * Simulates Khuzestan atmospheric conditions (Clear desert sun, Cloudy dust/haze, Rain)
 * with GPU raindrop streaks and wet-surface road friction scaling.
 */
export class WeatherSystem {
  public mode: WeatherMode = 'clear';
  public overcastAmount = 0;
  public rainAmount = 0;
  public roadGripMultiplier = 1.0;

  private readonly rainCount = 900;
  private readonly rainPoints: THREE.Points;
  private readonly rainPositions: Float32Array;
  private readonly rainBoxSize = 48;

  constructor(scene: THREE.Scene) {
    this.rainPositions = new Float32Array(this.rainCount * 3);
    for (let i = 0; i < this.rainCount; i++) {
      this.rainPositions[i * 3] = (Math.random() - 0.5) * this.rainBoxSize;
      this.rainPositions[i * 3 + 1] = Math.random() * 24;
      this.rainPositions[i * 3 + 2] = (Math.random() - 0.5) * this.rainBoxSize;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xc9dff5,
      size: 0.22,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    this.rainPoints = new THREE.Points(geo, mat);
    this.rainPoints.frustumCulled = false;
    this.rainPoints.visible = false;
    scene.add(this.rainPoints);
  }

  public setWeather(mode: WeatherMode): void {
    this.mode = mode;
  }

  public update(dt: number, anchorX: number, anchorY: number, anchorZ: number): boolean {
    const targetOvercast = this.mode === 'clear' ? 0 : this.mode === 'cloudy' ? 0.65 : 0.85;
    const targetRain = this.mode === 'rain' ? 1.0 : 0.0;

    const prevWet = this.rainAmount > 0.35;
    this.overcastAmount = THREE.MathUtils.damp(this.overcastAmount, targetOvercast, 2.5, dt);
    this.rainAmount = THREE.MathUtils.damp(this.rainAmount, targetRain, 2.5, dt);
    this.roadGripMultiplier = 1.0 - this.rainAmount * 0.28;

    const isWetNow = this.rainAmount > 0.35;
    this.rainPoints.visible = this.rainAmount > 0.05;
    if (this.rainPoints.visible) {
      this.rainPoints.position.set(anchorX, anchorY, anchorZ);
      const pos = this.rainPositions;
      const fallSpeed = 24;
      for (let i = 0; i < this.rainCount; i++) {
        pos[i * 3 + 1] -= fallSpeed * dt;
        pos[i * 3] -= 2.2 * dt;
        if (pos[i * 3 + 1] < -1) {
          pos[i * 3 + 1] = 22 + Math.random() * 4;
          pos[i * 3] = (Math.random() - 0.5) * this.rainBoxSize;
          pos[i * 3 + 2] = (Math.random() - 0.5) * this.rainBoxSize;
        }
      }
      this.rainPoints.geometry.attributes.position.needsUpdate = true;
      (this.rainPoints.material as THREE.PointsMaterial).opacity = 0.62 * this.rainAmount;
    }

    return prevWet !== isWetNow;
  }

  public dispose(): void {
    this.rainPoints.geometry.dispose();
    (this.rainPoints.material as THREE.Material).dispose();
  }
}
