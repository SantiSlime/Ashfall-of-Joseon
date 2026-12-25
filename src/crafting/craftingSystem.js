import { RARITY, rollItemAffix } from '../core/constants.js';
import { playSfx } from '../core/audio.js';
import {
  addCompanionBond,
  emitPrologueEvent,
  gainXp,
  notifyAppearanceUpdate,
  notifyHudUpdate,
  recalcStats,
  recordCompanionDeed,
  saveGame,
  state
} from '../core/state.js';
import { advanceStory } from '../quests/questSystem.js';
import { toast } from '../ui/notifications.js';
import { gainMasteryXp, rollMasterworkCraft } from './mastery.js';
import { RECIPES } from './recipes.js';
import { isNearMasterJang } from './tempering.js';

const RARITY_LADDER = ['common', 'uncommon', 'rare', 'masterwork'];

function promoteRarity(rarity) {
  const idx = RARITY_LADDER.indexOf(rarity);
  if (idx < 0 || idx >= RARITY_LADDER.length - 1) return rarity;
  return RARITY_LADDER[idx + 1];
}

export function canCraftRecipe(recipe) {
  return Object.entries(recipe.cost).every(([k, v]) => (state.materials[k] || 0) >= v);
}

export function craftRecipe(index, minigameBonus = 0, bonusMasteryXp = 0) {
  const r = RECIPES[index];
  if (!r) return false;
  if (!canCraftRecipe(r)) {
    toast('Missing materials!', '#f27268');
    return false;
  }

  Object.entries(r.cost).forEach(([k, v]) => {
    state.materials[k] -= v;
  });

  const skillId = r.cat === 'Blacksmith' ? 'smithing' : 'herbalism';
  const jangBondBonus = skillId === 'smithing' ? Math.min(0.12, (state.bonds.jang || 0) * 0.0012) : 0;
  const skillTreeBonus = state.player.masterworkSkillBonus || 0;
  const forgeBonus = (skillId === 'smithing' && isNearMasterJang() ? 0.1 : 0) + jangBondBonus + skillTreeBonus + minigameBonus;
  const isMasterworkProc = minigameBonus >= 1.0 || rollMasterworkCraft(skillId, forgeBonus);

  if (r.out.type === 'elixir') {
    const qty = r.out.qty + (isMasterworkProc ? 1 : 0);
    state.elixirs += qty;
    if (state.storyStep === 6) {
      advanceStory(7, 'Blight-Ward Elixir brewed! Head east to the Sunken Kiln Ruins.');
    }
    toast(
      isMasterworkProc ? `Masterwork Brew! Crafted ${qty}× ${r.name}!` : `Crafted ${qty}× ${r.name}!`,
      isMasterworkProc ? '#c084fc' : RARITY[r.rarity].color
    );
  } else if (r.out.type === 'buff') {
    const qty = r.out.qty + (isMasterworkProc ? 1 : 0);
    state.buffElixirs[r.out.buffId] = (state.buffElixirs[r.out.buffId] || 0) + qty;
    toast(
      isMasterworkProc ? `Masterwork Brew! Crafted ${qty}× ${r.name}!` : `Crafted ${qty}× ${r.name}!`,
      isMasterworkProc ? '#c084fc' : RARITY[r.rarity].color
    );
  } else {
    const rarity = isMasterworkProc ? promoteRarity(r.rarity) : r.rarity;
    const statMult = isMasterworkProc ? 1.22 : 1.0;
    const item = {
      id: 'cr_' + Date.now() + Math.random().toString(16).slice(2, 6),
      name: r.name,
      rarity,
      slot: r.out.slot,
      ...(r.out.weaponClass ? { weaponClass: r.out.weaponClass } : {}),
      ...(r.out.setId ? { setId: r.out.setId } : {}),
      atk: Math.round(r.out.atk * statMult),
      def: Math.round(r.out.def * statMult),
      hp: Math.round(r.out.hp * statMult),
      temper: 0,
      affix: rollItemAffix(rarity)
    };
    state.inventory.push(item);
    recordCompanionDeed('jang', 1);
    const jBond = addCompanionBond('jang', isMasterworkProc ? 6 : 4, 'deed');
    if ((r.id === 'r_hwando' || r.id === 'r_spear_iron' || r.id === 'r_bow_pine') && state.storyStep === 2) {
      advanceStory(3, `${r.name} forged! The Hongyegyo Bridge seal dissolves.`);
    }
    toast(
      isMasterworkProc
        ? `Masterwork Craft! Forged ${item.name} (+22% stats · +${jBond.applied} Jang Bond)!`
        : `Crafted ${item.name}! (+${jBond.applied} Jang Bond)`,
      RARITY[item.rarity].color
    );
    if (jBond.cappedReason) toast(jBond.cappedReason, '#fbbf24');
  }

  const masteryXp =
    Math.round(r.xp * 0.65 * (isNearMasterJang() && skillId === 'smithing' ? 1.25 : 1)) + bonusMasteryXp;
  gainMasteryXp(skillId, masteryXp);
  gainXp(r.xp);
  playSfx('chime');
  emitPrologueEvent('craft_or_temper');
  notifyHudUpdate();
  saveGame();
  return true;
}

export function equipItem(inventoryIndex) {
  if (inventoryIndex < 0 || inventoryIndex >= state.inventory.length) return false;
  const item = state.inventory.splice(inventoryIndex, 1)[0];
  state.inventory.push(state.equipped[item.slot]);
  state.equipped[item.slot] = item;
  recalcStats();
  notifyAppearanceUpdate();
  notifyHudUpdate();
  saveGame();
  return true;
}

export function equipSecondaryWeapon(inventoryIndex) {
  if (inventoryIndex < 0 || inventoryIndex >= state.inventory.length) return false;
  const item = state.inventory[inventoryIndex];
  if (item.slot !== 'weapon') return false;
  state.inventory.splice(inventoryIndex, 1);
  if (state.equipped.secondaryWeapon) {
    state.inventory.push(state.equipped.secondaryWeapon);
  }
  state.equipped.secondaryWeapon = item;
  playSfx('stance');
  toast(`Assigned ${item.name} to Off-Hand Hot-Swap Slot (Key X)!`, '#7ee0c3');
  notifyHudUpdate();
  saveGame();
  return true;
}
