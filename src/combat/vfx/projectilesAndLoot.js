import * as THREE from 'three';
import { RARITY } from '../../core/constants.js';
import { playSfx } from '../../core/audio.js';
import { dungeonGroup, effectsGroup, overworldGroup } from '../../core/scene.js';
import { state } from '../../core/state.js';
import { popWorldText } from '../../ui/notifications.js';
import { TEX } from '../../world/textures.js';
import { getTerrainHeight } from '../../world/topography.js';
import { spawnBurstVfx, spawnParryFlashVfx } from './combatEffects.js';
import { clearWeaponTrailAndDecals, updateGroundDecals } from './ribbonsAndDecals.js';
import {
  addCameraShake,
  addFovPunch,
  burstParticles,
  disposeVfxObject,
  enemyProjectiles,
  lootDrops,
  playerProjectiles,
  SHARED_ORB_GEO,
  SHARED_RING_GEO,
  SHARED_WISP_GEO,
  slashVfx
} from './shared.js';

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

export function spawnEnemyProjectile(x, y, z, vx, vz, dmg, color = 0xff6a33, attacker = null) {
  const grp = new THREE.Group();
  const core = new THREE.Mesh(SHARED_ORB_GEO, new THREE.MeshBasicMaterial({ color: 0xfff5e4 }));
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
  updateGroundDecals(dt);
}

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
  clearWeaponTrailAndDecals();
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
