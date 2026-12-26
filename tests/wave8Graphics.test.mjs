import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

test('Wave 8 detail & FX textures export all 74 GPU DataTextures incl. hairStrandCard, damascusSteelNormal & fireNoise', async () => {
  const { TEX } = await import('../src/world/textures.js');
  const keys = Object.keys(TEX);
  assert.ok(keys.length >= 74, `Expected >= 74 procedural textures, got ${keys.length}`);
  for (const name of ['hairStrandCard', 'damascusSteelNormal', 'fireNoise']) {
    const tex = TEX[name];
    assert.ok(tex && tex.isTexture, `TEX.${name} should be a Three.js Texture`);
    assert.ok(tex.image && tex.image.width >= 1, `TEX.${name} should contain GPU texture image data`);
  }
});

test('Raymarched Volumetric Cloudscapes, Crepuscular God-Rays & SSR Rain Puddles wire cleanly across skyDome, postFx & postPipeline', async () => {
  const { SKY_FRAG } = await import('../src/core/skyDome.js');
  const { JOSEON_CINEMA_SHADER } = await import('../src/core/postFx.js');
  const { getSceneGraphicsState } = await import('../src/core/scene.js');

  assert.ok(SKY_FRAG.includes('sampleVolumetricCloud'), 'skyDome.js should implement volumetric raymarched cumulus cloudscapes');
  assert.ok(SKY_FRAG.includes('hgPhase'), 'skyDome.js should compute Henyey-Greenstein silver-lining phase scattering');
  assert.ok(SKY_FRAG.includes('uCloudCover'), 'skyDome.js should expose dynamic weather cloud coverage uniform');

  assert.ok(JOSEON_CINEMA_SHADER.uniforms.uSunScreenPos, 'JOSEON_CINEMA_SHADER should declare uSunScreenPos');
  assert.ok(JOSEON_CINEMA_SHADER.uniforms.uGodRayStrength, 'JOSEON_CINEMA_SHADER should declare uGodRayStrength');
  assert.ok(JOSEON_CINEMA_SHADER.uniforms.uSsrWetness, 'JOSEON_CINEMA_SHADER should declare uSsrWetness');
  assert.ok(JOSEON_CINEMA_SHADER.fragmentShader.includes('uGodRayStrength'), 'postFx fragmentShader should run Crepuscular God-Ray radial pass');
  assert.ok(JOSEON_CINEMA_SHADER.fragmentShader.includes('uSsrWetness'), 'postFx fragmentShader should run 8-step SSR rain puddle pass');

  const gfx = getSceneGraphicsState();
  assert.equal(gfx.volumetricClouds, true);
  assert.equal(typeof gfx.crepuscularRays, 'boolean');
  assert.equal(typeof gfx.ssrPuddles, 'boolean');
});

test('Wet cobblestones & terrain puddles compute animated procedural Voronoï concentric raindrop ripple rings', () => {
  const gwSrc = fs.readFileSync(path.join(ROOT, 'src/world/terrain/groundWater.js'), 'utf8');
  assert.ok(gwSrc.includes('float rainRippleRings(vec2 wp, float t)'), 'groundWater.js should define rainRippleRings GLSL helper');
  assert.ok(gwSrc.includes('rainRippleRings(wp, uTerrainTime)'), 'groundWater.js should apply concentric raindrop ripples to wet terrain & cobbles');
  assert.ok(gwSrc.includes('rainRippleRings(wpR, uTerrainTime)'), 'groundWater.js should perturb puddle roughness with raindrop ripples');
});

test('Full-body 3-bone SkinnedMesh hero limbs & 2-bone analytic Terrain Foot IK solve slopes cleanly', async () => {
  const { createJoseonCharacter } = await import('../src/models/characterBuilder.js');
  const { syncSkinnedLimbs } = await import('../src/models/character/skinnedMeshes.js');
  const { solveFootIK } = await import('../src/models/playerAnimator.js');

  const hero = createJoseonCharacter({ coat: 0x2c6660, trim: 0xf0e2c8, hat: 'gat', multiWeapon: true });
  assert.ok(hero.skinnedTorso?.isSkinnedMesh, 'Hero rig should mount SkinnedMesh torso');
  assert.ok(hero.skinnedArms?.left?.mesh?.isSkinnedMesh, 'Hero rig should mount 3-bone SkinnedMesh left arm/sleeve');
  assert.ok(hero.skinnedArms?.right?.mesh?.isSkinnedMesh, 'Hero rig should mount 3-bone SkinnedMesh right arm/sleeve');
  assert.ok(hero.skinnedLegs?.left?.mesh?.isSkinnedMesh, 'Hero rig should mount 3-bone SkinnedMesh left leg/trouser');
  assert.ok(hero.skinnedLegs?.right?.mesh?.isSkinnedMesh, 'Hero rig should mount 3-bone SkinnedMesh right leg/trouser');
  assert.equal(hero.skinnedArms.left.skeleton.bones.length, 3, 'Skinned hero arm should have 3 bones (shoulder/elbow/wrist)');
  assert.equal(hero.skinnedLegs.left.skeleton.bones.length, 3, 'Skinned hero leg should have 3 bones (hip/knee/ankle)');

  hero.leftForearm.rotation.x = -0.85;
  hero.rightShin.rotation.x = 0.62;
  syncSkinnedLimbs(hero);
  assert.ok(Math.abs(hero.skinnedArms.left.elbowBone.rotation.x - -0.85) < 1e-5, 'syncSkinnedLimbs should mirror elbow rotation');
  assert.ok(Math.abs(hero.skinnedLegs.right.kneeBone.rotation.x - 0.62) < 1e-5, 'syncSkinnedLimbs should mirror knee rotation');

  // Test 2-bone Law-of-Cosines Terrain Foot IK on a steep lateral hillside slope
  const slopeSampler = (x, z) => x * 0.85 + z * 0.25;
  const mockPlayer = { x: 0, z: 0, facing: 0, dodgeTimer: 0, _visualHop: 0 };
  const ik = solveFootIK(hero, mockPlayer, 0.2, 0, slopeSampler);
  assert.ok(ik && ik.pelvisDrop < 0, `Pelvis should drop cleanly on sloped terrain, got ${ik?.pelvisDrop}`);
  assert.ok(ik.rightKneeFlex > 0.05, `Uphill right knee should flex via Law of Cosines, got ${ik.rightKneeFlex}`);
  assert.ok(Math.abs(ik.leftDelta - ik.rightDelta) > 0.15, 'Foot IK should detect left-vs-right height differential');
});

test('Anime shader supports backlit SSS skin, dual-lobe Kajiya-Kay hair specular, thin-film iridescence & hero hair cards', async () => {
  const { applyAnimeStylize } = await import('../src/core/animeShader.js');
  const { createJoseonCharacter } = await import('../src/models/characterBuilder.js');
  const shaderSrc = fs.readFileSync(path.join(ROOT, 'src/core/animeShader.js'), 'utf8');

  assert.ok(shaderSrc.includes('uAnimeSss'), 'animeShader.js should implement backlit SSS uniform');
  assert.ok(shaderSrc.includes('uAnimeIridescence'), 'animeShader.js should implement thin-film iridescence glaze uniform');
  assert.ok(shaderSrc.includes('lobe1') && shaderSrc.includes('lobe2'), 'animeShader.js should compute dual-lobe Kajiya-Kay hair specular');

  const mat = applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x5ab89e }), {
    sssStrength: 0.45,
    iridescence: 0.55,
    hairSheen: 0.6
  });
  assert.equal(mat.userData._animeOpts.sssStrength, 0.45);
  assert.equal(mat.userData._animeOpts.iridescence, 0.55);

  const hero = createJoseonCharacter({ coat: 0x2c6660, trim: 0xf0e2c8, hat: 'gat', multiWeapon: true });
  assert.ok(hero.hairCardCount >= 4, `Hero rig should mount >= 4 alpha-tested hair-strand cards, got ${hero.hairCardCount}`);
  assert.ok(hero.bladeMat?.normalMap, 'Hero Damascus bladeMat should carry damascusSteelNormal map');
  assert.ok((hero.bladeMat?.userData?._animeOpts?.iridescence || 0) > 0.3, 'Hero bladeMat should enable thin-film iridescence');
});

test('Destructible props shatter into physics-arcing shards on strikes and clean up cleanly across overworld & dungeons', async () => {
  const { state } = await import('../src/core/state.js');
  const {
    buildDungeonDestructibles,
    buildOverworldDestructibles,
    clearDungeonDestructibles,
    getDestructiblesStats,
    hitDestructiblesInCone,
    updateDestructibles
  } = await import('../src/world/destructibles.js');
  const { DUNGEON_DEFS } = await import('../src/dungeons/dungeonDefs.js');

  state.activeDungeon = null;
  const owCount = buildOverworldDestructibles();
  assert.ok(owCount >= 12, `Expected >= 12 overworld destructibles, got ${owCount}`);

  // Strike right in front of Miryang alley celadon jar at (10.6, 18.2)
  const hits = hitDestructiblesInCone(10.0, 17.5, Math.atan2(0.6, 0.7), 3.0, 1.2);
  assert.ok(hits.length >= 1, 'Melee cone strike should shatter nearby Celadon jar');
  const statsMid = getDestructiblesStats();
  assert.ok(statsMid.overworldIntact < owCount, 'Broken prop should reduce intact count');
  assert.ok(statsMid.activeShards >= 7, `Shattering prop should spawn >= 7 physics shards, got ${statsMid.activeShards}`);

  // Advance physics simulation past max shard lifetime -> all shards clean up cleanly
  for (let i = 0; i < 45; i++) updateDestructibles(0.05);
  assert.equal(getDestructiblesStats().activeShards, 0, 'Expired shards should self-remove cleanly');

  // Test dungeon destructibles lifecycle
  const dgCount = buildDungeonDestructibles(DUNGEON_DEFS[0]);
  assert.ok(dgCount >= 6, `Expected >= 6 dungeon destructibles, got ${dgCount}`);
  clearDungeonDestructibles();
  assert.equal(getDestructiblesStats().dungeonTotal, 0, 'clearDungeonDestructibles should remove vault props');
});

test('GPU Volumetric Fire Plumes mount, pulse & clear dungeon fires without touching overworld hearths', async () => {
  const {
    clearDungeonVolumetricFires,
    createVolumetricFirePlume,
    getVolumetricFireCount,
    updateVolumetricFires
  } = await import('../src/world/volumetricFire.js');

  const before = getVolumetricFireCount();
  const owFire = createVolumetricFirePlume(-9.4, 1.2, 13.0, { scale: 0.85, height: 1.2, palette: 'hearth', isDungeon: false });
  const dgFire = createVolumetricFirePlume(5.8, 2.4, -36.0, { scale: 0.8, height: 1.3, palette: 'crimson', isDungeon: true });
  assert.equal(getVolumetricFireCount(), before + 2);
  assert.ok(owFire.material.uniforms.tFireNoise.value, 'Volumetric fire shader should bind TEX.fireNoise');

  const yBefore = owFire.scale.y;
  updateVolumetricFires(0.18);
  assert.ok(Math.abs(owFire.scale.y - yBefore) > 1e-4, 'updateVolumetricFires should pulse flame scale dynamically');

  clearDungeonVolumetricFires();
  assert.equal(getVolumetricFireCount(), before + 1, 'clearDungeonVolumetricFires should clear only dungeon plumes');
  assert.ok(dgFire.parent === null);
});

test('Progressive prewarmSceneShaders resolves cleanly in headless and mocked WebGL2 compileAsync contexts', async () => {
  const { prewarmSceneShaders } = await import('../src/core/postPipeline.js');
  const headlessRes = await prewarmSceneShaders(null, null, null);
  assert.equal(headlessRes, false, 'Headless null renderer should return false cleanly without throwing');

  let compiledAsync = false;
  let lastProgress = 0;
  const mockRenderer = {
    compileAsync: async () => {
      compiledAsync = true;
    }
  };
  const ok = await prewarmSceneShaders(mockRenderer, {}, {}, (p) => {
    lastProgress = p;
  });
  assert.equal(ok, true);
  assert.equal(compiledAsync, true);
  assert.equal(lastProgress, 1.0);
});

test('Every single JS module in src/ stays strictly under 800 lines after Wave 8 splits', () => {
  const offenders = [];
  const walk = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (ent.name.endsWith('.js')) {
        const lines = fs.readFileSync(full, 'utf8').split('\n').length;
        if (lines > 800) offenders.push(`${path.relative(ROOT, full)} (${lines}L)`);
      }
    }
  };
  walk(path.join(ROOT, 'src'));
  assert.deepEqual(offenders, [], `Found modules exceeding 800 lines: ${offenders.join(', ')}`);
});

test('All Wave 8 split & graphics modules exist and export clean public APIs', () => {
  const expectedFiles = [
    'src/core/skyDome.js',
    'src/core/postPipeline.js',
    'src/core/saveManager.js',
    'src/models/character/faceExpressions.js',
    'src/world/terrain/meadowGrass.js',
    'src/world/textures/detailFxTextures.js',
    'src/world/destructibles.js',
    'src/world/volumetricFire.js'
  ];
  for (const rel of expectedFiles) {
    const abs = path.join(ROOT, rel);
    assert.ok(fs.existsSync(abs), `Missing Wave 8 module: ${rel}`);
    const lines = fs.readFileSync(abs, 'utf8').split('\n').length;
    assert.ok(lines <= 800, `${rel} should stay <= 800 lines, got ${lines}`);
  }
});
