import * as THREE from 'three';
import { computeStereoPan, playSfx } from '../core/audio.js';
import { updateRigClothAndSprings } from '../core/clothPhysics.js';
import { dungeonGroup, overworldGroup } from '../core/scene.js';
import { ensureRapportState, getInGameDayIndex, state } from '../core/state.js';
import { BOSS_DEFS } from '../bosses/bossDefs.js';
import { triggerBossAoePattern } from '../bosses/bossPhases.js';
import { createEnemyMesh, getEnemyRingMat } from '../models/enemyBuilder.js';
import { resolveWorldCollision } from '../world/collision.js';
import { getTerrainHeight } from '../world/topography.js';
import { isCinderVowActive } from '../quests/bestiary.js';
import { popWorldText, showBanner, toast } from '../ui/notifications.js';
import { getSparringMode, isSparringTrialActive } from './sparringTrial.js';
import { spawnBurstVfx, spawnEnemyProjectile, spawnSlashVfx } from './vfx.js';

export const overworldEnemies = [];
export const dungeonEnemies = [];

let enemyHudHooks = {
  updateBossHud: null,
  updateParryAlert: null
};

export function registerEnemyHudHooks(hooks) {
  enemyHudHooks = { ...enemyHudHooks, ...hooks };
}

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
    chainHitsLeft: 0,
    chainCount: 0,
    chainTotal: 0,
    urnSummonCd: 0,
    activeUrnCount: 0,
    statusDragonTimer: 0,
    statusTigerTimer: 0,
    burnTick: 0,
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

export function spawnBossAshUrns(boss) {
  if (!boss || boss.dead) return;
  const list = boss.isDungeon ? dungeonEnemies : overworldEnemies;
  const parent = boss.isDungeon ? dungeonGroup : overworldGroup;
  const existing = list.filter((u) => u.isBossUrn && u.ownerBossId === boss.id && !u.dead).length;
  const toSpawn = Math.max(0, 2 - existing);
  if (toSpawn <= 0) return;

  const urnHp = Math.max(55, Math.round(boss.maxHp * 0.085));
  for (let i = 0; i < toSpawn; i++) {
    const side = (existing + i) % 2 === 0 ? -1 : 1;
    const ux = boss.x + side * 5.2;
    const uz = boss.z + 2.8;
    const urn = createEnemyEntity(
      {
        id: `urn_${boss.id}_${Date.now()}_${i}`,
        name: 'Ash Incense Urn (재의 향로)',
        archetype: 'ash_urn',
        isBossUrn: true,
        ownerBossId: boss.id,
        lvl: boss.lvl,
        maxHp: urnHp,
        atk: 0,
        def: 2,
        xp: 0,
        gold: 0,
        color: 0x7a4e26,
        emissive: 0x4c1008,
        scale: 1.0,
        x: ux,
        z: uz
      },
      parent,
      list,
      boss.isDungeon
    );
    urn.respawnTimer = 99999;
    spawnBurstVfx(ux, urn.y + 1.2, uz, 0xff6a33, 12);
  }
  toast('🔥 Eternal Censer summons Ash Incense Urns — shatter them to break his Ward & Posture!', '#fbbf24');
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
  const geos = new Set();
  const mats = new Set();
  while (dungeonEnemies.length) {
    const e = dungeonEnemies.pop();
    if (e.rig?.root) {
      e.rig.root.traverse((obj) => {
        if (obj.geometry && !obj.geometry.userData?._shared) geos.add(obj.geometry);
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m && !m.userData?._shared && mats.add(m));
        else if (obj.material && !obj.material.userData?._shared) mats.add(obj.material);
      });
      dungeonGroup.remove(e.rig.root);
    }
  }
  geos.forEach((g) => g.dispose());
  mats.forEach((m) => m.dispose());
}

let prologueDummy = null;

export function syncPrologueDummy() {
  if (!prologueDummy) return;
  const sparActive = isSparringTrialActive();
  const mode = sparActive ? getSparringMode() : 'standard';
  const active = state.prologueStep === 1 || state.prologueStep === 2 || sparActive;
  prologueDummy.dead = !active;
  prologueDummy.rig.root.visible = active;
  prologueDummy.stateTimer = 0;
  prologueDummy.respawnTimer = active ? 0 : 99999;
  prologueDummy.hasShield = sparActive && mode === 'shielded';
  prologueDummy.chainHitsLeft = 0;
  prologueDummy.chainCount = 0;
  prologueDummy.chainTotal = 0;
  if (prologueDummy.rig.dummyShield) {
    prologueDummy.rig.dummyShield.visible = prologueDummy.hasShield;
  }
  prologueDummy.name =
    sparActive && mode === 'shielded'
      ? 'Bangpae Sparring Post (방패 훈련)'
      : sparActive && mode === 'parry_chain'
        ? 'Chain-Master Post (연격 대련)'
        : 'Sparring Post (허수아비)';
  if (!active && state.player.lockedEnemyId === prologueDummy.id) {
    state.player.lockedEnemyId = null;
  }
  if (active) {
    prologueDummy.hp = prologueDummy.maxHp;
    prologueDummy.posture = 0;
    prologueDummy.aiState = 'idle';
    prologueDummy.atkCd = mode === 'parry_chain' ? 1.1 : 1.6;
    prologueDummy.statusDragonTimer = 0;
    prologueDummy.statusTigerTimer = 0;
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
      e.dead = false;
      e.maxHp = Math.round(e.maxHp * (state.ngPlus > 0 ? 1.15 : 1));
      e.hp = e.maxHp;
      e.phase = 1;
      e.x = e.spawnX;
      e.z = e.spawnZ;
      e.rig.root.rotation.x = 0;
      e.rig.root.visible = true;
      e.aiState = 'idle';
    }
  }
}

const REMATCH_META = {
  boss_guard: { minStoryStep: 6, approachX: -54, approachZ: -44 },
  boss_kiln: { minStoryStep: 9, approachX: 62, approachZ: -32 },
  boss_censer: { minStoryStep: 12, approachX: 0, approachZ: -108 }
};

export function getOverworldBossStatuses() {
  return BOSS_DEFS.map((def) => {
    const meta = REMATCH_META[def.id] || { minStoryStep: 12, approachX: def.x, approachZ: def.z + 12 };
    const live = overworldEnemies.find((e) => e.id === def.id);
    const unlocked = state.storyStep >= meta.minStoryStep || (state.ngPlus || 0) > 0;
    const alive = Boolean(live && !live.dead);
    return {
      id: def.id,
      name: def.name,
      kr: def.kr,
      lvl: def.lvl,
      unlocked,
      alive,
      kills: state.bestiaryKills?.[def.id] || 0,
      approachX: meta.approachX,
      approachZ: meta.approachZ
    };
  });
}

export function respawnOverworldBoss(bossId) {
  const meta = REMATCH_META[bossId];
  const boss = overworldEnemies.find((e) => e.id === bossId && e.isBoss);
  if (!meta || !boss) return { ok: false, msg: 'Unknown story boss.' };
  if (state.storyStep < meta.minStoryStep && (state.ngPlus || 0) <= 0) {
    return { ok: false, msg: `Defeat ${boss.name} in the main saga first to unlock rematches.` };
  }
  boss.dead = false;
  boss.hp = boss.maxHp;
  boss.posture = 0;
  boss.phase = 1;
  boss.chainHitsLeft = 0;
  boss.chainCount = 0;
  boss.chainTotal = 0;
  boss.statusDragonTimer = 0;
  boss.statusTigerTimer = 0;
  boss.burnTick = 0;
  boss.stunTimer = 0;
  boss.unblockable = false;
  boss.atkCd = 1.4;
  boss.aoeCd = 4.5;
  boss.aiState = 'idle';
  boss.x = boss.spawnX;
  boss.z = boss.spawnZ;
  boss.y = getTerrainHeight(boss.x, boss.z);
  boss.rig.root.position.set(boss.x, boss.y, boss.z);
  boss.rig.root.rotation.x = 0;
  boss.rig.root.visible = true;
  if (boss.rig.auraRing) {
    boss.rig.auraRing.visible = false;
    boss.rig.auraRing.material = getEnemyRingMat('aura_orange');
  }
  return {
    ok: true,
    boss,
    approachX: meta.approachX,
    approachZ: meta.approachZ,
    msg: `${boss.name} has been re-summoned for a Rematch!`
  };
}

export function updateEnemies(dt, onDamagePlayer) {
  const p = state.player;

  // Dynamic Night Mini-Event: Midnight Dokkaebi Bridge Ambush (밤 도깨비 매복, 20:00–04:00 near Hongyegyo Bridge)
  if (!state.activeDungeon && state.prologueStep >= 7 && (state.timeOfDay >= 20.0 || state.timeOfDay < 4.0)) {
    const distBridge = Math.hypot(p.x - -27, p.z - 6);
    if (distBridge < 14.5) {
      const rap = ensureRapportState();
      const nightKey = getInGameDayIndex();
      if (rap.ambushNight !== nightKey) {
        rap.ambushNight = nightKey;
        const existing = overworldEnemies.find((x) => x.id === 'night_ambush_dokkaebi');
        if (existing) {
          existing.dead = false;
          existing.maxHp = Math.round((275 + p.lvl * 32) * (1 + (state.ngPlus || 0) * 0.45));
          existing.hp = existing.maxHp;
          existing.atk = Math.round((28 + p.lvl * 3) * (1 + (state.ngPlus || 0) * 0.3));
          existing.lvl = Math.max(4, p.lvl);
          existing.x = -27.5;
          existing.z = 6.2;
          existing.rig.root.rotation.x = 0;
          existing.rig.root.visible = true;
          existing.aiState = 'chase';
          if (existing.rig.auraRing) existing.rig.auraRing.visible = true;
        } else {
          const marshal = spawnEnemy({
            id: 'night_ambush_dokkaebi',
            name: 'Midnight Dokkaebi Marshal',
            archetype: 'dokkaebi',
            isNightAmbush: true,
            lvl: Math.max(4, p.lvl),
            maxHp: 275 + p.lvl * 32,
            atk: 28 + p.lvl * 3,
            def: 8,
            xp: 120,
            gold: 85,
            color: 0x3b1e54,
            emissive: 0x4c1d95,
            trim: 0xc084fc,
            scale: 1.2,
            tag: 'dokkaebi',
            x: -27.5,
            z: 6.2
          });
          if (marshal.rig.auraRing) marshal.rig.auraRing.visible = true;
        }
        playSfx('shrine');
        spawnBurstVfx(-27.5, getTerrainHeight(-27.5, 6.2) + 1.4, 6.2, 0xc084fc, 16);
        showBanner('밤 도깨비 매복 · MIDNIGHT AMBUSH', 'Dokkaebi Marshal Blocks Hongyegyo Bridge!');
        toast('Midnight Dokkaebi Marshal ambushes the bridge! Defeat it for a Moonlight Pearl & Rare loot!', '#c084fc');
      }
    }
  }

  const activeList = getActiveEnemies();
  let activeBoss = null;
  let anyParryAlert = false;
  const poseSmooth = 1 - Math.exp(-13 * dt);
  const turnSmooth = 1 - Math.exp(-9.5 * dt);

  // Tally active Ash Incense Urns shielding any Eternal Censer boss
  for (const e of activeList) {
    if (e.isBoss) e.activeUrnCount = 0;
  }
  for (const e of activeList) {
    if (e.isBossUrn && !e.dead && e.ownerBossId) {
      const owner = activeList.find((b) => b.id === e.ownerBossId && !b.dead);
      if (owner) owner.activeUrnCount = (owner.activeUrnCount || 0) + 1;
    }
  }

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
        if (!e.isDungeon && !e.isDummy && !e.isBossUrn) {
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

    // Hit-flash emissive recovery (sync both body armor & GPU-rippling lower robes!)
    if (e.hitFlash > 0) {
      e.hitFlash -= dt;
      const flashHex = e.hitFlash > 0 ? 0xfff0d4 : e.baseEmissive;
      const flashInt = e.hitFlash > 0 ? 1.1 : e.archetype === 'tiger' ? 0.16 : 0.34;
      e.rig.bodyMat.emissive.setHex(flashHex);
      e.rig.bodyMat.emissiveIntensity = flashInt;
      if (e.rig.robeFlowMat) {
        e.rig.robeFlowMat.emissive.setHex(flashHex);
        e.rig.robeFlowMat.emissiveIntensity = e.hitFlash > 0 ? 1.0 : 0.30;
      }
    }

    // Destructible Boss Arena Ash Incense Urn (stationary ward totem)
    if (e.isBossUrn) {
      e.animT += dt;
      if (e.rig.orbiters) e.rig.orbiters.rotation.y += dt * 3.1;
      if (e.rig.auraRing) e.rig.auraRing.rotation.z -= dt * 2.2;
      e.y = e.isDungeon ? 0 : getTerrainHeight(e.x, e.z);
      e.rig.root.position.set(e.x, e.y + Math.sin(e.animT * 3.0) * 0.06, e.z);
      continue;
    }

    if (e.invuln > 0) e.invuln -= dt;
    if (e.urnSummonCd > 0) e.urnSummonCd = Math.max(0, e.urnSummonCd - dt);
    if (e.stunTimer > 0) {
      e.stunTimer -= dt;
      e.rig.torso.rotation.x = THREE.MathUtils.lerp(e.rig.torso.rotation.x, 0.16, poseSmooth);
      if (e.rig.chestPivot) {
        e.rig.chestPivot.rotation.x = THREE.MathUtils.lerp(e.rig.chestPivot.rotation.x, 0.24, poseSmooth);
      }
      updateRigClothAndSprings(e.rig, dt, { speed: 0, swirl: 0, impulse: 0.15, stridePhase: e.stridePhase || 0, time: e.animT });
      e.rig.root.position.set(e.x, getTerrainHeight(e.x, e.z), e.z);
      continue;
    }
    e.atkCd = Math.max(0, e.atkCd - dt);
    e.aoeCd = Math.max(0, e.aoeCd - dt);
    e.projCd = Math.max(0, e.projCd - dt);
    if (e.statusDragonTimer > 0) e.statusDragonTimer = Math.max(0, e.statusDragonTimer - dt);
    if (e.statusTigerTimer > 0) {
      e.statusTigerTimer = Math.max(0, e.statusTigerTimer - dt);
      e.burnTick = (e.burnTick || 0) + dt;
      if (e.burnTick >= 1.15) {
        e.burnTick = 0;
        const burn = Math.max(4, Math.round(e.maxHp * 0.02));
        if (e.hp > 1) {
          e.hp = Math.max(1, e.hp - burn);
          spawnBurstVfx(e.x, e.y + 1.3, e.z, 0xff6a33, 5);
          popWorldText(e.x, e.y + 2.35, e.z, `-${burn} 🔥`, '#ff9b42', 13);
        }
      }
    } else {
      e.burnTick = 0;
    }
    e.animT += dt;
    if (e.stridePhase === undefined) e.stridePhase = Math.random() * 6.28;

    if (e.rig.auraRing.visible) e.rig.auraRing.rotation.z += dt * (e.phase === 3 ? 4.5 : 2.5);
    if (e.rig.orbiters) e.rig.orbiters.rotation.y += dt * (e.phase === 3 ? 4.2 : 2.2);

    const dx = p.x - e.x;
    const dz = p.z - e.z;
    const dist = Math.hypot(dx, dz);
    if (!e.isDungeon && !e.isBoss && !e.isDummy && !e.isBossUrn) {
      if (dist > 68 && e.aiState === 'idle') {
        e.rig.root.visible = false;
        continue;
      }
      e.rig.root.visible = true;
    }
    const angToPlayer = Math.atan2(dx, dz);
    const prevFacing = e.facing;
    const aggroR = e.isBoss ? 24 : e.isDungeon ? 18 : 16;
    if (e.isBoss && dist < 26) activeBoss = e;

    e.rig.teleRing.visible = false;

    // Stationary non-lethal Prologue Sparring Post (허수아비)
    if (e.isDummy) {
      if (e.hp < e.maxHp * 0.55) e.hp = e.maxHp; // Auto-refills so training never ends early
      e.facing = smoothTurn(e.facing, angToPlayer, turnSmooth);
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
      } else if ((state.prologueStep === 2 || isSparringTrialActive()) && dist < 8.5) {
        // Telegraphed practice swings so the player can practice Parry, Shadowstep, Shield Breaks & 3-Hit Parry Chains!
        const sparMode = isSparringTrialActive() ? getSparringMode() : 'standard';
        if (e.aiState === 'windup') {
          e.stateTimer -= dt;
          e.rig.teleRing.visible = true;
          e.rig.teleRing.material = getEnemyRingMat('tele_amber');
          dArmX = -1.70;
          if (dist < 6.0) anyParryAlert = true;
          if (e.stateTimer <= 0) {
            e.aiState = 'strike';
            e.stateTimer = 0.28;
            spawnSlashVfx(e.x, e.y + 1.2, e.z, e.facing, 2.3, sparMode === 'parry_chain' ? 0xfbbf24 : 0xf6d58e);
            if (dist <= 3.1) {
              const safeDmg = p.hp > p.maxHp * 0.78 ? 2 : 0;
              if (safeDmg > 0 || p.parryTimer > 0 || p.dodgeTimer > 0) {
                const prevChain = e.chainHitsLeft;
                onDamagePlayer(Math.max(1, safeDmg), true, e);
                // If player did not parry (chain didn't advance), clear remaining chain hits
                if (e.aiState === 'strike' && e.chainHitsLeft === prevChain) {
                  e.chainHitsLeft = 0;
                  e.chainCount = 0;
                  e.chainTotal = 0;
                }
              }
            } else {
              e.chainHitsLeft = 0;
              e.chainCount = 0;
              e.chainTotal = 0;
            }
          }
        } else if (e.aiState === 'strike') {
          e.stateTimer -= dt;
          dArmX = 0.92;
          if (e.stateTimer <= 0) {
            e.aiState = 'idle';
            e.atkCd = sparMode === 'parry_chain' ? 1.7 : 2.6;
          }
        } else if (e.atkCd <= 0 && dist < 5.8) {
          e.aiState = 'windup';
          if (sparMode === 'parry_chain') {
            e.chainHitsLeft = 2;
            e.chainCount = 0;
            e.chainTotal = 3;
            e.stateTimer = 0.62;
          } else {
            e.chainHitsLeft = 0;
            e.chainCount = 0;
            e.chainTotal = 0;
            e.stateTimer = 0.95; // Generous golden telegraph window for learning Chyeonaegi Parry!
          }
        } else {
          dArmX = Math.sin(e.animT * 2.5) * 0.14;
        }
      }
      e.rig.torso.rotation.x = THREE.MathUtils.lerp(e.rig.torso.rotation.x, dTorsoX, poseSmooth);
      e.rig.rightArm.rotation.x = THREE.MathUtils.lerp(e.rig.rightArm.rotation.x, dArmX, poseSmooth);
      e.rig.leftArm.rotation.y = THREE.MathUtils.lerp(e.rig.leftArm.rotation.y, e.hasShield ? 0.58 : 0, poseSmooth);
      e.y = getTerrainHeight(e.x, e.z);
      e.rig.root.position.set(e.x, e.y, e.z);
      e.rig.root.rotation.y = e.facing;
      continue;
    }

    const isTiger = e.archetype === 'tiger';
    const sc = e.scale || 1;
    const baseTorsoY = e.rig.hipBaseY ?? (isTiger ? 0.74 : 0.92) * sc;
    const breathWave = Math.sin(e.animT * 2.4);

    let targetTorsoY = baseTorsoY + breathWave * 0.015 * sc;
    let targetTorsoX = 0;
    let targetTorsoYRot = 0;
    let targetTorsoZ = 0;
    let targetChestX = breathWave * 0.025;
    let targetChestY = 0;
    let targetChestZ = 0;
    let targetHeadX = 0;
    let targetHeadY = 0;

    let targetLLegX = 0;
    let targetRLegX = 0;
    let targetLShinX = 0.06;
    let targetRShinX = 0.06;
    let targetLFootX = 0;
    let targetRFootX = 0;

    let targetLArmX = e.hasShield ? -0.74 : -0.10;
    let targetLArmY = e.hasShield ? 0.34 : 0;
    let targetLArmZ = e.hasShield ? 0.12 : 0.08;
    let targetLForeX = e.hasShield ? -0.62 : -0.34;
    let targetLWristX = 0;

    let targetRArmX = Math.sin(e.animT * 2.0) * 0.08 - 0.14;
    let targetRArmY = 0;
    let targetRArmZ = -0.08;
    let targetRForeX = -0.44;
    let targetRWristX = 0.08;

    let moveSpeedNorm = 0;
    let clothImpulse = 0;

    // Mountain Tiger specific articulation targets
    let tigerHeadX = 0;
    let tigerJawX = 0.05;
    let tigerTailY = Math.sin(e.animT * 2.6) * 0.35;
    let tigerTailZ = Math.cos(e.animT * 2.1) * 0.12;
    let tigerTailTipY = Math.sin(e.animT * 2.6 - 1.0) * 0.44;
    let tigerFrontKneeL = 0.14;
    let tigerFrontKneeR = 0.14;
    let tigerHindKneeL = -0.20;
    let tigerHindKneeR = -0.20;

    if (e.aiState === 'phase_roar') {
      e.stateTimer -= dt;
      targetLArmX = -2.15;
      targetLArmZ = 0.48;
      targetLForeX = -0.42;
      targetRArmX = -2.15;
      targetRArmZ = -0.48;
      targetRForeX = -0.42;
      targetTorsoX = -0.08;
      targetChestX = -0.26;
      targetHeadX = -0.24;
      clothImpulse = 1.4;
      if (e.stateTimer <= 0) e.aiState = 'chase';
    } else if (e.aiState === 'staggered') {
      e.stateTimer -= dt;
      e.chainHitsLeft = 0;
      e.chainCount = 0;
      targetTorsoY = baseTorsoY * 0.72;
      targetTorsoX = 0.18;
      targetChestX = 0.34;
      targetHeadX = 0.32;
      targetLLegX = -0.22;
      targetRLegX = -0.22;
      targetLShinX = 0.46;
      targetRShinX = 0.46;
      targetLArmX = 0.12;
      targetRArmX = 0.18;
      targetLForeX = -0.25;
      targetRForeX = -0.25;
      tigerHeadX = 0.28;
      tigerFrontKneeL = 0.55;
      tigerFrontKneeR = 0.55;
      clothImpulse = 0.35;
      if (e.stateTimer <= 0) e.aiState = 'chase';
    } else if (e.aiState === 'hit_recoil') {
      e.stateTimer -= dt;
      targetTorsoX = -0.14;
      targetChestX = -0.26;
      targetChestY = -0.18;
      targetHeadX = -0.18;
      targetRArmX = -0.45;
      tigerHeadX = -0.22;
      clothImpulse = 0.72;
      if (e.stateTimer <= 0) e.aiState = 'chase';
    } else if (e.aiState === 'windup') {
      e.stateTimer -= dt;
      e.facing = smoothTurn(e.facing, angToPlayer, 1 - Math.exp(-13 * dt));
      e.rig.teleRing.visible = true;
      // Gold ring = Parryable (Chyeonaegi!), Crimson ring = UNBLOCKABLE (Shadowstep Dodge!)
      e.rig.teleRing.material = getEnemyRingMat(e.unblockable ? 'tele_red' : 'tele_gold');
      clothImpulse = 0.58;
      if (isTiger) {
        // Predatory feline crouch with coiled spine, folded knees, snarling jaws & whipping tail!
        targetTorsoY = baseTorsoY * 0.76;
        targetTorsoX = 0.22;
        targetChestX = 0.16;
        targetLLegX = -0.58;
        targetRLegX = -0.58;
        targetLArmX = 0.56;
        targetRArmX = 0.56;
        tigerFrontKneeL = 0.82;
        tigerFrontKneeR = 0.82;
        tigerHindKneeL = -0.78;
        tigerHindKneeR = -0.78;
        tigerHeadX = -0.22;
        tigerJawX = 0.52;
        tigerTailY = Math.sin(e.animT * 14) * 0.52;
        tigerTailTipY = Math.sin(e.animT * 14 - 1.1) * 0.65;
      } else {
        // Deep martial coil: hips planted, knees crouched, upper spine twisted back & weapon cocked!
        targetTorsoY = baseTorsoY - 0.08 * sc;
        targetTorsoYRot = -0.16;
        targetChestY = e.hasShield ? -0.28 : -0.46;
        targetChestX = -0.16;
        targetLLegX = -0.20;
        targetRLegX = 0.18;
        targetLShinX = 0.36;
        targetRShinX = 0.28;
        targetRArmX = -2.22;
        targetRArmY = -0.28;
        targetRArmZ = -0.30;
        targetRForeX = -0.68;
        targetRWristX = -0.38;
        targetLArmX = e.hasShield ? -0.92 : -0.58;
        targetLForeX = e.hasShield ? -0.72 : -0.52;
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
      clothImpulse = 1.2;
      if (isTiger) {
        // Explosive mid-leap pounce with arched spine, reaching front paws & snapping jaws!
        targetTorsoY = baseTorsoY * 1.18;
        targetTorsoX = -0.20;
        targetChestX = -0.26;
        targetLLegX = -0.95;
        targetRLegX = -0.84;
        targetLArmX = 0.88;
        targetRArmX = 0.88;
        tigerFrontKneeL = 0.16;
        tigerFrontKneeR = 0.22;
        tigerHindKneeL = -0.14;
        tigerHindKneeR = -0.14;
        tigerJawX = 0.64;
        tigerTailY = Math.sin(e.animT * 16) * 0.36;
        tigerTailTipY = Math.sin(e.animT * 16 - 1.0) * 0.48;
      } else {
        // Explosive hip-to-shoulder follow-through + full wrist whip!
        targetTorsoYRot = 0.22;
        targetChestY = 0.56;
        targetChestX = 0.24;
        targetLLegX = 0.26;
        targetRLegX = -0.22;
        targetLShinX = 0.24;
        targetRShinX = 0.30;
        targetRArmX = 1.12;
        targetRArmY = 0.44;
        targetRArmZ = 0.28;
        targetRForeX = -0.16;
        targetRWristX = 0.48;
        targetLArmX = e.hasShield ? -0.68 : 0.35;
        targetLForeX = e.hasShield ? -0.58 : -0.40;
      }
      if (e.stateTimer <= 0) {
        if (e.chainHitsLeft > 0 && dist < 6.0) {
          // Rhythmic Boss Parry Chain follow-up!
          e.chainHitsLeft--;
          e.unblockable = false;
          e.aiState = 'windup';
          e.stateTimer = isCinderVowActive('swiftChains') ? 0.40 : 0.46;
        } else {
          e.chainHitsLeft = 0;
          e.chainCount = 0;
          e.aiState = 'chase';
          e.unblockable = false;
          const isAgile = e.archetype === 'stalker' || e.archetype === 'assassin' || isTiger;
          e.atkCd = e.phase === 3 ? 0.78 : e.phase === 2 ? 0.96 : isAgile ? 1.08 : 1.32;
        }
      }
    } else if (dist < aggroR) {
      e.aiState = 'chase';
      e.facing = smoothTurn(e.facing, angToPlayer, turnSmooth);
      const isAgile = e.archetype === 'stalker' || e.archetype === 'assassin' || isTiger;
      const frostSlow = e.statusDragonTimer > 0 ? 0.76 : 1.0;
      const spd =
        (e.isBoss ? 4.4 : isTiger ? 5.6 : isAgile ? 5.0 : 3.75) *
        (e.phase === 3 ? 1.32 : e.phase === 2 ? 1.18 : 1.0) *
        frostSlow;
      const stopR = e.isBoss ? 2.8 : isTiger ? 2.6 : 2.15;

      // Ranged ember/cinnabar/Dokkaebibul orb volleys for Cultists, Apothecary & Dokkaebi
      const isCaster = e.archetype === 'cultist' || e.archetype === 'apothecary' || e.archetype === 'dokkaebi';
      if (isCaster && e.projCd <= 0 && dist > 4.2 && dist < 17) {
        e.projCd = e.isBoss ? (e.phase >= 2 ? 2.4 : 2.9) : 3.2;
        const pSpd = 11.8;
        const spreads = e.isBoss && e.phase >= 2 ? [-0.22, 0, 0.22] : [0];
        for (const sp of spreads) {
          const ang = angToPlayer + sp;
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
        triggerBossAoePattern(e, p, spawnBossAshUrns);
      } else if (dist > stopR) {
        e.x += (dx / dist) * spd * dt;
        e.z += (dz / dist) * spd * dt;
        resolveWorldCollision(e, 0.75);
        moveSpeedNorm = Math.min(1.3, spd / 4.4);
        const gFreq = isTiger ? 11.8 : isAgile ? 10.6 : 8.4;
        e.stridePhase += dt * gFreq;
        const g = e.stridePhase;

        if (isTiger) {
          // Authentic Bounding Feline Gallop: paired limbs, anti-phase flexing spine & articulated 2-joint knees/hocks!
          targetLLegX = Math.sin(g) * 0.86;
          targetRLegX = Math.sin(g + 0.45) * 0.86;
          targetLArmX = -Math.sin(g + 0.35) * 0.90;
          targetRArmX = -Math.sin(g + 0.80) * 0.90;
          tigerFrontKneeL = Math.max(0.06, Math.sin(g + 1.1) * 0.78 + 0.22);
          tigerFrontKneeR = Math.max(0.06, Math.sin(g + 1.55) * 0.78 + 0.22);
          tigerHindKneeL = -Math.max(0.08, Math.sin(g + 0.2) * 0.72 + 0.24);
          tigerHindKneeR = -Math.max(0.08, Math.sin(g + 0.65) * 0.72 + 0.24);
          targetTorsoX = Math.cos(g) * 0.14;
          targetChestX = -Math.cos(g - 0.42) * 0.24;
          targetTorsoY = baseTorsoY + Math.max(0, Math.sin(g)) * 0.13 * sc;
          tigerHeadX = -(targetTorsoX + targetChestX) * 0.65 + 0.06;
          tigerJawX = 0.22 + Math.sin(g) * 0.08;
          tigerTailY = Math.sin(g * 0.6) * 0.45;
          tigerTailZ = Math.cos(g) * 0.18;
          tigerTailTipY = Math.sin(g * 0.6 - 1.1) * 0.58;
        } else {
          // Fluid athletic humanoid/boss pursuit gait with knees, ankles, counter-twisting spine & bent elbows!
          const sw = Math.sin(g) * 0.66;
          targetLLegX = sw;
          targetRLegX = -sw;
          targetLShinX = Math.max(0, -Math.sin(g) * 0.72) + 0.06;
          targetRShinX = Math.max(0, Math.sin(g) * 0.72) + 0.06;
          targetLFootX = Math.sin(g - 0.85) * 0.30;
          targetRFootX = -Math.sin(g - 0.85) * 0.30;

          targetTorsoY = baseTorsoY + Math.abs(Math.sin(g)) * 0.048 * sc;
          targetTorsoX = 0.04;
          targetTorsoYRot = Math.sin(g) * 0.09;
          targetTorsoZ = -Math.sin(g) * 0.04;
          targetChestX = 0.10;
          targetChestY = -Math.sin(g) * 0.17;
          targetChestZ = Math.sin(g) * 0.035;

          targetLArmX = e.hasShield ? -0.78 + Math.sin(g) * 0.08 : -sw * 0.68;
          targetLForeX = e.hasShield ? -0.66 : -0.32 - Math.max(0, sw) * 0.30;
          targetRArmX = sw * 0.62 - 0.16;
          targetRForeX = -0.38 - Math.max(0, -sw) * 0.28;
          targetRWristX = -Math.sin(g) * 0.16;
        }
      } else if (e.atkCd <= 0) {
        e.swingCount = (e.swingCount || 0) + 1;
        // Tigers (every 2nd pounce) & Phase II/III Bosses (every 3rd heavy) unleash UNBLOCKABLE Crimson strikes!
        e.unblockable =
          (isTiger && e.swingCount % 2 === 0) ||
          (e.isBoss && e.phase >= 2 && e.swingCount % 3 === 0);
        // Phase II+ bosses initiate rhythmic 2–3 hit Parry Chains (guaranteed 3-hit under swiftChains Cinder Vow!)
        const swiftVow = isCinderVowActive('swiftChains');
        if (e.isBoss && !e.unblockable && (swiftVow || (e.phase >= 2 && Math.random() < 0.42))) {
          e.chainHitsLeft = swiftVow || e.phase >= 3 ? 2 : 1;
          e.chainCount = 0;
          e.chainTotal = e.chainHitsLeft + 1;
        } else {
          e.chainHitsLeft = 0;
          e.chainCount = 0;
          e.chainTotal = 0;
        }
        e.aiState = 'windup';
        e.stateTimer = e.unblockable ? 0.66 : e.isBoss ? 0.56 : isAgile ? 0.44 : 0.52;
        if (dist < 16) {
          const pan = computeStereoPan(e.x, e.z, p.x, p.z, state.cam?.yaw || 0);
          if (Math.abs(pan) > 0.35) playSfx('flank_warn', pan);
        }
      }
    } else {
      e.aiState = 'idle';
      if (isTiger) {
        // Calm prowling breathing & sweeping 2-link feline tail
        targetTorsoY = baseTorsoY + Math.sin(e.animT * 2.1) * 0.02 * sc;
        targetChestX = Math.sin(e.animT * 2.1) * 0.038;
        tigerTailY = Math.sin(e.animT * 2.2) * 0.42;
        tigerTailTipY = Math.sin(e.animT * 2.2 - 1.0) * 0.54;
      }
    }

    // Track protagonist cleanly with enemy/boss/tiger head (compensating for spine twist!)
    if (dist < aggroR + 4) {
      let hDiff = angToPlayer - e.facing - (targetTorsoYRot + targetChestY) * 0.72;
      while (hDiff > Math.PI) hDiff -= Math.PI * 2;
      while (hDiff < -Math.PI) hDiff += Math.PI * 2;
      targetHeadY = THREE.MathUtils.clamp(hDiff, -0.58, 0.58);
    }

    // Compute smooth turning swirl for GPU cloth & boss cape inertia
    let fDelta = e.facing - prevFacing;
    while (fDelta > Math.PI) fDelta -= Math.PI * 2;
    while (fDelta < -Math.PI) fDelta += Math.PI * 2;
    const turnSwirl = THREE.MathUtils.clamp((-fDelta / Math.max(dt, 0.016)) * 0.22 - targetChestY * 0.4, -1.1, 1.1);

    // Apply Smooth Exponential Pose Damping across EVERY Joint!
    const atkFast = e.aiState === 'windup' || e.aiState === 'strike' ? 1 - Math.exp(-21 * dt) : poseSmooth;
    e.rig.torso.position.y = THREE.MathUtils.lerp(e.rig.torso.position.y, targetTorsoY, atkFast);
    e.rig.torso.rotation.x = THREE.MathUtils.lerp(e.rig.torso.rotation.x, targetTorsoX, atkFast);
    e.rig.torso.rotation.y = THREE.MathUtils.lerp(e.rig.torso.rotation.y, targetTorsoYRot, atkFast);
    e.rig.torso.rotation.z = THREE.MathUtils.lerp(e.rig.torso.rotation.z, targetTorsoZ, atkFast);

    if (e.rig.chestPivot) {
      e.rig.chestPivot.rotation.x = THREE.MathUtils.lerp(e.rig.chestPivot.rotation.x, targetChestX, atkFast);
      e.rig.chestPivot.rotation.y = THREE.MathUtils.lerp(e.rig.chestPivot.rotation.y, targetChestY, atkFast);
      e.rig.chestPivot.rotation.z = THREE.MathUtils.lerp(e.rig.chestPivot.rotation.z, targetChestZ, atkFast);
      if (!isTiger) e.rig.chestPivot.scale.y = 1 + breathWave * 0.014;
    }

    e.rig.leftLeg.rotation.x = THREE.MathUtils.lerp(e.rig.leftLeg.rotation.x, targetLLegX, atkFast);
    e.rig.rightLeg.rotation.x = THREE.MathUtils.lerp(e.rig.rightLeg.rotation.x, targetRLegX, atkFast);
    e.rig.leftArm.rotation.x = THREE.MathUtils.lerp(e.rig.leftArm.rotation.x, targetLArmX, atkFast);
    e.rig.rightArm.rotation.x = THREE.MathUtils.lerp(e.rig.rightArm.rotation.x, targetRArmX, atkFast);

    if (isTiger) {
      if (e.rig.headGrp) {
        e.rig.headGrp.rotation.x = THREE.MathUtils.lerp(e.rig.headGrp.rotation.x, tigerHeadX, atkFast);
        e.rig.headGrp.rotation.y = THREE.MathUtils.lerp(e.rig.headGrp.rotation.y, targetHeadY * 0.65, poseSmooth);
      }
      if (e.rig.jawPivot) e.rig.jawPivot.rotation.x = THREE.MathUtils.lerp(e.rig.jawPivot.rotation.x, tigerJawX, atkFast);
      if (e.rig.tailPivot) {
        e.rig.tailPivot.rotation.y = THREE.MathUtils.lerp(e.rig.tailPivot.rotation.y, tigerTailY, poseSmooth);
        e.rig.tailPivot.rotation.z = THREE.MathUtils.lerp(e.rig.tailPivot.rotation.z, tigerTailZ, poseSmooth);
      }
      if (e.rig.tailTip) {
        e.rig.tailTip.rotation.y = THREE.MathUtils.lerp(e.rig.tailTip.rotation.y, tigerTailTipY, poseSmooth);
      }
      if (e.rig.tigerKnees && e.rig.tigerKnees.length === 4) {
        const kneeTargets = [tigerFrontKneeL, tigerFrontKneeR, tigerHindKneeL, tigerHindKneeR];
        for (let k = 0; k < 4; k++) {
          e.rig.tigerKnees[k].knee.rotation.x = THREE.MathUtils.lerp(
            e.rig.tigerKnees[k].knee.rotation.x,
            kneeTargets[k],
            atkFast
          );
        }
      }
    } else {
      e.rig.leftArm.rotation.y = THREE.MathUtils.lerp(e.rig.leftArm.rotation.y, targetLArmY, atkFast);
      e.rig.leftArm.rotation.z = THREE.MathUtils.lerp(e.rig.leftArm.rotation.z, targetLArmZ, atkFast);
      e.rig.rightArm.rotation.y = THREE.MathUtils.lerp(e.rig.rightArm.rotation.y, targetRArmY, atkFast);
      e.rig.rightArm.rotation.z = THREE.MathUtils.lerp(e.rig.rightArm.rotation.z, targetRArmZ, atkFast);

      if (e.rig.leftForearm) e.rig.leftForearm.rotation.x = THREE.MathUtils.lerp(e.rig.leftForearm.rotation.x, targetLForeX, atkFast);
      if (e.rig.rightForearm) e.rig.rightForearm.rotation.x = THREE.MathUtils.lerp(e.rig.rightForearm.rotation.x, targetRForeX, atkFast);
      if (e.rig.leftWrist) e.rig.leftWrist.rotation.x = THREE.MathUtils.lerp(e.rig.leftWrist.rotation.x, targetLWristX, atkFast);
      if (e.rig.rightWrist) e.rig.rightWrist.rotation.x = THREE.MathUtils.lerp(e.rig.rightWrist.rotation.x, targetRWristX, atkFast);

      if (e.rig.leftShin) {
        e.rig.leftShin.rotation.x = THREE.MathUtils.lerp(e.rig.leftShin.rotation.x, targetLShinX, atkFast);
        e.rig.rightShin.rotation.x = THREE.MathUtils.lerp(e.rig.rightShin.rotation.x, targetRShinX, atkFast);
      }
      if (e.rig.leftFoot) {
        e.rig.leftFoot.rotation.x = THREE.MathUtils.lerp(e.rig.leftFoot.rotation.x, targetLFootX, atkFast);
        e.rig.rightFoot.rotation.x = THREE.MathUtils.lerp(e.rig.rightFoot.rotation.x, targetRFootX, atkFast);
      }
      if (e.rig.headGrp) {
        e.rig.headGrp.rotation.x = THREE.MathUtils.lerp(e.rig.headGrp.rotation.x, targetHeadX, poseSmooth);
        e.rig.headGrp.rotation.y = THREE.MathUtils.lerp(e.rig.headGrp.rotation.y, targetHeadY, poseSmooth);
      }

      // Live GPU cloth ripples + multi-segment spring physics for Boss Battle-Capes, Cultist/Censer Robes & Hinged Hip Tassets!
      updateRigClothAndSprings(e.rig, dt, {
        speed: moveSpeedNorm,
        swirl: turnSwirl,
        impulse: clothImpulse,
        stridePhase: e.stridePhase,
        time: e.animT
      });
    }

    e.y = getTerrainHeight(e.x, e.z);
    e.rig.root.position.set(e.x, e.y, e.z);
    e.rig.root.rotation.y = e.facing;
  }

  if (enemyHudHooks.updateParryAlert) enemyHudHooks.updateParryAlert(anyParryAlert);
  if (enemyHudHooks.updateBossHud) enemyHudHooks.updateBossHud(activeBoss);
}
