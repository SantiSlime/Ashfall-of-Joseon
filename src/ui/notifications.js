import * as THREE from 'three';
import { camera } from '../core/scene.js';

let bannerTimer = null;

export function toast(msg, color = '#f0e2c8') {
  const wrap = document.getElementById('toast-wrap');
  const d = document.createElement('div');
  d.className = 'lacquer-panel';
  d.style.cssText = `padding:7px 14px; border-radius:8px; font-size:13px; color:${color}; text-align:center;`;
  d.textContent = msg;
  wrap.appendChild(d);
  setTimeout(() => d.remove(), 3100);
}

export function showBanner(kr, en) {
  document.getElementById('rb-kr').textContent = kr;
  document.getElementById('rb-en').textContent = en;
  const b = document.getElementById('region-banner');
  b.classList.add('show');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => b.classList.remove('show'), 3200);
}

export function popWorldText(x, y, z, text, color = '#fff', size = 16) {
  const labelLayer = document.getElementById('world-labels');
  const v = new THREE.Vector3(x, y, z).project(camera);
  if (v.z > 1) return;
  const el = document.createElement('div');
  el.className = 'dmg-pop';
  el.style.left = `${(v.x * 0.5 + 0.5) * window.innerWidth}px`;
  el.style.top = `${(-v.y * 0.5 + 0.5) * window.innerHeight}px`;
  el.style.color = color;
  el.style.fontSize = `${size}px`;
  el.textContent = text;
  labelLayer.appendChild(el);
  setTimeout(() => el.remove(), 860);
}
