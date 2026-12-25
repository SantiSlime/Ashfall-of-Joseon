import * as THREE from 'three';
import { WEATHER_TYPES } from '../core/constants.js';
import { effectsGroup, scene } from '../core/scene.js';
import { state } from '../core/state.js';

let rainLines = null;
let rainPos = null;
let maplePoints = null;
let maplePos = null;
let ashPoints = null;
let ashPos = null;
let weatherTimer = 55;

const RAIN_COUNT = 260;
const LEAF_COUNT = 140;
const ASH_COUNT = 150;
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
    rainPos[i * 6 + 3] = x - 0.14;
    rainPos[i * 6 + 4] = y - 0.95;
    rainPos[i * 6 + 5] = z;
  }
  rGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  rainLines = new THREE.LineSegments(
    rGeo,
    new THREE.LineBasicMaterial({ color: 0xb8d8f0, transparent: true, opacity: 0.0 })
  );
  rainLines.visible = false;
  effectsGroup.add(rainLines);

  // 2. Drifting Crimson Autumn Maple Leaves (independent pool for seamless cross-fades)
  const mGeo = new THREE.BufferGeometry();
  maplePos = new Float32Array(LEAF_COUNT * 3);
  for (let i = 0; i < LEAF_COUNT; i++) {
    maplePos[i * 3] = (Math.random() - 0.5) * 48;
    maplePos[i * 3 + 1] = 1 + Math.random() * 14;
    maplePos[i * 3 + 2] = (Math.random() - 0.5) * 48;
  }
  mGeo.setAttribute('position', new THREE.BufferAttribute(maplePos, 3));
  maplePoints = new THREE.Points(
    mGeo,
    new THREE.PointsMaterial({ color: 0xd9452b, size: 0.32, transparent: true, opacity: 0.0, depthWrite: false })
  );
  maplePoints.visible = false;
  effectsGroup.add(maplePoints);

  // 3. Swirling Rising Ashfall Storm Embers (independent pool so Autumn <-> Ashstorm fades without popping!)
  const aGeo = new THREE.BufferGeometry();
  ashPos = new Float32Array(ASH_COUNT * 3);
  for (let i = 0; i < ASH_COUNT; i++) {
    ashPos[i * 3] = (Math.random() - 0.5) * 48;
    ashPos[i * 3 + 1] = 0.5 + Math.random() * 15;
    ashPos[i * 3 + 2] = (Math.random() - 0.5) * 48;
  }
  aGeo.setAttribute('position', new THREE.BufferAttribute(ashPos, 3));
  ashPoints = new THREE.Points(
    aGeo,
    new THREE.PointsMaterial({ color: 0xff6a33, size: 0.22, transparent: true, opacity: 0.0, depthWrite: false })
  );
  ashPoints.visible = false;
  effectsGroup.add(ashPoints);
}

export function setWeatherMode(mode) {
  state.weatherOverride = mode;
  if (mode !== 'auto' && WEATHER_TYPES[mode]) {
    state.weather = mode;
  }
}

export function updateWeather(dt, timeSec) {
  if (!rainLines || !maplePoints || !ashPoints) return;

  if (state.activeDungeon) {
    rainLines.visible = false;
    maplePoints.visible = false;
    ashPoints.visible = false;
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

  // 1. Mountain Rain cross-fade
  const rainVis = weatherWeights.rain > 0.02 && !lowQual;
  rainLines.visible = rainVis;
  if (rainVis) {
    rainLines.material.opacity = 0.48 * weatherWeights.rain;
    rainLines.position.set(p.x, 0, p.z);
    for (let i = 0; i < RAIN_COUNT; i++) {
      let y = rainPos[i * 6 + 1] - dt * 26;
      if (y < 0.2) y = 18 + Math.random() * 4;
      rainPos[i * 6 + 1] = y;
      rainPos[i * 6 + 4] = y - 0.95;
    }
    rainLines.geometry.attributes.position.needsUpdate = true;
  }

  // 2. Autumn Crimson Maples cross-fade
  const mapleVis = weatherWeights.autumn > 0.02 && !lowQual;
  maplePoints.visible = mapleVis;
  if (mapleVis) {
    maplePoints.material.opacity = 0.85 * weatherWeights.autumn;
    maplePoints.position.set(p.x, 0, p.z);
    for (let i = 0; i < LEAF_COUNT; i++) {
      const idx = i * 3;
      maplePos[idx] += Math.sin(timeSec * 1.3 + i) * 1.2 * dt;
      maplePos[idx + 1] -= (1.5 + (i % 3) * 0.35) * dt;
      maplePos[idx + 2] += Math.cos(timeSec + i) * 0.9 * dt;
      if (maplePos[idx + 1] < 0.3) {
        maplePos[idx + 1] = 13 + Math.random() * 3;
        maplePos[idx] = (Math.random() - 0.5) * 46;
        maplePos[idx + 2] = (Math.random() - 0.5) * 46;
      }
    }
    maplePoints.geometry.attributes.position.needsUpdate = true;
  }

  // 3. Swirling Ashfall Storm Embers cross-fade
  const ashVis = weatherWeights.ashstorm > 0.02 && !lowQual;
  ashPoints.visible = ashVis;
  if (ashVis) {
    ashPoints.material.opacity = 0.88 * weatherWeights.ashstorm;
    ashPoints.position.set(p.x, 0, p.z);
    for (let i = 0; i < ASH_COUNT; i++) {
      const idx = i * 3;
      ashPos[idx] += (Math.sin(timeSec + i) * 1.4 + 2.6) * dt;
      ashPos[idx + 1] += (1.2 + (i % 4) * 0.4) * dt;
      if (ashPos[idx + 1] > 16) ashPos[idx + 1] = 0.5;
      if (ashPos[idx] > 24) ashPos[idx] = -24;
    }
    ashPoints.geometry.attributes.position.needsUpdate = true;
  }
}
