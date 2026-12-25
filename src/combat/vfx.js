import * as THREE from 'three';
import { RARITY } from '../core/constants.js';
import { playSfx } from '../core/audio.js';
import { dungeonGroup, effectsGroup, overworldGroup } from '../core/scene.js';
import { state } from '../core/state.js';
import { popWorldText } from '../ui/notifications.js';
import { TEX } from '../world/textures.js';
import { getTerrainHeight } from '../world/topography.js';

export const slashVfx = [];
export const burstParticles = [];
export const enemyProjectiles = [];
export const playerProjectiles = [];
export const lootDrops = [];

const SHARED_SPARK_GEO = new THREE.OctahedronGeometry(0.105, 0);
const SHARED_ORB_GEO = new THREE.IcosahedronGeometry(0.24, 1);
const SHARED_RING_GEO = new THREE.TorusGeometry(0.36, 0.032, 6, 20);
const SHARED_FLARE_GEO = new THREE.OctahedronGeometry(0.24, 0);
const SHARED_PETAL_GEO = new THREE.PlaneGeometry(0.18, 0.11);
const SHARED_FOOT_RING_GEO = new THREE.RingGeometry(0.14, 0.24, 14);
const SHARED_FOOT_DISK_GEO = new THREE.CircleGeometry(0.17, 10);
const SHARED_WISP_GEO = new THREE.OctahedronGeometry(0.16, 0);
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
function disposeVfxObject(obj) {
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

// Helper: build a tapered anime crescent ribbon geometry
function buildCrescentRibbonGeo(radius, innerRatioMin, innerRatioMax, arcSpan, arcHeight, segs = 22) {
  const positions = [];
  const startA = -arcSpan * 0.5;
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const a0 = startA + t0 * arcSpan;
    const a1 = startA + t1 * arcSpan;
    // Taper cleanly to razor tips at both start and leading edge, fullest around 68% sweep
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
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geo;
}

// Multi-layered Demon Slayer / Genshin anime crescent blade arc (outer elemental sweep + ink brush edge + incandescent core + gleam + drifting petals/sparks)
export function spawnSlashVfx(x, y, z, facing, radius = 2.2, color = 0x7ee0c3, tiltZ = 0, reverse = false, opts = null) {
  const grp = new THREE.Group();
  const mats = [];
  const arcSpan = opts?.arcSpan ?? Math.PI * 1.26;
  const accentColor = opts?.accentColor ?? 0xfff8e7;
  const life = opts?.life ?? 0.30;

  // Layer 1: Wide Outer Elemental Qi Sweep
  const outerMat = new THREE.MeshBasicMaterial({
    color,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.94,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const outerArc = new THREE.Mesh(buildCrescentRibbonGeo(radius * 1.06, 0.05, 0.58, arcSpan, 0.38, 24), outerMat);
  grp.add(outerArc);
  mats.push({ mat: outerMat, baseAlpha: 0.94 });

  // Layer 2: Calligraphic Sumukhwa Dark Ink-Brush Contrasting Edge
  const inkMat = new THREE.MeshBasicMaterial({
    color: 0x130e18,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.62,
    depthWrite: false
  });
  const inkArc = new THREE.Mesh(buildCrescentRibbonGeo(radius * 0.88, 0.025, 0.28, arcSpan * 0.92, 0.25, 18), inkMat);
  inkArc.position.y = -0.04;
  grp.add(inkArc);
  mats.push({ mat: inkMat, baseAlpha: 0.62 });

  // Layer 3: Incandescent White-Gold Razor Cutting Core
  const coreMat = new THREE.MeshBasicMaterial({
    color: accentColor,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 1.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const coreArc = new THREE.Mesh(buildCrescentRibbonGeo(radius * 1.09, 0.018, 0.17, arcSpan * 0.96, 0.40, 22), coreMat);
  coreArc.position.y = 0.04;
  grp.add(coreArc);
  mats.push({ mat: coreMat, baseAlpha: 1.0 });

  // Layer 4: Secondary Inner Rim Ribbon for high-speed motion blur feel
  const echoMat = new THREE.MeshBasicMaterial({
    color,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const echoArc = new THREE.Mesh(buildCrescentRibbonGeo(radius * 0.72, 0.02, 0.22, arcSpan * 0.85, 0.18, 16), echoMat);
  echoArc.position.y = 0.09;
  grp.add(echoArc);
  mats.push({ mat: echoMat, baseAlpha: 0.55 });

  // Layer 5: Luminous Blade-Tip Gleam Halo at leading apex
  const tipMat = new THREE.SpriteMaterial({
    map: TEX.glow,
    color: accentColor,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const tipGlow = new THREE.Sprite(tipMat);
  tipGlow.position.set(Math.sin(arcSpan * 0.32) * radius * 0.98, 0.22, Math.cos(arcSpan * 0.32) * radius * 0.98);
  const gSc = Math.min(3.2, radius * 0.72);
  tipGlow.scale.set(gSc, gSc, 1);
  grp.add(tipGlow);
  mats.push({ mat: tipMat, baseAlpha: 0.88 });

  grp.position.set(x, y, z);
  grp.rotation.order = 'YXZ';
  grp.rotation.y = facing;
  grp.rotation.z = tiltZ;
  if (reverse) grp.scale.x = -1;

  effectsGroup.add(grp);
  slashVfx.push({
    mesh: grp,
    mats,
    life,
    max: life,
    isAnimeSlash: true,
    reverse,
    sweepSpeed: (reverse ? -2.85 : 2.85) * (opts?.speedMult ?? 1)
  });

  // Tangential trailing blade-arc sparks + drifting elemental ink/blossom/ember flakes!
  const sparkCount = opts?.sparks ?? (radius > 3.2 ? 10 : 7);
  for (let i = 0; i < sparkCount; i++) {
    const t = -0.5 + (i / sparkCount) * 1.15;
    const ang = facing + (reverse ? -t : t) * (arcSpan * 0.48);
    const dist = radius * (0.68 + Math.random() * 0.36);
    const sx = x + Math.sin(ang) * dist;
    const sz = z + Math.cos(ang) * dist;
    const sy = y + Math.sin(t * 2.1) * Math.sin(tiltZ) * radius * 0.35 + (Math.random() - 0.5) * 0.28;
    const isFlake = i % 3 === 2;
    const smat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? accentColor : color,
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const sm = new THREE.Mesh(isFlake ? SHARED_PETAL_GEO : SHARED_SPARK_GEO, smat);
    if (isFlake) sm.scale.setScalar(0.85 + Math.random() * 0.65);
    else sm.scale.set(0.62, 0.62, 2.2);
    sm.position.set(sx, sy, sz);
    sm.rotation.set(Math.random() * 1.2, ang + (reverse ? -1.1 : 1.1), Math.random() * 1.2);
    effectsGroup.add(sm);
    const tangent = ang + (reverse ? -Math.PI * 0.45 : Math.PI * 0.45);
    const spd = (isFlake ? 2.1 : 3.4) + Math.random() * 2.8;
    burstParticles.push({
      mesh: sm,
      vx: Math.sin(tangent) * spd,
      vy: (isFlake ? 1.15 : 0.75) + Math.random() * 1.5,
      vz: Math.cos(tangent) * spd,
      gravity: isFlake ? 1.4 : 3.8,
      maxAlpha: 0.96,
      life: 0.28 + Math.random() * 0.18,
      max: 0.46
    });
  }
}

// High-impact Anime X-Slash Hit Flash + Concentric Impact Ring right at struck enemy!
export function spawnImpactCrossVfx(x, y, z, color = 0xf6d58e, scale = 1.0) {
  const grp = new THREE.Group();
  const mats = [];

  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xfffdf2,
    transparent: true,
    opacity: 0.98,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  mats.push({ mat: coreMat, baseAlpha: 0.98 });

  const accentMat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  mats.push({ mat: accentMat, baseAlpha: 0.92 });

  // Diagonal X-slash anime glint blades
  const slashA = new THREE.Mesh(SHARED_FLARE_GEO, coreMat);
  slashA.scale.set(4.8 * scale, 0.28 * scale, 0.28 * scale);
  slashA.rotation.z = 0.68;
  const slashB = new THREE.Mesh(SHARED_FLARE_GEO, accentMat);
  slashB.scale.set(3.8 * scale, 0.34 * scale, 0.34 * scale);
  slashB.rotation.z = -0.82;
  grp.add(slashA, slashB);

  const ring = new THREE.Mesh(new THREE.RingGeometry(0.28 * scale, 0.46 * scale, 18), accentMat);
  ring.rotation.x = (Math.random() - 0.5) * 0.7;
  ring.rotation.y = Math.random() * Math.PI;
  grp.add(ring);

  const glowMat = new THREE.SpriteMaterial({
    map: TEX.glow,
    color,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  mats.push({ mat: glowMat, baseAlpha: 0.85 });
  const glow = new THREE.Sprite(glowMat);
  glow.scale.set(1.85 * scale, 1.85 * scale, 1);
  grp.add(glow);

  grp.position.set(x, y, z);
  grp.rotation.y = Math.random() * Math.PI * 2;
  effectsGroup.add(grp);
  slashVfx.push({
    mesh: grp,
    mats,
    life: 0.22,
    max: 0.22,
    isParryStar: true
  });
}

// Swirling Multi-Tier Joseon Dragon Tempest / Elemental Cyclone Vortex (Skills & Hwando Ultimate!)
export function spawnCycloneVfx(x, y, z, radius = 3.8, height = 4.2, color = 0x7ee0c3, accentColor = 0xf6d58e) {
  const grp = new THREE.Group();
  const mats = [];

  for (let tier = 0; tier < 3; tier++) {
    const tFrac = tier / 2;
    const r = radius * (0.45 + tFrac * 0.52);
    const col = tier === 1 ? accentColor : color;
    const ribMat = new THREE.MeshBasicMaterial({
      color: col,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88 - tier * 0.12,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const ribbon = new THREE.Mesh(buildCrescentRibbonGeo(r, 0.08, 0.34, Math.PI * 1.72, 0.55, 22), ribMat);
    ribbon.position.y = 0.45 + tFrac * (height * 0.62);
    ribbon.rotation.y = tier * 2.1;
    ribbon.rotation.z = (tier % 2 ? 1 : -1) * 0.18;
    grp.add(ribbon);
    mats.push({ mat: ribMat, baseAlpha: 0.88 - tier * 0.12 });
  }

  // Central rising wind funnel cone
  const coneMat = new THREE.MeshBasicMaterial({
    color,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.85, radius * 0.28, height, 20, 1, true), coneMat);
  cone.position.y = height * 0.5;
  grp.add(cone);
  mats.push({ mat: coneMat, baseAlpha: 0.34 });

  // Ground vortex sigil ring
  const gMat = new THREE.MeshBasicMaterial({
    color: accentColor,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const gRing = new THREE.Mesh(new THREE.RingGeometry(radius * 0.65, radius * 0.96, 28), gMat);
  gRing.rotation.x = -Math.PI / 2;
  gRing.position.y = 0.08;
  grp.add(gRing);
  mats.push({ mat: gMat, baseAlpha: 0.78 });

  grp.position.set(x, y, z);
  grp.scale.setScalar(0.35);
  effectsGroup.add(grp);
  slashVfx.push({
    mesh: grp,
    mats,
    life: 0.56,
    max: 0.56,
    isCyclone: true
  });
}

// Sacred 8-Petal Blooming Joseon Lotus Sanctuary Dome + Orbiting Talismans (Skill 3: Lotus Ward!)
export function spawnLotusDomeVfx(x, y, z, radius = 4.5, color = 0xf472b6) {
  const grp = new THREE.Group();
  const mats = [];

  // Translucent blooming lotus hemisphere dome
  const domeMat = new THREE.MeshBasicMaterial({
    color,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.30,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(radius, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), domeMat);
  grp.add(dome);
  mats.push({ mat: domeMat, baseAlpha: 0.30 });

  // 8 giant sculpted glowing lotus petals opening radially around the hero!
  const petalMat = new THREE.MeshBasicMaterial({
    color: 0xfbcfe8,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  mats.push({ mat: petalMat, baseAlpha: 0.82 });

  const pShape = new THREE.Shape();
  pShape.moveTo(0, 0);
  pShape.quadraticCurveTo(0.45, 0.55, 0, 1.45);
  pShape.quadraticCurveTo(-0.45, 0.55, 0, 0);
  const pGeo = new THREE.ShapeGeometry(pShape, 6);
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const pet = new THREE.Mesh(pGeo, petalMat);
    pet.rotation.order = 'YXZ';
    pet.rotation.y = ang;
    pet.rotation.x = 0.72;
    pet.scale.setScalar(radius * 0.36);
    pet.position.set(Math.sin(ang) * radius * 0.38, 0.18, Math.cos(ang) * radius * 0.38);
    grp.add(pet);
  }

  // Golden ground purification seal
  const sealMat = new THREE.MeshBasicMaterial({
    color: 0xf6d58e,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.84,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const sealRing = new THREE.Mesh(new THREE.RingGeometry(radius * 0.78, radius * 0.96, 8), sealMat);
  sealRing.rotation.x = -Math.PI / 2;
  sealRing.position.y = 0.08;
  grp.add(sealRing);
  mats.push({ mat: sealMat, baseAlpha: 0.84 });

  grp.position.set(x, y, z);
  grp.scale.setScalar(0.24);
  effectsGroup.add(grp);
  slashVfx.push({
    mesh: grp,
    mats,
    life: 0.68,
    max: 0.68,
    isLotusDome: true
  });
}

// Explosive Elemental Ground-Fissure Pillar Wave (Heavy Finishers, Tiger Fang, Spear Ultimates!)
export function spawnGroundSlamVfx(x, y, z, facing, length = 4.6, color = 0xff9b42) {
  const grp = new THREE.Group();
  const mats = [];

  const shardMat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xfff8e2,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  mats.push({ mat: shardMat, baseAlpha: 0.9 }, { mat: coreMat, baseAlpha: 0.95 });

  // Staggered rising Qi-flame/earth spikes ripping forward along the strike line
  const steps = 4;
  for (let i = 0; i < steps; i++) {
    const dist = 1.0 + (i / (steps - 1)) * (length - 0.8);
    const h = 1.15 + i * 0.38;
    const r = 0.28 + i * 0.08;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), shardMat);
    spike.position.set((i % 2 ? 1 : -1) * 0.14, h * 0.45, dist);
    spike.rotation.x = 0.16;
    const inner = new THREE.Mesh(new THREE.ConeGeometry(r * 0.45, h * 0.82, 5), coreMat);
    inner.position.copy(spike.position);
    inner.rotation.x = 0.16;
    grp.add(spike, inner);
  }

  // Scorched glowing fissure line along ground
  const crack = new THREE.Mesh(new THREE.PlaneGeometry(0.55, length), coreMat);
  crack.rotation.x = -Math.PI / 2;
  crack.position.set(0, 0.07, length * 0.55);
  grp.add(crack);

  grp.position.set(x, y, z);
  grp.rotation.y = facing;
  grp.scale.set(0.85, 0.2, 0.75);
  effectsGroup.add(grp);
  slashVfx.push({
    mesh: grp,
    mats,
    life: 0.42,
    max: 0.42,
    isGroundSlam: true
  });
}

// Crisp Golden-Jade Bowstring Release Halo & Directional Wind Burst (Gakgung Horn Bow!)
export function spawnBowReleaseVfx(x, y, z, facing, color = 0x7ee0c3, heavy = false) {
  const grp = new THREE.Group();
  const mats = [];

  const ringMat = new THREE.MeshBasicMaterial({
    color,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.94,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  mats.push({ mat: ringMat, baseAlpha: 0.94 });
  const rMain = heavy ? 0.68 : 0.44;
  const ring = new THREE.Mesh(new THREE.RingGeometry(rMain * 0.65, rMain, 20), ringMat);
  grp.add(ring);

  const starMat = new THREE.MeshBasicMaterial({
    color: 0xfff8e2,
    transparent: true,
    opacity: 0.98,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  mats.push({ mat: starMat, baseAlpha: 0.98 });
  const sH = new THREE.Mesh(SHARED_FLARE_GEO, starMat);
  sH.scale.set(heavy ? 3.8 : 2.4, 0.2, 0.2);
  const sV = new THREE.Mesh(SHARED_FLARE_GEO, starMat);
  sV.scale.set(0.2, heavy ? 3.4 : 2.1, 0.2);
  grp.add(sH, sV);

  if (heavy) {
    const outerRing = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.15, 24), ringMat);
    outerRing.position.z = 0.22;
    grp.add(outerRing);
  }

  grp.position.set(x, y, z);
  grp.rotation.y = facing;
  effectsGroup.add(grp);
  slashVfx.push({
    mesh: grp,
    mats,
    life: heavy ? 0.28 : 0.20,
    max: heavy ? 0.28 : 0.20,
    isThrust: true
  });
}

// Shadowstep & Dash translucent anime silhouette afterimage mirage
export function spawnAfterimageVfx(x, y, z, facing, color = 0x7ee0c3) {
  const grp = new THREE.Group();
  const mats = [];

  const bodyMat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.52,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  mats.push({ mat: bodyMat, baseAlpha: 0.52 });

  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xe6fff7,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  mats.push({ mat: coreMat, baseAlpha: 0.42 });

  // Flowing Dopo robe silhouette
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.38, 1.08, 10, 1, true), bodyMat);
  skirt.position.y = 0.62;
  grp.add(skirt);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.19, 0.58, 10), bodyMat);
  torso.position.y = 1.24;
  grp.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), coreMat);
  head.position.y = 1.66;
  grp.add(head);

  // Flowing anime wind-ribbon streaks behind the silhouette
  for (let i = -1; i <= 1; i++) {
    const streak = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 1.5), coreMat);
    streak.rotation.x = Math.PI / 2;
    streak.position.set(i * 0.26, 0.85 + Math.abs(i) * 0.22, -0.62);
    grp.add(streak);
  }

  grp.position.set(x, y, z);
  grp.rotation.y = facing;
  effectsGroup.add(grp);
  slashVfx.push({
    mesh: grp,
    mats,
    life: 0.36,
    max: 0.36,
    isAfterimage: true,
    driftX: -Math.sin(facing) * 1.1,
    driftZ: -Math.cos(facing) * 1.1
  });
}

// Crisp anime 4-point golden clash starburst for Chyeonaegi Parry & Projectile Reflect
export function spawnParryFlashVfx(x, y, z, color = 0xf6d58e) {
  const grp = new THREE.Group();
  const mats = [];

  const starMat = new THREE.MeshBasicMaterial({
    color: 0xfffbeb,
    transparent: true,
    opacity: 0.98,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  mats.push({ mat: starMat, baseAlpha: 0.98 });

  const flareH = new THREE.Mesh(SHARED_FLARE_GEO, starMat);
  flareH.scale.set(6.8, 0.36, 0.36);
  const flareV = new THREE.Mesh(SHARED_FLARE_GEO, starMat);
  flareV.scale.set(0.36, 5.2, 0.36);
  const flareD = new THREE.Mesh(SHARED_FLARE_GEO, starMat);
  flareD.scale.set(0.36, 0.36, 4.6);
  grp.add(flareH, flareV, flareD);

  const ringMat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.94,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  mats.push({ mat: ringMat, baseAlpha: 0.94 });

  const ring = new THREE.Mesh(new THREE.RingGeometry(0.54, 0.84, 24), ringMat);
  grp.add(ring);

  const glowMat = new THREE.SpriteMaterial({
    map: TEX.glow,
    color,
    transparent: true,
    opacity: 0.94,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  mats.push({ mat: glowMat, baseAlpha: 0.94 });
  const glow = new THREE.Sprite(glowMat);
  glow.scale.set(2.6, 2.6, 1);
  grp.add(glow);

  grp.position.set(x, y, z);
  effectsGroup.add(grp);
  slashVfx.push({
    mesh: grp,
    mats,
    life: 0.30,
    max: 0.30,
    isParryStar: true
  });
}

// Expanding dual-ring 360° shockwave + rising Qi rim for Ohaeng Ultimates & Companion Assists
export function spawnShockwaveVfx(x, y, z, radius = 5.5, color = 0xf6d58e) {
  const grp = new THREE.Group();
  const mats = [];

  const outerMat = new THREE.MeshBasicMaterial({
    color,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.94,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const outerRing = new THREE.Mesh(new THREE.RingGeometry(radius * 0.60, radius, 36), outerMat);
  outerRing.rotation.x = -Math.PI / 2;
  grp.add(outerRing);
  mats.push({ mat: outerMat, baseAlpha: 0.94 });

  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xfff8e2,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.90,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const innerRing = new THREE.Mesh(new THREE.RingGeometry(radius * 0.84, radius * 0.96, 36), coreMat);
  innerRing.rotation.x = -Math.PI / 2;
  innerRing.position.y = 0.05;
  grp.add(innerRing);
  mats.push({ mat: coreMat, baseAlpha: 0.90 });

  const wallMat = new THREE.MeshBasicMaterial({
    color,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.46,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const qiWall = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.96, radius * 0.88, 1.05, 28, 1, true), wallMat);
  qiWall.position.y = 0.52;
  grp.add(qiWall);
  mats.push({ mat: wallMat, baseAlpha: 0.46 });

  grp.position.set(x, y, z);
  grp.scale.setScalar(0.18);
  effectsGroup.add(grp);
  slashVfx.push({ mesh: grp, mats, life: 0.52, max: 0.52, isShockwave: true });
}

// Piercing Dragon-Lance beam + corkscrew spiraling Qi helix + sonic shock rings for Jangchang War Spear!
export function spawnThrustVfx(x, y, z, facing, length = 4.4, color = 0x7ee0c3, heavy = false) {
  const grp = new THREE.Group();
  const mats = [];

  const outerMat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.90,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(heavy ? 0.64 : 0.48, length, 12, 1, true), outerMat);
  cone.rotation.x = Math.PI / 2;
  cone.position.z = length * 0.5;
  grp.add(cone);
  mats.push({ mat: outerMat, baseAlpha: 0.90 });

  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xfffaf0,
    transparent: true,
    opacity: 0.98,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const coreCone = new THREE.Mesh(new THREE.ConeGeometry(heavy ? 0.24 : 0.17, length * 1.12, 8, 1, true), coreMat);
  coreCone.rotation.x = Math.PI / 2;
  coreCone.position.z = length * 0.56;
  grp.add(coreCone);
  mats.push({ mat: coreMat, baseAlpha: 0.98 });

  // Helical corkscrew Qi ribbon coiling around the spear shaft!
  const helixPts = [];
  const turns = heavy ? 2.6 : 1.9;
  for (let s = 0; s <= 18; s++) {
    const t = s / 18;
    const ang = t * Math.PI * 2 * turns;
    const rad = (0.14 + (1 - t) * (heavy ? 0.42 : 0.28)) * Math.sin(Math.min(1, t * 2.5) * Math.PI * 0.5);
    helixPts.push(new THREE.Vector3(Math.cos(ang) * rad, Math.sin(ang) * rad, t * length * 0.96));
  }
  const helixCurve = new THREE.CatmullRomCurve3(helixPts);
  const helixMesh = new THREE.Mesh(new THREE.TubeGeometry(helixCurve, 20, heavy ? 0.052 : 0.036, 5, false), coreMat);
  grp.add(helixMesh);

  // 3 concentric wind-pierce shock rings along the spear thrust
  for (let i = 0; i < 3; i++) {
    const rMat = new THREE.MeshBasicMaterial({
      color: i === 2 ? 0xfff8e2 : color,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const r = (heavy ? 0.34 : 0.26) + i * 0.16;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.036, 6, 18), rMat);
    ring.position.z = length * (0.20 + i * 0.28);
    grp.add(ring);
    mats.push({ mat: rMat, baseAlpha: 0.88 });
  }

  grp.position.set(x, y, z);
  grp.rotation.y = facing;
  effectsGroup.add(grp);
  slashVfx.push({ mesh: grp, mats, life: heavy ? 0.34 : 0.27, max: heavy ? 0.34 : 0.27, isThrust: true, spinZ: heavy ? 12 : 8 });

  // Forward-streaming lance sparks
  const fx = Math.sin(facing);
  const fz = Math.cos(facing);
  const cnt = heavy ? 8 : 5;
  for (let i = 0; i < cnt; i++) {
    const smat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xfff8e2 : color,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const sm = new THREE.Mesh(SHARED_SPARK_GEO, smat);
    sm.scale.set(0.45, 0.45, 2.4);
    const d0 = 0.6 + (i / cnt) * length * 0.72;
    sm.position.set(x + fx * d0 + (Math.random() - 0.5) * 0.35, y + (Math.random() - 0.5) * 0.35, z + fz * d0 + (Math.random() - 0.5) * 0.35);
    sm.rotation.y = facing;
    effectsGroup.add(sm);
    const spd = 6.0 + Math.random() * 4.5;
    burstParticles.push({
      mesh: sm,
      vx: fx * spd + (Math.random() - 0.5) * 1.8,
      vy: (Math.random() - 0.3) * 1.4,
      vz: fz * spd + (Math.random() - 0.5) * 1.8,
      gravity: 1.5,
      maxAlpha: 0.95,
      life: 0.24 + Math.random() * 0.14,
      max: 0.38
    });
  }
}

export function spawnBurstVfx(x, y, z, color = 0xf6d58e, count = 10) {
  for (let i = 0; i < count; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: i % 3 === 0 ? 0xfff6dc : color,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const m = new THREE.Mesh(SHARED_SPARK_GEO, mat);
    m.scale.set(0.75, 0.75, 1.55);
    m.position.set(x, y, z);
    const ang = (i / count) * Math.PI * 2 + Math.random() * 0.5;
    const spd = 2.6 + Math.random() * 4.4;
    effectsGroup.add(m);
    burstParticles.push({
      mesh: m,
      vx: Math.cos(ang) * spd,
      vy: 1.7 + Math.random() * 3.5,
      vz: Math.sin(ang) * spd,
      life: 0.4 + Math.random() * 0.22,
      max: 0.56
    });
  }
}

export function spawnPlayerArrow(x, y, z, vx, vz, dmgMult = 1.0, color = 0x7ee0c3, piercing = false) {
  const grp = new THREE.Group();
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.034, 1.32, 6),
    new THREE.MeshBasicMaterial({ color: 0xfff2d2 })
  );
  shaft.rotation.x = Math.PI / 2;

  const tip = new THREE.Mesh(
    new THREE.ConeGeometry(piercing ? 0.11 : 0.088, 0.36, 5),
    new THREE.MeshBasicMaterial({ color: 0xfff9e8 })
  );
  tip.rotation.x = Math.PI / 2;
  tip.position.z = 0.72;

  // 3-vane luminous pheasant feather fletching
  const vaneMat = new THREE.MeshBasicMaterial({
    color,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.94,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  for (let i = 0; i < 3; i++) {
    const vane = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.30), vaneMat);
    vane.position.z = -0.48;
    vane.rotation.z = (i * Math.PI * 2) / 3;
    vane.rotation.y = Math.PI / 2;
    grp.add(vane);
  }

  // Elongated Luminous Comet Slipstream Cone + Crossed Contrail Ribbon + Spinning Sonic Ring
  const trailMat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: piercing ? 0.78 : 0.64,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const trail = new THREE.Mesh(new THREE.ConeGeometry(piercing ? 0.19 : 0.12, piercing ? 2.1 : 1.45, 8, 1, true), trailMat);
  trail.rotation.x = -Math.PI / 2;
  trail.position.z = piercing ? -0.78 : -0.58;

  const ribbonH = new THREE.Mesh(new THREE.PlaneGeometry(piercing ? 0.24 : 0.15, piercing ? 2.4 : 1.55), trailMat);
  ribbonH.rotation.x = Math.PI / 2;
  ribbonH.position.z = piercing ? -0.95 : -0.62;
  const ribbonV = ribbonH.clone();
  ribbonV.rotation.y = Math.PI / 2;

  const qiRing = new THREE.Mesh(
    new THREE.TorusGeometry(piercing ? 0.22 : 0.15, 0.024, 6, 14),
    new THREE.MeshBasicMaterial({
      color: piercing ? 0xfff6d6 : color,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  qiRing.position.z = 0.28;

  const headGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: TEX.glow,
      color,
      transparent: true,
      opacity: piercing ? 0.85 : 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  headGlow.position.z = 0.52;
  const hs = piercing ? 0.95 : 0.62;
  headGlow.scale.set(hs, hs, 1);

  grp.add(shaft, tip, trail, ribbonH, ribbonV, qiRing, headGlow);
  grp.position.set(x, y, z);
  grp.rotation.y = Math.atan2(vx, vz);
  effectsGroup.add(grp);
  playerProjectiles.push({
    x,
    y,
    z,
    vx,
    vz,
    dmgMult,
    color,
    piercing,
    hitIds: new Set(),
    mesh: grp,
    qiRing,
    life: 0.95
  });
}

export function updatePlayerArrows(dt, enemies, onArrowHit) {
  for (let i = playerProjectiles.length - 1; i >= 0; i--) {
    const pr = playerProjectiles[i];
    pr.life -= dt;
    pr.x += pr.vx * dt;
    pr.z += pr.vz * dt;
    pr.mesh.position.set(pr.x, pr.y, pr.z);
    if (pr.qiRing) pr.qiRing.rotation.z += dt * 14;

    let consumed = false;
    for (const e of enemies) {
      if (e.dead || e.invuln > 0 || pr.hitIds.has(e.id)) continue;
      const d = Math.hypot(e.x - pr.x, e.z - pr.z);
      if (d < (e.isBoss ? 1.65 : 1.05)) {
        pr.hitIds.add(e.id);
        onArrowHit(e, pr);
        if (!pr.piercing) {
          consumed = true;
          break;
        }
      }
    }

    if (consumed || pr.life <= 0) {
      effectsGroup.remove(pr.mesh);
      disposeVfxObject(pr.mesh);
      playerProjectiles.splice(i, 1);
    }
  }
}

// Sculpted swirling Spirit Orb with twin orthogonal energy rings & additive GPU halo
export function spawnEnemyProjectile(x, y, z, vx, vz, dmg, color = 0xff6a33, attacker = null) {
  const grp = new THREE.Group();
  const core = new THREE.Mesh(
    SHARED_ORB_GEO,
    new THREE.MeshBasicMaterial({ color: 0xfff5e4 })
  );
  core.scale.setScalar(0.62);

  const shell = new THREE.Mesh(
    SHARED_ORB_GEO,
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  shell.scale.setScalar(1.12);

  const ringMat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const ring1 = new THREE.Mesh(SHARED_RING_GEO, ringMat);
  const ring2 = new THREE.Mesh(SHARED_RING_GEO, ringMat);
  ring2.rotation.x = Math.PI / 2;

  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: TEX.glow,
      color,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  halo.scale.set(1.25, 1.25, 1);

  grp.add(core, shell, ring1, ring2, halo);
  grp.position.set(x, y, z);
  effectsGroup.add(grp);
  enemyProjectiles.push({ x, y, z, vx, vz, dmg, color, attacker, mesh: grp, ring1, ring2, life: 3.2 });
}

export function updateEnemyProjectiles(dt, onDamagePlayer) {
  const p = state.player;
  for (let i = enemyProjectiles.length - 1; i >= 0; i--) {
    const pr = enemyProjectiles[i];
    pr.life -= dt;
    pr.x += pr.vx * dt;
    pr.z += pr.vz * dt;
    pr.mesh.position.set(pr.x, pr.y, pr.z);
    if (pr.ring1) {
      pr.ring1.rotation.y += dt * 9;
      pr.ring1.rotation.x += dt * 6;
    }
    if (pr.ring2) {
      pr.ring2.rotation.z -= dt * 8;
      pr.ring2.rotation.y += dt * 5;
    }

    const d = Math.hypot(p.x - pr.x, p.z - pr.z);
    if (d < 1.05) {
      if (p.parryTimer > 0) {
        playSfx('parry');
        addCameraShake(0.24);
        addFovPunch(2.2);
        p.hitstop = Math.max(p.hitstop || 0, 0.045);
        p.parryTimer = 0;
        p.parryCd = 0.25;
        p.stRegenDelay = 0;
        p.qi = Math.min(p.maxQi, p.qi + 18);
        p.st = Math.min(p.maxSt, p.st + 18);
        p.counterBuff = 3.5;
        spawnParryFlashVfx(pr.x, pr.y, pr.z, 0xfbbf24);
        spawnBurstVfx(pr.x, pr.y, pr.z, 0xf6d58e, 12);
        popWorldText(p.x, p.y + 2.3, p.z, 'REFLECT!', '#fbbf24', 19);
        // Launch reflected golden Qi bolt straight back at the caster!
        let rvx = -pr.vx * 2.1;
        let rvz = -pr.vz * 2.1;
        if (pr.attacker && !pr.attacker.dead) {
          const adx = pr.attacker.x - p.x;
          const adz = pr.attacker.z - p.z;
          const ad = Math.max(0.01, Math.hypot(adx, adz));
          rvx = (adx / ad) * 26;
          rvz = (adz / ad) * 26;
        }
        spawnPlayerArrow(p.x, p.y + 1.32, p.z, rvx, rvz, 1.85, 0xfbbf24, true);
      } else {
        onDamagePlayer(pr.dmg, true, pr.attacker);
      }
      effectsGroup.remove(pr.mesh);
      disposeVfxObject(pr.mesh);
      enemyProjectiles.splice(i, 1);
      continue;
    }

    if (pr.life <= 0) {
      effectsGroup.remove(pr.mesh);
      disposeVfxObject(pr.mesh);
      enemyProjectiles.splice(i, 1);
    }
  }
}

export function updateSlashVfx(dt) {
  for (let i = slashVfx.length - 1; i >= 0; i--) {
    const v = slashVfx[i];
    v.life -= dt;
    const frac = Math.max(0, v.life / v.max);
    const prog = 1 - frac;

    if (v.mats) {
      for (const m of v.mats) {
        m.mat.opacity = frac * m.baseAlpha;
      }
    }

    if (v.isShockwave) {
      const s = 0.18 + Math.pow(prog, 0.72) * 1.18;
      v.mesh.scale.set(s, 0.55 + prog * 1.05, s);
    } else if (v.isCyclone) {
      const sx = 0.35 + Math.pow(prog, 0.55) * 0.92;
      const sy = 0.45 + Math.pow(prog, 0.48) * 0.85;
      v.mesh.scale.set(sx, sy, sx);
      v.mesh.rotation.y += dt * (11.5 - prog * 4.5);
    } else if (v.isLotusDome) {
      const bloom = 0.24 + Math.sin(Math.min(1, prog * 1.75) * Math.PI * 0.5) * 0.92;
      v.mesh.scale.set(bloom, bloom * (0.9 + prog * 0.22), bloom);
      v.mesh.rotation.y += dt * 1.85;
    } else if (v.isGroundSlam) {
      const rise = Math.sin(Math.min(1, prog * 2.6) * Math.PI * 0.5);
      v.mesh.scale.set(0.85 + prog * 0.25, 0.2 + rise * 1.02, 0.75 + prog * 0.38);
    } else if (v.isAnimeSlash) {
      const s = 0.9 + Math.pow(prog, 0.55) * 0.36;
      v.mesh.scale.set(v.reverse ? -s : s, 1 + prog * 0.18, s);
      v.mesh.rotation.y += v.sweepSpeed * dt * (0.4 + frac);
    } else if (v.isAfterimage) {
      v.mesh.position.x += v.driftX * dt;
      v.mesh.position.z += v.driftZ * dt;
      v.mesh.scale.set(1 + prog * 0.14, 1 + prog * 0.08, 1 + prog * 0.35);
    } else if (v.isParryStar) {
      const pop = 0.55 + Math.sin(Math.min(1, prog * 2.4) * Math.PI * 0.5) * 0.95;
      v.mesh.scale.setScalar(pop);
      v.mesh.rotation.z += dt * 5.2;
    } else if (v.isThrust) {
      v.mesh.scale.set(1 + prog * 0.28, 1 + prog * 0.28, 0.92 + prog * 0.28);
      if (v.spinZ) v.mesh.rotation.z += dt * v.spinZ;
    } else if (v.mat) {
      v.mat.opacity = frac;
      v.mesh.scale.set(1 + prog * 0.3, 1 + prog * 0.2, 1 + prog * 0.3);
    } else if (v.mesh.material) {
      v.mesh.material.opacity = frac;
      v.mesh.scale.setScalar(1 + prog * 0.42);
    }

    if (v.life <= 0) {
      effectsGroup.remove(v.mesh);
      disposeVfxObject(v.mesh);
      slashVfx.splice(i, 1);
    }
  }

  // Gently spin and hover dropped loot crystals
  const now = performance.now() * 0.0024;
  for (const ld of lootDrops) {
    if (ld.crystal) {
      ld.crystal.rotation.y += dt * 2.4;
      ld.crystal.position.y = 0.48 + Math.sin(now + ld.x) * 0.11;
    }
  }

  for (let i = burstParticles.length - 1; i >= 0; i--) {
    const b = burstParticles[i];
    b.life -= dt;
    b.vy -= (b.gravity ?? 9.5) * dt;
    b.mesh.position.x += b.vx * dt;
    b.mesh.position.y += b.vy * dt;
    b.mesh.position.z += b.vz * dt;
    if (b.isWindWisp) {
      b.phase = (b.phase || 0) + dt * 5.2;
      b.mesh.position.y = getTerrainHeight(b.mesh.position.x, b.mesh.position.z) + 1.15 + Math.sin(b.phase) * 0.45;
      b.mesh.scale.setScalar(0.75 + Math.sin(b.phase) * 0.25);
    } else if (b.isFootstep) {
      const s = 0.55 + (1 - Math.max(0, b.life / b.max)) * (b.expandScale ?? 1.55);
      b.mesh.scale.setScalar(s);
    } else {
      b.mesh.rotation.y += dt * 7;
      if (b.spinX) b.mesh.rotation.x += dt * b.spinX;
    }
    b.mesh.material.opacity = Math.max(0, (b.life / b.max) * (b.maxAlpha ?? 0.95));
    if (b.life <= 0) {
      effectsGroup.remove(b.mesh);
      disposeVfxObject(b.mesh);
      burstParticles.splice(i, 1);
    }
  }
}

// Lightweight footstep dust puff (or double rain-puddle ripple during Mountain Rain!)
export function spawnFootstepVfx(x, y, z, isRain = false) {
  const mat = new THREE.MeshBasicMaterial({
    color: isRain ? 0xc8eef8 : 0xd3c4a7,
    transparent: true,
    opacity: isRain ? 0.58 : 0.34,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const geo = isRain ? SHARED_FOOT_RING_GEO : SHARED_FOOT_DISK_GEO;
  const m = new THREE.Mesh(geo, mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y + 0.06, z);
  effectsGroup.add(m);
  burstParticles.push({
    mesh: m,
    vx: 0,
    vy: isRain ? 0 : 0.26,
    vz: 0,
    gravity: 0,
    isFootstep: true,
    expandScale: isRain ? 2.0 : 1.45,
    maxAlpha: isRain ? 0.58 : 0.34,
    life: 0.42,
    max: 0.42
  });
}

// Translucent expanding concentric water wading ripples & raindrop puddle splash rings
export function spawnWaterRippleVfx(x, y, z, color = 0xa5f3fc, maxScale = 1.9, rings = 2) {
  for (let i = 0; i < rings; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: i === 0 ? 0.68 : 0.44,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const m = new THREE.Mesh(SHARED_FOOT_RING_GEO, mat);
    m.rotation.x = -Math.PI / 2;
    m.scale.setScalar(i === 0 ? 0.72 : 0.36);
    m.position.set(x, y + 0.05 + i * 0.008, z);
    effectsGroup.add(m);
    const dur = 0.52 + i * 0.14;
    burstParticles.push({
      mesh: m,
      vx: 0,
      vy: 0,
      vz: 0,
      gravity: 0,
      isFootstep: true,
      expandScale: maxScale * (i === 0 ? 1.0 : 0.72),
      maxAlpha: i === 0 ? 0.68 : 0.44,
      life: dur,
      max: dur
    });
  }
}

// 3D Guiding Qi Wind — releases a curving stream of golden-jade wisps gliding toward the active story objective
export function spawnGuidingWind(fromX, fromZ, toX, toZ) {
  const dx = toX - fromX;
  const dz = toZ - fromZ;
  const dist = Math.hypot(dx, dz);
  if (dist < 2.5) return;
  const nx = dx / dist;
  const nz = dz / dist;
  const perpX = -nz;
  const perpZ = nx;
  for (let i = 0; i < 12; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xf6d58e : 0x7ee0c3,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const m = new THREE.Mesh(SHARED_WISP_GEO, mat);
    const startOff = 0.8 + i * 0.55;
    const lat = (Math.random() - 0.5) * 1.4;
    const wx = fromX + nx * startOff + perpX * lat;
    const wz = fromZ + nz * startOff + perpZ * lat;
    m.position.set(wx, getTerrainHeight(wx, wz) + 1.15, wz);
    effectsGroup.add(m);
    const spd = 8.5 + i * 0.55;
    burstParticles.push({
      mesh: m,
      vx: nx * spd,
      vy: 0,
      vz: nz * spd,
      gravity: 0,
      isWindWisp: true,
      phase: i * 0.7,
      maxAlpha: 0.92,
      life: Math.min(2.6, Math.max(1.1, dist / spd)),
      max: 2.6
    });
  }
}

export function clearTransientVfx() {
  while (slashVfx.length) {
    const v = slashVfx.pop();
    effectsGroup.remove(v.mesh);
    disposeVfxObject(v.mesh);
  }
  while (burstParticles.length) {
    const b = burstParticles.pop();
    effectsGroup.remove(b.mesh);
    disposeVfxObject(b.mesh);
  }
  while (enemyProjectiles.length) {
    const ep = enemyProjectiles.pop();
    effectsGroup.remove(ep.mesh);
    disposeVfxObject(ep.mesh);
  }
  while (playerProjectiles.length) {
    const pp = playerProjectiles.pop();
    effectsGroup.remove(pp.mesh);
    disposeVfxObject(pp.mesh);
  }
  // Remove dungeon-only loot drops when leaving a dungeon
  for (let i = lootDrops.length - 1; i >= 0; i--) {
    if (lootDrops[i].inDungeon) {
      dungeonGroup.remove(lootDrops[i].mesh);
      disposeVfxObject(lootDrops[i].mesh);
      lootDrops.splice(i, 1);
    }
  }
}

export function spawnLootDrop(x, z, item) {
  const y = getTerrainHeight(x, z);
  const col = new THREE.Color(RARITY[item.rarity].color);
  const grp = new THREE.Group();
  grp.position.set(x, y, z);

  // Outer soft additive relic light pillar
  const outerBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.34, 3.4, 10, 1, true),
    new THREE.MeshBasicMaterial({
      color: col,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  outerBeam.position.y = 1.7;
  grp.add(outerBeam);

  // Bright central core ray
  const coreBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.09, 3.1, 8, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfff8e6,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  coreBeam.position.y = 1.55;
  grp.add(coreBeam);

  // Ground rarity halo ring
  const groundRing = new THREE.Mesh(
    new THREE.RingGeometry(0.28, 0.56, 20),
    new THREE.MeshBasicMaterial({
      color: col,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  groundRing.rotation.x = -Math.PI / 2;
  groundRing.position.y = 0.06;
  grp.add(groundRing);

  // Floating faceted jade/relic loot crystal
  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.22, 0),
    new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 0.62,
      roughness: 0.22,
      metalness: 0.35
    })
  );
  crystal.scale.set(0.75, 1.32, 0.75);
  crystal.position.y = 0.48;
  grp.add(crystal);

  const inDungeon = Boolean(state.activeDungeon);
  (inDungeon ? dungeonGroup : overworldGroup).add(grp);
  lootDrops.push({ x, z, y, item, mesh: grp, crystal, inDungeon });
}

export function removeLootDrop(lootObj) {
  const idx = lootDrops.indexOf(lootObj);
  if (idx >= 0) {
    (lootObj.inDungeon ? dungeonGroup : overworldGroup).remove(lootObj.mesh);
    disposeVfxObject(lootObj.mesh);
    lootDrops.splice(idx, 1);
    return true;
  }
  return false;
}

