import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

/**
 * 128x128 GPU Ping-Pong 2D Heightfield Fluid Wave Equation Simulator for Miryang River.
 *
 * Uses universally renderable RGBA8 ping-pong WebGLRenderTargets (zero float-FBO portability
 * failures on iOS Safari or SwiftShader) packing:
 *   R = current wave height  (0.5 = calm)
 *   G = previous wave height (0.5 = calm)
 *   B = wave slope dH/dx     (0.5 = flat)
 *   A = wave slope dH/dz     (0.5 = flat)
 *
 * Wading footsteps, koi splashes, floating Yudeung lanterns, Hongyegyo Bridge pier wakes,
 * and combat shockwaves inject impulses that physically propagate, interfere, and refract!
 */

const FLUID_RES = 128;
const FLUID_SPAN = 38.0; // 38m x 38m interactive wave simulation window along Miryang River

let rtA = null;
let rtB = null;
let simMat = null;
let simQuad = null;
let initialized = false;
let useAAsPrev = true;
let simClock = 0;

const pendingImpulses = [];
let totalImpulsesPushed = 0;

// Neutral fallback 1x1 DataTexture (calm water = 0.5 in all channels) for headless / off-river frames
const calmTex = new THREE.DataTexture(new Uint8Array([128, 128, 128, 128]), 1, 1, THREE.RGBAFormat);
calmTex.needsUpdate = true;

export const waterFluidUniforms = {
  tFluidHeight: { value: calmTex },
  uFluidOrigin: { value: new THREE.Vector2(-20.5, 4.0) },
  uFluidSpan: { value: FLUID_SPAN },
  uFluidActive: { value: 0.0 }
};

export const WATER_FLUID_STEP_FRAG = `
  uniform sampler2D tPrev;
  uniform vec2 uTexel;
  uniform vec2 uShiftUv;
  uniform vec4 uImpulses[4];
  uniform float uDamping;
  varying vec2 vUv;

  float readH(vec2 uv) {
    if (uv.x < 0.01 || uv.x > 0.99 || uv.y < 0.01 || uv.y > 0.99) return 0.0;
    return (texture2D(tPrev, uv).r - 0.5) * 2.0;
  }

  void main() {
    vec2 suv = vUv + uShiftUv;
    float inBounds = step(0.01, suv.x) * step(suv.x, 0.99) * step(0.01, suv.y) * step(suv.y, 0.99);

    vec4 prev = texture2D(tPrev, clamp(suv, vec2(0.004), vec2(0.996)));
    float hCur = (prev.r - 0.5) * 2.0 * inBounds;
    float hOld = (prev.g - 0.5) * 2.0 * inBounds;

    // 4-neighbor Laplacian 2D Verlet wave propagation
    float hL = readH(suv - vec2(uTexel.x, 0.0));
    float hR = readH(suv + vec2(uTexel.x, 0.0));
    float hD = readH(suv - vec2(0.0, uTexel.y));
    float hU = readH(suv + vec2(0.0, uTexel.y));

    float hNext = ((hL + hR + hD + hU) * 0.5 - hOld) * uDamping;

    // Inject up to 4 live world impulses (footsteps, koi leaps, combat slams, bridge pier wakes)
    for (int i = 0; i < 4; i++) {
      vec4 imp = uImpulses[i];
      if (imp.z > 0.001 && abs(imp.w) > 0.001) {
        float d = length(vUv - imp.xy);
        float drop = exp(-pow(d / max(imp.z, 0.004), 2.0));
        hNext += drop * imp.w;
      }
    }

    // Soft absorbing sponge border so waves never trap ringing artifacts at window boundary
    float edgeFade = smoothstep(0.0, 0.09, vUv.x) * smoothstep(1.0, 0.91, vUv.x)
                   * smoothstep(0.0, 0.09, vUv.y) * smoothstep(1.0, 0.91, vUv.y);
    hNext = clamp(hNext * edgeFade, -1.0, 1.0);

    // Precompute smooth analytical wave gradient for 1-tap river shader normal perturbation!
    float gx = clamp((hR - hL) * 1.85, -1.0, 1.0);
    float gz = clamp((hU - hD) * 1.85, -1.0, 1.0);

    gl_FragColor = vec4(
      hNext * 0.5 + 0.5,
      hCur * 0.5 + 0.5,
      gx * 0.5 + 0.5,
      gz * 0.5 + 0.5
    );
  }
`;

export function initWaterFluid(renderer) {
  if (initialized || !renderer) return initialized;
  try {
    const opts = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: false,
      stencilBuffer: false
    };
    rtA = new THREE.WebGLRenderTarget(FLUID_RES, FLUID_RES, opts);
    rtB = new THREE.WebGLRenderTarget(FLUID_RES, FLUID_RES, opts);

    simMat = new THREE.ShaderMaterial({
      uniforms: {
        tPrev: { value: calmTex },
        uTexel: { value: new THREE.Vector2(1 / FLUID_RES, 1 / FLUID_RES) },
        uShiftUv: { value: new THREE.Vector2(0, 0) },
        uImpulses: {
          value: [
            new THREE.Vector4(0, 0, 0, 0),
            new THREE.Vector4(0, 0, 0, 0),
            new THREE.Vector4(0, 0, 0, 0),
            new THREE.Vector4(0, 0, 0, 0)
          ]
        },
        uDamping: { value: 0.968 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: WATER_FLUID_STEP_FRAG,
      depthTest: false,
      depthWrite: false
    });
    simQuad = new FullScreenQuad(simMat);

    // Clear both buffers to calm neutral 0.5 grey
    const prevTarget = renderer.getRenderTarget();
    const prevClearCol = new THREE.Color();
    renderer.getClearColor(prevClearCol);
    const prevClearAlpha = renderer.getClearAlpha();
    renderer.setClearColor(new THREE.Color(0.5, 0.5, 0.5), 0.5);
    renderer.setRenderTarget(rtA);
    renderer.clear();
    renderer.setRenderTarget(rtB);
    renderer.clear();
    renderer.setClearColor(prevClearCol, prevClearAlpha);
    renderer.setRenderTarget(prevTarget);

    initialized = true;
  } catch {
    initialized = false;
  }
  return initialized;
}

export function pushFluidImpulse(worldX, worldZ, radius = 1.15, strength = 0.42) {
  totalImpulsesPushed++;
  if (pendingImpulses.length >= 6) pendingImpulses.shift();
  pendingImpulses.push({
    x: worldX,
    z: worldZ,
    radius: Math.max(0.35, Math.min(4.5, radius)),
    strength: Math.max(-0.9, Math.min(0.9, strength))
  });
}

export function stepWaterFluid(renderer, dt, focusX, focusZ, active = true) {
  if (!active || !renderer) {
    waterFluidUniforms.uFluidActive.value = 0.0;
    return false;
  }
  if (!initialized && !initWaterFluid(renderer)) {
    waterFluidUniforms.uFluidActive.value = 0.0;
    return false;
  }

  // Only simulate when player/camera is within 56m of the Miryang River corridor (x ≈ -20.5)
  if (Math.abs(focusX - -20.5) > 56) {
    waterFluidUniforms.uFluidActive.value = 0.0;
    return false;
  }

  simClock += Math.min(dt || 0.016, 0.05);
  // Keep simulation window anchored smoothly along the river channel (snapped in 2m increments to prevent blur)
  const targetOriginX = -20.5;
  const targetOriginZ = Math.round(Math.max(-36, Math.min(48, focusZ)) * 0.5) * 2.0;
  const oldX = waterFluidUniforms.uFluidOrigin.value.x;
  const oldZ = waterFluidUniforms.uFluidOrigin.value.y;
  const shiftX = (targetOriginX - oldX) / FLUID_SPAN;
  const shiftZ = (targetOriginZ - oldZ) / FLUID_SPAN;
  waterFluidUniforms.uFluidOrigin.value.set(targetOriginX, targetOriginZ);

  const half = FLUID_SPAN * 0.5;
  const impArr = simMat.uniforms.uImpulses.value;
  for (let i = 0; i < 4; i++) impArr[i].set(0, 0, 0, 0);

  let slot = 0;
  // Drain queued world impulses (footsteps, koi splashes, sword slams, arrows)
  while (pendingImpulses.length > 0 && slot < 3) {
    const imp = pendingImpulses.shift();
    const u = (imp.x - (targetOriginX - half)) / FLUID_SPAN;
    const v = (imp.z - (targetOriginZ - half)) / FLUID_SPAN;
    if (u > 0.04 && u < 0.96 && v > 0.04 && v < 0.96) {
      impArr[slot++].set(u, v, imp.radius / FLUID_SPAN, imp.strength);
    }
  }
  // Subtle ambient pier-wake pulse at Hongyegyo Bridge & Miryang Dock so river wakes shimmer continuously
  if (slot < 4) {
    const pierIdx = Math.floor(simClock * 3.5) % 3;
    const [wx, wz] = pierIdx === 0 ? [-22.2, -1.6] : pierIdx === 1 ? [-18.6, -1.6] : [-25.0, 6.2];
    const u = (wx - (targetOriginX - half)) / FLUID_SPAN;
    const v = (wz - (targetOriginZ - half)) / FLUID_SPAN;
    if (u > 0.06 && u < 0.94 && v > 0.06 && v < 0.94) {
      impArr[slot++].set(u, v, 0.9 / FLUID_SPAN, 0.14 * Math.sin(simClock * 6.5));
    }
  }

  const prevRT = useAAsPrev ? rtA : rtB;
  const nextRT = useAAsPrev ? rtB : rtA;
  const savedTarget = renderer.getRenderTarget();
  try {
    simMat.uniforms.tPrev.value = prevRT.texture;
    simMat.uniforms.uShiftUv.value.set(shiftX, shiftZ);
    renderer.setRenderTarget(nextRT);
    simQuad.render(renderer);
    waterFluidUniforms.tFluidHeight.value = nextRT.texture;
    waterFluidUniforms.uFluidActive.value = 1.0;
    useAAsPrev = !useAAsPrev;
    return true;
  } catch {
    waterFluidUniforms.uFluidActive.value = 0.0;
    return false;
  } finally {
    renderer.setRenderTarget(savedTarget);
  }
}

export function getWaterFluidStats() {
  return {
    resolution: FLUID_RES,
    spanMeters: FLUID_SPAN,
    initialized,
    active: waterFluidUniforms.uFluidActive.value > 0.5,
    pendingImpulses: pendingImpulses.length,
    totalImpulsesPushed
  };
}
