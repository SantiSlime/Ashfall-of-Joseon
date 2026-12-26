import { dungeonGroup, overworldGroup } from '../core/scene.js';
import { state } from '../core/state.js';
import { BOSS_DEFS } from '../bosses/bossDefs.js';
import { createEnemyMesh, getEnemyRingMat } from '../models/enemyBuilder.js';
import { getTerrainHeight } from '../world/topography.js';
import { toast } from '../ui/notifications.js';
import { getSparringMode, isSparringTrialActive } from './sparringTrial.js';
import { spawnBurstVfx } from './vfx.js';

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
  // Prologue Wooden Sparring Post (visible ONLY during Prologue Chapters 2 & 3 or Sparring Trial!)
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

  // Shielded Royal Halberdiers guarding Gyeongbok approach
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
