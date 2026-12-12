import * as THREE from 'three';

/**
 * Creates a cinematic atmospheric sky dome with golden-hour Mie scattering,
 * desert horizon haze, and twinkling night stars.
 */
export function createAtmosphericSkyDome(): {
  mesh: THREE.Mesh;
  uniforms: {
    uTopColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uSunDirection: { value: THREE.Vector3 };
    uSunColor: { value: THREE.Color };
    uSunGlow: { value: number };
    uNightFactor: { value: number };
    uTime: { value: number };
  };
} {
  const uniforms = {
    uTopColor: { value: new THREE.Color(0x2a6fb8) },
    uHorizonColor: { value: new THREE.Color(0xc9dced) },
    uSunDirection: { value: new THREE.Vector3(0.4, 0.7, -0.5).normalize() },
    uSunColor: { value: new THREE.Color(0xfff1d6) },
    uSunGlow: { value: 1.0 },
    uNightFactor: { value: 0.0 },
    uTime: { value: 0.0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDirection;
      uniform vec3 uSunColor;
      uniform float uSunGlow;
      uniform float uNightFactor;
      uniform float uTime;
      varying vec3 vWorldDir;

      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 sky = mix(uHorizonColor, uTopColor, pow(h, 0.52));

        // Mie scattering & sun disc
        float sunDot = max(dot(dir, normalize(uSunDirection)), 0.0);
        float wideScatter = pow(sunDot, 5.0) * 0.24 * uSunGlow;
        float halo = pow(sunDot, 22.0) * 0.55 * uSunGlow;
        float disc = smoothstep(0.9985, 0.9996, sunDot) * 1.65 * uSunGlow;
        vec3 col = sky + uSunColor * (wideScatter + halo + disc);

        // Starfield at night
        if (uNightFactor > 0.15 && h > 0.08) {
          vec3 grid = floor(dir * 260.0);
          float rnd = hash31(grid);
          if (rnd > 0.994) {
            float twinkle = 0.65 + 0.35 * sin(uTime * 2.5 + rnd * 100.0);
            col += vec3(0.92, 0.95, 1.0) * uNightFactor * twinkle * smoothstep(0.08, 0.35, h);
          }
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const geo = new THREE.SphereGeometry(4800, 24, 16);
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

/**
 * Creates a natural distant Zagros Mountain silhouette ring surrounding Andimeshk.
 */
export function createZagrosHorizonRing(): THREE.Mesh {
  const segs = 96;
  const innerR = 2900;
  const outerR = 4500;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const theta = (i / segs) * Math.PI * 2;
    const cos = Math.cos(theta);
    const sin = Math.sin(theta);

    const northWeight = THREE.MathUtils.clamp(-sin * 0.75 + 0.35, 0.05, 1.0);
    const ridgeNoise =
      Math.sin(theta * 7) * 0.45 +
      Math.cos(theta * 13 + 1.1) * 0.3 +
      Math.sin(theta * 23) * 0.25;
    const peakH = (95 + ridgeNoise * 85) * northWeight + 15;

    positions.push(cos * innerR, -8, sin * innerR);
    positions.push(cos * outerR, peakH, sin * outerR);
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, c, b, b, c, d);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    color: 0x76685c,
    roughness: 0.96,
    metalness: 0.0,
    flatShading: true,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return mesh;
}
