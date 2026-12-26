import test from 'node:test';
import assert from 'node:assert/strict';
import { animeLightUniforms, setAnimeRainWetness } from '../src/core/animeShader.js';
import { JOSEON_CINEMA_SHADER } from '../src/core/postFx.js';
import {
  getSceneGraphicsState,
  overworldGroup,
  setCinemaDof,
  setPhotoGradeMode,
  setStormLightning,
  triggerImpactBurst
} from '../src/core/scene.js';
import {
  clearTransientVfx,
  getActiveGroundDecals,
  getWeaponTrailState,
  spawnGroundDecal,
  updateSlashVfx,
  updateWeaponTrail
} from '../src/combat/vfx.js';
import { createJoseonCharacter, setCharacterExpression } from '../src/models/characterBuilder.js';
import { TEX } from '../src/world/textures.js';
import {
  buildFoliageAndTrees,
  getGrassBenders,
  pulseGrassShockwave,
  updateGrassBenders
} from '../src/world/terrain/foliageNature.js';
import {
  buildTerrain,
  getWaterRippleBuffer,
  pushWaterRipple,
  terrainFxUniforms,
  updateGroundAndWater
} from '../src/world/terrain/groundWater.js';
import {
  buildWeatherSystem,
  getLightningLevel,
  setWeatherMode,
  triggerStormLightning,
  updateWeather
} from '../src/world/weather.js';

test('Wave 6 PBR textures export all 68 DataTextures including 6 botanical foliage cards & combat impact decals', () => {
  const keys = Object.keys(TEX);
  assert.ok(keys.length >= 68, `Expected >= 68 textures, got ${keys.length}`);
  for (const name of [
    'leafCardPine',
    'leafCardBlossom',
    'leafCardBamboo',
    'decalFrost',
    'decalScorch',
    'decalCrack',
    'giwaNormal',
    'armorScaleNormal',
    'cobbleNormal',
    'dungeonFloorNormal'
  ]) {
    assert.ok(TEX[name]?.isTexture, `TEX.${name} must be a valid Three.js Texture`);
  }
});

test('JOSEON_CINEMA_SHADER & scene.js drive GPU Photo Grades, Bokeh DoF, Radial Impact Speed-Lines & Storm Lightning', () => {
  assert.ok(JOSEON_CINEMA_SHADER.fragmentShader.includes('uPhotoFilter'), 'Cinema shader must expose uPhotoFilter');
  assert.ok(JOSEON_CINEMA_SHADER.fragmentShader.includes('uImpactPulse'), 'Cinema shader must expose radial speed-line uImpactPulse');
  assert.ok(JOSEON_CINEMA_SHADER.fragmentShader.includes('uDofAmount'), 'Cinema shader must expose uDofAmount');

  setPhotoGradeMode('golden');
  assert.equal(getSceneGraphicsState().photoFilterMode, 'golden');
  setPhotoGradeMode('sumukhwa');
  assert.equal(getSceneGraphicsState().photoFilterMode, 'sumukhwa');
  setPhotoGradeMode('natural');
  assert.equal(getSceneGraphicsState().photoFilterMode, 'natural');

  setCinemaDof(0.52);
  assert.ok(Math.abs(getSceneGraphicsState().dofTarget - 0.52) < 1e-4);
  setCinemaDof(0);

  triggerImpactBurst(0.95, 0xfbbf24);
  assert.ok(getSceneGraphicsState().impactPulse >= 0.9);

  setStormLightning(0.85);
  assert.ok(Math.abs(getSceneGraphicsState().lightning - 0.85) < 1e-4);
  setStormLightning(0);
});

test('Bathymetric Miryang River bakes aWaterDepth, records 8-slot GPU water ripples & syncs rain puddle wetness', () => {
  buildTerrain();
  buildWeatherSystem();
  let riverMesh = null;
  overworldGroup.traverse((obj) => {
    if (obj.isMesh && obj.geometry?.attributes?.aWaterDepth) {
      riverMesh = obj;
    }
  });
  assert.ok(riverMesh, 'Miryang River must bake aWaterDepth vertex attribute for Beer-Lambert depth & shore foam');

  const depthAttr = riverMesh.geometry.attributes.aWaterDepth;
  let maxDepth = 0;
  for (let i = 0; i < depthAttr.count; i++) {
    maxDepth = Math.max(maxDepth, depthAttr.getX(i));
  }
  assert.ok(maxDepth > 0.6, `River channel must have real bathymetric depth (got maxDepth=${maxDepth})`);

  pushWaterRipple(-22.5, 4.0, 1.25);
  const buf = getWaterRippleBuffer();
  assert.equal(buf.length, 8);
  assert.ok(buf.some((v) => Math.abs(v.x + 22.5) < 0.01 && Math.abs(v.y - 4.0) < 0.01 && v.w > 1.0));

  setWeatherMode('rain');
  updateWeather(2.0, 4.0);
  updateGroundAndWater(0.2);
  assert.ok(terrainFxUniforms.uRainWetness.value > 0.1, 'Rain weather must elevate terrain rainWetness');
  assert.ok(animeLightUniforms.uRainWetness.value > 0.1, 'Anime shader rain wetness must stay synced with weather');
  setWeatherMode('clear');
  setAnimeRainWetness(0);
});

test('Interactive meadow grass parts around Player, Companion & Combat Shockwaves while canopies use painted leaf cards', () => {
  buildFoliageAndTrees();
  updateGrassBenders(0.05, 12.5, -8.25, 14.0, -7.0);
  pulseGrassShockwave(10.0, -5.0, 5.2, 1.7);
  const benders = getGrassBenders();
  assert.equal(benders.length, 4);
  assert.ok(Math.abs(benders[0].x - 12.5) < 0.01 && Math.abs(benders[0].y + 8.25) < 0.01, 'Slot 0 must track player');
  assert.ok(Math.abs(benders[1].x - 14.0) < 0.01 && Math.abs(benders[1].y + 7.0) < 0.01, 'Slot 1 must track companion');
  assert.ok(Math.abs(benders[2].x - 10.0) < 0.01 && benders[2].w > 1.0, 'Slot 2 must hold combat shockwave');

  // Decay shockwave smoothly over time
  updateGrassBenders(1.5, 12.5, -8.25, 14.0, -7.0);
  assert.ok(getGrassBenders()[2].w < 0.1, 'Grass shockwave should decay cleanly after burst');

  // Verify painted alpha-cutout botanical foliage cards exist on overworld canopies
  let paintedCanopyMeshes = 0;
  overworldGroup.traverse((obj) => {
    if (
      obj.isMesh &&
      obj.material &&
      (obj.material.map === TEX.leafCardPine ||
        obj.material.map === TEX.leafCardBlossom ||
        obj.material.map === TEX.leafCardBamboo)
    ) {
      paintedCanopyMeshes++;
    }
  });
  assert.ok(paintedCanopyMeshes >= 3, `Expected painted leaf cards across Pine/Cherry/Bamboo canopies (got ${paintedCanopyMeshes})`);
});

test('Volumetric 3D weather storm lightning flashes & hero characters support 5 expressive facial moods + eye gaze', () => {
  buildWeatherSystem();
  triggerStormLightning(1.0);
  assert.ok(getLightningLevel() >= 0.9, 'triggerStormLightning should spike lightning intensity');
  updateWeather(0.6, 1.0);
  assert.ok(getLightningLevel() < 0.4, 'Lightning intensity must decay rapidly after double-flash');

  const heroRig = createJoseonCharacter({ coat: 0x2c6660, trim: 0xf0e2c8, multiWeapon: true });
  assert.ok(heroRig.mouth && heroRig.eyeGazeGrp && heroRig.leftBrowPivot && heroRig.rightBrowPivot);

  for (const mood of ['calm', 'combat', 'wince', 'joy', 'awe']) {
    setCharacterExpression(heroRig, mood, 0.8, -0.4);
    assert.equal(heroRig.expressionMood, mood);
  }
  assert.ok(heroRig.eyeGazeGrp.position.x > 0.005, 'Positive gazeX must shift anime irises right');
  assert.ok(heroRig.eyeGazeGrp.position.y < -0.001, 'Negative gazeY must shift anime irises down');
});

test('Live GPU weapon-tip ribbon trails track active strikes & 16-slot ground impact decals spawn, fade & clear cleanly', () => {
  const heroRig = createJoseonCharacter({ coat: 0x2c6660, trim: 0xf0e2c8, multiWeapon: true });
  heroRig.root.position.set(0, 0, 0);
  heroRig.root.updateMatrixWorld(true);

  clearTransientVfx();
  updateWeaponTrail(heroRig, 0.016, true, 0x7ee0c3, 'hwando');
  heroRig.root.rotation.y = 0.65;
  heroRig.root.updateMatrixWorld(true);
  updateWeaponTrail(heroRig, 0.02, true, 0x7ee0c3, 'hwando');
  const activeTrail = getWeaponTrailState();
  assert.equal(activeTrail.visible, true);
  assert.ok(activeTrail.sampleCount >= 3);
  assert.ok(activeTrail.opacity > 0.2);

  // Fade ribbon trail out cleanly when attack ends
  for (let i = 0; i < 15; i++) updateWeaponTrail(heroRig, 0.03, false, 0x7ee0c3, 'hwando');
  assert.equal(getWeaponTrailState().visible, false);

  // Spawn Frost, Scorch & Crack persistent ground decals + test ring wrap & fade-out
  spawnGroundDecal(2, 18, 'frost', 3.2);
  spawnGroundDecal(4, 18, 'scorch', 3.4);
  spawnGroundDecal(6, 18, 'crack', 2.6);
  const afterSpawn = getActiveGroundDecals();
  assert.equal(afterSpawn.active, 3);
  assert.equal(afterSpawn.poolSize, 16);
  assert.deepEqual(afterSpawn.kinds, ['frost', 'scorch', 'crack']);

  // Advance 12s -> all decals dissolve cleanly without leaking
  updateSlashVfx(12.0);
  assert.equal(getActiveGroundDecals().active, 0);

  // Clear transient VFX hides active decals immediately
  spawnGroundDecal(0, 20, 'scorch', 3.0);
  assert.equal(getActiveGroundDecals().active, 1);
  clearTransientVfx();
  assert.equal(getActiveGroundDecals().active, 0);
});
