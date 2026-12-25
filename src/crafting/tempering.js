import { MATS, RARITY, rollItemAffix } from '../core/constants.js';
import { playSfx } from '../core/audio.js';
import { addCompanionBond, emitPrologueEvent, gainXp, notifyHudUpdate, recalcStats, recordCompanionDeed, saveGame, state } from '../core/state.js';
import { toast } from '../ui/notifications.js';
import { gainMasteryXp, rollBonusYield, rollMasterworkCraft } from './mastery.js';

export const MAX_TEMPER = 5;

export function canReforgeAffix(item) {
  if (!item || !['rare', 'masterwork', 'relic'].includes(item.rarity)) return false;
  return (state.materials.jade || 0) >= 1 && state.gold >= 40;
}

export function reforgeItemAffix(item) {
  if (!item || !['rare', 'masterwork', 'relic'].includes(item.rarity)) {
    toast('Only Rare, Masterwork, or Relic gear can be Reforged.', '#f27268');
    return false;
  }
  if (!canReforgeAffix(item)) {
    toast('Requires 1× Celadon Jade and 40 냥 to Reforge affix!', '#f27268');
    return false;
  }
  state.materials.jade -= 1;
  state.gold -= 40;
  const oldId = item.affix?.id;
  let nextAffix = rollItemAffix(item.rarity);
  for (let tries = 0; tries < 6 && nextAffix && nextAffix.id === oldId; tries++) {
    nextAffix = rollItemAffix(item.rarity);
  }
  item.affix = nextAffix;
  recalcStats();
  gainMasteryXp('smithing', 24);
  playSfx('anvil');
  playSfx('chime');
  toast(`Reforged ${formatGearName(item)} → ✦ ${item.affix.text}!`, '#7ee0c3');
  notifyHudUpdate();
  saveGame();
  return true;
}

// Master Jang's Smithy coordinates for forge-side proximity bonus
const JANG_FORGE_POS = { x: -10, z: 16 };

// Tempering costs per target level (+1 to +5) using Iron, Coal, and Celadon Jade
export const TEMPER_COSTS = {
  1: { iron: 1, coal: 1 },
  2: { iron: 2, coal: 1 },
  3: { iron: 2, coal: 2, jade: 1 },
  4: { iron: 3, coal: 2, jade: 2 },
  5: { iron: 4, coal: 3, jade: 3 }
};

const TEMPER_GAINS = {
  weapon: { atk: 4, def: 1, hp: 6 },
  armor: { atk: 1, def: 3, hp: 15 },
  talisman: { atk: 2, def: 2, hp: 10 }
};

export function formatGearName(item) {
  const lvl = item.temper || 0;
  return lvl > 0 ? `${item.name} +${lvl}` : item.name;
}

export function isNearMasterJang() {
  const p = state.player;
  return Math.hypot(p.x - JANG_FORGE_POS.x, p.z - JANG_FORGE_POS.z) <= 14;
}

export function getTemperCost(item) {
  const next = (item.temper || 0) + 1;
  if (next > MAX_TEMPER) return null;
  return TEMPER_COSTS[next];
}

export function getTemperGain(item) {
  return TEMPER_GAINS[item.slot] || TEMPER_GAINS.weapon;
}

export function canTemperGear(item) {
  const cost = getTemperCost(item);
  if (!cost) return false;
  return Object.entries(cost).every(([k, v]) => (state.materials[k] || 0) >= v);
}

export function temperGear(item, minigameBonus = 0, bonusSmithXp = 0) {
  if (!item) return false;
  const cur = item.temper || 0;
  if (cur >= MAX_TEMPER) {
    toast(`${formatGearName(item)} is already tempered to +${MAX_TEMPER}!`, '#f6d58e');
    return false;
  }
  const cost = getTemperCost(item);
  if (!canTemperGear(item)) {
    toast('Missing Iron, Coal, or Celadon Jade for tempering!', '#f27268');
    return false;
  }

  Object.entries(cost).forEach(([k, v]) => {
    state.materials[k] -= v;
  });

  const next = cur + 1;
  const baseGain = getTemperGain(item);
  const atForge = isNearMasterJang();
  const extraChance = (atForge ? 0.1 : 0) + (state.player.masterworkSkillBonus || 0) + minigameBonus;
  const masterworkSurge = minigameBonus >= 1.0 || rollMasterworkCraft('smithing', extraChance);
  const mult = masterworkSurge ? 1.5 : 1.0;

  const dAtk = Math.round(baseGain.atk * mult);
  const dDef = Math.round(baseGain.def * mult);
  const dHp = Math.round(baseGain.hp * mult);

  item.temper = next;
  item.atk = (item.atk || 0) + dAtk;
  item.def = (item.def || 0) + dDef;
  item.hp = (item.hp || 0) + dHp;

  recordCompanionDeed('jang', 1);
  const jBond = addCompanionBond('jang', masterworkSurge ? 5 : 3, 'deed');
  gainXp(20 + next * 10);
  const smithXp = Math.round((25 + next * 12) * (atForge ? 1.25 : 1)) + bonusSmithXp;
  gainMasteryXp('smithing', smithXp);

  playSfx('anvil');
  playSfx('chime');
  toast(
    masterworkSurge
      ? `Masterwork Temper Surge! ${formatGearName(item)} (+${dAtk} ATK, +${dDef} DEF, +${dHp} HP · +${jBond.applied} Jang Bond)`
      : `Tempered ${formatGearName(item)} (+${dAtk} ATK, +${dDef} DEF, +${dHp} HP · +${jBond.applied} Jang Bond)`,
    masterworkSurge ? '#c084fc' : RARITY[item.rarity].color
  );
  if (jBond.cappedReason) toast(jBond.cappedReason, '#fbbf24');
  emitPrologueEvent('craft_or_temper');
  notifyHudUpdate();
  saveGame();
  return true;
}

// Compute salvage material & gold breakdown for an unequipped gear item
export function getSalvageYield(item) {
  const r = item.rarity || 'common';
  const isTalisman = item.slot === 'talisman';
  const mats = {};

  if (isTalisman) {
    if (r === 'common') {
      mats.ginseng = 1;
      mats.iron = 1;
    } else if (r === 'uncommon') {
      mats.ginseng = 2;
      mats.mugwort = 1;
    } else if (r === 'rare') {
      mats.mugwort = 2;
      mats.jade = 1;
    } else if (r === 'masterwork') {
      mats.mugwort = 2;
      mats.jade = 2;
      mats.pearl = 1;
    } else {
      mats.mugwort = 3;
      mats.jade = 3;
      mats.pearl = 2;
    }
  } else {
    if (r === 'common') {
      mats.iron = 1;
      mats.coal = 1;
    } else if (r === 'uncommon') {
      mats.iron = 2;
      mats.coal = 1;
    } else if (r === 'rare') {
      mats.iron = 2;
      mats.coal = 2;
      mats.jade = 1;
    } else if (r === 'masterwork') {
      mats.iron = 3;
      mats.coal = 2;
      mats.jade = 2;
      mats.pearl = 1;
    } else {
      mats.iron = 4;
      mats.coal = 3;
      mats.jade = 3;
      mats.pearl = 2;
    }
  }

  // Partial refund for tempered gear
  const t = item.temper || 0;
  if (t > 0) {
    mats.iron = (mats.iron || 0) + t;
    mats.coal = (mats.coal || 0) + Math.ceil(t * 0.5);
    if (t >= 3) mats.jade = (mats.jade || 0) + 1;
  }

  const goldByRarity = { common: 12, uncommon: 22, rare: 36, masterwork: 55, relic: 80 };
  const xpByRarity = { common: 15, uncommon: 22, rare: 30, masterwork: 40, relic: 50 };

  return {
    mats,
    gold: (goldByRarity[r] || 12) + t * 8,
    smithXp: (xpByRarity[r] || 15) + t * 6
  };
}

export function salvageItem(inventoryIndex) {
  if (inventoryIndex < 0 || inventoryIndex >= state.inventory.length) return false;
  const item = state.inventory.splice(inventoryIndex, 1)[0];
  const { mats, gold, smithXp } = getSalvageYield(item);

  const bonus = rollBonusYield('smithing');
  if (bonus > 0) {
    const primaryKey = item.slot === 'talisman' ? 'mugwort' : 'iron';
    mats[primaryKey] = (mats[primaryKey] || 0) + bonus;
  }

  Object.entries(mats).forEach(([k, v]) => {
    state.materials[k] = (state.materials[k] || 0) + v;
  });
  state.gold += gold;

  gainMasteryXp('smithing', smithXp);
  playSfx('hit');
  playSfx('chime');

  const summary = Object.entries(mats)
    .map(([k, v]) => `${MATS[k].icon}+${v}`)
    .join(' ');
  toast(
    `Salvaged ${formatGearName(item)} → ${summary} · +${gold} 냥${bonus ? ' (Mastery Bonus!)' : ''}`,
    bonus ? '#f6d58e' : '#7ee0c3'
  );
  notifyHudUpdate();
  saveGame();
  return true;
}

export function salvageAllCommon() {
  let count = 0;
  const totalMats = {};
  let totalGold = 0;
  let totalSmithXp = 0;

  for (let i = state.inventory.length - 1; i >= 0; i--) {
    if (state.inventory[i].rarity === 'common' && (state.inventory[i].temper || 0) === 0) {
      const item = state.inventory.splice(i, 1)[0];
      const { mats, gold, smithXp } = getSalvageYield(item);
      const bonus = rollBonusYield('smithing');
      if (bonus > 0) {
        const primaryKey = item.slot === 'talisman' ? 'mugwort' : 'iron';
        mats[primaryKey] = (mats[primaryKey] || 0) + bonus;
      }
      Object.entries(mats).forEach(([k, v]) => {
        totalMats[k] = (totalMats[k] || 0) + v;
        state.materials[k] = (state.materials[k] || 0) + v;
      });
      totalGold += gold;
      totalSmithXp += smithXp;
      count++;
    }
  }

  if (count === 0) return 0;
  state.gold += totalGold;
  gainMasteryXp('smithing', totalSmithXp);
  playSfx('hit');
  playSfx('chime');

  const summary = Object.entries(totalMats)
    .map(([k, v]) => `${MATS[k].icon}+${v}`)
    .join(' ');
  toast(`Salvaged ${count} common items → ${summary} · +${totalGold} 냥`, '#7ee0c3');
  notifyHudUpdate();
  saveGame();
  return count;
}
