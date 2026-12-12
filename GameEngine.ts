import * as THREE from 'three';
import { CameraController, CameraMode } from './CameraController';
import {
  ActiveChallengeState,
  challengeToWaypoint,
  StreetChallenge,
} from './MissionSystem';
import { ActiveNavigationState, CityWaypoint, NavigationSystem } from './NavigationSystem';
import { BuildingGenerator } from './BuildingGenerator';
import { CityDataLoader, DataCoverageReport } from './CityDataLoader';
import { CitySectorManager, StreamingDiagnostics } from './CitySectorManager';
import { GeographicProjection } from './GeographicProjection';
import { RoadNetwork } from './RoadNetwork';
import { TerrainLoader } from './TerrainLoader';
import { createCityMaterials, createEnvironmentMap } from './MaterialSystem';
import { GraphicsQuality, PostProcessingPipeline } from './PostProcessing';
import { createZagrosHorizonRing } from './ShaderLibrary';
import { CAR_CATALOG, CarId, IRANIAN_CARS } from './VehicleCatalog';
type IranianCarId = CarId;
import { TouchControlState, VehicleController } from './VehicleController';
import { VehicleModel } from './VehicleModel';
import { VehiclePhysics } from './VehiclePhysics';
import { DayNightSystem, TimePreset } from './DayNightSystem';
import { EffectsSystem } from './EffectsSystem';
import { PedestrianSystem } from './PedestrianSystem';
import { TrafficSystem } from './TrafficSystem';
import { WeatherMode, WeatherSystem } from './WeatherSystem';
import {
  applyRendererQuality,
  createManagedRenderer,
  detectHardwareCapabilities,
  HardwareCapabilities,
  scheduleAfterSoftwareDraw,
} from './Renderer';

export interface HudSnapshot {
  speedKmh: number;
  rpm: number;
  gear: number;
  nitroCharge: number;
  health: number;
  isBoosting: boolean;
  wantedLevel: number;
  geometricMode: boolean;
  carId: IranianCarId;
  carNameFa: string;
  carNameEn: string;
  headingDeg: number;
  lat: number;
  lon: number;
  elevationM: number;
  worldX: number;
  worldZ: number;
  currentRoadName: string;
  currentNeighborhood: string;
  surfaceType: 'asphalt' | 'offroad';
  cameraMode: CameraMode;
  headlightsOn: boolean;
  clockText: string;
  fps: number;
  resolutionScale: number;
  streaming: StreamingDiagnostics;
  navigation: ActiveNavigationState;
  challenge: ActiveChallengeState;
  trafficMarkers: { x: number; z: number; isPolice: boolean }[];
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onPauseRequested: () => void;
  onWebGlContextLost: () => void;
}

/**
 * Master open-world simulation & rendering orchestrator for ANDIMESHK: OPEN WORLD.
 */
export class GameEngine {
  public readonly capabilities: HardwareCapabilities;
  public readonly dataLoader: CityDataLoader;
  public readonly projection: GeographicProjection;
  public readonly terrain: TerrainLoader;
  public readonly roadNetwork: RoadNetwork;
  public readonly buildingGen: BuildingGenerator;
  public readonly navigation: NavigationSystem;
  public readonly coverageReport: DataCoverageReport;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly materials: ReturnType<typeof createCityMaterials>;
  private readonly envMap: THREE.Texture;
  private readonly sectorManager: CitySectorManager;
  private readonly dayNight: DayNightSystem;
  private readonly weather: WeatherSystem;
  private readonly traffic: TrafficSystem;
  private readonly pedestrians: PedestrianSystem;
  private readonly effects: EffectsSystem;
  private readonly vehiclePhysics: VehiclePhysics;
  private readonly vehicleModel: VehicleModel;
  private readonly vehicleController: VehicleController;
  private readonly cameraController: CameraController;
  private readonly postProcessing: PostProcessingPipeline;

  private readonly spawnPoint: { x: number; z: number; headingRad: number };
  private quality: GraphicsQuality;
  private weatherMode: WeatherMode = 'clear';
  private steerSensitivity = 1.0;
  private dynamicResEnabled = true;
  private resolutionScale = 1.0;

  private activeChallenge: ActiveChallengeState = {
    challenge: null,
    elapsedSec: 0,
    completed: false,
    bestTimeSec: null,
  };

  public mode: 'menu' | 'playing' | 'paused' = 'menu';
  private frameHandle = 0;
  private lastTimeMs = 0;
  private elapsedSec = 0;
  private hudEmitAcc = 0;
  private fpsSamples: number[] = [];
  private currentFps = 60;
  private disposed = false;

  constructor(
    private readonly mountEl: HTMLElement,
    private readonly callbacks: EngineCallbacks
  ) {
    this.capabilities = detectHardwareCapabilities();
    this.quality = this.capabilities.recommendedQuality;

    this.dataLoader = new CityDataLoader();
    const dataset = this.dataLoader.getCoreDataset();
    this.coverageReport = this.dataLoader.getCoverageReport();

    this.projection = new GeographicProjection(
      dataset.meta.origin.lat,
      dataset.meta.origin.lon
    );
    this.terrain = new TerrainLoader(dataset.dem, this.projection);
    this.roadNetwork = new RoadNetwork(dataset.roads, this.projection, this.terrain);
    this.buildingGen = new BuildingGenerator(
      dataset.buildings,
      this.projection,
      this.terrain,
      this.roadNetwork
    );

    this.renderer = createManagedRenderer(this.mountEl, this.capabilities);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      58,
      (this.mountEl.clientWidth || window.innerWidth) /
        (this.mountEl.clientHeight || window.innerHeight),
      0.25,
      5600
    );

    this.envMap = createEnvironmentMap(this.renderer);
    this.scene.environment = this.envMap;
    this.materials = createCityMaterials(this.renderer);

    const cityGroup = new THREE.Group();
    this.scene.add(cityGroup);
    this.scene.add(createZagrosHorizonRing());

    this.sectorManager = new CitySectorManager(
      cityGroup,
      this.projection,
      this.terrain,
      this.roadNetwork,
      this.buildingGen,
      this.materials,
      this.dataLoader,
      dataset.areas,
      dataset.railways
    );
    this.dayNight = new DayNightSystem(this.scene, this.materials);
    this.weather = new WeatherSystem(this.scene);
    this.traffic = new TrafficSystem(this.scene, this.roadNetwork, this.terrain);
    this.pedestrians = new PedestrianSystem(this.scene, this.roadNetwork, this.terrain);
    this.effects = new EffectsSystem(this.scene);
    this.navigation = new NavigationSystem(
      this.scene,
      dataset.landmarks,
      this.projection,
      this.roadNetwork,
      this.terrain
    );

    this.vehiclePhysics = new VehiclePhysics(this.terrain, this.roadNetwork, this.buildingGen);
    this.vehicleModel = new VehicleModel(this.materials.contactShadow, 'dena_plus');
    this.scene.add(this.vehicleModel.root);

    this.cameraController = new CameraController(
      this.camera,
      this.terrain,
      this.buildingGen
    );
    this.postProcessing = new PostProcessingPipeline(
      this.renderer,
      this.scene,
      this.camera,
      this.capabilities.isSoftwareGl
    );

    this.vehicleController = new VehicleController({
      onCycleCamera: () => {
        if (this.mode === 'playing') this.cameraController.cycleMode();
      },
      onResetVehicle: () => {
        if (this.mode === 'playing') this.resetVehicleToNearestRoad();
      },
      onTogglePause: () => {
        if (this.mode === 'playing' || this.mode === 'paused') {
          this.callbacks.onPauseRequested();
        }
      },
      onToggleHeadlights: () => {
        this.vehicleModel.headlightsOn = !this.vehicleModel.headlightsOn;
      },
      onToggleGeometricMode: () => {
        this.vehicleModel.setGeometricMode(!this.vehicleModel.geometricMode);
      },
    });

    const spawnSegment =
      this.roadNetwork.segments.find(
        (s) => s.name.includes('انقلاب') && s.tier === 'primary' && s.length > 25
      ) || this.roadNetwork.segments[0];

    const spawnX = (spawnSegment.ax + spawnSegment.bx) * 0.5;
    const spawnZ = (spawnSegment.az + spawnSegment.bz) * 0.5;
    const spawnHeading = Math.atan2(-spawnSegment.dirX, -spawnSegment.dirZ);
    this.spawnPoint = { x: spawnX, z: spawnZ, headingRad: spawnHeading };

    this.vehiclePhysics.spawnAt(spawnX, spawnZ, spawnHeading);
    this.vehicleModel.updateFromTelemetry(this.vehiclePhysics.telemetry, 0);
    this.cameraController.snapToVehicle(this.vehiclePhysics.telemetry);

    this.setGraphicsQuality(this.quality);
    this.sectorManager.update(spawnX, spawnZ, 0, 0);
    this.dayNight.update(0, spawnX, this.vehiclePhysics.y, spawnZ, 0, 0);

    if (!this.capabilities.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    window.addEventListener('resize', this.handleResize);

    this.lastTimeMs = performance.now();
    this.tick();
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onWebGlContextLost();
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = this.mountEl.clientWidth || window.innerWidth;
    const h = this.mountEl.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.postProcessing.resize(w, h);
  };

  public setMode(mode: 'menu' | 'playing' | 'paused'): void {
    this.mode = mode;
    if (mode === 'playing') {
      this.cameraController.snapToVehicle(this.vehiclePhysics.telemetry);
    } else if (mode === 'paused') {
      this.vehicleController.updateAudio(850, 0, true);
    }
  }

  public setGraphicsQuality(q: GraphicsQuality): void {
    this.quality = q;
    this.resolutionScale = 1.0;
    applyRendererQuality(this.renderer, this.capabilities, q, this.resolutionScale);
    this.sectorManager.setGraphicsProfile(q);
    this.dayNight.setShadowQuality(q, this.capabilities.isSoftwareGl);
    this.traffic.setDensityByQuality(q);
    this.pedestrians.setDensityByQuality(q);
    const w = this.mountEl.clientWidth || window.innerWidth;
    const h = this.mountEl.clientHeight || window.innerHeight;
    this.postProcessing.configure(q, w, h);
  }

  public selectCar(carId: IranianCarId): void {
    this.vehiclePhysics.setCarSpec(carId);
    this.vehicleModel.buildCar(carId, true);
    this.vehicleModel.updateFromTelemetry(
      this.vehiclePhysics.telemetry,
      this.dayNight.nightFactor
    );
  }

  public setGeometricMode(enabled: boolean): void {
    this.vehicleModel.setGeometricMode(enabled);
  }

  public getSelectedCarId(): IranianCarId {
    return this.vehicleModel.currentCar.id;
  }

  public getSelectedPaintHex(): number {
    return CAR_CATALOG[this.vehicleModel.currentCar.id].defaultPaintHex;
  }

  public setTimePreset(preset: TimePreset): void {
    this.dayNight.setPreset(preset);
  }

  public setAutoTimeCycle(enabled: boolean): void {
    this.dayNight.autoCycle = enabled;
  }

  public setWeatherMode(mode: WeatherMode): void {
    this.weatherMode = mode;
    this.weather.setWeather(mode);
  }

  public setCarPaint(hex: number): void {
    this.vehicleModel.setPaintColor(hex);
  }

  public setAudioEnabled(enabled: boolean): void {
    this.vehicleController.setAudioEnabled(enabled);
  }

  public setSteerSensitivity(val: number): void {
    this.steerSensitivity = val;
  }

  public setHeadlights(on: boolean): void {
    this.vehicleModel.headlightsOn = on;
  }

  public cycleCamera(): CameraMode {
    return this.cameraController.cycleMode();
  }

  public setCameraDistanceScale(scale: number): void {
    this.cameraController.chaseDistanceScale = scale;
  }

  public updateTouchControls(state: Partial<TouchControlState>): void {
    Object.assign(this.vehicleController.touchState, state);
  }

  public resetVehicleToNearestRoad(): void {
    const t = this.vehiclePhysics.telemetry;
    const nearest = this.roadNetwork.findNearestRoad(t.x, t.z, 120);
    if (nearest) {
      const heading = Math.atan2(-nearest.segment.dirX, -nearest.segment.dirZ);
      this.vehiclePhysics.spawnAt(nearest.projX, nearest.projZ, heading);
    } else {
      this.vehiclePhysics.spawnAt(
        this.spawnPoint.x,
        this.spawnPoint.z,
        this.spawnPoint.headingRad
      );
    }
    this.traffic.clearWanted();
    this.cameraController.snapToVehicle(this.vehiclePhysics.telemetry);
  }

  public repairAndClearWanted(): void {
    this.vehiclePhysics.repair();
    this.traffic.clearWanted();
  }

  public startChallenge(challenge: StreetChallenge | null): void {
    if (!challenge) {
      this.activeChallenge = {
        challenge: null,
        elapsedSec: 0,
        completed: false,
        bestTimeSec: null,
      };
      this.setNavigationDestination(null);
      return;
    }
    this.activeChallenge = {
      challenge,
      elapsedSec: 0,
      completed: false,
      bestTimeSec: null,
    };
    const wp = challengeToWaypoint(challenge, (lat, lon) =>
      this.projection.project(lat, lon)
    );
    this.setNavigationDestination(wp);
  }

  public teleportToWaypoint(wp: CityWaypoint): void {
    const nearest = this.roadNetwork.findNearestRoad(wp.x, wp.z, 90);
    if (nearest) {
      const heading = Math.atan2(-nearest.segment.dirX, -nearest.segment.dirZ);
      this.vehiclePhysics.spawnAt(nearest.projX, nearest.projZ, heading);
    } else {
      this.vehiclePhysics.spawnAt(wp.x, wp.z, 0);
    }
    this.cameraController.snapToVehicle(this.vehiclePhysics.telemetry);
  }

  public setNavigationDestination(wp: CityWaypoint | null): void {
    const t = this.vehiclePhysics.telemetry;
    this.navigation.setDestination(wp, t.x, t.z, this.scene);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = Math.max(0.001, (now - this.lastTimeMs) / 1000);
    this.lastTimeMs = now;
    const dt = Math.min(rawDt, 0.05);
    this.elapsedSec += dt;

    const instFps = 1 / rawDt;
    this.fpsSamples.push(instFps);
    if (this.fpsSamples.length > 24) this.fpsSamples.shift();
    this.currentFps = Math.round(
      this.fpsSamples.reduce((a, b) => a + b, 0) / this.fpsSamples.length
    );

    if (
      this.dynamicResEnabled &&
      !this.capabilities.isSoftwareGl &&
      this.mode === 'playing' &&
      this.fpsSamples.length >= 20
    ) {
      if (this.currentFps < 28 && this.resolutionScale > 0.72) {
        this.resolutionScale = Math.max(0.7, this.resolutionScale - 0.1);
        applyRendererQuality(this.renderer, this.capabilities, this.quality, this.resolutionScale);
        this.fpsSamples.length = 0;
      } else if (this.currentFps > 54 && this.resolutionScale < 1.0) {
        this.resolutionScale = Math.min(1.0, this.resolutionScale + 0.08);
        applyRendererQuality(this.renderer, this.capabilities, this.quality, this.resolutionScale);
        this.fpsSamples.length = 0;
      }
    }

    const t = this.vehiclePhysics.telemetry;

    if (this.mode === 'playing') {
      const input = this.vehicleController.getInput();
      this.vehiclePhysics.step(
        dt,
        input,
        this.weather.roadGripMultiplier,
        this.steerSensitivity,
        this.traffic.getTrafficColliders()
      );
      this.vehicleModel.updateFromTelemetry(t, this.dayNight.nightFactor);
      this.vehicleController.updateAudio(t.rpm, t.driftIntensity, false);
      this.cameraController.update(dt, t);
      this.traffic.update(dt, t.x, t.z, t.speedKmh, this.dayNight.nightFactor);
      this.pedestrians.update(dt, t.x, t.z);
      this.pedestrians.notifyVehicleNear(t.x, t.z, t.speedMps);
      this.effects.update(dt, t);

      if (this.activeChallenge.challenge && !this.activeChallenge.completed) {
        this.activeChallenge.elapsedSec += dt;
      }
    } else if (this.mode === 'menu') {
      this.vehicleModel.updateFromTelemetry(t, this.dayNight.nightFactor);
      this.cameraController.updatePreview(dt, t);
      this.traffic.update(dt, t.x, t.z, 0, this.dayNight.nightFactor);
      this.pedestrians.update(dt, t.x, t.z);
      this.pedestrians.notifyVehicleNear(t.x, t.z, t.speedMps);
    }

    const wetChanged = this.weather.update(dt, t.x, t.y, t.z);
    if (wetChanged) {
      this.sectorManager.setWetAsphalt(this.weather.rainAmount > 0.35);
    }
    this.dayNight.update(
      dt,
      t.x,
      t.y,
      t.z,
      this.weather.overcastAmount,
      this.weather.rainAmount
    );
    this.sectorManager.update(t.x, t.z, this.dayNight.nightFactor, this.elapsedSec);
    const navState = this.navigation.update(this.elapsedSec, t.x, t.z);

    if (this.activeChallenge.challenge && !this.activeChallenge.completed && navState.arrived) {
      this.activeChallenge.completed = true;
      this.activeChallenge.bestTimeSec = Math.round(this.activeChallenge.elapsedSec * 10) / 10;
    }

    this.postProcessing.updateEffects(t.speedKmh, t.isBoosting);
    this.postProcessing.render();

    this.hudEmitAcc += rawDt;
    if (this.hudEmitAcc >= 0.085) {
      this.hudEmitAcc = 0;
      const coord = this.projection.unproject(t.x, t.z);
      const nearestRoad = this.roadNetwork.findNearestRoad(t.x, t.z, 35);
      const nearestHood = this.findNearestNeighborhood(t.x, t.z);
      const headingDeg = (((-t.headingRad * 180) / Math.PI) % 360 + 360) % 360;

      this.callbacks.onHudUpdate({
        speedKmh: t.speedKmh,
        rpm: t.rpm,
        gear: t.gear,
        nitroCharge: t.nitroCharge,
        health: t.health,
        isBoosting: t.isBoosting,
        wantedLevel: this.traffic.wantedLevel,
        geometricMode: this.vehicleModel.geometricMode,
        carId: this.vehicleModel.currentCar.id,
        carNameFa: this.vehicleModel.currentCar.nameFa,
        carNameEn: this.vehicleModel.currentCar.nameEn,
        headingDeg: Math.round(headingDeg),
        lat: coord.lat,
        lon: coord.lon,
        elevationM: Math.round(this.terrain.sampleRawElevation(coord.lat, coord.lon)),
        worldX: t.x,
        worldZ: t.z,
        currentRoadName: nearestRoad?.segment.name || 'خیابان شهری اندیمشک',
        currentNeighborhood: nearestHood,
        surfaceType: t.surfaceType,
        cameraMode: this.cameraController.mode,
        headlightsOn: this.vehicleModel.headlightsOn,
        clockText: this.dayNight.getFormattedClock(),
        fps: this.currentFps,
        resolutionScale: this.resolutionScale,
        streaming: this.sectorManager.getDiagnostics(),
        navigation: navState,
        challenge: { ...this.activeChallenge },
        trafficMarkers: this.traffic.getTrafficMarkers(),
      });
    }

    if (this.capabilities.isSoftwareGl) {
      this.frameHandle = scheduleAfterSoftwareDraw(this.renderer, this.tick);
    } else {
      this.frameHandle = requestAnimationFrame(this.tick);
    }
  };

  private findNearestNeighborhood(x: number, z: number): string {
    let bestName = 'اندیمشک مرکزی';
    let bestD = Infinity;
    for (const wp of this.navigation.waypoints) {
      if (wp.kind === 'neighbourhood' || wp.kind === 'square') {
        const d = Math.hypot(wp.x - x, wp.z - z);
        if (d < bestD) {
          bestD = d;
          bestName = wp.name;
        }
      }
    }
    return bestName;
  }

  public getWeatherMode(): WeatherMode {
    return this.weatherMode;
  }

  public getQuality(): GraphicsQuality {
    return this.quality;
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameHandle);
    clearTimeout(this.frameHandle);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);

    this.vehicleController.dispose();
    this.sectorManager.disposeAll();
    this.weather.dispose();
    this.traffic.dispose();
    this.pedestrians.dispose();
    this.effects.dispose();
    this.materials.dispose();
    this.envMap.dispose();
    this.postProcessing.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.mountEl) {
      this.mountEl.removeChild(this.renderer.domElement);
    }
  }
}
