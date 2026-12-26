import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import * as THREE from 'three';

import {
  COMBO_TIERS,
  getComboGoldMultiplier,
  getComboQiMultiplier,
  getComboState,
  penalizeComboOnPlayerHit,
  recordComboEvent,
  resetComboRank,
  updateComboRank
} from '../src/combat/comboRank.js';
import { buildEnemies, overworldEnemies, syncPrologueDummy } from '../src/combat/enemies.js';
import {
  getSparringMode,
  getSparringTrialState,
  recordSparringHit,
  recordSparringParry,
  registerSparringDummySync,
  SPARRING_MODES,
  startSparringTrial,
  stopSparringTrial,
  updateSparringTrial
} from '../src/combat/sparringTrial.js';
import { getMaterialPoolStats, getSharedGeometry, getSharedMaterial } from '../src/core/materialPool.js';
import { state } from '../src/core/state.js';
import { createJoseonCharacter } from '../src/models/characterBuilder.js';
import {
  cyclePhotoFilter,
  PHOTO_FILTERS,
  setPhotoStudioFilter,
  setPhotoStudioFov,
  setPhotoStudioTime,
  togglePhotoMode,
  togglePhotoStudioUi
} from '../src/ui/hud.js';
import { TEX } from '../src/world/textures.js';

function countRigTris(root) {
  let tris = 0;
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const g = o.geometry;
    tris += g.index ? g.index.count / 3 : g.attributes.position ? g.attributes.position.count / 3 : 0;
  });
  return Math.round(tris);
}

test('Material & geometry pool deduplicates shared GPU resources and marks _shared protection', () => {
  const before = getMaterialPoolStats();
  const m1 = getSharedMaterial('test_pool_mat', () => new THREE.MeshBasicMaterial({ color: 0x123456 }));
  const m2 = getSharedMaterial('test_pool_mat', () => new THREE.MeshBasicMaterial({ color: 0x654321 }));
  assert.equal(m1, m2, 'Same key must return identical pooled Material reference');
  assert.equal(m1.userData._shared, true, 'Pooled Material must be protected with _shared = true');

  const g1 = getSharedGeometry('test_pool_geo', () => new THREE.BoxGeometry(1, 1, 1));
  const g2 = getSharedGeometry('test_pool_geo', () => new THREE.SphereGeometry(1, 6, 6));
  assert.equal(g1, g2, 'Same key must return identical pooled BufferGeometry reference');
  assert.equal(g1.userData._shared, true, 'Pooled Geometry must be protected with _shared = true');

  const after = getMaterialPoolStats();
  assert.ok(after.materialHits > before.materialHits);
  assert.ok(after.geometryHits > before.geometryHits);
});

test('Two-tier lowDetail character geometry cuts triangle count by >65% while preserving joints & GPU cloth', () => {
  const highM = createJoseonCharacter({ coat: 0x2b3a4a, trim: 0xd9ae59, hat: 'gat' });
  const lowM = createJoseonCharacter({ coat: 0x2b3a4a, trim: 0xd9ae59, hat: 'gat', lowDetail: true });
  const hiTris = countRigTris(highM.root);
  const loTris = countRigTris(lowM.root);
  assert.ok(loTris < hiTris * 0.35, `Expected lowDetail male tris (${loTris}) < 35% of highDetail (${hiTris})`);
  assert.ok(lowM.chestPivot && lowM.leftForearm && lowM.rightWrist && lowM.clothFlowCoatMat);

  const highF = createJoseonCharacter({ coat: 0x4fa890, trim: 0xf0e2c8, skirt: true });
  const lowF = createJoseonCharacter({ coat: 0x4fa890, trim: 0xf0e2c8, skirt: true, lowDetail: true });
  assert.ok(countRigTris(lowF.root) < countRigTris(highF.root) * 0.35, 'Expected lowDetail Chima rig < 35% of highDetail');
});

test('Joseon Martial Combo Rank meter escalates C -> B -> A -> S, rewards variety, scales Qi/Gold & decays cleanly', () => {
  resetComboRank();
  assert.equal(COMBO_TIERS.length, 5);
  assert.equal(getComboQiMultiplier(), 1.0);
  assert.equal(getComboGoldMultiplier(), 1.0);

  // Build variety chain across multiple combat verbs to reach S · 무쌍
  const sequence = ['hit', 'crit', 'parry', 'taeguk', 'shadowstep', 'execute', 'parry_chain', 'skill', 'ultimate', 'ally', 'taeguk', 'parry'];
  for (const kind of sequence) recordComboEvent(kind);
  const peak = getComboState();
  assert.equal(peak.active, true);
  assert.equal(peak.tier.grade, 'S');
  assert.equal(peak.tier.kr, '무쌍');
  assert.ok(getComboQiMultiplier() >= 1.38, 'S rank should boost Qi gain >= 1.38x');
  assert.ok(getComboGoldMultiplier() >= 1.35, 'S rank should boost Gold >= 1.35x');

  // Taking damage penalizes score without wiping a huge streak instantly
  const beforeScore = peak.score;
  penalizeComboOnPlayerHit();
  const afterHit = getComboState();
  assert.ok(afterHit.score < beforeScore, 'Player hit should penalize combo score');

  // Letting timer expire clears combo cleanly
  updateComboRank(6.0);
  const decayed = getComboState();
  assert.equal(decayed.active, false);
  assert.equal(decayed.hits, 0);
  assert.equal(getComboQiMultiplier(), 1.0);
});

test('Interactive Photo Mode Studio tunes Time, FOV, Filters, Hide UI and resets cleanly on exit', () => {
  state.started = true;
  assert.equal(PHOTO_FILTERS.length, 3);
  togglePhotoMode(true);
  assert.equal(state.photoMode, true);

  setPhotoStudioTime(18.5);
  assert.equal(state.timeOfDay, 18.5);

  setPhotoStudioFov(64);
  assert.equal(state.photoStudio.fov, 64);
  setPhotoStudioFov(120); // clamps to 74
  assert.equal(state.photoStudio.fov, 74);

  setPhotoStudioFilter('sumukhwa');
  assert.equal(state.photoStudio.filter, 'sumukhwa');
  cyclePhotoFilter(1);
  assert.equal(state.photoStudio.filter, 'natural');

  togglePhotoStudioUi(true);
  assert.equal(state.photoStudio.uiHidden, true);

  togglePhotoMode(false);
  assert.equal(state.photoMode, false);
  assert.equal(state.photoStudio.fov, 46);
  assert.equal(state.photoStudio.filter, 'natural');
  assert.equal(state.photoStudio.uiHidden, false);
});

test('Sparring Trial supports 3 modes (standard, shielded, parry_chain), toggles 3D Bangpae shield & saves per-mode bests', () => {
  if (overworldEnemies.length === 0) buildEnemies();
  registerSparringDummySync(syncPrologueDummy);
  const dummy = overworldEnemies.find((e) => e.isDummy);
  assert.ok(dummy && dummy.rig.dummyShield, 'Sparring dummy must have toggleable 3D dummyShield');
  assert.deepEqual(Object.keys(SPARRING_MODES).sort(), ['parry_chain', 'shielded', 'standard']);

  // Shielded mode raises visual Bangpae shield and enables frontal blocking
  startSparringTrial(10, 'shielded');
  assert.equal(getSparringMode(), 'shielded');
  assert.equal(dummy.hasShield, true);
  assert.equal(dummy.rig.dummyShield.visible, true);
  recordSparringHit(450, true, false);
  updateSparringTrial(10.1); // completes 10s trial
  assert.ok((state.sparringBestByMode?.shielded?.dps || 0) >= 40);

  // Parry-chain mode lowers shield and tracks parry count
  startSparringTrial(10, 'parry_chain');
  assert.equal(getSparringMode(), 'parry_chain');
  assert.equal(dummy.hasShield, false);
  assert.equal(dummy.rig.dummyShield.visible, false);
  recordSparringParry();
  recordSparringParry();
  recordSparringParry();
  assert.equal(getSparringTrialState().parries, 3);
  stopSparringTrial(true);
  assert.ok((state.sparringBestByMode?.parry_chain?.parries || 0) >= 3);
});

test('Wave 4 modular splits (character/* and textures/*) and narrative-chunk Vite config are intact', () => {
  const required = [
    'src/core/materialPool.js',
    'src/combat/comboRank.js',
    'src/models/character/sharedGeos.js',
    'src/models/character/weaponsAndGear.js',
    'src/models/character/rigBuilder.js',
    'src/world/textures/core.js',
    'src/world/textures/archTextures.js',
    'src/world/textures/organicTextures.js'
  ];
  for (const rel of required) {
    assert.ok(fs.existsSync(path.resolve(process.cwd(), rel)), `Missing Wave 4 module: ${rel}`);
  }
  assert.ok(Object.keys(TEX).length >= 68, `TEX facade must export >= 68 procedural textures (got ${Object.keys(TEX).length})`);
  const viteCfg = fs.readFileSync(path.resolve(process.cwd(), 'vite.config.js'), 'utf8');
  assert.ok(viteCfg.includes("'narrative-chunk'"), 'vite.config.js must isolate narrative-chunk');
});
