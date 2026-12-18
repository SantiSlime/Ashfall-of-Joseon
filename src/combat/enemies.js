import * as THREE from 'three';
import { dungeonGroup, overworldGroup } from '../core/scene.js';
import { state } from '../core/state.js';
import { BOSS_DEFS } from '../bosses/bossDefs.js';
import { triggerBossAoePattern } from '../bosses/bossPhases.js';
import { createEnemyMesh } from '../models/enemyBuilder.js';
import { resolveWorldCollision } from '../world/collision.js';
import { getTerrainHeight } from '../world/topography.js';
import { updateBossHud, updateParryAlert } from '../ui/hud.js';
import { spawnEnemyProjectile, spawnSlashVfx } from './vfx.js';

export const overworldEnemies = [];
export const dungeonEnemies = [];

export function getActiveEnemies() {
  return state.activeDungeon ? dungeonEnemies : overworldEnemies;
}

function createEnemyEntity(def, targetGroup, list, isDungeon) {
  const rig = createEnemyMesh(def);
  const y = isDungeon ? 0 : getTerrainHeight(def.x, def.z);
  rig.root.position.set(def.x, y, def.z);
  targetGroup.add(rig.root);
  const ngMult = 1 + (state.ngPlus || 0) * 0.48;
  const scaledHp = Math.round(def.maxHp * ngMult);
  const scaledAtk = Math.round(def.atk * (1 + (state.ngPlus || 0) * 0.32));
  const scaledLvl = def.lvl + (state.ngPlus || 0) * 4;
  const ent = {
    ...def,
    lvl: scaledLvl,
    maxHp: scaledHp,
    atk: scaledAtk,
    isDungeon,
    rig,
    baseEmissive: def.emissive || 0x000000,
    spawnX: def.x,
    spawnZ: def.z,
    y,
    facing: 0,
    hp: scaledHp,
    posture: 0,
    maxPosture: def.isBoss ? 120 : def.hasShield ? 65 : 50,
    aiState: 'idle',
    stateTimer: 0,
    stunTimer: 0,
    atkCd: 1.2,
    aoeCd: 4.5,
    projCd: 2.8,
    hitFlash: 0,
    phase: 1,
    invuln: 0,
    dead: false,
    respawnTimer: 0,
    animT: Math.random() * 6
  };
  list.push(ent);
  return ent;
}

export function spawnEnemy(def) {
  return createEnemyEntity(def, overworldGroup, overworldEnemies, false);
}

export function spawnDungeonEnemies(mobs, boss) {
  clearDungeonEnemies();
  for (const m of mobs) {
    createEnemyEntity(m, dungeonGroup, dungeonEnemies, true);
  }
  if (boss) {
    createEnemyEntity(boss, dungeonGroup, dungeonEnemies, true);
  }
}

export function clearDungeonEnemies() {
  while (dungeonEnemies.length) {
    const e = dungeonEnemies.pop();
    dungeonGroup.remove(e.rig.root);
  }
}

let prologueDummy = null;

export function syncPrologueDummy() {
  if (!prologueDummy) return;
  const active = state.prologueStep === 1 || state.prologueStep === 2;
  prologueDummy.dead = !active;
  prologueDummy.rig.root.visible = active;
  prologueDummy.stateTimer = 0;
  prologueDummy.respawnTimer = active ? 0 : 99999;
  if (!active && state.player.lockedEnemyId === prologueDummy.id) {
    state.player.lockedEnemyId = null;
  }
  if (active) {
    prologueDummy.hp = prologueDummy.maxHp;
    prologueDummy.posture = 0;
    prologueDummy.aiState = 'idle';
    prologueDummy.atkCd = 1.6;
    prologueDummy.rig.root.rotation.x = 0;
  }
}

export function buildEnemies() {
  // Prologue Wooden Sparring Post (visible ONLY during Prologue Chapters 2 & 3!)
  prologueDummy = spawnEnemy({
    id: 'prologue_dummy',
    name: 'Sparring Post (허수아비)',
    archetype: 'dummy',
    isDummy: true,
    lvl: 1,
    maxHp: 500,
    atk: 2,
    def: 0,
    xp: 0,
    gold: 0,
    color: 0xc9a86a,
    emissive: 0x000000,
    trim: 0xb8322a,
    scale: 1.0,
    tag: 'prologue',
    x: 1.8,
    z: 14.5
  });
  syncPrologueDummy();

  // Bamboo & Pine Woods Enemies (tag: 'woods')
  [
    [-52, -16],
    [-62, -32],
    [-72, -18],
    [-49, -28]
  ].forEach(([x, z], i) => {
    spawnEnemy({
      id: 'husk_w' + i,
      name: i === 1 ? 'Bamboo Shadow Stalker' : 'Ash Husk',
      archetype: i === 1 ? 'stalker' : 'husk',
      lvl: i === 1 ? 3 : 2,
      maxHp: i === 1 ? 110 : 95,
      atk: i === 1 ? 15 : 12,
      def: 2,
      xp: i === 1 ? 42 : 34,
      gold: i === 1 ? 24 : 18,
      color: i === 1 ? 0x26242a : 0x4b5563,
      emissive: 0x33140c,
      trim: i === 1 ? 0xc83b32 : 0xd9ae59,
      scale: 1.0,
      tag: 'woods',
      x,
      z
    });
  });

  // Korean Folklore: Dokkaebi Lantern Tricksters in Bamboo Woods
  [
    [-58, -8],
    [-76, -26]
  ].forEach(([x, z], i) => {
    spawnEnemy({
      id: 'dokkaebi_' + i,
      name: 'Dokkaebi Lantern Trickster',
      archetype: 'dokkaebi',
      lvl: 3,
      maxHp: 130,
      atk: 17,
      def: 3,
      xp: 54,
      gold: 36,
      color: 0x1e2c45,
      emissive: 0x0c344a,
      trim: 0x38bdf8,
      scale: 1.04,
      tag: 'dokkaebi',
      x,
      z
    });
  });

  // Korean Folklore: Ash-Blighted Mountain Tigers prowling outer hills
  [
    [-22, -46],
    [46, -10]
  ].forEach(([x, z], i) => {
    spawnEnemy({
      id: 'tiger_' + i,
      name: 'Ash-Blighted Mountain Tiger',
      archetype: 'tiger',
      lvl: 4,
      maxHp: 165,
      atk: 21,
      def: 4,
      xp: 66,
      gold: 38,
      color: 0xb46224,
      emissive: 0x4a1608,
      trim: 0xff6a33,
      scale: 1.12,
      tag: 'tiger',
      x,
      z
    });
  });

  // Shielded Royal Halberdiers guarding Gyeongbok approach (reward Jangchang posture break or Shadowstep flanking!)
  [
    [-7.5, -62],
    [7.5, -62]
  ].forEach(([x, z], i) => {
    spawnEnemy({
      id: 'halb_' + i,
      name: 'Shielded Royal Halberdier',
      archetype: 'halberdier',
      hasShield: true,
      lvl: 6,
      maxHp: 240,
      atk: 26,
      def: 8,
      xp: 92,
      gold: 54,
      color: 0x5c1a1c,
      emissive: 0x3a0c10,
      trim: 0xf6d58e,
      scale: 1.14,
      tag: 'halberdier',
      x,
      z
    });
  });

  // Sunken Kiln Cultists (tag: 'kiln')
  [
    [56, -18],
    [66, -34],
    [78, -24]
  ].forEach(([x, z], i) => {
    spawnEnemy({
      id: 'cult_k' + i,
      name: 'Cinder Cultist',
      archetype: 'cultist',
      lvl: 4,
      maxHp: 175,
      atk: 20,
      def: 5,
      xp: 58,
      gold: 32,
      color: 0x7c2d12,
      emissive: 0x551808,
      trim: 0xfb923c,
      scale: 1.08,
      tag: 'kiln',
      x,
      z
    });
  });

  // Multi-Phase Story Bosses
  for (const bossDef of BOSS_DEFS) {
    spawnEnemy(bossDef);
  }
}

export function syncDefeatedBosses() {
  for (const e of overworldEnemies) {
    if (
      (e.id === 'boss_guard' && state.storyStep >= 6) ||
      (e.id === 'boss_kiln' && state.storyStep >= 9) ||
      (e.id === 'boss_censer' && state.storyStep >= 12)
    ) {
      e.dead = true;
      e.rig.root.visible = false;
    } else if (e.isBoss && state.storyStep === 0) {
      // Restore bosses cleanly on New Game+ cycle reset
      const ngMult = 1 + (state.ngPlus || 0) * 0.48;
      e.dead = false;
      e.maxHp = Math.round(e.maxHp * (state.ngPlus > 0 ? 1.15 : 1));
      e.hp = e.maxHp;
      e.phase = 1;
      e.x = e.spawnX;
      e.z = e.spawnZ;
      e.rig.root.rotation.x = 0;
      e.rig.root.visible = true;
      e.aiState = 'idle';
      void ngMult;
    }
  }
}

export function updateEnemies(dt, onDamagePlayer) {
  const p = state.player;
  const activeList = getActiveEnemies();
  let activeBoss = null;
  let anyParryAlert = false;

  for (const e of activeList) {
    if (e.dead) {
      if (e.stateTimer > 0) {
        e.stateTimer -= dt;
        e.rig.root.rotation.x = THREE.MathUtils.lerp(e.rig.root.rotation.x, -Math.PI / 2, 0.16);
      } else {
        e.rig.root.visible = false;
        if (!e.isDungeon && !e.isDummy) {
          e.respawnTimer -= dt;
          if (e.respawnTimer <= 0) {
            e.dead = false;
            e.hp = e.maxHp;
            e.x = e.spawnX;
            e.z = e.spawnZ;
            e.rig.root.rotation.x = 0;
            e.rig.root.visible = true;
            e.aiState = 'idle';
          }
        }
      }
      continue;
    }

    // Hit-flash emissive recovery
    if (e.hitFlash > 0) {
      e.hitFlash -= dt;
      e.rig.bodyMat.emissive.setHex(e.hitFlash > 0 ? 0xfff0d4 : e.baseEmissive);
      e.rig.bodyMat.emissiveIntensity = e.hitFlash > 0 ? 1.1 : 0.35;
    }

    if (e.invuln > 0) e.invuln -= dt;
    if (e.stunTimer > 0) {
      e.stunTimer -= dt;
      e.rig.torso.rotation.x = 0.25;
      e.rig.root.position.set(e.x, getTerrainHeight(e.x, e.z), e.z);
      continue;
    }
    e.atkCd = Math.max(0, e.atkCd - dt);
    e.aoeCd = Math.max(0, e.aoeCd - dt);
    e.projCd = Math.max(0, e.projCd - dt);
    e.animT += dt;

    if (e.rig.auraRing.visible) e.rig.auraRing.rotation.z += dt * (e.phase === 3 ? 4.5 : 2.5);
    if (e.rig.orbiters) e.rig.orbiters.rotation.y += dt * (e.phase === 3 ? 4.2 : 2.2);

    const dx = p.x - e.x;
    const dz = p.z - e.z;
    const dist = Math.hypot(dx, dz);
    const aggroR = e.isBoss ? 22 : e.isDungeon ? 16 : 14;
    if (e.isBoss && dist < 24) activeBoss = e;

    e.rig.teleRing.visible = false;

    // Stationary non-lethal Prologue Sparring Post (허수아비)
    if (e.isDummy) {
      if (e.hp < e.maxHp * 0.55) e.hp = e.maxHp; // Auto-refills so training never ends early
      e.facing = Math.atan2(dx, dz);
      if (e.aiState === 'hit_recoil') {
        e.stateTimer -= dt;
        e.rig.torso.rotation.x = -0.32;
        if (e.stateTimer <= 0) {
          e.rig.torso.rotation.x = 0;
          e.aiState = 'idle';
        }
      } else if (e.aiState === 'staggered') {
        e.stateTimer -= dt;
        e.rig.torso.rotation.x = 0.35;
        if (e.stateTimer <= 0) {
          e.rig.torso.rotation.x = 0;
          e.aiState = 'idle';
        }
      } else if (state.prologueStep === 2 && dist < 8.5) {
        // Chapter 3: gentle telegraphed practice swings so the player can safely practice Parry & Dodge!
        if (e.aiState === 'windup') {
          e.stateTimer -= dt;
          e.rig.teleRing.visible = true;
          e.rig.rightArm.rotation.x = -1.65;
          if (dist < 6.0) anyParryAlert = true;
          if (e.stateTimer <= 0) {
            e.aiState = 'strike';
            e.stateTimer = 0.28;
            spawnSlashVfx(e.x, e.y + 1.2, e.z, e.facing, 2.3, 0xf6d58e);
            if (dist <= 3.1) {
              const safeDmg = p.hp > p.maxHp * 0.78 ? 2 : 0;
              if (safeDmg > 0 || p.parryTimer > 0 || p.dodgeTimer > 0) {
                onDamagePlayer(Math.max(1, safeDmg), true, e);
              }
            }
          }
        } else if (e.aiState === 'strike') {
          e.stateTimer -= dt;
          e.rig.rightArm.rotation.x = 0.9;
          if (e.stateTimer <= 0) {
            e.aiState = 'idle';
            e.atkCd = 2.6;
          }
        } else if (e.atkCd <= 0 && dist < 5.8) {
          e.aiState = 'windup';
          e.stateTimer = 0.95; // Generous golden telegraph window for learning Chyeonaegi Parry!
        } else {
          e.rig.rightArm.rotation.x = Math.sin(e.animT * 2.5) * 0.14;
        }
      } else {
        e.rig.rightArm.rotation.x = Math.sin(e.animT * 2) * 0.08;
      }
      e.y = getTerrainHeight(e.x, e.z);
      e.rig.root.position.set(e.x, e.y, e.z);
      e.rig.root.rotation.y = e.facing;
      continue;
    }

    if (e.aiState === 'phase_roar') {
      e.stateTimer -= dt;
      e.rig.leftArm.rotation.x = -2.2;
      e.rig.rightArm.rotation.x = -2.2;
      if (e.stateTimer <= 0) e.aiState = 'chase';
    } else if (e.aiState === 'staggered') {
      e.stateTimer -= dt;
      e.rig.torso.position.y = 0.55 * (e.scale || 1);
      e.rig.torso.rotation.x = 0.42;
      if (e.stateTimer <= 0) {
        e.rig.torso.position.y = (e.archetype === 'tiger' ? 0.78 : 0.85) * (e.scale || 1);
        e.rig.torso.rotation.x = 0;
        e.aiState = 'chase';
      }
    } else if (e.aiState === 'hit_recoil') {
      e.stateTimer -= dt;
      e.rig.torso.rotation.x = -0.35;
      if (e.stateTimer <= 0) {
        e.rig.torso.rotation.x = 0;
        e.aiState = 'chase';
      }
    } else if (e.aiState === 'windup') {
      e.stateTimer -= dt;
      e.facing = Math.atan2(dx, dz);
      e.rig.teleRing.visible = true;
      e.rig.rightArm.rotation.x = -2.1;
      if (dist < 4.6) anyParryAlert = true;
      if (e.stateTimer <= 0) {
        e.aiState = 'strike';
        e.stateTimer = 0.28;
        const lunge = e.archetype === 'tiger' ? 2.1 : e.archetype === 'stalker' || e.archetype === 'assassin' ? 1.55 : 0.9;
        e.x += Math.sin(e.facing) * lunge;
        e.z += Math.cos(e.facing) * lunge;
        resolveWorldCollision(e, 0.75);
        spawnSlashVfx(e.x, e.y + 1.2, e.z, e.facing, e.isBoss ? 3.4 : 2.3, 0xf27268);
        if (Math.hypot(p.x - e.x, p.z - e.z) <= (e.isBoss ? 3.6 : 2.6)) {
          onDamagePlayer(e.atk * (e.phase > 1 ? 1.2 : 1.0), true, e);
        }
      }
    } else if (e.aiState === 'strike') {
      e.stateTimer -= dt;
      e.rig.rightArm.rotation.x = 1.1;
      if (e.stateTimer <= 0) {
        e.aiState = 'chase';
        e.atkCd = e.phase > 1 ? 1.1 : 1.7;
      }
    } else if (dist < aggroR) {
      e.aiState = 'chase';
      e.facing = Math.atan2(dx, dz);
      const isAgile = e.archetype === 'stalker' || e.archetype === 'assassin' || e.archetype === 'tiger';
      const spd = (e.isBoss ? 3.8 : e.archetype === 'tiger' ? 4.8 : isAgile ? 4.3 : 3.2) * (e.phase === 3 ? 1.28 : e.phase === 2 ? 1.16 : 1.0);
      const stopR = e.isBoss ? 2.7 : 2.0;

      // Ranged ember/cinnabar/Dokkaebibul orb cast for Cultists, Apothecary & Dokkaebi
      const isCaster = e.archetype === 'cultist' || e.archetype === 'apothecary' || e.archetype === 'dokkaebi';
      if (isCaster && e.projCd <= 0 && dist > 4.5 && dist < 15) {
        e.projCd = e.isBoss ? 3.4 : 4.2;
        const pSpd = 9.5;
        spawnEnemyProjectile(
          e.x,
          e.y + 1.35,
          e.z,
          (dx / dist) * pSpd,
          (dz / dist) * pSpd,
          e.atk * 0.9,
          e.archetype === 'dokkaebi' ? 0x38bdf8 : e.archetype === 'apothecary' ? 0x6ee7b7 : 0xff6a33,
          e
        );
      }

      if (e.isBoss && e.aoeCd <= 0 && dist < 16) {
        triggerBossAoePattern(e, p);
      } else if (dist > stopR) {
        e.x += (dx / dist) * spd * dt;
        e.z += (dz / dist) * spd * dt;
        resolveWorldCollision(e, 0.75);
        const sw = Math.sin(e.animT * (isAgile ? 9.5 : 7.5)) * 0.6;
        e.rig.leftLeg.rotation.x = sw;
        e.rig.rightLeg.rotation.x = -sw;
        e.rig.leftArm.rotation.x = -sw * 0.7;
        e.rig.rightArm.rotation.x = sw * 0.7;
      } else if (e.atkCd <= 0) {
        e.aiState = 'windup';
        e.stateTimer = e.isBoss ? 0.64 : isAgile ? 0.48 : 0.58;
      }
    } else {
      e.aiState = 'idle';
      e.rig.leftLeg.rotation.x = 0;
      e.rig.rightLeg.rotation.x = 0;
      e.rig.rightArm.rotation.x = Math.sin(e.animT * 2) * 0.1;
    }

    e.y = getTerrainHeight(e.x, e.z);
    e.rig.root.position.set(e.x, e.y, e.z);
    e.rig.root.rotation.y = e.facing;
  }

  updateParryAlert(anyParryAlert);
  updateBossHud(activeBoss);
}
