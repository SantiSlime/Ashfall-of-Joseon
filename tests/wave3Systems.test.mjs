import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear()
};

const { state } = await import('../src/core/state.js');
const {
  BESTIARY_DEFS,
  CINDER_VOWS,
  getActiveCinderVowCount,
  getBestiaryProgress,
  isCinderVowActive,
  recordBestiaryKill,
  resolveBestiaryKey,
  toggleCinderVow
} = await import('../src/quests/bestiary.js');
const {
  getCombatBeatDuration,
  getMusicState,
  playTaepyeongsoFanfare,
  updateMusic
} = await import('../src/core/music.js');
const { createJoseonCharacter } = await import('../src/models/characterBuilder.js');
const { createEnemyMesh } = await import('../src/models/enemyBuilder.js');
const { buildEnemies, getOverworldBossStatuses, respawnOverworldBoss } = await import('../src/combat/enemies.js');

test('Joseon Bestiary Codex catalogs all 11 entities, ignores dummies/urns, and tracks kill totals', () => {
  state.bestiaryKills = {};
  assert.equal(BESTIARY_DEFS.length, 11);
  assert.equal(resolveBestiaryKey({ id: 'prologue_dummy', isDummy: true }), null);
  assert.equal(resolveBestiaryKey({ id: 'urn_1', isBossUrn: true }), null);
  assert.equal(resolveBestiaryKey({ id: 'boss_censer', bossType: 'censer' }), 'boss_censer');
  assert.equal(resolveBestiaryKey({ id: 'night_ambush_dokkaebi', archetype: 'dokkaebi' }), 'dokkaebi');

  const first = recordBestiaryKill({ id: 'tiger_0', archetype: 'tiger' });
  assert.equal(first.isNew, true);
  assert.equal(first.count, 1);

  const second = recordBestiaryKill({ id: 'tiger_1', archetype: 'tiger' });
  assert.equal(second.isNew, false);
  assert.equal(second.count, 2);

  recordBestiaryKill({ id: 'boss_kiln', bossType: 'kiln' });
  const prog = getBestiaryProgress();
  assert.equal(prog.discovered, 2);
  assert.equal(prog.total, 11);
  assert.equal(prog.totalKills, 3);
});

test('Cinder Vow modifiers toggle outside Gauntlet, activate inside d_gauntlet, and lock mid-run', () => {
  state.activeDungeon = null;
  state.cinderVows = { noElixirs: false, doubleAshHeat: false, swiftChains: false };
  assert.equal(CINDER_VOWS.length, 3);
  assert.equal(getActiveCinderVowCount(), 0);
  assert.equal(isCinderVowActive('noElixirs'), false);

  assert.equal(toggleCinderVow('noElixirs'), true);
  assert.equal(toggleCinderVow('swiftChains'), true);
  assert.equal(getActiveCinderVowCount(), 2);
  // Outside d_gauntlet, vows do not apply to overworld play
  assert.equal(isCinderVowActive('noElixirs'), false);

  state.activeDungeon = 'd_gauntlet';
  assert.equal(isCinderVowActive('noElixirs'), true);
  assert.equal(isCinderVowActive('swiftChains'), true);
  assert.equal(isCinderVowActive('doubleAshHeat'), false);
  // Locked mid-gauntlet
  assert.equal(toggleCinderVow('noElixirs'), false);

  state.activeDungeon = null;
});

test('Overworld Boss Rematch API locks until defeated in saga, then revives boss at full HP & Phase I', () => {
  buildEnemies();
  state.storyStep = 4;
  state.ngPlus = 0;

  const locked = respawnOverworldBoss('boss_guard');
  assert.equal(locked.ok, false);

  state.storyStep = 12;
  const statuses = getOverworldBossStatuses();
  assert.equal(statuses.length, 3);
  assert.ok(statuses.every((b) => b.unlocked));

  const res = respawnOverworldBoss('boss_censer');
  assert.equal(res.ok, true);
  assert.equal(res.boss.dead, false);
  assert.equal(res.boss.phase, 1);
  assert.equal(res.boss.hp, res.boss.maxHp);
  assert.equal(res.boss.rig.root.visible, true);
});

test('Adaptive music escalates boss-phase tempo (0.34 -> 0.30 -> 0.27) and glides combat/region mix cleanly', () => {
  assert.equal(getCombatBeatDuration(0), 0.34);
  assert.equal(getCombatBeatDuration(1), 0.34);
  assert.equal(getCombatBeatDuration(2), 0.30);
  assert.equal(getCombatBeatDuration(3), 0.27);

  state.region = 'Miryang Village';
  state.activeDungeon = null;
  updateMusic(0.1, false, 0);
  state.region = 'Gyeongbok Palace';
  updateMusic(0.1, false, 0);
  const afterRegion = getMusicState();
  assert.equal(afterRegion.lastRegionId, 'palace');
  assert.ok(afterRegion.regionFade <= 0.3, `Expected smooth region fade dip, got ${afterRegion.regionFade}`);

  updateMusic(0.1, true, 3);
  const inBoss = getMusicState();
  assert.equal(inBoss.lastBeatDur, 0.27);
  assert.ok(inBoss.combatMix > 0.05);
  assert.equal(typeof playTaepyeongsoFanfare, 'function');
  // Headless call safely returns false when Web Audio is unavailable
  assert.equal(playTaepyeongsoFanfare(), false);
});

test('Rigid intra-pivot merging keeps character & enemy rigs lean while preserving animated limb pivots', () => {
  const heroRig = createJoseonCharacter({ coatHex: 0x2b6e5c, trimHex: 0xd9ae59, isPlayer: true });
  let heroMeshes = 0;
  heroRig.root.traverse((o) => {
    if (o.isMesh) heroMeshes++;
  });
  assert.ok(heroRig.head && heroRig.leftArm && heroRig.rightArm && heroRig.torso, 'Animated pivots preserved');
  assert.ok(heroMeshes < 110, `Expected merged player rig under 110 meshes (got ${heroMeshes})`);

  const bossRig = createEnemyMesh({ archetype: 'censer', isBoss: true, color: 0x1e1b2e, trim: 0xf6d58e, scale: 1.7 });
  let bossMeshes = 0;
  bossRig.root.traverse((o) => {
    if (o.isMesh) bossMeshes++;
  });
  assert.ok(bossRig.torso && bossRig.rightArm && bossRig.teleRing, 'Boss animated pivots preserved');
  assert.ok(bossMeshes < 60, `Expected merged boss rig under 60 meshes (got ${bossMeshes})`);
});

test('Terrain & VFX modular splits and headless Chromium smoke script exist cleanly', () => {
  const expectedFiles = [
    'src/world/terrain/groundWater.js',
    'src/world/terrain/foliageNature.js',
    'src/world/terrain/riverLife.js',
    'src/combat/vfx/shared.js',
    'src/combat/vfx/combatEffects.js',
    'src/combat/vfx/projectilesAndLoot.js',
    'src/quests/bestiary.js',
    'scripts/smoke-browser.mjs'
  ];
  for (const rel of expectedFiles) {
    assert.ok(fs.existsSync(path.join(ROOT, rel)), `Expected modular file ${rel} to exist`);
  }
});
