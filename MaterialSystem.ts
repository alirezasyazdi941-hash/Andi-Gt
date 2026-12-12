import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export interface CityMaterialLibrary {
  terrain: THREE.MeshStandardMaterial;
  asphaltDry: THREE.MeshStandardMaterial;
  asphaltWet: THREE.MeshPhysicalMaterial;
  sidewalk: THREE.MeshStandardMaterial;
  roadMarking: THREE.MeshStandardMaterial;
  parkGrass: THREE.MeshStandardMaterial;
  railwayBallast: THREE.MeshStandardMaterial;
  railwayRail: THREE.MeshStandardMaterial;
  buildingFacadeA: THREE.MeshStandardMaterial;
  buildingFacadeB: THREE.MeshStandardMaterial;
  buildingFacadeC: THREE.MeshStandardMaterial;
  buildingRoof: THREE.MeshStandardMaterial;
  courtyardWall: THREE.MeshStandardMaterial;
  shopSign: THREE.MeshStandardMaterial;
  palmTrunk: THREE.MeshStandardMaterial;
  palmFrond: THREE.MeshStandardMaterial;
  streetPole: THREE.MeshStandardMaterial;
  streetLampBulb: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  dispose: () => void;
}

function seededNoise(x: number, y: number): number {
  const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return n - Math.floor(n);
}

function createAsphaltTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#282b30';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 18000; i++) {
    const x = Math.floor(seededNoise(i, 1) * 512);
    const y = Math.floor(seededNoise(i, 2) * 512);
    const v = 32 + Math.floor(seededNoise(i, 3) * 34);
    ctx.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.fillStyle = 'rgba(176, 144, 104, 0.08)';
  ctx.fillRect(0, 0, 72, 512);
  ctx.fillRect(440, 0, 72, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function createSidewalkTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#aba193';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(65, 58, 50, 0.35)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= 256; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let y = 0; y <= 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  for (let i = 0; i < 3500; i++) {
    const x = Math.floor(seededNoise(i, 11) * 256);
    const y = Math.floor(seededNoise(i, 12) * 256);
    const v = 140 + Math.floor(seededNoise(i, 13) * 40);
    ctx.fillStyle = `rgba(${v},${v - 8},${v - 18},0.25)`;
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function createIranianFacadeTexture(
  baseHex: string,
  trimHex: string,
  brickTint: string,
  maxAniso: number
): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const eCanvas = document.createElement('canvas');
  eCanvas.width = 512;
  eCanvas.height = 512;
  const eCtx = eCanvas.getContext('2d')!;
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, 512, 512);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  ctx.fillStyle = brickTint;
  for (let y = 0; y < 512; y += 14) {
    ctx.fillRect(0, y, 512, 1.5);
  }
  for (let i = 0; i < 4500; i++) {
    const x = seededNoise(i, 5) * 512;
    const y = seededNoise(i, 6) * 512;
    ctx.fillStyle = seededNoise(i, 7) > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(x, y, 3, 2);
  }

  const cols = 4;
  const rows = 4;
  const cellW = 512 / cols;
  const cellH = 512 / rows;

  for (let r = 0; r < rows; r++) {
    ctx.fillStyle = trimHex;
    ctx.fillRect(0, r * cellH, 512, 8);

    for (let c = 0; c < cols; c++) {
      const wx = c * cellW + 20;
      const wy = r * cellH + 22;
      const ww = cellW - 40;
      const wh = r === rows - 1 ? cellH - 34 : cellH - 46;

      ctx.fillStyle = '#36332f';
      ctx.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);

      if (r === rows - 1) {
        ctx.fillStyle = '#55606b';
        ctx.fillRect(wx, wy, ww, wh);
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        for (let sy = wy + 4; sy < wy + wh; sy += 6) {
          ctx.fillRect(wx, sy, ww, 2);
        }
        if (seededNoise(r * 10 + c, 21) > 0.4) {
          eCtx.fillStyle = '#ffd599';
          eCtx.fillRect(wx + 4, wy + 8, ww - 8, wh - 12);
        }
      } else {
        const grad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        grad.addColorStop(0, '#192634');
        grad.addColorStop(0.6, '#2b4054');
        grad.addColorStop(1, '#18222c');
        ctx.fillStyle = grad;
        ctx.fillRect(wx, wy, ww, wh);

        // Recessed iron/stone balcony railing on alternating bays
        if ((r + c) % 2 === 0) {
          ctx.fillStyle = '#252629';
          ctx.fillRect(wx - 6, wy + wh - 18, ww + 12, 18);
          ctx.fillStyle = trimHex;
          ctx.fillRect(wx - 8, wy + wh + 2, ww + 16, 6);
        }

        ctx.fillStyle = trimHex;
        ctx.fillRect(wx + ww * 0.5 - 2, wy, 4, wh);

        if (seededNoise(r * 17 + c * 31, 42) > 0.52) {
          eCtx.fillStyle = seededNoise(c, r) > 0.5 ? '#ffcf87' : '#ffe3b3';
          eCtx.fillRect(wx + 2, wy + 2, ww * 0.5 - 4, wh - 4);
          eCtx.fillRect(wx + ww * 0.5 + 2, wy + 2, ww * 0.5 - 4, wh - 4);
        }
      }
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAniso;

  const emissiveMap = new THREE.CanvasTexture(eCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.anisotropy = maxAniso;

  return { map, emissiveMap };
}

function createPersianShopSignTexture(maxAniso: number): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const eCanvas = document.createElement('canvas');
  eCanvas.width = 512;
  eCanvas.height = 256;
  const eCtx = eCanvas.getContext('2d')!;

  const signs = [
    { bg: '#1e3a5f', fg: '#fde68a', text: 'سوپرمارکت اندیمشک' },
    { bg: '#7f1d1d', fg: '#fef3c7', text: 'کبابی و رستوران جنوب' },
    { bg: '#064e3b', fg: '#ecfdf5', text: 'داروخانه شبانه‌روزی' },
    { bg: '#3f2e21', fg: '#fcd34d', text: 'کافه سنتی کارون' },
  ];

  signs.forEach((s, i) => {
    const y = i * 64;
    ctx.fillStyle = s.bg;
    ctx.fillRect(0, y, 512, 62);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(4, y + 4, 504, 54);
    ctx.fillStyle = s.fg;
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s.text, 256, y + 32);

    eCtx.fillStyle = s.bg;
    eCtx.fillRect(0, y, 512, 62);
    eCtx.fillStyle = s.fg;
    eCtx.font = 'bold 28px sans-serif';
    eCtx.textAlign = 'center';
    eCtx.textBaseline = 'middle';
    eCtx.fillText(s.text, 256, y + 32);
  });

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAniso;

  const emissiveMap = new THREE.CanvasTexture(eCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.anisotropy = maxAniso;

  return { map, emissiveMap };
}

function createCourtyardWallTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#bfa684';
  ctx.fillRect(0, 0, 256, 128);
  // Brick cap + metallic Iranian courtyard parking gate
  ctx.fillStyle = '#8b6f4e';
  ctx.fillRect(0, 0, 256, 12);
  ctx.fillStyle = '#2d3748';
  ctx.fillRect(88, 22, 80, 106);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.strokeRect(90, 24, 76, 102);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function createTerrainTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#9c8566';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 12000; i++) {
    const x = seededNoise(i, 3) * 512;
    const y = seededNoise(i, 4) * 512;
    const shade = seededNoise(i, 9);
    ctx.fillStyle =
      shade > 0.65
        ? 'rgba(184, 159, 122, 0.35)'
        : shade > 0.3
          ? 'rgba(128, 108, 80, 0.3)'
          : 'rgba(115, 118, 86, 0.2)';
    ctx.fillRect(x, y, 4, 4);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.anisotropy = maxAniso;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 10, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.78)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.42)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createEnvironmentMap(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  return env;
}

export function createCityMaterials(renderer: THREE.WebGLRenderer): CityMaterialLibrary {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];

  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const asphaltTex = trackTex(createAsphaltTexture(maxAniso));
  const sidewalkTex = trackTex(createSidewalkTexture(maxAniso));
  const terrainTex = trackTex(createTerrainTexture(maxAniso));
  const contactTex = trackTex(createContactShadowTexture());
  const courtyardTex = trackTex(createCourtyardWallTexture(maxAniso));
  const shopTex = createPersianShopSignTexture(maxAniso);
  trackTex(shopTex.map);
  trackTex(shopTex.emissiveMap);

  const facadeA = createIranianFacadeTexture('#d9c5a7', '#b59a78', 'rgba(130, 95, 65, 0.14)', maxAniso);
  const facadeB = createIranianFacadeTexture('#cbb08f', '#9c8366', 'rgba(155, 92, 58, 0.18)', maxAniso);
  const facadeC = createIranianFacadeTexture('#dfd8cd', '#a8a093', 'rgba(100, 95, 90, 0.12)', maxAniso);
  trackTex(facadeA.map);
  trackTex(facadeA.emissiveMap);
  trackTex(facadeB.map);
  trackTex(facadeB.emissiveMap);
  trackTex(facadeC.map);
  trackTex(facadeC.emissiveMap);

  const terrain = trackMat(
    new THREE.MeshStandardMaterial({ map: terrainTex, roughness: 0.94, metalness: 0.02 })
  );
  const asphaltDry = trackMat(
    new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.84, metalness: 0.05 })
  );
  const asphaltWet = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: asphaltTex,
      color: 0x1e2226,
      roughness: 0.16,
      metalness: 0.18,
      clearcoat: 0.88,
      clearcoatRoughness: 0.1,
    })
  );
  const sidewalk = trackMat(
    new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.88, metalness: 0.02 })
  );
  const roadMarking = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe9e2cf,
      roughness: 0.6,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const parkGrass = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x4f7539, roughness: 0.9, metalness: 0.0 })
  );
  const railwayBallast = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x5c534a, roughness: 0.95, metalness: 0.05 })
  );
  const railwayRail = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x767c82, roughness: 0.35, metalness: 0.85 })
  );
  const buildingFacadeA = trackMat(
    new THREE.MeshStandardMaterial({
      map: facadeA.map,
      emissiveMap: facadeA.emissiveMap,
      emissive: new THREE.Color(0xffca7a),
      emissiveIntensity: 0.0,
      roughness: 0.78,
      metalness: 0.04,
    })
  );
  const buildingFacadeB = trackMat(
    new THREE.MeshStandardMaterial({
      map: facadeB.map,
      emissiveMap: facadeB.emissiveMap,
      emissive: new THREE.Color(0xffca7a),
      emissiveIntensity: 0.0,
      roughness: 0.82,
      metalness: 0.04,
    })
  );
  const buildingFacadeC = trackMat(
    new THREE.MeshStandardMaterial({
      map: facadeC.map,
      emissiveMap: facadeC.emissiveMap,
      emissive: new THREE.Color(0xffe1a8),
      emissiveIntensity: 0.0,
      roughness: 0.72,
      metalness: 0.06,
    })
  );
  const buildingRoof = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x8e8374, roughness: 0.92, metalness: 0.05 })
  );
  const courtyardWall = trackMat(
    new THREE.MeshStandardMaterial({ map: courtyardTex, roughness: 0.88, metalness: 0.04 })
  );
  const shopSign = trackMat(
    new THREE.MeshStandardMaterial({
      map: shopTex.map,
      emissiveMap: shopTex.emissiveMap,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.25,
      roughness: 0.35,
      metalness: 0.1,
    })
  );
  const palmTrunk = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x6f543d, roughness: 0.92, metalness: 0.02 })
  );
  const palmFrond = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b6930,
      roughness: 0.78,
      metalness: 0.02,
      side: THREE.DoubleSide,
    })
  );
  const streetPole = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x4b535c, roughness: 0.42, metalness: 0.78 })
  );
  const streetLampBulb = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff1cc,
      emissive: new THREE.Color(0xffb84d),
      emissiveIntensity: 0.25,
      roughness: 0.2,
      metalness: 0.1,
    })
  );
  const contactShadow = trackMat(
    new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    })
  );

  return {
    terrain,
    asphaltDry,
    asphaltWet,
    sidewalk,
    roadMarking,
    parkGrass,
    railwayBallast,
    railwayRail,
    buildingFacadeA,
    buildingFacadeB,
    buildingFacadeC,
    buildingRoof,
    courtyardWall,
    shopSign,
    palmTrunk,
    palmFrond,
    streetPole,
    streetLampBulb,
    contactShadow,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
