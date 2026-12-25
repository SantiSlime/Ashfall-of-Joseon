import { playSfx } from '../core/audio.js';
import { saveGame, state } from '../core/state.js';
import { showBanner, toast } from '../ui/notifications.js';

export const SPARRING_MODES = {
  standard: {
    id: 'standard',
    name: 'Standard Post',
    kr: '허수아비',
    short: 'STANDARD POST',
    desc: 'Open DPS & Taeguk combo benchmark with steady practice swings.'
  },
  shielded: {
    id: 'shielded',
    name: 'Bangpae Guard Drill',
    kr: '방패 훈련',
    short: 'BANGPAE SHIELD',
    desc: 'Iron-rimmed Bangpae frontal shield (82% block) — train Jangchang spear pierces, Parries & Shadowstep flanks!'
  },
  parry_chain: {
    id: 'parry_chain',
    name: 'Parry-Chain Master',
    kr: '연격 대련',
    short: 'PARRY-CHAIN ×3',
    desc: 'Rhythmic 3-hit 0.40s Cinder Vow-speed deflection chains to master boss parry timing!'
  }
};

const trial = {
  active: false,
  mode: 'standard',
  duration: 30,
  elapsed: 0,
  timeLeft: 0,
  totalDmg: 0,
  hits: 0,
  crits: 0,
  taeguks: 0,
  parries: 0
};

let onSyncDummyHook = null;

export function registerSparringDummySync(fn) {
  onSyncDummyHook = fn;
}

export function isSparringTrialActive() {
  return trial.active;
}

export function getSparringMode() {
  return trial.mode || 'standard';
}

export function getSparringTrialState() {
  const elapsed = Math.max(0.2, trial.elapsed);
  const dps = trial.active || trial.elapsed > 0 ? Math.round(trial.totalDmg / elapsed) : 0;
  const modeDef = SPARRING_MODES[trial.mode] || SPARRING_MODES.standard;
  const modeBest = state.sparringBestByMode?.[modeDef.id] || { dps: 0, parries: 0 };
  return {
    ...trial,
    modeDef,
    dps,
    bestDps: state.sparringBestDps || 0,
    modeBestDps: modeBest.dps || 0,
    modeBestParries: modeBest.parries || 0
  };
}

export function startSparringTrial(durationOrMode = 30, modeArg = 'standard') {
  let duration = 30;
  let mode = 'standard';
  if (typeof durationOrMode === 'string') {
    mode = SPARRING_MODES[durationOrMode] ? durationOrMode : 'standard';
  } else {
    duration = Number(durationOrMode) || 30;
    mode = SPARRING_MODES[modeArg] ? modeArg : 'standard';
  }

  trial.active = true;
  trial.mode = mode;
  trial.duration = duration;
  trial.elapsed = 0;
  trial.timeLeft = duration;
  trial.totalDmg = 0;
  trial.hits = 0;
  trial.crits = 0;
  trial.taeguks = 0;
  trial.parries = 0;

  const def = SPARRING_MODES[mode];
  if (onSyncDummyHook) onSyncDummyHook();
  playSfx('chime');
  showBanner(`무예 수련 · ${def.kr}`, `${duration}s ${def.name} Started!`);
  toast(`${def.name}: ${def.desc}`, '#7ee0c3');
  renderSparringHud();
}

export function stopSparringTrial(completed = false) {
  if (!trial.active) return;
  trial.active = false;
  const mode = trial.mode || 'standard';
  const def = SPARRING_MODES[mode] || SPARRING_MODES.standard;
  const elapsed = Math.max(1, trial.elapsed);
  const dps = Math.round(trial.totalDmg / elapsed);
  const prevBest = state.sparringBestDps || 0;
  if (!state.sparringBestByMode) state.sparringBestByMode = {};
  const prevMode = state.sparringBestByMode[mode] || { dps: 0, parries: 0 };
  const isNewModeRecord =
    completed &&
    ((dps > (prevMode.dps || 0) && trial.totalDmg > 0) ||
      (mode === 'parry_chain' && trial.parries > (prevMode.parries || 0)));
  const isNewRecord = (completed && dps > prevBest && trial.totalDmg > 0) || isNewModeRecord;
  if (completed && (trial.totalDmg > 0 || trial.parries > 0)) {
    if (dps > prevBest) state.sparringBestDps = dps;
    state.sparringBestByMode[mode] = {
      dps: Math.max(prevMode.dps || 0, dps),
      parries: Math.max(prevMode.parries || 0, trial.parries)
    };
    saveGame();
  }

  if (onSyncDummyHook) onSyncDummyHook();
  renderSparringHud();

  if (completed) {
    playSfx('shrine');
    showBanner(`${def.short} COMPLETE`, `${dps} DPS · ${trial.totalDmg} DMG · ${trial.parries} PARRIES`);
    toast(
      `${def.name}: ${dps} DPS · ${trial.totalDmg} Total DMG · ${trial.crits} Crits · ${trial.taeguks} Taeguk · ${trial.parries} Parries${isNewRecord ? ' (NEW RECORD!)' : ''}`,
      '#fbbf24'
    );
  } else {
    toast(`${def.name} ended (${dps} DPS · ${trial.totalDmg} DMG · ${trial.parries} Parries).`, '#c9b898');
  }
}

export function recordSparringHit(dmg, isCrit = false, isTaeguk = false) {
  if (!trial.active) return;
  trial.totalDmg += Math.max(0, Math.round(dmg));
  trial.hits++;
  if (isCrit) trial.crits++;
  if (isTaeguk) trial.taeguks++;
}

export function recordSparringParry() {
  if (!trial.active) return;
  trial.parries++;
}

export function renderSparringHud() {
  if (typeof document === 'undefined') return;
  const el = document.getElementById('sparring-hud');
  if (!el) return;
  if (!trial.active || state.photoMode) {
    el.style.display = 'none';
    return;
  }
  el.style.display = 'flex';
  const s = getSparringTrialState();
  const titleEl = document.getElementById('sparring-title');
  const tEl = document.getElementById('sparring-timer');
  const mEl = document.getElementById('sparring-metrics');
  if (titleEl) titleEl.textContent = `⚔️ SPARRING · ${s.modeDef.short}`;
  if (tEl) tEl.textContent = `${Math.max(0, s.timeLeft).toFixed(1)}s`;
  if (mEl) {
    mEl.innerHTML =
      `<span>DPS <strong style="color:var(--gold-bright);">${s.dps}</strong></span>` +
      `<span>DMG <strong style="color:var(--hanji);">${s.totalDmg}</strong></span>` +
      `<span>CRIT <strong style="color:#fbbf24;">${s.crits}</strong></span>` +
      `<span>TAEGUK <strong style="color:var(--jade-bright);">${s.taeguks}</strong></span>` +
      `<span>PARRY <strong style="color:#93c5fd;">${s.parries}</strong></span>`;
  }
}

export function updateSparringTrial(dt) {
  if (!trial.active) return;
  if (state.activeDungeon) {
    stopSparringTrial(false);
    return;
  }
  trial.elapsed += dt;
  trial.timeLeft -= dt;
  if (trial.timeLeft <= 0) {
    trial.timeLeft = 0;
    stopSparringTrial(true);
    return;
  }
  renderSparringHud();
}
