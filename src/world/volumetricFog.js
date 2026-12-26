import * as THREE from 'three';
import { WATER_Y } from '../core/constants.js';
import { dungeonGroup, overworldGroup, skyUniforms } from '../core/scene.js';
import { state } from '../core/state.js';
import { mergeGeometryParts } from './geoMerge.js';
import { TEX } from './textures.js';
import { getGroundHeight, riverCenterX } from './topography.js';

/**
 * Depth-Softened 3D Volumetric Sansuhwa Valley Mist Ribbons & Subterranean Vault Smoke Volumes.
 *
 * Samples the half-res scene depth texture (`tSceneDepth`) for true soft-particle depth fading
 * so drifting ink-wash mist ribbons weave seamlessly around mountain ridges, Hongyegyo Bridge
 * piers, Bamboo Woods trunks, and Dungeon Boss Dais pillars with zero hard clipping seams.
 * Consolidates all overworld ribbons into 1 batched mesh and dungeon smoke into 1 batched mesh!
 */

const dummyDepthTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, THREE.RGBAFormat);
dummyDepthTex.needsUpdate = true;

export const volumetricFogUniforms = {
  uTime: { value: 0 },
  tNoise: { value: TEX.fireNoise },
  tSceneDepth: { value: dummyDepthTex },
  uUseRealDepth: { value: 0.0 },
  uCameraNear: { value: 0.25 },
  uCameraFar: { value: 520.0 },
  uResolution: { value: new THREE.Vector2(1280, 720) },
  uMistColor: { value: new THREE.Color(0xcde2ee) },
  uMistOpacity: { value: 0.26 },
  uSoftRange: { value: 2.8 }
};

export const VOLUMETRIC_MIST_VERT = `
  varying vec2 vUv;
  varying float vViewDepth;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vec4 mvPos = viewMatrix * wp;
    vViewDepth = -mvPos.z;
    gl_Position = projectionMatrix * mvPos;
  }
`;

export const VOLUMETRIC_MIST_FRAG = `
  uniform float uTime;
  uniform sampler2D tNoise;
  uniform sampler2D tSceneDepth;
  uniform float uUseRealDepth;
  uniform float uCameraNear;
  uniform float uCameraFar;
  uniform vec2 uResolution;
  uniform vec3 uMistColor;
  uniform float uMistOpacity;
  uniform float uSoftRange;
  varying vec2 vUv;
  varying float vViewDepth;
  varying vec3 vWorldPos;

  float readLinearDepth(vec2 uv) {
    float raw = texture2D(tSceneDepth, clamp(uv, vec2(0.002), vec2(0.998))).x;
    float zNdc = raw * 2.0 - 1.0;
    return (2.0 * uCameraNear * uCameraFar) / max(uCameraFar + uCameraNear - zNdc * (uCameraFar - uCameraNear), 0.0001);
  }

  void main() {
    // Smooth radial ribbon fade (zero rectangular card borders)
    vec2 c = vUv - 0.5;
    float edgeX = smoothstep(0.50, 0.14, abs(c.x));
    float edgeY = smoothstep(0.50, 0.12, abs(c.y));
    float envMask = edgeX * edgeY;
    if (envMask < 0.01) discard;

    // Dual-layer drifting Sansuhwa ink-wash mist curls
    vec2 uvA = vec2(vUv.x * 1.45 + uTime * 0.032 + vWorldPos.x * 0.012, vUv.y * 1.15 - uTime * 0.018);
    vec2 uvB = vec2(vUv.x * 2.35 - uTime * 0.024, vUv.y * 1.85 + uTime * 0.014 + vWorldPos.z * 0.01);
    float nA = texture2D(tNoise, uvA).r;
    float nB = texture2D(tNoise, uvB).g;
    float wisp = smoothstep(0.24, 0.86, nA * 0.62 + nB * 0.38);

    // Soft-particle depth fade against scene geometry (eliminates hard cliff/floor/pillar clipping!)
    float depthFade = 1.0;
    if (uUseRealDepth > 0.5) {
      vec2 screenUv = gl_FragCoord.xy / max(uResolution, vec2(1.0));
      float sceneLin = readLinearDepth(screenUv);
      depthFade = smoothstep(0.0, max(uSoftRange, 0.4), sceneLin - vViewDepth);
    }
    // Gentle camera near-plane fade so walking right through mist feels silky and never pops
    float nearFade = smoothstep(1.6, 6.2, vViewDepth);

    float alpha = envMask * wisp * depthFade * nearFade * uMistOpacity;
    if (alpha < 0.008) discard;

    // Subtle sunlit top highlight on mist crests
    vec3 col = uMistColor * (0.90 + vUv.y * 0.18 + nB * 0.08);
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.56));
  }
`;

let overworldMistMesh = null;
let dungeonMistMesh = null;
let dungeonMistMat = null;
let overworldRibbonCount = 0;
let dungeonPoolCount = 0;

export function syncVolumetricFogDepth(depthTex, near, far, active) {
  volumetricFogUniforms.tSceneDepth.value = depthTex || dummyDepthTex;
  volumetricFogUniforms.uUseRealDepth.value = active && depthTex ? 1.0 : 0.0;
  if (near) volumetricFogUniforms.uCameraNear.value = near;
  if (far) volumetricFogUniforms.uCameraFar.value = far;
  if (typeof window !== 'undefined') {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    volumetricFogUniforms.uResolution.value.set(
      Math.max(1, window.innerWidth * dpr),
      Math.max(1, window.innerHeight * dpr)
    );
  }
}

export function buildOverworldVolumetricFog() {
  if (!overworldGroup) return 0;
  if (overworldMistMesh && overworldMistMesh.parent) {
    overworldMistMesh.parent.remove(overworldMistMesh);
    overworldMistMesh.geometry?.dispose();
  }

  const parts = [];
  // 1. Drifting Miryang River valley mist ribbons hovering gracefully above the water & under Hongyegyo Bridge
  const riverZ = [-26, -12, 2, 16, 30, 44];
  for (const rz of riverZ) {
    const rx = riverCenterX(rz);
    parts.push({
      geo: new THREE.PlaneGeometry(16, 4.2),
      pos: [rx, WATER_Y + 1.55, rz],
      rot: [0, (rz * 0.09) % 0.6, 0]
    });
  }
  // 2. Bamboo Woods emerald clearing mist veils
  for (const [bx, bz, yaw] of [
    [-44, 8, 0.35],
    [-52, -6, -0.42],
    [-40, -18, 0.28]
  ]) {
    const by = getGroundHeight(bx, bz);
    parts.push({
      geo: new THREE.PlaneGeometry(20, 5.2),
      pos: [bx, by + 2.3, bz],
      rot: [0, yaw, 0]
    });
  }
  // 3. Elevated Sansuhwa mountain-tier ink-wash cloud ribbons circling the outer valley rim
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + 0.25;
    const rad = 102 + (i % 2) * 20;
    const mx = Math.cos(ang) * rad;
    const mz = Math.sin(ang) * rad;
    parts.push({
      geo: new THREE.PlaneGeometry(54, 14),
      pos: [mx, 9.5 + (i % 3) * 3.5, mz],
      rot: [0, -ang + Math.PI / 2, 0]
    });
  }

  overworldRibbonCount = parts.length;
  const merged = mergeGeometryParts(parts);
  const mat = new THREE.ShaderMaterial({
    uniforms: volumetricFogUniforms,
    vertexShader: VOLUMETRIC_MIST_VERT,
    fragmentShader: VOLUMETRIC_MIST_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide
  });

  overworldMistMesh = new THREE.Mesh(merged, mat);
  overworldMistMesh.name = 'OverworldVolumetricMist';
  overworldMistMesh.renderOrder = 2;
  overworldMistMesh.userData.dynamic = true;
  overworldGroup.add(overworldMistMesh);
  return overworldRibbonCount;
}

export function buildDungeonVolumetricFog(def) {
  clearDungeonVolumetricFog();
  if (!dungeonGroup || !def) return 0;

  const parts = [];
  // 6 knee-high swirling subterranean cold-smoke / ash-haze pools merged into ONE draw call!
  const zRows = [4, -5, -14, -23, -31, -37];
  for (let i = 0; i < zRows.length; i++) {
    const z = zRows[i];
    const g = new THREE.PlaneGeometry(14.5, 9.5);
    g.rotateX(-Math.PI / 2);
    parts.push({
      geo: g,
      pos: [(i % 2 === 0 ? -0.6 : 0.6), 0.34 + (i % 2) * 0.18, z],
      rot: [0, (i * 0.45) % Math.PI, 0]
    });
  }
  dungeonPoolCount = parts.length;

  const smokeHex =
    def.isGauntlet
      ? 0xb8462c
      : def.id === 'd_archive'
        ? 0x7c5ca8
        : def.id === 'd_foundry'
          ? 0xc2612d
          : 0x4f9488;

  dungeonMistMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: volumetricFogUniforms.uTime,
      tNoise: volumetricFogUniforms.tNoise,
      tSceneDepth: volumetricFogUniforms.tSceneDepth,
      uUseRealDepth: volumetricFogUniforms.uUseRealDepth,
      uCameraNear: volumetricFogUniforms.uCameraNear,
      uCameraFar: volumetricFogUniforms.uCameraFar,
      uResolution: volumetricFogUniforms.uResolution,
      uMistColor: { value: new THREE.Color(smokeHex) },
      uMistOpacity: { value: 0.24 },
      uSoftRange: { value: 1.6 }
    },
    vertexShader: VOLUMETRIC_MIST_VERT,
    fragmentShader: VOLUMETRIC_MIST_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide
  });

  dungeonMistMesh = new THREE.Mesh(mergeGeometryParts(parts), dungeonMistMat);
  dungeonMistMesh.name = 'DungeonVolumetricSmoke';
  dungeonMistMesh.renderOrder = 2;
  dungeonMistMesh.userData.dynamic = true;
  dungeonGroup.add(dungeonMistMesh);
  return dungeonPoolCount;
}

export function clearDungeonVolumetricFog() {
  if (dungeonMistMesh) {
    if (dungeonMistMesh.parent) dungeonMistMesh.parent.remove(dungeonMistMesh);
    dungeonMistMesh.geometry?.dispose();
    dungeonMistMesh = null;
  }
  if (dungeonMistMat) {
    dungeonMistMat.dispose();
    dungeonMistMat = null;
  }
  dungeonPoolCount = 0;
}

const _mistTintTmp = new THREE.Color();

export function updateVolumetricFog(dt) {
  volumetricFogUniforms.uTime.value += Math.min(dt || 0.016, 0.05);
  if (state.activeDungeon) return;

  const h = state.timeOfDay;
  const isDawn = h >= 5.2 && h < 8.2;
  const isDusk = h >= 16.5 && h < 19.6;
  const isNight = h >= 19.6 || h < 5.2;
  const isRain = state.weather === 'rain';
  const isAsh = state.weather === 'ashstorm';

  if (isAsh) _mistTintTmp.setHex(0xb87654);
  else if (isDawn) _mistTintTmp.setHex(0xf2c6a6);
  else if (isDusk) _mistTintTmp.setHex(0xd48e78);
  else if (isNight) _mistTintTmp.setHex(0x4b6a94);
  else if (skyUniforms?.uHorizonColor?.value) _mistTintTmp.copy(skyUniforms.uHorizonColor.value).lerp(new THREE.Color(0xeef7fc), 0.35);
  else _mistTintTmp.setHex(0xcde2ee);

  volumetricFogUniforms.uMistColor.value.lerp(_mistTintTmp, Math.min(1, (dt || 0.016) * 2.0));
  const targetOpacity = isRain ? 0.34 : isAsh ? 0.30 : isDawn || isNight ? 0.28 : isDusk ? 0.26 : 0.17;
  volumetricFogUniforms.uMistOpacity.value += (targetOpacity - volumetricFogUniforms.uMistOpacity.value) * Math.min(1, (dt || 0.016) * 1.8);
}

export function getVolumetricFogStats() {
  return {
    overworldRibbons: overworldRibbonCount,
    dungeonPools: dungeonPoolCount,
    depthSoftened: volumetricFogUniforms.uUseRealDepth.value > 0.5,
    opacity: volumetricFogUniforms.uMistOpacity.value
  };
}
