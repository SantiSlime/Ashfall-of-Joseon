import * as THREE from 'three';
import { spawnTransientLight } from '../../core/localLights.js';
import { effectsGroup } from '../../core/scene.js';
import { TEX } from '../../world/textures.js';
import {
  buildCrescentRibbonGeo,
  burstParticles,
  SHARED_FLARE_GEO,
  SHARED_FOOT_DISK_GEO,
  SHARED_FOOT_RING_GEO,
  SHARED_PETAL_GEO,
  SHARED_SPARK_GEO,
  slashVfx
} from './shared.js';

// Multi-layered Sumukhwa Calligraphy & Demon Slayer anime crescent blade arc
export function spawnSlashVfx(x, y, z, facing, radius = 2.2, color = 0x7ee0c3, tiltZ = 0, reverse = false, opts = null) {
  const grp = new THREE.Group();
  const mats = [];
  const arcSpan = opts?.arcSpan ?? Math.PI * 1.26;
  const accentColor = opts?.accentColor ?? 0xfff8e7;
  const life = opts?.life ?? 0.30;

  const outerMat = new THREE.MeshBasicMaterial({
    map: TEX.brushSlash,
    color,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const outerArc = new THREE.Mesh(buildCrescentRibbonGeo(radius * 1.06, 0.05, 0.58, arcSpan, 0.38, 24), outerMat);
  grp.add(outerArc);
  mats.push({ mat: outerMat, baseAlpha: 0.96 });

  const inkMat = new THREE.MeshBasicMaterial({
    map: TEX.brushSlash,
    color: 0x130e18,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.72,
    depthWrite: false
  });
  const inkArc = new THREE.Mesh(buildCrescentRibbonGeo(radius * 0.88, 0.025, 0.28, arcSpan * 0.92, 0.25, 18), inkMat);
  inkArc.position.y = -0.04;
  grp.add(inkArc);
  mats.push({ mat: inkMat, baseAlpha: 0.72 });

  const coreMat = new THREE.MeshBasicMaterial({
    map: TEX.brushSlash,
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

  const echoMat = new THREE.MeshBasicMaterial({
    map: TEX.brushSlash,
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

  if (radius >= 2.8) {
    spawnTransientLight(x, y + 0.4, z, color, Math.min(12, radius * 2.4), 1.35, 0.28);
  }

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

  const inkSplatterMat = new THREE.SpriteMaterial({
    map: TEX.brushInkSplatter,
    color: 0x161114,
    transparent: true,
    opacity: 0.76,
    depthWrite: false
  });
  mats.push({ mat: inkSplatterMat, baseAlpha: 0.76 });
  const inkSplatter = new THREE.Sprite(inkSplatterMat);
  inkSplatter.scale.set(1.65 * scale, 1.65 * scale, 1);
  grp.add(inkSplatter);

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

  if (scale >= 1.2) {
    spawnTransientLight(x, y, z, color, 8.5 * scale, 1.6, 0.30);
  }

  grp.position.set(x, y, z);
  grp.rotation.y = Math.random() * Math.PI * 2;
  effectsGroup.add(grp);
  slashVfx.push({ mesh: grp, mats, life: 0.22, max: 0.22, isParryStar: true });
}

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
  slashVfx.push({ mesh: grp, mats, life: 0.56, max: 0.56, isCyclone: true });
}

export function spawnLotusDomeVfx(x, y, z, radius = 4.5, color = 0xf472b6) {
  const grp = new THREE.Group();
  const mats = [];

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
  slashVfx.push({ mesh: grp, mats, life: 0.68, max: 0.68, isLotusDome: true });
}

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

  const crack = new THREE.Mesh(new THREE.PlaneGeometry(0.55, length), coreMat);
  crack.rotation.x = -Math.PI / 2;
  crack.position.set(0, 0.07, length * 0.55);
  grp.add(crack);

  grp.position.set(x, y, z);
  grp.rotation.y = facing;
  grp.scale.set(0.85, 0.2, 0.75);
  effectsGroup.add(grp);
  slashVfx.push({ mesh: grp, mats, life: 0.42, max: 0.42, isGroundSlam: true });
}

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
  slashVfx.push({ mesh: grp, mats, life: heavy ? 0.28 : 0.20, max: heavy ? 0.28 : 0.20, isThrust: true });
}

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

  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.38, 1.08, 10, 1, true), bodyMat);
  skirt.position.y = 0.62;
  grp.add(skirt);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.19, 0.58, 10), bodyMat);
  torso.position.y = 1.24;
  grp.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), coreMat);
  head.position.y = 1.66;
  grp.add(head);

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
  slashVfx.push({ mesh: grp, mats, life: 0.30, max: 0.30, isParryStar: true });
}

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
