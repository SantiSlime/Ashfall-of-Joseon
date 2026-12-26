import * as THREE from 'three';
import { setAudioVolumes } from '../core/audio.js';
import { STANCES, WEAPON_CLASSES, WEATHER_TYPES } from '../core/constants.js';
import { applyGraphicsQuality, camera, isPostProcessingActive, setCinemaDof, setPhotoGradeMode, updateDayNight } from '../core/scene.js';
import {
  clearSavedGame,
  getActiveSaveSlot,
  getEquippedWeaponClass,
  getSaveSlotSummary,
  hasSavedGame,
  setActiveSaveSlot,
  state
} from '../core/state.js';
import { getActiveAssistDef } from '../combat/companionAssist.js';
import { getComboState } from '../combat/comboRank.js';
import { BUFF_ORDER } from '../crafting/buffs.js';
import { formatGauntletTime, getActiveDungeonDef, getGauntletStatus } from '../dungeons/dungeonSystem.js';
import {
  getActiveObjectiveTarget,
  getCurrentPrologueStep,
  isPrologueActive,
  updatePrologueCoachHud
} from '../quests/prologue.js';
import { STORY } from '../quests/storyData.js';
import { getActiveWorldEvents, getWorldEventProgress } from '../quests/worldEvents.js';
import { syncGamepadGlyphs } from '../core/gamepad.js';
import { setWeatherMode } from '../world/weather.js';
import { WEAPON_ICONS } from './icons.js';
import { toast } from './notifications.js';

export const PHOTO_FILTERS = [
  { id: 'natural', label: 'Natural', kr: '자연', css: '' },
  { id: 'golden', label: 'Golden Hour', kr: '황혼', css: 'sepia(0.24) saturate(1.34) contrast(1.06) brightness(1.03)' },
  { id: 'sumukhwa', label: 'Sumukhwa Ink', kr: '수묵화', css: 'grayscale(0.88) contrast(1.26) brightness(1.04)' }
];

let lastAtkWeaponId = '';
const _threatVec = new THREE.Vector3();
const threatPool = [];

function ensurePhotoStudioState() {
  if (!state.photoStudio) state.photoStudio = { fov: 46, filter: 'natural', uiHidden: false };
  return state.photoStudio;
}

function formatPhotoHour(h) {
  const norm = ((h % 24) + 24) % 24;
  const hh = Math.floor(norm);
  const mm = Math.floor((norm - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function applyPhotoStudioFilter() {
  const ps = ensurePhotoStudioState();
  const def = PHOTO_FILTERS.find((f) => f.id === ps.filter) || PHOTO_FILTERS[0];
  const activeId = state.photoMode ? def.id : 'natural';
  setPhotoGradeMode(activeId);
  setCinemaDof(state.photoMode ? 0.28 : 0);
  if (typeof document === 'undefined') return;
  const canvas = document.getElementById('game-canvas');
  if (!canvas) return;
  canvas.dataset.photoFilter = activeId;
  // GPU JOSEON_CINEMA_SHADER renders Golden & Sumukhwa natively; keep CSS filter only as fallback in Battery mode
  canvas.style.filter = state.photoMode && !isPostProcessingActive() ? def.css : '';
}

export function syncPhotoStudioUi() {
  applyPhotoStudioFilter();
  if (typeof document === 'undefined') return;
  const ps = ensurePhotoStudioState();
  const bar = document.getElementById('photo-studio-bar');
  const exitBtn = document.getElementById('btn-photo-exit');
  const showBtn = document.getElementById('btn-photo-show-ui');
  if (bar) bar.style.display = state.photoMode && !ps.uiHidden ? 'flex' : 'none';
  if (exitBtn) exitBtn.style.display = state.photoMode && !ps.uiHidden ? 'inline-flex' : 'none';
  if (showBtn) showBtn.style.display = state.photoMode && ps.uiHidden ? 'inline-flex' : 'none';

  const timeSlider = document.getElementById('photo-time');
  const timeVal = document.getElementById('photo-time-val');
  if (timeSlider) timeSlider.value = String(Math.round((((state.timeOfDay % 24) + 24) % 24) * 4) / 4);
  if (timeVal) timeVal.textContent = formatPhotoHour(state.timeOfDay);

  const fovSlider = document.getElementById('photo-fov');
  const fovVal = document.getElementById('photo-fov-val');
  if (fovSlider) fovSlider.value = String(ps.fov);
  if (fovVal) fovVal.textContent = `${Math.round(ps.fov)}°`;

  document.querySelectorAll('#photo-weather-pills [data-weather]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.weather === state.weather);
  });
  document.querySelectorAll('#photo-filter-pills [data-filter]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.filter === ps.filter);
  });
}

export function setPhotoStudioTime(hour) {
  state.timeOfDay = ((Number(hour) % 24) + 24) % 24;
  updateDayNight(0);
  syncPhotoStudioUi();
}

export function scrubPhotoTime(deltaHours) {
  setPhotoStudioTime(state.timeOfDay + deltaHours);
}

export function setPhotoStudioFov(fov) {
  const ps = ensurePhotoStudioState();
  ps.fov = Math.max(34, Math.min(74, Number(fov) || 46));
  syncPhotoStudioUi();
}

export function setPhotoStudioWeather(mode) {
  if (!WEATHER_TYPES[mode]) return;
  setWeatherMode(mode);
  syncPhotoStudioUi();
}

export function setPhotoStudioFilter(filterId) {
  const ps = ensurePhotoStudioState();
  const found = PHOTO_FILTERS.find((f) => f.id === filterId);
  ps.filter = found ? found.id : 'natural';
  syncPhotoStudioUi();
}

export function cyclePhotoFilter(dir = 1) {
  const ps = ensurePhotoStudioState();
  const idx = Math.max(0, PHOTO_FILTERS.findIndex((f) => f.id === ps.filter));
  const next = PHOTO_FILTERS[(idx + dir + PHOTO_FILTERS.length) % PHOTO_FILTERS.length];
  setPhotoStudioFilter(next.id);
  toast(`Photo Filter: ${next.kr} · ${next.label}`, '#f6d58e');
}

export function togglePhotoStudioUi(forceHidden = null) {
  const ps = ensurePhotoStudioState();
  ps.uiHidden = typeof forceHidden === 'boolean' ? forceHidden : !ps.uiHidden;
  syncPhotoStudioUi();
}

export function bindPhotoStudioEvents() {
  if (typeof document === 'undefined') return;
  const timeEl = document.getElementById('photo-time');
  if (timeEl) {
    timeEl.addEventListener('input', (e) => setPhotoStudioTime(parseFloat(e.target.value)));
  }
  const fovEl = document.getElementById('photo-fov');
  if (fovEl) {
    fovEl.addEventListener('input', (e) => setPhotoStudioFov(parseFloat(e.target.value)));
  }
  document.querySelectorAll('#photo-weather-pills [data-weather]').forEach((btn) => {
    btn.addEventListener('click', () => setPhotoStudioWeather(btn.dataset.weather));
  });
  document.querySelectorAll('#photo-filter-pills [data-filter]').forEach((btn) => {
    btn.addEventListener('click', () => setPhotoStudioFilter(btn.dataset.filter));
  });
  document.getElementById('btn-photo-hide-ui')?.addEventListener('click', () => togglePhotoStudioUi(true));
  document.getElementById('btn-photo-show-ui')?.addEventListener('click', () => togglePhotoStudioUi(false));
}

export function applyMobileSettings() {
  const s = state.settings || {
    quality: 'high',
    antiAliasing: 'msaa_fxaa',
    hudScale: 1.0,
    textScale: 1.0,
    audio: { music: 0.7, sfx: 0.85, ambient: 0.7 },
    leftHanded: false
  };
  applyGraphicsQuality(s.quality, s.antiAliasing || 'msaa_fxaa');
  if (s.audio) setAudioVolumes(s.audio);
  syncGamepadGlyphs();
  document.body.classList.toggle('left-handed', Boolean(s.leftHanded));
  document.documentElement.style.setProperty('--user-hud-scale', String(s.hudScale || 1.0));
  document.documentElement.style.setProperty('--dlg-font-scale', String(s.textScale || 1.0));
  const cluster = document.getElementById('combat-cluster');
  if (cluster) {
    cluster.style.transform = '';
  }
}

export function togglePhotoMode(forceVal = null) {
  if (!state.started) return;
  const next = typeof forceVal === 'boolean' ? forceVal : !state.photoMode;
  state.photoMode = next;
  const ps = ensurePhotoStudioState();
  ps.uiHidden = false;
  if (!next) {
    ps.fov = 46;
    ps.filter = 'natural';
    if (camera) {
      camera.fov = 46;
      camera.updateProjectionMatrix();
    }
  }
  if (typeof document !== 'undefined') {
    const display = next ? 'none' : '';
    const hud = document.getElementById('hud-layer');
    if (hud) hud.style.display = next ? 'none' : 'block';
    const joyCap = document.getElementById('joystick-capture');
    if (joyCap) joyCap.style.display = next ? 'none' : 'block';
    const cluster = document.getElementById('combat-cluster');
    if (cluster) cluster.style.display = next ? 'none' : 'block';
    const dock = document.getElementById('tactical-dock');
    if (dock) dock.style.display = next ? 'none' : 'flex';
    const ib = document.getElementById('btn-interact');
    if (ib && next) ib.style.display = 'none';
    document.getElementById('hud-drawer')?.classList.remove('open');
    const labels = document.getElementById('world-labels');
    if (labels) labels.style.display = display;
    const tl = document.getElementById('threat-indicator-layer');
    if (tl) tl.style.display = display;
    updatePrologueCoachHud();
  }
  syncPhotoStudioUi();
  toast(next ? 'Photo Studio Active — Orbit, tune Time/Weather/FOV/Filters! Press P to exit.' : 'Exited Photo Mode', '#f6d58e');
}

export function updateHud() {
  const p = state.player;
  document.getElementById('hud-lvl').textContent = p.lvl;
  document.getElementById('hud-gold').textContent = `${state.gold} 냥`;
  document.getElementById('bar-hp').style.width = `${(p.hp / p.maxHp) * 100}%`;
  document.getElementById('bar-qi').style.width = `${(p.qi / p.maxQi) * 100}%`;
  document.getElementById('bar-st').style.width = `${(p.st / p.maxSt) * 100}%`;
  document.getElementById('elixir-count').textContent = state.elixirs;

  // Skill Point indicator badge on BAG icon
  const spBadge = document.getElementById('sp-badge');
  if (spBadge) {
    if ((state.skillPoints || 0) > 0) {
      spBadge.style.display = 'flex';
      spBadge.textContent = String(state.skillPoints);
    } else {
      spBadge.style.display = 'none';
    }
  }

  // Dynamic Strike button label & bespoke Joseon weapon SVG matching equipped class
  const atkLbl = document.getElementById('attack-lbl');
  const atkSvg = document.getElementById('attack-svg');
  const wc = getEquippedWeaponClass();
  if (atkLbl) {
    atkLbl.textContent = wc.id === 'gakgung' ? 'LOOSE' : wc.id === 'jangchang' ? 'THRUST' : 'STRIKE';
  }
  if (atkSvg && lastAtkWeaponId !== wc.id) {
    lastAtkWeaponId = wc.id;
    atkSvg.innerHTML = WEAPON_ICONS[wc.id] || WEAPON_ICONS.hwando;
  }

  // Off-Hand Weapon Hot-Swap label
  const swapKr = document.getElementById('swap-kr');
  if (swapKr && state.equipped.secondaryWeapon) {
    const swc = WEAPON_CLASSES[state.equipped.secondaryWeapon.weaponClass || 'hwando'] || WEAPON_CLASSES.hwando;
    swapKr.textContent = swc.kr;
  }

  // 100% Qi Ohaeng Awakening Ultimate button state (soft orb while charging, golden bloom when 100%)
  const ultBtn = document.getElementById('btn-ult');
  const ultLbl = document.getElementById('ult-lbl');
  if (ultBtn && ultLbl) {
    const pct = Math.min(100, Math.floor((p.qi / Math.max(1, p.maxQi)) * 100));
    const ready = pct >= 100;
    ultBtn.classList.toggle('ult-ready', ready);
    ultBtn.classList.toggle('ult-charging', !ready);
    ultLbl.textContent = ready ? 'READY!' : `${pct}%`;
    ultLbl.style.color = ready ? '#fff6e5' : 'var(--hanji-dim)';
  }

  // Inyeon Companion Assist button state
  const allySeal = document.getElementById('ally-seal');
  const allyLbl = document.getElementById('ally-lbl');
  const allyBtn = document.getElementById('btn-ally');
  if (allySeal && allyLbl && allyBtn) {
    const assist = getActiveAssistDef();
    allySeal.textContent = assist.seal;
    const cd = Math.ceil(state.assistCd || 0);
    allyLbl.textContent = cd > 0 ? `${cd}s` : 'ALLY';
    allyBtn.style.opacity = cd > 0 ? '0.55' : '1';
  }

  // Weather Icon appended cleanly inside Time Dial phase label when in overworld
  const phaseEl = document.getElementById('time-phase');
  if (phaseEl && !state.activeDungeon) {
    const wDef = WEATHER_TYPES[state.weather] || WEATHER_TYPES.clear;
    const basePhase = phaseEl.textContent.split(' · ')[0];
    phaseEl.textContent = `${basePhase} · ${wDef.icon}`;
  }

  // Ash Heat blight meter
  const ashWrap = document.getElementById('ash-bar-wrap');
  const ashBar = document.getElementById('bar-ash');
  if (ashWrap && ashBar) {
    if (p.ashHeat > 1) {
      ashWrap.style.display = 'block';
      ashBar.style.width = `${Math.min(100, p.ashHeat)}%`;
    } else {
      ashWrap.style.display = 'none';
    }
  }

  // Joseon Martial Combo Rank Meter (연격 · COMBO)
  const comboEl = document.getElementById('combo-hud');
  if (comboEl) {
    const c = getComboState();
    if (c.active && !state.photoMode) {
      comboEl.style.display = 'flex';
      comboEl.className = `lacquer-panel${c.tier.grade ? ` rank-${c.tier.grade}` : ''}`;
      const gradeEl = document.getElementById('combo-grade');
      if (gradeEl) {
        gradeEl.textContent = c.tier.grade || '·';
        gradeEl.style.color = c.tier.color;
      }
      const hitsEl = document.getElementById('combo-hits');
      if (hitsEl) hitsEl.textContent = String(c.hits);
      const krEl = document.getElementById('combo-rank-kr');
      if (krEl) {
        krEl.textContent = `${c.tier.kr} · ${c.tier.label}`;
        krEl.style.color = c.tier.color;
      }
      const fillEl = document.getElementById('combo-decay-fill');
      if (fillEl) {
        fillEl.style.width = `${c.timerPct.toFixed(1)}%`;
        fillEl.style.background = c.tier.color;
      }
      const bonusEl = document.getElementById('combo-bonus');
      if (bonusEl) {
        const qiPct = Math.round((c.tier.qiMult - 1) * 100);
        const goldPct = Math.round((c.tier.goldMult - 1) * 100);
        bonusEl.textContent = qiPct > 0 ? `+${qiPct}% QI · +${goldPct}% GOLD` : 'BUILD STYLE FLOW';
      }
    } else if (comboEl.style.display !== 'none') {
      comboEl.style.display = 'none';
    }
  }

  const cur = STORY[Math.min(state.storyStep, STORY.length - 1)];
  const proCh = getCurrentPrologueStep();
  document.getElementById('hud-act-seal').textContent = isPrologueActive()
    ? 'EVE OF ASH'
    : state.ngPlus
      ? `NG+${state.ngPlus} · ${cur.day}`
      : cur.day;

  const dgDef = getActiveDungeonDef();
  const gStat = getGauntletStatus();
  if (dgDef && gStat) {
    document.getElementById('hud-quest-title').textContent = `BOSS RUSH · WAVE ${gStat.wave}/${gStat.totalWaves}`;
    document.getElementById('hud-quest-obj').textContent = gStat.finished
      ? 'Gauntlet Conquered! Open the golden Reliquary Chest!'
      : 'Defeat all 5 Joseon Boss Echoes as fast as possible!';
    document.getElementById('hud-quest-dist').textContent = formatGauntletTime(gStat.elapsed);
  } else if (dgDef) {
    document.getElementById('hud-quest-title').textContent = `VAULT · ${dgDef.name}`;
    document.getElementById('hud-quest-obj').textContent = 'Defeat the Vault Guardian & claim the Reliquary Chest.';
    document.getElementById('hud-quest-dist').textContent = `LV.${dgDef.recLvl}`;
  } else if (proCh) {
    const target = getActiveObjectiveTarget();
    document.getElementById('hud-quest-title').textContent = `${proCh.tag} · ${proCh.title}`;
    document.getElementById('hud-quest-obj').textContent = proCh.obj;
    const d = Math.round(Math.hypot(target.x - p.x, target.z - p.z));
    document.getElementById('hud-quest-dist').textContent = `${d}m`;
  } else {
    document.getElementById('hud-quest-title').textContent = `${cur.ep} · ${cur.title}`;
    document.getElementById('hud-quest-obj').textContent = cur.obj;
    const d = Math.round(Math.hypot(cur.target.x - p.x, cur.target.z - p.z));
    document.getElementById('hud-quest-dist').textContent = `${d}m`;
  }
  updatePrologueCoachHud();

  const windBtn = document.getElementById('btn-guiding-wind');
  if (windBtn) windBtn.style.display = dgDef ? 'none' : 'flex';

  const leaveBtn = document.getElementById('btn-leave-dungeon');
  if (leaveBtn) leaveBtn.style.display = dgDef ? 'inline-flex' : 'none';

  const stBtn = document.getElementById('btn-stance');
  if (stBtn) {
    const st = STANCES[p.stance] || STANCES.dragon;
    stBtn.classList.toggle('stance-dragon', p.stance === 'dragon');
    stBtn.classList.toggle('stance-tiger', p.stance === 'tiger');
    document.getElementById('stance-kr').textContent = st.kr;
    document.getElementById('stance-lbl').textContent = p.stance === 'dragon' ? 'DRAGON' : 'TIGER';
  }

  const lockBtn = document.getElementById('btn-lock');
  if (lockBtn) lockBtn.classList.toggle('lock-active', Boolean(p.lockedEnemyId));

  for (let i = 0; i < 3; i++) {
    const cd = p.skillCds[i];
    const maxCd = [5, 7, 10][i];
    document.getElementById(`cd-arc-${i}`).setAttribute('stroke-dashoffset', String(113 * (1 - cd / maxCd)));
    const num = document.getElementById(`cd-num-${i}`);
    if (cd > 0.05) {
      num.style.display = 'flex';
      num.textContent = Math.ceil(cd);
    } else {
      num.style.display = 'none';
    }
  }

  // Streamlined Buff Bar: hide 0-stock inactive buff pills so the HUD stays clutter-free!
  for (const id of BUFF_ORDER) {
    const btn = document.getElementById(`btn-buff-${id}`);
    const val = document.getElementById(`buff-val-${id}`);
    if (!btn || !val) continue;
    const rem = state.activeBuffs[id] || 0;
    const count = state.buffElixirs[id] || 0;
    if (rem <= 0 && count <= 0) {
      btn.style.display = 'none';
      continue;
    }
    btn.style.display = 'inline-flex';
    if (rem > 0) {
      val.textContent = `${Math.ceil(rem)}s`;
      btn.classList.add(`active-${id}`);
      btn.classList.remove('empty');
    } else {
      val.textContent = String(count);
      btn.classList.remove(`active-${id}`);
      btn.classList.toggle('empty', count <= 0);
    }
  }

  // Live Dynamic Joseon World Event HUD pill
  const evPill = document.getElementById('world-event-pill');
  if (evPill) {
    const activeEvs = !dgDef && !state.photoMode ? getActiveWorldEvents() : [];
    if (activeEvs.length > 0) {
      let nearest = activeEvs[0];
      let bestDist = Math.hypot(nearest.x - p.x, nearest.z - p.z);
      for (let i = 1; i < activeEvs.length; i++) {
        const d = Math.hypot(activeEvs[i].x - p.x, activeEvs[i].z - p.z);
        if (d < bestDist) {
          bestDist = d;
          nearest = activeEvs[i];
        }
      }
      const prog = getWorldEventProgress(nearest.id);
      const progTxt = prog.requiredKills > 0 ? ` · ${prog.kills}/${prog.requiredKills}` : '';
      evPill.style.display = 'inline-flex';
      evPill.style.borderColor = nearest.cssColor;
      evPill.style.color = nearest.cssColor;
      evPill.textContent = `${nearest.icon} ${nearest.shortLabel} · ${Math.round(bestDist)}m${progTxt}`;
      evPill.title = `${nearest.name} (${nearest.kr}): ${nearest.desc}`;
    } else if (evPill.style.display !== 'none') {
      evPill.style.display = 'none';
    }
  }
}

// Show Lock-On button only when enemies are within combat radius (zero clutter in peaceful village!)
export function updateCombatContextHud(hasNearbyEnemy) {
  const lockBtn = document.getElementById('btn-lock');
  if (!lockBtn) return;
  const show = Boolean(hasNearbyEnemy || state.player.lockedEnemyId);
  lockBtn.style.display = show ? 'flex' : 'none';
}

export function updateBossHud(activeBoss) {
  const bHud = document.getElementById('boss-hud');
  if (activeBoss && !state.photoMode) {
    bHud.style.display = 'flex';
    document.getElementById('boss-name').textContent = `${activeBoss.name} (LV.${activeBoss.lvl})`;
    document.getElementById('boss-kr').textContent = activeBoss.kr || '';
    document.getElementById('boss-hp-bar').style.width = `${Math.max(0, (activeBoss.hp / activeBoss.maxHp) * 100)}%`;
    document.getElementById('boss-posture-bar').style.width = `${Math.min(100, (activeBoss.posture / activeBoss.maxPosture) * 100)}%`;
    document.getElementById('boss-phase').textContent =
      activeBoss.phase === 3 ? 'PHASE III' : activeBoss.phase === 2 ? 'PHASE II' : 'PHASE I';

    const pipsEl = document.getElementById('boss-chain-pips');
    if (pipsEl) {
      const done = activeBoss.chainCount || 0;
      const left = activeBoss.chainHitsLeft || 0;
      const total = activeBoss.chainTotal || (left > 0 || done > 0 ? done + left + 1 : 0);
      const urns = activeBoss.activeUrnCount || 0;
      let html = '';
      if (total > 1 && (left > 0 || done > 0)) {
        const dots = [];
        for (let i = 0; i < total; i++) {
          const cls = i < done ? 'chain-pip done' : i === done ? 'chain-pip next' : 'chain-pip';
          dots.push(`<span class="${cls}"></span>`);
        }
        html += `<span class="font-cinzel" style="color:var(--gold-bright); font-size:9px; letter-spacing:0.08em;">⚡ DEFLECT ${Math.min(done + 1, total)}/${total}</span><span class="chain-pip-row">${dots.join('')}</span>`;
      }
      if (urns > 0) {
        html += `<span class="boss-ward-pill font-cinzel">🔥 ASH URN WARD ×${urns} · SHATTER URNS</span>`;
      }
      pipsEl.style.display = html ? 'flex' : 'none';
      if (pipsEl._lastHtml !== html) {
        pipsEl._lastHtml = html;
        pipsEl.innerHTML = html;
      }
    }
  } else {
    bHud.style.display = 'none';
  }
}

export function updateParryAlert(active) {
  document.getElementById('btn-parry').classList.toggle('parry-alert', active);
}

export function updateInteractButton(near) {
  const ib = document.getElementById('btn-interact');
  if (!ib) return;
  if (near && !state.photoMode) {
    ib.style.display = 'inline-flex';
    const text = near.detail ? `${near.label} · ${near.detail}` : near.label;
    document.getElementById('interact-label').textContent = text;
  } else {
    ib.style.display = 'none';
  }
}

export function updateOffscreenThreats(camera, enemies) {
  const layer = document.getElementById('threat-indicator-layer');
  if (!layer) return;
  const w = window.innerWidth;
  const h = window.innerHeight;
  let used = 0;

  if (state.started && !state.paused && !state.photoMode && Array.isArray(enemies)) {
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e || e.dead || e.isDummy || e.aiState !== 'windup') continue;
      const dist = Math.hypot(e.x - state.player.x, e.z - state.player.z);
      if (dist > 22) continue;

      _threatVec.set(e.x, (e.y || 0) + 1.45, e.z).project(camera);
      const behind = _threatVec.z > 1;
      const onScreen = !behind && Math.abs(_threatVec.x) <= 0.92 && Math.abs(_threatVec.y) <= 0.9;
      if (onScreen) continue;

      let nx = behind ? -_threatVec.x : _threatVec.x;
      let ny = behind ? -_threatVec.y : _threatVec.y;
      if (Math.hypot(nx, ny) < 0.001) {
        nx = 0;
        ny = -1;
      }
      const ang = Math.atan2(-ny, nx);
      const padX = Math.min(48, w * 0.09);
      const padY = Math.min(62, h * 0.11);
      const rx = w * 0.5 - padX;
      const ry = h * 0.5 - padY;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      const sx = w * 0.5 + cosA * rx;
      const sy = h * 0.5 + sinA * ry;

      let el = threatPool[used];
      if (!el) {
        el = document.createElement('div');
        el.className = 'threat-chevron';
        el.innerHTML =
          '<svg width="26" height="26" viewBox="0 0 26 26"><path d="M23 13L5 4L10 13L5 22Z" fill="currentColor" stroke="#fff5e0" stroke-width="1.3"/></svg>';
        layer.appendChild(el);
        threatPool.push(el);
      }
      el.style.display = 'block';
      el.style.left = `${sx.toFixed(1)}px`;
      el.style.top = `${sy.toFixed(1)}px`;
      el.style.transform = `rotate(${(ang * 180) / Math.PI}deg)`;
      el.style.color = e.unblockable ? '#ef4444' : '#fbbf24';
      el.classList.toggle('parryable', !e.unblockable);
      used++;
    }
  }

  for (let i = used; i < threatPool.length; i++) {
    if (threatPool[i].style.display !== 'none') {
      threatPool[i].style.display = 'none';
    }
  }
}

export function showGameHud() {
  document.getElementById('interact-svg').innerHTML =
    '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#fff6e5" stroke-width="2"><path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 16.8l-6.2 4.5 2.4-7.4L2 9.4h7.6z"/></svg>';
  document.getElementById('title-screen').style.display = 'none';
  document.getElementById('hud-layer').style.display = 'block';
  document.getElementById('joystick-capture').style.display = 'block';
  document.getElementById('combat-cluster').style.display = 'block';
  const dock = document.getElementById('tactical-dock');
  if (dock) dock.style.display = 'flex';
  applyMobileSettings();
}

export function setupTitleScreen(onStartGame) {
  const slotsWrap = document.getElementById('title-save-slots');
  const cBtn = document.getElementById('btn-continue');
  const newBtn = document.getElementById('btn-new-game');

  const renderSlotPills = () => {
    const active = getActiveSaveSlot();
    if (slotsWrap) {
      slotsWrap.innerHTML = [1, 2, 3]
        .map((s) => {
          const info = getSaveSlotSummary(s);
          const isCur = s === active;
          const desc = info.exists ? `LV.${info.lvl} · ${info.dayLabel}` : 'Empty';
          return `<button data-title-slot="${s}" class="${isCur ? 'vermilion-btn' : 'gilded-btn'} font-cinzel" style="padding:5px 10px; border-radius:7px; font-size:10px; font-weight:700; opacity:${isCur ? 1 : 0.78};">SLOT ${s} · ${desc}</button>`;
        })
        .join('');
      slotsWrap.querySelectorAll('[data-title-slot]').forEach((b) => {
        b.onclick = () => {
          setActiveSaveSlot(Number(b.dataset.titleSlot));
          renderSlotPills();
        };
      });
    }
    const exists = hasSavedGame(active);
    if (cBtn) {
      cBtn.style.display = exists ? 'inline-block' : 'none';
      cBtn.textContent = `CONTINUE SLOT ${active}`;
      cBtn.onclick = () => onStartGame(true);
    }
    if (newBtn) {
      newBtn.textContent = exists ? `NEW JOURNEY (SLOT ${active})` : `BEGIN JOURNEY (SLOT ${active})`;
    }
  };

  renderSlotPills();
  if (newBtn) {
    newBtn.onclick = () => {
      clearSavedGame(getActiveSaveSlot());
      onStartGame(false);
    };
  }
}
