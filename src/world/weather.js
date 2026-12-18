import * as THREE from 'three';
import { WEATHER_TYPES } from '../core/constants.js';
import { effectsGroup, scene } from '../core/scene.js';
import { state } from '../core/state.js';

let rainLines = null;
let rainPos = null;
let leafPoints = null;
let leafPos = null;
let weatherTimer = 55;

const RAIN_COUNT = 260;
const LEAF_COUNT = 150;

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
    new THREE.LineBasicMaterial({ color: 0xb8d8f0, transparent: true, opacity: 0.45 })
  );
  rainLines.visible = false;
  effectsGroup.add(rainLines);

  // 2. Drifting Crimson Maple Leaves & Swirling Ashfall Embers (shared Points pool)
  const lGeo = new THREE.BufferGeometry();
  leafPos = new Float32Array(LEAF_COUNT * 3);
  for (let i = 0; i < LEAF_COUNT; i++) {
    leafPos[i * 3] = (Math.random() - 0.5) * 48;
    leafPos[i * 3 + 1] = 1 + Math.random() * 14;
    leafPos[i * 3 + 2] = (Math.random() - 0.5) * 48;
  }
  lGeo.setAttribute('position', new THREE.BufferAttribute(leafPos, 3));
  leafPoints = new THREE.Points(
    lGeo,
    new THREE.PointsMaterial({ color: 0xe65232, size: 0.28, transparent: true, opacity: 0.85, depthWrite: false })
  );
  leafPoints.visible = false;
  effectsGroup.add(leafPoints);
}

export function setWeatherMode(mode) {
  state.weatherOverride = mode;
  if (mode !== 'auto' && WEATHER_TYPES[mode]) {
    state.weather = mode;
  }
}

export function updateWeather(dt, timeSec) {
  if (!rainLines || !leafPoints) return;

  if (state.activeDungeon) {
    rainLines.visible = false;
    leafPoints.visible = false;
    return;
  }

  // Automatic atmospheric cycle when set to 'auto'
  if (state.weatherOverride === 'auto') {
    weatherTimer -= dt;
    if (weatherTimer <= 0) {
      weatherTimer = 65 + Math.random() * 45;
      if (state.storyStep >= 7 && state.storyStep < 12) {
        // Late-week Days 5–7 lean heavily into Ashfall Ember Storms & Misty Rain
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

  const w = state.weather;
  const p = state.player;
  const lowQual = state.settings?.quality === 'battery';

  // Adjust fog density smoothly for dramatic weather feel
  if (scene && scene.fog) {
    const targetDensity = w === 'rain' ? 0.0105 : w === 'ashstorm' ? 0.0118 : w === 'autumn' ? 0.0074 : 0.0066;
    scene.fog.density = THREE.MathUtils.lerp(scene.fog.density, targetDensity, Math.min(1, dt * 1.2));
  }

  // Update Rain
  rainLines.visible = w === 'rain' && !lowQual;
  if (rainLines.visible) {
    rainLines.position.set(p.x, 0, p.z);
    for (let i = 0; i < RAIN_COUNT; i++) {
      let y = rainPos[i * 6 + 1] - dt * 26;
      if (y < 0.2) y = 18 + Math.random() * 4;
      rainPos[i * 6 + 1] = y;
      rainPos[i * 6 + 4] = y - 0.95;
    }
    rainLines.geometry.attributes.position.needsUpdate = true;
  }

  // Update Autumn Maples or Ashfall Storm Embers
  leafPoints.visible = (w === 'autumn' || w === 'ashstorm') && !lowQual;
  if (leafPoints.visible) {
    leafPoints.position.set(p.x, 0, p.z);
    const isAsh = w === 'ashstorm';
    leafPoints.material.color.setHex(isAsh ? 0xff6a33 : 0xd9452b);
    leafPoints.material.size = isAsh ? 0.22 : 0.32;
    for (let i = 0; i < LEAF_COUNT; i++) {
      const idx = i * 3;
      if (isAsh) {
        leafPos[idx] += (Math.sin(timeSec + i) * 1.4 + 2.6) * dt;
        leafPos[idx + 1] += (1.2 + (i % 4) * 0.4) * dt;
        if (leafPos[idx + 1] > 16) leafPos[idx + 1] = 0.5;
        if (leafPos[idx] > 24) leafPos[idx] = -24;
      } else {
        leafPos[idx] += Math.sin(timeSec * 1.3 + i) * 1.2 * dt;
        leafPos[idx + 1] -= (1.5 + (i % 3) * 0.35) * dt;
        leafPos[idx + 2] += Math.cos(timeSec + i) * 0.9 * dt;
        if (leafPos[idx + 1] < 0.3) {
          leafPos[idx + 1] = 13 + Math.random() * 3;
          leafPos[idx] = (Math.random() - 0.5) * 46;
          leafPos[idx + 2] = (Math.random() - 0.5) * 46;
        }
      }
    }
    leafPoints.geometry.attributes.position.needsUpdate = true;
  }
}
