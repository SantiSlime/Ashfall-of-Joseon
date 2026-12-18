import { playSfx } from '../core/audio.js';
import { notifyHudUpdate, recalcStats, saveGame, state } from '../core/state.js';
import { flashScreen } from '../combat/vfx.js';
import { popWorldText, toast } from '../ui/notifications.js';

export const BUFF_DURATION = 90; // seconds

export const BUFF_DEFS = {
  atk: {
    id: 'atk',
    name: 'Crimson Tiger Draught',
    short: 'ATK',
    hotkey: '4',
    icon: '⚔️',
    rarity: 'uncommon',
    color: '#ff6a33',
    effect: '+35% Attack Power (90s)',
    pop: '+35% ATK!',
    flash: 'rgba(255,106,51,0.32)'
  },
  def: {
    id: 'def',
    name: 'Iron Tortoise Decoction',
    short: 'DEF',
    hotkey: '5',
    icon: '🛡️',
    rarity: 'uncommon',
    color: '#f6d58e',
    effect: '+12 DEF & -20% Damage Taken (90s)',
    pop: 'IRON WARD!',
    flash: 'rgba(217,174,89,0.32)'
  },
  qi: {
    id: 'qi',
    name: 'Celadon Spirit Tea',
    short: 'QI',
    hotkey: '6',
    icon: '🍵',
    rarity: 'rare',
    color: '#7ee0c3',
    effect: '+8 Qi/sec Regeneration (90s)',
    pop: 'QI FLOW!',
    flash: 'rgba(126,224,195,0.32)'
  }
};

export const BUFF_ORDER = ['atk', 'def', 'qi'];

export function drinkBuffElixir(buffId) {
  if (!state.started) return false;
  const def = BUFF_DEFS[buffId];
  if (!def) return false;
  const count = state.buffElixirs[buffId] || 0;
  if (count <= 0) {
    toast(`No ${def.name} in satchel — brew at Alchemy!`, '#f27268');
    return false;
  }

  state.buffElixirs[buffId] = count - 1;
  state.activeBuffs[buffId] = BUFF_DURATION;
  recalcStats();
  playSfx('chime');
  flashScreen(def.flash, 0.34);
  const p = state.player;
  popWorldText(p.x, p.y + 2.35, p.z, def.pop, def.color, 18);
  toast(`${def.name} active (${BUFF_DURATION}s): ${def.effect}`, def.color);
  notifyHudUpdate();
  saveGame();
  return true;
}

export function updateActiveBuffs(dt) {
  const b = state.activeBuffs;
  let needsRecalc = false;

  for (const id of BUFF_ORDER) {
    if (b[id] > 0) {
      b[id] = Math.max(0, b[id] - dt);
      if (id === 'qi' && b[id] > 0) {
        const p = state.player;
        p.qi = Math.min(p.maxQi, p.qi + dt * 8);
      }
      if (b[id] === 0) {
        needsRecalc = true;
        toast(`${BUFF_DEFS[id].name} wore off.`, '#c9b898');
      }
    }
  }

  if (needsRecalc) {
    recalcStats();
    notifyHudUpdate();
  }
}

export function getDefenseBuffMultiplier() {
  return state.activeBuffs.def > 0 ? 0.8 : 1.0;
}
