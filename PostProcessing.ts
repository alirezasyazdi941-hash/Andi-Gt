import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

export type GraphicsQuality = 'LOW' | 'MEDIUM' | 'HIGH' | 'ULTRA';

const CinematicGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uVignette: { value: 0.28 },
    uChromatic: { value: 0.0012 },
    uContrast: { value: 1.06 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uVignette;
    uniform float uChromatic;
    uniform float uContrast;
    varying vec2 vUv;

    void main() {
      vec2 dir = vUv - 0.5;
      float dist = length(dir);
      vec2 offset = dir * dist * uChromatic;

      float r = texture2D(tDiffuse, vUv - offset).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, vUv + offset).b;
      vec3 col = vec3(r, g, b);

      // Filmic S-curve contrast & subtle warm shadow/highlight split
      col = (col - 0.5) * uContrast + 0.5;
      col = clamp(col, 0.0, 1.0);

      // Smooth cinematic edge vignette
      float vig = smoothstep(0.85, 0.25, dist);
      col *= mix(1.0 - uVignette, 1.0, vig);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

/**
 * Hardware-adaptive GTA cinematic post-processing pipeline:
 * RenderPass -> UnrealBloomPass -> OutputPass -> CinematicGradeShader (vignette + speed chromatic dispersion)
 */
export class PostProcessingPipeline {
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private gradePass: ShaderPass | null = null;
  private enabled = false;

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.PerspectiveCamera,
    private readonly isSoftwareGl: boolean
  ) {}

  public configure(quality: GraphicsQuality, width: number, height: number): void {
    const wantsComposer = !this.isSoftwareGl && (quality === 'HIGH' || quality === 'ULTRA');
    this.enabled = wantsComposer;

    if (!wantsComposer) {
      return;
    }

    if (!this.composer) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(width * 0.5)), Math.max(1, Math.floor(height * 0.5))),
        0.30,
        0.38,
        0.88
      );
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
      this.gradePass = new ShaderPass(CinematicGradeShader);
      this.composer.addPass(this.gradePass);
    }

    if (this.bloomPass) {
      this.bloomPass.strength = quality === 'ULTRA' ? 0.36 : 0.25;
      this.bloomPass.radius = quality === 'ULTRA' ? 0.45 : 0.32;
      this.bloomPass.threshold = 0.88;
    }
    this.resize(width, height);
  }

  public updateEffects(speedKmh: number, isBoosting: boolean): void {
    if (!this.gradePass) return;
    const speedFactor = Math.min(1, speedKmh / 180);
    this.gradePass.uniforms.uChromatic.value =
      0.0008 + speedFactor * 0.0022 + (isBoosting ? 0.0035 : 0);
    this.gradePass.uniforms.uVignette.value = 0.24 + (isBoosting ? 0.12 : 0);
  }

  public resize(width: number, height: number): void {
    if (!this.composer) return;
    this.composer.setSize(width, height);
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    if (this.bloomPass) {
      this.bloomPass.resolution.set(
        Math.max(1, Math.floor(width * 0.5)),
        Math.max(1, Math.floor(height * 0.5))
      );
    }
  }

  public render(): void {
    if (this.enabled && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  public dispose(): void {
    this.composer?.dispose();
    this.composer = null;
  }
}
