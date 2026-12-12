import * as THREE from 'three';
import { GraphicsQuality } from './PostProcessing';

export interface HardwareCapabilities {
  isSoftwareGl: boolean;
  rendererLabel: string;
  webGpuSupported: boolean;
  activeBackend: 'WebGL2' | 'WebGL';
  isMobile: boolean;
  recommendedQuality: GraphicsQuality;
}

export function detectHardwareCapabilities(): HardwareCapabilities {
  const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
  const webGpuSupported = 'gpu' in navigator;

  let isSoftwareGl = false;
  let rendererLabel = 'WebGL2 GPU';
  let activeBackend: 'WebGL2' | 'WebGL' = 'WebGL2';

  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) {
      isSoftwareGl = true;
      activeBackend = 'WebGL';
      rendererLabel = 'Fallback Renderer';
    } else {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      rendererLabel = String(gl.getParameter(param) || 'WebGL2 GPU');
      isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererLabel);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch {
    isSoftwareGl = true;
  }

  const recommendedQuality: GraphicsQuality = isSoftwareGl
    ? 'MEDIUM'
    : isMobile
      ? 'MEDIUM'
      : 'HIGH';

  return {
    isSoftwareGl,
    rendererLabel,
    webGpuSupported,
    activeBackend,
    isMobile,
    recommendedQuality,
  };
}

export function createManagedRenderer(
  mountEl: HTMLElement,
  caps: HardwareCapabilities
): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({
    antialias: !caps.isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setPixelRatio(
    caps.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, caps.isMobile ? 1.5 : 2)
  );
  renderer.setSize(mountEl.clientWidth || window.innerWidth, mountEl.clientHeight || window.innerHeight);
  renderer.shadowMap.enabled = !caps.isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';
  mountEl.appendChild(renderer.domElement);

  return renderer;
}

export function applyRendererQuality(
  renderer: THREE.WebGLRenderer,
  caps: HardwareCapabilities,
  quality: GraphicsQuality,
  resolutionScale = 1.0
): void {
  if (caps.isSoftwareGl) {
    renderer.setPixelRatio(1);
    renderer.shadowMap.enabled = false;
    return;
  }
  const dpr = window.devicePixelRatio || 1;
  const maxDpr =
    quality === 'LOW'
      ? 1.0
      : quality === 'MEDIUM'
        ? Math.min(dpr, 1.35)
        : quality === 'HIGH'
          ? Math.min(dpr, 1.75)
          : Math.min(dpr, 2.0);
  renderer.setPixelRatio(Math.max(0.65, maxDpr * resolutionScale));
  renderer.shadowMap.enabled = true;
}

/**
 * Software WebGL loop synchronization helper using WebGL2 fenceSync so CPU draw
 * finishes cleanly before scheduling the next frame.
 */
export function scheduleAfterSoftwareDraw(
  renderer: THREE.WebGLRenderer,
  cb: () => void
): number {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  if (!gl || typeof gl.fenceSync !== 'function') {
    return window.setTimeout(cb, 80);
  }
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  let timerId = 0;
  const poll = () => {
    const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
    if (state === gl.UNSIGNALED) {
      timerId = window.setTimeout(poll, 5);
    } else {
      if (sync) gl.deleteSync(sync);
      timerId = window.setTimeout(cb, 80);
    }
  };
  timerId = window.setTimeout(poll, 5);
  return timerId;
}
