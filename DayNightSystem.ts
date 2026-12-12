import * as THREE from 'three';
import { CityMaterialLibrary } from './MaterialSystem';
import { createAtmosphericSkyDome } from './ShaderLibrary';

export type TimePreset = 'sunrise' | 'morning' | 'noon' | 'sunset' | 'night';

const PRESET_HOURS: Record<TimePreset, number> = {
  sunrise: 6.1,
  morning: 9.2,
  noon: 13.0,
  sunset: 17.85,
  night: 22.0,
};

const _sunColor = new THREE.Color();
const _skyTop = new THREE.Color();
const _horizon = new THREE.Color();
const _ground = new THREE.Color();

export class DayNightSystem {
  public timeHours = 17.5; // Golden-hour GTA Khuzestan default
  public autoCycle = false;
  public nightFactor = 0;

  public readonly sunLight: THREE.DirectionalLight;
  public readonly hemiLight: THREE.HemisphereLight;
  public readonly skyDome: ReturnType<typeof createAtmosphericSkyDome>;

  private shadowRange = 85;
  private readonly fog: THREE.FogExp2;
  private elapsed = 0;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly materials: CityMaterialLibrary
  ) {
    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.2);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 360;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.updateShadowFrustum(this.shadowRange);
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.hemiLight = new THREE.HemisphereLight(0x9ac6eb, 0x7c654d, 0.78);
    this.scene.add(this.hemiLight);

    this.skyDome = createAtmosphericSkyDome();
    this.scene.add(this.skyDome.mesh);

    this.fog = new THREE.FogExp2(0xd2c4af, 0.00075);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color(0xd2c4af);
  }

  public setPreset(preset: TimePreset): void {
    this.timeHours = PRESET_HOURS[preset];
  }

  public setShadowQuality(profile: 'LOW' | 'MEDIUM' | 'HIGH' | 'ULTRA', isSoftwareGl: boolean): void {
    if (isSoftwareGl || profile === 'LOW') {
      this.sunLight.castShadow = !isSoftwareGl;
      this.sunLight.shadow.mapSize.set(512, 512);
      this.shadowRange = 55;
    } else if (profile === 'MEDIUM') {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(1024, 1024);
      this.shadowRange = 75;
    } else if (profile === 'HIGH') {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(2048, 2048);
      this.shadowRange = 95;
    } else {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(2048, 2048);
      this.shadowRange = 115;
    }
    this.updateShadowFrustum(this.shadowRange);
    if (this.sunLight.shadow.map) {
      this.sunLight.shadow.map.dispose();
      this.sunLight.shadow.map = null;
    }
  }

  private updateShadowFrustum(d: number): void {
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.updateProjectionMatrix();
  }

  public update(
    dt: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    overcastAmount: number,
    rainAmount: number
  ): void {
    this.elapsed += dt;
    if (this.autoCycle) {
      this.timeHours = (this.timeHours + dt * 0.08) % 24;
    }

    const sunAngle = ((this.timeHours - 6) / 12.5) * Math.PI;
    const elevation = Math.sin(sunAngle);
    const azimuth = Math.cos(sunAngle);

    const sunDirX = azimuth * 0.85;
    const sunDirY = elevation;
    const sunDirZ = -0.45;
    const sunVecLen = Math.hypot(sunDirX, sunDirY, sunDirZ);
    const nx = sunDirX / sunVecLen;
    const ny = sunDirY / sunVecLen;
    const nz = sunDirZ / sunVecLen;

    this.nightFactor = THREE.MathUtils.clamp((-elevation + 0.08) * 3.5, 0, 1);
    const dayFactor = 1 - this.nightFactor;
    const goldenFactor =
      THREE.MathUtils.clamp(1 - Math.abs(elevation - 0.14) * 3.0, 0, 1) *
      (1 - overcastAmount * 0.6);

    this.skyDome.mesh.position.set(playerX, playerY, playerZ);
    const lightDist = 140;
    const effectiveY = Math.max(0.22, elevation) * lightDist;
    this.sunLight.position.set(
      playerX + nx * lightDist,
      playerY + effectiveY,
      playerZ + nz * lightDist
    );
    this.sunLight.target.position.set(playerX, playerY, playerZ);
    this.sunLight.target.updateMatrixWorld();

    if (this.nightFactor > 0.7) {
      _sunColor.setHex(0x88a8d4);
      _skyTop.setHex(0x070e1b);
      _horizon.setHex(0x162235);
      _ground.setHex(0x14171f);
    } else if (goldenFactor > 0.28) {
      _sunColor.setHex(0xffa652).lerp(new THREE.Color(0xfff0d4), 1 - goldenFactor);
      _skyTop.setHex(0x214570).lerp(new THREE.Color(0x3a6a9c), 1 - goldenFactor);
      _horizon.setHex(0xeb985b).lerp(new THREE.Color(0xdcc9ae), 1 - goldenFactor);
      _ground.setHex(0x705843);
    } else {
      _sunColor.setHex(0xfff4df);
      _skyTop.setHex(0x2f74bd);
      _horizon.setHex(0xd4cbb8);
      _ground.setHex(0x8c775c);
    }

    if (overcastAmount > 0.01) {
      const cloudGray = new THREE.Color(this.nightFactor > 0.5 ? 0x1a2029 : 0x89929c);
      _skyTop.lerp(cloudGray, overcastAmount * 0.75);
      _horizon.lerp(cloudGray, overcastAmount * 0.75);
      _sunColor.lerp(cloudGray, overcastAmount * 0.55);
    }

    this.sunLight.color.copy(_sunColor);
    const baseSunIntensity =
      this.nightFactor > 0.6
        ? 0.45
        : THREE.MathUtils.lerp(0.7, 2.45, Math.max(0, elevation));
    this.sunLight.intensity = baseSunIntensity * (1 - overcastAmount * 0.52);

    this.hemiLight.color.copy(_skyTop).lerp(_horizon, 0.45);
    this.hemiLight.groundColor.copy(_ground);
    this.hemiLight.intensity = (0.34 + dayFactor * 0.58) * (1 - overcastAmount * 0.2);

    this.skyDome.uniforms.uTopColor.value.copy(_skyTop);
    this.skyDome.uniforms.uHorizonColor.value.copy(_horizon);
    this.skyDome.uniforms.uSunDirection.value.set(nx, ny, nz);
    this.skyDome.uniforms.uSunColor.value.copy(_sunColor);
    this.skyDome.uniforms.uSunGlow.value =
      (1 - overcastAmount * 0.85) * (1 - this.nightFactor * 0.8);
    this.skyDome.uniforms.uNightFactor.value = this.nightFactor;
    this.skyDome.uniforms.uTime.value = this.elapsed;

    this.fog.color.copy(_horizon);
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(_horizon);
    }
    this.fog.density =
      0.00055 + overcastAmount * 0.0008 + rainAmount * 0.0012 + this.nightFactor * 0.00032;

    const windowGlow = Math.pow(this.nightFactor, 1.25) * 1.3;
    this.materials.buildingFacadeA.emissiveIntensity = windowGlow;
    this.materials.buildingFacadeB.emissiveIntensity = windowGlow;
    this.materials.buildingFacadeC.emissiveIntensity = windowGlow * 0.95;
    this.materials.shopSign.emissiveIntensity = 0.22 + this.nightFactor * 1.45;
    this.materials.streetLampBulb.emissiveIntensity = 0.25 + this.nightFactor * 2.5;
  }

  public getFormattedClock(): string {
    const h = Math.floor(this.timeHours) % 24;
    const m = Math.floor((this.timeHours % 1) * 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }
}
