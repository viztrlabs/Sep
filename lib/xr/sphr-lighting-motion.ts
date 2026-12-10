import * as THREE from 'three';

export type SphrLightingPresetId = 'daylight' | 'sunset' | 'night';

export interface SphrLightingPreset {
  id: SphrLightingPresetId;
  label: string;
  kelvin: string;
  description: string;
  backgroundHex: number;
  fogHex: number;
  fogDensity: number;
  exposure: number;
  environmentIntensity: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  keyColorHex: number;
  keyIntensity: number;
  keyPosition: [number, number, number];
  rimColorHex: number;
  rimIntensity: number;
  rimPosition: [number, number, number];
  interiorColorHex: number;
  interiorIntensity: number;
  panoTintHex: number;
}

export const SPHR_LIGHTING_PRESETS: Record<SphrLightingPresetId, SphrLightingPreset> = {
  daylight: {
    id: 'daylight',
    label: 'Daylight',
    kelvin: '5600K',
    description: 'High overhead architectural daylight with balanced sky fill',
    backgroundHex: 0x111922,
    fogHex: 0x111922,
    fogDensity: 0.0042,
    exposure: 1.12,
    environmentIntensity: 1.0,
    hemiSkyHex: 0xc8e8ff,
    hemiGroundHex: 0x2d2b28,
    hemiIntensity: 0.92,
    keyColorHex: 0xfff8eb,
    keyIntensity: 2.15,
    keyPosition: [12, 18, 9],
    rimColorHex: 0x80d4f0,
    rimIntensity: 0.58,
    rimPosition: [-10, 9, -10],
    interiorColorHex: 0xffe4c4,
    interiorIntensity: 0.25,
    panoTintHex: 0xffffff,
  },
  sunset: {
    id: 'sunset',
    label: 'Sunset',
    kelvin: '3200K',
    description: 'Low-angle golden hour raking sun with dusk violet shadows',
    backgroundHex: 0x1b1118,
    fogHex: 0x22141c,
    fogDensity: 0.0062,
    exposure: 1.04,
    environmentIntensity: 0.78,
    hemiSkyHex: 0xffae73,
    hemiGroundHex: 0x241628,
    hemiIntensity: 0.76,
    keyColorHex: 0xff9244,
    keyIntensity: 2.4,
    keyPosition: [19, 5.2, 11],
    rimColorHex: 0x866ec9,
    rimIntensity: 0.78,
    rimPosition: [-14, 7.5, -11],
    interiorColorHex: 0xffb36b,
    interiorIntensity: 1.05,
    panoTintHex: 0xffdec4,
  },
  night: {
    id: 'night',
    label: 'Night',
    kelvin: '8200K',
    description: 'Cool lunar key light paired with warm interior architectural accents',
    backgroundHex: 0x05080f,
    fogHex: 0x060a12,
    fogDensity: 0.0082,
    exposure: 0.94,
    environmentIntensity: 0.36,
    hemiSkyHex: 0x4b74ba,
    hemiGroundHex: 0x090c13,
    hemiIntensity: 0.46,
    keyColorHex: 0x8ebaff,
    keyIntensity: 0.95,
    keyPosition: [-11, 16, 10],
    rimColorHex: 0xffaa55,
    rimIntensity: 1.05,
    rimPosition: [7, 3.6, -6],
    interiorColorHex: 0xffb86b,
    interiorIntensity: 3.1,
    panoTintHex: 0x7e99c2,
  },
};

export const SPHR_LIGHTING_PRESET_ORDER: SphrLightingPresetId[] = ['daylight', 'sunset', 'night'];

export interface CameraCurveSample {
  /** Monotonic eased position along [0, 1] */
  progress: number;
  /** Normalized instantaneous velocity along [0, 1] for motion blur & FOV surge */
  velocity: number;
}

/**
 * Evaluates a cubic Bézier curve (P0=(0,0), P1=(x1,y1), P2=(x2,y2), P3=(1,1))
 * using Newton-Raphson root finding with bisection fallback.
 * Returns both eased progress y(u) and normalized instantaneous speed dy/dx.
 *
 * Tuned for architectural multi-node jumps: (0.62, 0.0, 0.18, 1.0) creates a
 * weighted cinema push-in that accelerates cleanly and settles with silk-smooth
 * deceleration into the target room.
 */
export function evaluateCameraJumpCurve(
  rawT: number,
  x1 = 0.62,
  y1 = 0.0,
  x2 = 0.18,
  y2 = 1.0
): CameraCurveSample {
  const t = Math.max(0, Math.min(1, rawT));
  if (t <= 0) return { progress: 0, velocity: 0 };
  if (t >= 1) return { progress: 1, velocity: 0 };

  const ax = 3 * x1 - 3 * x2 + 1;
  const bx = 3 * x2 - 6 * x1;
  const cx = 3 * x1;

  const ay = 3 * y1 - 3 * y2 + 1;
  const by = 3 * y2 - 6 * y1;
  const cy = 3 * y1;

  const sampleX = (u: number) => ((ax * u + bx) * u + cx) * u;
  const sampleDX = (u: number) => (3 * ax * u + 2 * bx) * u + cx;
  const sampleY = (u: number) => ((ay * u + by) * u + cy) * u;
  const sampleDY = (u: number) => (3 * ay * u + 2 * by) * u + cy;

  // Solve sampleX(u) = t
  let u = t;
  for (let i = 0; i < 6; i++) {
    const err = sampleX(u) - t;
    if (Math.abs(err) < 1e-6) break;
    const dx = sampleDX(u);
    if (Math.abs(dx) < 1e-6) break;
    u -= err / dx;
  }

  if (u < 0 || u > 1 || Number.isNaN(u)) {
    let lo = 0;
    let hi = 1;
    u = t;
    for (let i = 0; i < 12; i++) {
      const val = sampleX(u);
      if (val < t) lo = u;
      else hi = u;
      u = 0.5 * (lo + hi);
    }
  }

  u = Math.max(0, Math.min(1, u));
  const progress = Math.max(0, Math.min(1, sampleY(u)));

  // Exact analytical speed dy/dt = (dy/du) / (dx/du), softly normalized to [0, 1]
  // Peak slope for (0.62, 0.0, 0.18, 1.0) is ~2.38; smooth window ensures zero blur at endpoints
  const dx = Math.max(sampleDX(u), 0.05);
  const rawSlope = sampleDY(u) / dx;
  const endpointEnvelope = Math.sin(Math.PI * t);
  const velocity = Math.max(0, Math.min(1, (rawSlope / 2.35) * Math.pow(endpointEnvelope, 0.35)));

  return { progress, velocity };
}

/**
 * Custom full-screen cinematic motion blur shader for multi-node camera jumps.
 * Combines directional camera-travel blur with subtle radial zoom streak,
 * optical edge chromatic dispersion, and a gentle peripheral speed vignette.
 */
export const CinematicMotionBlurShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uIntensity: { value: 0.0 },
    uDirection: { value: new THREE.Vector2(0.0, 0.0) },
    uRadialStrength: { value: 0.0 },
    uChromaAmount: { value: 0.0 },
    uVignetteAmount: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uIntensity;
    uniform vec2 uDirection;
    uniform float uRadialStrength;
    uniform float uChromaAmount;
    uniform float uVignetteAmount;
    varying vec2 vUv;

    void main() {
      if (uIntensity <= 0.001) {
        gl_FragColor = texture2D(tDiffuse, vUv);
        return;
      }

      vec2 centered = vUv - vec2(0.5);
      float distFromCenter = length(centered);

      // Combine directional travel blur with radial dolly-surge blur (stronger toward frame edges)
      vec2 radialVec = centered * uRadialStrength * (0.35 + distFromCenter * 1.15);
      vec2 blurStep = (uDirection * 0.036 + radialVec) * uIntensity;

      // 11-tap Gaussian-weighted directional/radial shutter accumulation
      vec4 acc = vec4(0.0);
      float totalWeight = 0.0;

      for (int i = -5; i <= 5; i++) {
        float fi = float(i) / 5.0;
        float w = exp(-2.2 * fi * fi);
        vec2 sampleUv = clamp(vUv + blurStep * fi, vec2(0.001), vec2(0.999));

        // Subtle optical chromatic fringe along motion vector on outer edges
        if (uChromaAmount > 0.0001) {
          vec2 chromaOffset = centered * uChromaAmount * distFromCenter;
          float r = texture2D(tDiffuse, clamp(sampleUv + chromaOffset, vec2(0.001), vec2(0.999))).r;
          float g = texture2D(tDiffuse, sampleUv).g;
          float b = texture2D(tDiffuse, clamp(sampleUv - chromaOffset, vec2(0.001), vec2(0.999))).b;
          acc += vec4(r, g, b, 1.0) * w;
        } else {
          acc += texture2D(tDiffuse, sampleUv) * w;
        }
        totalWeight += w;
      }

      vec4 color = acc / totalWeight;

      // Subtle cinematic speed vignette during peak jump velocity
      float vig = 1.0 - smoothstep(0.32, 0.92, distFromCenter) * uVignetteAmount;
      color.rgb *= vig;

      gl_FragColor = vec4(color.rgb, 1.0);
    }
  `,
};

/**
 * Runtime mutable target container so Three.js lighting smoothly damps between
 * Daylight, Sunset, and Night presets with zero per-frame allocations.
 */
export interface LightingRigRefs {
  hemiLight: THREE.HemisphereLight;
  keyLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  interiorLight: THREE.PointLight;
  fog: THREE.FogExp2;
  backgroundColor: THREE.Color;
  panoTintColor: THREE.Color;
  targetBgColor: THREE.Color;
  targetFogColor: THREE.Color;
  targetHemiSky: THREE.Color;
  targetHemiGround: THREE.Color;
  targetKeyColor: THREE.Color;
  targetKeyPos: THREE.Vector3;
  targetRimColor: THREE.Color;
  targetRimPos: THREE.Vector3;
  targetInteriorColor: THREE.Color;
  targetPanoTint: THREE.Color;
  activePreset: SphrLightingPreset;
  exposureMultiplier: number;
}

export function createLightingRigState(
  presetId: SphrLightingPresetId,
  hemiLight: THREE.HemisphereLight,
  keyLight: THREE.DirectionalLight,
  rimLight: THREE.DirectionalLight,
  interiorLight: THREE.PointLight,
  fog: THREE.FogExp2,
  backgroundColor: THREE.Color
): LightingRigRefs {
  const preset = SPHR_LIGHTING_PRESETS[presetId];
  return {
    hemiLight,
    keyLight,
    rimLight,
    interiorLight,
    fog,
    backgroundColor,
    panoTintColor: new THREE.Color(preset.panoTintHex),
    targetBgColor: new THREE.Color(preset.backgroundHex),
    targetFogColor: new THREE.Color(preset.fogHex),
    targetHemiSky: new THREE.Color(preset.hemiSkyHex),
    targetHemiGround: new THREE.Color(preset.hemiGroundHex),
    targetKeyColor: new THREE.Color(preset.keyColorHex),
    targetKeyPos: new THREE.Vector3(...preset.keyPosition),
    targetRimColor: new THREE.Color(preset.rimColorHex),
    targetRimPos: new THREE.Vector3(...preset.rimPosition),
    targetInteriorColor: new THREE.Color(preset.interiorColorHex),
    targetPanoTint: new THREE.Color(preset.panoTintHex),
    activePreset: preset,
    exposureMultiplier: 1.0,
  };
}

export function setLightingRigTarget(
  rig: LightingRigRefs,
  presetId: SphrLightingPresetId,
  exposureMultiplier = 1.0
): void {
  const preset = SPHR_LIGHTING_PRESETS[presetId];
  rig.activePreset = preset;
  rig.exposureMultiplier = exposureMultiplier;
  rig.targetBgColor.setHex(preset.backgroundHex);
  rig.targetFogColor.setHex(preset.fogHex);
  rig.targetHemiSky.setHex(preset.hemiSkyHex);
  rig.targetHemiGround.setHex(preset.hemiGroundHex);
  rig.targetKeyColor.setHex(preset.keyColorHex);
  rig.targetKeyPos.set(preset.keyPosition[0], preset.keyPosition[1], preset.keyPosition[2]);
  rig.targetRimColor.setHex(preset.rimColorHex);
  rig.targetRimPos.set(preset.rimPosition[0], preset.rimPosition[1], preset.rimPosition[2]);
  rig.targetInteriorColor.setHex(preset.interiorColorHex);
  rig.targetPanoTint.setHex(preset.panoTintHex);
}

/**
 * Smoothly damps all scene lights, exposure, fog, background, and panorama color grade
 * toward the active lighting preset without allocating objects in the render loop.
 */
export function dampLightingRig(
  rig: LightingRigRefs,
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  panoMaterial: THREE.MeshBasicMaterial | null,
  dt: number
): void {
  const alpha = 1 - Math.exp(-5.5 * Math.min(dt, 0.1));
  const preset = rig.activePreset;

  rig.backgroundColor.lerp(rig.targetBgColor, alpha);
  rig.fog.color.lerp(rig.targetFogColor, alpha);
  rig.fog.density = THREE.MathUtils.lerp(rig.fog.density, preset.fogDensity, alpha);

  rig.hemiLight.color.lerp(rig.targetHemiSky, alpha);
  rig.hemiLight.groundColor.lerp(rig.targetHemiGround, alpha);
  rig.hemiLight.intensity = THREE.MathUtils.lerp(rig.hemiLight.intensity, preset.hemiIntensity, alpha);

  rig.keyLight.color.lerp(rig.targetKeyColor, alpha);
  rig.keyLight.intensity = THREE.MathUtils.lerp(rig.keyLight.intensity, preset.keyIntensity, alpha);
  rig.keyLight.position.lerp(rig.targetKeyPos, alpha);

  rig.rimLight.color.lerp(rig.targetRimColor, alpha);
  rig.rimLight.intensity = THREE.MathUtils.lerp(rig.rimLight.intensity, preset.rimIntensity, alpha);
  rig.rimLight.position.lerp(rig.targetRimPos, alpha);

  rig.interiorLight.color.lerp(rig.targetInteriorColor, alpha);
  rig.interiorLight.intensity = THREE.MathUtils.lerp(
    rig.interiorLight.intensity,
    preset.interiorIntensity,
    alpha
  );

  const targetExposure = preset.exposure * rig.exposureMultiplier;
  renderer.toneMappingExposure = THREE.MathUtils.lerp(
    renderer.toneMappingExposure,
    targetExposure,
    alpha
  );

  if ('environmentIntensity' in scene) {
    scene.environmentIntensity = THREE.MathUtils.lerp(
      scene.environmentIntensity,
      preset.environmentIntensity,
      alpha
    );
  }

  rig.panoTintColor.lerp(rig.targetPanoTint, alpha);
  if (panoMaterial && panoMaterial.map) {
    panoMaterial.color.copy(rig.panoTintColor);
  }
}
