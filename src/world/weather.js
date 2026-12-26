import * as THREE from 'three';
import { playSfx } from '../core/audio.js';
import { WEATHER_TYPES } from '../core/constants.js';
import { effectsGroup, scene, setStormLightning } from '../core/scene.js';
import { state } from '../core/state.js';
import { hanokEaveDripPoints } from './landmarks/shared.js';
import { getGroundHeight } from './topography.js';

let rainLines = null;
let rainPos = null;
let rainSplashInst = null;
let splashData = [];
let eaveDripInst = null;
let eaveDripData = [];
let mapleInst = null;
let mapleData = [];
let ashInst = null;
let ashData = [];
let weatherTimer = 55;
let lightningCooldown = 9.0;
let lightningPulse = 0;
let lightningSecondStrike = 0;

const _wDummy = new THREE.Object3D();

const RAIN_COUNT = 260;
const SPLASH_COUNT = 56;
const EAVE_DRIP_COUNT = 60;
const LEAF_COUNT = 120;
const ASH_COUNT = 130;
const BLEND_DURATION = 3.5;

// Continuous cross-fade weather weights so rain, autumn leaves, ashstorm, fog & wetness blend smoothly
const weatherWeights = {
  clear: 1,
  rain: 0,
  autumn: 0,
  ashstorm: 0
};
let rainWetness = 0;

export function getWeatherBlend() {
  return {
    clear: weatherWeights.clear,
    rain: weatherWeights.rain,
    autumn: weatherWeights.autumn,
    ashstorm: weatherWeights.ashstorm,
    rainWetness
  };
}

export function triggerStormLightning(strength = 1.0) {
  lightningPulse = Math.max(lightningPulse, Math.min(1.2, strength));
  lightningSecondStrike = 0.24;
  setStormLightning(lightningPulse);
  playSfx('thunder');
}

export function getLightningLevel() {
  return lightningPulse;
}

export function stepWeatherWeights(dt, targetWeather = state.weather) {
  const step = Math.min(1, Math.max(0, dt) / BLEND_DURATION);
  const keys = ['clear', 'rain', 'autumn', 'ashstorm'];
  let sum = 0;
  for (const k of keys) {
    const goal = k === targetWeather ? 1 : 0;
    const diff = goal - weatherWeights[k];
    if (Math.abs(diff) <= step) {
      weatherWeights[k] = goal;
    } else {
      weatherWeights[k] += Math.sign(diff) * step;
    }
    weatherWeights[k] = Math.max(0, Math.min(1, weatherWeights[k]));
    sum += weatherWeights[k];
  }
  if (sum > 0.0001) {
    for (const k of keys) weatherWeights[k] /= sum;
  }
  // Rain wetness climbs quickly during rain and dries gradually when clear
  const wetTarget = weatherWeights.rain;
  const wetRate = wetTarget > rainWetness ? dt / 3.0 : dt / 6.5;
  rainWetness += (wetTarget - rainWetness) * Math.min(1, Math.max(0, wetRate));
  rainWetness = Math.max(0, Math.min(1, rainWetness));
  return getWeatherBlend();
}

function buildMapleLeafGeo() {
  // Sculpted 3-lobed autumn Korean Danpung maple leaf card
  const s = new THREE.Shape();
  s.moveTo(0, -0.14);
  s.lineTo(0.05, -0.04);
  s.lineTo(0.16, -0.02);
  s.lineTo(0.08, 0.05);
  s.lineTo(0.13, 0.14);
  s.lineTo(0.03, 0.10);
  s.lineTo(0, 0.19);
  s.lineTo(-0.03, 0.10);
  s.lineTo(-0.13, 0.14);
  s.lineTo(-0.08, 0.05);
  s.lineTo(-0.16, -0.02);
  s.lineTo(-0.05, -0.04);
  s.closePath();
  return new THREE.ShapeGeometry(s, 1);
}

function buildAshFlakeGeo() {
  // Tapered glowing cinder flake diamond
  const s = new THREE.Shape();
  s.moveTo(0, -0.11);
  s.lineTo(0.055, 0);
  s.lineTo(0, 0.12);
  s.lineTo(-0.055, 0);
  s.closePath();
  return new THREE.ShapeGeometry(s, 1);
}

export function buildWeatherSystem() {
  // 1. Slanted Mountain Rain Streaks (LineSegments around player)
  const rGeo = new THREE.BufferGeometry();
  rainPos = new Float32Array(RAIN_COUNT * 6);
  for (let i = 0; i < RAIN_COUNT; i++) {
    const x = (Math.random() - 0.5) * 44;
    const y = Math.random() * 20;
    const z = (Math.random() - 0.5) * 44;
    rainPos[i * 6] = x;
    rainPos[i * 6 + 1] = y;
    rainPos[i * 6 + 2] = z;
    rainPos[i * 6 + 3] = x - 0.16;
    rainPos[i * 6 + 4] = y - 1.05;
    rainPos[i * 6 + 5] = z;
  }
  rGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  rainLines = new THREE.LineSegments(
    rGeo,
    new THREE.LineBasicMaterial({ color: 0xb8d8f0, transparent: true, opacity: 0.0 })
  );
  rainLines.visible = false;
  effectsGroup.add(rainLines);

  // 1b. Instanced Ground Rain Splash Rings pattering on Miryang cobblestones & earth
  const splashGeo = new THREE.RingGeometry(0.11, 0.18, 12);
  splashGeo.rotateX(-Math.PI / 2);
  const splashMat = new THREE.MeshBasicMaterial({
    color: 0xd8eefc,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  rainSplashInst = new THREE.InstancedMesh(splashGeo, splashMat, SPLASH_COUNT);
  rainSplashInst.frustumCulled = false;
  rainSplashInst.visible = false;
  splashData = [];
  for (let i = 0; i < SPLASH_COUNT; i++) {
    splashData.push({
      ox: (Math.random() - 0.5) * 28,
      oz: (Math.random() - 0.5) * 28,
      age: Math.random(),
      speed: 2.2 + Math.random() * 1.4
    });
  }
  effectsGroup.add(rainSplashInst);

  // 1c. Physical Roof-Eave Rain Drip Streams pouring off Miryang Hanok tile eaves during Mountain Rain!
  const dripGeo = new THREE.CylinderGeometry(0.011, 0.016, 0.52, 4);
  const dripMat = new THREE.MeshBasicMaterial({
    color: 0xdcf2ff,
    transparent: true,
    opacity: 0.0,
    depthWrite: false
  });
  eaveDripInst = new THREE.InstancedMesh(dripGeo, dripMat, EAVE_DRIP_COUNT);
  eaveDripInst.frustumCulled = false;
  eaveDripInst.visible = false;
  eaveDripData = [];
  for (let i = 0; i < EAVE_DRIP_COUNT; i++) {
    eaveDripData.push({
      phase: Math.random(),
      speed: 1.55 + Math.random() * 0.9,
      jitterX: (Math.random() - 0.5) * 0.32,
      jitterZ: (Math.random() - 0.5) * 0.32
    });
  }
  effectsGroup.add(eaveDripInst);

  // 2. Instanced Tumbling 3D Korean Autumn Danpung Maple Leaves (Crimson, Vermilion & Gold!)
  const leafGeo = buildMapleLeafGeo();
  const leafMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  mapleInst = new THREE.InstancedMesh(leafGeo, leafMat, LEAF_COUNT);
  mapleInst.frustumCulled = false;
  mapleInst.visible = false;
  const leafColors = [new THREE.Color(0xd93829), new THREE.Color(0xf2642a), new THREE.Color(0xf4a836), new THREE.Color(0xb82420)];
  mapleData = [];
  for (let i = 0; i < LEAF_COUNT; i++) {
    mapleData.push({
      x: (Math.random() - 0.5) * 46,
      y: 1 + Math.random() * 14,
      z: (Math.random() - 0.5) * 46,
      rx: Math.random() * 6,
      ry: Math.random() * 6,
      rz: Math.random() * 6,
      spin: 1.4 + Math.random() * 2.2,
      sc: 0.85 + Math.random() * 0.65
    });
    mapleInst.setColorAt(i, leafColors[i % leafColors.length]);
  }
  if (mapleInst.instanceColor) mapleInst.instanceColor.needsUpdate = true;
  effectsGroup.add(mapleInst);

  // 3. Instanced Swirling Glowing Tapered Ashfall Storm Embers & Flakes
  const ashGeo = buildAshFlakeGeo();
  const ashMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  ashInst = new THREE.InstancedMesh(ashGeo, ashMat, ASH_COUNT);
  ashInst.frustumCulled = false;
  ashInst.visible = false;
  const ashColors = [new THREE.Color(0xff6a33), new THREE.Color(0xffa43d), new THREE.Color(0xfbbf24), new THREE.Color(0xd1d5db)];
  ashData = [];
  for (let i = 0; i < ASH_COUNT; i++) {
    ashData.push({
      x: (Math.random() - 0.5) * 46,
      y: 0.5 + Math.random() * 15,
      z: (Math.random() - 0.5) * 46,
      rx: Math.random() * 6,
      ry: Math.random() * 6,
      sc: 0.75 + Math.random() * 0.85
    });
    ashInst.setColorAt(i, ashColors[i % ashColors.length]);
  }
  if (ashInst.instanceColor) ashInst.instanceColor.needsUpdate = true;
  effectsGroup.add(ashInst);
}

export function setWeatherMode(mode) {
  state.weatherOverride = mode;
  if (mode !== 'auto' && WEATHER_TYPES[mode]) {
    state.weather = mode;
  }
}

export function updateWeather(dt, timeSec) {
  if (!rainLines || !mapleInst || !ashInst) return;

  if (state.activeDungeon) {
    rainLines.visible = false;
    if (rainSplashInst) rainSplashInst.visible = false;
    if (eaveDripInst) eaveDripInst.visible = false;
    mapleInst.visible = false;
    ashInst.visible = false;
    if (lightningPulse > 0) {
      lightningPulse = 0;
      setStormLightning(0);
    }
    return;
  }

  // Automatic atmospheric cycle when set to 'auto'
  if (state.weatherOverride === 'auto') {
    weatherTimer -= dt;
    if (weatherTimer <= 0) {
      weatherTimer = 65 + Math.random() * 45;
      if (state.storyStep >= 7 && state.storyStep < 12) {
        const roll = Math.random();
        state.weather = roll < 0.48 ? 'ashstorm' : roll < 0.78 ? 'rain' : 'clear';
      } else {
        const pool = ['clear', 'clear', 'autumn', 'rain'];
        state.weather = pool[Math.floor(Math.random() * pool.length)];
      }
    }
  } else if (WEATHER_TYPES[state.weatherOverride]) {
    state.weather = state.weatherOverride;
  }

  stepWeatherWeights(dt, state.weather);

  const p = state.player;
  const lowQual = state.settings?.quality === 'battery';

  // Continuous weighted fog density across all 4 weather moods
  if (scene && scene.fog) {
    const targetDensity =
      weatherWeights.clear * 0.0066 +
      weatherWeights.autumn * 0.0074 +
      weatherWeights.rain * 0.0105 +
      weatherWeights.ashstorm * 0.0118;
    scene.fog.density = THREE.MathUtils.lerp(scene.fog.density, targetDensity, Math.min(1, dt * 1.4));
  }

  // Dynamic Storm Lightning Double-Flicker & Thunder during heavy Rain or Ashstorm!
  const stormIntensity = Math.max(weatherWeights.rain, weatherWeights.ashstorm * 0.85);
  if (stormIntensity > 0.55 && !lowQual && state.started) {
    lightningCooldown -= dt;
    if (lightningCooldown <= 0) {
      lightningCooldown = 11 + Math.random() * 14;
      triggerStormLightning(0.82 + Math.random() * 0.3);
    }
  }
  if (lightningSecondStrike > 0) {
    lightningSecondStrike -= dt;
    if (lightningSecondStrike <= 0) {
      lightningPulse = Math.max(lightningPulse, 0.72);
    }
  }
  if (lightningPulse > 0.001) {
    lightningPulse = Math.max(0, lightningPulse - dt * 3.8);
    setStormLightning(lightningPulse);
  }

  // 1. Mountain Rain cross-fade + Ground Rain Splash Rings + Physical Hanok Roof-Eave Rain Drip Streams
  const rainVis = weatherWeights.rain > 0.02 && !lowQual;
  rainLines.visible = rainVis;
  if (rainSplashInst) rainSplashInst.visible = rainVis;
  if (rainVis) {
    rainLines.material.opacity = 0.52 * weatherWeights.rain;
    rainLines.position.set(p.x, 0, p.z);
    for (let i = 0; i < RAIN_COUNT; i++) {
      let y = rainPos[i * 6 + 1] - dt * 26;
      if (y < 0.2) y = 18 + Math.random() * 4;
      rainPos[i * 6 + 1] = y;
      rainPos[i * 6 + 4] = y - 1.05;
    }
    rainLines.geometry.attributes.position.needsUpdate = true;

    if (rainSplashInst) {
      rainSplashInst.material.opacity = 0.42 * weatherWeights.rain;
      for (let i = 0; i < SPLASH_COUNT; i++) {
        const sp = splashData[i];
        sp.age += dt * sp.speed;
        if (sp.age >= 1.0) {
          sp.age = 0;
          sp.ox = (Math.random() - 0.5) * 28;
          sp.oz = (Math.random() - 0.5) * 28;
        }
        const wx = p.x + sp.ox;
        const wz = p.z + sp.oz;
        const wy = getGroundHeight(wx, wz) + 0.08;
        const sc = 0.35 + sp.age * 1.45;
        _wDummy.position.set(wx, wy, wz);
        _wDummy.rotation.set(0, 0, 0);
        _wDummy.scale.set(sc, 1, sc);
        _wDummy.updateMatrix();
        rainSplashInst.setMatrixAt(i, _wDummy.matrix);
      }
      rainSplashInst.instanceMatrix.needsUpdate = true;
    }
  }

  // Physical Roof-Eave Rain Drip Streams continue briefly after rain stops while eaves dry!
  const dripVis = rainWetness > 0.2 && !lowQual && hanokEaveDripPoints.length > 0 && Math.hypot(p.x, p.z - 22) < 52;
  if (eaveDripInst) {
    eaveDripInst.visible = dripVis;
    if (dripVis) {
      eaveDripInst.material.opacity = Math.min(0.62, rainWetness * 0.65);
      const anchorCount = hanokEaveDripPoints.length;
      for (let i = 0; i < EAVE_DRIP_COUNT; i++) {
        const d = eaveDripData[i];
        const anchor = hanokEaveDripPoints[i % anchorCount];
        d.phase += dt * d.speed;
        if (d.phase >= 1.0) d.phase -= 1.0;
        // Gravity-accelerated water drop falling smoothly from tile eave to veranda ground
        const fallT = d.phase * d.phase;
        const dy = THREE.MathUtils.lerp(anchor.y, anchor.groundY, fallT);
        _wDummy.position.set(anchor.x + d.jitterX, dy, anchor.z + d.jitterZ);
        _wDummy.rotation.set(0, 0, 0);
        _wDummy.scale.set(1, 0.55 + d.phase * 1.15, 1);
        _wDummy.updateMatrix();
        eaveDripInst.setMatrixAt(i, _wDummy.matrix);
      }
      eaveDripInst.instanceMatrix.needsUpdate = true;
    }
  }

  // 2. Tumbling 3D Autumn Danpung Maple Leaves cross-fade
  const mapleVis = weatherWeights.autumn > 0.02 && !lowQual;
  mapleInst.visible = mapleVis;
  if (mapleVis) {
    mapleInst.material.opacity = 0.92 * weatherWeights.autumn;
    mapleInst.position.set(p.x, 0, p.z);
    for (let i = 0; i < LEAF_COUNT; i++) {
      const m = mapleData[i];
      m.x += Math.sin(timeSec * 1.35 + i) * 1.35 * dt;
      m.y -= (1.35 + (i % 3) * 0.32) * dt;
      m.z += Math.cos(timeSec * 1.05 + i) * 1.05 * dt;
      m.rx += m.spin * dt;
      m.ry += m.spin * 0.72 * dt;
      m.rz += Math.sin(timeSec * 2.1 + i) * 1.4 * dt;
      if (m.y < 0.25) {
        m.y = 13 + Math.random() * 3;
        m.x = (Math.random() - 0.5) * 46;
        m.z = (Math.random() - 0.5) * 46;
      }
      _wDummy.position.set(m.x, m.y, m.z);
      _wDummy.rotation.set(m.rx, m.ry, m.rz);
      _wDummy.scale.setScalar(m.sc);
      _wDummy.updateMatrix();
      mapleInst.setMatrixAt(i, _wDummy.matrix);
    }
    mapleInst.instanceMatrix.needsUpdate = true;
  }

  // 3. Swirling Glowing Tapered Ashfall Storm Flakes cross-fade
  const ashVis = weatherWeights.ashstorm > 0.02 && !lowQual;
  ashInst.visible = ashVis;
  if (ashVis) {
    ashInst.material.opacity = 0.90 * weatherWeights.ashstorm;
    ashInst.position.set(p.x, 0, p.z);
    for (let i = 0; i < ASH_COUNT; i++) {
      const a = ashData[i];
      a.x += (Math.sin(timeSec + i) * 1.4 + 2.7) * dt;
      a.y += (1.25 + (i % 4) * 0.42) * dt;
      a.rx += 2.2 * dt;
      a.ry += 1.8 * dt;
      if (a.y > 16) a.y = 0.4;
      if (a.x > 24) a.x = -24;
      _wDummy.position.set(a.x, a.y, a.z);
      _wDummy.rotation.set(a.rx, a.ry, 0.35);
      _wDummy.scale.setScalar(a.sc);
      _wDummy.updateMatrix();
      ashInst.setMatrixAt(i, _wDummy.matrix);
    }
    ashInst.instanceMatrix.needsUpdate = true;
  }
}
