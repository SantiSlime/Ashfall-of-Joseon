import * as THREE from 'three';
import { RARITY } from '../core/constants.js';
import { playSfx } from '../core/audio.js';
import { dungeonGroup, effectsGroup, overworldGroup } from '../core/scene.js';
import { state } from '../core/state.js';
import { popWorldText } from '../ui/notifications.js';
import { getTerrainHeight } from '../world/topography.js';

export const slashVfx = [];
export const burstParticles = [];
export const enemyProjectiles = [];
export const playerProjectiles = [];
export const lootDrops = [];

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

// Sculpted curved 3D ribbon blade trail (replaces flat ring for sharper Joseon swordsmanship feel)
export function spawnSlashVfx(x, y, z, facing, radius = 2.2, color = 0x7ee0c3) {
  const segs = 16;
  const positions = [];
  const startA = -Math.PI * 0.56;
  const span = Math.PI * 1.12;
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const a0 = startA + t0 * span;
    const a1 = startA + t1 * span;
    const inner0 = radius * (0.42 + (1 - t0) * 0.34);
    const inner1 = radius * (0.42 + (1 - t1) * 0.34);
    const y0 = Math.sin(t0 * Math.PI) * 0.36;
    const y1 = Math.sin(t1 * Math.PI) * 0.36;

    const p0i = [Math.sin(a0) * inner0, y0 * 0.6, Math.cos(a0) * inner0];
    const p0o = [Math.sin(a0) * radius, y0, Math.cos(a0) * radius];
    const p1i = [Math.sin(a1) * inner1, y1 * 0.6, Math.cos(a1) * inner1];
    const p1o = [Math.sin(a1) * radius, y1, Math.cos(a1) * radius];

    positions.push(...p0i, ...p0o, ...p1o, ...p0i, ...p1o, ...p1i);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const mat = new THREE.MeshBasicMaterial({
    color,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.y = facing;
  effectsGroup.add(m);
  slashVfx.push({ mesh: m, mat, life: 0.24, max: 0.24 });
}

// Expanding 360° shockwave ring for Ohaeng Ultimates & Companion Assists
export function spawnShockwaveVfx(x, y, z, radius = 5.5, color = 0xf6d58e) {
  const mat = new THREE.MeshBasicMaterial({
    color,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const m = new THREE.Mesh(new THREE.RingGeometry(radius * 0.62, radius, 32), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  m.scale.setScalar(0.2);
  effectsGroup.add(m);
  slashVfx.push({ mesh: m, mat, life: 0.48, max: 0.48, isShockwave: true });
}

// Elongated spear thrust shockwave for Jangchang War Spear
export function spawnThrustVfx(x, y, z, facing, length = 4.4, color = 0x7ee0c3) {
  const grp = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.92, side: THREE.DoubleSide });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.42, length, 8, 1, true), mat);
  cone.rotation.x = Math.PI / 2;
  cone.position.z = length * 0.5;
  grp.add(cone);
  grp.position.set(x, y, z);
  grp.rotation.y = facing;
  effectsGroup.add(grp);
  slashVfx.push({ mesh: grp, mat, life: 0.22, max: 0.22, isThrust: true });
}

export function spawnBurstVfx(x, y, z, color = 0xf6d58e, count = 10) {
  const geo = new THREE.OctahedronGeometry(0.11);
  for (let i = 0; i < count; i++) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    const ang = (i / count) * Math.PI * 2 + Math.random() * 0.5;
    const spd = 2.5 + Math.random() * 3.8;
    effectsGroup.add(m);
    burstParticles.push({
      mesh: m,
      vx: Math.cos(ang) * spd,
      vy: 1.6 + Math.random() * 3.2,
      vz: Math.sin(ang) * spd,
      life: 0.42 + Math.random() * 0.22,
      max: 0.55
    });
  }
}

export function spawnPlayerArrow(x, y, z, vx, vz, dmgMult = 1.0, color = 0x7ee0c3, piercing = false) {
  const grp = new THREE.Group();
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.032, 1.18, 6),
    new THREE.MeshBasicMaterial({ color: 0xf6e6c2 })
  );
  shaft.rotation.x = Math.PI / 2;
  const tip = new THREE.Mesh(
    new THREE.ConeGeometry(0.08, 0.28, 5),
    new THREE.MeshBasicMaterial({ color })
  );
  tip.rotation.x = Math.PI / 2;
  tip.position.z = 0.65;
  const trail = new THREE.Mesh(
    new THREE.ConeGeometry(0.11, 0.85, 6),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55 })
  );
  trail.rotation.x = -Math.PI / 2;
  trail.position.z = -0.45;
  grp.add(shaft, tip, trail);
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

export function spawnEnemyProjectile(x, y, z, vx, vz, dmg, color = 0xff6a33, attacker = null) {
  const mesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.28),
    new THREE.MeshBasicMaterial({ color })
  );
  mesh.position.set(x, y, z);
  effectsGroup.add(mesh);
  enemyProjectiles.push({ x, y, z, vx, vz, dmg, color, attacker, mesh, life: 3.2 });
}

export function updateEnemyProjectiles(dt, onDamagePlayer) {
  const p = state.player;
  for (let i = enemyProjectiles.length - 1; i >= 0; i--) {
    const pr = enemyProjectiles[i];
    pr.life -= dt;
    pr.x += pr.vx * dt;
    pr.z += pr.vz * dt;
    pr.mesh.position.set(pr.x, pr.y, pr.z);
    pr.mesh.rotation.y += dt * 8;
    pr.mesh.rotation.x += dt * 6;

    const d = Math.hypot(p.x - pr.x, p.z - pr.z);
    if (d < 1.05) {
      if (p.parryTimer > 0) {
        playSfx('parry');
        p.parryTimer = 0;
        p.parryCd = 0.25;
        p.stRegenDelay = 0;
        p.qi = Math.min(p.maxQi, p.qi + 18);
        p.st = Math.min(p.maxSt, p.st + 18);
        p.counterBuff = 3.5;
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
    if (v.isShockwave) {
      v.mat.opacity = frac;
      v.mesh.scale.setScalar(0.2 + (1 - frac) * 1.15);
    } else if (v.mat) {
      v.mat.opacity = frac;
      v.mesh.scale.set(1 + (1 - frac) * 0.3, 1 + (1 - frac) * 0.2, 1 + (1 - frac) * 0.3);
    } else {
      v.mesh.material.opacity = frac;
      v.mesh.scale.setScalar(1 + (1 - frac) * 0.42);
    }
    if (v.life <= 0) {
      effectsGroup.remove(v.mesh);
      slashVfx.splice(i, 1);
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
      const s = 0.5 + (1 - Math.max(0, b.life / b.max)) * 1.45;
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

// Lightweight footstep dust puff (or watery rain-puddle ring during Mountain Rain!)
export function spawnFootstepVfx(x, y, z, isRain = false) {
  const mat = new THREE.MeshBasicMaterial({
    color: isRain ? 0xbfe8f2 : 0xc7b89c,
    transparent: true,
    opacity: isRain ? 0.55 : 0.36,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const geo = isRain ? new THREE.RingGeometry(0.14, 0.24, 12) : new THREE.CircleGeometry(0.18, 8);
  const m = new THREE.Mesh(geo, mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y + 0.06, z);
  effectsGroup.add(m);
  burstParticles.push({
    mesh: m,
    vx: 0,
    vy: isRain ? 0 : 0.22,
    vz: 0,
    gravity: 0,
    isFootstep: true,
    maxAlpha: isRain ? 0.55 : 0.36,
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
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.28, 3.2, 8),
    new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.58 })
  );
  beam.position.set(x, y + 1.6, z);
  const inDungeon = Boolean(state.activeDungeon);
  (inDungeon ? dungeonGroup : overworldGroup).add(beam);
  lootDrops.push({ x, z, y, item, mesh: beam, inDungeon });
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
