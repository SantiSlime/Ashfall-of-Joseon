import * as THREE from 'three';
import { effectsGroup } from '../core/scene.js';
import { state } from '../core/state.js';
import { TEX } from './textures.js';

const PARTICLE_COUNT = 260;
let points = null;
let positions = null;
let velocities = null;
let phases = null;
let mat = null;

export function buildAtmosphere() {
  const geo = new THREE.BufferGeometry();
  positions = new Float32Array(PARTICLE_COUNT * 3);
  velocities = new Float32Array(PARTICLE_COUNT * 3);
  phases = new Float32Array(PARTICLE_COUNT);

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 48;
    positions[i * 3 + 1] = 0.8 + Math.random() * 14;
    positions[i * 3 + 2] = 26 + (Math.random() - 0.5) * 48;
    velocities[i * 3] = (Math.random() - 0.5) * 1.1;
    velocities[i * 3 + 1] = -0.42 - Math.random() * 0.72;
    velocities[i * 3 + 2] = (Math.random() - 0.5) * 1.1;
    phases[i] = Math.random() * Math.PI * 2;
  }

  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  mat = new THREE.PointsMaterial({
    size: 0.44,
    map: TEX.glow,
    color: 0xffc8d6,
    transparent: true,
    opacity: 0.82,
    depthWrite: false
  });
  points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  effectsGroup.add(points);
}

const targetColor = new THREE.Color();

export function updateAtmosphere(dt, nowSec) {
  if (!points) return;
  const p = state.player;
  const h = state.timeOfDay;
  const isNight = h >= 18.5 || h < 6;
  const gust = state.weather === 'rain' || state.weather === 'ashstorm' ? 1.9 : state.weather === 'maples' ? 1.45 : 1.0;

  // Choose regional/story atmospheric mood
  let hex = 0xffcbd9; // sakura cherry petals in Miryang
  let size = 0.45;
  let rise = false;
  let baseOp = 0.84;

  if (state.activeDungeon === 'd_foundry' || state.region === 'Sunken Kiln Ruins' || state.region === 'Sanctum of the Eternal Censer') {
    hex = 0xff7038;
    size = 0.38;
    rise = true;
  } else if (state.activeDungeon === 'd_catacombs' || state.activeDungeon === 'd_archive') {
    hex = state.activeDungeon === 'd_archive' ? 0xf6d58e : 0x8be2d0;
    size = 0.36;
    rise = true;
  } else if (state.region === 'Whispering Bamboo & Pine Woods') {
    hex = isNight ? 0xa3f5d0 : 0x82dc8a;
    size = 0.42;
  } else if (isNight) {
    hex = 0xffe484;
    size = 0.5;
    rise = true;
    baseOp = 0.72 + Math.sin(nowSec * 3.2) * 0.22;
  } else if (state.storyStep >= 8 && state.storyStep < 12) {
    hex = 0xd6b49e;
    size = 0.34;
  }

  targetColor.setHex(hex);
  mat.color.lerp(targetColor, 0.05);
  mat.size = THREE.MathUtils.lerp(mat.size, size, 0.05);
  mat.opacity = THREE.MathUtils.lerp(mat.opacity, baseOp, 0.08);

  const posAttr = points.geometry.attributes.position;
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const idx = i * 3;
    const ph = phases[i];
    // Spiraling anime breeze wave curls (petals dance sideways & flutter rather than falling straight down!)
    const swayX = (Math.sin(nowSec * 1.45 + ph) * 0.75 + Math.cos(nowSec * 0.62 + ph * 1.7) * 0.42) * gust;
    const swayZ = Math.cos(nowSec * 1.25 + ph * 1.3) * 0.62 * gust;
    const flutterY = rise
      ? Math.abs(velocities[idx + 1]) * (0.85 + Math.sin(nowSec * 2.2 + ph) * 0.35)
      : velocities[idx + 1] * (0.72 + Math.sin(nowSec * 2.6 + ph) * 0.42);

    positions[idx] += (velocities[idx] + swayX) * dt;
    positions[idx + 1] += flutterY * dt;
    positions[idx + 2] += (velocities[idx + 2] + swayZ) * dt;

    const dx = positions[idx] - p.x;
    const dz = positions[idx + 2] - p.z;
    const dy = positions[idx + 1] - p.y;

    if (Math.abs(dx) > 28 || Math.abs(dz) > 28 || dy < -0.5 || dy > 16) {
      positions[idx] = p.x + (Math.random() - 0.5) * 48;
      positions[idx + 1] = p.y + (rise ? 0.35 + Math.random() * 3.8 : 7.5 + Math.random() * 7.5);
      positions[idx + 2] = p.z + (Math.random() - 0.5) * 48;
    }
  }
  posAttr.needsUpdate = true;
}
