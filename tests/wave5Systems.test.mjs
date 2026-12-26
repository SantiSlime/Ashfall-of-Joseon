import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import * as THREE from 'three';

import { recordComboEvent, resetComboRank } from '../src/combat/comboRank.js';
import * as combatSystem from '../src/combat/combatSystem.js';
import { getMaterialPoolStats } from '../src/core/materialPool.js';
import {
  equipMartialLoadout,
  loadGame,
  saveGame,
  saveMartialLoadout,
  state
} from '../src/core/state.js';
import { createJoseonCharacter } from '../src/models/characterBuilder.js';
import { SHARED_GEO, SHARED_GEO_LOW } from '../src/models/character/sharedGeos.js';
import { createEnemyMesh } from '../src/models/enemyBuilder.js';
import { ENEMY_GEO } from '../src/models/enemy/sharedGeos.js';
import {
  completeWorldEvent,
  getActiveWorldEvents,
  getWorldEventProgress,
  isWorldEventActive,
  recordWorldEventKill,
  resetWorldEventRuntime,
  WORLD_EVENTS
} from '../src/quests/worldEvents.js';
import { mergeGeometryParts } from '../src/world/geoMerge.js';
import {
  buildOpenWorldLandmarks,
  landmarkRefs,
  landmarkZones,
  updateLandmarkZones
} from '../src/world/landmarks.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear()
  };
}

test('Pooled rig primitives (SHARED_GEO, SHARED_GEO_LOW, ENEMY_GEO) and mergeGeometryParts deduplicate GPU geometry', () => {
  const merged = mergeGeometryParts([
    { geo: new THREE.BoxGeometry(1, 1, 1), pos: [0, 0, 0] },
    { geo: new THREE.SphereGeometry(0.4, 6, 5), pos: [0, 0.8, 0] }
  ]);
  assert.ok(merged && merged.isBufferGeometry, 'mergeGeometryParts must return a BufferGeometry');
  assert.equal(merged.userData._shared, true, 'mergeGeometryParts output must be marked _shared = true');
  assert.ok(merged.attributes.position.count > 0);

  assert.equal(SHARED_GEO.headSkin.userData._shared, true);
  assert.equal(SHARED_GEO_LOW.headSkin.userData._shared, true);
  assert.equal(ENEMY_GEO.urnVessel.userData._shared, true);
  assert.equal(ENEMY_GEO.tigerFront.userData._shared, true);
  assert.equal(ENEMY_GEO.shadowDisc.userData._shared, true);

  const before = getMaterialPoolStats();
  const c1 = createJoseonCharacter({ coat: 0x2b3a4a, trim: 0xd9ae59, lowDetail: true });
  const c2 = createJoseonCharacter({ coat: 0x2b3a4a, trim: 0xd9ae59, lowDetail: true });
  assert.equal(c1.clothFlowCoatMat, c2.clothFlowCoatMat, 'Identical lowDetail villagers must share global-wind cloth material');

  const collectGeoIds = (roots) => {
    const ids = new Set();
    for (const r of roots) r.traverse((o) => { if (o.isMesh && o.geometry) ids.add(o.geometry.uuid); });
    return ids.size;
  };
  const charGeos1 = collectGeoIds([c1.root]);
  const charGeos2 = collectGeoIds([c1.root, c2.root]);
  assert.ok(charGeos2 <= charGeos1 + 4, `Expected >=90% BufferGeometry reuse across lowDetail character spawns (${charGeos2} vs ${charGeos1})`);

  const e1 = createEnemyMesh({ archetype: 'spirit', color: 0x2a1a1d, accent: 0xff6a33, isBoss: false });
  const e1b = createEnemyMesh({ archetype: 'spirit', color: 0x2a1a1d, accent: 0xff6a33, isBoss: false });
  const e2 = createEnemyMesh({ archetype: 'tiger', color: 0xc2651d, accent: 0xf6d58e, isBoss: false });
  const urn = createEnemyMesh({ archetype: 'ash_urn', color: 0x3b2a24, accent: 0xff6a33, isBoss: false });
  assert.ok(e1.root && e2.root && urn.root);
  const enemyGeos1 = collectGeoIds([e1.root]);
  const enemyGeos2 = collectGeoIds([e1.root, e1b.root]);
  assert.ok(enemyGeos2 <= enemyGeos1 + 8, `Expected high ENEMY_GEO reuse across duplicate enemy spawns (${enemyGeos2} vs ${enemyGeos1})`);

  const after = getMaterialPoolStats();
  assert.ok(after.materialHits > before.materialHits, 'Character & enemy builders should hit shared material pool');
});

test('Regional landmark culling hides outer realm zones at Miryang (0, 22) and reveals Palace/Sanctum at (0, -80)', () => {
  if (landmarkZones.length === 0) {
    buildOpenWorldLandmarks(() => false);
  }
  assert.ok(getMaterialPoolStats().geometryHits > 100, 'Landmark builders should produce >100 shared geometry pool hits');
  const zoneIds = landmarkZones.map((z) => z.id).sort();
  assert.deepEqual(zoneIds, ['bamboo_zone', 'kiln_zone', 'palace_zone', 'sanctum_zone']);
  assert.ok(landmarkRefs.eventMarkers.dawn_koi && landmarkRefs.eventMarkers.dusk_vigil && landmarkRefs.eventMarkers.road_ambush);

  // At Miryang Square (0, 22), all 4 outer realm architectural batches should cull cleanly
  updateLandmarkZones(0, 22);
  for (const z of landmarkZones) {
    assert.equal(z.group.visible, false, `Expected ${z.id} to cull at Miryang (0, 22)`);
  }

  // At Gyeongbok Palace (0, -80), Palace & Sanctum should be visible while distant Eastern Kilns stay culled
  updateLandmarkZones(0, -80);
  const byId = Object.fromEntries(landmarkZones.map((z) => [z.id, z.group.visible]));
  assert.equal(byId.palace_zone, true, 'palace_zone must be visible at (0, -80)');
  assert.equal(byId.sanctum_zone, true, 'sanctum_zone must be visible at (0, -80)');
  assert.equal(byId.kiln_zone, false, 'kiln_zone should remain culled at (0, -80)');
});

test('Dynamic Joseon World Events enforce time windows, Prologue gate, daily anti-exploit lock & kill progression', () => {
  assert.equal(WORLD_EVENTS.length, 3);
  resetWorldEventRuntime();
  state.worldEventsDone = {};
  state.worldEventsCompletedCount = 0;
  state.activeDungeon = null;
  state.totalHoursElapsed = 0;

  // 1. Dawn Spirit-Koi Shoal (05:30-08:30) works even during Prologue, locks for rest of day once completed
  state.prologueStep = 2;
  state.timeOfDay = 6.5;
  assert.equal(isWorldEventActive('dawn_koi'), true);
  assert.equal(isWorldEventActive('dusk_vigil'), false);

  const koiBefore = state.materials.koi || 0;
  const goldBefore = state.gold || 0;
  const r1 = completeWorldEvent('dawn_koi');
  assert.equal(r1.ok, true);
  assert.equal(state.materials.koi, koiBefore + 2);
  assert.equal(state.gold, goldBefore + 45);
  assert.equal(isWorldEventActive('dawn_koi'), false, 'Completed event must deactivate for the current in-game day');
  assert.equal(completeWorldEvent('dawn_koi').reason, 'already_completed_today');

  // 2. Dusk Lantern Vigil (18:00-22:00) is locked during Prologue, active once prologueStep >= 7, completes after 2 nearby kills
  state.timeOfDay = 19.5;
  assert.equal(isWorldEventActive('dusk_vigil'), false, 'dusk_vigil must stay locked during Prologue');
  state.prologueStep = 7;
  assert.equal(isWorldEventActive('dusk_vigil'), true);

  const villageBefore = state.standing.village || 0;
  const k1 = recordWorldEventKill({ x: 3, z: 16, tag: 'ash' });
  assert.equal(k1.ok, false);
  assert.equal(getWorldEventProgress('dusk_vigil').kills, 1);
  const k2 = recordWorldEventKill({ x: -4, z: 12, tag: 'ash' });
  assert.equal(k2.ok, true);
  assert.equal(state.standing.village, villageBefore + 12);
  assert.equal(state.worldEventsCompletedCount, 2);

  // 3. Northern Road Supply Ambush (10:00-16:00) grants Court Standing + Rare/Epic gear
  state.timeOfDay = 13.0;
  assert.ok(getActiveWorldEvents().some((e) => e.id === 'road_ambush'));
  const invBefore = state.inventory.length;
  const courtBefore = state.standing.court || 0;
  const r3 = completeWorldEvent('road_ambush');
  assert.equal(r3.ok, true);
  assert.equal(state.standing.court, courtBefore + 14);
  assert.equal(state.inventory.length, invBefore + 1);
  assert.equal(state.worldEventsCompletedCount, 3);
});

test('Three Martial Build Loadout Presets save, swap gear/stance/dye/companion & persist across save/load', () => {
  const prevStorage = globalThis.localStorage;
  globalThis.localStorage = createMemoryStorage();
  try {
    const wA = { id: 'w_loadout_a', name: 'Miryang Hwando', rarity: 'rare', slot: 'weapon', weaponClass: 'hwando', atk: 24, def: 0, hp: 0, temper: 1, affix: null };
    const wB = { id: 'w_loadout_b', name: 'Royal Jangchang', rarity: 'masterwork', slot: 'weapon', weaponClass: 'jangchang', atk: 36, def: 0, hp: 0, temper: 2, affix: null };
    state.equipped.weapon = wA;
    state.inventory = [wB];
    state.player.stance = 'dragon';
    state.unlockedDyes = ['celadon', 'royal_crimson'];
    state.equippedDye = 'celadon';
    state.activeCompanion = 'seoyeon';
    state.loadouts = [null, null, null];

    const saved0 = saveMartialLoadout(0, 'Dragon Saber');
    assert.equal(saved0.weaponId, 'w_loadout_a');
    assert.equal(saved0.stance, 'dragon');
    assert.equal(saved0.dye, 'celadon');

    // Switch manually to wB, Tiger stance, Royal Crimson dye, and Master Jang
    state.equipped.weapon = wB;
    state.inventory = [wA];
    state.player.stance = 'tiger';
    state.equippedDye = 'royal_crimson';
    state.activeCompanion = 'jang';
    saveMartialLoadout(1, 'Tiger Spear');

    // One-tap Equip Loadout 0 must swap wA back into primary weapon, move wB to inventory, and restore stance/dye/companion
    const res = equipMartialLoadout(0);
    assert.equal(res.ok, true);
    assert.equal(state.equipped.weapon.id, 'w_loadout_a');
    assert.ok(state.inventory.some((it) => it.id === 'w_loadout_b'));
    assert.equal(state.player.stance, 'dragon');
    assert.equal(state.equippedDye, 'celadon');
    assert.equal(state.activeCompanion, 'seoyeon');

    // Save & Reload round-trip keeps all 3 loadout slots intact
    saveGame(2);
    state.loadouts = [null, null, null];
    assert.equal(loadGame(2), true);
    assert.equal(state.loadouts[0]?.weaponId, 'w_loadout_a');
    assert.equal(state.loadouts[1]?.weaponId, 'w_loadout_b');
    assert.equal(state.loadouts[2], null);
  } finally {
    globalThis.localStorage = prevStorage;
  }
});

test('Peak Combo Grade & Hit Count persist to state via recordComboEvent without regressing', () => {
  state.peakComboGrade = '';
  state.peakComboHits = 0;
  resetComboRank();

  for (const kind of ['hit', 'crit', 'parry', 'taeguk', 'shadowstep', 'execute', 'parry_chain', 'skill', 'ultimate', 'ally']) {
    recordComboEvent(kind);
  }
  assert.ok(['A', 'S'].includes(state.peakComboGrade), `Expected A or S peak grade, got ${state.peakComboGrade}`);
  assert.ok(state.peakComboHits >= 10, `Expected >=10 peak hits, got ${state.peakComboHits}`);

  const peakGrade = state.peakComboGrade;
  const peakHits = state.peakComboHits;
  resetComboRank();
  recordComboEvent('hit');
  assert.equal(state.peakComboGrade, peakGrade, 'Lower combo must never overwrite higher peakComboGrade');
  assert.equal(state.peakComboHits, peakHits, 'Lower combo must never overwrite higher peakComboHits');
});

test('Wave 5 modular splits keep all split files intact, re-exported, and under 800 lines', () => {
  const splitFiles = [
    'src/models/enemyBuilder.js',
    'src/models/enemy/sharedGeos.js',
    'src/models/enemy/specialRigs.js',
    'src/models/enemy/humanoidRigs.js',
    'src/styles/hud.css',
    'src/styles/hudTop.css',
    'src/styles/hudOverlays.css',
    'src/styles/hudControls.css',
    'src/world/landmarks/miryangVillage.js',
    'src/world/landmarks/miryangStallsAndProps.js',
    'src/combat/combatSystem.js',
    'src/combat/combatCore.js',
    'src/combat/combatRewards.js',
    'src/quests/worldEvents.js'
  ];

  for (const rel of splitFiles) {
    const abs = path.resolve(process.cwd(), rel);
    assert.ok(fs.existsSync(abs), `Missing Wave 5 module: ${rel}`);
    const lineCount = fs.readFileSync(abs, 'utf8').split('\n').length;
    assert.ok(lineCount < 800, `Expected ${rel} to stay lean (<800 lines), got ${lineCount}`);
  }

  const hudFacade = fs.readFileSync(path.resolve(process.cwd(), 'src/styles/hud.css'), 'utf8');
  assert.ok(hudFacade.includes('./hudTop.css') && hudFacade.includes('./hudOverlays.css') && hudFacade.includes('./hudControls.css'));
  assert.equal(typeof combatSystem.handleEnemyDeath, 'function');
  assert.equal(typeof combatSystem.damagePlayer, 'function');
  assert.equal(typeof combatSystem.doAttack, 'function');
});
