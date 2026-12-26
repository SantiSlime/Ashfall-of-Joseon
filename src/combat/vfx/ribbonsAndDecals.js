import * as THREE from 'three';
import { effectsGroup } from '../../core/scene.js';
import { TEX } from '../../world/textures.js';
import { getTerrainHeight } from '../../world/topography.js';

// =========================================================================
// 1. LIVE WEAPON-TIP MOTION RIBBON TRAIL (Pre-allocated GPU Triangle Strip)
// =========================================================================
const TRAIL_SAMPLES = 14;
const _tmpBase = new THREE.Vector3();
const _tmpTip = new THREE.Vector3();
const _tmpCol = new THREE.Color();
const _whiteHot = new THREE.Color(0xfff9ea);

let trailMesh = null;
let trailMat = null;
let trailPositions = null;
let trailColors = null;
const trailBaseHist = Array.from({ length: TRAIL_SAMPLES }, () => new THREE.Vector3());
const trailTipHist = Array.from({ length: TRAIL_SAMPLES }, () => new THREE.Vector3());
let trailSampleCount = 0;
let trailOpacity = 0;
let trailSampleTimer = 0;

function ensureWeaponTrail() {
  if (trailMesh) return trailMesh;

  const vertCount = TRAIL_SAMPLES * 2;
  trailPositions = new Float32Array(vertCount * 3);
  trailColors = new Float32Array(vertCount * 3);
  const trailUvs = new Float32Array(vertCount * 2);
  for (let i = 0; i < TRAIL_SAMPLES; i++) {
    const u = 1.0 - i / (TRAIL_SAMPLES - 1);
    trailUvs[i * 4] = u;
    trailUvs[i * 4 + 1] = 0.08;
    trailUvs[i * 4 + 2] = u;
    trailUvs[i * 4 + 3] = 0.96;
  }
  const indices = [];
  for (let i = 0; i < TRAIL_SAMPLES - 1; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, c, b, d, c);
  }

  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(trailPositions, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  const colAttr = new THREE.BufferAttribute(trailColors, 3);
  colAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('color', colAttr);
  geo.setAttribute('uv', new THREE.BufferAttribute(trailUvs, 2));
  geo.setIndex(indices);
  geo.userData._shared = true;

  trailMat = new THREE.MeshBasicMaterial({
    map: TEX.brushSlash,
    vertexColors: true,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  trailMat.userData._shared = true;

  trailMesh = new THREE.Mesh(geo, trailMat);
  trailMesh.frustumCulled = false;
  trailMesh.visible = false;
  trailMesh.userData._shared = true;
  effectsGroup.add(trailMesh);
  return trailMesh;
}

export function updateWeaponTrail(playerRig, dt, active, colorHex = 0x7ee0c3, weaponClass = 'hwando') {
  const mesh = ensureWeaponTrail();
  if (!playerRig || !playerRig.weaponMeshes) {
    mesh.visible = false;
    trailSampleCount = 0;
    trailOpacity = 0;
    return;
  }

  const isSpear = weaponClass === 'jangchang';
  const weaponGrp = isSpear ? playerRig.weaponMeshes.spearGrp : playerRig.weaponMeshes.hwandoGrp;
  if (!weaponGrp) {
    mesh.visible = false;
    return;
  }

  if (active) {
    trailOpacity = Math.min(0.92, trailOpacity + dt * 16.0);
    trailSampleTimer += dt;
    const shouldPush = trailSampleCount === 0 || trailSampleTimer >= 0.011;
    if (shouldPush) {
      trailSampleTimer = 0;
      if (isSpear) {
        _tmpBase.set(0, 0, 1.38);
        _tmpTip.set(0, 0, 2.38);
      } else {
        _tmpBase.set(0, 0, 0.14);
        _tmpTip.set(0, 0, 1.24);
      }
      weaponGrp.localToWorld(_tmpBase);
      weaponGrp.localToWorld(_tmpTip);

      if (trailSampleCount === 0) {
        for (let i = 0; i < TRAIL_SAMPLES; i++) {
          trailBaseHist[i].copy(_tmpBase);
          trailTipHist[i].copy(_tmpTip);
        }
        trailSampleCount = 2;
      } else {
        for (let i = TRAIL_SAMPLES - 1; i > 0; i--) {
          trailBaseHist[i].copy(trailBaseHist[i - 1]);
          trailTipHist[i].copy(trailTipHist[i - 1]);
        }
        trailBaseHist[0].copy(_tmpBase);
        trailTipHist[0].copy(_tmpTip);
        trailSampleCount = Math.min(TRAIL_SAMPLES, trailSampleCount + 1);
      }
    }
  } else {
    trailOpacity = Math.max(0, trailOpacity - dt * 6.8);
    if (trailOpacity <= 0.01) {
      mesh.visible = false;
      trailSampleCount = 0;
      trailMat.opacity = 0;
      return;
    }
  }

  if (trailSampleCount < 2) {
    mesh.visible = false;
    return;
  }

  _tmpCol.setHex(colorHex || 0x7ee0c3);
  for (let i = 0; i < TRAIL_SAMPLES; i++) {
    const idx = Math.min(i, trailSampleCount - 1);
    const t = i / (TRAIL_SAMPLES - 1);
    const fade = Math.pow(Math.max(0, 1 - t), 1.45);
    const tipHot = Math.max(0, 1 - t * 2.2);

    const b = trailBaseHist[idx];
    const tp = trailTipHist[idx];
    const v0 = i * 6;
    trailPositions[v0] = b.x;
    trailPositions[v0 + 1] = b.y;
    trailPositions[v0 + 2] = b.z;
    trailPositions[v0 + 3] = tp.x;
    trailPositions[v0 + 4] = tp.y;
    trailPositions[v0 + 5] = tp.z;

    const baseGain = fade * 0.45;
    trailColors[v0] = _tmpCol.r * baseGain;
    trailColors[v0 + 1] = _tmpCol.g * baseGain;
    trailColors[v0 + 2] = _tmpCol.b * baseGain;

    const tipR = THREE.MathUtils.lerp(_tmpCol.r, _whiteHot.r, tipHot * 0.72) * fade;
    const tipG = THREE.MathUtils.lerp(_tmpCol.g, _whiteHot.g, tipHot * 0.72) * fade;
    const tipB = THREE.MathUtils.lerp(_tmpCol.b, _whiteHot.b, tipHot * 0.72) * fade;
    trailColors[v0 + 3] = tipR;
    trailColors[v0 + 4] = tipG;
    trailColors[v0 + 5] = tipB;
  }

  mesh.geometry.attributes.position.needsUpdate = true;
  mesh.geometry.attributes.color.needsUpdate = true;
  trailMat.opacity = trailOpacity;
  mesh.visible = true;
}

export function getWeaponTrailState() {
  return {
    initialized: Boolean(trailMesh),
    visible: Boolean(trailMesh?.visible),
    sampleCount: trailSampleCount,
    opacity: trailOpacity,
    brushTextured: Boolean(trailMat?.map === TEX.brushSlash)
  };
}

// =========================================================================
// 2. 16-SLOT POOLED PERSISTENT GROUND IMPACT DECAL RING (Frost / Scorch / Crack)
// =========================================================================
const MAX_DECALS = 16;
let sharedDecalGeo = null;
const decalPool = [];
let nextDecalIdx = 0;

function ensureDecalPool() {
  if (decalPool.length > 0) return;
  sharedDecalGeo = new THREE.PlaneGeometry(1, 1);
  sharedDecalGeo.rotateX(-Math.PI / 2);
  sharedDecalGeo.userData._shared = true;

  for (let i = 0; i < MAX_DECALS; i++) {
    const mat = new THREE.MeshBasicMaterial({
      map: TEX.decalCrack,
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    });
    mat.userData._shared = true;
    const mesh = new THREE.Mesh(sharedDecalGeo, mat);
    mesh.visible = false;
    mesh.renderOrder = 2;
    mesh.userData._shared = true;
    effectsGroup.add(mesh);
    decalPool.push({
      mesh,
      mat,
      kind: 'crack',
      life: 0,
      maxLife: 9.5,
      baseAlpha: 0.85,
      radius: 2.4
    });
  }
}

export function spawnGroundDecal(x, z, kind = 'crack', radius = 2.6, colorHex = null) {
  ensureDecalPool();
  const slot = decalPool[nextDecalIdx];
  nextDecalIdx = (nextDecalIdx + 1) % MAX_DECALS;

  const tex = kind === 'frost' ? TEX.decalFrost : kind === 'scorch' ? TEX.decalScorch : TEX.decalCrack;
  slot.kind = kind;
  slot.mat.map = tex;
  slot.mat.blending = kind === 'frost' ? THREE.AdditiveBlending : THREE.NormalBlending;
  if (colorHex != null) {
    slot.mat.color.setHex(colorHex);
  } else if (kind === 'frost') {
    slot.mat.color.setHex(0xb8f4ff);
  } else if (kind === 'scorch') {
    slot.mat.color.setHex(0xffd2b8);
  } else {
    slot.mat.color.setHex(0xf4ebe1);
  }
  slot.mat.needsUpdate = true;

  const y = getTerrainHeight(x, z) + 0.055;
  const clampedR = Math.max(0.8, Math.min(8.0, radius));
  slot.radius = clampedR;
  slot.baseAlpha = kind === 'frost' ? 0.78 : kind === 'scorch' ? 0.84 : 0.76;
  slot.maxLife = kind === 'crack' ? 10.5 : 9.5;
  slot.life = slot.maxLife;

  slot.mesh.position.set(x, y, z);
  slot.mesh.rotation.y = Math.random() * Math.PI * 2;
  slot.mesh.scale.set(clampedR * 2, 1, clampedR * 2);
  slot.mat.opacity = slot.baseAlpha * 0.4;
  slot.mesh.visible = true;
  return slot;
}

// =========================================================================
// 3. 24-SLOT POOLED PERSISTENT FOOTPRINT / ROLL TRAIL RING (Mud / Rain-Wet Stone!)
// =========================================================================
const MAX_FOOTPRINTS = 24;
let sharedFootprintGeo = null;
const footprintPool = [];
let nextFootprintIdx = 0;

function ensureFootprintPool() {
  if (footprintPool.length > 0) return;
  sharedFootprintGeo = new THREE.PlaneGeometry(0.24, 0.42);
  sharedFootprintGeo.rotateX(-Math.PI / 2);
  sharedFootprintGeo.userData._shared = true;

  for (let i = 0; i < MAX_FOOTPRINTS; i++) {
    const mat = new THREE.MeshBasicMaterial({
      map: TEX.glow,
      color: 0x2a231c,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });
    mat.userData._shared = true;
    const mesh = new THREE.Mesh(sharedFootprintGeo, mat);
    mesh.visible = false;
    mesh.renderOrder = 1;
    mesh.userData._shared = true;
    effectsGroup.add(mesh);
    footprintPool.push({ mesh, mat, life: 0, maxLife: 6.5, baseAlpha: 0.34 });
  }
}

export function spawnFootprintDecal(x, z, facing = 0, isLeft = true, isWet = false) {
  ensureFootprintPool();
  const slot = footprintPool[nextFootprintIdx];
  nextFootprintIdx = (nextFootprintIdx + 1) % MAX_FOOTPRINTS;

  const sideOff = isLeft ? -0.15 : 0.15;
  const fx = x + Math.cos(facing) * sideOff;
  const fz = z - Math.sin(facing) * sideOff;
  const fy = getTerrainHeight(fx, fz) + 0.04;

  slot.mat.color.setHex(isWet ? 0x1c2832 : 0x382c21);
  slot.baseAlpha = isWet ? 0.42 : 0.28;
  slot.maxLife = isWet ? 7.2 : 5.6;
  slot.life = slot.maxLife;
  slot.mesh.position.set(fx, fy, fz);
  slot.mesh.rotation.y = facing;
  slot.mat.opacity = slot.baseAlpha;
  slot.mesh.visible = true;
  return slot;
}

export function getActiveFootprints() {
  let active = 0;
  for (let i = 0; i < footprintPool.length; i++) {
    if (footprintPool[i].life > 0 && footprintPool[i].mesh.visible) active++;
  }
  return { active, poolSize: footprintPool.length || MAX_FOOTPRINTS };
}

export function updateGroundDecals(dt) {
  for (let i = 0; i < decalPool.length; i++) {
    const slot = decalPool[i];
    if (slot.life <= 0) continue;
    slot.life -= dt;
    if (slot.life <= 0) {
      slot.life = 0;
      slot.mat.opacity = 0;
      slot.mesh.visible = false;
      continue;
    }
    const age = slot.maxLife - slot.life;
    const popIn = Math.min(1, age / 0.14);
    const fadeOut = slot.life < 2.5 ? slot.life / 2.5 : 1.0;
    slot.mat.opacity = slot.baseAlpha * popIn * fadeOut;
  }

  for (let i = 0; i < footprintPool.length; i++) {
    const fp = footprintPool[i];
    if (fp.life <= 0) continue;
    fp.life -= dt;
    if (fp.life <= 0) {
      fp.life = 0;
      fp.mat.opacity = 0;
      fp.mesh.visible = false;
      continue;
    }
    const fadeOut = fp.life < 2.0 ? fp.life / 2.0 : 1.0;
    fp.mat.opacity = fp.baseAlpha * fadeOut;
  }
}

export function clearWeaponTrailAndDecals() {
  trailSampleCount = 0;
  trailOpacity = 0;
  if (trailMesh) {
    trailMesh.visible = false;
    if (trailMat) trailMat.opacity = 0;
  }
  for (let i = 0; i < decalPool.length; i++) {
    const slot = decalPool[i];
    slot.life = 0;
    slot.mat.opacity = 0;
    slot.mesh.visible = false;
  }
  for (let i = 0; i < footprintPool.length; i++) {
    const fp = footprintPool[i];
    fp.life = 0;
    fp.mat.opacity = 0;
    fp.mesh.visible = false;
  }
}

export function getActiveGroundDecals() {
  let active = 0;
  const kinds = [];
  for (let i = 0; i < decalPool.length; i++) {
    if (decalPool[i].life > 0 && decalPool[i].mesh.visible) {
      active++;
      kinds.push(decalPool[i].kind);
    }
  }
  return { active, poolSize: decalPool.length || MAX_DECALS, kinds };
}
