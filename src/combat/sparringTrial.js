import { playSfx } from '../core/audio.js';
import { saveGame, state } from '../core/state.js';
import { showBanner, toast } from '../ui/notifications.js';

const trial = {
  active: false,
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

export function getSparringTrialState() {
  const elapsed = Math.max(0.2, trial.elapsed);
  const dps = trial.active || trial.elapsed > 0 ? Math.round(trial.totalDmg / elapsed) : 0;
  return {
    ...trial,
    dps,
    bestDps: state.sparringBestDps || 0
  };
}

export function startSparringTrial(duration = 30) {
  trial.active = true;
  trial.duration = duration;
  trial.elapsed = 0;
  trial.timeLeft = duration;
  trial.totalDmg = 0;
  trial.hits = 0;
  trial.crits = 0;
  trial.taeguks = 0;
  trial.parries = 0;

  if (onSyncDummyHook) onSyncDummyHook();
  playSfx('chime');
  showBanner('무예 수련 · MARTIAL TRIAL', `${duration}s Sparring Benchmark Started!`);
  toast('Strike & Parry the Sparring Post (허수아비) beside Miryang Square to benchmark your DPS & Taeguk combos!', '#7ee0c3');
  renderSparringHud();
}

export function stopSparringTrial(completed = false) {
  if (!trial.active) return;
  trial.active = false;
  const elapsed = Math.max(1, trial.elapsed);
  const dps = Math.round(trial.totalDmg / elapsed);
  const prevBest = state.sparringBestDps || 0;
  const isNewRecord = completed && dps > prevBest && trial.totalDmg > 0;
  if (isNewRecord) {
    state.sparringBestDps = dps;
    saveGame();
  }

  if (onSyncDummyHook) onSyncDummyHook();
  renderSparringHud();

  if (completed) {
    playSfx('shrine');
    showBanner('MARTIAL TRIAL COMPLETE', `${dps} DPS · ${trial.totalDmg} DMG · ${trial.parries} PARRIES`);
    toast(
      `30s Trial: ${dps} DPS · ${trial.totalDmg} Total DMG · ${trial.crits} Crits · ${trial.taeguks} Taeguk · ${trial.parries} Parries${isNewRecord ? ' (NEW RECORD!)' : ''}`,
      '#fbbf24'
    );
  } else {
    toast(`Sparring Trial ended (${dps} DPS · ${trial.totalDmg} DMG).`, '#c9b898');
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
  const tEl = document.getElementById('sparring-timer');
  const mEl = document.getElementById('sparring-metrics');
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
