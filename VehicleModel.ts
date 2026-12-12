import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { CAR_CATALOG, CarId, CarSpec, IRANIAN_CARS } from './VehicleCatalog';
export type IranianCarId = CarId;
export type IranianCarSpec = CarSpec;
import { VehicleTelemetry } from './VehiclePhysics';

// Flat layout: GLBs live in the repo root; Vite bundles them and returns hashed URLs (works under GitHub Pages sub-paths).
const MODEL_URLS = import.meta.glob('./*.glb', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const resolveModelUrl = (p: string): string =>
  MODEL_URLS['./' + p.split('/').pop()] ?? new URL(p.replace(/^\//, ''), document.baseURI).href;

export interface CarColorPreset {
  id: string;
  label: string;
  hex: number;
}

export const CAR_PAINT_PRESETS: CarColorPreset[] = [
  { id: 'pearl', label: 'سفید صدفی · Pearl', hex: 0xeaecef },
  { id: 'silver', label: 'نقره‌ای · Silver', hex: 0x9fa6b0 },
  { id: 'obsidian', label: 'مشکی متالیک · Black', hex: 0x1a1d22 },
  { id: 'crimson', label: 'آلبالویی · Crimson', hex: 0x8f1924 },
  { id: 'cobalt', label: 'آبی کاربنی · Cobalt', hex: 0x1b4578 },
  { id: 'bronze', label: 'قهوه‌ای زاگرس · Bronze', hex: 0x7d5d3f },
];

/**
 * Multi-model geometric Iranian vehicle builder (14+ sculpted parts per car),
 * supporting Dena+ Turbo, Peugeot Pars ELX, Samand LX, and Saipa Pride 131,
 * plus an optional live Geometric Wireframe inspection overlay ("حالت هندسی").
 */
export class VehicleModel {
  public readonly root = new THREE.Group();
  public readonly chassis = new THREE.Group();
  private readonly bodyContainer = new THREE.Group();
  private readonly wireframeOverlay = new THREE.Group();

  private readonly paintMat: THREE.MeshPhysicalMaterial;
  private readonly darkTrimMat: THREE.MeshStandardMaterial;
  private readonly chromeMat: THREE.MeshStandardMaterial;
  private readonly glassMat: THREE.MeshPhysicalMaterial;
  private readonly brakeLightMat: THREE.MeshStandardMaterial;
  private readonly reverseLightMat: THREE.MeshStandardMaterial;
  private readonly headlightMat: THREE.MeshStandardMaterial;
  private readonly exhaustFlameMat: THREE.MeshBasicMaterial;
  private readonly wireframeMat: THREE.LineBasicMaterial;
  private readonly tireMat: THREE.MeshStandardMaterial;
  private readonly plateMat: THREE.MeshStandardMaterial;

  private readonly headSpotLeft: THREE.SpotLight;
  private readonly headSpotRight: THREE.SpotLight;
  private readonly exhaustFlameLeft: THREE.Mesh;
  private readonly exhaustFlameRight: THREE.Mesh;

  private wheelPivots: [THREE.Group, THREE.Group, THREE.Group, THREE.Group] = [
    new THREE.Group(),
    new THREE.Group(),
    new THREE.Group(),
    new THREE.Group(),
  ];
  private wheelSpinners: [THREE.Group, THREE.Group, THREE.Group, THREE.Group] = [
    new THREE.Group(),
    new THREE.Group(),
    new THREE.Group(),
    new THREE.Group(),
  ];

  public headlightsOn = true;
  public geometricMode = false;
  public currentCar: CarSpec = CAR_CATALOG.dena_plus;

  constructor(
    private readonly contactShadowMat: THREE.MeshBasicMaterial,
    initialCarId: CarId = 'dena_plus'
  ) {
    this.root.add(this.chassis);
    this.chassis.add(this.bodyContainer);
    this.chassis.add(this.wireframeOverlay);
    this.wireframeOverlay.visible = false;

    this.paintMat = new THREE.MeshPhysicalMaterial({
      color: IRANIAN_CARS[initialCarId].defaultPaintHex,
      metalness: 0.62,
      roughness: 0.2,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    });

    this.darkTrimMat = new THREE.MeshStandardMaterial({
      color: 0x181a1f,
      roughness: 0.65,
      metalness: 0.25,
    });

    this.chromeMat = new THREE.MeshStandardMaterial({
      color: 0xdce1e8,
      roughness: 0.14,
      metalness: 0.95,
    });

    this.glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x0f1722,
      roughness: 0.06,
      metalness: 0.2,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.84,
    });

    this.headlightMat = new THREE.MeshStandardMaterial({
      color: 0xfff8e6,
      emissive: new THREE.Color(0xfff1cc),
      emissiveIntensity: 1.8,
      roughness: 0.12,
    });

    this.brakeLightMat = new THREE.MeshStandardMaterial({
      color: 0x99121a,
      emissive: new THREE.Color(0xff1e2d),
      emissiveIntensity: 0.4,
      roughness: 0.2,
    });

    this.reverseLightMat = new THREE.MeshStandardMaterial({
      color: 0xd9dde0,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.0,
      roughness: 0.2,
    });

    this.exhaustFlameMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85,
    });

    this.wireframeMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
    });

    this.tireMat = new THREE.MeshStandardMaterial({
      color: 0x16181c,
      roughness: 0.88,
      metalness: 0.05,
    });

    this.plateMat = new THREE.MeshStandardMaterial({
      color: 0xf4f4f6,
      roughness: 0.4,
    });

    this.headSpotLeft = new THREE.SpotLight(0xfff4d6, 0, 56, Math.PI / 5, 0.45, 1.4);
    this.headSpotRight = new THREE.SpotLight(0xfff4d6, 0, 56, Math.PI / 5, 0.45, 1.4);
    this.chassis.add(
      this.headSpotLeft,
      this.headSpotLeft.target,
      this.headSpotRight,
      this.headSpotRight.target
    );

    const flameGeo = new THREE.ConeGeometry(0.055, 0.36, 8);
    flameGeo.rotateX(Math.PI / 2);
    this.exhaustFlameLeft = new THREE.Mesh(flameGeo, this.exhaustFlameMat);
    this.exhaustFlameRight = new THREE.Mesh(flameGeo, this.exhaustFlameMat);
    this.exhaustFlameLeft.visible = false;
    this.exhaustFlameRight.visible = false;
    this.chassis.add(this.exhaustFlameLeft, this.exhaustFlameRight);

    const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 5.2), this.contactShadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.set(0, 0.08, 0);
    this.root.add(shadowPlane);

    this.buildCar(initialCarId, true);
  }


  private readonly gltfLoader = new GLTFLoader();
  private gltfRoot: THREE.Group | null = null;
  private gltfLoading = false;

  /** Try load licensed glTF; falls back to procedural body on failure */
  private async tryLoadGltf(spec: CarSpec): Promise<boolean> {
    if (!spec.modelPath || this.gltfLoading) return false;
    this.gltfLoading = true;
    try {
      const url = resolveModelUrl(spec.modelPath);
      const gltf = await this.gltfLoader.loadAsync(url);
      if (this.gltfRoot) {
        this.bodyContainer.remove(this.gltfRoot);
        this.gltfRoot = null;
      }
      const root = gltf.scene;
      root.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      // Kenney cars face +Z; project uses -Z forward — rotate
      root.rotation.y = Math.PI;
      const targetLen = spec.lengthM;
      const box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      box.getSize(size);
      const scale = size.z > 0.01 ? targetLen / size.z : 1;
      root.scale.setScalar(scale);
      root.position.y = -box.min.y * scale;
      this.bodyContainer.add(root);
      this.gltfRoot = root;
      return true;
    } catch (e) {
      console.warn('[VehicleModel] glTF load failed, using procedural', spec.modelPath, e);
      return false;
    } finally {
      this.gltfLoading = false;
    }
  }

  public buildCar(carId: CarId, resetPaint = false): void {
    const spec = IRANIAN_CARS[carId];
    this.currentCar = spec;
    if (resetPaint) {
      this.paintMat.color.setHex(spec.defaultPaintHex);
    }

    // Dispose old body & wheels
    this.clearGroup(this.bodyContainer);
    this.gltfRoot = null;
    if (spec.modelPath) {
      void this.tryLoadGltf(spec).then((ok) => {
        if (ok) {
          // hide procedural main meshes when glTF present
          this.bodyContainer.children.forEach((c) => {
            if (c !== this.gltfRoot) c.visible = false;
          });
        }
      });
    }
    this.clearGroup(this.wireframeOverlay);
    for (const p of this.wheelPivots) {
      this.root.remove(p);
      this.clearGroup(p);
    }

    const s = spec.bodyStyle;
    const halfW = spec.widthM * 0.5;
    const halfWb = spec.wheelbaseM * 0.5;

    // 1. Sculpted side-profile extruded chassis (-Z = forward)
    const profile = new THREE.Shape();
    profile.moveTo(-s.frontOverhang, 0.27);
    profile.lineTo(-s.frontOverhang - 0.04, s.hoodHeight * 0.72);
    profile.lineTo(-s.frontOverhang + 0.16, s.hoodHeight);
    profile.lineTo(-halfWb * 0.72, s.cowlHeight);
    profile.lineTo(s.boxyProfile ? -0.45 : -0.34, s.roofHeight);
    profile.lineTo(s.boxyProfile ? 0.78 : 0.68, s.roofHeight);
    profile.lineTo(s.rearOverhang - 0.65, s.trunkHeight + 0.06);
    profile.lineTo(s.rearOverhang - 0.05, s.trunkHeight);
    profile.lineTo(s.rearOverhang + 0.04, 0.52);
    profile.lineTo(s.rearOverhang - 0.08, 0.27);
    profile.closePath();

    const bodyGeo = new THREE.ExtrudeGeometry(profile, {
      depth: spec.widthM - 0.14,
      bevelEnabled: true,
      bevelThickness: s.boxyProfile ? 0.04 : 0.08,
      bevelSize: s.boxyProfile ? 0.03 : 0.06,
      bevelSegments: 2,
    });
    bodyGeo.translate(0, 0, -(spec.widthM - 0.14) * 0.5);
    bodyGeo.rotateY(-Math.PI / 2);
    bodyGeo.computeVertexNormals();

    const mainBody = new THREE.Mesh(bodyGeo, this.paintMat);
    mainBody.castShadow = true;
    mainBody.receiveShadow = true;
    this.bodyContainer.add(mainBody);

    // Geometric wireframe overlay for "حالت هندسی خودرو"
    const edges = new THREE.EdgesGeometry(bodyGeo, 14);
    this.wireframeOverlay.add(new THREE.LineSegments(edges, this.wireframeMat));

    // 2. Sculpted Hood Crease & Wheel Arch Flares
    const hoodCrease = new THREE.Mesh(
      new THREE.BoxGeometry(spec.widthM * 0.58, 0.035, s.frontOverhang - halfWb * 0.68),
      this.paintMat
    );
    hoodCrease.position.set(0, s.cowlHeight - 0.05, -(s.frontOverhang + halfWb * 0.65) * 0.5);
    hoodCrease.rotation.x = 0.07;
    this.bodyContainer.add(hoodCrease);

    // 3. Lower rocker sills, front splitter & rear diffuser
    const lowerSkirt = new THREE.Mesh(
      new THREE.BoxGeometry(spec.widthM + 0.04, 0.15, spec.lengthM),
      this.darkTrimMat
    );
    lowerSkirt.position.set(0, 0.26, 0.02);
    lowerSkirt.castShadow = true;
    this.bodyContainer.add(lowerSkirt);

    // 4. Signature Front Grille (Dena+ hexagonal mesh vs Pars/Samand horizontal chrome slats vs Pride black)
    const grilleH = s.hasWideGrille ? 0.30 : 0.20;
    const grilleW = s.hasWideGrille ? 1.06 : 0.88;
    const grille = new THREE.Mesh(
      new THREE.BoxGeometry(grilleW, grilleH, 0.08),
      this.darkTrimMat
    );
    grille.position.set(0, s.hoodHeight * 0.72, -s.frontOverhang - 0.03);
    this.bodyContainer.add(grille);

    const grilleTrim = new THREE.Mesh(
      new THREE.BoxGeometry(grilleW + 0.06, 0.045, 0.1),
      carId === 'pride_131' ? this.darkTrimMat : this.chromeMat
    );
    grilleTrim.position.set(0, s.hoodHeight * 0.72 + grilleH * 0.5, -s.frontOverhang - 0.03);
    this.bodyContainer.add(grilleTrim);

    // 5. Greenhouse Glass (Windshield, Rear Glass, Side Windows, B-Pillars)
    const winLen = s.boxyProfile ? 0.68 : 0.86;
    const windshield = new THREE.Mesh(
      new THREE.BoxGeometry(spec.widthM - 0.24, 0.04, winLen),
      this.glassMat
    );
    windshield.position.set(0, (s.cowlHeight + s.roofHeight) * 0.5 + 0.02, -0.66);
    windshield.rotation.x = s.boxyProfile ? 0.82 : 0.66;
    this.bodyContainer.add(windshield);

    const rearGlass = new THREE.Mesh(
      new THREE.BoxGeometry(spec.widthM - 0.28, 0.04, 0.86),
      this.glassMat
    );
    rearGlass.position.set(0, (s.trunkHeight + s.roofHeight) * 0.5 + 0.02, 1.02);
    rearGlass.rotation.x = s.boxyProfile ? -0.78 : -0.54;
    this.bodyContainer.add(rearGlass);

    const sideGlass = new THREE.Mesh(
      new THREE.BoxGeometry(spec.widthM - 0.06, 0.40, 1.38),
      this.glassMat
    );
    sideGlass.position.set(0, s.roofHeight - 0.25, 0.14);
    this.bodyContainer.add(sideGlass);

    // 6. Side Mirrors & Door Handles
    for (const side of [-1, 1]) {
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.10, 0.12), this.paintMat);
      mirror.position.set(side * (halfW + 0.06), s.cowlHeight + 0.08, -0.62);
      mirror.castShadow = true;
      this.bodyContainer.add(mirror);

      for (const dz of [-0.15, 0.65]) {
        const handle = new THREE.Mesh(
          new THREE.BoxGeometry(0.04, 0.04, 0.15),
          carId === 'pride_131' ? this.darkTrimMat : this.chromeMat
        );
        handle.position.set(side * (halfW - 0.01), s.cowlHeight - 0.06, dz);
        this.bodyContainer.add(handle);
      }
    }

    // 7. Rear Lip Spoiler (Dena+ Turbo)
    if (s.hasSpoiler) {
      const spoiler = new THREE.Mesh(
        new THREE.BoxGeometry(spec.widthM - 0.26, 0.055, 0.18),
        this.paintMat
      );
      spoiler.position.set(0, s.trunkHeight + 0.04, s.rearOverhang - 0.12);
      spoiler.castShadow = true;
      this.bodyContainer.add(spoiler);
    }

    // 8. Exhausts & License Plate
    for (const side of [-0.46, 0.46]) {
      if (side > 0 && carId === 'pride_131') continue; // Single tailpipe on Pride
      const exhaust = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042, 0.042, 0.18, 10),
        this.chromeMat
      );
      exhaust.rotation.x = Math.PI / 2;
      exhaust.position.set(side, 0.23, s.rearOverhang + 0.04);
      this.bodyContainer.add(exhaust);
    }
    this.exhaustFlameLeft.position.set(-0.46, 0.23, s.rearOverhang + 0.22);
    this.exhaustFlameRight.position.set(0.46, 0.23, s.rearOverhang + 0.22);

    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.13, 0.03), this.plateMat);
    plate.position.set(0, 0.46, s.rearOverhang + 0.06);
    this.bodyContainer.add(plate);

    // 9. Headlights + DRL + Taillights + Reverse Lights
    for (const side of [-1, 1]) {
      const lx = side * (halfW - 0.24);
      const hl = new THREE.Mesh(
        new THREE.BoxGeometry(s.drlStrip ? 0.38 : 0.30, 0.11, 0.08),
        this.headlightMat
      );
      hl.position.set(lx, s.hoodHeight - 0.08, -s.frontOverhang - 0.01);
      this.bodyContainer.add(hl);

      if (s.drlStrip) {
        const drl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.025, 0.09), this.headlightMat);
        drl.position.set(lx, s.hoodHeight - 0.15, -s.frontOverhang - 0.02);
        this.bodyContainer.add(drl);
      }

      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.08), this.brakeLightMat);
      tl.position.set(lx, s.trunkHeight - 0.18, s.rearOverhang + 0.02);
      this.bodyContainer.add(tl);

      const rl = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 0.08), this.reverseLightMat);
      rl.position.set(lx * 0.72, s.trunkHeight - 0.18, s.rearOverhang + 0.03);
      this.bodyContainer.add(rl);
    }

    this.headSpotLeft.position.set(-(halfW - 0.24), s.hoodHeight - 0.06, -s.frontOverhang);
    this.headSpotLeft.target.position.set(-0.8, 0.1, -20);
    this.headSpotRight.position.set(halfW - 0.24, s.hoodHeight - 0.06, -s.frontOverhang);
    this.headSpotRight.target.position.set(0.8, 0.1, -20);

    // 10. Four Composite Wheels tailored to this car's wheelbase & track
    const wheelR = carId === 'pride_131' ? 0.29 : 0.33;
    const tireGeo = new THREE.CylinderGeometry(wheelR, wheelR, 0.23, 22);
    tireGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(wheelR * 0.64, wheelR * 0.64, 0.24, 16);
    rimGeo.rotateZ(Math.PI / 2);
    const spokeGeo = new THREE.BoxGeometry(0.25, wheelR * 1.15, 0.04);

    const wCoords: [number, number, number][] = [
      [-(spec.trackFrontM * 0.5), wheelR, -halfWb],
      [(spec.trackFrontM * 0.5), wheelR, -halfWb],
      [-(spec.trackFrontM * 0.5), wheelR, halfWb],
      [(spec.trackFrontM * 0.5), wheelR, halfWb],
    ];

    const pivots: THREE.Group[] = [];
    const spinners: THREE.Group[] = [];
    for (let i = 0; i < 4; i++) {
      const [wx, wy, wz] = wCoords[i];
      const pivot = new THREE.Group();
      pivot.position.set(wx, wy, wz);

      const spinner = new THREE.Group();
      const tire = new THREE.Mesh(tireGeo, this.tireMat);
      tire.castShadow = true;
      const rim = new THREE.Mesh(
        rimGeo,
        carId === 'pride_131' ? this.darkTrimMat : this.chromeMat
      );
      spinner.add(tire, rim);

      const spokes = carId === 'dena_plus' ? 5 : 3;
      for (let sp = 0; sp < spokes; sp++) {
        const spoke = new THREE.Mesh(spokeGeo, this.darkTrimMat);
        spoke.rotation.x = (sp / spokes) * Math.PI;
        spinner.add(spoke);
      }

      const wWire = new THREE.LineSegments(new THREE.EdgesGeometry(tireGeo, 22), this.wireframeMat);
      wWire.visible = this.geometricMode;
      spinner.add(wWire);

      pivot.add(spinner);
      this.root.add(pivot);
      pivots.push(pivot);
      spinners.push(spinner);
    }

    this.wheelPivots = pivots as [THREE.Group, THREE.Group, THREE.Group, THREE.Group];
    this.wheelSpinners = spinners as [THREE.Group, THREE.Group, THREE.Group, THREE.Group];
  }

  private clearGroup(g: THREE.Group): void {
    g.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
        obj.geometry.dispose();
      }
    });
    while (g.children.length > 0) {
      g.remove(g.children[0]);
    }
  }

  public setPaintColor(hex: number): void {
    this.paintMat.color.setHex(hex);
  }

  public setGeometricMode(enabled: boolean): void {
    this.geometricMode = enabled;
    this.wireframeOverlay.visible = enabled;
    this.paintMat.transparent = enabled;
    this.paintMat.opacity = enabled ? 0.35 : 1.0;
    this.paintMat.needsUpdate = true;
    for (const sp of this.wheelSpinners) {
      sp.traverse((obj) => {
        if (obj instanceof THREE.LineSegments) obj.visible = enabled;
      });
    }
  }

  public updateFromTelemetry(t: VehicleTelemetry, nightFactor: number): void {
    this.root.position.set(t.x, t.y, t.z);
    this.root.rotation.set(0, t.headingRad, 0);

    this.chassis.position.y = t.suspension.heaveOffset;
    this.chassis.rotation.set(t.suspension.pitchRad, 0, t.suspension.rollRad);

    const wheelR = this.currentCar.id === 'pride_131' ? 0.29 : 0.33;
    this.wheelPivots[0].rotation.y = t.steerAngleRad;
    this.wheelPivots[1].rotation.y = t.steerAngleRad;
    for (let i = 0; i < 4; i++) {
      this.wheelPivots[i].position.y = wheelR + t.suspension.wheelOffsets[i];
      this.wheelSpinners[i].rotation.x = -t.wheelSpinRad;
    }

    this.brakeLightMat.emissiveIntensity = t.isBraking ? 3.5 : this.headlightsOn ? 0.6 : 0.15;
    this.reverseLightMat.emissiveIntensity = t.isReversing ? 3.0 : 0.0;

    const beamActive = this.headlightsOn && nightFactor > 0.16;
    const spotIntensity = beamActive ? 34 * nightFactor : 0;
    this.headSpotLeft.intensity = spotIntensity;
    this.headSpotRight.intensity = spotIntensity;
    this.headlightMat.emissiveIntensity = this.headlightsOn ? 1.8 + nightFactor * 1.6 : 0.1;

    // Nitro exhaust flame
    this.exhaustFlameLeft.visible = t.isBoosting;
    this.exhaustFlameRight.visible = t.isBoosting && this.currentCar.id !== 'pride_131';
    if (t.isBoosting) {
      const flicker = 0.8 + Math.random() * 0.6;
      this.exhaustFlameLeft.scale.set(1, 1, flicker);
      this.exhaustFlameRight.scale.set(1, 1, flicker);
    }
  }
}
