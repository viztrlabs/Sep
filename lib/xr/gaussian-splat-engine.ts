import * as THREE from 'three';

export type GaussianSplatFormat = 'spz' | 'splat' | 'ply' | 'sog' | 'ksplat';

export interface GaussianSplatTuneOptions {
  splatScale: number; // 0.5 - 2.0
  pointCloudMode: boolean;
  antialiasing: number; // 0.1 - 1.0
  budget: number; // 50_000 - 500_000
}

export interface GaussianSplatLoadResult {
  ok: boolean;
  splatCount: number;
  format: string;
  boundsMinY: number;
  error?: string;
}

export interface GaussianSplatEngineCallbacks {
  onDirty?: () => void;
  onProgress?: (percent: number) => void;
}

interface ArchitecturalPrimitive {
  cx: number;
  cy: number;
  cz: number;
  sx: number;
  sy: number;
  sz: number;
  color: [number, number, number];
  opacity: number;
  densityWeight: number;
  splatRadius: [number, number, number];
  mode: 'slab' | 'wall-z' | 'wall-x' | 'water' | 'cone' | 'volume';
}

const ARCHITECTURAL_PRIMITIVES: ArchitecturalPrimitive[] = [
  // Stepped basalt podium & concrete terrace slabs
  {
    cx: 0,
    cy: 0.225,
    cz: 0,
    sx: 13.6,
    sy: 0.45,
    sz: 9.6,
    color: [0.19, 0.22, 0.27],
    opacity: 0.94,
    densityWeight: 0.14,
    splatRadius: [0.12, 0.025, 0.12],
    mode: 'slab',
  },
  {
    cx: -0.5,
    cy: 0.625,
    cz: -0.3,
    sx: 10.8,
    sy: 0.35,
    sz: 7.6,
    color: [0.76, 0.74, 0.7],
    opacity: 0.95,
    densityWeight: 0.12,
    splatRadius: [0.1, 0.02, 0.1],
    mode: 'slab',
  },
  // Infinity reflecting water basin
  {
    cx: 1.8,
    cy: 0.7,
    cz: 3.1,
    sx: 8.2,
    sy: 0.06,
    sz: 2.3,
    color: [0.12, 0.62, 0.74],
    opacity: 0.86,
    densityWeight: 0.09,
    splatRadius: [0.11, 0.014, 0.11],
    mode: 'water',
  },
  // Monolithic rear shear wall & side concrete core
  {
    cx: -1.1,
    cy: 2.6,
    cz: -2.95,
    sx: 8.4,
    sy: 3.6,
    sz: 0.55,
    color: [0.74, 0.72, 0.69],
    opacity: 0.95,
    densityWeight: 0.12,
    splatRadius: [0.09, 0.09, 0.022],
    mode: 'wall-z',
  },
  {
    cx: -5.0,
    cy: 2.6,
    cz: -0.75,
    sx: 0.55,
    sy: 3.6,
    sz: 4.9,
    color: [0.71, 0.69, 0.66],
    opacity: 0.94,
    densityWeight: 0.08,
    splatRadius: [0.022, 0.09, 0.09],
    mode: 'wall-x',
  },
  // Warm interior timber baffle ceiling & tungsten lounge bounce
  {
    cx: -0.6,
    cy: 4.18,
    cz: -0.45,
    sx: 7.8,
    sy: 0.16,
    sz: 4.4,
    color: [0.64, 0.45, 0.28],
    opacity: 0.93,
    densityWeight: 0.09,
    splatRadius: [0.09, 0.02, 0.09],
    mode: 'slab',
  },
  {
    cx: 0.4,
    cy: 1.01,
    cz: -0.8,
    sx: 2.6,
    sy: 0.42,
    sz: 1.35,
    color: [0.85, 0.81, 0.74],
    opacity: 0.92,
    densityWeight: 0.04,
    splatRadius: [0.06, 0.025, 0.06],
    mode: 'slab',
  },
  // Monumental cantilevered upper gallery
  {
    cx: 0.9,
    cy: 4.45,
    cz: -0.15,
    sx: 12.2,
    sy: 0.42,
    sz: 6.2,
    color: [0.78, 0.76, 0.72],
    opacity: 0.95,
    densityWeight: 0.13,
    splatRadius: [0.11, 0.025, 0.11],
    mode: 'slab',
  },
  {
    cx: 2.1,
    cy: 5.9,
    cz: -0.5,
    sx: 7.8,
    sy: 2.55,
    sz: 4.4,
    color: [0.56, 0.69, 0.78],
    opacity: 0.84,
    densityWeight: 0.09,
    splatRadius: [0.085, 0.07, 0.085],
    mode: 'volume',
  },
  // Low-iron glazing curtain wall
  {
    cx: 0.1,
    cy: 2.52,
    cz: 1.76,
    sx: 7.5,
    sy: 3.4,
    sz: 0.08,
    color: [0.46, 0.84, 0.92],
    opacity: 0.42,
    densityWeight: 0.04,
    splatRadius: [0.08, 0.08, 0.012],
    mode: 'wall-z',
  },
  // Architectural cypress landscaping
  {
    cx: -7.1,
    cy: 2.5,
    cz: -0.2,
    sx: 1.5,
    sy: 3.6,
    sz: 1.5,
    color: [0.16, 0.34, 0.27],
    opacity: 0.9,
    densityWeight: 0.03,
    splatRadius: [0.075, 0.04, 0.075],
    mode: 'cone',
  },
  {
    cx: 7.9,
    cy: 2.5,
    cz: -1.1,
    sx: 1.5,
    sy: 3.6,
    sz: 1.5,
    color: [0.18, 0.36, 0.29],
    opacity: 0.9,
    densityWeight: 0.03,
    splatRadius: [0.075, 0.04, 0.075],
    mode: 'cone',
  },
];

/**
 * Populate deterministic, anisotropic 3D Gaussian splats for the Nordic Pavilion.
 * Each splat carries tangent-aligned rotation quaternions and anisotropic scale vectors
 * rather than isotropic random noise.
 */
export function populateArchitecturalSplats(
  count: number,
  pushFn: (
    center: THREE.Vector3,
    scales: THREE.Vector3,
    quaternion: THREE.Quaternion,
    opacity: number,
    color: THREE.Color
  ) => void
): void {
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const cumulative: number[] = [];
  let sumWeight = 0;
  for (const p of ARCHITECTURAL_PRIMITIVES) {
    sumWeight += p.densityWeight;
    cumulative.push(sumWeight);
  }

  const center = new THREE.Vector3();
  const scales = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const color = new THREE.Color();
  const euler = new THREE.Euler();

  for (let i = 0; i < count; i++) {
    const rPick = rand() * sumWeight;
    let idx = 0;
    while (idx < cumulative.length - 1 && rPick > cumulative[idx]) idx++;
    const prim = ARCHITECTURAL_PRIMITIVES[idx];

    let dx = (rand() - 0.5) * prim.sx;
    let dy = (rand() - 0.5) * prim.sy;
    let dz = (rand() - 0.5) * prim.sz;

    if (prim.mode === 'slab' || prim.mode === 'water') {
      // Snap tightly onto top/bottom architectural slab faces for crisp edges
      const topFace = rand() > 0.22;
      dy = topFace ? prim.sy * 0.5 : (rand() - 0.5) * prim.sy;
      quat.identity();
      if (prim.mode === 'water') {
        euler.set(0, rand() * Math.PI * 0.25, 0);
        quat.setFromEuler(euler);
      }
    } else if (prim.mode === 'wall-z') {
      dz = (rand() > 0.5 ? 0.5 : -0.5) * prim.sz;
      quat.identity();
    } else if (prim.mode === 'wall-x') {
      dx = (rand() > 0.5 ? 0.5 : -0.5) * prim.sx;
      quat.identity();
    } else if (prim.mode === 'cone') {
      const t = rand(); // 0 bottom -> 1 apex
      const angle = rand() * Math.PI * 2;
      const radius = (1 - t) * (prim.sx * 0.5) * (0.65 + 0.35 * rand());
      dx = Math.cos(angle) * radius;
      dz = Math.sin(angle) * radius;
      dy = (t - 0.5) * prim.sy;
      euler.set(0.35 * Math.sin(angle), angle, 0.35 * Math.cos(angle));
      quat.setFromEuler(euler);
    } else {
      const face = Math.floor(rand() * 3);
      if (face === 0) dx = (rand() > 0.5 ? 0.5 : -0.5) * prim.sx;
      if (face === 1) dy = (rand() > 0.5 ? 0.5 : -0.5) * prim.sy;
      if (face === 2) dz = (rand() > 0.5 ? 0.5 : -0.5) * prim.sz;
      quat.identity();
    }

    center.set(prim.cx + dx, prim.cy + dy, prim.cz + dz);

    const scaleJitter = 0.75 + rand() * 0.55;
    scales.set(
      prim.splatRadius[0] * scaleJitter,
      prim.splatRadius[1] * scaleJitter,
      prim.splatRadius[2] * scaleJitter
    );

    // Subtle warm tungsten glow near salon core + sky reflection boost
    const warmBounce =
      center.x > -4.5 && center.x < 3.5 && center.y > 0.7 && center.y < 4.2 && Math.abs(center.z) < 2.4
        ? 0.09
        : 0;
    const toneJitter = (rand() - 0.5) * 0.06;
    color.setRGB(
      Math.min(1, Math.max(0, prim.color[0] + warmBounce + toneJitter)),
      Math.min(1, Math.max(0, prim.color[1] + warmBounce * 0.55 + toneJitter)),
      Math.min(1, Math.max(0, prim.color[2] + toneJitter))
    );

    const opacity = Math.min(1, Math.max(0.15, prim.opacity * (0.85 + rand() * 0.15)));
    pushFn(center, scales, quat, opacity, color);
  }
}

export function resolveSparkSplatFileType(
  urlOrName: string,
  sparkModule: typeof import('@sparkjsdev/spark')
): import('@sparkjsdev/spark').SplatFileType | undefined {
  const clean = urlOrName.split('#')[0].split('?')[0].toLowerCase();
  const { SplatFileType } = sparkModule;
  if (clean.endsWith('.spz')) return SplatFileType.SPZ;
  if (clean.endsWith('.splat')) return SplatFileType.SPLAT;
  if (clean.endsWith('.ply')) return SplatFileType.PLY;
  if (clean.endsWith('.ksplat')) return SplatFileType.KSPLAT;
  if (clean.endsWith('.sog')) return SplatFileType.PCSOGSZIP;
  return undefined;
}

/**
 * Fallback WebGL2 InstancedBufferGeometry Gaussian Splat rasterizer using authentic
 * 3D->2D Jacobian covariance projection (V' = J * W * V * W^T * J^T),
 * exponential Gaussian kernel alpha = exp(-0.5 * (x^2 + y^2)), and 16-bit radix sort.
 * Used automatically when SparkJS WebGL2 extensions are unavailable (e.g. headless SwiftShader).
 */
class CovarianceFallbackSplatRig {
  public readonly group = new THREE.Group();
  private readonly mesh: THREE.Mesh;
  private readonly material: THREE.ShaderMaterial;
  private readonly geometry: THREE.InstancedBufferGeometry;
  private readonly maxAllocated: number;
  private readonly centers: Float32Array;
  private readonly sortKeys: Uint32Array;
  private readonly sortIndices: Uint32Array;
  private readonly sortScratchKeys: Uint32Array;
  private readonly sortScratchIndices: Uint32Array;
  private readonly orderAttr: THREE.InstancedBufferAttribute;
  private readonly lastCamPos = new THREE.Vector3(Infinity, Infinity, Infinity);
  private currentDrawCount: number;
  private flyInStart = performance.now();

  constructor(maxAllocated: number) {
    this.maxAllocated = maxAllocated;
    this.centers = new Float32Array(maxAllocated * 3);
    const scales = new Float32Array(maxAllocated * 3);
    const quats = new Float32Array(maxAllocated * 4);
    const colors = new Float32Array(maxAllocated * 3);
    const opacities = new Float32Array(maxAllocated);

    let writeIdx = 0;
    populateArchitecturalSplats(maxAllocated, (c, s, q, op, col) => {
      const i3 = writeIdx * 3;
      const i4 = writeIdx * 4;
      this.centers[i3] = c.x;
      this.centers[i3 + 1] = c.y;
      this.centers[i3 + 2] = c.z;
      scales[i3] = s.x;
      scales[i3 + 1] = s.y;
      scales[i3 + 2] = s.z;
      quats[i4] = q.x;
      quats[i4 + 1] = q.y;
      quats[i4 + 2] = q.z;
      quats[i4 + 3] = q.w;
      colors[i3] = col.r;
      colors[i3 + 1] = col.g;
      colors[i3 + 2] = col.b;
      opacities[writeIdx] = op;
      writeIdx++;
    });

    const baseQuad = new THREE.BufferGeometry();
    baseQuad.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)
    );
    baseQuad.setIndex([0, 1, 2, 0, 2, 3]);

    this.geometry = new THREE.InstancedBufferGeometry();
    this.geometry.index = baseQuad.index;
    this.geometry.setAttribute('position', baseQuad.getAttribute('position'));

    const orderArray = new Float32Array(maxAllocated);
    for (let i = 0; i < maxAllocated; i++) orderArray[i] = i;
    this.orderAttr = new THREE.InstancedBufferAttribute(orderArray, 1);
    this.orderAttr.setUsage(THREE.DynamicDrawUsage);

    this.geometry.setAttribute('aCenter', new THREE.InstancedBufferAttribute(this.centers, 3));
    this.geometry.setAttribute('aScale', new THREE.InstancedBufferAttribute(scales, 3));
    this.geometry.setAttribute('aQuat', new THREE.InstancedBufferAttribute(quats, 4));
    this.geometry.setAttribute('aColor', new THREE.InstancedBufferAttribute(colors, 3));
    this.geometry.setAttribute('aOpacity', new THREE.InstancedBufferAttribute(opacities, 1));
    this.geometry.setAttribute('aSortedIndex', this.orderAttr);

    // Pack data into DataTextures so vertex shader can index by sorted instance ID
    const texWidth = 1024;
    const texHeight = Math.ceil(maxAllocated / texWidth);
    const texLen = texWidth * texHeight * 4;
    const posTexData = new Float32Array(texLen);
    const scaleTexData = new Float32Array(texLen);
    const quatTexData = new Float32Array(texLen);
    const colTexData = new Float32Array(texLen);

    for (let i = 0; i < maxAllocated; i++) {
      const i3 = i * 3;
      const i4 = i * 4;
      posTexData[i4] = this.centers[i3];
      posTexData[i4 + 1] = this.centers[i3 + 1];
      posTexData[i4 + 2] = this.centers[i3 + 2];
      posTexData[i4 + 3] = opacities[i];

      scaleTexData[i4] = scales[i3];
      scaleTexData[i4 + 1] = scales[i3 + 1];
      scaleTexData[i4 + 2] = scales[i3 + 2];
      scaleTexData[i4 + 3] = 1.0;

      quatTexData[i4] = quats[i4];
      quatTexData[i4 + 1] = quats[i4 + 1];
      quatTexData[i4 + 2] = quats[i4 + 2];
      quatTexData[i4 + 3] = quats[i4 + 3];

      colTexData[i4] = colors[i3];
      colTexData[i4 + 1] = colors[i3 + 1];
      colTexData[i4 + 2] = colors[i3 + 2];
      colTexData[i4 + 3] = 1.0;
    }

    const mkTex = (data: Float32Array) => {
      const tex = new THREE.DataTexture(data, texWidth, texHeight, THREE.RGBAFormat, THREE.FloatType);
      tex.minFilter = THREE.NearestFilter;
      tex.magFilter = THREE.NearestFilter;
      tex.needsUpdate = true;
      return tex;
    };

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uViewport: { value: new THREE.Vector2(1280, 720) },
        uSplatScale: { value: 1.0 },
        uPointCloudMode: { value: 0.0 },
        uAntialiasing: { value: 0.35 },
        uFlyIn: { value: 1.0 },
        uTexWidth: { value: texWidth },
        uPosTex: { value: mkTex(posTexData) },
        uScaleTex: { value: mkTex(scaleTexData) },
        uQuatTex: { value: mkTex(quatTexData) },
        uColTex: { value: mkTex(colTexData) },
      },
      vertexShader: `
        attribute float aSortedIndex;
        uniform vec2 uViewport;
        uniform float uSplatScale;
        uniform float uPointCloudMode;
        uniform float uAntialiasing;
        uniform float uFlyIn;
        uniform float uTexWidth;
        uniform sampler2D uPosTex;
        uniform sampler2D uScaleTex;
        uniform sampler2D uQuatTex;
        uniform sampler2D uColTex;
        varying vec3 vColor;
        varying float vOpacity;
        varying vec2 vQuadCoord;

        mat3 quatToMat(vec4 q) {
          float x = q.x, y = q.y, z = q.z, w = q.w;
          return mat3(
            1.0 - 2.0*(y*y + z*z), 2.0*(x*y + w*z),       2.0*(x*z - w*y),
            2.0*(x*y - w*z),       1.0 - 2.0*(x*x + z*z), 2.0*(y*z + w*x),
            2.0*(x*z + w*y),       2.0*(y*z - w*x),       1.0 - 2.0*(x*x + y*y)
          );
        }

        void main() {
          int idx = int(aSortedIndex + 0.5);
          int w = int(uTexWidth);
          ivec2 uv = ivec2(idx % w, idx / w);
          vec4 posOp = texelFetch(uPosTex, uv, 0);
          vec3 center = posOp.xyz;
          float opacity = posOp.w;
          vec3 s = texelFetch(uScaleTex, uv, 0).xyz * uSplatScale;
          if (uPointCloudMode > 0.5) {
            s = vec3(0.014);
          }
          s *= mix(0.08, 1.0, uFlyIn);
          center.y -= (1.0 - uFlyIn) * 0.4;

          vec4 q = texelFetch(uQuatTex, uv, 0);
          vColor = texelFetch(uColTex, uv, 0).rgb;

          vec4 camPos = modelViewMatrix * vec4(center, 1.0);
          if (camPos.z >= -0.1) {
            gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
            return;
          }

          // 3D Covariance V = R * S * S^T * R^T
          mat3 R = quatToMat(normalize(q));
          mat3 S = mat3(s.x, 0.0, 0.0, 0.0, s.y, 0.0, 0.0, 0.0, s.z);
          mat3 M = R * S;
          mat3 V = M * transpose(M);

          // View-space transform W and perspective Jacobian J
          mat3 W = mat3(modelViewMatrix);
          vec2 focal = 0.5 * uViewport * vec2(projectionMatrix[0][0], projectionMatrix[1][1]);
          float invZ = 1.0 / camPos.z;
          mat3 J = mat3(
            focal.x * invZ, 0.0, -(focal.x * camPos.x) * invZ * invZ,
            0.0, focal.y * invZ, -(focal.y * camPos.y) * invZ * invZ,
            0.0, 0.0, 0.0
          );

          // V' = J * W * V * W^T * J^T (screen-space 2D covariance)
          mat3 T = J * W;
          mat3 cov2D = T * V * transpose(T);
          float a = cov2D[0][0];
          float b = cov2D[0][1];
          float d = cov2D[1][1];
          float detOrig = max(1e-6, a * d - b * b);
          float aaKernel = 0.05 + uAntialiasing * 0.45;
          a += aaKernel;
          d += aaKernel;
          float det = max(1e-6, a * d - b * b);
          vOpacity = opacity * sqrt(detOrig / det) * uFlyIn;

          float mid = 0.5 * (a + d);
          float rad = sqrt(max(0.0, 0.25 * (a - d) * (a - d) + b * b));
          float lambda1 = mid + rad;
          float lambda2 = max(0.05, mid - rad);
          vec2 eig1 = normalize(abs(b) > 1e-5 ? vec2(lambda1 - d, b) : vec2(1.0, 0.0));
          vec2 eig2 = vec2(-eig1.y, eig1.x);

          float stdScale = 2.8;
          vec2 pxOffset = position.x * eig1 * min(420.0, stdScale * sqrt(lambda1))
                        + position.y * eig2 * min(420.0, stdScale * sqrt(lambda2));
          vec2 ndcOffset = (2.0 / uViewport) * pxOffset;

          vec4 clip = projectionMatrix * camPos;
          vec3 ndc = clip.xyz / clip.w;
          gl_Position = vec4((ndc.xy + ndcOffset) * clip.w, clip.zw);
          vQuadCoord = position.xy * stdScale;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vOpacity;
        varying vec2 vQuadCoord;
        uniform float uPointCloudMode;
        void main() {
          float r2 = dot(vQuadCoord, vQuadCoord);
          if (r2 > 8.0) discard;
          float falloff = uPointCloudMode > 0.5 ? 1.0 : exp(-0.5 * r2);
          float alpha = vOpacity * falloff;
          if (alpha < 0.012) discard;
          gl_FragColor = vec4(vColor, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.NormalBlending,
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.group.add(this.mesh);

    this.sortKeys = new Uint32Array(maxAllocated);
    this.sortIndices = new Uint32Array(maxAllocated);
    this.sortScratchKeys = new Uint32Array(maxAllocated);
    this.sortScratchIndices = new Uint32Array(maxAllocated);
    this.currentDrawCount = Math.min(maxAllocated, 24000);
    this.geometry.instanceCount = this.currentDrawCount;
  }

  public triggerFlyIn(): void {
    this.flyInStart = performance.now();
  }

  public applyTuning(tune: GaussianSplatTuneOptions, viewportW: number, viewportH: number): void {
    this.material.uniforms.uViewport.value.set(Math.max(1, viewportW), Math.max(1, viewportH));
    this.material.uniforms.uSplatScale.value = THREE.MathUtils.clamp(tune.splatScale, 0.5, 2.0);
    this.material.uniforms.uPointCloudMode.value = tune.pointCloudMode ? 1.0 : 0.0;
    this.material.uniforms.uAntialiasing.value = THREE.MathUtils.clamp(tune.antialiasing, 0.1, 1.0);
    const drawCount = Math.min(this.maxAllocated, Math.max(4000, Math.round(tune.budget)));
    this.currentDrawCount = drawCount;
    this.geometry.instanceCount = drawCount;
  }

  public updateAndSort(camPos: THREE.Vector3): boolean {
    const elapsed = (performance.now() - this.flyInStart) / 950;
    const t = Math.min(1, Math.max(0, elapsed));
    const eased = 1 - Math.pow(1 - t, 3);
    this.material.uniforms.uFlyIn.value = eased;

    if (camPos.distanceToSquared(this.lastCamPos) > 0.0025) {
      this.lastCamPos.copy(camPos);
      this.radixSortBackToFront(camPos);
    }
    return t < 1;
  }

  /**
   * 2-pass 8-bit/16-bit LSB radix sort on quantized squared camera distance (back-to-front).
   */
  private radixSortBackToFront(camPos: THREE.Vector3): void {
    const n = this.currentDrawCount;
    const cx = camPos.x;
    const cy = camPos.y;
    const cz = camPos.z;
    for (let i = 0; i < n; i++) {
      const i3 = i * 3;
      const dx = this.centers[i3] - cx;
      const dy = this.centers[i3 + 1] - cy;
      const dz = this.centers[i3 + 2] - cz;
      const distSq = dx * dx + dy * dy + dz * dz;
      // Invert so farthest splats sort first (back-to-front)
      const quantized = Math.min(65535, Math.max(0, (distSq * 64) | 0));
      this.sortKeys[i] = 65535 - quantized;
      this.sortIndices[i] = i;
    }

    const counts = new Int32Array(256);
    // Pass 1: low byte
    counts.fill(0);
    for (let i = 0; i < n; i++) counts[this.sortKeys[i] & 0xff]++;
    let offset = 0;
    for (let b = 0; b < 256; b++) {
      const c = counts[b];
      counts[b] = offset;
      offset += c;
    }
    for (let i = 0; i < n; i++) {
      const bucket = this.sortKeys[i] & 0xff;
      const pos = counts[bucket]++;
      this.sortScratchKeys[pos] = this.sortKeys[i];
      this.sortScratchIndices[pos] = this.sortIndices[i];
    }

    // Pass 2: high byte
    counts.fill(0);
    for (let i = 0; i < n; i++) counts[(this.sortScratchKeys[i] >> 8) & 0xff]++;
    offset = 0;
    for (let b = 0; b < 256; b++) {
      const c = counts[b];
      counts[b] = offset;
      offset += c;
    }
    const orderOut = this.orderAttr.array as Float32Array;
    for (let i = 0; i < n; i++) {
      const bucket = (this.sortScratchKeys[i] >> 8) & 0xff;
      const pos = counts[bucket]++;
      orderOut[pos] = this.sortScratchIndices[i];
    }
    this.orderAttr.needsUpdate = true;
  }

  public dispose(): void {
    this.geometry.dispose();
    const u = this.material.uniforms;
    (u.uPosTex.value as THREE.DataTexture)?.dispose();
    (u.uScaleTex.value as THREE.DataTexture)?.dispose();
    (u.uQuatTex.value as THREE.DataTexture)?.dispose();
    (u.uColTex.value as THREE.DataTexture)?.dispose();
    this.material.dispose();
  }
}

/**
 * Unified True 3D Gaussian Splatting Engine powered by @sparkjsdev/spark (SparkJS 2.0)
 * with LoD traversal, krpano-inspired live tuning, GPU fly-in animation, and
 * WebGL2 covariance fallback for software-GL environments.
 */
export class VizSplatEngine {
  public readonly rootGroup = new THREE.Group();
  private readonly renderer: THREE.WebGLRenderer;
  private readonly callbacks: GaussianSplatEngineCallbacks;
  private readonly isSoftwareGl: boolean;

  private sparkModule: typeof import('@sparkjsdev/spark') | null = null;
  private sparkRenderer: import('@sparkjsdev/spark').SparkRenderer | null = null;
  private activeSplatMesh: import('@sparkjsdev/spark').SplatMesh | null = null;
  private fallbackRig: CovarianceFallbackSplatRig | null = null;

  private dynoFlyIn: import('@sparkjsdev/spark').dyno.DynoFloat<'value'> | null = null;
  private dynoSplatScale: import('@sparkjsdev/spark').dyno.DynoFloat<'value'> | null = null;
  private dynoPointCloud: import('@sparkjsdev/spark').dyno.DynoBool<'value'> | null = null;

  private flyInStartMs = 0;
  private flyInActive = false;
  private activeSplatCount = 0;
  private activeSourceLabel: string | null = null;
  private isVisible = false;
  private isDisposed = false;
  private initPromise: Promise<void> | null = null;

  private tuning: GaussianSplatTuneOptions = {
    splatScale: 1.0,
    pointCloudMode: false,
    antialiasing: 0.35,
    budget: 200000,
  };

  constructor(
    renderer: THREE.WebGLRenderer,
    isSoftwareGl: boolean,
    callbacks: GaussianSplatEngineCallbacks = {}
  ) {
    this.renderer = renderer;
    this.isSoftwareGl = isSoftwareGl;
    this.callbacks = callbacks;
    this.rootGroup.visible = false;
  }

  public get splatCount(): number {
    return this.activeSplatCount;
  }

  public get sourceLabel(): string | null {
    return this.activeSourceLabel;
  }

  public get splatMesh(): import('@sparkjsdev/spark').SplatMesh | null {
    return this.activeSplatMesh;
  }

  public async setVisible(visible: boolean): Promise<void> {
    this.isVisible = visible;
    this.rootGroup.visible = visible;
    if (this.sparkRenderer) {
      this.sparkRenderer.visible = visible;
      this.sparkRenderer.enableDriveLod = visible;
    }
    if (visible) {
      await this.ensureInitialized();
      this.triggerFlyIn();
    }
  }

  public async ensureInitialized(): Promise<void> {
    if (this.isDisposed) return;
    if (this.sparkRenderer || this.fallbackRig) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = this.initializeEngine();
    return this.initPromise;
  }

  private async initializeEngine(): Promise<void> {
    try {
      const spark = await import('@sparkjsdev/spark');
      if (this.isDisposed) return;
      this.sparkModule = spark;

      const sparkRenderer = new spark.SparkRenderer({
        renderer: this.renderer,
        onDirty: () => {
          this.callbacks.onDirty?.();
        },
        enableLod: true,
        lodSplatScale: 1.0,
        lodSplatCount: this.isSoftwareGl ? 60000 : this.tuning.budget,
        sortRadial: true,
        blurAmount: 0.05 + this.tuning.antialiasing * 0.55,
        preBlurAmount: this.tuning.antialiasing * 0.12,
        falloff: this.tuning.pointCloudMode ? 0.0 : 1.0,
        behindFoveate: 0.2,
        maxStdDev: Math.sqrt(8),
      });
      sparkRenderer.visible = this.isVisible;
      sparkRenderer.enableDriveLod = this.isVisible;
      this.sparkRenderer = sparkRenderer;
      this.rootGroup.add(sparkRenderer);

      this.dynoFlyIn = new spark.dyno.DynoFloat({ value: 1.0 });
      this.dynoSplatScale = new spark.dyno.DynoFloat({ value: this.tuning.splatScale });
      this.dynoPointCloud = new spark.dyno.DynoBool({ value: this.tuning.pointCloudMode });

      await this.mountBuiltInArchitecturalSplat();
    } catch (err) {
      console.warn('[VizSplatEngine] SparkRenderer unavailable, mounting covariance fallback:', err);
      if (this.isDisposed) return;
      this.fallbackRig = new CovarianceFallbackSplatRig(this.isSoftwareGl ? 18000 : 120000);
      this.activeSplatCount = this.isSoftwareGl ? 18000 : 120000;
      this.rootGroup.add(this.fallbackRig.group);
      this.applyTuning(this.tuning);
      this.triggerFlyIn();
    }
  }

  private attachGpuModifier(mesh: import('@sparkjsdev/spark').SplatMesh): void {
    const spark = this.sparkModule;
    const uFlyIn = this.dynoFlyIn;
    const uScale = this.dynoSplatScale;
    const uPointCloud = this.dynoPointCloud;
    if (!spark || !uFlyIn || !uScale || !uPointCloud) return;

    const { dyno } = spark;
    mesh.objectModifier = dyno.dynoBlock(
      { gsplat: dyno.Gsplat },
      { gsplat: dyno.Gsplat },
      ({ gsplat }) => {
        if (!gsplat) throw new Error('Missing gsplat input');
        const { center, scales, rgba } = dyno.splitGsplat(gsplat).outputs;

        const baseScale = dyno.select(
          uPointCloud,
          dyno.dynoConst('vec3', [0.012, 0.012, 0.012]),
          dyno.mul(scales, uScale)
        );
        const flyScale = dyno.mix(
          dyno.dynoConst('float', 0.06),
          dyno.dynoConst('float', 1.0),
          uFlyIn
        );
        const finalScales = dyno.mul(baseScale, flyScale);

        const invFly = dyno.sub(dyno.dynoConst('float', 1.0), uFlyIn);
        const liftedCenter = dyno.sub(
          center,
          dyno.mul(dyno.dynoConst('vec3', [0, 0.35, 0]), invFly)
        );
        const fadedAlpha = dyno.mul(dyno.split(rgba).outputs.w, uFlyIn);

        return {
          gsplat: dyno.combineGsplat({
            gsplat,
            center: liftedCenter,
            scales: finalScales,
            opacity: fadedAlpha,
          }),
        };
      }
    );
    mesh.updateGenerator();
  }

  private disposeActiveMesh(): void {
    if (this.activeSplatMesh) {
      this.rootGroup.remove(this.activeSplatMesh);
      try {
        this.activeSplatMesh.dispose();
      } catch {
        // ignore dispose errors during unmount
      }
      this.activeSplatMesh = null;
    }
  }

  public async mountBuiltInArchitecturalSplat(): Promise<void> {
    if (this.isDisposed) return;
    await this.ensureInitialized();

    if (this.fallbackRig) {
      this.activeSourceLabel = null;
      this.triggerFlyIn();
      this.callbacks.onDirty?.();
      return;
    }

    if (!this.sparkModule) return;
    const { SplatMesh } = this.sparkModule;
    this.disposeActiveMesh();

    const targetCount = this.isSoftwareGl ? 24000 : 120000;
    const mesh = new SplatMesh({
      lod: true,
      enableLod: true,
      lodScale: 1.0,
      constructSplats: (packed) => {
        populateArchitecturalSplats(targetCount, (c, s, q, op, col) => {
          packed.pushSplat(c, s, q, op, col);
        });
      },
    });
    await mesh.initialized;
    if (this.isDisposed) {
      mesh.dispose();
      return;
    }

    this.attachGpuModifier(mesh);
    this.activeSplatMesh = mesh;
    this.activeSplatCount = targetCount;
    this.activeSourceLabel = null;
    this.rootGroup.add(mesh);
    this.triggerFlyIn();
    this.callbacks.onDirty?.();
  }

  public async loadSplatUrl(url: string, label?: string): Promise<GaussianSplatLoadResult> {
    await this.ensureInitialized();
    if (this.isDisposed) {
      return { ok: false, splatCount: 0, format: 'unknown', boundsMinY: 0, error: 'Engine disposed' };
    }

    if (!this.sparkModule) {
      return {
        ok: false,
        splatCount: 0,
        format: 'unknown',
        boundsMinY: 0,
        error: 'SparkJS WebGL2 engine unavailable on this device',
      };
    }

    try {
      const { SplatMesh } = this.sparkModule;
      const sourceName = label || url;
      const fileType = resolveSparkSplatFileType(sourceName, this.sparkModule);

      this.callbacks.onProgress?.(8);
      const nextMesh = new SplatMesh({
        url,
        fileType,
        fileName: label,
        lod: true,
        enableLod: true,
        lodScale: 1.0,
        onProgress: (ev) => {
          if (ev.lengthComputable && ev.total > 0) {
            const pct = Math.min(96, Math.round((ev.loaded / ev.total) * 90) + 6);
            this.callbacks.onProgress?.(pct);
          }
        },
      });

      await nextMesh.initialized;
      if (this.isDisposed) {
        nextMesh.dispose();
        return { ok: false, splatCount: 0, format: fileType || 'splat', boundsMinY: 0, error: 'Unmounted' };
      }

      // Normalize metric floor & center horizontally so imported splats pair with VR floor colliders
      let boundsMinY = 0;
      try {
        const box = nextMesh.getBoundingBox(true);
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z);
        if (maxDim > 0.001) {
          // Scale extreme captures into comfortable architectural viewing bounds (6m–24m)
          if (maxDim > 80) {
            nextMesh.scale.setScalar(18 / maxDim);
          } else if (maxDim < 1.2) {
            nextMesh.scale.setScalar(5 / maxDim);
          }
          nextMesh.updateMatrixWorld(true);
          const scaledBox = nextMesh.getBoundingBox(true);
          const center = scaledBox.getCenter(new THREE.Vector3());
          nextMesh.position.x -= center.x;
          nextMesh.position.z -= center.z;
          nextMesh.position.y -= scaledBox.min.y;
          boundsMinY = 0;
        }
      } catch {
        // Some streaming LoD splats compute bounds lazily
      }

      this.disposeActiveMesh();
      this.attachGpuModifier(nextMesh);
      this.activeSplatMesh = nextMesh;
      this.activeSplatCount = nextMesh.numSplats || nextMesh.splats?.getNumSplats?.() || 100000;
      this.activeSourceLabel = label || url;
      this.rootGroup.add(nextMesh);
      this.triggerFlyIn();
      this.callbacks.onProgress?.(100);
      this.callbacks.onDirty?.();

      return {
        ok: true,
        splatCount: this.activeSplatCount,
        format: fileType || 'splat',
        boundsMinY,
      };
    } catch (err) {
      return {
        ok: false,
        splatCount: 0,
        format: 'splat',
        boundsMinY: 0,
        error: err instanceof Error ? err.message : 'Failed to decode Gaussian splat file',
      };
    }
  }

  public triggerFlyIn(): void {
    this.flyInStartMs = performance.now();
    this.flyInActive = true;
    if (this.dynoFlyIn) {
      this.dynoFlyIn.value = 0.0;
    }
    this.fallbackRig?.triggerFlyIn();
    this.callbacks.onDirty?.();
  }

  public applyTuning(next: Partial<GaussianSplatTuneOptions>): void {
    this.tuning = { ...this.tuning, ...next };

    if (this.sparkRenderer) {
      const clampedScale = THREE.MathUtils.clamp(this.tuning.splatScale, 0.5, 2.0);
      const clampedAA = THREE.MathUtils.clamp(this.tuning.antialiasing, 0.1, 1.0);
      const clampedBudget = THREE.MathUtils.clamp(Math.round(this.tuning.budget), 50000, 500000);

      if (this.dynoSplatScale) this.dynoSplatScale.value = clampedScale;
      if (this.dynoPointCloud) this.dynoPointCloud.value = this.tuning.pointCloudMode;

      this.sparkRenderer.blurAmount = this.tuning.pointCloudMode ? 0.0 : 0.05 + clampedAA * 0.55;
      this.sparkRenderer.preBlurAmount = this.tuning.pointCloudMode ? 0.0 : clampedAA * 0.12;
      this.sparkRenderer.falloff = this.tuning.pointCloudMode ? 0.0 : 1.0;
      this.sparkRenderer.minPixelRadius = this.tuning.pointCloudMode ? 1.5 : 0.0;
      this.sparkRenderer.lodSplatCount = this.isSoftwareGl ? Math.min(80000, clampedBudget) : clampedBudget;
      this.sparkRenderer.lodSplatScale = THREE.MathUtils.clamp(clampedBudget / 250000, 0.35, 2.0);
      this.sparkRenderer.setDirty();
    }

    if (this.fallbackRig) {
      const size = this.renderer.getSize(new THREE.Vector2());
      this.fallbackRig.applyTuning(this.tuning, size.x, size.y);
    }

    this.callbacks.onDirty?.();
  }

  /**
   * Called each frame when splat mode is visible. Returns true while GPU fly-in animation is active.
   */
  public tick(camera: THREE.Camera, isXrPresenting = false): boolean {
    if (!this.isVisible) return false;

    if (this.sparkRenderer) {
      this.sparkRenderer.preUpdate = !isXrPresenting;
    }

    let animating = false;
    if (this.flyInActive) {
      const elapsed = (performance.now() - this.flyInStartMs) / 1050;
      const t = Math.min(1, Math.max(0, elapsed));
      const eased = 1 - Math.pow(1 - t, 3);
      if (this.dynoFlyIn) {
        this.dynoFlyIn.value = eased;
      }
      if (this.activeSplatMesh) {
        this.activeSplatMesh.needsUpdate = true;
      }
      if (t >= 1) {
        this.flyInActive = false;
      } else {
        animating = true;
      }
    }

    if (this.fallbackRig) {
      const fbAnimating = this.fallbackRig.updateAndSort(camera.position);
      animating = animating || fbAnimating;
    }

    return animating;
  }

  public dispose(): void {
    if (this.isDisposed) return;
    this.isDisposed = true;
    this.disposeActiveMesh();

    if (this.sparkRenderer) {
      this.rootGroup.remove(this.sparkRenderer);
      try {
        this.sparkRenderer.dispose();
      } catch {
        // ignore
      }
      this.sparkRenderer = null;
    }

    if (this.fallbackRig) {
      this.rootGroup.remove(this.fallbackRig.group);
      this.fallbackRig.dispose();
      this.fallbackRig = null;
    }

    this.sparkModule = null;
  }
}
