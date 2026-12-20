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

export function addCameraShake(amount) {
  state.cam.shake = Math.min(1.0, Math.max(state.cam.shake || 0, amount));
}

export function flashScreen(color, alpha = 0.28) {
  const el = document.getElementById('screen-flash');
  el.style.background = color;
  el.style.opacity = String(alpha);
  setTimeout(() => {
    el.style.opacity = '0';
  }, 145);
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

// Multi-layered Demon Slayer / Genshin anime crescent blade arc (outer elemental glow + Sumukhwa ink edge + razor white-gold core)
export function spawnSlashVfx(x, y, z, facing, radius = 2.2, color = 0x7ee0c3, tiltZ = 0, reverse = false) {
  const grp = new THREE.Group();
  const mats = [];

  // Layer 1: Outer elemental Qi sweep
  const outerMat = new THREE.MeshBasicMaterial({
    color,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const outerArc = new THREE.Mesh(buildCrescentRibbonGeo(radius, 0.04, 0.52, Math.PI * 1.18, 0.34, 22), outerMat);
  grp.add(outerArc);
  mats.push({ mat: outerMat, baseAlpha: 0.9 });

  // Layer 2: Calligraphic Sumukhwa dark ink-brush trailing edge
  const inkMat = new THREE.MeshBasicMaterial({
    color: 0x16121b,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.54,
    depthWrite: false
  });
  const inkArc = new THREE.Mesh(buildCrescentRibbonGeo(radius * 0.86, 0.02, 0.24, Math.PI * 1.04, 0.24, 18), inkMat);
  inkArc.position.y = -0.04;
  grp.add(inkArc);
  mats.push({ mat: inkMat, baseAlpha: 0.54 });

  // Layer 3: Incandescent white-gold cutting edge core
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xfff8e7,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.98,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const coreArc = new THREE.Mesh(buildCrescentRibbonGeo(radius * 1.02, 0.015, 0.14, Math.PI * 1.12, 0.36, 20), coreMat);
  coreArc.position.y = 0.03;
  grp.add(coreArc);
  mats.push({ mat: coreMat, baseAlpha: 0.98 });

  grp.position.set(x, y, z);
  grp.rotation.order = 'YXZ';
  grp.rotation.y = facing;
  grp.rotation.z = tiltZ;
  if (reverse) grp.scale.x = -1;

  effectsGroup.add(grp);
  slashVfx.push({
    mesh: grp,
    mats,
    life: 0.26,
    max: 0.26,
    isAnimeSlash: true,
    reverse,
    sweepSpeed: reverse ? -2.2 : 2.2
  });

  // Tangential trailing blade-arc sparks
  const sparkCount = radius > 3.2 ? 6 : 4;
  for (let i = 0; i < sparkCount; i++) {
    const t = -0.45 + (i / sparkCount) * 1.1;
    const ang = facing + (reverse ? -t : t) * Math.PI * 0.52;
    const dist = radius * (0.72 + Math.random() * 0.25);
    const sx = x + Math.sin(ang) * dist;
    const sz = z + Math.cos(ang) * dist;
    const sy = y + Math.sin(t * 2.1) * Math.sin(tiltZ) * radius * 0.35 + (Math.random() - 0.5) * 0.22;
    const smat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xfff7df : color,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const sm = new THREE.Mesh(SHARED_SPARK_GEO, smat);
    sm.scale.set(0.55, 0.55, 1.85);
    sm.position.set(sx, sy, sz);
    sm.rotation.y = ang + (reverse ? -1.1 : 1.1);
    effectsGroup.add(sm);
    const tangent = ang + (reverse ? -Math.PI * 0.45 : Math.PI * 0.45);
    const spd = 2.8 + Math.random() * 2.4;
    burstParticles.push({
      mesh: sm,
      vx: Math.sin(tangent) * spd,
      vy: 0.65 + Math.random() * 1.25,
      vz: Math.cos(tangent) * spd,
      gravity: 3.4,
      maxAlpha: 0.95,
      life: 0.24 + Math.random() * 0.14,
      max: 0.38
    });
  }
}

// Shadowstep & Dash translucent anime silhouette afterimage mirage
export function spawnAfterimageVfx(x, y, z, facing, color = 0x7ee0c3) {
  const grp = new THREE.Group();
  const mats = [];

  const bodyMat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.46,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  mats.push({ mat: bodyMat, baseAlpha: 0.46 });

  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xe6fff7,
    transparent: true,
    opacity: 0.36,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  mats.push({ mat: coreMat, baseAlpha: 0.36 });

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
    const streak = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 1.35), coreMat);
    streak.rotation.x = Math.PI / 2;
    streak.position.set(i * 0.26, 0.85 + Math.abs(i) * 0.22, -0.58);
    grp.add(streak);
  }

  grp.position.set(x, y, z);
  grp.rotation.y = facing;
  effectsGroup.add(grp);
  slashVfx.push({
    mesh: grp,
    mats,
    life: 0.34,
    max: 0.34,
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

  const flareGeo = new THREE.OctahedronGeometry(0.24, 0);
  const flareH = new THREE.Mesh(flareGeo, starMat);
  flareH.scale.set(6.2, 0.35, 0.35);
  const flareV = new THREE.Mesh(flareGeo, starMat);
  flareV.scale.set(0.35, 4.6, 0.35);
  const flareD = new THREE.Mesh(flareGeo, starMat);
  flareD.scale.set(0.35, 0.35, 4.2);
  grp.add(flareH, flareV, flareD);

  const ringMat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  mats.push({ mat: ringMat, baseAlpha: 0.92 });

  const ring = new THREE.Mesh(new THREE.RingGeometry(0.52, 0.78, 24), ringMat);
  grp.add(ring);

  const glowMat = new THREE.SpriteMaterial({
    map: TEX.glow,
    color,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  mats.push({ mat: glowMat, baseAlpha: 0.92 });
  const glow = new THREE.Sprite(glowMat);
  glow.scale.set(2.3, 2.3, 1);
  grp.add(glow);

  grp.position.set(x, y, z);
  effectsGroup.add(grp);
  slashVfx.push({
    mesh: grp,
    mats,
    life: 0.28,
    max: 0.28,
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
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const outerRing = new THREE.Mesh(new THREE.RingGeometry(radius * 0.62, radius, 36), outerMat);
  outerRing.rotation.x = -Math.PI / 2;
  grp.add(outerRing);
  mats.push({ mat: outerMat, baseAlpha: 0.92 });

  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xfff8e2,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const innerRing = new THREE.Mesh(new THREE.RingGeometry(radius * 0.84, radius * 0.95, 36), coreMat);
  innerRing.rotation.x = -Math.PI / 2;
  innerRing.position.y = 0.05;
  grp.add(innerRing);
  mats.push({ mat: coreMat, baseAlpha: 0.88 });

  const wallMat = new THREE.MeshBasicMaterial({
    color,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const qiWall = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.96, radius * 0.88, 0.85, 28, 1, true), wallMat);
  qiWall.position.y = 0.42;
  grp.add(qiWall);
  mats.push({ mat: wallMat, baseAlpha: 0.42 });

  grp.position.set(x, y, z);
  grp.scale.setScalar(0.18);
  effectsGroup.add(grp);
  slashVfx.push({ mesh: grp, mats, life: 0.5, max: 0.5, isShockwave: true });
}

// Piercing anime lance beam + spiraling sonic wind rings for Jangchang War Spear
export function spawnThrustVfx(x, y, z, facing, length = 4.4, color = 0x7ee0c3) {
  const grp = new THREE.Group();
  const mats = [];

  const outerMat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.86,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.46, length, 12, 1, true), outerMat);
  cone.rotation.x = Math.PI / 2;
  cone.position.z = length * 0.5;
  grp.add(cone);
  mats.push({ mat: outerMat, baseAlpha: 0.86 });

  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xfffaf0,
    transparent: true,
    opacity: 0.96,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const coreCone = new THREE.Mesh(new THREE.ConeGeometry(0.16, length * 1.06, 8, 1, true), coreMat);
  coreCone.rotation.x = Math.PI / 2;
  coreCone.position.z = length * 0.53;
  grp.add(coreCone);
  mats.push({ mat: coreMat, baseAlpha: 0.96 });

  // 3 concentric wind-pierce shock rings along the spear thrust
  for (let i = 0; i < 3; i++) {
    const rMat = new THREE.MeshBasicMaterial({
      color: i === 2 ? 0xfff8e2 : color,
      transparent: true,
      opacity: 0.84,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const r = 0.24 + i * 0.14;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.032, 6, 18), rMat);
    ring.position.z = length * (0.22 + i * 0.27);
    grp.add(ring);
    mats.push({ mat: rMat, baseAlpha: 0.84 });
  }

  grp.position.set(x, y, z);
  grp.rotation.y = facing;
  effectsGroup.add(grp);
  slashVfx.push({ mesh: grp, mats, life: 0.25, max: 0.25, isThrust: true });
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
    m.scale.set(0.75, 0.75, 1.45);
    m.position.set(x, y, z);
    const ang = (i / count) * Math.PI * 2 + Math.random() * 0.5;
    const spd = 2.6 + Math.random() * 4.1;
    effectsGroup.add(m);
    burstParticles.push({
      mesh: m,
      vx: Math.cos(ang) * spd,
      vy: 1.7 + Math.random() * 3.3,
      vz: Math.sin(ang) * spd,
      life: 0.4 + Math.random() * 0.22,
      max: 0.56
    });
  }
}

export function spawnPlayerArrow(x, y, z, vx, vz, dmgMult = 1.0, color = 0x7ee0c3, piercing = false) {
  const grp = new THREE.Group();
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.032, 1.24, 6),
    new THREE.MeshBasicMaterial({ color: 0xfff2d2 })
  );
  shaft.rotation.x = Math.PI / 2;

  const tip = new THREE.Mesh(
    new THREE.ConeGeometry(0.085, 0.32, 5),
    new THREE.MeshBasicMaterial({ color: 0xfff9e8 })
  );
  tip.rotation.x = Math.PI / 2;
  tip.position.z = 0.68;

  // 3-vane luminous pheasant feather fletching
  const vaneMat = new THREE.MeshBasicMaterial({
    color,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  for (let i = 0; i < 3; i++) {
    const vane = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.26), vaneMat);
    vane.position.z = -0.46;
    vane.rotation.z = (i * Math.PI * 2) / 3;
    vane.rotation.y = Math.PI / 2;
    grp.add(vane);
  }

  // Slipstream Qi cone + spinning sonic ring
  const trail = new THREE.Mesh(
    new THREE.ConeGeometry(piercing ? 0.16 : 0.11, piercing ? 1.25 : 0.9, 8, 1, true),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.64,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  trail.rotation.x = -Math.PI / 2;
  trail.position.z = -0.42;

  const qiRing = new THREE.Mesh(
    new THREE.TorusGeometry(piercing ? 0.19 : 0.13, 0.02, 6, 14),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  qiRing.position.z = 0.28;

  grp.add(shaft, tip, trail, qiRing);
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
      enemyProjectiles.splice(i, 1);
      continue;
    }

    if (pr.life <= 0) {
      effectsGroup.remove(pr.mesh);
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
      v.mesh.scale.set(1 + prog * 0.25, 1 + prog * 0.25, 0.92 + prog * 0.26);
    } else if (v.mat) {
      v.mat.opacity = frac;
      v.mesh.scale.set(1 + prog * 0.3, 1 + prog * 0.2, 1 + prog * 0.3);
    } else if (v.mesh.material) {
      v.mesh.material.opacity = frac;
      v.mesh.scale.setScalar(1 + prog * 0.42);
    }

    if (v.life <= 0) {
      effectsGroup.remove(v.mesh);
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
    }
    b.mesh.material.opacity = Math.max(0, (b.life / b.max) * (b.maxAlpha ?? 0.95));
    if (b.life <= 0) {
      effectsGroup.remove(b.mesh);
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
  const geo = isRain ? new THREE.RingGeometry(0.14, 0.24, 14) : new THREE.CircleGeometry(0.17, 10);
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
  const wispGeo = new THREE.OctahedronGeometry(0.16, 0);
  for (let i = 0; i < 12; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xf6d58e : 0x7ee0c3,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const m = new THREE.Mesh(wispGeo, mat);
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
  while (slashVfx.length) effectsGroup.remove(slashVfx.pop().mesh);
  while (burstParticles.length) effectsGroup.remove(burstParticles.pop().mesh);
  while (enemyProjectiles.length) effectsGroup.remove(enemyProjectiles.pop().mesh);
  while (playerProjectiles.length) effectsGroup.remove(playerProjectiles.pop().mesh);
  // Remove dungeon-only loot drops when leaving a dungeon
  for (let i = lootDrops.length - 1; i >= 0; i--) {
    if (lootDrops[i].inDungeon) {
      dungeonGroup.remove(lootDrops[i].mesh);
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
    lootDrops.splice(idx, 1);
    return true;
  }
  return false;
}

