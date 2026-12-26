import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import * as THREE from 'three';

import {
  checkBossRevealProximity,
  getBossCinematicState,
  isBossCinematicActive,
  resetSeenBossCinematics,
  skipBossCinematic,
  triggerBossCinematic,
  updateBossCinematic
} from '../src/bosses/cinematicDirector.js';
import {
  getWorldPlagueMorph,
  setWorldPlagueMorph
} from '../src/core/animeShader.js';
import {
  CLOTH_VERTEX_GLSL,
  clothGlobalUniforms,
  pulseClothShockwave,
  updateGlobalClothWind
} from '../src/core/clothPhysics.js';
import { JOSEON_CINEMA_SHADER } from '../src/core/postFx.js';
import { getSceneGraphicsState, triggerMotionBlur } from '../src/core/scene.js';
import { JoseonTaaPass, TAA_RESOLVE_SHADER } from '../src/core/taaPass.js';
import {
  WATER_FLUID_STEP_FRAG,
  getWaterFluidStats,
  pushFluidImpulse,
  waterFluidUniforms
} from '../src/core/waterFluid.js';
import { DUNGEON_DEFS } from '../src/dungeons/dungeonDefs.js';
import {
  createJoseonCharacter,
  setCharacterExpression,
  updateCharacterLipSync,
  updateCharacterLookAtIK
} from '../src/models/characterBuilder.js';
import { setCharacterLodMode } from '../src/models/character/lodProxy.js';
import { encodeRgbaToBmpDataUrl, getHeroPortraitStats } from '../src/ui/heroPortrait3d.js';
import { pushWaterRipple } from '../src/world/terrain.js';
import {
  buildDungeonVolumetricFog,
  buildOverworldVolumetricFog,
  clearDungeonVolumetricFog,
  getVolumetricFogStats,
  syncVolumetricFogDepth,
  updateVolumetricFog,
  volumetricFogUniforms
} from '../src/world/volumetricFog.js';

function countVisibleMeshes(obj) {
  let n = 0;
  const walk = (node) => {
    if (!node || !node.visible) return;
    if (node.isMesh || node.isSkinnedMesh) n++;
    for (const c of node.children) walk(c);
  };
  walk(obj);
  return n;
}

test('Wave 9: 2-draw-call Character LOD proxy drops distant NPC visible meshes dramatically', () => {
  const rig = createJoseonCharacter({
    coat: 0x3b6e5c,
    trim: 0xd9ae59,
    hair: 0x1a1512,
    hat: 'gat',
    lowDetail: true
  });
  assert.ok(rig.lodProxy, 'character rig mounts pooled lodProxy group');
  assert.equal(rig.lodProxy.visible, false, 'lodProxy starts hidden at close range');

  const closeMeshes = countVisibleMeshes(rig.root);
  assert.ok(closeMeshes >= 18, `close articulated rig has >= 18 meshes (got ${closeMeshes})`);

  setCharacterLodMode(rig, true);
  const farMeshes = countVisibleMeshes(rig.root);
  assert.equal(rig.lodProxy.visible, true, 'lodProxy activates in far LOD mode');
  assert.equal(rig.torso.visible, false, 'full torso hides in far LOD mode');
  assert.ok(farMeshes <= 4, `far LOD mode collapses character to <= 4 visible meshes (got ${farMeshes})`);

  setCharacterLodMode(rig, false);
  assert.equal(countVisibleMeshes(rig.root), closeMeshes, 'restoring close LOD restores exact mesh count');
});

test('Wave 9: JoseonTaaPass applies & restores Halton(2,3) camera jitter and uses YCoCg variance clamping', () => {
  const pass = new JoseonTaaPass(1280, 720);
  const cam = new THREE.PerspectiveCamera(46, 16 / 9, 0.2, 420);
  cam.updateProjectionMatrix();
  const baseM8 = cam.projectionMatrix.elements[8];
  const baseM9 = cam.projectionMatrix.elements[9];

  const applied = pass.applyCameraJitter(cam, 1280, 720);
  assert.equal(applied, true, 'applyCameraJitter returns true for valid viewport');
  const jitM8 = cam.projectionMatrix.elements[8];
  const jitM9 = cam.projectionMatrix.elements[9];
  assert.ok(Math.abs(jitM8 - baseM8) > 1e-6 || Math.abs(jitM9 - baseM9) > 1e-6, 'Halton jitter perturbs projection matrix');

  pass.restoreCameraJitter(cam);
  assert.ok(Math.abs(cam.projectionMatrix.elements[8] - baseM8) < 1e-9, 'restoreCameraJitter cleanly removes X jitter');
  assert.ok(Math.abs(cam.projectionMatrix.elements[9] - baseM9) < 1e-9, 'restoreCameraJitter cleanly removes Y jitter');

  assert.match(TAA_RESOLVE_SHADER.fragmentShader, /rgbToYCoCg/, 'TAA shader converts to YCoCg neighborhood space');
  assert.match(TAA_RESOLVE_SHADER.fragmentShader, /clampedHist/, 'TAA shader clamps history against 3x3 variance box');
  pass.dispose();
});

test('Wave 9: JOSEON_CINEMA_SHADER wires SSGI bounce, 4-step contact shadows & directional combat motion blur', () => {
  const u = JOSEON_CINEMA_SHADER.uniforms;
  const frag = JOSEON_CINEMA_SHADER.fragmentShader;
  assert.equal(typeof u.uSsgiStrength?.value, 'number', 'uSsgiStrength uniform present on JOSEON_CINEMA_SHADER');
  assert.equal(typeof u.uContactShadow?.value, 'number', 'uContactShadow uniform present on JOSEON_CINEMA_SHADER');
  assert.ok(u.uMotionBlur && u.uMotionBlur.value.isVector2, 'uMotionBlur vec2 uniform present');
  assert.match(frag, /ssgiBounce/, 'fragment shader accumulates painterly SSGI color bounce');
  assert.match(frag, /uContactShadow[\s\S]*csOcc/, 'fragment shader marches 4-step micro-contact shadow rays toward sun');
  assert.match(frag, /uMotionBlur/, 'fragment shader applies directional combat motion blur taps');

  triggerMotionBlur(0.8, -0.4, 1.0);
  const gfx = getSceneGraphicsState();
  assert.equal(gfx.ssgi, true, 'scene graphics state reports SSGI active');
  assert.equal(gfx.contactShadows, true, 'scene graphics state reports Contact Shadows active');
  assert.ok(gfx.motionBlur > 0.01, 'triggerMotionBlur activates combat motion blur impulse');
});

test('Wave 9: 128x128 GPU Ping-Pong River Fluid Wave Simulator binds uniforms & accepts ripple impulses', () => {
  assert.match(WATER_FLUID_STEP_FRAG, /hL \+ hR \+ hD \+ hU/, 'Verlet 2D Laplacian wave propagation kernel present');
  assert.ok(waterFluidUniforms.tFluidHeight.value, 'tFluidHeight fallback DataTexture bound');
  const before = getWaterFluidStats().totalImpulsesPushed;
  pushFluidImpulse(-20.5, 4.0, 1.1, 0.85);
  pushWaterRipple(-20.0, 6.0, 1.2);
  const after = getWaterFluidStats();
  assert.equal(after.resolution, 128, 'fluid simulation runs at 128x128 grid');
  assert.ok(after.totalImpulsesPushed >= before + 2, 'pushFluidImpulse and pushWaterRipple both queue fluid impulses');
});

test('Wave 9: Depth-Softened 3D Volumetric Sansuhwa Mist & Vault Smoke consolidate into 1 mesh each', () => {
  const overCount = buildOverworldVolumetricFog();
  assert.ok(overCount >= 12, `overworld mist builds >= 12 valley ribbons in 1 draw call (got ${overCount})`);

  const dgCount = buildDungeonVolumetricFog(DUNGEON_DEFS[0]);
  assert.ok(dgCount >= 4, `dungeon fog builds >= 4 floor smoke pools in 1 draw call (got ${dgCount})`);

  const fakeDepth = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1, THREE.RGBAFormat);
  syncVolumetricFogDepth(fakeDepth, 1280, 720, 0.2, 420);
  assert.equal(volumetricFogUniforms.uUseRealDepth.value, 1.0, 'depth hook enables real depth soft-particle fade');

  updateVolumetricFog(0.016);
  const stats = getVolumetricFogStats();
  assert.equal(stats.depthSoftened, true, 'volumetric fog reports depthSoftened active');
  assert.equal(stats.overworldRibbons, overCount);
  assert.equal(stats.dungeonPools, dgCount);

  clearDungeonVolumetricFog();
  assert.equal(getVolumetricFogStats().dungeonPools, 0, 'clearDungeonVolumetricFog disposes vault smoke cleanly');
  fakeDepth.dispose();
});

test('Wave 9: Procedural 5-target Facial Morph Blendshapes & layered Look-At Spine IK', () => {
  const rig = createJoseonCharacter({
    coat: 0x2a4562,
    trim: 0xe6c373,
    hair: 0x181512,
    lowDetail: false
  });
  assert.ok(rig.mouth?.morphTargetDictionary, 'hero rig mounts procedural morphTargetDictionary on mouth');
  assert.equal(rig.mouth.morphTargetInfluences.length, 5, 'mouth exposes 5 blendshape targets');
  assert.ok('smile' in rig.mouth.morphTargetDictionary && 'viseme_o' in rig.mouth.morphTargetDictionary);

  setCharacterExpression(rig, 'joy');
  assert.ok(rig.mouth.morphTargetInfluences[rig.mouth.morphTargetDictionary.smile] > 0.6, 'joy mood drives smile blendshape');

  setCharacterExpression(rig, 'combat');
  assert.ok(rig.mouth.morphTargetInfluences[rig.mouth.morphTargetDictionary.scowl] > 0.6, 'combat mood drives scowl blendshape');

  setCharacterExpression(rig, 'awe');
  assert.ok(rig.mouth.morphTargetInfluences[rig.mouth.morphTargetDictionary.awe] > 0.6, 'awe mood drives awe blendshape');

  updateCharacterLipSync(rig, 0.12, true);
  const visSum =
    rig.mouth.morphTargetInfluences[rig.mouth.morphTargetDictionary.viseme_a] +
    rig.mouth.morphTargetInfluences[rig.mouth.morphTargetDictionary.viseme_o];
  assert.ok(visSum > 0.1, 'active dialogue lip-sync animates viseme_a/viseme_o morph targets');

  const ik = updateCharacterLookAtIK(rig, 0, 0, 0, 3.2, 3.0, 0.25);
  assert.equal(ik.active, true, 'Look-At IK engages for nearby target within sight cone');
  assert.ok(Math.abs(rig.head.rotation.y) > 0.05, 'Look-At IK turns head smoothly toward nearby target');
  assert.ok(Math.abs(rig.chestPivot.rotation.y) > 0.01, 'Look-At IK chains natural counter-yaw into upper chest/spine');
});

test('Wave 9: Dynamic 7-Day Plague & Spring Rebirth World-Morph shader uniforms update cleanly', () => {
  setWorldPlagueMorph(0.85, 0.0);
  let pm = getWorldPlagueMorph();
  assert.ok(Math.abs(pm.plague - 0.85) < 1e-4 && pm.rebirth === 0, 'Day 6-7 plague progression raises uPlagueMorph');

  setWorldPlagueMorph(0.0, 1.0);
  pm = getWorldPlagueMorph();
  assert.ok(pm.plague === 0 && Math.abs(pm.rebirth - 1.0) < 1e-4, 'Epilogue rebirth activates uBlossomRebirth');

  setWorldPlagueMorph(0.0, 0.0);
});

test('Wave 9: Physical Radial Cloth Shockwave Impulses inject & smoothly decay in clothPhysics', () => {
  assert.match(CLOTH_VERTEX_GLSL, /uClothShockwave/, 'cloth shader includes radial uClothShockwave wave term');
  pulseClothShockwave(4.0, 8.0, 14.0, 1.6);
  assert.ok(clothGlobalUniforms.uClothShockwave.value.w > 1.2, 'pulseClothShockwave injects strong shockwave impulse');

  const before = clothGlobalUniforms.uClothShockwave.value.w;
  updateGlobalClothWind(0.25, 'clear', 1.0);
  const after = clothGlobalUniforms.uClothShockwave.value.w;
  assert.ok(after < before, 'updateGlobalClothWind decays radial shockwave cleanly over time');
});

test('Wave 9: Cinematic Boss Reveal Director sweeps camera, dedupes seen reveals & skips cleanly', () => {
  resetSeenBossCinematics();
  const fakeBoss = { id: 'b_test', tag: 'kiln_warden', name: 'Kiln Warden', isBoss: true, dead: false, x: 10, y: 0, z: -12, facing: 0.4 };
  const triggered = checkBossRevealProximity([fakeBoss], 10, -2, false);
  assert.equal(triggered, true, 'approaching boss within 14.5m triggers reveal cinematic');
  assert.equal(isBossCinematicActive(), true, 'director enters active state');

  const cam = new THREE.PerspectiveCamera(46, 16 / 9, 0.2, 420);
  const smoothPos = new THREE.Vector3();
  const smoothLook = new THREE.Vector3();
  updateBossCinematic(0.2, cam, smoothPos, smoothLook, false);
  assert.ok(getBossCinematicState().elapsed > 0, 'updateBossCinematic advances sweeping arc timer');
  assert.ok(cam.position.length() > 1, 'camera orbits toward boss reveal frame');

  assert.equal(skipBossCinematic(), true, 'skipBossCinematic exits cleanly on tap/key');
  assert.equal(isBossCinematicActive(), false);

  const retrigger = triggerBossCinematic(fakeBoss, { key: 'intro_kiln_warden' });
  assert.equal(retrigger, false, 'already-seen boss intro is deduplicated');
  resetSeenBossCinematics();
});

test('Wave 9: Zero-Canvas 3D Hero Portrait BMP encoder & strict <= 800 line module cap', () => {
  // Encode a 4x4 test RGBA buffer into a valid 24-bit BMP Data URL with zero DOM Canvas2D
  const rgba = new Uint8Array(4 * 4 * 4).fill(200);
  const url = encodeRgbaToBmpDataUrl(rgba, 4, 4);
  assert.ok(url.startsWith('data:image/bmp;base64,'), 'outputs valid inline BMP data URL');
  const raw = Buffer.from(url.slice('data:image/bmp;base64,'.length), 'base64');
  assert.equal(raw[0], 0x42, 'BMP magic byte B');
  assert.equal(raw[1], 0x4d, 'BMP magic byte M');
  assert.equal(raw.readInt32LE(18), 4, 'BMP width = 4');
  assert.equal(raw.readInt32LE(22), 4, 'BMP height = 4');
  assert.equal(getHeroPortraitStats().size, 128, 'live studio portrait size is 128x128');

  // Verify every new Wave 9 module exists and all src/*.js files remain strictly <= 800 lines
  const wave9Files = [
    'src/models/character/lodProxy.js',
    'src/core/taaPass.js',
    'src/core/waterFluid.js',
    'src/world/volumetricFog.js',
    'src/bosses/cinematicDirector.js',
    'src/ui/heroPortrait3d.js'
  ];
  for (const rel of wave9Files) {
    assert.ok(fs.existsSync(path.resolve(rel)), `Wave 9 module exists: ${rel}`);
  }

  const walk = (dir, out = []) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full, out);
      else if (ent.name.endsWith('.js')) out.push(full);
    }
    return out;
  };
  const srcFiles = walk(path.resolve('src'));
  const offenders = srcFiles
    .map((f) => ({ f: path.relative(process.cwd(), f), lines: fs.readFileSync(f, 'utf8').split('\n').length }))
    .filter((x) => x.lines > 800);
  assert.deepEqual(offenders, [], `all src/*.js files stay <= 800 lines (offenders: ${JSON.stringify(offenders)})`);
});
