import * as THREE from 'three';
import { resetTaaHistory, setCinemaDof, setCinemaFocusDistance, triggerInkFreezeFrame } from '../core/scene.js';
import { getTerrainHeight } from '../world/topography.js';

/**
 * Cinematic Boss Reveal & Phase-Shift Camera Director.
 *
 * Plays skippable 2.2s sweeping camera arcs with GPU Depth-of-Field rack-focus,
 * lacquer letterbox framing, and Sumukhwa Joseon calligraphy boss title cards
 * when first encountering a boss or triggering a Phase II / III transformation.
 */

const BOSS_CALLIGRAPHY = {
  royal_guard: { kr: '타락한 금위대장', seal: '금위', sub: 'CORRUPTED CAPTAIN OF THE ROYAL GUARD' },
  kiln_warden: { kr: '화로의 수호자', seal: '화로', sub: 'FORGEMASTER OF THE SUNKEN KILN' },
  censer_lord: { kr: '영원한 향로의 군주', seal: '재앙', sub: 'HERALD OF THE SEVEN-DAY ASHFALL' },
  boss_catacombs: { kr: '지하 납골당의 악귀', seal: '지하', sub: 'WARDEN OF THE CINDER CATACOMBS' },
  boss_foundry: { kr: '용광로의 철혈귀', seal: '철혈', sub: 'COLOSSUS OF THE CATACLYSM FOUNDRY' },
  boss_archive: { kr: '금서고의 봉인수', seal: '금서', sub: 'KEEPER OF THE FORBIDDEN ARCHIVE' }
};

const seenReveals = new Set();
const _cineGoalPos = new THREE.Vector3();
const _cineGoalLook = new THREE.Vector3();

const director = {
  active: false,
  boss: null,
  elapsed: 0,
  duration: 2.2,
  phaseLabel: '',
  startYaw: 0,
  sweepSpan: 0.95
};

function setOverlayVisible(show, title = '', kr = '', seal = '왕', sub = '') {
  if (typeof document === 'undefined') return;
  const wrap = document.getElementById('boss-cine-overlay');
  if (!wrap) return;
  if (!show) {
    wrap.classList.remove('active');
    return;
  }
  const elSeal = document.getElementById('boss-cine-seal');
  const elKr = document.getElementById('boss-cine-kr');
  const elTitle = document.getElementById('boss-cine-title');
  const elSub = document.getElementById('boss-cine-sub');
  if (elSeal) elSeal.textContent = seal;
  if (elKr) elKr.textContent = kr;
  if (elTitle) elTitle.textContent = title;
  if (elSub) elSub.textContent = sub;
  wrap.classList.add('active');
}

export function triggerBossCinematic(boss, opts = {}) {
  if (!boss || boss.dead) return false;
  const key = opts.key || `${boss.tag || boss.id || boss.name}_${opts.phaseLabel || 'intro'}`;
  if (!opts.force && seenReveals.has(key)) return false;
  seenReveals.add(key);

  const meta = BOSS_CALLIGRAPHY[boss.tag] || {
    kr: '조선의 강적',
    seal: '강적',
    sub: opts.subtitle || 'SOVEREIGN OF ASHFALL'
  };
  const phaseSuffix = opts.phaseLabel ? ` · ${opts.phaseLabel}` : '';

  director.active = true;
  director.boss = boss;
  director.elapsed = 0;
  director.duration = opts.duration ?? (opts.phaseLabel ? 1.85 : 2.2);
  director.phaseLabel = opts.phaseLabel || '';
  director.startYaw = (boss.facing || 0) - 0.55;
  director.sweepSpan = opts.phaseLabel ? 1.15 : 0.95;

  setCinemaDof(0.58);
  setCinemaFocusDistance(5.4);
  if (opts.phaseLabel) triggerInkFreezeFrame(0.65);
  resetTaaHistory();
  setOverlayVisible(true, (boss.name || 'BOSS').toUpperCase(), meta.kr, meta.seal, `${meta.sub}${phaseSuffix}`);
  return true;
}

export function skipBossCinematic() {
  if (!director.active) return false;
  director.active = false;
  director.boss = null;
  director.elapsed = 0;
  setCinemaDof(0);
  setOverlayVisible(false);
  resetTaaHistory();
  return true;
}

export function isBossCinematicActive() {
  return director.active;
}

export function resetSeenBossCinematics() {
  seenReveals.clear();
  skipBossCinematic();
}

export function checkBossRevealProximity(enemies, playerX, playerZ, inDungeon = false) {
  if (director.active || !Array.isArray(enemies)) return false;
  for (const e of enemies) {
    if (!e || e.dead || !e.isBoss || e.isDummy) continue;
    const dist = Math.hypot(e.x - playerX, e.z - playerZ);
    if (dist <= (inDungeon ? 16.5 : 14.5)) {
      return triggerBossCinematic(e, { key: `intro_${e.tag || e.id || e.name}` });
    }
  }
  return false;
}

export function updateBossCinematic(dt, camera, smoothCamPos, smoothCamLook, inDungeon = false) {
  if (!director.active) return false;
  const b = director.boss;
  if (!b || b.dead) {
    skipBossCinematic();
    return false;
  }
  director.elapsed += Math.min(dt || 0.016, 0.05);
  const t = Math.min(1, director.elapsed / Math.max(0.4, director.duration));
  // Smooth ease-in-out sweeping arc with subtle low-angle heroic zoom
  const ease = t * t * (3 - 2 * t);
  const yaw = director.startYaw + ease * director.sweepSpan;
  const dist = 6.2 - ease * 1.1;
  const gx = b.x + Math.sin(yaw) * dist;
  const gz = b.z + Math.cos(yaw) * dist;
  const baseY = inDungeon ? 0 : getTerrainHeight(gx, gz);
  const gy = Math.max(baseY + 1.45, (b.y || 0) + 1.9 + Math.sin(ease * Math.PI) * 0.65);

  _cineGoalPos.set(gx, gy, gz);
  _cineGoalLook.set(b.x, (b.y || 0) + 1.65, b.z);
  setCinemaFocusDistance(dist);

  if (smoothCamPos && smoothCamLook && camera) {
    smoothCamPos.lerp(_cineGoalPos, Math.min(1, (dt || 0.016) * 8.5));
    smoothCamLook.lerp(_cineGoalLook, Math.min(1, (dt || 0.016) * 10));
    camera.position.copy(smoothCamPos);
    camera.lookAt(smoothCamLook);
  }

  if (director.elapsed >= director.duration) {
    skipBossCinematic();
  }
  return true;
}

export function getBossCinematicState() {
  return {
    active: director.active,
    elapsed: director.elapsed,
    duration: director.duration,
    phaseLabel: director.phaseLabel,
    seenCount: seenReveals.size
  };
}
