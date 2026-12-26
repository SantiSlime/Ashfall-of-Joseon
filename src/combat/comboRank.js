/**
 * Joseon Martial Combo Rank Meter (연격 · COMBO) & Flow Rewards.
 *
 * Rewards stylish, varied action combat (strikes, crits, executions, Taeguk
 * detonations, parries, boss parry chains, Shadowstep dodges, weapon swaps,
 * Qi arts & ally assists) with escalating Qi regeneration & Gold drop bonuses.
 */

import { recordPeakCombo } from '../core/state.js';

export const COMBO_TIERS = [
  { id: 'none', grade: '', kr: '연격', label: 'COMBO', minScore: 0, qiMult: 1.0, goldMult: 1.0, color: '#c9b898' },
  { id: 'C', grade: 'C', kr: '기세', label: 'MOMENTUM', minScore: 85, qiMult: 1.15, goldMult: 1.1, color: '#7ee0c3' },
  { id: 'B', grade: 'B', kr: '열화', label: 'BLAZE', minScore: 225, qiMult: 1.25, goldMult: 1.2, color: '#60a5fa' },
  { id: 'A', grade: 'A', kr: '파죽', label: 'UNSTOPPABLE', minScore: 440, qiMult: 1.32, goldMult: 1.28, color: '#f6d58e' },
  { id: 'S', grade: 'S', kr: '무쌍', label: 'PEERLESS', minScore: 740, qiMult: 1.4, goldMult: 1.35, color: '#ff6a33' }
];

const BASE_EVENT_POINTS = {
  hit: 24,
  crit: 36,
  skill: 52,
  swap: 42,
  ally: 48,
  shadowstep: 72,
  parry: 78,
  parry_chain: 105,
  execute: 95,
  taeguk: 115,
  ultimate: 120
};

const COMBO_DECAY_SECONDS = 5.5;

const combo = {
  hits: 0,
  score: 0,
  timer: 0,
  peakHits: 0,
  peakGrade: '',
  recentKinds: []
};

export function resolveComboTier(score = combo.score) {
  let tier = COMBO_TIERS[0];
  for (let i = 1; i < COMBO_TIERS.length; i++) {
    if (score >= COMBO_TIERS[i].minScore) tier = COMBO_TIERS[i];
  }
  return tier;
}

export function recordComboEvent(kind = 'hit', overridePts = null) {
  const prevTier = resolveComboTier(combo.score);
  const ptsBase = typeof overridePts === 'number' ? overridePts : BASE_EVENT_POINTS[kind] || 24;

  // Reward chaining distinct combat verbs instead of single-button spam
  const repeats = combo.recentKinds.filter((k) => k === kind).length;
  const varietyMult = repeats === 0 ? 1.3 : repeats === 1 ? 1.0 : repeats === 2 ? 0.82 : 0.65;

  if (kind !== 'swap') {
    combo.hits += 1;
  } else if (combo.hits === 0) {
    // Don't start an empty combo from a town weapon swap outside combat
    return { hits: 0, score: 0, tier: COMBO_TIERS[0], promoted: false };
  }

  combo.score = Math.min(1200, Math.round(combo.score + ptsBase * varietyMult));
  combo.timer = COMBO_DECAY_SECONDS;
  combo.recentKinds.push(kind);
  if (combo.recentKinds.length > 4) combo.recentKinds.shift();

  const nextTier = resolveComboTier(combo.score);
  if (combo.hits > combo.peakHits) combo.peakHits = combo.hits;
  const gradeOrder = ['', 'C', 'B', 'A', 'S'];
  if (gradeOrder.indexOf(nextTier.grade) > gradeOrder.indexOf(combo.peakGrade)) {
    combo.peakGrade = nextTier.grade;
  }
  recordPeakCombo(nextTier.grade, combo.hits);

  return {
    hits: combo.hits,
    score: combo.score,
    tier: nextTier,
    promoted: Boolean(nextTier.grade && nextTier.id !== prevTier.id)
  };
}

export function penalizeComboOnPlayerHit() {
  if (combo.hits <= 0) return;
  if (combo.hits < 4) {
    resetComboRank();
    return;
  }
  combo.score = Math.floor(combo.score * 0.5);
  combo.hits = Math.max(1, Math.floor(combo.hits * 0.6));
  combo.timer = Math.min(combo.timer, 3.2);
}

export function resetComboRank() {
  combo.hits = 0;
  combo.score = 0;
  combo.timer = 0;
  combo.recentKinds.length = 0;
}

export function updateComboRank(dt) {
  if (combo.timer <= 0) return;
  combo.timer = Math.max(0, combo.timer - dt);
  if (combo.timer <= 0) {
    resetComboRank();
  }
}

export function getComboQiMultiplier() {
  return combo.timer > 0 ? resolveComboTier(combo.score).qiMult : 1.0;
}

export function getComboGoldMultiplier() {
  return combo.timer > 0 ? resolveComboTier(combo.score).goldMult : 1.0;
}

export function getComboState() {
  const tier = resolveComboTier(combo.score);
  const idx = COMBO_TIERS.indexOf(tier);
  const nextTier = idx < COMBO_TIERS.length - 1 ? COMBO_TIERS[idx + 1] : null;
  const progressPct = nextTier
    ? Math.max(0, Math.min(100, ((combo.score - tier.minScore) / Math.max(1, nextTier.minScore - tier.minScore)) * 100))
    : 100;
  return {
    active: combo.timer > 0 && combo.hits >= 2,
    hits: combo.hits,
    score: combo.score,
    timer: combo.timer,
    maxTimer: COMBO_DECAY_SECONDS,
    timerPct: Math.max(0, Math.min(100, (combo.timer / COMBO_DECAY_SECONDS) * 100)),
    tier,
    nextTier,
    progressPct,
    peakHits: combo.peakHits,
    peakGrade: combo.peakGrade
  };
}
