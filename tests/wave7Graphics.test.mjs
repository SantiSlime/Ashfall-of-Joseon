import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

test('Wave 7 Sumukhwa textures export all 71 DataTextures incl. brushSlash, brushInkSplatter & hanbokFoldNormal', async () => {
  const { TEX } = await import('../src/world/textures.js');
  const keys = Object.keys(TEX);
  assert.ok(keys.length >= 71, `Expected >= 71 procedural textures, got ${keys.length}`);
  for (const name of ['brushSlash', 'brushInkSplatter', 'hanbokFoldNormal']) {
    const tex = TEX[name];
    assert.ok(tex && tex.isTexture, `TEX.${name} should be a Three.js Texture`);
    assert.ok(tex.image && tex.image.width >= 1, `TEX.${name} should carry valid GPU texture data`);
  }
  const src = fs.readFileSync(path.join(ROOT, 'src/world/textures/organicTextures.js'), 'utf8');
  assert.ok(src.includes('hanbokFoldNormal'), 'organicTextures.js should build 512px hanbokFoldNormal');
});

test('12-slot Dynamic Shader Local Light Engine streams nearest overworld/dungeon lights + transient flashes', async () => {
  const {
    MAX_LOCAL_LIGHTS,
    clearDungeonLocalLights,
    getLocalLightStats,
    localLightUniforms,
    registerStaticLocalLight,
    spawnTransientLight,
    updateLocalLights
  } = await import('../src/core/localLights.js');

  assert.equal(MAX_LOCAL_LIGHTS, 12);
  registerStaticLocalLight({ x: 2, y: 2.5, z: 22, color: 0xffb347, radius: 14, intensity: 1.4, nightOnly: true });
  registerStaticLocalLight({ x: 0, y: 2.8, z: -10, color: 0xf97316, radius: 15, intensity: 1.5, nightOnly: false, dungeonOnly: true });
  spawnTransientLight(1, 1.5, 21, 0x38bdf8, 12, 2.2, 0.35);

  updateLocalLights(0.016, 0, 22, 0.9, false);
  assert.ok(localLightUniforms.uLocalLightCount.value >= 2, 'Overworld night should stream static lantern + transient combat flash');

  const statsBefore = getLocalLightStats();
  assert.ok(statsBefore.staticCount >= 2 && statsBefore.transientCount >= 1);

  updateLocalLights(0.016, 0, -10, 0.0, true);
  assert.ok(localLightUniforms.uLocalLightCount.value >= 1, 'Dungeon mode should stream dungeonOnly static lights');

  clearDungeonLocalLights();
  updateLocalLights(0.5, 0, -10, 0.0, true);
  assert.equal(localLightUniforms.uLocalLightCount.value, 0, 'clearDungeonLocalLights + transient expiry should yield 0 dungeon lights');
});

test('2-Cascade Shadows, Real-Depth GTAO/DoF & Sumukhwa Ink Freeze-Flash wire cleanly in scene.js & postFx.js', async () => {
  const { JOSEON_CINEMA_SHADER } = await import('../src/core/postFx.js');
  const sceneMod = await import('../src/core/scene.js');
  const {
    getSceneGraphicsState,
    setCinemaFocusDistance,
    triggerInkFreezeFrame
  } = sceneMod;

  assert.ok('farSunLight' in sceneMod, 'scene.js should export farSunLight second shadow cascade');
  assert.ok(JOSEON_CINEMA_SHADER.uniforms.tSceneDepth, 'Cinema shader should declare tSceneDepth uniform');
  assert.ok(JOSEON_CINEMA_SHADER.uniforms.uUseRealDepth, 'Cinema shader should declare uUseRealDepth uniform');
  assert.ok(JOSEON_CINEMA_SHADER.uniforms.uFocusDepth, 'Cinema shader should declare uFocusDepth uniform');
  assert.ok(JOSEON_CINEMA_SHADER.uniforms.uInkFreeze, 'Cinema shader should declare uInkFreeze uniform');
  assert.ok(JOSEON_CINEMA_SHADER.fragmentShader.includes('readLinearDepth'), 'Cinema shader should linearize depth for GTAO/DoF');
  assert.ok(JOSEON_CINEMA_SHADER.fragmentShader.includes('uInkFreeze'), 'Cinema shader should evaluate Ink Freeze-Flash');

  setCinemaFocusDistance(4.4);
  triggerInkFreezeFrame(0.95);
  const gfx = getSceneGraphicsState();
  assert.equal(gfx.shadowRes, 2048, 'Near shadow cascade should target 2048px');
  assert.equal(gfx.farShadowRes, 1024, 'Far shadow cascade should target 1024px');
  assert.ok(gfx.farShadowSpan >= 80, 'Far shadow cascade span should cover >=80m horizon');
  assert.equal(gfx.planarWater, true, 'Planar water reflection should be enabled in High overworld');
  assert.equal(gfx.focusDepth, 4.4);
  assert.ok(gfx.inkFreeze >= 0.9, 'triggerInkFreezeFrame should elevate inkFreeze strength');
});

test('Planar Water Reflection & Flow-Mapped Terrain Atmosphere expose clean GPU uniforms & state', async () => {
  const {
    getWaterReflectionState,
    planarReflUniforms,
    setWaterMeshRef
  } = await import('../src/core/waterReflection.js');
  const { terrainFxUniforms, updateGroundAndWater } = await import('../src/world/terrain/groundWater.js');

  const dummyWater = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial());
  setWaterMeshRef(dummyWater);
  assert.ok(planarReflUniforms.uPlanarMatrix.value.isMatrix4, 'planarReflUniforms.uPlanarMatrix should be a Matrix4');
  assert.equal(getWaterReflectionState().hasWaterMesh, true);
  setWaterMeshRef(null);

  updateGroundAndWater(0.05);
  assert.ok(terrainFxUniforms.uCloudShadowMix.value > 0.1, 'Cloud shadow mix uniform should stay active');
  assert.ok(terrainFxUniforms.uValleyMist.value > 0.1, 'Height-stratified valley mist uniform should stay active');
});

test('Parallax Changhoji Windows, Instanced Village Lanterns, Micro-Props & Roof-Eave Rain Drips build cleanly', async () => {
  const {
    applyChanghojiParallaxShader,
    getHanokMats,
    hanokEaveDripPoints
  } = await import('../src/world/landmarks/shared.js');
  const { addHanok } = await import('../src/world/landmarks/hanokBuilder.js');
  const { buildInstancedVillageLanterns, buildVillageMicroProps } = await import('../src/world/landmarks/villageProps.js');
  const { buildWeatherSystem, updateWeather } = await import('../src/world/weather.js');
  const { effectsGroup } = await import('../src/core/scene.js');
  const { state } = await import('../src/core/state.js');

  const hanokMats = getHanokMats();
  assert.equal(hanokMats.winMat.userData?._changhojiParallax, true, 'Hanok Changhoji windows should bind parallax shader');
  const customWin = applyChanghojiParallaxShader(new THREE.MeshStandardMaterial());
  assert.equal(customWin.userData._changhojiParallax, true);

  const beforeEaves = hanokEaveDripPoints.length;
  addHanok(0, 18, 6, 4.5, 3.2, 0, false);
  assert.ok(hanokEaveDripPoints.length > beforeEaves, 'Village Hanok should register roof-eave drip points');

  const lanternsGrp = buildInstancedVillageLanterns();
  let instCount = 0;
  lanternsGrp.traverse((o) => {
    if (o.isInstancedMesh) instCount++;
  });
  assert.equal(instCount, 3, 'Instanced Village Lanterns should batch into strictly 3 InstancedMesh draw calls');

  const propsGrp = buildVillageMicroProps();
  assert.ok(propsGrp.children.length >= 1, 'Village micro-props (chili mats, firewood, border stones) should populate');

  buildWeatherSystem();
  state.weather = 'rain';
  updateWeather(2.0, { x: 0, y: 1, z: 22 });
  let weatherInstMeshes = 0;
  effectsGroup.traverse((o) => {
    if (o.isInstancedMesh) weatherInstMeshes++;
  });
  assert.ok(weatherInstMeshes >= 4, 'Weather system should mount splashes, eave drips, maple leaves & ash flakes');
  state.weather = 'clear';
});

test('Hero SkinnedMesh Torso, 512px Fold Normals, Forehead Bangs & Dialogue Lip-Sync animate cleanly', async () => {
  const { createJoseonCharacter, updateCharacterLipSync } = await import('../src/models/characterBuilder.js');
  const { updateRigClothAndSprings } = await import('../src/core/clothPhysics.js');
  const { TEX } = await import('../src/world/textures.js');

  const hero = createJoseonCharacter({
    coat: 0x2a4563,
    trim: 0xd9ae59,
    pants: 0x1b222c,
    hair: 0x161820,
    skin: 0xf4cfb5,
    lowDetail: false
  });
  assert.ok(hero.skinnedTorso && hero.skinnedTorso.isSkinnedMesh, 'Hero rig should mount smooth-weighted SkinnedMesh torso');
  assert.ok(hero.pelvisBone && hero.spineBone, 'Hero rig should expose pelvisBone & spineBone');
  assert.ok(hero.hairBangsPivot, 'Hero rig should mount wind-fluttering forehead bangs pivot');
  assert.ok(hero.emotionSparkPivot, 'Hero rig should mount stylized anime determination spark');
  assert.equal(hero.skinnedTorso.material.normalMap, TEX.hanbokFoldNormal, 'Hero Hanbok should bind 512px fold normal map');

  hero.chestPivot.rotation.set(0.18, -0.24, 0.08);
  updateRigClothAndSprings(hero, 0.016, { speed: 1.0, swirl: 0.3, impulse: 0.5, stridePhase: 1.2, time: 1.0 });
  assert.ok(Math.abs(hero.spineBone.rotation.y - hero.chestPivot.rotation.y) < 1e-4, 'spineBone should track chestPivot twist');

  updateCharacterLipSync(hero, 0.08, true);
  assert.ok(hero.mouth.scale.y > 1.05, 'Active lip-sync should open mouth on speech syllable');
  updateCharacterLipSync(hero, 0.25, false);
  assert.equal(hero.mouth.scale.y, 1.0, 'Silent lip-sync should relax mouth back to resting scale');
});

test('Sumukhwa Brush Slashes, 24-Slot Footprints & Boss Arena Phase Transformations spawn, update & clear cleanly', async () => {
  const { buildCrescentRibbonGeo } = await import('../src/combat/vfx/shared.js');
  const {
    clearWeaponTrailAndDecals,
    getActiveFootprints,
    getWeaponTrailState,
    spawnFootprintDecal,
    updateSlashVfx,
    updateWeaponTrail
  } = await import('../src/combat/vfx.js');
  const { createPlayerRig } = await import('../src/models/characterBuilder.js');
  const {
    checkBossPhaseTransition,
    clearBossArenaEffects,
    getBossArenaEffectsCount,
    updateBossArenaEffects
  } = await import('../src/bosses/bossPhases.js');

  const crescent = buildCrescentRibbonGeo(1.0, 2.0, Math.PI, 12);
  assert.ok(crescent.attributes.uv, 'Crescent slash ribbon should include UVs for TEX.brushSlash');
  crescent.dispose();

  const pRig = createPlayerRig();
  pRig.root.updateMatrixWorld(true);
  updateWeaponTrail(pRig, 0.016, true, 0x38bdf8, 'hwando');
  assert.equal(getWeaponTrailState().brushTextured, true, 'Live weapon trail should sample TEX.brushSlash');

  clearWeaponTrailAndDecals();
  spawnFootprintDecal(0, 22, 0.4, true, true);
  spawnFootprintDecal(0.3, 21.4, 0.4, false, false);
  assert.equal(getActiveFootprints().active, 2, 'Two footsteps should populate the 24-slot footprint pool');
  updateSlashVfx(8.0);
  assert.equal(getActiveFootprints().active, 0, 'Footprints should fade out and hide after lifetime expires');

  clearBossArenaEffects();
  const kilnBoss = {
    id: 'boss_kiln',
    name: 'The Kiln Warden',
    bossType: 'kiln',
    isBoss: true,
    phase: 1,
    hp: 400,
    maxHp: 1000,
    atk: 40,
    x: 62,
    y: 0,
    z: -48,
    isDungeon: false,
    rig: { auraRing: { visible: false, material: null } }
  };
  checkBossPhaseTransition(kilnBoss);
  assert.equal(kilnBoss.phase, 2);
  assert.ok(getBossArenaEffectsCount() >= 1, 'Kiln Warden Phase II should spawn magma floor veins');

  const censerBoss = {
    id: 'boss_censer',
    name: 'Lord of the Eternal Censer',
    bossType: 'censer',
    isBoss: true,
    phase: 2,
    hp: 200,
    maxHp: 1000,
    atk: 50,
    x: 0,
    y: 0,
    z: -118,
    isDungeon: false,
    rig: { auraRing: { visible: true, material: null } }
  };
  checkBossPhaseTransition(censerBoss);
  assert.equal(censerBoss.phase, 3);
  assert.ok(getBossArenaEffectsCount() >= 2, 'Eternal Censer Phase III should spawn overhead ash-vortex eclipse');
  updateBossArenaEffects(0.1);
  clearBossArenaEffects();
  assert.equal(getBossArenaEffectsCount(), 0, 'clearBossArenaEffects should dispose all arena shift meshes');
});

test('Wave 7 modular splits exist cleanly and stay strictly under 800 lines per module', () => {
  const files = [
    'src/core/localLights.js',
    'src/core/waterReflection.js',
    'src/world/landmarks/shared.js',
    'src/world/landmarks/hanokBuilder.js',
    'src/world/landmarks/villageProps.js',
    'src/models/character/skinnedMeshes.js',
    'src/models/playerAnimator.js',
    'src/dungeons/vaultGeometry.js',
    'src/dungeons/dungeonSystem.js',
    'src/combat/enemyPool.js',
    'src/combat/enemies.js',
    'src/main.js'
  ];
  for (const rel of files) {
    const abs = path.join(ROOT, rel);
    assert.ok(fs.existsSync(abs), `Missing Wave 7 module: ${rel}`);
    const lines = fs.readFileSync(abs, 'utf8').split('\n').length;
    assert.ok(lines < 800, `${rel} should stay under 800 lines (got ${lines})`);
  }
});
