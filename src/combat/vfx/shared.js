import * as THREE from 'three';
import { state } from '../../core/state.js';

export const slashVfx = [];
export const burstParticles = [];
export const enemyProjectiles = [];
export const playerProjectiles = [];
export const lootDrops = [];

export const SHARED_SPARK_GEO = new THREE.OctahedronGeometry(0.105, 0);
export const SHARED_ORB_GEO = new THREE.IcosahedronGeometry(0.24, 1);
export const SHARED_RING_GEO = new THREE.TorusGeometry(0.36, 0.032, 6, 20);
export const SHARED_FLARE_GEO = new THREE.OctahedronGeometry(0.24, 0);
export const SHARED_PETAL_GEO = new THREE.PlaneGeometry(0.18, 0.11);
export const SHARED_FOOT_RING_GEO = new THREE.RingGeometry(0.14, 0.24, 14);
export const SHARED_FOOT_DISK_GEO = new THREE.CircleGeometry(0.17, 10);
export const SHARED_WISP_GEO = new THREE.OctahedronGeometry(0.16, 0);

for (const g of [
  SHARED_SPARK_GEO,
  SHARED_ORB_GEO,
  SHARED_RING_GEO,
  SHARED_FLARE_GEO,
  SHARED_PETAL_GEO,
  SHARED_FOOT_RING_GEO,
  SHARED_FOOT_DISK_GEO,
  SHARED_WISP_GEO
]) {
  g.userData._shared = true;
}

// Leak-free cleanup for transient VFX groups/meshes (preserves shared geometries & shared TEX.glow!)
export function disposeVfxObject(obj) {
  if (!obj) return;
  const geos = new Set();
  const mats = new Set();
  const collectMat = (m) => {
    if (m && !m.userData?._shared) mats.add(m);
  };
  obj.traverse((child) => {
    if (child.geometry && !child.geometry.userData?._shared) geos.add(child.geometry);
    if (Array.isArray(child.material)) child.material.forEach(collectMat);
    else if (child.material) collectMat(child.material);
  });
  geos.forEach((g) => g.dispose());
  mats.forEach((m) => m.dispose());
}

export function addCameraShake(amount) {
  state.cam.shake = Math.min(1.0, Math.max(state.cam.shake || 0, amount));
}

export function addFovPunch(amount) {
  state.cam.fovPunch = Math.min(8.5, Math.max(state.cam.fovPunch || 0, amount));
}

export function flashScreen(color, alpha = 0.28) {
  if (typeof document === 'undefined') return;
  const el = document.getElementById('screen-flash');
  if (!el) return;
  el.style.background = color;
  el.style.opacity = String(alpha);
  setTimeout(() => {
    el.style.opacity = '0';
  }, 155);
}

// Helper: build a UV-mapped tapered anime crescent ribbon geometry for Sumukhwa brush-stroke slashes
export function buildCrescentRibbonGeo(radius, innerRatioMin, innerRatioMax, arcSpan, arcHeight, segs = 22) {
  const positions = [];
  const uvs = [];
  const startA = -arcSpan * 0.5;
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const a0 = startA + t0 * arcSpan;
    const a1 = startA + t1 * arcSpan;
    const env0 = Math.pow(Math.sin(t0 * Math.PI), 0.72) * (0.55 + 0.45 * t0);
    const env1 = Math.pow(Math.sin(t1 * Math.PI), 0.72) * (0.55 + 0.45 * t1);
    const width0 = innerRatioMin + (innerRatioMax - innerRatioMin) * env0;
    const width1 = innerRatioMin + (innerRatioMax - innerRatioMin) * env1;
    const inner0 = radius * (1.0 - width0);
    const inner1 = radius * (1.0 - width1);
    const y0 = Math.sin(t0 * Math.PI) * arcHeight;
    const y1 = Math.sin(t1 * Math.PI) * arcHeight;

    const p0i = [Math.sin(a0) * inner0, y0 * 0.55, Math.cos(a0) * inner0];
    const p0o = [Math.sin(a0) * radius, y0, Math.cos(a0) * radius];
    const p1i = [Math.sin(a1) * inner1, y1 * 0.55, Math.cos(a1) * inner1];
    const p1o = [Math.sin(a1) * radius, y1, Math.cos(a1) * radius];

    positions.push(...p0i, ...p0o, ...p1o, ...p0i, ...p1o, ...p1i);
    uvs.push(t0, 0, t0, 1, t1, 1, t0, 0, t1, 1, t1, 0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return geo;
}
