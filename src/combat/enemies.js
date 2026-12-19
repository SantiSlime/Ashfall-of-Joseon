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
    maxPosture: def.isBoss ? 155 : def.hasShield ? 85 : 65,
    aiState: 'idle',
    stateTimer: 0,
    stunTimer: 0,
    atkCd: 1.0,
    aoeCd: 3.8,
    projCd: 2.3,
    swingCount: 0,
    unblockable: false,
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
      maxHp: i === 1 ? 195 : 160,
      atk: i === 1 ? 24 : 18,
      def: i === 1 ? 5 : 4,
      xp: i === 1 ? 52 : 42,
      gold: i === 1 ? 28 : 22,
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
      maxHp: 225,
      atk: 26,
      def: 6,
      xp: 66,
      gold: 42,
      color: 0x1e2c45,
      emissive: 0x0c344a,
      trim: 0x38bdf8,
      scale: 1.04,
      tag: 'dokkaebi',
      x,
      z
    });
  });

  // Korean Folklore: Ash-Blighted Mountain Tigers prowling outer hills (fast + unblockable crimson pounce!)
  [
    [-22, -46],
    [46, -10]
  ].forEach(([x, z], i) => {
    spawnEnemy({
      id: 'tiger_' + i,
      name: 'Ash-Blighted Mountain Tiger',
      archetype: 'tiger',
      lvl: 4,
      maxHp: 295,
      atk: 32,
      def: 7,
      xp: 82,
      gold: 48,
      color: 0xb46224,
      emissive: 0x4a1608,
      trim: 0xff6a33,
      scale: 1.14,
      tag: 'tiger',
      x,
      z
    });
  });

  // Shielded Royal Halberdiers guarding Gyeongbok approach (82% frontal Bangpae block — use Jangchang, Parry, or Shadowstep!)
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
      maxHp: 420,
      atk: 39,
      def: 12,
      xp: 118,
      gold: 68,
      color: 0x5c1a1c,
      emissive: 0x3a0c10,
      trim: 0xf6d58e,
      scale: 1.16,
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
      lvl: 5,
      maxHp: 295,
      atk: 30,
      def: 8,
      xp: 76,
      gold: 42,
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
  const poseSmooth = 1 - Math.exp(-13 * dt);
  const turnSmooth = 1 - Math.exp(-9.5 * dt);

  const smoothTurn = (cur, target, alpha) => {
    let diff = target - cur;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return cur + diff * alpha;
  };

  for (const e of activeList) {
    if (e.dead) {
      if (e.stateTimer > 0) {
        e.stateTimer -= dt;
        e.rig.root.rotation.x = THREE.MathUtils.lerp(e.rig.root.rotation.x, -Math.PI / 2, 1 - Math.exp(-9 * dt));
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
      e.rig.bodyMat.emissiveIntensity = e.hitFlash > 0 ? 1.1 : e.archetype === 'tiger' ? 0.16 : 0.34;
    }

    if (e.invuln > 0) e.invuln -= dt;
    if (e.stunTimer > 0) {
      e.stunTimer -= dt;
      e.rig.torso.rotation.x = THREE.MathUtils.lerp(e.rig.torso.rotation.x, 0.28, poseSmooth);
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
    const aggroR = e.isBoss ? 24 : e.isDungeon ? 18 : 16;
    if (e.isBoss && dist < 26) activeBoss = e;

    e.rig.teleRing.visible = false;

    // Stationary non-lethal Prologue Sparring Post (허수아비)
    if (e.isDummy) {
      if (e.hp < e.maxHp * 0.55) e.hp = e.maxHp; // Auto-refills so training never ends early
      e.facing = smoothTurn(e.facing, Math.atan2(dx, dz), turnSmooth);
      let dTorsoX = 0;
      let dArmX = Math.sin(e.animT * 2.1) * 0.08;
      if (e.aiState === 'hit_recoil') {
        e.stateTimer -= dt;
        dTorsoX = -0.34;
        if (e.stateTimer <= 0) e.aiState = 'idle';
      } else if (e.aiState === 'staggered') {
        e.stateTimer -= dt;
        dTorsoX = 0.36;
        if (e.stateTimer <= 0) e.aiState = 'idle';
      } else if (state.prologueStep === 2 && dist < 8.5) {
        // Chapter 3: gentle telegraphed practice swings so the player can safely practice Parry & Dodge!
        if (e.aiState === 'windup') {
          e.stateTimer -= dt;
          e.rig.teleRing.visible = true;
          e.rig.teleRing.material.color.setHex(0xfbbf24);
          dArmX = -1.70;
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
          dArmX = 0.92;
          if (e.stateTimer <= 0) {
            e.aiState = 'idle';
            e.atkCd = 2.6;
          }
        } else if (e.atkCd <= 0 && dist < 5.8) {
          e.aiState = 'windup';
          e.stateTimer = 0.95; // Generous golden telegraph window for learning Chyeonaegi Parry!
        } else {
          dArmX = Math.sin(e.animT * 2.5) * 0.14;
        }
      }
      e.rig.torso.rotation.x = THREE.MathUtils.lerp(e.rig.torso.rotation.x, dTorsoX, poseSmooth);
      e.rig.rightArm.rotation.x = THREE.MathUtils.lerp(e.rig.rightArm.rotation.x, dArmX, poseSmooth);
      e.y = getTerrainHeight(e.x, e.z);
      e.rig.root.position.set(e.x, e.y, e.z);
      e.rig.root.rotation.y = e.facing;
      continue;
    }

    const isTiger = e.archetype === 'tiger';
    const baseTorsoY = (isTiger ? 0.76 : 0.85) * (e.scale || 1);
    let targetTorsoY = baseTorsoY + Math.sin(e.animT * 2.4) * 0.018 * (e.scale || 1);
    let targetTorsoX = 0;
    let targetLLegX = 0;
    let targetRLegX = 0;
    let targetLArmX = 0;
    let targetRArmX = Math.sin(e.animT * 2.0) * 0.1;
    let tigerHeadX = 0;
    let tigerJawX = 0.05;
    let tigerTailY = Math.sin(e.animT * 2.6) * 0.35;
    let tigerTailZ = Math.cos(e.animT * 2.1) * 0.12;

    if (e.aiState === 'phase_roar') {
      e.stateTimer -= dt;
      targetLArmX = -2.2;
      targetRArmX = -2.2;
      targetTorsoX = -0.18;
      if (e.stateTimer <= 0) e.aiState = 'chase';
    } else if (e.aiState === 'staggered') {
      e.stateTimer -= dt;
      targetTorsoY = 0.56 * (e.scale || 1);
      targetTorsoX = 0.42;
      tigerHeadX = 0.28;
      if (e.stateTimer <= 0) e.aiState = 'chase';
    } else if (e.aiState === 'hit_recoil') {
      e.stateTimer -= dt;
      targetTorsoX = -0.34;
      tigerHeadX = -0.22;
      if (e.stateTimer <= 0) e.aiState = 'chase';
    } else if (e.aiState === 'windup') {
      e.stateTimer -= dt;
      e.facing = smoothTurn(e.facing, Math.atan2(dx, dz), 1 - Math.exp(-13 * dt));
      e.rig.teleRing.visible = true;
      // Gold ring = Parryable (Chyeonaegi!), Crimson ring = UNBLOCKABLE (Shadowstep Dodge!)
      e.rig.teleRing.material.color.setHex(e.unblockable ? 0xef4444 : 0xf6d58e);
      if (isTiger) {
        // Predatory feline crouch before explosive pounce, mouth snarling open, tail whipping!
        targetTorsoY = 0.58 * (e.scale || 1);
        targetTorsoX = 0.24;
        targetLLegX = -0.52;
        targetRLegX = -0.52;
        targetLArmX = 0.58;
        targetRArmX = 0.58;
        tigerHeadX = -0.16;
        tigerJawX = 0.48;
        tigerTailY = Math.sin(e.animT * 14) * 0.52;
      } else {
        targetRArmX = -2.15;
        targetLArmX = -0.55;
        targetTorsoX = -0.12;
      }
      if (dist < 5.0 && !e.unblockable) anyParryAlert = true;
      if (e.stateTimer <= 0) {
        e.aiState = 'strike';
        e.stateTimer = 0.28;
        const lunge = isTiger ? 2.55 : e.unblockable ? 2.15 : e.archetype === 'stalker' || e.archetype === 'assassin' ? 1.75 : 1.05;
        e.x += Math.sin(e.facing) * lunge;
        e.z += Math.cos(e.facing) * lunge;
        resolveWorldCollision(e, 0.75);
        spawnSlashVfx(e.x, e.y + 1.2, e.z, e.facing, e.isBoss ? 3.7 : 2.5, e.unblockable ? 0xef4444 : 0xf27268);
        if (Math.hypot(p.x - e.x, p.z - e.z) <= (e.isBoss ? 3.85 : 2.8)) {
          const mult = (e.phase > 1 ? 1.22 : 1.0) * (e.unblockable ? 1.28 : 1.0);
          onDamagePlayer(e.atk * mult, !e.unblockable, e);
        }
      }
    } else if (e.aiState === 'strike') {
      e.stateTimer -= dt;
      if (isTiger) {
        // Mid-leap claw swipe & snapping jaws
        targetTorsoY = 0.90 * (e.scale || 1);
        targetTorsoX = -0.22;
        targetLLegX = -0.92;
        targetRLegX = -0.84;
        targetLArmX = 0.85;
        targetRArmX = 0.85;
        tigerJawX = 0.62;
        tigerTailY = Math.sin(e.animT * 16) * 0.35;
      } else {
        targetRArmX = 1.15;
        targetTorsoX = 0.16;
      }
      if (e.stateTimer <= 0) {
        e.aiState = 'chase';
        e.unblockable = false;
        const isAgile = e.archetype === 'stalker' || e.archetype === 'assassin' || isTiger;
        e.atkCd = e.phase === 3 ? 0.78 : e.phase === 2 ? 0.96 : isAgile ? 1.08 : 1.32;
      }
    } else if (dist < aggroR) {
      e.aiState = 'chase';
      e.facing = smoothTurn(e.facing, Math.atan2(dx, dz), turnSmooth);
      const isAgile = e.archetype === 'stalker' || e.archetype === 'assassin' || isTiger;
      const spd = (e.isBoss ? 4.4 : isTiger ? 5.6 : isAgile ? 5.0 : 3.75) * (e.phase === 3 ? 1.32 : e.phase === 2 ? 1.18 : 1.0);
      const stopR = e.isBoss ? 2.8 : isTiger ? 2.6 : 2.15;

      // Ranged ember/cinnabar/Dokkaebibul orb volleys for Cultists, Apothecary & Dokkaebi
      const isCaster = e.archetype === 'cultist' || e.archetype === 'apothecary' || e.archetype === 'dokkaebi';
      if (isCaster && e.projCd <= 0 && dist > 4.2 && dist < 17) {
        e.projCd = e.isBoss ? (e.phase >= 2 ? 2.4 : 2.9) : 3.2;
        const pSpd = 11.8;
        const baseAng = Math.atan2(dx, dz);
        const spreads = e.isBoss && e.phase >= 2 ? [-0.22, 0, 0.22] : [0];
        for (const sp of spreads) {
          const ang = baseAng + sp;
          spawnEnemyProjectile(
            e.x,
            e.y + 1.35,
            e.z,
            Math.sin(ang) * pSpd,
            Math.cos(ang) * pSpd,
            e.atk * 0.95,
            e.archetype === 'dokkaebi' ? 0x38bdf8 : e.archetype === 'apothecary' ? 0x6ee7b7 : 0xff6a33,
            e
          );
        }
      }

      if (e.isBoss && e.aoeCd <= 0 && dist < 17) {
        triggerBossAoePattern(e, p);
      } else if (dist > stopR) {
        e.x += (dx / dist) * spd * dt;
        e.z += (dz / dist) * spd * dt;
        resolveWorldCollision(e, 0.75);
        if (isTiger) {
          // Authentic Bounding Feline Gallop: paired front legs opposing hind legs + flexing spine + leaping bounce!
          const g = e.animT * 11.8;
          targetLLegX = Math.sin(g) * 0.86;
          targetRLegX = Math.sin(g + 0.45) * 0.86;
          targetLArmX = -Math.sin(g + 0.35) * 0.90;
          targetRArmX = -Math.sin(g + 0.80) * 0.90;
          targetTorsoX = Math.cos(g) * 0.14;
          targetTorsoY = (0.76 + Math.max(0, Math.sin(g)) * 0.12) * (e.scale || 1);
          tigerHeadX = -targetTorsoX * 0.7 + 0.08;
          tigerJawX = 0.22 + Math.sin(g) * 0.08;
          tigerTailY = Math.sin(g * 0.6) * 0.45;
          tigerTailZ = Math.cos(g) * 0.18;
        } else {
          const gFreq = isAgile ? 10.5 : 8.2;
          const sw = Math.sin(e.animT * gFreq) * 0.66;
          targetLLegX = sw;
          targetRLegX = -sw;
          targetLArmX = -sw * 0.72;
          targetRArmX = sw * 0.72;
          targetTorsoX = 0.10;
          targetTorsoY = baseTorsoY + Math.abs(Math.sin(e.animT * gFreq)) * 0.045 * (e.scale || 1);
        }
      } else if (e.atkCd <= 0) {
        e.swingCount = (e.swingCount || 0) + 1;
        // Tigers (every 2nd pounce) & Phase II/III Bosses (every 3rd heavy) unleash UNBLOCKABLE Crimson strikes!
        e.unblockable =
          (isTiger && e.swingCount % 2 === 0) ||
          (e.isBoss && e.phase >= 2 && e.swingCount % 3 === 0);
        e.aiState = 'windup';
        e.stateTimer = e.unblockable ? 0.66 : e.isBoss ? 0.56 : isAgile ? 0.44 : 0.52;
      }
    } else {
      e.aiState = 'idle';
      if (isTiger) {
        // Calm prowling breathing & sweeping feline tail
        targetTorsoY = (0.76 + Math.sin(e.animT * 2.1) * 0.022) * (e.scale || 1);
        tigerTailY = Math.sin(e.animT * 2.2) * 0.42;
      }
    }

    // Apply Smooth Exponential Pose Damping
    const atkFast = e.aiState === 'windup' || e.aiState === 'strike' ? 1 - Math.exp(-20 * dt) : poseSmooth;
    e.rig.torso.position.y = THREE.MathUtils.lerp(e.rig.torso.position.y, targetTorsoY, atkFast);
    e.rig.torso.rotation.x = THREE.MathUtils.lerp(e.rig.torso.rotation.x, targetTorsoX, atkFast);
    e.rig.leftLeg.rotation.x = THREE.MathUtils.lerp(e.rig.leftLeg.rotation.x, targetLLegX, atkFast);
    e.rig.rightLeg.rotation.x = THREE.MathUtils.lerp(e.rig.rightLeg.rotation.x, targetRLegX, atkFast);
    e.rig.leftArm.rotation.x = THREE.MathUtils.lerp(e.rig.leftArm.rotation.x, targetLArmX, atkFast);
    e.rig.rightArm.rotation.x = THREE.MathUtils.lerp(e.rig.rightArm.rotation.x, targetRArmX, atkFast);

    if (isTiger) {
      if (e.rig.headGrp) e.rig.headGrp.rotation.x = THREE.MathUtils.lerp(e.rig.headGrp.rotation.x, tigerHeadX, atkFast);
      if (e.rig.jawPivot) e.rig.jawPivot.rotation.x = THREE.MathUtils.lerp(e.rig.jawPivot.rotation.x, tigerJawX, atkFast);
      if (e.rig.tailPivot) {
        e.rig.tailPivot.rotation.y = THREE.MathUtils.lerp(e.rig.tailPivot.rotation.y, tigerTailY, poseSmooth);
        e.rig.tailPivot.rotation.z = THREE.MathUtils.lerp(e.rig.tailPivot.rotation.z, tigerTailZ, poseSmooth);
      }
    }

    e.y = getTerrainHeight(e.x, e.z);
    e.rig.root.position.set(e.x, e.y, e.z);
    e.rig.root.rotation.y = e.facing;
  }

  updateParryAlert(anyParryAlert);
  updateBossHud(activeBoss);
}
