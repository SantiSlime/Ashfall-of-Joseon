import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Minimal localStorage stub for headless Node tests
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear()
};

const { mergeStaticGroupByMaterial } = await import('../src/world/geoMerge.js');
const { computeStereoPan } = await import('../src/core/audio.js');
const { getRegionMusicProfile } = await import('../src/core/music.js');
const { getFollowingCompanionId, isCompanionFollowerEnabled, state } = await import('../src/core/state.js');
const { getWeatherBlend, stepWeatherWeights } = await import('../src/world/weather.js');
const {
  getSparringTrialState,
  isSparringTrialActive,
  recordSparringHit,
  recordSparringParry,
  startSparringTrial,
  stopSparringTrial,
  updateSparringTrial
} = await import('../src/combat/sparringTrial.js');

test('mergeStaticGroupByMaterial consolidates shared-material static meshes while preserving dynamic & cloth-flow meshes', () => {
  const root = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x888888 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x664422 });
  const clothMat = new THREE.MeshStandardMaterial({ color: 0xaa2222 });
  clothMat.userData._clothHandle = { fake: true };

  // 6 static stone boxes + 4 static wood cylinders -> should merge into 2 draw calls!
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), stoneMat);
    m.position.set(i * 2, 0.5, 0);
    m.castShadow = true;
    root.add(m);
  }
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 2, 8), woodMat);
    m.position.set(i * 2, 1, 3);
    root.add(m);
  }

  // 1 dynamic flame mesh sharing stoneMat (must NOT be merged!)
  const dyn = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), stoneMat);
  dyn.userData.dynamic = true;
  root.add(dyn);

  // 2 GPU cloth-flow meshes (must NOT be merged!)
  for (let i = 0; i < 2; i++) {
    const cm = new THREE.Mesh(new THREE.PlaneGeometry(1, 2), clothMat);
    cm.position.set(i, 2, 0);
    root.add(cm);
  }

  const res = mergeStaticGroupByMaterial(root);
  assert.equal(res.mergedBuckets, 2);
  assert.equal(res.mergedDrawCallsSaved, 8);
  assert.ok(root.children.includes(dyn), 'Dynamic mesh must stay untouched');
  const clothRemaining = root.children.filter((c) => c.material === clothMat);
  assert.equal(clothRemaining.length, 2, 'GPU cloth-flow meshes must stay separate');
});

test('Weather cross-fade interpolates smoothly over ~3.5s and tracks rainWetness gradually', () => {
  state.weather = 'clear';
  for (let i = 0; i < 12; i++) stepWeatherWeights(0.5, 'clear');
  assert.ok(getWeatherBlend().clear > 0.98);
  assert.ok(getWeatherBlend().rainWetness < 0.15);

  // Mid-transition to rain after 1.5s should be blended (neither 0 nor 1!)
  stepWeatherWeights(1.5, 'rain');
  const mid = getWeatherBlend();
  assert.ok(mid.rain > 0.2 && mid.rain < 0.8, `Expected smooth mid-transition rain weight, got ${mid.rain}`);
  assert.ok(mid.clear > 0.2 && mid.clear < 0.8, `Expected smooth mid-transition clear weight, got ${mid.clear}`);
  const sum = mid.clear + mid.rain + mid.autumn + mid.ashstorm;
  assert.ok(Math.abs(sum - 1) < 1e-3, `Weather weights must remain normalized (got ${sum})`);

  // Complete transition to rain
  for (let i = 0; i < 8; i++) stepWeatherWeights(0.6, 'rain');
  const fullRain = getWeatherBlend();
  assert.ok(fullRain.rain > 0.98 && fullRain.rainWetness > 0.55);
});

test('Regional Joseon musical motifs cover all 4 realms and directional stereo panning maps camera space accurately', () => {
  const miryang = getRegionMusicProfile('Miryang Village');
  const bamboo = getRegionMusicProfile('Whispering Bamboo Woods');
  const palace = getRegionMusicProfile('Gyeongbok Palace');
  const kilns = getRegionMusicProfile('The Sunken Kiln Ruins');
  const sanctum = getRegionMusicProfile('Sanctum of the Eternal Censer');

  assert.equal(miryang.id, 'miryang');
  assert.equal(bamboo.id, 'bamboo');
  assert.equal(palace.id, 'palace');
  assert.equal(kilns.id, 'kilns');
  assert.equal(sanctum.id, 'kilns');
  assert.equal(new Set([miryang.beatDur, bamboo.beatDur, palace.beatDur, kilns.beatDur]).size, 4);

  // At camYaw = 0 (facing North / -Z), +X East is right ear (+1) and -X West is left ear (-1)
  assert.ok(computeStereoPan(10, 0, 0, 0, 0) > 0.99);
  assert.ok(computeStereoPan(-10, 0, 0, 0, 0) < -0.99);
  assert.ok(Math.abs(computeStereoPan(0, -10, 0, 0, 0)) < 1e-6);

  // At camYaw = PI/2 (facing West / -X), -Z North is right ear (+1)
  assert.ok(computeStereoPan(0, -10, 0, 0, Math.PI / 2) > 0.99);
});

test('3D Companion Field Follower obeys Prologue completion and companionFollow toggle', () => {
  state.started = true;
  state.activeCompanion = 'seoyeon';
  state.settings.companionFollow = true;

  // Held at Miryang stations during Prologue
  state.prologueStep = 2;
  assert.equal(isCompanionFollowerEnabled(), false);
  assert.equal(getFollowingCompanionId(), null);

  // Active post-Prologue
  state.prologueStep = 7;
  assert.equal(isCompanionFollowerEnabled(), true);
  assert.equal(getFollowingCompanionId(), 'seoyeon');

  // Toggleable off in Social/Settings
  state.settings.companionFollow = false;
  assert.equal(getFollowingCompanionId(), null);
  state.settings.companionFollow = true;
});

test('30-second Martial Sparring Trial tracks DPS, Crits, Taeguk Detonations, Parries & persists best DPS', () => {
  state.activeDungeon = null;
  state.sparringBestDps = 0;

  startSparringTrial(10);
  assert.equal(isSparringTrialActive(), true);
  updateSparringTrial(2.0);
  recordSparringHit(120, true, false);
  recordSparringHit(280, false, true);
  recordSparringParry();

  const mid = getSparringTrialState();
  assert.equal(mid.totalDmg, 400);
  assert.equal(mid.crits, 1);
  assert.equal(mid.taeguks, 1);
  assert.equal(mid.parries, 1);
  assert.equal(mid.dps, 200);

  // Complete trial -> records new best DPS and deactivates cleanly
  updateSparringTrial(8.5);
  assert.equal(isSparringTrialActive(), false);
  assert.ok(state.sparringBestDps > 0, 'Expected sparringBestDps to persist on trial completion');
  stopSparringTrial(false);
});

test('Installable iOS PWA manifest, icon SVG, and Service Worker exist with relative GitHub Pages paths', () => {
  const manifestPath = path.join(ROOT, 'public', 'manifest.webmanifest');
  const swPath = path.join(ROOT, 'public', 'sw.js');
  const iconPath = path.join(ROOT, 'public', 'icon-joseon.svg');

  assert.ok(fs.existsSync(manifestPath), 'Missing public/manifest.webmanifest');
  assert.ok(fs.existsSync(swPath), 'Missing public/sw.js');
  assert.ok(fs.existsSync(iconPath), 'Missing public/icon-joseon.svg');

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  assert.ok(manifest.icons[0].src.startsWith('./'));

  const swSrc = fs.readFileSync(swPath, 'utf8');
  assert.ok(swSrc.includes('/assets/') && swSrc.includes('caches.match'));
});

test('Boss Phase II/III transitions summon Ash Incense Urns for Censer Lord and trigger Kiln/Guard arena patterns', async () => {
  const { checkBossPhaseTransition } = await import('../src/bosses/bossPhases.js');
  let summoned = 0;
  const fakeBoss = {
    id: 'boss_censer',
    name: 'Lord of the Eternal Censer',
    isBoss: true,
    bossType: 'censer',
    phase: 1,
    hp: 400,
    maxHp: 1000,
    atk: 30,
    x: 0,
    y: 0,
    z: -120,
    posture: 40,
    rig: { auraRing: { visible: false, material: { color: { setHex() {} } } } }
  };

  checkBossPhaseTransition(fakeBoss, () => {
    summoned++;
  });
  assert.equal(fakeBoss.phase, 2);
  assert.equal(summoned, 1, 'Expected Ash Incense Urns summon on Phase II transition');

  fakeBoss.hp = 200;
  checkBossPhaseTransition(fakeBoss, () => {
    summoned++;
  });
  assert.equal(fakeBoss.phase, 3);
  assert.equal(summoned, 2, 'Expected Ash Incense Urns summon on Phase III transition');
});

test('End-to-end headless boot: Landmarks, Dungeon Vault merge, Companion Follower & all 6 lazy modal chunks load cleanly', async () => {
  const { overworldGroup, dungeonGroup } = await import('../src/core/scene.js');
  const { buildOpenWorldLandmarks } = await import('../src/world/landmarks.js');
  const { enterDungeon, exitDungeon } = await import('../src/dungeons/dungeonSystem.js');
  const { initCompanionFollower, updateCompanionFollower } = await import('../src/models/companionFollower.js');

  buildOpenWorldLandmarks();
  let mergedOverworld = 0;
  let instancedOverworld = 0;
  overworldGroup.traverse((o) => {
    if (o.isInstancedMesh) instancedOverworld++;
    if (o.isMesh && o.userData?._mergedStatic) mergedOverworld++;
  });
  assert.ok(mergedOverworld >= 15, `Expected merged static landmark batches, got ${mergedOverworld}`);
  assert.ok(instancedOverworld >= 3, `Expected instanced Jangdokdae/Pumgyeseok batches, got ${instancedOverworld}`);

  state.started = true;
  state.prologueStep = 7;
  state.storyStep = 12;
  initCompanionFollower();
  updateCompanionFollower(0.05, [], () => {});

  assert.equal(enterDungeon('d_catacombs'), true);
  let dgMeshes = 0;
  let dgMerged = 0;
  dungeonGroup.traverse((o) => {
    if (o.isMesh) {
      dgMeshes++;
      if (o.userData?._mergedStatic) dgMerged++;
    }
  });
  assert.ok(dgMerged >= 10, `Expected >=10 merged static dungeon batches, got ${dgMerged}`);
  assert.ok(dgMeshes <= 80, `Expected consolidated dungeon mesh count <=80 (incl. dynamic flames/banners), got ${dgMeshes}`);
  exitDungeon();

  for (const mod of ['satchelModal.js', 'forgeModal.js', 'socialModal.js', 'journalModal.js', 'mapModal.js', 'settingsModal.js']) {
    const loaded = await import(`../src/ui/modals/${mod}`);
    assert.ok(Object.keys(loaded).length >= 1, `Expected exports from modals/${mod}`);
  }
});
