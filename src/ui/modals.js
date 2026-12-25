import {
  ASSIST_DEFS,
  GEAR_SETS,
  HANBOK_DYES,
  MATS,
  NIGHT_MARKET_ITEMS,
  RARITY,
  SHRINE_DEFS,
  SKILL_TREE,
  WAYSTONES,
  WEAPON_BRANCHES,
  WEAPON_CLASSES,
  WEATHER_TYPES
} from '../core/constants.js';
import { playSfx } from '../core/audio.js';
import { getGamepadName, isGamepadConnected, setTrackedModalType } from '../core/gamepad.js';
import {
  addCompanionBond,
  ensureRapportState,
  exportSaveJson,
  getActiveSaveSlot,
  getBondTier,
  getCompanionGateInfo,
  getInGameDayIndex,
  getSaveSlotSummary,
  importSaveJson,
  loadGame,
  notifyAppearanceUpdate,
  notifyHudUpdate,
  notifySettingsApply,
  saveGame,
  setActiveSaveSlot,
  startNewGamePlus,
  state,
  unlockOrSelectBranch,
  unlockSkillNode
} from '../core/state.js';
import { setActiveCompanion } from '../combat/companionAssist.js';
import { swapWeapons } from '../combat/combatSystem.js';
import { BUFF_DEFS, BUFF_ORDER, drinkBuffElixir } from '../crafting/buffs.js';
import {
  canCraftRecipe,
  craftRecipe,
  equipItem,
  equipSecondaryWeapon
} from '../crafting/craftingSystem.js';
import {
  canUnlockDye,
  GARDEN_SEEDS,
  getPlotStatus,
  harvestGardenPlot,
  plantGardenSeed,
  unlockOrEquipDye
} from '../crafting/homestead.js';
import { getEffectiveMasterworkChance, getMasteryInfo, LIFE_SKILLS } from '../crafting/mastery.js';
import { startMinigame } from '../crafting/minigames.js';
import { RECIPES } from '../crafting/recipes.js';
import {
  canReforgeAffix,
  canTemperGear,
  formatGearName,
  getSalvageYield,
  getTemperCost,
  getTemperGain,
  isNearMasterJang,
  MAX_TEMPER,
  reforgeItemAffix,
  salvageAllCommon,
  salvageItem,
  temperGear
} from '../crafting/tempering.js';
import { DUNGEON_DEFS } from '../dungeons/dungeonDefs.js';
import { enterDungeon, exitDungeon, formatGauntletTime } from '../dungeons/dungeonSystem.js';
import { acceptBounty, BOUNTY_DEFS, claimBounty } from '../quests/bounties.js';
import { canDeduceCase, DEDUCTION_CASES, performDeduction } from '../quests/deduction.js';
import { canCompleteSideQuest } from '../quests/questSystem.js';
import { COMPANION_DEFS, LORE_SCROLLS, SIDE_QUESTS, STORY } from '../quests/storyData.js';
import { canTreatPatient, getCuredPatientCount, treatPatient, TRIAGE_PATIENTS } from '../quests/triage.js';
import { setWeatherMode } from '../world/weather.js';
import { getItemIconSvg } from './icons.js';
import { showBanner, toast } from './notifications.js';
import { getPortraitSvg } from './portraits.js';


let bondEventRunner = null;
let counselRunner = null;
let endingModalOpener = null;
let photoModeToggleHook = null;
let ngPlusHook = null;

export function registerBondEventRunner(fn) {
  bondEventRunner = fn;
}

export function registerCounselRunner(fn) {
  counselRunner = fn;
}

export function registerEndingModalOpener(fn) {
  endingModalOpener = fn;
}

export function registerPhotoModeHook(fn) {
  photoModeToggleHook = fn;
}

export function registerModalNgPlusHook(fn) {
  ngPlusHook = fn;
}

export function closeModal() {
  const modal = document.getElementById('menu-modal');
  const body = document.getElementById('modal-body');
  if (body) {
    body.querySelectorAll('canvas').forEach((c) => {
      c.width = 0;
      c.height = 0;
    });
    body.innerHTML = '';
  }
  if (modal) modal.style.display = 'none';
  state.paused = false;
}

function renderTemperPips(level = 0) {
  let pips = '<span class="temper-pips">';
  for (let i = 1; i <= MAX_TEMPER; i++) {
    pips += `<span class="temper-pip${i <= level ? ' filled' : ''}"></span>`;
  }
  pips += '</span>';
  return pips;
}

function renderAffixLine(item) {
  if (!item || !item.affix) return '';
  return `<div style="font-size:11px; color:var(--jade-bright); margin-top:2px;">✦ ${item.affix.text}</div>`;
}

function renderSetTag(item) {
  if (!item || !item.setId || !GEAR_SETS[item.setId]) return '';
  const s = GEAR_SETS[item.setId];
  return `<span class="font-kr" style="font-size:10px; color:${s.color}; border:1px solid ${s.color}66; border-radius:4px; padding:1px 5px; margin-left:6px;">${s.kr}</span>`;
}

function renderWeaponClassTag(item) {
  if (!item || item.slot !== 'weapon') return '';
  const wc = WEAPON_CLASSES[item.weaponClass || 'hwando'] || WEAPON_CLASSES.hwando;
  const label = wc.name.split(' ')[0].toUpperCase();
  return `<span class="font-cinzel" style="font-size:9px; color:var(--jade-bright); border:1px solid rgba(126,224,195,0.4); border-radius:4px; padding:1px 5px; margin-left:6px;">${label} · ${wc.kr}</span>`;
}

function renderInventoryModal(body, title, seal, subTab) {
  const tab = ['salvage', 'skills', 'wardrobe'].includes(subTab) ? subTab : 'bag';
  title.textContent =
    tab === 'skills'
      ? 'MARTIAL SKILL TREE (무공)'
      : tab === 'wardrobe'
        ? 'HANBOK WARDROBE DYES (염색)'
        : 'SATCHEL & EQUIPMENT';
  seal.textContent = tab === 'skills' ? '무' : tab === 'wardrobe' ? '의' : '낭';

  const spTag = state.skillPoints > 0 ? ` · ${state.skillPoints} SP` : '';
  const tabsHtml = `<div class="modal-tabs">
    <button data-inv-tab="bag" class="${tab === 'bag' ? 'vermilion-btn' : 'gilded-btn'} font-cinzel modal-tab">EQUIPMENT & BAG</button>
    <button data-inv-tab="skills" class="${tab === 'skills' ? 'vermilion-btn' : 'gilded-btn'} font-cinzel modal-tab">SKILLS${spTag}</button>
    <button data-inv-tab="wardrobe" class="${tab === 'wardrobe' ? 'vermilion-btn' : 'gilded-btn'} font-cinzel modal-tab">HANBOK DYES</button>
    <button data-inv-tab="salvage" class="${tab === 'salvage' ? 'vermilion-btn' : 'gilded-btn'} font-cinzel modal-tab">SALVAGE (${state.inventory.length})</button>
  </div>`;

  if (tab === 'bag') {
    const eq = state.equipped;
    const p = state.player;
    const atkCol = state.activeBuffs.atk > 0 ? 'var(--ember)' : 'var(--hanji)';
    const defCol = state.activeBuffs.def > 0 ? 'var(--gold-bright)' : 'var(--hanji)';
    const qiTag = state.activeBuffs.qi > 0 ? ' · <span style="color:var(--jade-bright);">QI +8/s</span>' : '';

    let html = tabsHtml;
    html += `<div class="lacquer-panel" style="padding:8px 12px; border-radius:8px; margin-bottom:10px; display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; font-size:12px;">
      <span class="font-cinzel" style="color:var(--gold);">COMBAT STATS${state.ngPlus ? ` · NG+${state.ngPlus}` : ''}</span>
      <span><strong style="color:${atkCol};">ATK ${p.atk}</strong> · <strong style="color:${defCol};">DEF ${p.def}</strong> · <strong style="color:var(--hanji);">HP ${Math.round(p.hp)}/${p.maxHp}</strong> · <span style="color:var(--gold-bright);">CRIT ${Math.round(p.critChance * 100)}%</span>${qiTag}</span>
    </div>`;

    // Active Gear Set Bonus Banner
    if (p.activeSets && p.activeSets.length > 0) {
      html += '<div class="lacquer-panel" style="padding:8px 12px; border-radius:8px; margin-bottom:10px; border-color:rgba(110,231,183,0.45);">';
      html += '<div class="font-cinzel" style="font-size:10px; color:var(--jade-bright); margin-bottom:3px;">✦ ACTIVE GEAR SET BONUSES</div>';
      for (const { set, count } of p.activeSets) {
        html += `<div style="font-size:12px; color:${set.color};"><strong>${set.name} (${count}/3)</strong>: ${set.twoPc.label}${count >= 3 ? ` · <strong>${set.threePc.label}</strong>` : ''}</div>`;
      }
      html += '</div>';
    }

    html += '<div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); gap:8px; margin-bottom:12px;">';
    for (const [slotKey, label] of [
      ['weapon', 'PRIMARY WEAPON'],
      ['secondaryWeapon', 'OFF-HAND SWAP (X)'],
      ['armor', 'ARMOR'],
      ['talisman', 'TALISMAN']
    ]) {
      const it = eq[slotKey];
      if (!it) continue;
      const rCol = RARITY[it.rarity].color;
      html += `<div class="lacquer-panel" style="padding:9px; border-radius:8px; border-left:3px solid ${rCol}; ${slotKey === 'secondaryWeapon' ? 'border-style:dashed; border-left-style:solid;' : ''}">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <span class="font-cinzel" style="font-size:9px; color:var(--gold);">${label} ${renderTemperPips(it.temper || 0)}</span>
          ${slotKey === 'secondaryWeapon' ? '<button id="btn-bag-swap" class="gilded-btn font-cinzel" style="padding:2px 6px; border-radius:4px; font-size:9px;">SWAP</button>' : ''}
        </div>
        <div style="display:flex; align-items:center; gap:8px; margin-top:4px;">
          <span class="item-icon-badge" style="border-color:${rCol}88;">${getItemIconSvg(it, rCol)}</span>
          <div style="min-width:0; flex:1;">
            <div style="font-size:13.5px; font-weight:700; color:${rCol}; line-height:1.2;">${formatGearName(it)}${renderWeaponClassTag(it)}${renderSetTag(it)}</div>
            <div style="font-size:11px; color:var(--hanji-dim); margin-top:2px;">ATK +${it.atk} · DEF +${it.def} · HP +${it.hp}</div>
          </div>
        </div>
        ${renderAffixLine(it)}
      </div>`;
    }
    html += '</div>';

    // Alchemical Combat Buff Elixirs
    html += '<div class="font-cinzel" style="font-size:12px; color:var(--jade-bright); margin-bottom:6px;">ALCHEMICAL COMBAT ELIXIRS</div>';
    html += '<div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(180px,1fr)); gap:7px; margin-bottom:14px;">';
    for (const id of BUFF_ORDER) {
      const def = BUFF_DEFS[id];
      const qty = state.buffElixirs[id] || 0;
      const rem = Math.ceil(state.activeBuffs[id] || 0);
      html += `<div class="lacquer-panel" style="padding:8px 10px; border-radius:8px; display:flex; justify-content:space-between; align-items:center; gap:6px;">
        <div>
          <div style="font-size:13px; font-weight:700; color:${RARITY[def.rarity].color};">${def.icon} ${def.name}</div>
          <div style="font-size:11px; color:${rem > 0 ? def.color : 'var(--hanji-dim)'};">${rem > 0 ? `Active: ${rem}s` : def.effect} · Qty: <strong>${qty}</strong></div>
        </div>
        <button data-drink-buff="${id}" class="${qty > 0 ? 'vermilion-btn' : 'gilded-btn'} font-cinzel" style="padding:5px 9px; border-radius:6px; font-size:10px; opacity:${qty > 0 ? 1 : 0.45};">DRINK</button>
      </div>`;
    }
    html += '</div>';

    html += `<div class="font-cinzel" style="font-size:12px; color:var(--gold); margin-bottom:8px;">GEAR IN SATCHEL (${state.inventory.length})</div>`;
    if (!state.inventory.length) {
      html += '<div style="color:var(--hanji-dim); font-size:14px; margin-bottom:14px;">No unequipped gear. Clear vaults, hunt folklore foes, visit Peddler Im at night, or forge weapons!</div>';
    }
    state.inventory.forEach((it, i) => {
      const cur = eq[it.slot];
      const rCol = RARITY[it.rarity].color;
      const dAtk = it.atk - cur.atk;
      const dDef = it.def - cur.def;
      const dHp = it.hp - cur.hp;
      const cmp = (v, l) =>
        v === 0
          ? ''
          : `<span style="color:${v > 0 ? '#6ee7b7' : '#f87171'}; margin-left:6px;">${l} ${v > 0 ? '▲' : '▼'}${Math.abs(v)}</span>`;
      html += `<div class="lacquer-panel" style="padding:10px; border-radius:8px; border-left:3px solid ${rCol}; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
        <div style="display:flex; align-items:center; gap:9px; min-width:0; flex:1;">
          <span class="item-icon-badge" style="border-color:${rCol}88;">${getItemIconSvg(it, rCol)}</span>
          <div style="min-width:0;">
            <div style="font-size:14.5px; font-weight:700; color:${rCol};">${formatGearName(it)} ${renderTemperPips(it.temper || 0)}${renderWeaponClassTag(it)}${renderSetTag(it)}</div>
            <div style="font-size:12px; color:var(--hanji-dim);">${it.slot.toUpperCase()} · ATK ${it.atk} DEF ${it.def} HP ${it.hp} ${cmp(dAtk, 'ATK')}${cmp(dDef, 'DEF')}${cmp(dHp, 'HP')}</div>
            ${renderAffixLine(it)}
          </div>
        </div>
        <div style="display:flex; gap:6px;">
          <button data-equip="${i}" class="vermilion-btn font-cinzel" style="padding:6px 11px; border-radius:6px; font-size:10.5px;">EQUIP</button>
          ${it.slot === 'weapon' ? `<button data-equip-sec="${i}" class="gilded-btn font-cinzel" style="padding:6px 9px; border-radius:6px; font-size:10px;">OFF-HAND</button>` : ''}
        </div>
      </div>`;
    });

    html += '<div class="font-cinzel" style="font-size:12px; color:var(--gold); margin:12px 0 8px;">MATERIALS</div><div style="display:flex; flex-wrap:wrap; gap:6px;">';
    Object.entries(MATS).forEach(([k, m]) => {
      html += `<span class="lacquer-panel" style="padding:5px 9px; border-radius:6px; font-size:12px; color:${RARITY[m.rarity].color};">${m.icon} ${m.name}: <strong>${state.materials[k] || 0}</strong></span>`;
    });
    html += '</div>';
    body.innerHTML = html;

    const swapBtn = document.getElementById('btn-bag-swap');
    if (swapBtn) {
      swapBtn.onclick = () => {
        const wasPaused = state.paused;
        state.paused = false;
        swapWeapons();
        state.paused = wasPaused;
        openModal('inventory', 'bag');
      };
    }
    body.querySelectorAll('[data-equip]').forEach((btn) => {
      btn.onclick = () => {
        equipItem(+btn.dataset.equip);
        openModal('inventory', 'bag');
      };
    });
    body.querySelectorAll('[data-equip-sec]').forEach((btn) => {
      btn.onclick = () => {
        equipSecondaryWeapon(+btn.dataset.equipSec);
        openModal('inventory', 'bag');
      };
    });
    body.querySelectorAll('[data-drink-buff]').forEach((btn) => {
      btn.onclick = () => {
        if (drinkBuffElixir(btn.dataset.drinkBuff)) openModal('inventory', 'bag');
      };
    });
  } else if (tab === 'skills') {
    const unlockedCount = Object.keys(state.skillsUnlocked).filter((k) => state.skillsUnlocked[k]).length;
    let html = tabsHtml;
    html += `<div class="lacquer-panel" style="padding:10px 12px; border-radius:8px; margin-bottom:12px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
      <div>
        <div class="font-cinzel" style="font-size:12px; color:var(--gold-bright);">JOSEON MARTIAL SKILL TREE (${unlockedCount}/${SKILL_TREE.length})</div>
        <div style="font-size:12.5px; color:var(--hanji-dim);">Earn Skill Points from Level-Ups, Vault Clears, Hidden Shrines, Clinic Triage &amp; Royal Deductions.</div>
      </div>
      <span class="dojang-seal font-cinzel" style="padding:5px 10px; font-size:12px;">${state.skillPoints} SP AVAILABLE</span>
    </div>`;

    for (const branch of ['Martial Steel', 'Gyeonggong Shadow', 'Celadon Life-Arts']) {
      const nodes = SKILL_TREE.filter((s) => s.branch === branch);
      html += `<div class="font-cinzel" style="font-size:11px; color:var(--jade-bright); margin:10px 0 6px; letter-spacing:0.1em;">✦ ${branch.toUpperCase()}</div>`;
      html += '<div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(195px,1fr)); gap:8px; margin-bottom:6px;">';
      for (const n of nodes) {
        const owned = Boolean(state.skillsUnlocked[n.id]);
        const canBuy = !owned && state.skillPoints > 0;
        html += `<div class="lacquer-panel" style="padding:10px; border-radius:8px; border-color:${owned ? 'var(--jade-bright)' : 'rgba(217,174,89,0.28)'}; display:flex; flex-direction:column; justify-content:space-between; gap:8px;">
          <div>
            <div style="display:flex; align-items:center; gap:7px; margin-bottom:4px;">
              <span class="dojang-seal" style="padding:3px 6px; font-size:11px; background:${owned ? 'linear-gradient(135deg,#2b6e5c,#4fa890)' : ''};">${n.seal}</span>
              <span class="font-cinzel" style="font-size:12.5px; font-weight:700; color:${owned ? 'var(--jade-bright)' : 'var(--gold-bright)'};">${n.name}</span>
            </div>
            <div style="font-size:12px; color:var(--hanji-dim); line-height:1.35;">${n.desc}</div>
          </div>
          ${
            owned
              ? '<div class="font-cinzel" style="font-size:10px; color:var(--jade-bright); font-weight:700;">✓ MASTERED</div>'
              : `<button data-unlock-skill="${n.id}" class="${canBuy ? 'vermilion-btn' : 'gilded-btn'} font-cinzel" style="padding:6px 10px; border-radius:6px; font-size:10px; font-weight:700; opacity:${canBuy ? 1 : 0.45};">LEARN (1 SP)</button>`
          }
        </div>`;
      }
      html += '</div>';
    }

    // Active Weapon Art Mastery Branches (Hwando / Jangchang / Gakgung)
    html += `<div class="lacquer-panel" style="padding:10px 12px; border-radius:8px; margin:14px 0 8px; border-left:3px solid var(--gold);">
      <div class="font-cinzel" style="font-size:12px; color:var(--gold-bright);">무예 특화 · WEAPON ART MASTERY BRANCHES</div>
      <div style="font-size:12px; color:var(--hanji-dim);">Unlock weapon-specific combat styles (1 SP each) and swap freely between unlocked arts per weapon class.</div>
    </div>`;

    for (const clsKey of ['hwando', 'jangchang', 'gakgung']) {
      const wc = WEAPON_CLASSES[clsKey];
      const opts = WEAPON_BRANCHES[clsKey] || [];
      const activeId = state.weaponBranches?.[clsKey] || null;
      html += `<div class="font-cinzel" style="font-size:11px; color:var(--gold-bright); margin:8px 0 5px; letter-spacing:0.08em;">⚔ ${wc.name.toUpperCase()} (${wc.kr})</div>`;
      html += '<div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(215px,1fr)); gap:8px; margin-bottom:6px;">';
      for (const br of opts) {
        const unlocked = Boolean(state.branchesUnlocked?.[br.id]);
        const active = activeId === br.id;
        const canBuy = unlocked || state.skillPoints > 0;
        html += `<div class="lacquer-panel" style="padding:10px; border-radius:8px; border-color:${active ? 'var(--jade-bright)' : unlocked ? 'rgba(217,174,89,0.55)' : 'rgba(217,174,89,0.22)'}; display:flex; flex-direction:column; justify-content:space-between; gap:8px;">
          <div>
            <div style="display:flex; align-items:center; gap:7px; margin-bottom:4px;">
              <span class="dojang-seal" style="padding:3px 6px; font-size:11px; background:${active ? 'linear-gradient(135deg,#2b6e5c,#4fa890)' : ''};">${br.seal}</span>
              <span class="font-cinzel" style="font-size:12px; font-weight:700; color:${active ? 'var(--jade-bright)' : 'var(--gold-bright)'};">${br.name} <span class="font-kr" style="font-size:10.5px; color:var(--hanji-dim);">${br.kr}</span></span>
            </div>
            <div style="font-size:11.5px; color:var(--hanji-dim); line-height:1.35;">${br.desc}</div>
          </div>
          ${
            active
              ? '<div class="font-cinzel" style="font-size:10px; color:var(--jade-bright); font-weight:700;">✦ ACTIVE STYLE</div>'
              : `<button data-branch-cls="${clsKey}" data-branch-id="${br.id}" class="${canBuy ? 'vermilion-btn' : 'gilded-btn'} font-cinzel" style="padding:6px 10px; border-radius:6px; font-size:10px; font-weight:700; opacity:${canBuy ? 1 : 0.45};">${unlocked ? 'EQUIP STYLE' : 'UNLOCK ART (1 SP)'}</button>`
          }
        </div>`;
      }
      html += '</div>';
    }

    body.innerHTML = html;
    body.querySelectorAll('[data-unlock-skill]').forEach((btn) => {
      btn.onclick = () => {
        if (unlockSkillNode(btn.dataset.unlockSkill)) openModal('inventory', 'skills');
      };
    });
    body.querySelectorAll('[data-branch-id]').forEach((btn) => {
      btn.onclick = () => {
        if (unlockOrSelectBranch(btn.dataset.branchCls, btn.dataset.branchId)) openModal('inventory', 'skills');
      };
    });
  } else if (tab === 'wardrobe') {
    let html = tabsHtml;
    html += `<div class="lacquer-panel" style="padding:10px 12px; border-radius:8px; margin-bottom:12px; display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; font-size:12.5px;">
      <span>Craft traditional Joseon silk pigments to customize your 3D <strong style="color:var(--gold-bright);">Dopo Coat &amp; Trim</strong>.</span>
      <span class="font-cinzel" style="color:var(--gold-bright);">Purse: ${state.gold} 냥</span>
    </div>`;

    html += '<div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(205px,1fr)); gap:9px;">';
    for (const d of HANBOK_DYES) {
      const owned = state.unlockedDyes.includes(d.id);
      const wearing = state.equippedDye === d.id;
      const can = canUnlockDye(d);
      const coatHex = '#' + d.coat.toString(16).padStart(6, '0');
      const trimHex = '#' + d.trim.toString(16).padStart(6, '0');
      const matStr = Object.entries(d.mats || {})
        .map(([k, v]) => `${MATS[k].icon}${v}`)
        .join(' ');
      html += `<div class="lacquer-panel" style="padding:11px; border-radius:9px; border-color:${wearing ? 'var(--jade-bright)' : ''};">
        <div style="display:flex; align-items:center; gap:10px; margin-bottom:6px;">
          <div style="width:32px; height:32px; border-radius:50%; background:linear-gradient(135deg, ${coatHex} 62%, ${trimHex} 62%); border:2px solid var(--gold);"></div>
          <div>
            <div class="font-cinzel" style="font-size:13px; font-weight:700; color:var(--gold-bright);">${d.name}</div>
            <div class="font-kr" style="font-size:11px; color:var(--hanji-dim);">${d.kr}</div>
          </div>
        </div>
        <div style="font-size:12px; color:var(--hanji-dim); margin-bottom:8px;">${d.desc}</div>
        ${
          wearing
            ? '<div class="font-cinzel" style="font-size:10px; color:var(--jade-bright); font-weight:700;">✓ CURRENTLY WORN</div>'
            : `<button data-dye="${d.id}" class="${owned || can ? 'vermilion-btn' : 'gilded-btn'} font-cinzel" style="width:100%; padding:6px 10px; border-radius:6px; font-size:10.5px; opacity:${owned || can ? 1 : 0.45};">${owned ? 'WEAR DYE' : `CRAFT DYE (${d.goldCost} 냥${matStr ? ' · ' + matStr : ''})`}</button>`
        }
      </div>`;
    }
    html += '</div>';
    body.innerHTML = html;
    body.querySelectorAll('[data-dye]').forEach((btn) => {
      btn.onclick = () => {
        if (unlockOrEquipDye(btn.dataset.dye)) openModal('inventory', 'wardrobe');
      };
    });
  } else {
    const smithInfo = getMasteryInfo('smithing');
    const commonCount = state.inventory.filter((it) => it.rarity === 'common' && (it.temper || 0) === 0).length;
    let html = tabsHtml;
    html += `<div class="lacquer-panel" style="padding:10px 12px; border-radius:8px; margin-bottom:12px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
      <div>
        <div class="font-cinzel" style="font-size:12px; color:var(--gold-bright);">SALVAGE UNWANTED LOOT</div>
        <div style="font-size:13px; color:var(--hanji-dim);">Break unequipped gear into forging materials &amp; gold. Smithing Rank ${smithInfo.roman}: <strong style="color:var(--jade-bright);">+${Math.round(smithInfo.yieldChance * 100)}%</strong> bonus material chance.</div>
      </div>
      ${
        commonCount > 0
          ? `<button id="btn-salvage-common" class="vermilion-btn font-cinzel" style="padding:7px 12px; border-radius:7px; font-size:11px; font-weight:700;">SALVAGE ALL COMMON (${commonCount})</button>`
          : ''
      }
    </div>`;

    if (!state.inventory.length) {
      html += '<div class="lacquer-panel" style="padding:16px; border-radius:8px; text-align:center; color:var(--hanji-dim); font-size:14px;">Your satchel has no unequipped gear to dismantle.</div>';
    } else {
      state.inventory.forEach((it, i) => {
        const y = getSalvageYield(it);
        const yieldStr = Object.entries(y.mats)
          .map(([k, v]) => `<span style="color:${RARITY[MATS[k].rarity].color};">${MATS[k].icon} ${MATS[k].name} +${v}</span>`)
          .join(' · ');
        html += `<div class="lacquer-panel" style="padding:10px 12px; border-radius:8px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; gap:10px;">
          <div>
            <div style="font-size:15px; font-weight:700; color:${RARITY[it.rarity].color};">${formatGearName(it)} ${renderTemperPips(it.temper || 0)}${renderWeaponClassTag(it)}</div>
            <div style="font-size:12px; color:var(--hanji-dim);">${it.slot.toUpperCase()} · ATK ${it.atk} DEF ${it.def} HP ${it.hp}</div>
            <div style="font-size:12px; margin-top:4px;">Yields: ${yieldStr} · <span style="color:var(--gold-bright);">+${y.gold} 냥</span></div>
          </div>
          <button data-salvage="${i}" class="vermilion-btn font-cinzel" style="padding:7px 12px; border-radius:7px; font-size:11px; font-weight:700;">SALVAGE</button>
        </div>`;
      });
    }

    body.innerHTML = html;
    const bulkBtn = document.getElementById('btn-salvage-common');
    if (bulkBtn) {
      bulkBtn.onclick = () => {
        salvageAllCommon();
        openModal('inventory', 'salvage');
      };
    }
    body.querySelectorAll('[data-salvage]').forEach((btn) => {
      btn.onclick = () => {
        salvageItem(+btn.dataset.salvage);
        openModal('inventory', 'salvage');
      };
    });
  }

  body.querySelectorAll('[data-inv-tab]').forEach((btn) => {
    btn.onclick = () => openModal('inventory', btn.dataset.invTab);
  });
}

function renderCraftModal(body, title, seal, subTab) {
  const tab = ['temper', 'garden', 'mastery'].includes(subTab) ? subTab : 'craft';
  title.textContent =
    tab === 'temper'
      ? 'TEMPER & AFFIX REFORGING'
      : tab === 'garden'
        ? 'MIRYANG CLINIC HERB GARDEN'
        : tab === 'mastery'
          ? 'LIFE-SKILL MASTERY'
          : 'BLACKSMITH & ALCHEMY';
  seal.textContent = tab === 'temper' ? '장' : tab === 'garden' ? '약' : tab === 'mastery' ? '숙' : '단';

  const tabsHtml = `<div class="modal-tabs">
    <button data-craft-tab="craft" class="${tab === 'craft' ? 'vermilion-btn' : 'gilded-btn'} font-cinzel modal-tab">FORGE & ALCHEMY</button>
    <button data-craft-tab="temper" class="${tab === 'temper' ? 'vermilion-btn' : 'gilded-btn'} font-cinzel modal-tab">TEMPER & REFORGE</button>
    <button data-craft-tab="garden" class="${tab === 'garden' ? 'vermilion-btn' : 'gilded-btn'} font-cinzel modal-tab">HERB GARDEN</button>
    <button data-craft-tab="mastery" class="${tab === 'mastery' ? 'vermilion-btn' : 'gilded-btn'} font-cinzel modal-tab">LIFE SKILLS</button>
  </div>`;

  if (tab === 'craft') {
    const atForge = isNearMasterJang();
    const jangBonus = Math.min(0.12, (state.bonds.jang || 0) * 0.0012);
    const skBonus = state.player.masterworkSkillBonus || 0;
    const smithPct = Math.round(getEffectiveMasterworkChance('smithing', (atForge ? 0.1 : 0) + jangBonus + skBonus) * 100);
    const herbPct = Math.round(getEffectiveMasterworkChance('herbalism', skBonus) * 100);
    let html = tabsHtml;
    html += `<div class="lacquer-panel" style="padding:8px 12px; border-radius:8px; margin-bottom:10px; display:flex; justify-content:space-between; flex-wrap:wrap; gap:6px; font-size:12px;">
      <span>⚒️ Smithing Masterwork: <strong style="color:#c084fc;">${smithPct}%</strong> · 🌿 Alchemy Bonus: <strong style="color:#6ee7b7;">${herbPct}%</strong></span>
      <span class="font-cinzel" style="font-size:10px; color:var(--gold-bright);">PLAY ANVIL / SIMMER FOR GUARANTEED MASTERWORK!</span>
    </div>`;

    RECIPES.forEach((r, i) => {
      const can = canCraftRecipe(r);
      const costStr = Object.entries(r.cost)
        .map(
          ([k, v]) =>
            `<span style="color:${(state.materials[k] || 0) >= v ? '#6ee7b7' : '#f87171'};">${MATS[k].icon} ${MATS[k].name} ${state.materials[k] || 0}/${v}</span>`
        )
        .join(' · ');
      const wcTag = r.out?.weaponClass ? renderWeaponClassTag({ slot: 'weapon', weaponClass: r.out.weaponClass }) : '';
      const setTag = r.out?.setId ? renderSetTag({ setId: r.out.setId }) : '';
      const isSmith = r.cat === 'Blacksmith';

      html += `<div class="lacquer-panel" style="padding:11px; border-radius:8px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
        <div style="flex:1; min-width:210px;">
          <div style="font-size:15px; font-weight:700; color:${RARITY[r.rarity].color};">${r.name} <span style="font-size:11px; color:var(--gold);">(${r.cat})</span>${wcTag}${setTag}</div>
          <div style="font-size:13px; color:var(--hanji-dim);">${r.desc}</div>
          <div style="font-size:12px; margin-top:4px;">${costStr}</div>
        </div>
        <div style="display:flex; gap:6px; align-items:center;">
          <button data-mg-craft="${i}" data-mg-mode="${isSmith ? 'forge' : 'alchemy'}" class="${can ? 'vermilion-btn' : 'gilded-btn'} font-cinzel" style="padding:7px 10px; border-radius:7px; font-size:10px; font-weight:700; opacity:${can ? 1 : 0.4}; white-space:nowrap;">${isSmith ? '⚒ ANVIL' : '🔥 SIMMER'}</button>
          <button data-craft="${i}" class="gilded-btn font-cinzel" style="padding:7px 10px; border-radius:7px; font-size:10px; opacity:${can ? 1 : 0.4};">QUICK</button>
        </div>
      </div>`;
    });

    body.innerHTML = html;
    body.querySelectorAll('[data-craft]').forEach((btn) => {
      btn.onclick = () => {
        if (craftRecipe(+btn.dataset.craft)) openModal('craft', 'craft');
      };
    });
    body.querySelectorAll('[data-mg-craft]').forEach((btn) => {
      btn.onclick = () => {
        const idx = +btn.dataset.mgCraft;
        if (!canCraftRecipe(RECIPES[idx])) {
          toast('Missing materials!', '#f27268');
          return;
        }
        closeModal();
        startMinigame(btn.dataset.mgMode, {
          recipeIndex: idx,
          onComplete: () => openModal('craft', 'craft')
        });
      };
    });
  } else if (tab === 'temper') {
    const atForge = isNearMasterJang();
    const smithInfo = getMasteryInfo('smithing');
    const surgePct = Math.round(
      getEffectiveMasterworkChance('smithing', (atForge ? 0.1 : 0) + (state.player.masterworkSkillBonus || 0)) * 100
    );
    let html = tabsHtml;

    html += `<div class="lacquer-panel" style="padding:10px 12px; border-radius:8px; margin-bottom:10px;">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:5px;">
        <span class="font-cinzel" style="font-size:12px; color:var(--gold-bright);">TEMPER (+1–+5) &amp; AFFIX REFORGING</span>
        <span class="font-cinzel" style="font-size:10px; color:${atForge ? 'var(--jade-bright)' : 'var(--hanji-dim)'};">${
          atForge ? "AT MASTER JANG'S FORGE (+10% SURGE)" : 'VISIT MASTER JANG FOR FORGE BONUS'
        }</span>
      </div>
      <div style="font-size:12px; color:var(--hanji-dim); margin-bottom:6px;">
        Smithing Rank ${smithInfo.roman} Surge: <strong style="color:#c084fc;">${surgePct}%</strong>. Rare/Masterwork/Relic gear can also <strong style="color:var(--jade-bright);">✦ REFORGE</strong> affixes for 1× Jade + 40 냥.
      </div>
      <div style="display:flex; gap:10px; flex-wrap:wrap; font-size:12px;">
        <span>${MATS.iron.icon} Iron: <strong>${state.materials.iron || 0}</strong></span>
        <span>${MATS.coal.icon} Coal: <strong>${state.materials.coal || 0}</strong></span>
        <span style="color:${RARITY.rare.color};">${MATS.jade.icon} Jade: <strong>${state.materials.jade || 0}</strong></span>
        <span style="color:var(--gold-bright);">Purse: <strong>${state.gold} 냥</strong></span>
      </div>
    </div>`;

    const targets = [
      ...['weapon', 'secondaryWeapon', 'armor', 'talisman']
        .filter((s) => state.equipped[s])
        .map((slot) => ({
          key: `eq:${slot}`,
          item: state.equipped[slot],
          badge: slot === 'secondaryWeapon' ? 'OFF-HAND WEAPON' : `EQUIPPED ${slot.toUpperCase()}`
        })),
      ...state.inventory.map((it, idx) => ({
        key: `inv:${idx}`,
        item: it,
        badge: `SATCHEL ${it.slot.toUpperCase()}`
      }))
    ];

    targets.forEach((entry) => {
      const it = entry.item;
      const curLvl = it.temper || 0;
      const cost = getTemperCost(it);
      const gain = getTemperGain(it);
      const can = canTemperGear(it);
      const reforgeable = ['rare', 'masterwork', 'relic'].includes(it.rarity);
      const canRef = canReforgeAffix(it);
      const costHtml = cost
        ? Object.entries(cost)
            .map(
              ([k, v]) =>
                `<span style="color:${(state.materials[k] || 0) >= v ? '#6ee7b7' : '#f87171'};">${MATS[k].icon} ${MATS[k].name} ${state.materials[k] || 0}/${v}</span>`
            )
            .join(' · ')
        : '<span style="color:var(--gold-bright);">Forged to peak Joseon perfection!</span>';

      const gainHtml = cost
        ? `<span style="color:var(--jade-bright);">Next (+${curLvl + 1}): +${gain.atk} ATK · +${gain.def} DEF · +${gain.hp} HP</span>`
        : '';

      html += `<div class="lacquer-panel" style="padding:11px 12px; border-radius:8px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
        <div style="flex:1; min-width:200px;">
          <div class="font-cinzel" style="font-size:9px; color:var(--gold); letter-spacing:0.08em;">${entry.badge} ${renderTemperPips(curLvl)}</div>
          <div style="font-size:15px; font-weight:700; color:${RARITY[it.rarity].color};">${formatGearName(it)}${renderWeaponClassTag(it)}${renderSetTag(it)}</div>
          <div style="font-size:12px; color:var(--hanji-dim);">ATK ${it.atk} · DEF ${it.def} · HP ${it.hp}${gainHtml ? ` — ${gainHtml}` : ''}</div>
          ${renderAffixLine(it)}
          <div style="font-size:12px; margin-top:4px;">${costHtml}</div>
        </div>
        <div style="display:flex; gap:5px; flex-wrap:wrap; align-items:center;">
          ${
            reforgeable
              ? `<button data-reforge="${entry.key}" class="gilded-btn font-cinzel" style="padding:7px 9px; border-radius:7px; font-size:9.5px; border-color:var(--jade-bright); opacity:${canRef ? 1 : 0.4};" title="Reroll Affix (1 Jade + 40 냥)">✦ REFORGE</button>`
              : ''
          }
          ${
            cost
              ? `<button data-mg-temper="${entry.key}" class="${can ? 'vermilion-btn' : 'gilded-btn'} font-cinzel" style="padding:7px 10px; border-radius:7px; font-size:10px; font-weight:700; opacity:${can ? 1 : 0.4};">⚒ ANVIL +${curLvl + 1}</button>
                 <button data-temper="${entry.key}" class="gilded-btn font-cinzel" style="padding:7px 9px; border-radius:7px; font-size:10px; opacity:${can ? 1 : 0.4};">QUICK</button>`
              : '<span class="dojang-seal" style="padding:5px 8px; font-size:10px;">MAX +5</span>'
          }
        </div>
      </div>`;
    });

    body.innerHTML = html;
    body.querySelectorAll('[data-temper]').forEach((btn) => {
      btn.onclick = () => {
        const [kind, ref] = btn.dataset.temper.split(':');
        const targetItem = kind === 'eq' ? state.equipped[ref] : state.inventory[+ref];
        if (temperGear(targetItem)) openModal('craft', 'temper');
      };
    });
    body.querySelectorAll('[data-reforge]').forEach((btn) => {
      btn.onclick = () => {
        const [kind, ref] = btn.dataset.reforge.split(':');
        const targetItem = kind === 'eq' ? state.equipped[ref] : state.inventory[+ref];
        if (reforgeItemAffix(targetItem)) openModal('craft', 'temper');
      };
    });
    body.querySelectorAll('[data-mg-temper]').forEach((btn) => {
      btn.onclick = () => {
        const [kind, ref] = btn.dataset.mgTemper.split(':');
        const targetItem = kind === 'eq' ? state.equipped[ref] : state.inventory[+ref];
        if (!canTemperGear(targetItem)) {
          toast('Missing Iron, Coal, or Celadon Jade for tempering!', '#f27268');
          return;
        }
        closeModal();
        startMinigame('forge', {
          temperItem: targetItem,
          onComplete: () => openModal('craft', 'temper')
        });
      };
    });
  } else if (tab === 'garden') {
    let html = tabsHtml;
    html += `<div class="lacquer-panel" style="padding:10px 12px; border-radius:8px; margin-bottom:12px; display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; font-size:12.5px;">
      <span>Cultivate rare Joseon medicinal herbs in Healer Seo-yeon’s 3-bed Clinic Garden! Tap the <strong style="color:var(--gold-bright);">Time Dial (+4h)</strong> to advance growth.</span>
      <span class="font-cinzel" style="color:var(--gold-bright);">Purse: ${state.gold} 냥</span>
    </div>`;

    state.gardenPlots.forEach((plot, idx) => {
      const st = getPlotStatus(plot);
      html += `<div class="lacquer-panel" style="padding:12px; border-radius:9px; margin-bottom:9px;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <div>
            <div class="font-cinzel" style="font-size:13px; color:var(--gold-bright);">HERB PLOT #${idx + 1} ${st.empty ? '· FALLOW SOIL' : st.ready ? '· READY TO HARVEST!' : `· GROWING (${st.pct}%)`}</div>
            <div style="font-size:12.5px; color:${st.ready ? '#6ee7b7' : 'var(--hanji-dim)'};">${
              st.empty
                ? 'Choose a cutting below to cultivate rare herbs & Moonlight Pearls.'
                : `${st.seedDef.name} (${st.seedDef.kr}) — ${st.ready ? 'Blooming at full potency!' : `${st.remHours.toFixed(1)} in-game hours left`}`
            }</div>
          </div>
          ${
            !st.empty
              ? `<button data-harvest="${idx}" class="${st.ready ? 'vermilion-btn' : 'gilded-btn'} font-cinzel" style="padding:7px 14px; border-radius:7px; font-size:11px; opacity:${st.ready ? 1 : 0.45};">${st.ready ? 'HARVEST!' : 'GROWING...'}</button>`
              : ''
          }
        </div>
        ${!st.empty ? `<div class="mastery-track"><div class="mastery-fill" style="width:${st.pct}%; background:#6ee7b7;"></div></div>` : ''}
        ${
          st.empty
            ? `<div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:9px;">${GARDEN_SEEDS.map(
                (sd) =>
                  `<button data-plant="${idx}:${sd.id}" class="gilded-btn font-cinzel" style="padding:6px 10px; border-radius:6px; font-size:10px; opacity:${state.gold >= sd.goldCost ? 1 : 0.45};" title="${sd.desc}">PLANT ${sd.name.split(' ')[0]} (${sd.goldCost} 냥 · ${sd.growHours}h)</button>`
              ).join('')}</div>`
            : ''
        }
      </div>`;
    });

    body.innerHTML = html;
    body.querySelectorAll('[data-plant]').forEach((btn) => {
      btn.onclick = () => {
        const [pid, sid] = btn.dataset.plant.split(':');
        if (plantGardenSeed(+pid, sid)) openModal('craft', 'garden');
      };
    });
    body.querySelectorAll('[data-harvest]').forEach((btn) => {
      btn.onclick = () => {
        if (harvestGardenPlot(+btn.dataset.harvest)) openModal('craft', 'garden');
      };
    });
  } else {
    let html = tabsHtml;
    html += `<div class="lacquer-panel" style="padding:9px 12px; border-radius:8px; margin-bottom:10px; font-size:13px; color:var(--hanji-dim);">
      Master all 4 Joseon Life-Skill disciplines — Fishing, Ore Resonance Mining, Anvil Rhythm Smithing, and Decoction Simmer Alchemy — from <strong style="color:var(--hanji);">Rank I</strong> to <strong style="color:var(--gold-bright);">Rank V</strong>.
    </div>`;

    for (const sk of LIFE_SKILLS) {
      const info = getMasteryInfo(sk.id);
      const nextLbl = info.nextXp ? `${info.xp} / ${info.nextXp} XP` : `${info.xp} XP · MAX RANK`;
      const perkDetail =
        sk.id === 'herbalism'
          ? `Bonus Herb Yield: <strong style="color:${sk.color};">+${Math.round(info.yieldChance * 100)}%</strong> · Simmer Masterwork Brew: <strong style="color:#c084fc;">${Math.round(info.masterworkChance * 100)}%</strong>`
          : sk.id === 'mining'
            ? `Bonus Ore Yield: <strong style="color:${sk.color};">+${Math.round(info.yieldChance * 100)}%</strong> · Resonance Jade Find: <strong style="color:#60a5fa;">${Math.round(info.specialChance * 100)}%</strong>`
            : sk.id === 'fishing'
              ? `Double Koi Yield: <strong style="color:${sk.color};">+${Math.round(info.yieldChance * 100)}%</strong> · Moonlight Pearl Find: <strong style="color:#c084fc;">${Math.round(info.specialChance * 100)}%</strong>`
              : `Masterwork Craft & Anvil Surge: <strong style="color:#c084fc;">${Math.round(info.masterworkChance * 100)}%</strong> · Extra Salvage Material: <strong style="color:${sk.color};">+${Math.round(info.yieldChance * 100)}%</strong>`;

      html += `<div class="lacquer-panel" style="padding:12px; border-radius:9px; margin-bottom:9px;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
          <div style="display:flex; align-items:center; gap:8px;">
            <span class="dojang-seal" style="padding:4px 6px; font-size:11px;">${sk.seal}</span>
            <div>
              <div class="font-cinzel" style="font-size:14px; font-weight:700; color:${sk.color};">${sk.icon} ${sk.name} <span class="font-kr" style="font-size:11px; color:var(--hanji-dim);">${sk.kr}</span></div>
              <div class="font-cinzel" style="font-size:11px; color:var(--gold-bright);">RANK ${info.roman} · ${info.title} (${info.kr})</div>
            </div>
          </div>
          <span class="font-cinzel" style="font-size:11px; color:var(--hanji-dim);">${nextLbl}</span>
        </div>
        <div class="mastery-track"><div class="mastery-fill" style="width:${info.pct}%; background:${sk.color};"></div></div>
        <div style="font-size:12px; color:var(--hanji-dim); margin-bottom:4px;">${sk.desc}</div>
        <div style="font-size:12px; color:var(--hanji);">${perkDetail}</div>
      </div>`;
    }

    body.innerHTML = html;
  }

  body.querySelectorAll('[data-craft-tab]').forEach((btn) => {
    btn.onclick = () => openModal('craft', btn.dataset.craftTab);
  });
}

function renderMarketModal(body, title, seal) {
  title.textContent = 'MIRYANG NIGHT MARKET (야시장)';
  seal.textContent = '야';

  let html = `<div class="lacquer-panel" style="padding:10px 12px; border-radius:8px; margin-bottom:12px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
    <div>
      <div class="font-cinzel" style="font-size:12px; color:#d8b4fe;">PEDDLER IM’S LANTERN STALL (19:00–05:00)</div>
      <div style="font-size:12.5px; color:var(--hanji-dim);">Rare Jangchang Spears, Gakgung Horn Bows, Moonlight Pearls &amp; Relic Charms sold only under moonlight.</div>
    </div>
    <span class="font-cinzel" style="font-size:14px; font-weight:800; color:var(--gold-bright);">Purse: ${state.gold} 냥</span>
  </div>`;

  NIGHT_MARKET_ITEMS.forEach((item, idx) => {
    const canAfford = state.gold >= item.cost;
    const wcTag = item.gear?.weaponClass ? renderWeaponClassTag(item.gear) : '';
    html += `<div class="lacquer-panel" style="padding:11px 12px; border-radius:9px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; gap:10px;">
      <div>
        <div style="font-size:15px; font-weight:700; color:${RARITY[item.rarity].color};">${item.name}${wcTag}</div>
        <div style="font-size:12.5px; color:var(--hanji-dim); margin-top:2px;">${item.desc}</div>
      </div>
      <button data-buy-nm="${idx}" class="${canAfford ? 'vermilion-btn' : 'gilded-btn'} font-cinzel" style="padding:8px 13px; border-radius:7px; font-size:11px; font-weight:700; opacity:${canAfford ? 1 : 0.45}; white-space:nowrap;">${item.cost} 냥</button>
    </div>`;
  });

  body.innerHTML = html;
  body.querySelectorAll('[data-buy-nm]').forEach((btn) => {
    btn.onclick = () => {
      const entry = NIGHT_MARKET_ITEMS[+btn.dataset.buyNm];
      if (!entry) return;
      if (state.gold < entry.cost) {
        toast(`You need ${entry.cost} 냥 to buy ${entry.name}.`, '#f27268');
        return;
      }
      state.gold -= entry.cost;
      if (entry.kind === 'mat') {
        state.materials[entry.mat] = (state.materials[entry.mat] || 0) + (entry.qty || 1);
      } else if (entry.kind === 'gear' && entry.gear) {
        const bought = {
          ...entry.gear,
          id: 'nm_' + Date.now() + Math.random().toString(16).slice(2, 5)
        };
        state.inventory.push(bought);
        if (entry.unlocksAura && !state.relicAura) {
          state.relicAura = true;
          notifyAppearanceUpdate();
          toast('Eternal Celadon-Gold Relic Aura awakened around your hero!', '#fbbf24');
        }
      }
      playSfx('chime');
      toast(`Purchased ${entry.name}!`, RARITY[entry.rarity].color);
      notifyHudUpdate();
      saveGame();
      openModal('market');
    };
  });
}

function renderSocialModal(body, title, seal) {
  title.textContent = 'INYEON BONDS & COMBAT ASSISTS';
  seal.textContent = '연';

  const rap = ensureRapportState();
  const dayIdx = getInGameDayIndex();

  let html = `<div class="lacquer-panel" style="padding:10px 12px; border-radius:8px; margin-bottom:10px; font-size:12px;">
    <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; margin-bottom:5px;">
      <span>Village Trust: <strong style="color:var(--jade-bright);">${state.standing.village}</strong> · Court Favor: <strong style="color:var(--gold-bright);">${state.standing.court}</strong> · Joseon Day <strong>${dayIdx + 1}</strong></span>
      <span style="color:var(--hanji-dim);">Press <strong style="color:var(--gold-bright);">G</strong> / <strong style="color:var(--gold-bright);">RB</strong> for Sworn Ally Assist</span>
    </div>
    <div style="font-size:11px; color:var(--hanji-dim); line-height:1.4;">
      True <strong style="color:var(--gold-bright);">Inyeon (인연)</strong> cannot be bought in a single sitting: each companion accepts <strong style="color:var(--hanji);">1 offering &amp; 1 counsel per day</strong>, dislikes unfitting gifts, halves repeated gifts, and gates higher Tiers behind <strong style="color:var(--jade-bright);">Heart-to-Heart Events &amp; Deeds</strong>.
    </div>
  </div>`;

  for (const c of COMPANION_DEFS) {
    const aff = state.bonds[c.id] || 0;
    const tier = getBondTier(aff);
    const gate = getCompanionGateInfo(c.id);
    const pendingEv = c.events.find((ev) => aff >= ev.req && !state.bondEventsDone.includes(ev.id));
    const assist = ASSIST_DEFS.find((a) => a.id === c.id);
    const assistUnlocked = assist && aff >= assist.reqAffinity;
    const isActiveAssist = state.activeCompanion === c.id;
    const giftedToday = rap.giftedDay[c.id] === dayIdx;
    const counseledToday = rap.counseledDay[c.id] === dayIdx;
    const known = rap.knownTastes[c.id] || {};
    const options = c.giftOptions || [c.likedGift, c.lovedGift];
    const atCap = gate.cap < 100 && aff >= gate.cap;

    const tasteTag = (m) => {
      const k = known[m];
      if (k === 'loved') return '<span style="color:#6ee7b7;">★</span>';
      if (k === 'liked') return '<span style="color:#f6d58e;">♥</span>';
      if (k === 'disliked') return '<span style="color:#f87171;">✕</span>';
      if (k === 'neutral') return '<span style="color:#94a3b8;">·</span>';
      return '<span style="color:#a89b84;">?</span>';
    };

    const giftButtonsHtml = giftedToday
      ? `<span style="font-size:11px; color:var(--hanji-dim); font-style:italic;">✓ Offering received today — returns at next dawn</span>`
      : options
          .map((m) => {
            const have = state.materials[m] || 0;
            const isRepeat = rap.lastGiftMat[c.id] === m;
            const k = known[m];
            const border = k === 'loved' ? 'border-color:var(--jade-bright);' : k === 'disliked' ? 'border-color:rgba(248,113,113,0.55);' : '';
            return `<button data-gift="${c.id}" data-mat="${m}" class="gilded-btn font-cinzel" style="padding:5px 8px; border-radius:6px; font-size:9.5px; ${border} opacity:${have > 0 ? 1 : 0.42};" title="${MATS[m].name}${isRepeat ? ' (Gifted yesterday: 50% gain)' : ''}">${MATS[m].icon} ${MATS[m].name.split(' ').pop().toUpperCase()} ${tasteTag(m)} (${have})${isRepeat ? ' ½' : ''}</button>`;
          })
          .join('');

    html += `<div class="lacquer-panel" style="padding:11px 12px; border-radius:9px; margin-bottom:9px; border-color:${isActiveAssist ? 'var(--jade-bright)' : atCap ? 'rgba(251,191,36,0.5)' : ''};">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; flex-wrap:wrap;">
        <div style="display:flex; align-items:center; gap:10px; flex:1; min-width:220px;">
          ${getPortraitSvg(c.id, c.seal, 52)}
          <div>
            <div class="font-cinzel" style="font-size:14px; font-weight:700; color:var(--gold-bright);">${c.name} <span style="font-size:11px; color:var(--hanji-dim);">· ${c.role}</span></div>
            <div style="font-size:12px; color:var(--jade-bright);">Affinity <strong>${aff}</strong>/100 · ${tier.label} (${tier.kr}) · Deeds: <strong style="color:var(--gold-bright);">${gate.deeds}/3</strong></div>
            <div style="font-size:11.5px; color:var(--hanji-dim);">Perk: ${c.perk}</div>
            <div style="font-size:11px; color:#c8b89b; margin-top:2px;"><em>Hint:</em> ${c.giftHint || ''}</div>
            <div style="font-size:11px; color:var(--gold); margin-top:1px;">Deed: ${c.deedDesc || ''}</div>
            ${
              atCap
                ? `<div style="font-size:11px; color:#fbbf24; margin-top:3px; font-weight:700;">🔒 Trust Gate (${gate.cap}): Complete ${gate.reqText} to unlock ${gate.lockedTier}</div>`
                : ''
            }
            ${
              assist
                ? `<div style="font-size:11.5px; color:${assistUnlocked ? assist.color : '#8b8175'}; margin-top:2px;">⚔ Assist (${assist.skill}): ${assist.desc}${assistUnlocked ? '' : ` (Req. ${assist.reqAffinity} Affinity)`}</div>`
                : ''
            }
          </div>
        </div>
        <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
          ${
            assist
              ? isActiveAssist
                ? '<span class="dojang-seal font-cinzel" style="padding:4px 8px; font-size:9.5px; background:linear-gradient(135deg,#2b6e5c,#4fa890);">ACTIVE ALLY</span>'
                : `<button data-set-assist="${c.id}" class="${assistUnlocked ? 'vermilion-btn' : 'gilded-btn'} font-cinzel" style="padding:6px 9px; border-radius:6px; font-size:9.5px; opacity:${assistUnlocked ? 1 : 0.45};">SET ALLY</button>`
              : ''
          }
          ${
            pendingEv
              ? `<button data-bond-ev="${c.id}:${pendingEv.id}" class="vermilion-btn font-cinzel" style="padding:6px 10px; border-radius:6px; font-size:9.5px; font-weight:700;">★ ${pendingEv.title.toUpperCase()}</button>`
              : ''
          }
          <button data-counsel="${c.id}" class="${counseledToday ? 'gilded-btn' : 'vermilion-btn'} font-cinzel" style="padding:6px 9px; border-radius:6px; font-size:9.5px; opacity:${counseledToday ? 0.52 : 1};">${counseledToday ? '✓ COUNSELED' : 'COUNSEL (1/DAY)'}</button>
        </div>
      </div>
      <div style="margin-top:8px; padding-top:7px; border-top:1px solid rgba(217,174,89,0.18); display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
        <span class="font-cinzel" style="font-size:9.5px; color:var(--gold); letter-spacing:0.06em;">DAILY OFFERING:</span>
        ${giftButtonsHtml}
      </div>
    </div>`;
  }

  body.innerHTML = html;

  body.querySelectorAll('[data-set-assist]').forEach((btn) => {
    btn.onclick = () => {
      if (setActiveCompanion(btn.dataset.setAssist)) openModal('social');
    };
  });

  body.querySelectorAll('[data-counsel]').forEach((btn) => {
    btn.onclick = () => {
      if (counselRunner) {
        closeModal();
        counselRunner(btn.dataset.counsel);
      }
    };
  });

  body.querySelectorAll('[data-gift]').forEach((btn) => {
    btn.onclick = () => {
      const m = btn.dataset.mat;
      const id = btn.dataset.gift;
      const comp = COMPANION_DEFS.find((x) => x.id === id);
      if (!comp) return;
      const rState = ensureRapportState();
      const today = getInGameDayIndex();
      if (rState.giftedDay[id] === today) {
        toast(`${comp.name} has already accepted a gift today. Return at next dawn!`, '#fbbf24');
        return;
      }
      if ((state.materials[m] || 0) < 1) {
        toast(`You need 1× ${MATS[m].name} to offer this gift.`, '#f27268');
        return;
      }
      state.materials[m]--;
      rState.giftedDay[id] = today;
      const prevMat = rState.lastGiftMat[id];
      rState.lastGiftMat[id] = m;
      rState.knownTastes[id] = rState.knownTastes[id] || {};

      let baseGain = 2;
      let taste = 'neutral';
      if (m === comp.lovedGift) {
        baseGain = 14;
        taste = 'loved';
      } else if (m === comp.likedGift) {
        baseGain = 7;
        taste = 'liked';
      } else if (m === comp.dislikedGift) {
        baseGain = -4;
        taste = 'disliked';
      }
      rState.knownTastes[id][m] = taste;

      // Diminishing return if gifting the exact same positive item on consecutive days
      let repeated = false;
      if (baseGain > 0 && prevMat === m) {
        baseGain = Math.max(1, Math.round(baseGain * 0.5));
        repeated = true;
      }

      const res = addCompanionBond(id, baseGain, 'gift');
      if (taste === 'disliked') {
        playSfx('hit');
        toast(comp.dislikedReply || `${comp.name} disliked ${MATS[m].name}! (${res.applied} Affinity)`, '#f27268');
      } else if (res.cappedReason) {
        playSfx('chime');
        toast(res.cappedReason, '#fbbf24');
      } else {
        playSfx('chime');
        const tag = taste === 'loved' ? 'Loved Gift!' : taste === 'liked' ? 'Appreciated Gift!' : 'Polite Offering';
        const repNote = repeated ? ' (Repeated gift: ½ gain)' : '';
        toast(`${comp.name}: ${tag} (+${res.applied} Affinity)${repNote}`, taste === 'loved' ? '#6ee7b7' : '#7ee0c3');
      }
      notifyHudUpdate();
      saveGame();
      openModal('social');
    };
  });

  body.querySelectorAll('[data-bond-ev]').forEach((btn) => {
    btn.onclick = () => {
      const [compId, evId] = btn.dataset.bondEv.split(':');
      const comp = COMPANION_DEFS.find((x) => x.id === compId);
      const ev = comp?.events.find((x) => x.id === evId);
      if (ev && bondEventRunner) {
        closeModal();
        bondEventRunner(compId, ev);
      }
    };
  });
}

function renderJournalModal(body, title, seal, subTab) {
  const tab = ['triage', 'deduction', 'bounties', 'lore'].includes(subTab) ? subTab : 'saga';
  title.textContent =
    tab === 'triage'
      ? 'MIRYANG CLINIC TRIAGE (의원)'
      : tab === 'deduction'
        ? 'ROYAL INVESTIGATION BOARD (추리)'
        : tab === 'bounties'
          ? 'BOUNTIES & TOWNSFOLK'
          : 'CHRONICLE & LORE';
  seal.textContent = tab === 'triage' ? '의' : tab === 'deduction' ? '추' : tab === 'bounties' ? '현' : '록';

  const tabsHtml = `<div class="modal-tabs">
    <button data-j-tab="saga" class="${tab === 'saga' ? 'vermilion-btn' : 'gilded-btn'} font-cinzel modal-tab">7-DAY SAGA</button>
    <button data-j-tab="triage" class="${tab === 'triage' ? 'vermilion-btn' : 'gilded-btn'} font-cinzel modal-tab">TRIAGE (${getCuredPatientCount()}/3)</button>
    <button data-j-tab="deduction" class="${tab === 'deduction' ? 'vermilion-btn' : 'gilded-btn'} font-cinzel modal-tab">DEDUCTION (${state.deductionsDone.length}/3)</button>
    <button data-j-tab="bounties" class="${tab === 'bounties' ? 'vermilion-btn' : 'gilded-btn'} font-cinzel modal-tab">BOUNTIES</button>
    <button data-j-tab="lore" class="${tab === 'lore' ? 'vermilion-btn' : 'gilded-btn'} font-cinzel modal-tab">LORE (${state.loreUnlocked.length}/${Object.keys(LORE_SCROLLS).length})</button>
  </div>`;

  let html = tabsHtml;

  if (tab === 'saga') {
    const cur = STORY[Math.min(state.storyStep, STORY.length - 1)];
    html += `<div class="lacquer-panel" style="padding:13px; border-radius:9px; margin-bottom:12px; border-left:3px solid var(--vermilion);">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
        <div class="font-cinzel" style="font-size:13px; color:var(--gold-bright);">${cur.ep} · ${cur.day}${state.ngPlus ? ` (NG+ CYCLE ${state.ngPlus})` : ''} — ${cur.title}</div>
        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          ${state.storyStep >= 12 || state.endingSeen ? '<button id="btn-replay-ending" class="gilded-btn font-cinzel" style="padding:5px 9px; border-radius:6px; font-size:10px;">EPILOGUE</button>' : ''}
          ${state.storyStep >= 12 ? '<button id="btn-start-ngplus" class="vermilion-btn font-cinzel" style="padding:5px 10px; border-radius:6px; font-size:10px; font-weight:700;">START NEW GAME+</button>' : ''}
        </div>
      </div>
      <div style="font-size:14px; color:var(--hanji); margin-top:5px;">${cur.obj}</div>
      <div style="font-size:13px; color:var(--hanji-dim); margin-top:6px; font-style:italic;">${cur.summary || ''}</div>
    </div>`;
    html += `<div class="lacquer-panel" style="padding:9px 12px; border-radius:8px; margin-bottom:12px; display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; font-size:12px;">
      <span>Village Trust: <strong style="color:var(--jade-bright);">${state.standing.village}</strong></span>
      <span>Court Favor: <strong style="color:var(--gold-bright);">${state.standing.court}</strong></span>
      <span>Clinic Cured: <strong style="color:#6ee7b7;">${getCuredPatientCount()}/3</strong></span>
      <span>Deductions: <strong style="color:#fbbf24;">${state.deductionsDone.length}/3</strong></span>
      <span>Shrines: <strong style="color:#fbbf24;">${state.shrinesFound.length}/${SHRINE_DEFS.length}</strong></span>
    </div>`;

    html += '<div class="font-cinzel" style="font-size:11px; color:var(--gold); margin-bottom:6px;">HIDDEN JANGSEUNG SHRINES</div><div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(210px,1fr)); gap:6px; margin-bottom:12px;">';
    for (const sh of SHRINE_DEFS) {
      const found = state.shrinesFound.includes(sh.id);
      html += `<div class="lacquer-panel" style="padding:8px 10px; border-radius:7px; opacity:${found ? 1 : 0.6};">
        <div class="font-cinzel" style="font-size:11px; color:${found ? '#fbbf24' : 'var(--hanji-dim)'};">⛩ ${sh.name} ${found ? '✓' : ''}</div>
        <div style="font-size:11.5px; color:${found ? 'var(--jade-bright)' : 'var(--hanji-dim)'};">${found ? sh.blessing : 'Explore Joseon’s riverbends, bamboo groves & cliffs.'}</div>
      </div>`;
    }
    html += '</div>';
  } else if (tab === 'triage') {
    html += `<div class="lacquer-panel" style="padding:10px 12px; border-radius:8px; margin-bottom:10px; font-size:13px; color:var(--hanji-dim);">
      Three Miryang villagers bear the 7-Day Ash mark inside Healer Seo-yeon’s clinic. Administer medicinal remedies twice each to cure them, earn <strong style="color:var(--jade-bright);">Village Trust &amp; Seo-yeon Affinity</strong>, and unlock <strong style="color:#fbbf24;">+1 Skill Point</strong> when all 3 recover!
    </div>`;

    for (const pt of TRIAGE_PATIENTS) {
      const st = state.triage[pt.id] || { treats: 0, cured: false };
      const can = canTreatPatient(pt);
      const have = pt.remedyType === 'elixir' ? state.elixirs || 0 : state.materials[pt.remedyKey] || 0;
      html += `<div class="lacquer-panel" style="padding:12px; border-radius:9px; margin-bottom:9px; display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; border-color:${st.cured ? 'var(--jade-bright)' : ''};">
        <div style="flex:1; min-width:210px;">
          <div style="display:flex; align-items:center; gap:8px;">
            <span class="dojang-seal" style="padding:3px 6px; font-size:11px;">${pt.seal}</span>
            <strong class="font-cinzel" style="font-size:14px; color:${st.cured ? '#6ee7b7' : 'var(--gold-bright)'};">${pt.name} <span class="font-kr" style="font-size:11px; color:var(--hanji-dim);">${pt.kr}</span></strong>
          </div>
          <div style="font-size:12.5px; color:var(--hanji-dim); margin-top:4px;">${st.cured ? 'Fever completely broken — resting warmly and praising your kindness!' : pt.symptom}</div>
          <div style="font-size:12px; margin-top:4px; color:${st.cured ? '#6ee7b7' : 'var(--hanji)'};">Recovery: <strong>${st.treats}/${pt.reqTreats}</strong> · Remedy: <span style="color:${have > 0 ? '#6ee7b7' : '#f87171'};">${pt.remedyLabel} (Have: ${have})</span></div>
        </div>
        ${
          st.cured
            ? '<span class="dojang-seal font-cinzel" style="padding:5px 9px; font-size:10px; background:linear-gradient(135deg,#2b6e5c,#4fa890);">✓ CURED</span>'
            : `<button data-treat="${pt.id}" class="${can ? 'vermilion-btn' : 'gilded-btn'} font-cinzel" style="padding:8px 13px; border-radius:7px; font-size:11px; opacity:${can ? 1 : 0.45};">TREAT</button>`
        }
      </div>`;
    }
  } else if (tab === 'deduction') {
    html += `<div class="lacquer-panel" style="padding:10px 12px; border-radius:8px; margin-bottom:10px; font-size:13px; color:var(--hanji-dim);">
      Connect investigation clues discovered across Miryang Well, Bamboo Woods, Royal Carriage, and Sunken Kilns to expose the court conspiracy behind the Ash Blight!
    </div>`;

    for (const d of DEDUCTION_CASES) {
      const done = state.deductionsDone.includes(d.id);
      const ready = canDeduceCase(d);
      const cluesHtml = d.reqClues
        .map((cid, idx) => {
          const has = state.clues.includes(cid);
          return `<span style="color:${has ? '#6ee7b7' : '#f87171'}; margin-right:10px;">${has ? '✓' : '✗'} ${d.clueLabels[idx]}</span>`;
        })
        .join('');
      html += `<div class="lacquer-panel" style="padding:12px; border-radius:9px; margin-bottom:9px; border-color:${done ? '#fbbf24' : ''};">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
          <div style="display:flex; align-items:center; gap:8px;">
            <span class="dojang-seal" style="padding:3px 6px; font-size:11px;">${d.seal}</span>
            <strong class="font-cinzel" style="font-size:14px; color:${done ? '#fbbf24' : 'var(--gold-bright)'};">${d.title}</strong>
          </div>
          ${
            done
              ? '<span class="font-cinzel" style="font-size:10px; color:#6ee7b7; font-weight:700;">✓ CONSPIRACY PROVEN</span>'
              : `<button data-deduce="${d.id}" class="${ready ? 'vermilion-btn' : 'gilded-btn'} font-cinzel" style="padding:7px 13px; border-radius:7px; font-size:11px; opacity:${ready ? 1 : 0.45};">DEDUCE LINK</button>`
          }
        </div>
        <div style="font-size:12px; margin-top:6px;">Evidence: ${cluesHtml}</div>
        <div style="font-size:13px; color:${done ? 'var(--hanji)' : 'var(--hanji-dim)'}; margin-top:5px; line-height:1.4;">${done ? d.conclusion : `Reward upon deduction: ${d.rewardText}`}</div>
      </div>`;
    }
  } else if (tab === 'bounties') {
    html += '<div class="font-cinzel" style="font-size:11px; color:var(--gold-bright); margin-bottom:7px;">REPEATABLE MIRYANG BOUNTY BOARD (FOLKLORE HUNTS)</div>';
    for (const b of BOUNTY_DEFS) {
      const st = state.bounties[b.id];
      const active = Boolean(st?.active);
      const ready = active && st.prog >= b.need;
      const matStr = Object.entries(b.reward.mats || {})
        .map(([k, v]) => `${MATS[k].icon}+${v}`)
        .join(' ');
      html += `<div class="lacquer-panel" style="padding:11px 12px; border-radius:8px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
        <div style="flex:1; min-width:210px;">
          <div style="display:flex; align-items:center; gap:7px;">
            <span class="dojang-seal" style="padding:2px 6px; font-size:10px;">${b.seal}</span>
            <strong class="font-cinzel" style="font-size:13.5px; color:var(--gold-bright);">${b.title}</strong>
            ${st?.clears ? `<span style="font-size:10px; color:var(--jade-bright);">(${st.clears}× cleared)</span>` : ''}
          </div>
          <div style="font-size:12.5px; color:var(--hanji-dim); margin-top:3px;">${b.desc}</div>
          <div style="font-size:12px; margin-top:3px; color:var(--hanji);">Reward: <strong style="color:var(--gold-bright);">+${b.reward.gold} 냥</strong> · ${matStr}${active ? ` · Progress: <strong style="color:#7ee0c3;">${st.prog}/${b.need}</strong>` : ''}</div>
        </div>
        ${
          ready
            ? `<button data-claim-bounty="${b.id}" class="vermilion-btn font-cinzel" style="padding:7px 13px; border-radius:7px; font-size:11px;">CLAIM REWARD</button>`
            : active
              ? '<span class="font-cinzel" style="font-size:10px; color:var(--jade-bright);">ACTIVE</span>'
              : `<button data-accept-bounty="${b.id}" class="gilded-btn font-cinzel" style="padding:7px 13px; border-radius:7px; font-size:11px;">ACCEPT</button>`
        }
      </div>`;
    }

    html += '<div class="font-cinzel" style="font-size:11px; color:var(--gold); margin:12px 0 7px;">TOWNSFOLK REQUESTS</div>';
    SIDE_QUESTS.forEach((sq) => {
      const st = state.sideQuests[sq.id];
      const badge = !st ? 'AVAILABLE' : st.status === 'done' ? 'COMPLETED' : canCompleteSideQuest(sq) ? 'READY' : 'ACTIVE';
      const bCol = badge === 'COMPLETED' ? '#6ee7b7' : badge === 'READY' ? '#fbbf24' : '#c9b898';
      html += `<div class="lacquer-panel" style="padding:9px 11px; border-radius:8px; margin-bottom:6px;">
        <div style="display:flex; justify-content:space-between;"><strong style="color:var(--hanji);">${sq.title}</strong><span class="font-cinzel" style="font-size:10px; color:${bCol};">${badge}</span></div>
        <div style="font-size:12.5px; color:var(--hanji-dim);">${sq.desc}</div>
      </div>`;
    });
  } else {
    Object.entries(LORE_SCROLLS).forEach(([id, sc]) => {
      const has = state.loreUnlocked.includes(id);
      html += `<div class="lacquer-panel" style="padding:11px 12px; border-radius:8px; margin-bottom:8px; opacity:${has ? 1 : 0.5};">
        <div style="display:flex; justify-content:space-between; align-items:baseline;">
          <strong class="font-cinzel" style="font-size:13px; color:${has ? 'var(--gold-bright)' : 'var(--hanji-dim)'};">${has ? sc.title : 'Sealed Joseon Scroll'}</strong>
          <span class="font-kr" style="font-size:11px; color:var(--jade-bright);">${has ? sc.kr : '미해독'}</span>
        </div>
        <div style="font-size:13px; color:var(--hanji-dim); margin-top:4px; line-height:1.45;">${
          has ? sc.body : 'Uncover clues, clear subterranean vaults, or deepen Inyeon bonds to decode this record.'
        }</div>
      </div>`;
    });
  }

  body.innerHTML = html;
  const endBtn = document.getElementById('btn-replay-ending');
  if (endBtn && endingModalOpener) {
    endBtn.onclick = () => {
      closeModal();
      endingModalOpener();
    };
  }
  const ngBtn = document.getElementById('btn-start-ngplus');
  if (ngBtn) {
    ngBtn.onclick = () => {
      const cycle = startNewGamePlus();
      if (ngPlusHook) ngPlusHook();
      closeModal();
      showBanner(`재의 윤회 · CYCLE ${cycle}`, 'New Game+ Begun!');
      toast(`New Game+ Cycle ${cycle} started! Kept all Gear, Skills & Dyes (+2 SP, +2 Pearls, +3 Jade)!`, '#fbbf24');
    };
  }
  body.querySelectorAll('[data-treat]').forEach((btn) => {
    btn.onclick = () => {
      if (treatPatient(btn.dataset.treat)) openModal('journal', 'triage');
    };
  });
  body.querySelectorAll('[data-deduce]').forEach((btn) => {
    btn.onclick = () => {
      if (performDeduction(btn.dataset.deduce)) openModal('journal', 'deduction');
    };
  });
  body.querySelectorAll('[data-accept-bounty]').forEach((btn) => {
    btn.onclick = () => {
      if (acceptBounty(btn.dataset.acceptBounty)) openModal('journal', 'bounties');
    };
  });
  body.querySelectorAll('[data-claim-bounty]').forEach((btn) => {
    btn.onclick = () => {
      if (claimBounty(btn.dataset.claimBounty)) openModal('journal', 'bounties');
    };
  });
  body.querySelectorAll('[data-j-tab]').forEach((btn) => {
    btn.onclick = () => openModal('journal', btn.dataset.jTab);
  });
}

function renderMapModal(body, title, seal, subTab) {
  const tab = subTab === 'dungeons' ? 'dungeons' : subTab === 'waystones' ? 'waystones' : 'parchment';
  title.textContent =
    tab === 'dungeons'
      ? 'JOSEON VAULT DUNGEONS'
      : tab === 'waystones'
        ? 'FAST-TRAVEL WAYSTONES'
        : 'DAEDONGYEOJIDO · JOSEON MAP';
  seal.textContent = tab === 'dungeons' ? '굴' : '도';

  const tabsHtml = `<div class="modal-tabs">
    <button data-map-tab="parchment" class="${tab === 'parchment' ? 'vermilion-btn' : 'gilded-btn'} font-cinzel modal-tab">WORLD MAP (대동여지도)</button>
    <button data-map-tab="waystones" class="${tab === 'waystones' ? 'vermilion-btn' : 'gilded-btn'} font-cinzel modal-tab">WAYSTONES</button>
    <button data-map-tab="dungeons" class="${tab === 'dungeons' ? 'vermilion-btn' : 'gilded-btn'} font-cinzel modal-tab">VAULTS & BOSS RUSH (${DUNGEON_DEFS.length})</button>
  </div>`;

  let html = tabsHtml;

  if (tab === 'parchment') {
    const quickWsHtml = WAYSTONES.map((w) => {
      const ok = !!state.waystones[w.id];
      return `<button data-tp-quick="${w.id}" class="${ok ? 'gilded-btn' : 'lacquer-panel'} font-cinzel" style="padding:5px 10px; border-radius:6px; font-size:10px; color:${ok ? 'var(--jade-bright)' : 'var(--hanji-dim)'}; opacity:${ok ? 1 : 0.48};">${ok ? '✦ ' : '🔒 '}${w.name}</button>`;
    }).join('');
    html += `<div style="text-align:center;">
      <canvas id="daedong-map-canvas" width="560" height="430" style="width:100%; max-width:560px; height:auto; border-radius:10px; cursor:pointer; box-shadow:0 8px 26px rgba(0,0,0,0.65);"></canvas>
      <div style="display:flex; justify-content:center; flex-wrap:wrap; gap:12px; margin-top:9px; font-size:11.5px; color:var(--hanji-dim);">
        <span><strong style="color:#ef4444;">▲</strong> You</span>
        <span><strong style="color:#2dd4bf;">● 도</strong> Attuned Waystone (Click or Select Below)</span>
        <span><strong style="color:#c084fc;">◆</strong> Vault Portal</span>
        <span><strong style="color:#fbbf24;">●</strong> Hidden Shrine</span>
        <span><strong style="color:#93c5fd;">•</strong> Living Villagers</span>
      </div>
      <div style="display:flex; justify-content:center; flex-wrap:wrap; gap:6px; margin-top:10px;">
        ${quickWsHtml}
      </div>
    </div>`;
    body.innerHTML = html;
    const travelToWaystone = (ws, unlocked) => {
      if (!unlocked) {
        toast(`Attune ${ws.name} in the world first to fast-travel there!`, '#f27268');
        return;
      }
      if (state.activeDungeon) exitDungeon();
      state.player.x = ws.x;
      state.player.z = ws.z + 2.5;
      closeModal();
      playSfx('chime');
      toast(`Traveled to ${ws.name}`, '#7ee0c3');
    };
    const mapCanvas = document.getElementById('daedong-map-canvas');
    import('./worldMap.js')
      .then(({ renderDaedongMap }) => {
        if (mapCanvas && mapCanvas.isConnected) {
          renderDaedongMap(mapCanvas, travelToWaystone);
        }
      })
      .catch(() => {});
    body.querySelectorAll('[data-tp-quick]').forEach((btn) => {
      btn.onclick = () => {
        const w = WAYSTONES.find((x) => x.id === btn.dataset.tpQuick);
        if (w) travelToWaystone(w, Boolean(state.waystones[w.id]));
      };
    });
  } else if (tab === 'waystones') {
    html += WAYSTONES.map((w) => {
      const ok = !!state.waystones[w.id];
      return `<div class="lacquer-panel" style="padding:11px; border-radius:8px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center;">
        <div><div class="font-cinzel" style="font-size:14px; color:var(--gold-bright);">${w.name}</div><div class="font-kr" style="font-size:11px; color:var(--hanji-dim);">${w.kr}</div></div>
        <button data-tp="${w.id}" class="${ok ? 'vermilion-btn' : 'gilded-btn'} font-cinzel" style="padding:7px 14px; border-radius:6px; font-size:11px; opacity:${ok ? 1 : 0.45};">${ok ? 'TRAVEL' : 'LOCKED'}</button>
      </div>`;
    }).join('');
    body.innerHTML = html;
    body.querySelectorAll('[data-tp]').forEach((btn) => {
      btn.onclick = () => {
        const w = WAYSTONES.find((x) => x.id === btn.dataset.tp);
        if (!state.waystones[w.id]) {
          toast('Attune this Waystone in the world first!', '#f27268');
          return;
        }
        if (state.activeDungeon) exitDungeon();
        state.player.x = w.x;
        state.player.z = w.z + 2.5;
        closeModal();
        playSfx('chime');
        toast(`Traveled to ${w.name}`, '#7ee0c3');
      };
    });
  } else {
    html += `<div class="lacquer-panel" style="padding:9px 12px; border-radius:8px; margin-bottom:10px; font-size:13px; color:var(--hanji-dim);">
      Delve into instanced Joseon vaults to battle multi-phase bosses, earn <strong style="color:var(--gold-bright);">+1 Skill Point</strong> on first clear, and conquer the <strong style="color:#fbbf24;">Hall of Nine Cinders</strong> Boss Rush!
    </div>`;

    for (const d of DUNGEON_DEFS) {
      const unlocked = state.storyStep >= d.minStep || (d.isGauntlet && (state.ngPlus || 0) > 0);
      const isInside = state.activeDungeon === d.id;
      const clears = state.dungeonsCleared[d.id] || 0;
      const rewCol = unlocked ? RARITY[d.chestReward.rarity].color : '#94a3b8';
      const bossLine = d.isGauntlet
        ? `End-Game LV.${d.recLvl} · 5-Wave Boss Rush · Best: ${formatGauntletTime(state.gauntletBestTime)} · Cleared: ${clears}×`
        : `Rec. LV.${d.recLvl} · Boss: ${d.boss?.name || 'Vault Guardian'} · Cleared: ${clears}×`;

      html += `<div class="lacquer-panel" style="padding:12px; border-radius:9px; margin-bottom:9px; display:flex; justify-content:space-between; align-items:center; gap:10px; border-color:${d.isGauntlet && unlocked ? 'rgba(251,191,36,0.55)' : ''};">
        <div>
          <div class="font-cinzel" style="font-size:14px; font-weight:700; color:${rewCol};">${d.isGauntlet ? (unlocked ? '🔥 ' : '🔒 ') : ''}${d.name} <span class="font-kr" style="font-size:11px; color:var(--hanji-dim);">${d.kr}</span></div>
          <div style="font-size:12px; color:var(--gold-bright);">${bossLine}</div>
          <div style="font-size:12px; color:var(--hanji-dim); margin-top:3px;">${d.desc}</div>
        </div>
        ${
          isInside
            ? '<button data-dg-exit="1" class="gilded-btn font-cinzel" style="padding:8px 12px; border-radius:7px; font-size:11px; white-space:nowrap;">EXIT VAULT</button>'
            : `<button data-dg-enter="${d.id}" class="${unlocked ? 'vermilion-btn' : 'gilded-btn'} font-cinzel" style="padding:8px 13px; border-radius:7px; font-size:11px; opacity:${unlocked ? 1 : 0.5}; white-space:nowrap;">${unlocked ? (d.isGauntlet ? 'START RUSH' : 'ENTER VAULT') : d.isGauntlet ? 'CLEAR DAY 7' : 'LOCKED'}</button>`
        }
      </div>`;
    }
    body.innerHTML = html;

    body.querySelectorAll('[data-dg-enter]').forEach((btn) => {
      btn.onclick = () => {
        if (enterDungeon(btn.dataset.dgEnter)) closeModal();
      };
    });
    const exitBtn = body.querySelector('[data-dg-exit]');
    if (exitBtn) {
      exitBtn.onclick = () => {
        exitDungeon();
        closeModal();
      };
    }
  }

  body.querySelectorAll('[data-map-tab]').forEach((btn) => {
    btn.onclick = () => openModal('map', btn.dataset.mapTab);
  });
}

function renderSettingsModal(body, title, seal) {
  title.textContent = 'JOSEON PREFERENCES & CONTROLS';
  seal.textContent = '설';
  const s = state.settings;

  const btnCls = (cond) => (cond ? 'vermilion-btn' : 'gilded-btn') + ' font-cinzel';

  const aaMode = s.antiAliasing || 'msaa_fxaa';
  const audio = Object.assign({ music: 0.7, sfx: 0.85, ambient: 0.7 }, s.audio || {});
  const textScale = s.textScale || 1.0;

  let html = `<div class="lacquer-panel" style="padding:12px; border-radius:9px; margin-bottom:10px;">
    <div class="font-cinzel" style="font-size:12px; color:var(--gold-bright); margin-bottom:6px;">GRAPHICS QUALITY (iPhone 18 Pro Max &amp; PC)</div>
    <div style="display:flex; gap:7px; flex-wrap:wrap; margin-bottom:10px;">
      <button data-set-qual="high" class="${btnCls(s.quality === 'high')}" style="padding:7px 13px; border-radius:7px; font-size:11px;">HIGH (PBR + SHADOWS)</button>
      <button data-set-qual="balanced" class="${btnCls(s.quality === 'balanced')}" style="padding:7px 13px; border-radius:7px; font-size:11px;">BALANCED</button>
      <button data-set-qual="battery" class="${btnCls(s.quality === 'battery')}" style="padding:7px 13px; border-radius:7px; font-size:11px;">BATTERY SAVER</button>
    </div>
    <div class="font-cinzel" style="font-size:11px; color:var(--jade-bright); margin-bottom:5px;">ANTI-ALIASING (SMOOTH EDGES &amp; REDUCED SHIMMER)</div>
    <div style="display:flex; gap:7px; flex-wrap:wrap;">
      <button data-set-aa="msaa_fxaa" class="${btnCls(aaMode === 'msaa_fxaa')}" style="padding:6px 12px; border-radius:7px; font-size:10.5px;">MSAA 4× + FXAA (BEST)</button>
      <button data-set-aa="fxaa" class="${btnCls(aaMode === 'fxaa')}" style="padding:6px 12px; border-radius:7px; font-size:10.5px;">FXAA LIGHT</button>
      <button data-set-aa="off" class="${btnCls(aaMode === 'off')}" style="padding:6px 12px; border-radius:7px; font-size:10.5px;">OFF</button>
    </div>
  </div>`;

  html += `<div class="lacquer-panel" style="padding:12px; border-radius:9px; margin-bottom:10px;">
    <div class="font-cinzel" style="font-size:12px; color:var(--gold-bright); margin-bottom:8px;">음향 조율 · AUDIO VOLUME MIXER</div>
    <div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(170px,1fr)); gap:10px;">
      <div>
        <div style="display:flex; justify-content:space-between; font-size:11px; color:var(--hanji); margin-bottom:3px;"><span>Music (Gayageum / Janggu)</span><strong id="vol-lbl-music" style="color:var(--gold-bright);">${Math.round(audio.music * 100)}%</strong></div>
        <input id="vol-slider-music" class="joseon-range" type="range" min="0" max="100" value="${Math.round(audio.music * 100)}" />
      </div>
      <div>
        <div style="display:flex; justify-content:space-between; font-size:11px; color:var(--hanji); margin-bottom:3px;"><span>Combat &amp; Craft SFX</span><strong id="vol-lbl-sfx" style="color:var(--gold-bright);">${Math.round(audio.sfx * 100)}%</strong></div>
        <input id="vol-slider-sfx" class="joseon-range" type="range" min="0" max="100" value="${Math.round(audio.sfx * 100)}" />
      </div>
      <div>
        <div style="display:flex; justify-content:space-between; font-size:11px; color:var(--hanji); margin-bottom:3px;"><span>Ambient World Soundscape</span><strong id="vol-lbl-ambient" style="color:var(--gold-bright);">${Math.round(audio.ambient * 100)}%</strong></div>
        <input id="vol-slider-ambient" class="joseon-range" type="range" min="0" max="100" value="${Math.round(audio.ambient * 100)}" />
      </div>
    </div>
  </div>`;

  html += `<div class="lacquer-panel" style="padding:12px; border-radius:9px; margin-bottom:10px;">
    <div class="font-cinzel" style="font-size:12px; color:var(--gold-bright); margin-bottom:6px;">HUD, ACCESSIBILITY &amp; TOUCH SCALE</div>
    <div style="display:flex; gap:7px; flex-wrap:wrap; margin-bottom:8px;">
      <button data-set-scale="0.85" class="${btnCls(s.hudScale === 0.85)}" style="padding:7px 13px; border-radius:7px; font-size:11px;">HUD 85%</button>
      <button data-set-scale="1" class="${btnCls(s.hudScale === 1)}" style="padding:7px 13px; border-radius:7px; font-size:11px;">HUD 100%</button>
      <button data-set-scale="1.15" class="${btnCls(s.hudScale === 1.15)}" style="padding:7px 13px; border-radius:7px; font-size:11px;">HUD 115%</button>
    </div>
    <div class="font-cinzel" style="font-size:10.5px; color:var(--jade-bright); margin-bottom:5px;">DIALOGUE &amp; CHRONICLE TEXT SIZE</div>
    <div style="display:flex; gap:7px; flex-wrap:wrap; margin-bottom:10px;">
      <button data-set-txt="1" class="${btnCls(textScale === 1)}" style="padding:6px 12px; border-radius:7px; font-size:10.5px;">NORMAL (100%)</button>
      <button data-set-txt="1.15" class="${btnCls(textScale === 1.15)}" style="padding:6px 12px; border-radius:7px; font-size:10.5px;">LARGE (115%)</button>
      <button data-set-txt="1.3" class="${btnCls(textScale === 1.3)}" style="padding:6px 12px; border-radius:7px; font-size:10.5px;">EXTRA LARGE (130%)</button>
    </div>
    <div style="display:flex; gap:8px; flex-wrap:wrap;">
      <button id="btn-toggle-lh" class="${btnCls(s.leftHanded)}" style="padding:7px 13px; border-radius:7px; font-size:11px;">LEFT-HANDED LAYOUT: ${s.leftHanded ? 'ON' : 'OFF'}</button>
      <button id="btn-toggle-aim" class="${btnCls(s.autoAim)}" style="padding:7px 13px; border-radius:7px; font-size:11px;">AUTO-AIM ASSIST: ${s.autoAim ? 'ON' : 'OFF'}</button>
      <button id="btn-toggle-mmrot" class="${btnCls(s.minimapRotate !== false)}" style="padding:7px 13px; border-radius:7px; font-size:11px;">MINIMAP: ${s.minimapRotate !== false ? 'ROTATE WITH CAM' : 'LOCK NORTH-UP'}</button>
    </div>
  </div>`;

  // 3 Save Slots & JSON Backup Export/Import
  const activeSlot = getActiveSaveSlot();
  const slotsHtml = [1, 2, 3]
    .map((slotNum) => {
      const info = getSaveSlotSummary(slotNum);
      const isCur = slotNum === activeSlot;
      return `<div class="lacquer-panel" style="padding:9px 10px; border-radius:8px; border-color:${isCur ? 'var(--jade-bright)' : 'rgba(217,174,89,0.28)'}; display:flex; flex-direction:column; gap:5px;">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <strong class="font-cinzel" style="font-size:11.5px; color:${isCur ? 'var(--jade-bright)' : 'var(--gold-bright)'};">SLOT ${slotNum} ${isCur ? '● ACTIVE' : ''}</strong>
          <span style="font-size:10.5px; color:var(--hanji-dim);">${info.exists ? info.dayLabel : 'Empty'}</span>
        </div>
        <div style="font-size:11px; color:var(--hanji-dim);">${info.exists ? `LV.${info.lvl} · ${info.gold} 냥${info.ngPlus ? ` · NG+${info.ngPlus}` : ''}` : 'No journey recorded yet.'}</div>
        <div style="display:flex; gap:5px; flex-wrap:wrap; margin-top:2px;">
          <button data-save-slot="${slotNum}" class="vermilion-btn font-cinzel" style="padding:4px 9px; border-radius:5px; font-size:9.5px; flex:1;">SAVE HERE</button>
          ${info.exists ? `<button data-load-slot="${slotNum}" class="gilded-btn font-cinzel" style="padding:4px 9px; border-radius:5px; font-size:9.5px; flex:1;">LOAD</button>` : ''}
        </div>
      </div>`;
    })
    .join('');

  html += `<div class="lacquer-panel" style="padding:12px; border-radius:9px; margin-bottom:10px;">
    <div class="font-cinzel" style="font-size:12px; color:var(--gold-bright); margin-bottom:7px;">기록첩 · SAVE SLOTS (1–3) &amp; JSON BACKUP</div>
    <div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(175px,1fr)); gap:8px; margin-bottom:9px;">${slotsHtml}</div>
    <div style="display:flex; gap:7px; flex-wrap:wrap; align-items:center; margin-bottom:7px;">
      <button id="btn-export-save" class="gilded-btn font-cinzel" style="padding:6px 12px; border-radius:6px; font-size:10.5px;">EXPORT SLOT ${activeSlot} JSON</button>
      <button id="btn-import-save" class="vermilion-btn font-cinzel" style="padding:6px 12px; border-radius:6px; font-size:10.5px;">IMPORT JSON TO SLOT ${activeSlot}</button>
    </div>
    <textarea id="save-json-box" rows="2" placeholder="Exported save JSON appears here — or paste a backup JSON and click IMPORT." style="width:100%; box-sizing:border-box; background:rgba(10,8,7,0.88); color:var(--hanji); border:1px solid rgba(217,174,89,0.38); border-radius:6px; padding:6px 8px; font-family:monospace; font-size:10.5px; resize:vertical;"></textarea>
  </div>`;

  html += `<div class="lacquer-panel" style="padding:12px; border-radius:9px; margin-bottom:10px;">
    <div class="font-cinzel" style="font-size:12px; color:var(--gold-bright); margin-bottom:6px;">WEATHER &amp; PHOTO MODE</div>
    <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:10px;">
      <button data-set-weather="auto" class="${btnCls(state.weatherOverride === 'auto')}" style="padding:6px 11px; border-radius:6px; font-size:10.5px;">AUTO CYCLE</button>
      ${Object.values(WEATHER_TYPES)
        .map(
          (w) =>
            `<button data-set-weather="${w.id}" class="${btnCls(state.weatherOverride === w.id)}" style="padding:6px 11px; border-radius:6px; font-size:10.5px;">${w.icon} ${w.name.toUpperCase()}</button>`
        )
        .join('')}
    </div>
    <div style="display:flex; gap:8px; flex-wrap:wrap;">
      <button id="btn-enter-photo" class="vermilion-btn font-cinzel" style="padding:8px 16px; border-radius:7px; font-size:11px; font-weight:700;">ENTER HUD-FREE PHOTO MODE (KEY P)</button>
      <button id="btn-settings-rest" class="gilded-btn font-cinzel" style="padding:8px 14px; border-radius:7px; font-size:11px; font-weight:700;">MEDITATE · PASS TIME (+4H)</button>
    </div>
  </div>`;

  // Full Controller / Gamepad Support Reference
  const gpOk = isGamepadConnected();
  html += `<div class="lacquer-panel" style="padding:12px; border-radius:9px; border-color:${gpOk ? 'rgba(126,224,195,0.55)' : 'rgba(217,174,89,0.3)'};">
    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:8px;">
      <span class="font-cinzel" style="font-size:12px; color:var(--gold-bright);">GAMEPAD / CONTROLLER SUPPORT</span>
      <span class="font-cinzel" style="font-size:10px; color:${gpOk ? 'var(--jade-bright)' : 'var(--hanji-dim)'};">${gpOk ? `● CONNECTED: ${getGamepadName()}` : '○ Connect Xbox / DualSense / Backbone / MFi'}</span>
    </div>
    <div class="gp-bind-grid">
      <div><strong>L-Stick / R-Stick:</strong> Move / Orbit Cam</div>
      <div><strong>X / Square or RT:</strong> Attack Combo</div>
      <div><strong>LB / L1:</strong> Deflect Parry</div>
      <div><strong>B / Circle:</strong> Shadowstep Dodge</div>
      <div><strong>A / Cross:</strong> Interact / Confirm</div>
      <div><strong>Y / Triangle:</strong> Weapon Hot-Swap</div>
      <div><strong>LT / L2:</strong> Dragon / Tiger Stance</div>
      <div><strong>RB / R1:</strong> Companion Assist</div>
      <div><strong>LB + RB:</strong> Ohaeng Ultimate (100% Qi)</div>
      <div><strong>D-Pad ↑ / → / ←:</strong> Qi Skills 1 / 2 / 3</div>
      <div><strong>D-Pad ↓:</strong> Blight-Ward Elixir</div>
      <div><strong>L3 / R3:</strong> Guiding Wind / Lock-On</div>
      <div><strong>Start / View:</strong> Satchel / World Map</div>
      <div><strong>Menus (LB/RB · LT/RT):</strong> Tabs · Screens</div>
    </div>
  </div>`;

  body.innerHTML = html;

  body.querySelectorAll('[data-set-qual]').forEach((b) => {
    b.onclick = () => {
      state.settings.quality = b.dataset.setQual;
      notifySettingsApply();
      saveGame();
      toast(`Graphics Quality set to ${state.settings.quality.toUpperCase()}`, '#7ee0c3');
      openModal('settings');
    };
  });
  body.querySelectorAll('[data-set-aa]').forEach((b) => {
    b.onclick = () => {
      state.settings.antiAliasing = b.dataset.setAa;
      notifySettingsApply();
      saveGame();
      const lbl = b.dataset.setAa === 'msaa_fxaa' ? 'MSAA 4× + FXAA' : b.dataset.setAa === 'fxaa' ? 'FXAA Light' : 'OFF';
      toast(`Anti-Aliasing set to ${lbl}`, '#7ee0c3');
      openModal('settings');
    };
  });
  for (const ch of ['music', 'sfx', 'ambient']) {
    const sl = document.getElementById(`vol-slider-${ch}`);
    const lb = document.getElementById(`vol-lbl-${ch}`);
    if (sl) {
      sl.oninput = () => {
        const pct = Number(sl.value);
        if (lb) lb.textContent = `${pct}%`;
        if (!state.settings.audio) state.settings.audio = { music: 0.7, sfx: 0.85, ambient: 0.7 };
        state.settings.audio[ch] = pct / 100;
        notifySettingsApply();
      };
      sl.onchange = () => {
        if (ch === 'sfx') playSfx('chime');
        saveGame();
      };
    }
  }
  body.querySelectorAll('[data-set-scale]').forEach((b) => {
    b.onclick = () => {
      state.settings.hudScale = parseFloat(b.dataset.setScale);
      notifySettingsApply();
      saveGame();
      openModal('settings');
    };
  });
  body.querySelectorAll('[data-set-txt]').forEach((b) => {
    b.onclick = () => {
      state.settings.textScale = parseFloat(b.dataset.setTxt);
      notifySettingsApply();
      saveGame();
      toast(`Dialogue Text Size set to ${Math.round(state.settings.textScale * 100)}%`, '#7ee0c3');
      openModal('settings');
    };
  });
  body.querySelectorAll('[data-save-slot]').forEach((b) => {
    b.onclick = () => {
      const slot = Number(b.dataset.saveSlot);
      setActiveSaveSlot(slot);
      saveGame(slot);
      playSfx('chime');
      toast(`Saved current saga to Slot ${slot}!`, '#7ee0c3');
      openModal('settings');
    };
  });
  body.querySelectorAll('[data-load-slot]').forEach((b) => {
    b.onclick = () => {
      const slot = Number(b.dataset.loadSlot);
      setActiveSaveSlot(slot);
      if (loadGame(slot)) {
        playSfx('chime');
        notifyHudUpdate();
        notifyAppearanceUpdate();
        toast(`Loaded journey from Slot ${slot}!`, '#f6d58e');
        openModal('settings');
      }
    };
  });
  const expBtn = document.getElementById('btn-export-save');
  const impBtn = document.getElementById('btn-import-save');
  const jsonBox = document.getElementById('save-json-box');
  if (expBtn && jsonBox) {
    expBtn.onclick = () => {
      const json = exportSaveJson(getActiveSaveSlot());
      jsonBox.value = json;
      jsonBox.select();
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(json).catch(() => {});
      }
      playSfx('chime');
      toast(`Exported Slot ${getActiveSaveSlot()} JSON backup (copied if permitted)!`, '#7ee0c3');
    };
  }
  if (impBtn && jsonBox) {
    impBtn.onclick = () => {
      const res = importSaveJson(jsonBox.value, getActiveSaveSlot());
      if (res.ok) {
        playSfx('chime');
        notifyAppearanceUpdate();
        toast(res.msg, '#7ee0c3');
        openModal('settings');
      } else {
        toast(res.msg, '#f27268');
      }
    };
  }
  document.getElementById('btn-toggle-lh').onclick = () => {
    state.settings.leftHanded = !state.settings.leftHanded;
    notifySettingsApply();
    saveGame();
    openModal('settings');
  };
  document.getElementById('btn-toggle-aim').onclick = () => {
    state.settings.autoAim = !state.settings.autoAim;
    saveGame();
    openModal('settings');
  };
  document.getElementById('btn-toggle-mmrot').onclick = () => {
    state.settings.minimapRotate = state.settings.minimapRotate === false;
    saveGame();
    toast(state.settings.minimapRotate ? 'Minimap rotates with camera heading' : 'Minimap locked North-Up', '#7ee0c3');
    openModal('settings');
  };
  body.querySelectorAll('[data-set-weather]').forEach((b) => {
    b.onclick = () => {
      setWeatherMode(b.dataset.setWeather);
      saveGame();
      toast(`Weather set to ${b.dataset.setWeather.toUpperCase()}`, '#7ee0c3');
      openModal('settings');
    };
  });
  document.getElementById('btn-enter-photo').onclick = () => {
    closeModal();
    if (photoModeToggleHook) photoModeToggleHook(true);
  };
  document.getElementById('btn-settings-rest').onclick = () => {
    state.timeOfDay = (state.timeOfDay + 4) % 24;
    state.totalHoursElapsed = (state.totalHoursElapsed || 0) + 4;
    const isNight = state.timeOfDay >= 19 || state.timeOfDay < 5;
    playSfx('chime');
    toast(
      isNight
        ? 'Night falls (+4h) — Peddler Im’s Night Market glows & Clinic Garden herbs grew!'
        : 'You meditate as 4 hours pass (Clinic Herb Garden & daily timers advanced).',
      isNight ? '#d8b4fe' : '#f6d58e'
    );
    notifyHudUpdate();
    saveGame();
  };
}

export function openModal(type, subTab = null) {
  document.getElementById('hud-drawer')?.classList.remove('open');
  setTrackedModalType(type);
  state.paused = true;
  const body = document.getElementById('modal-body');
  const title = document.getElementById('modal-title');
  const seal = document.getElementById('modal-seal');
  body.innerHTML = '';

  if (type === 'inventory') {
    renderInventoryModal(body, title, seal, subTab);
  } else if (type === 'craft') {
    renderCraftModal(body, title, seal, subTab);
  } else if (type === 'market') {
    renderMarketModal(body, title, seal);
  } else if (type === 'social') {
    renderSocialModal(body, title, seal);
  } else if (type === 'journal') {
    renderJournalModal(body, title, seal, subTab);
  } else if (type === 'map') {
    renderMapModal(body, title, seal, subTab);
  } else if (type === 'settings') {
    renderSettingsModal(body, title, seal);
  }

  document.getElementById('menu-modal').style.display = 'flex';
}
