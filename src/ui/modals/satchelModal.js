import { GEAR_SETS, HANBOK_DYES, MATS, RARITY, SKILL_TREE, STANCES, WEAPON_BRANCHES, WEAPON_CLASSES } from "../../core/constants.js";
import { playSfx } from "../../core/audio.js";
import {
  equipMartialLoadout,
  notifyAppearanceUpdate,
  notifyHudUpdate,
  saveGame,
  saveMartialLoadout,
  state,
  unlockOrSelectBranch,
  unlockSkillNode
} from "../../core/state.js";
import { swapWeapons } from "../../combat/combatSystem.js";
import { BUFF_DEFS, BUFF_ORDER, drinkBuffElixir } from "../../crafting/buffs.js";
import { equipItem, equipSecondaryWeapon } from "../../crafting/craftingSystem.js";
import { canUnlockDye, unlockOrEquipDye } from "../../crafting/homestead.js";
import { formatGearName, getSalvageYield, salvageAllCommon, salvageItem } from "../../crafting/tempering.js";
import { getItemIconSvg } from "../icons.js";
import { toast } from "../notifications.js";
import { renderAffixLine, renderSetTag, renderTemperPips, renderWeaponClassTag } from "./shared.js";

export function renderInventoryModal(body, title, seal, subTab, ctx) {
  const { openModal, closeModal } = ctx;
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

    // One-Tap Martial Loadout Presets (무장 프리셋 · I / II / III)
    const loadouts = Array.isArray(state.loadouts) ? state.loadouts : [null, null, null];
    const romans = ['I', 'II', 'III'];
    html += '<div id="martial-loadouts" class="lacquer-panel" style="padding:9px 11px; border-radius:8px; margin-bottom:10px; border-color:rgba(217,174,89,0.38);">';
    html += '<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:6px;"><span class="font-cinzel" style="font-size:10.5px; color:var(--gold-bright);">⚔ 무장 프리셋 · MARTIAL BUILD LOADOUTS</span><span style="font-size:10.5px; color:var(--hanji-dim);">Saves Weapons, Armor, Talisman, Stance, Dye &amp; Sworn Ally</span></div>';
    html += '<div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(170px,1fr)); gap:7px;">';
    for (let idx = 0; idx < 3; idx++) {
      const pr = loadouts[idx];
      const wc = pr ? WEAPON_CLASSES[pr.weaponClass || 'hwando'] || WEAPON_CLASSES.hwando : null;
      const stDef = pr ? STANCES[pr.stance || 'dragon'] || STANCES.dragon : null;
      const dyeDef = pr ? HANBOK_DYES.find((d) => d.id === pr.dye) : null;
      html += `<div class="lacquer-panel" style="padding:7px 9px; border-radius:7px; border-color:${pr ? 'rgba(126,224,195,0.42)' : 'rgba(217,174,89,0.2)'}; display:flex; flex-direction:column; justify-content:space-between; gap:6px;">
        <div>
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span class="font-cinzel" style="font-size:10px; font-weight:700; color:var(--gold-bright);">LOADOUT ${romans[idx]}</span>
            ${pr && stDef ? `<span class="font-kr" style="font-size:10px; color:${stDef.color};">${stDef.kr}</span>` : '<span style="font-size:9.5px; color:var(--hanji-dim);">Empty</span>'}
          </div>
          <div style="font-size:11.5px; color:${pr ? 'var(--hanji)' : 'var(--hanji-dim)'}; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; margin-top:2px;">${pr ? `${wc?.kr || ''} · ${pr.weaponName}` : 'Tap SAVE to store current kit'}</div>
          ${pr && dyeDef ? `<div style="font-size:10px; color:var(--hanji-dim);">Dye: ${dyeDef.name}</div>` : ''}
        </div>
        <div style="display:flex; gap:5px;">
          <button data-save-loadout="${idx}" class="gilded-btn font-cinzel" style="flex:1; padding:4px 6px; border-radius:5px; font-size:9.5px;">SAVE</button>
          <button data-equip-loadout="${idx}" class="${pr ? 'vermilion-btn' : 'gilded-btn'} font-cinzel" style="flex:1; padding:4px 6px; border-radius:5px; font-size:9.5px; opacity:${pr ? 1 : 0.42};" ${pr ? '' : 'disabled'}>EQUIP</button>
        </div>
      </div>`;
    }
    html += '</div></div>';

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

    body.querySelectorAll('[data-save-loadout]').forEach((btn) => {
      btn.onclick = () => {
        const idx = +btn.dataset.saveLoadout;
        const saved = saveMartialLoadout(idx);
        playSfx('chime');
        toast(`Saved Loadout ${['I', 'II', 'III'][idx]}: ${saved.weaponName}`, '#f6d58e');
        openModal('inventory', 'bag');
      };
    });
    body.querySelectorAll('[data-equip-loadout]').forEach((btn) => {
      btn.onclick = () => {
        const idx = +btn.dataset.equipLoadout;
        const res = equipMartialLoadout(idx);
        if (res.ok) {
          playSfx('chime');
          toast(`Equipped Loadout ${['I', 'II', 'III'][idx]}: ${res.preset.weaponName}!`, '#7ee0c3');
          openModal('inventory', 'bag');
        }
      };
    });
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
