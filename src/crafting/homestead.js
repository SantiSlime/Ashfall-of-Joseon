import { HANBOK_DYES, MATS } from '../core/constants.js';
import { playSfx } from '../core/audio.js';
import {
  gainXp,
  notifyAppearanceUpdate,
  notifyHudUpdate,
  saveGame,
  state
} from '../core/state.js';
import { gainMasteryXp, rollBonusYield } from './mastery.js';
import { toast } from '../ui/notifications.js';

// Clinic Medicinal Herb Garden Seeds (grow across in-game hours / Time-Dial meditation!)
export const GARDEN_SEEDS = [
  {
    id: 'ginseng_seed',
    name: 'Moon-Root Ginseng Cuttings',
    kr: '월근 인삼',
    growHours: 4,
    goldCost: 15,
    yieldMat: 'ginseng',
    yieldQty: 3,
    xp: 30,
    desc: 'Grows in 4 in-game hours (1 Time-Dial meditation). Yields 3× Moon-Root Ginseng.'
  },
  {
    id: 'mugwort_seed',
    name: 'Ash-Bloom Mugwort Spores',
    kr: '재꽃 쑥',
    growHours: 5,
    goldCost: 28,
    yieldMat: 'mugwort',
    yieldQty: 3,
    xp: 40,
    desc: 'Grows in 5 in-game hours. Yields 3× Ash-Bloom Mugwort for rare Alchemy.'
  },
  {
    id: 'lotus_seed',
    name: 'Celadon Dew Lotus Bulbs',
    kr: '청자 연꽃',
    growHours: 8,
    goldCost: 55,
    yieldMat: 'pearl',
    yieldQty: 1,
    extraMat: 'mugwort',
    extraQty: 2,
    xp: 65,
    desc: 'Grows in 8 in-game hours. Yields 2× Mugwort + 1× Moonlight Pearl!'
  }
];

export function getPlotStatus(plot) {
  if (!plot || !plot.seed) return { empty: true, pct: 0, ready: false, remHours: 0, seedDef: null };
  const seedDef = GARDEN_SEEDS.find((s) => s.id === plot.seed);
  if (!seedDef) return { empty: true, pct: 0, ready: false, remHours: 0, seedDef: null };
  const elapsed = Math.max(0, (state.totalHoursElapsed || 0) - (plot.plantedAt || 0));
  const pct = Math.min(100, Math.round((elapsed / seedDef.growHours) * 100));
  const remHours = Math.max(0, seedDef.growHours - elapsed);
  return { empty: false, pct, ready: elapsed >= seedDef.growHours, remHours, seedDef };
}

export function plantGardenSeed(plotId, seedId) {
  const plot = state.gardenPlots?.[plotId];
  const seed = GARDEN_SEEDS.find((s) => s.id === seedId);
  if (!plot || !seed) return false;
  if (plot.seed) {
    toast('Harvest this plot first before planting new cuttings.', '#c9b898');
    return false;
  }
  if (state.gold < seed.goldCost) {
    toast(`You need ${seed.goldCost} 냥 for ${seed.name}.`, '#f27268');
    return false;
  }
  state.gold -= seed.goldCost;
  plot.seed = seed.id;
  plot.plantedAt = state.totalHoursElapsed || 0;
  plot.growHours = seed.growHours;
  playSfx('chime');
  toast(`Planted ${seed.name} in Clinic Plot #${plotId + 1}! (Ready in ${seed.growHours}h — use Time Dial to meditate!)`, '#6ee7b7');
  notifyHudUpdate();
  saveGame();
  return true;
}

export function harvestGardenPlot(plotId) {
  const plot = state.gardenPlots?.[plotId];
  const st = getPlotStatus(plot);
  if (st.empty || !st.ready || !st.seedDef) {
    toast(`Still growing (${st.remHours.toFixed(1)}h left) — tap the Time Dial to meditate!`, '#c9b898');
    return false;
  }
  const sd = st.seedDef;
  const bonus = rollBonusYield('herbalism');
  const mainQty = sd.yieldQty + bonus;
  state.materials[sd.yieldMat] = (state.materials[sd.yieldMat] || 0) + mainQty;
  let extraStr = '';
  if (sd.extraMat) {
    state.materials[sd.extraMat] = (state.materials[sd.extraMat] || 0) + sd.extraQty;
    extraStr = ` & ${sd.extraQty}× ${MATS[sd.extraMat].name}`;
  }
  plot.seed = null;
  plot.plantedAt = 0;

  gainMasteryXp('herbalism', sd.xp);
  gainXp(sd.xp);
  playSfx('chime');
  toast(
    `Garden Harvested: ${mainQty}× ${MATS[sd.yieldMat].name}${extraStr}${bonus ? ' (Mastery Bonus!)' : ''}!`,
    '#6ee7b7'
  );
  notifyHudUpdate();
  saveGame();
  return true;
}

export function canUnlockDye(dye) {
  if (state.unlockedDyes.includes(dye.id)) return true;
  if (state.gold < dye.goldCost) return false;
  return Object.entries(dye.mats || {}).every(([k, v]) => (state.materials[k] || 0) >= v);
}

export function unlockOrEquipDye(dyeId) {
  const dye = HANBOK_DYES.find((d) => d.id === dyeId);
  if (!dye) return false;

  if (!state.unlockedDyes.includes(dye.id)) {
    if (!canUnlockDye(dye)) {
      toast(`Requires ${dye.goldCost} 냥 and dye pigments to craft ${dye.name}.`, '#f27268');
      return false;
    }
    state.gold -= dye.goldCost;
    Object.entries(dye.mats || {}).forEach(([k, v]) => {
      state.materials[k] -= v;
    });
    state.unlockedDyes.push(dye.id);
    gainMasteryXp('herbalism', 25);
    toast(`Crafted & Dyed Hanbok: ${dye.name} (${dye.kr})!`, '#f6d58e');
  } else {
    toast(`Wore Hanbok Dye: ${dye.name} (${dye.kr})`, '#7ee0c3');
  }

  state.equippedDye = dye.id;
  playSfx('chime');
  notifyAppearanceUpdate();
  notifyHudUpdate();
  saveGame();
  return true;
}
