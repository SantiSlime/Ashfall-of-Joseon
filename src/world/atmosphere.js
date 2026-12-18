import * as THREE from 'three';
import { effectsGroup } from '../core/scene.js';
import { state } from '../core/state.js';

const PARTICLE_COUNT = 220;
let points = null;
let positions = null;
let velocities = null;
let mat = null;

function makeSoftParticleTex() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.45, 'rgba(255,255,255,0.75)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildAtmosphere() {
  const geo = new THREE.BufferGeometry();
  positions = new Float32Array(PARTICLE_COUNT * 3);
  velocities = new Float32Array(PARTICLE_COUNT * 3);

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 44;
    positions[i * 3 + 1] = 1 + Math.random() * 14;
    positions[i * 3 + 2] = 26 + (Math.random() - 0.5) * 44;
    velocities[i * 3] = (Math.random() - 0.5) * 0.9;
    velocities[i * 3 + 1] = -0.5 - Math.random() * 0.8;
    velocities[i * 3 + 2] = (Math.random() - 0.5) * 0.9;
  }

  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  mat = new THREE.PointsMaterial({
    size: 0.42,
    map: makeSoftParticleTex(),
    color: 0xffc8d6,
    transparent: true,
    opacity: 0.78,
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

  // Choose regional/story atmospheric mood
  let mode = 'petals'; // cherry blossoms in Miryang
  let hex = 0xffc6d4;
  let size = 0.44;
  let rise = false;

  if (state.activeDungeon === 'd_foundry' || state.region === 'The Sunken Kiln Ruins' || state.region === 'Sanctum of the Eternal Censer') {
    mode = 'embers';
    hex = 0xff7038;
    size = 0.36;
    rise = true;
  } else if (state.activeDungeon === 'd_catacombs' || state.activeDungeon === 'd_archive') {
    mode = 'ash';
    hex = state.activeDungeon === 'd_archive' ? 0xf6d58e : 0x8be2d0;
    size = 0.34;
    rise = true;
  } else if (state.region === 'Whispering Bamboo & Pine Woods') {
    mode = 'leaves';
    hex = isNight ? 0xa3f5d0 : 0x7fd486;
    size = 0.4;
  } else if (isNight) {
    mode = 'fireflies';
    hex = 0xffe484;
    size = 0.46;
    rise = true;
  } else if (state.storyStep >= 8 && state.storyStep < 12) {
    mode = 'ash';
    hex = 0xd6b49e;
    size = 0.32;
  }

  targetColor.setHex(hex);
  mat.color.lerp(targetColor, 0.05);
  mat.size = THREE.MathUtils.lerp(mat.size, size, 0.05);

  const posAttr = points.geometry.attributes.position;
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const idx = i * 3;
    const sway = Math.sin(nowSec * 1.3 + i * 0.7) * 0.55;
    positions[idx] += (velocities[idx] + sway) * dt;
    positions[idx + 1] += (rise ? Math.abs(velocities[idx + 1]) * 0.9 : velocities[idx + 1]) * dt;
    positions[idx + 2] += velocities[idx + 2] * dt;

    const dx = positions[idx] - p.x;
    const dz = positions[idx + 2] - p.z;
    const dy = positions[idx + 1] - p.y;

    if (Math.abs(dx) > 26 || Math.abs(dz) > 26 || dy < -1 || dy > 16) {
      positions[idx] = p.x + (Math.random() - 0.5) * 44;
      positions[idx + 1] = p.y + (rise ? 0.4 + Math.random() * 3.5 : 8 + Math.random() * 7);
      positions[idx + 2] = p.z + (Math.random() - 0.5) * 44;
    }
  }
  posAttr.needsUpdate = true;
  void mode;
}
