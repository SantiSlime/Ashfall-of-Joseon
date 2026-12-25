import * as THREE from 'three';

let bannerTimer = null;
let notifCamera = null;
const _popVec = new THREE.Vector3();

export function registerNotificationCamera(cam) {
  notifCamera = cam;
}

export function toast(msg, color = '#f0e2c8') {
  if (typeof document === 'undefined') return;
  const wrap = document.getElementById('toast-wrap');
  if (!wrap) return;
  const d = document.createElement('div');
  d.className = 'lacquer-panel';
  d.style.cssText = `padding:7px 14px; border-radius:8px; font-size:13px; color:${color}; text-align:center;`;
  d.textContent = msg;
  wrap.appendChild(d);
  setTimeout(() => d.remove(), 3100);
}

export function showBanner(kr, en) {
  if (typeof document === 'undefined') return;
  const krEl = document.getElementById('rb-kr');
  const enEl = document.getElementById('rb-en');
  const b = document.getElementById('region-banner');
  if (!b) return;
  if (krEl) krEl.textContent = kr;
  if (enEl) enEl.textContent = en;
  b.classList.add('show');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => b.classList.remove('show'), 3200);
}

export function popWorldText(x, y, z, text, color = '#fff', size = 16) {
  if (!notifCamera || typeof document === 'undefined') return;
  const labelLayer = document.getElementById('world-labels');
  if (!labelLayer) return;
  const v = _popVec.set(x, y, z).project(notifCamera);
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
